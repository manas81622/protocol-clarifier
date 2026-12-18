from __future__ import annotations

import os
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

os.environ["ML_SKIP_STARTUP_LOAD"] = "1"

from app import main  # noqa: E402


def test_health_endpoint():
    with TestClient(main.app) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["embedding_dim"] == 384
        assert "embedding_model" in body


def test_embed_endpoint(monkeypatch):
    mock_embed = MagicMock(return_value=([[0.5, 0.5, 0.5, 0.5]], 1.2))
    monkeypatch.setattr(main.engine, "embed", mock_embed)
    with TestClient(main.app) as client:
        resp = client.post("/embed", json={"texts": ["lung cancer EGFR"], "is_query": True})
        assert resp.status_code == 200
        assert resp.json()["dimensions"] == 4


def test_rerank_endpoint(monkeypatch):
    mock_rerank = MagicMock(return_value=([("NCT2", 8.5), ("NCT1", 3.1)], 4.0))
    monkeypatch.setattr(main.engine, "rerank", mock_rerank)
    with TestClient(main.app) as client:
        resp = client.post(
            "/rerank",
            json={
                "query": "EGFR lung cancer",
                "candidates": [
                    {"id": "NCT1", "text": "Diabetes study"},
                    {"id": "NCT2", "text": "NSCLC EGFR mutation after platinum chemo"},
                ],
                "top_k": 2,
            },
        )
        assert resp.status_code == 200
        assert [r["id"] for r in resp.json()["results"]] == ["NCT2", "NCT1"]


def test_eligibility_highlight_endpoint(monkeypatch):
    def fake_embed(texts, is_query=False):
        vecs = []
        for t in texts:
            low = t.lower()
            if "egfr" in low or "chemo" in low:
                vecs.append([1.0, 0.0])
            else:
                vecs.append([0.0, 1.0])
        return vecs, 0.5

    monkeypatch.setattr(main.engine, "embed", fake_embed)
    with TestClient(main.app) as client:
        resp = client.post(
            "/eligibility/highlight",
            json={
                "query": "lung cancer after chemo failed EGFR",
                "inclusionLines": [
                    "Histologically confirmed NSCLC with EGFR exon 19 deletion",
                    "Able to sign informed consent form",
                ],
                "exclusionLines": [
                    "Prior EGFR tyrosine kinase inhibitor or platinum chemotherapy within 14 days",
                    "Uncontrolled hypertension",
                ],
                "maxHighlights": 2,
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["inclusionHighlights"]) >= 1
        assert data["inclusionHighlights"][0]["status"] == "likely_match"
        assert "egfr" in data["inclusionHighlights"][0]["matchedTerms"]
        assert len(data["exclusionHighlights"]) >= 1
        assert data["exclusionHighlights"][0]["status"] == "potential_disqualifier"
