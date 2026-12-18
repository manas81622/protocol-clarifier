from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class EmbedRequest(BaseModel):
    texts: list[str] = Field(..., min_length=1, max_length=256)
    is_query: bool = Field(default=False)


class EmbedResponse(BaseModel):
    model: str
    dimensions: int
    embeddings: list[list[float]]
    latency_ms: float


class RerankCandidate(BaseModel):
    id: str = Field(..., min_length=1)
    text: str = Field(..., min_length=1)


class RerankRequest(BaseModel):
    query: str = Field(..., min_length=1)
    candidates: list[RerankCandidate] = Field(..., min_length=1, max_length=200)
    top_k: int | None = Field(default=None, ge=1, le=200)


class RerankResultItem(BaseModel):
    id: str
    score: float


class RerankResponse(BaseModel):
    model: str
    results: list[RerankResultItem]
    latency_ms: float


class PatientProfile(BaseModel):
    age: int | None = Field(default=None, ge=0, le=120)
    sex: str | None = Field(default=None)
    ecog: int | None = Field(default=None, ge=0, le=5)
    hba1c: float | None = Field(default=None, ge=2.0, le=25.0)
    egfr: float | None = Field(default=None, ge=1.0, le=200.0)
    anc: float | None = Field(default=None, ge=0.0, le=50000.0)
    platelets: float | None = Field(default=None, ge=0.0, le=2000000.0)
    hemoglobin: float | None = Field(default=None, ge=2.0, le=25.0)
    lvef: float | None = Field(default=None, ge=5.0, le=90.0)
    conditions: list[str] = Field(default_factory=list)
    biomarkers: list[str] = Field(default_factory=list)
    prior_therapies: list[str] = Field(default_factory=list, alias="priorTherapies")

    model_config = {"populate_by_name": True}


class EligibilityHighlightRequest(BaseModel):
    query: str = Field(..., min_length=1)
    patient_profile: PatientProfile | None = Field(default=None, alias="patientProfile")
    inclusion_lines: list[str] = Field(default_factory=list, alias="inclusionLines")
    exclusion_lines: list[str] = Field(default_factory=list, alias="exclusionLines")
    max_highlights: int = Field(default=3, ge=1, le=10, alias="maxHighlights")

    model_config = {"populate_by_name": True}


class HighlightedCriterion(BaseModel):
    line: str
    status: Literal["likely_match", "potential_disqualifier"]
    score: float
    matched_terms: list[str] = Field(default_factory=list, alias="matchedTerms")

    model_config = {"populate_by_name": True}


class EligibilityHighlightResponse(BaseModel):
    inclusion_highlights: list[HighlightedCriterion] = Field(alias="inclusionHighlights")
    exclusion_highlights: list[HighlightedCriterion] = Field(alias="exclusionHighlights")
    latency_ms: float = Field(alias="latencyMs")

    model_config = {"populate_by_name": True}


class EligibilityAuditRequest(BaseModel):
    patient_profile: PatientProfile | None = Field(default=None, alias="patientProfile")
    inclusion_lines: list[str] = Field(default_factory=list, alias="inclusionLines")
    exclusion_lines: list[str] = Field(default_factory=list, alias="exclusionLines")
    trial_min_age: int | None = Field(default=None, alias="trialMinAge")
    trial_max_age: int | None = Field(default=None, alias="trialMaxAge")
    trial_sex: str | None = Field(default=None, alias="trialSex")
    max_items_per_section: int = Field(default=8, ge=1, le=20, alias="maxItemsPerSection")

    model_config = {"populate_by_name": True}


class AuditCriterionVerdict(BaseModel):
    line: str
    section: Literal["inclusion", "exclusion"]
    verdict: Literal["PASS", "FAIL", "UNKNOWN"]
    parsed_rule: str = Field(alias="parsedRule")
    patient_value: str | None = Field(default=None, alias="patientValue")
    reason: str

    model_config = {"populate_by_name": True}


class AuditSummary(BaseModel):
    pass_count: int = Field(alias="passCount")
    fail_count: int = Field(alias="failCount")
    unknown_count: int = Field(alias="unknownCount")
    overall_status: Literal["ELIGIBLE_CANDIDATE", "LIKELY_INELIGIBLE", "NEEDS_REVIEW"] = Field(
        alias="overallStatus"
    )

    model_config = {"populate_by_name": True}


class EligibilityAuditResponse(BaseModel):
    summary: AuditSummary
    inclusion_verdicts: list[AuditCriterionVerdict] = Field(alias="inclusionVerdicts")
    exclusion_verdicts: list[AuditCriterionVerdict] = Field(alias="exclusionVerdicts")
    latency_ms: float = Field(alias="latencyMs")

    model_config = {"populate_by_name": True}


class HealthResponse(BaseModel):
    status: str
    embedding_model: str
    reranker_model: str
    embedding_dim: int
    device: str
    models_loaded: bool
