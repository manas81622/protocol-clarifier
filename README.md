# Protocol Clarifier — Constraint-Aware Clinical Trial Engine

**Protocol Clarifier** is a production-grade clinical trial search, reranking, and deterministic **Three-State Eligibility Auditing (`PASS` / `FAIL` / `UNKNOWN`)** engine built on live **ClinicalTrials.gov API v2** data, **PostgreSQL + pgvector**, **NestJS (TypeScript)**, **FastAPI + PyTorch (`sentence-transformers`)**, and **Next.js**.

Patients and clinicians can describe a condition in plain English, supply optional structured labs and clinical history (Age, Sex, ECOG, eGFR/CrCl, HbA1c, ANC, Platelets, Hemoglobin, LVEF, Biomarkers, Prior Therapies), and get constraint-aware trial rankings (`boost`, `filter`, or `audit_only`) where every parsed eligibility threshold is audited deterministically into `PASS`, `FAIL`, or `UNKNOWN`—never hallucinating or guessing missing labs.

---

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

---

## Verified 4-Way Offline Ablation (NIST TREC Clinical Trials 2021)

Evaluated end-to-end against **1,870 real ClinicalTrials.gov trials** (stratified judged pool from official NIST `qrels2021.txt`) and all **75 official TREC CT 2021 patient case narratives** (`topics2021.xml`) with graded human relevance judgments (`0 = not relevant`, `1 = excludes`, `2 = eligible`). Parameters: `topK=10`, `candidateK=25`, `rrfK=60`, 8 CPU cores.

| Mode | Recall@10 | MRR@10 | nDCG@10 | p50 Latency (ms) | p95 Latency (ms) | p99 Latency (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `lexical` | 0.0972 | 0.4687 | 0.1735 | 19.7 | 25.4 | 46.9 |
| `vector` | 0.3188 | 0.8764 | 0.5118 | 48.2 | 125.1 | 286.9 |
| `hybrid` | 0.2394 | 0.8293 | 0.4019 | 63.0 | 84.4 | 207.7 |
| `hybrid_rerank` | 0.3041 | **0.8827** | 0.4853 | 600.6 | 674.4 | 701.9 |

---

## Quick Start

```bash
docker compose up --build -d
python3 eval/ingest_clinicaltrials.py --api-url http://localhost:4000
```
Open `http://localhost:3000`.
