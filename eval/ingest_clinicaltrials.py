from __future__ import annotations

import argparse
import json
import math
import os
from pathlib import Path
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any

import sys

# Allow running this file directly (`python eval/ingest_clinicaltrials.py`) as well as as a module
# (`python -m eval.ingest_clinicaltrials`): when executed by path, sys.path[0] is eval/ rather than
# the repo root, so the `eval` package would not be importable.
_REPO_ROOT = str(Path(__file__).resolve().parents[1])
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

import httpx

from eval.parser import parse_ctgov_study

CTGOV_API_URL = "https://clinicaltrials.gov/api/v2/studies"

DEFAULT_SLICES: list[tuple[str | None, int]] = [
    ("non-small cell lung cancer EGFR", 200),
    ("breast cancer immunotherapy", 200),
    ("leukemia OR lymphoma", 150),
    ("heart failure OR atrial fibrillation", 150),
    ("alzheimer OR parkinson OR epilepsy", 150),
    ("type 2 diabetes", 150),
    ("rheumatoid arthritis OR lupus OR autoimmune", 100),
    (None, 200),
]


MAX_RETRY_WAIT_S = 60.0


def parse_retry_after(value: str | None, fallback: float) -> float:
    """Parse a Retry-After header (delta-seconds or HTTP-date) into seconds to wait.

    Falls back to the supplied fallback for missing/invalid/negative values and caps the
    wait at MAX_RETRY_WAIT_S so a hostile or misconfigured header cannot stall ingestion.
    """
    wait: float | None = None
    if value is not None:
        raw = value.strip()
        try:
            wait = float(raw)
        except ValueError:
            try:
                dt = parsedate_to_datetime(raw)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                wait = (dt - datetime.now(timezone.utc)).total_seconds()
            except (TypeError, ValueError, IndexError, OverflowError):
                wait = None
    if wait is None or not math.isfinite(wait) or wait < 0:
        wait = fallback
    return min(max(wait, 0.0), MAX_RETRY_WAIT_S)


def _get_with_retry(client: httpx.Client, params: dict[str, Any], max_retries: int = 5) -> dict[str, Any]:
    delay = 1.5
    for attempt in range(max_retries):
        resp = client.get(CTGOV_API_URL, params=params)
        if resp.status_code in (429, 500, 502, 503, 504):
            retry_after = parse_retry_after(resp.headers.get("Retry-After"), delay)
            wait_s = min(max(retry_after, delay), MAX_RETRY_WAIT_S)
            print(f"[fetch] HTTP {resp.status_code}, backing off {wait_s:.1f}s (attempt {attempt + 1}/{max_retries})", flush=True)
            time.sleep(wait_s)
            delay *= 1.8
            continue
        resp.raise_for_status()
        return resp.json()
    raise RuntimeError(f"ClinicalTrials.gov request failed after {max_retries} retries")


def fetch_slice(
    client: httpx.Client,
    query_term: str | None,
    target_count: int,
    seen_ids: set[str],
) -> list[dict[str, Any]]:
    collected: list[dict[str, Any]] = []
    next_token: str | None = None
    while len(collected) < target_count:
        params: dict[str, Any] = {
            "filter.overallStatus": "RECRUITING",
            "pageSize": 100,
        }
        if query_term:
            params["query.term"] = query_term
        if next_token:
            params["pageToken"] = next_token

        data = _get_with_retry(client, params)
        studies = data.get("studies") or []
        if not studies:
            break

        for s in studies:
            parsed = parse_ctgov_study(s)
            if not parsed or parsed["nctId"] in seen_ids:
                continue
            seen_ids.add(parsed["nctId"])
            collected.append(parsed)
            if len(collected) >= target_count:
                break

        next_token = data.get("nextPageToken")
        if not next_token:
            break
        time.sleep(0.5)
    return collected


def ingest_batches(
    trials: list[dict[str, Any]],
    api_url: str,
    batch_size: int = 50,
) -> dict[str, Any]:
    endpoint = f"{api_url.rstrip('/')}/trials/ingest"
    t0 = time.perf_counter()
    total = 0
    embed_ms = 0.0
    db_ms = 0.0

    # POST /trials/ingest is protected by AdminTokenGuard; send x-admin-token when configured.
    admin_token = os.getenv("ADMIN_API_TOKEN", "").strip()
    headers = {"x-admin-token": admin_token} if admin_token else {}

    with httpx.Client(timeout=180.0) as client:
        for start in range(0, len(trials), batch_size):
            batch = trials[start : start + batch_size]
            resp = client.post(endpoint, json={"trials": batch}, headers=headers)
            if resp.status_code in (403, 503):
                raise RuntimeError(
                    f"Ingest rejected with HTTP {resp.status_code}. Set ADMIN_API_TOKEN to the API's "
                    "admin token (or start the API with ENABLE_INGEST=true for local development)."
                )
            resp.raise_for_status()
            payload = resp.json()
            total += int(payload["ingested"])
            embed_ms += float(payload["embedMs"])
            db_ms += float(payload["dbMs"])

            if (start // batch_size) % 5 == 0 or total == len(trials):
                elapsed = time.perf_counter() - t0
                print(
                    f"[ingest] {total}/{len(trials)} trials "
                    f"({total / max(elapsed, 1e-6):.1f} trials/s, elapsed {elapsed:.1f}s)",
                    flush=True,
                )

    return {
        "total_ingested": total,
        "elapsed_s": round(time.perf_counter() - t0, 2),
        "embed_ms": round(embed_ms, 2),
        "db_ms": round(db_ms, 2),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest live RECRUITING trials from ClinicalTrials.gov API v2")
    parser.add_argument("--api-url", default="http://127.0.0.1:4000")
    parser.add_argument("--batch-size", type=int, default=50)
    args = parser.parse_args()

    seen: set[str] = set()
    all_trials: list[dict[str, Any]] = []
    t_fetch = time.perf_counter()
    with httpx.Client(timeout=30.0) as client:
        for term, target in DEFAULT_SLICES:
            label = term or "general-recruiting"
            rows = fetch_slice(client, term, target, seen)
            all_trials.extend(rows)
            print(f"[fetch] slice='{label}' fetched={len(rows)} unique_total={len(all_trials)}", flush=True)
            time.sleep(0.5)

    print(
        f"[fetch] Complete: {len(all_trials)} unique RECRUITING trials fetched in {time.perf_counter() - t_fetch:.1f}s",
        flush=True,
    )
    summary = ingest_batches(all_trials, api_url=args.api_url, batch_size=args.batch_size)
    print(f"[ingest] Summary: {json.dumps(summary)}", flush=True)


if __name__ == "__main__":
    main()
