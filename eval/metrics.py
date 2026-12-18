from __future__ import annotations

import math
from typing import Mapping, Sequence


def recall_at_k(
    ranked_doc_ids: Sequence[str],
    qrels: Mapping[str, int],
    k: int = 10,
) -> float:
    if k <= 0:
        raise ValueError("k must be positive")
    relevant = {doc_id for doc_id, rel in qrels.items() if rel > 0}
    if not relevant:
        return 0.0
    hits = sum(1 for doc_id in ranked_doc_ids[:k] if doc_id in relevant)
    return hits / len(relevant)


def mrr_at_k(
    ranked_doc_ids: Sequence[str],
    qrels: Mapping[str, int],
    k: int = 10,
) -> float:
    if k <= 0:
        raise ValueError("k must be positive")
    for idx, doc_id in enumerate(ranked_doc_ids[:k], start=1):
        if qrels.get(doc_id, 0) > 0:
            return 1.0 / idx
    return 0.0


def ndcg_at_k(
    ranked_doc_ids: Sequence[str],
    qrels: Mapping[str, int],
    k: int = 10,
) -> float:
    if k <= 0:
        raise ValueError("k must be positive")

    def _dcg(rels: Sequence[int]) -> float:
        return sum(
            ((2**rel) - 1) / math.log2(rank + 1)
            for rank, rel in enumerate(rels[:k], start=1)
            if rel > 0
        )

    ideal_rels = sorted((rel for rel in qrels.values() if rel > 0), reverse=True)
    idcg = _dcg(ideal_rels)
    if idcg == 0.0:
        return 0.0

    actual_rels = [qrels.get(doc_id, 0) for doc_id in ranked_doc_ids[:k]]
    return _dcg(actual_rels) / idcg


def percentile(values: Sequence[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    if len(ordered) == 1:
        return float(ordered[0])
    pos = (pct / 100.0) * (len(ordered) - 1)
    lo = math.floor(pos)
    hi = math.ceil(pos)
    if lo == hi:
        return float(ordered[lo])
    frac = pos - lo
    return float(ordered[lo] + frac * (ordered[hi] - ordered[lo]))
