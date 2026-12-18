from __future__ import annotations

import math
import pytest

from eval.metrics import mrr_at_k, ndcg_at_k, percentile, recall_at_k
from eval.parser import parse_age_years, split_eligibility_criteria


def test_metrics_exact():
    qrels = {"NCT1": 2, "NCT2": 1, "NCT3": 0}
    assert recall_at_k(["NCT2", "NCT1"], qrels, k=2) == pytest.approx(1.0)
    assert mrr_at_k(["NCT3", "NCT2", "NCT1"], qrels, k=3) == pytest.approx(0.5)
    dcg = (2**1 - 1) / math.log2(2) + (2**2 - 1) / math.log2(3)
    idcg = (2**2 - 1) / math.log2(2) + (2**1 - 1) / math.log2(3)
    assert ndcg_at_k(["NCT2", "NCT1"], qrels, k=2) == pytest.approx(dcg / idcg)
    assert percentile([10.0, 20.0, 30.0, 40.0], 50) == pytest.approx(25.0)


def test_parse_age_years():
    assert parse_age_years("18 Years") == 18
    assert parse_age_years("6 Months") == 0
    assert parse_age_years("24 Months") == 2
    assert parse_age_years(None) is None


def test_split_eligibility_criteria():
    raw = """
    Inclusion Criteria:
    * Histologically confirmed NSCLC with EGFR mutation
    * Age >= 18 years

    Exclusion Criteria:
    - Active brain metastases
    - Pregnant or nursing women
    """
    inc, exc = split_eligibility_criteria(raw)
    assert len(inc) == 2
    assert "EGFR" in inc[0]
    assert len(exc) == 2
    assert "brain metastases" in exc[0]
