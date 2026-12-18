# Protocol Clarifier

Clinical trial search, hybrid reranking, and deterministic eligibility auditing (`PASS` / `FAIL` / `UNKNOWN`) over live ClinicalTrials.gov API v2 studies.

![Next.js 15](https://img.shields.io/badge/Next.js-15-0F172A?style=flat-square)
![NestJS 11](https://img.shields.io/badge/NestJS-11-0F766E?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-PyTorch-1D4ED8?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector%20%2B%20tsvector-334155?style=flat-square)

![Protocol Clarifier Search and Eligibility Auditor](docs/screenshots/01-search-eligibility-auditor.png)

## What It Does

Clinical trial eligibility criteria are written as dense free-text inclusion and exclusion lists full of numeric cutoffs (eGFR, HbA1c, ANC, platelets, LVEF, ECOG, age ranges, prior therapies). Keyword search alone misses plain-English symptom descriptions, while dense embeddings alone can surface trials whose lab thresholds quietly disqualify the patient.

Protocol Clarifier splits the problem into two stages:

1. **Four-mode retrieval over PostgreSQL**: Indexes 1,300 live `RECRUITING` studies from ClinicalTrials.gov API v2 with both a `tsvector` GIN index and a 384-dim `pgvector` HNSW cosine index (`BAAI/bge-small-en-v1.5`), fused via Reciprocal Rank Fusion (`rrfK = 60`) and optionally reranked with a cross-encoder (`ms-marco-MiniLM-L-6-v2`).
2. **Deterministic Three-State Eligibility Auditor**: Parses numeric lab thresholds, biomarkers, and prior-therapy constraints from protocol text (`services/ml-service/app/auditor.py`) and checks them against optional patient labs. Every rule evaluates to `PASS`, `FAIL`, or `UNKNOWN` (explicitly marking missing labs instead of guessing). The NestJS `POST /search` endpoint supports three constraint modes: `boost` (re-ranks using pass/fail counts), `filter` (drops deterministic `FAIL` trials), and `audit_only` (keeps raw retrieval order).

## Architecture

```mermaid
flowchart LR
  UI["Next.js Web UI<br/>(apps/web :3000)"] -->|POST /search + patientProfile| API["NestJS Core API<br/>(apps/api :4000)"]
  CT["ClinicalTrials.gov API v2"] -->|eval/ingest_clinicaltrials.py| API
  API -->|SQL + Filters: tsvector GIN| PG["PostgreSQL + pgvector<br/>(protocol_clarifier DB)"]
  API -->|SQL + Filters: vector HNSW| PG
  API -->|POST /embed, /rerank,<br/>/eligibility/audit| ML["FastAPI ML & Auditor Service<br/>(services/ml-service :8001)"]
  ML --- BGE["BAAI/bge-small-en-v1.5<br/>(384-dim dense bi-encoder)"]
  ML --- CE["ms-marco-MiniLM-L-6-v2<br/>(cross-encoder reranker)"]
  ML --- AUD["Deterministic Three-State<br/>Eligibility Auditor (PASS/FAIL/UNKNOWN)"]
```

## Offline Evaluation (NIST TREC Clinical Trials 2021)

Evaluated end-to-end against **1,870 real ClinicalTrials.gov trials** (stratified judged pool from official NIST `qrels2021.txt`) and all **75 official TREC CT 2021 patient case narratives** (`topics2021.xml`) with graded human relevance judgments (`0 = not relevant`, `1 = excludes`, `2 = eligible`). Parameters: `topK = 10`, `candidateK = 25`, `rrfK = 60`, 8 CPU cores.

![Protocol Clarifier TREC CT 2021 Benchmark](docs/screenshots/02-trec-benchmark.png)

| Mode | Recall@10 | MRR@10 | nDCG@10 | p50 Latency (ms) | p95 Latency (ms) | p99 Latency (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `lexical` | 0.0972 | 0.4687 | 0.1735 | 19.7 | 25.4 | 46.9 |
| `vector` | 0.3188 | 0.8764 | 0.5118 | 48.2 | 125.1 | 286.9 |
| `hybrid` | 0.2394 | 0.8293 | 0.4019 | 63.0 | 84.4 | 207.7 |
| `hybrid_rerank` | 0.3041 | **0.8827** | 0.4853 | 600.6 | 674.4 | 701.9 |

## Tradeoffs & Notes

- **Cross-encoder latency vs. ranking precision**: On 8 CPU cores, `hybrid_rerank` pushes MRR@10 from `0.4687` (lexical) to `0.8827` (+88.3%), at the cost of `674.4 ms` p95 latency compared to `25.4 ms` for `lexical` and `84.4 ms` for `hybrid` RRF. Most of that time (`541 ms` mean) is the cross-encoder scoring 25 candidates on CPU. Moving `ms-marco-MiniLM-L-6-v2` to a GPU or ONNX INT8 runtime would cut p95 well under 100 ms; keeping all four modes selectable in the UI makes that latency/quality tradeoff visible.
- **Why dense vector beats unweighted RRF on nDCG@10 here**: TREC CT 2021 topics are multi-sentence clinical narratives rather than short keyword queries. Pure `tsvector` lexical matching has low recall (`0.0972`) on long narratives, so giving lexical and vector equal weight in unweighted RRF (`hybrid`) pulls nDCG@10 down slightly (`0.4019`) relative to pure `vector` (`0.5118`) until the cross-encoder reranker recovers top-rank precision (`0.8827` MRR@10).
- **Why the eligibility auditor is deterministic instead of an LLM**: An LLM summarizing inclusion criteria can silently infer or hallucinate lab values that the patient never entered. Parsing explicit numeric bounds (e.g. `eGFR >= 45 mL/min`, `HbA1c <= 8.5%`, `ECOG 0-1`) with regex and typed comparators runs in ~22-45 ms across a result page, is unit-testable, and guarantees that any missing patient lab produces `UNKNOWN` rather than a false `PASS`. The tradeoff is narrower coverage on unusually phrased free-text rules, which still surface as readable protocol lines for manual review.

## Quick Start

```bash
cp .env.example .env          # then set POSTGRES_PASSWORD and ADMIN_API_TOKEN
docker compose up --build -d
# POST /trials/ingest requires the admin token (sent as the x-admin-token header)
ADMIN_API_TOKEN=<your ADMIN_API_TOKEN from .env> python3 eval/ingest_clinicaltrials.py --api-url http://localhost:4000
```

Open `http://localhost:3000`.

All published container ports are bound to `127.0.0.1` only. `POSTGRES_PASSWORD` is required (no default), and the API builds its `DATABASE_URL` from `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`. When running the NestJS API outside Docker, export `DATABASE_URL` yourself; the API refuses to start without it.

### Security configuration

| Variable | Purpose |
| --- | --- |
| `ADMIN_API_TOKEN` | Secret required in the `x-admin-token` header for `POST /trials/ingest` (constant-time comparison). If unset, ingest returns `503` unless `ENABLE_INGEST=true` (local development only). |
| `ENABLE_INGEST` | Set to `true` only for local development without an admin token. Defaults to `false`. |
| `CORS_ORIGINS` | Comma-separated browser origins allowed to call the API. Defaults to `http://localhost:3000`. |
| `JSON_BODY_LIMIT` | JSON request body limit. Defaults to `2mb`. |

The API also sends `helmet` security headers and rate-limits each client IP to 120 requests per minute. Ingested `sourceUrl` values must start with `https://clinicaltrials.gov/`.

## Verification & Tests

```bash
# One-time: create the Python virtualenv from the repo root
python3 -m venv .venv
.venv/bin/pip install -r services/ml-service/requirements.txt -r eval/requirements.txt

# Python ML service & deterministic auditor tests (pytest.ini sets pythonpath, so run from the repo root)
.venv/bin/pytest services/ml-service/tests eval/tests

# NestJS API unit tests & build
cd apps/api && npm test && npm run build

# Next.js web production build
cd apps/web && npm run build
```

## License

MIT © 2026 Manas Dhivare. See [LICENSE](LICENSE).
