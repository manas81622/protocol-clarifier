from __future__ import annotations

from contextlib import asynccontextmanager
import logging
import os
import time

from fastapi import FastAPI, HTTPException

from app.auditor import audit_trial_eligibility
from app.eligibility import score_eligibility_lines
from app.engine import MLEngine
from app.models import (
    EligibilityAuditRequest,
    EligibilityAuditResponse,
    EligibilityHighlightRequest,
    EligibilityHighlightResponse,
    EmbedRequest,
    EmbedResponse,
    HealthResponse,
    RerankRequest,
    RerankResponse,
    RerankResultItem,
)

logger = logging.getLogger(__name__)

engine = MLEngine()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.getenv("ML_SKIP_STARTUP_LOAD", "0") != "1":
        engine.load()
    yield


app = FastAPI(
    title="Protocol Clarifier ML & Eligibility Auditor Service",
    version="1.0.0",
    description="Dense embeddings, cross-encoder reranking, eligibility line highlighting, and deterministic three-state clinical constraint auditing.",
    lifespan=lifespan,
)


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok" if engine.is_loaded else "initializing",
        embedding_model=engine.embedding_model_name,
        reranker_model=engine.reranker_model_name,
        embedding_dim=engine.embedding_dim,
        device=engine.device,
        models_loaded=engine.is_loaded,
    )


@app.post("/embed", response_model=EmbedResponse)
def embed(req: EmbedRequest) -> EmbedResponse:
    try:
        vectors, latency_ms = engine.embed(req.texts, is_query=req.is_query)
    except Exception as exc:
        logger.exception("Embedding failed")
        raise HTTPException(status_code=500, detail="Internal ML service error") from exc

    return EmbedResponse(
        model=engine.embedding_model_name,
        dimensions=len(vectors[0]) if vectors else engine.embedding_dim,
        embeddings=vectors,
        latency_ms=latency_ms,
    )


@app.post("/rerank", response_model=RerankResponse)
def rerank(req: RerankRequest) -> RerankResponse:
    try:
        candidates = [(c.id, c.text) for c in req.candidates]
        ranked, latency_ms = engine.rerank(
            query=req.query, candidates=candidates, top_k=req.top_k
        )
    except Exception as exc:
        logger.exception("Reranking failed")
        raise HTTPException(status_code=500, detail="Internal ML service error") from exc

    return RerankResponse(
        model=engine.reranker_model_name,
        results=[RerankResultItem(id=doc_id, score=score) for doc_id, score in ranked],
        latency_ms=latency_ms,
    )


@app.post("/eligibility/highlight", response_model=EligibilityHighlightResponse)
def highlight_eligibility(
    req: EligibilityHighlightRequest,
) -> EligibilityHighlightResponse:
    t0 = time.perf_counter()
    try:
        inc, exc = score_eligibility_lines(
            query=req.query,
            inclusion_lines=req.inclusion_lines,
            exclusion_lines=req.exclusion_lines,
            embed_fn=engine.embed,
            profile=req.patient_profile,
            max_highlights=req.max_highlights,
        )
    except Exception as err:
        logger.exception("Eligibility highlighting failed")
        raise HTTPException(status_code=500, detail="Internal ML service error") from err
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return EligibilityHighlightResponse(
        inclusionHighlights=inc,
        exclusionHighlights=exc,
        latencyMs=latency_ms,
    )


@app.post("/eligibility/audit", response_model=EligibilityAuditResponse)
def audit_eligibility(req: EligibilityAuditRequest) -> EligibilityAuditResponse:
    t0 = time.perf_counter()
    try:
        result = audit_trial_eligibility(
            profile=req.patient_profile,
            inclusion_lines=req.inclusion_lines,
            exclusion_lines=req.exclusion_lines,
            trial_min_age=req.trial_min_age,
            trial_max_age=req.trial_max_age,
            trial_sex=req.trial_sex,
            max_items_per_section=req.max_items_per_section,
        )
    except Exception as exc:
        logger.exception("Eligibility audit failed")
        raise HTTPException(status_code=500, detail="Internal ML service error") from exc
    result.latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return result
