# Protocol Clarifier Offline Evaluation Report (TREC Clinical Trials 2021)

- **Benchmark**: Official NIST TREC Clinical Trials 2021 (`topics2021.xml` + `qrels2021.txt`)
- **Relevance Judgments**: Graded human qrels (`0 = not relevant`, `1 = excludes`, `2 = eligible`)
- **Corpus Size**: 1,870 real ClinicalTrials.gov trials (stratified judged pool across all 75 topics)
- **Evaluated Queries**: 75 official patient case narratives
- **Parameters**: `topK=10`, `candidateK=25`, `rrfK=60`
- **Embedding Model**: `BAAI/bge-small-en-v1.5`
- **Cross-Encoder Reranker**: `cross-encoder/ms-marco-MiniLM-L-6-v2`
- **Hardware**: 8 CPU cores (cpu), Linux-6.12.115+-x86_64-with-glibc2.41
- **Timestamp (UTC)**: 2026-12-17T23:27:23Z

## Results Summary (All 4 Retrieval Modes)

| Mode | Recall@10 | MRR@10 | nDCG@10 | p50 Latency (ms) | p95 Latency (ms) | p99 Latency (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `lexical` | 0.0972 | 0.4687 | 0.1735 | 19.7 | 25.4 | 46.9 |
| `vector` | 0.3188 | 0.8764 | 0.5118 | 48.2 | 125.1 | 286.9 |
| `hybrid` | 0.2394 | 0.8293 | 0.4019 | 63.0 | 84.4 | 207.7 |
| `hybrid_rerank` | 0.3041 | 0.8827 | 0.4853 | 600.6 | 674.4 | 701.9 |

## Key Deltas (`hybrid_rerank` vs. `lexical` baseline)

- **Recall@10**: +0.2070 (0.0972 -> 0.3041)
- **MRR@10**: +0.4139 (0.4687 -> 0.8827)
- **nDCG@10**: +0.3118 (0.1735 -> 0.4853)

