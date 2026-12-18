from __future__ import annotations

import argparse
from collections import defaultdict
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import platform
import sys
import time
from typing import Any
import xml.etree.ElementTree as ET

# Allow running this file directly (`python eval/run_trec_benchmark.py`) as well as as a module
# (`python -m eval.run_trec_benchmark`): when executed by path, sys.path[0] is eval/ rather than
# the repo root, so the `eval` package would not be importable.
_REPO_ROOT = str(Path(__file__).resolve().parents[1])
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

import httpx
import psycopg

from eval.metrics import mrr_at_k, ndcg_at_k, percentile, recall_at_k
from eval.ingest_clinicaltrials import MAX_RETRY_WAIT_S, parse_retry_after
from eval.parser import parse_ctgov_study

MODES = ("lexical", "vector", "hybrid", "hybrid_rerank")
CTGOV_API_URL = "https://clinicaltrials.gov/api/v2/studies"


def load_trec_topics(xml_path: Path) -> dict[str, str]:
    tree = ET.parse(xml_path)
    topics: dict[str, str] = {}
    for elem in tree.findall(".//topic"):
        qid = str(elem.attrib["number"]).strip()
        text = " ".join((elem.text or "").split())
        if text:
            topics[qid] = text
    return topics


def load_trec_qrels(qrels_path: Path) -> dict[str, dict[str, int]]:
    qrels: dict[str, dict[str, int]] = defaultdict(dict)
    with qrels_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            parts = line.strip().split()
            if len(parts) < 4:
                continue
            qid, _, nct_id, rel_str = parts[0], parts[1], parts[2], parts[3]
            qrels[qid][nct_id] = int(rel_str)
    return dict(qrels)


def select_stratified_nct_ids(
    qrels: dict[str, dict[str, int]],
    qids: list[str],
    max_rel2: int = 12,
    max_rel1: int = 8,
    max_rel0: int = 10,
) -> list[str]:
    selected: list[str] = []
    seen: set[str] = set()
    for qid in qids:
        rel_map = qrels.get(qid, {})
        buckets = {2: [], 1: [], 0: []}
        for doc_id, rel in sorted(rel_map.items()):
            if rel in buckets:
                buckets[rel].append(doc_id)
        for grade, cap in ((2, max_rel2), (1, max_rel1), (0, max_rel0)):
            for doc_id in buckets[grade][:cap]:
                if doc_id not in seen:
                    seen.add(doc_id)
                    selected.append(doc_id)
    return selected


def fetch_trials_by_ids(nct_ids: list[str], cache_path: Path) -> list[dict[str, Any]]:
    cached: dict[str, dict[str, Any]] = {}
    if cache_path.exists():
        with cache_path.open("r", encoding="utf-8") as fh:
            for line in fh:
                if line.strip():
                    row = json.loads(line)
                    cached[row["nctId"]] = row

    missing = [nid for nid in nct_ids if nid not in cached]
    print(f"[trec] Target NCT IDs={len(nct_ids)}, cached={len(cached)}, to_fetch={len(missing)}", flush=True)

    if missing:
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        batch_size = 50
        with httpx.Client(timeout=30.0) as client, cache_path.open("a", encoding="utf-8") as out:
            for start in range(0, len(missing), batch_size):
                batch = missing[start : start + batch_size]
                params = {
                    "filter.ids": ",".join(batch),
                    "pageSize": len(batch),
                }
                delay = 1.5
                data = None
                for attempt in range(5):
                    resp = client.get(CTGOV_API_URL, params=params)
                    if resp.status_code in (429, 500, 502, 503, 504):
                        retry_after = parse_retry_after(resp.headers.get("Retry-After"), delay)
                        wait_s = min(max(retry_after, delay), MAX_RETRY_WAIT_S)
                        print(f"[trec] HTTP {resp.status_code}, sleeping {wait_s:.1f}s", flush=True)
                        time.sleep(wait_s)
                        delay *= 1.8
                        continue
                    resp.raise_for_status()
                    data = resp.json()
                    break
                if not data:
                    continue
                for s in data.get("studies") or []:
                    parsed = parse_ctgov_study(s)
                    if parsed and parsed["nctId"] not in cached:
                        cached[parsed["nctId"]] = parsed
                        out.write(json.dumps(parsed) + "\n")
                if (start // batch_size) % 8 == 0 or start + batch_size >= len(missing):
                    print(f"[trec] Fetched {min(start + batch_size, len(missing))}/{len(missing)} (total cached={len(cached)})", flush=True)
                time.sleep(0.45)

    return [cached[nid] for nid in nct_ids if nid in cached]


def format_markdown(report: dict[str, Any]) -> str:
    meta = report["metadata"]
    bt = chr(96)
    lines = [
        "# Protocol Clarifier Offline Evaluation Report (TREC Clinical Trials 2021)",
        "",
        f"- **Benchmark**: Official NIST TREC Clinical Trials 2021 ({bt}topics2021.xml{bt} + {bt}qrels2021.txt{bt})",
        f"- **Relevance Judgments**: Graded human qrels ({bt}0 = not relevant{bt}, {bt}1 = excludes{bt}, {bt}2 = eligible{bt})",
        f"- **Corpus Size**: {meta['corpus_trials']:,} real ClinicalTrials.gov trials (stratified judged pool across all {meta['evaluated_queries']} topics)",
        f"- **Evaluated Queries**: {meta['evaluated_queries']} official patient case narratives",
        f"- **Parameters**: {bt}topK={meta['top_k']}{bt}, {bt}candidateK={meta['candidate_k']}{bt}, {bt}rrfK={meta['rrf_k']}{bt}",
        f"- **Embedding Model**: {bt}{meta['embedding_model']}{bt}",
        f"- **Cross-Encoder Reranker**: {bt}{meta['reranker_model']}{bt}",
        f"- **Hardware**: {meta['cpu_count']} CPU cores ({meta['device']}), {meta['platform']}",
        f"- **Timestamp (UTC)**: {meta['timestamp_utc']}",
        "",
        "## Results Summary (All 4 Retrieval Modes)",
        "",
        "| Mode | Recall@10 | MRR@10 | nDCG@10 | p50 Latency (ms) | p95 Latency (ms) | p99 Latency (ms) |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for mode in MODES:
        m = report["modes"][mode]
        lines.append(
            f"| {bt}{mode}{bt} | {m['recall_at_10']:.4f} | {m['mrr_at_10']:.4f} | "
            f"{m['ndcg_at_10']:.4f} | {m['latency_ms']['p50']:.1f} | "
            f"{m['latency_ms']['p95']:.1f} | {m['latency_ms']['p99']:.1f} |"
        )

    base = report["modes"]["lexical"]
    best = report["modes"]["hybrid_rerank"]
    lines.extend(
        [
            "",
            f"## Key Deltas ({bt}hybrid_rerank{bt} vs. {bt}lexical{bt} baseline)",
            "",
            f"- **Recall@10**: {best['recall_at_10'] - base['recall_at_10']:+.4f} ({base['recall_at_10']:.4f} -> {best['recall_at_10']:.4f})",
            f"- **MRR@10**: {best['mrr_at_10'] - base['mrr_at_10']:+.4f} ({base['mrr_at_10']:.4f} -> {best['mrr_at_10']:.4f})",
            f"- **nDCG@10**: {best['ndcg_at_10'] - base['ndcg_at_10']:+.4f} ({base['ndcg_at_10']:.4f} -> {best['ndcg_at_10']:.4f})",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Protocol Clarifier offline benchmark on TREC Clinical Trials 2021")
    parser.add_argument("--data-dir", type=Path, default=Path("eval/data/trec_ct_2021"))
    parser.add_argument("--api-url", default="http://127.0.0.1:4001")
    parser.add_argument(
        "--db-url",
        default=os.getenv("DATABASE_URL"),
        help="Postgres URL for ANALYZE (defaults to the DATABASE_URL environment variable)",
    )
    parser.add_argument("--top-k", type=int, default=10)
    parser.add_argument("--candidate-k", type=int, default=25)
    parser.add_argument("--rrf-k", type=int, default=60)
    parser.add_argument("--output-dir", type=Path, default=Path("eval/results"))
    parser.add_argument("--skip-ingest", action="store_true")
    args = parser.parse_args()
    if not args.db_url:
        parser.error("--db-url or the DATABASE_URL environment variable is required")

    topics = load_trec_topics(args.data_dir / "topics2021.xml")
    qrels_all = load_trec_qrels(args.data_dir / "qrels2021.txt")
    qids = sorted((q for q in topics if q in qrels_all), key=lambda x: int(x))

    target_ids = select_stratified_nct_ids(qrels_all, qids, max_rel2=12, max_rel1=8, max_rel0=10)
    trials = fetch_trials_by_ids(target_ids, args.data_dir / "trec_pool_trials.jsonl")
    loaded_ids = {t["nctId"] for t in trials}

    # Filter qrels strictly to trials actually present in the evaluated corpus
    qrels: dict[str, dict[str, int]] = {}
    eval_qids: list[str] = []
    for qid in qids:
        sub = {nid: rel for nid, rel in qrels_all[qid].items() if nid in loaded_ids}
        if any(rel > 0 for rel in sub.values()):
            qrels[qid] = sub
            eval_qids.append(qid)

    api = args.api_url.rstrip("/")
    # POST /trials/ingest is protected by AdminTokenGuard; send x-admin-token when configured.
    admin_token = os.getenv("ADMIN_API_TOKEN", "").strip()
    ingest_headers = {"x-admin-token": admin_token} if admin_token else {}

    with httpx.Client(timeout=180.0) as client:
        # Ingest trials into the dedicated TREC evaluation API/DB
        if not args.skip_ingest:
            t_ing = time.perf_counter()
            batch_size = 50
            for start in range(0, len(trials), batch_size):
                batch = trials[start : start + batch_size]
                r = client.post(f"{api}/trials/ingest", json={"trials": batch}, headers=ingest_headers)
                if r.status_code in (403, 503):
                    raise RuntimeError(
                        f"Ingest rejected with HTTP {r.status_code}. Set ADMIN_API_TOKEN to the API's admin token "
                        "(or start the API with ENABLE_INGEST=true for local development)."
                    )
                r.raise_for_status()
                if (start // batch_size) % 8 == 0 or start + batch_size >= len(trials):
                    print(
                        f"[trec-ingest] {min(start + batch_size, len(trials))}/{len(trials)} "
                        f"(elapsed {time.perf_counter() - t_ing:.1f}s)",
                        flush=True,
                    )

        # Analyze table for optimal Postgres GIN/HNSW query plans
        with psycopg.connect(args.db_url, autocommit=True) as conn:
            conn.execute("ANALYZE trials;")

        health = client.get(f"{api}/health").json()
        stats = client.get(f"{api}/stats").json()

        # Warmup one query per mode
        warm_q = topics[eval_qids[0]]
        for mode in MODES:
            client.post(
                f"{api}/search",
                json={
                    "query": warm_q,
                    "mode": mode,
                    "topK": args.top_k,
                    "candidateK": args.candidate_k,
                    "rrfK": args.rrf_k,
                },
            ).raise_for_status()

        mode_results: dict[str, Any] = {}
        for mode in MODES:
            recalls, mrrs, ndcgs, latencies = [], [], [], []
            stage_sums: dict[str, float] = defaultdict(float)
            t_mode = time.perf_counter()

            for idx, qid in enumerate(eval_qids, start=1):
                qtext = topics[qid]
                t0 = time.perf_counter()
                resp = client.post(
                    f"{api}/search",
                    json={
                        "query": qtext,
                        "mode": mode,
                        "topK": args.top_k,
                        "candidateK": args.candidate_k,
                        "rrfK": args.rrf_k,
                    },
                )
                resp.raise_for_status()
                wall_ms = (time.perf_counter() - t0) * 1000.0
                payload = resp.json()

                ranked_ids = [item["nctId"] for item in payload["results"]]
                rel_map = qrels[qid]
                recalls.append(recall_at_k(ranked_ids, rel_map, k=args.top_k))
                mrrs.append(mrr_at_k(ranked_ids, rel_map, k=args.top_k))
                ndcgs.append(ndcg_at_k(ranked_ids, rel_map, k=args.top_k))
                latencies.append(wall_ms)

                for k_stage, v_stage in payload.get("timingsMs", {}).items():
                    stage_sums[k_stage] += float(v_stage)

                if idx % 25 == 0 or idx == len(eval_qids):
                    print(
                        f"[trec-bench] mode={mode:13s} {idx}/{len(eval_qids)} "
                        f"Recall@10={sum(recalls)/len(recalls):.4f} "
                        f"MRR@10={sum(mrrs)/len(mrrs):.4f} "
                        f"nDCG@10={sum(ndcgs)/len(ndcgs):.4f} "
                        f"p95={percentile(latencies, 95):.1f}ms",
                        flush=True,
                    )

            n = len(eval_qids)
            mode_results[mode] = {
                "recall_at_10": round(sum(recalls) / n, 6),
                "mrr_at_10": round(sum(mrrs) / n, 6),
                "ndcg_at_10": round(sum(ndcgs) / n, 6),
                "latency_ms": {
                    "mean": round(sum(latencies) / n, 2),
                    "p50": round(percentile(latencies, 50), 2),
                    "p95": round(percentile(latencies, 95), 2),
                    "p99": round(percentile(latencies, 99), 2),
                },
                "mean_stage_timings_ms": {
                    k: round(v / n, 2) for k, v in stage_sums.items()
                },
                "elapsed_s": round(time.perf_counter() - t_mode, 2),
            }

    ml_info = health.get("mlService", {})
    report = {
        "metadata": {
            "dataset": "TREC Clinical Trials 2021",
            "corpus_trials": int(stats.get("trialCount", len(trials))),
            "evaluated_queries": len(eval_qids),
            "top_k": args.top_k,
            "candidate_k": args.candidate_k,
            "rrf_k": args.rrf_k,
            "embedding_model": ml_info.get("embedding_model", "unknown"),
            "reranker_model": ml_info.get("reranker_model", "unknown"),
            "device": ml_info.get("device", "cpu"),
            "cpu_count": os.cpu_count() or 1,
            "platform": platform.platform(),
            "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        },
        "modes": mode_results,
    }

    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "benchmark_results.json").write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf-8"
    )
    md = format_markdown(report)
    (args.output_dir / "benchmark_report.md").write_text(md + "\n", encoding="utf-8")
    print()
    print(md)


if __name__ == "__main__":
    main()
