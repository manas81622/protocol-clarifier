from __future__ import annotations

import re
from typing import Callable, Sequence

import numpy as np

from app.models import HighlightedCriterion, PatientProfile

# High-signal clinical / biomarker / therapy terms that deserve extra boost when matched
CLINICAL_KEY_TERMS = {
    "egfr", "alk", "kras", "ros1", "braf", "her2", "brca", "brca1", "brca2",
    "pd-l1", "pdl1", "pd-1", "pd1", "msi-h", "tmb", "ntrk", "met", "ret",
    "chemo", "chemotherapy", "platinum", "cisplatin", "carboplatin", "osimertinib",
    "immunotherapy", "checkpoint", "radiation", "radiotherapy", "surgery",
    "nsclc", "sclc", "adenocarcinoma", "carcinoma", "melanoma", "leukemia", "lymphoma",
    "metastatic", "unresectable", "refractory", "relapsed", "recurrent",
    "stage", "diabetes", "insulin", "metformin", "a1c", "hba1c", "hypertension",
    "heart", "stroke", "alzheimer", "parkinson", "epilepsy", "asthma", "copd",
    "pregnant", "pregnancy", "hiv", "hepatitis", "renal", "hepatic", "brain", "cns",
}

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
    "in", "is", "it", "of", "on", "or", "that", "the", "to", "was", "were", "will",
    "with", "after", "before", "patient", "patients", "trial", "trials", "study",
}

TOKEN_RE = re.compile(r"[a-z0-9][a-z0-9\-+]*")


def extract_terms(text: str) -> set[str]:
    raw = TOKEN_RE.findall(text.lower())
    terms: set[str] = set()
    for tok in raw:
        if len(tok) < 2 or tok in STOPWORDS:
            continue
        terms.add(tok)
        # Light stem alias for chemo <-> chemotherapy
        if tok == "chemo":
            terms.add("chemotherapy")
        elif tok == "chemotherapy":
            terms.add("chemo")
        elif tok in ("pdl1", "pd-l1"):
            terms.update({"pdl1", "pd-l1"})
    return terms


def _build_query_context(query: str, profile: PatientProfile | None) -> str:
    parts = [query.strip()]
    if profile:
        if profile.conditions:
            parts.append("Conditions: " + ", ".join(profile.conditions))
        if profile.age is not None:
            parts.append(f"Age {profile.age} years")
        if profile.sex:
            parts.append(f"Sex {profile.sex}")
    return " | ".join(p for p in parts if p)


def score_eligibility_lines(
    query: str,
    inclusion_lines: Sequence[str],
    exclusion_lines: Sequence[str],
    embed_fn: Callable[[Sequence[str], bool], tuple[list[list[float]], float]],
    profile: PatientProfile | None = None,
    max_highlights: int = 3,
) -> tuple[list[HighlightedCriterion], list[HighlightedCriterion]]:
    query_ctx = _build_query_context(query, profile)
    query_terms = extract_terms(query_ctx)

    clean_inc = [line.strip() for line in inclusion_lines if line and len(line.strip()) >= 8][:40]
    clean_exc = [line.strip() for line in exclusion_lines if line and len(line.strip()) >= 8][:40]

    if not clean_inc and not clean_exc:
        return [], []

    q_vecs, _ = embed_fn([query_ctx], True)
    q_vec = np.asarray(q_vecs[0], dtype=np.float32)

    all_lines = clean_inc + clean_exc
    line_vecs, _ = embed_fn(all_lines, False)
    line_mat = np.asarray(line_vecs, dtype=np.float32)

    # Vectors are L2-normalized, so dot product == cosine similarity
    sims = line_mat @ q_vec

    def _rank_block(
        lines: Sequence[str],
        sim_slice: np.ndarray,
        status: str,
        min_score: float,
    ) -> list[HighlightedCriterion]:
        scored: list[HighlightedCriterion] = []
        for line, sim in zip(lines, sim_slice):
            line_terms = extract_terms(line)
            overlap = sorted(query_terms & line_terms)
            clinical_hits = [t for t in overlap if t in CLINICAL_KEY_TERMS]
            # Weighted blend of semantic cosine similarity + exact clinical/lexical overlap
            lexical_bonus = min(0.25, 0.05 * len(overlap) + 0.08 * len(clinical_hits))
            final_score = float(sim) + lexical_bonus
            if final_score >= min_score or clinical_hits:
                scored.append(
                    HighlightedCriterion(
                        line=line,
                        status=status,  # type: ignore[arg-type]
                        score=round(min(1.0, max(0.0, final_score)), 4),
                        matched_terms=overlap[:8],
                    )
                )
        scored.sort(key=lambda item: item.score, reverse=True)
        return scored[:max_highlights]

    inc_sims = sims[: len(clean_inc)]
    exc_sims = sims[len(clean_inc) :]

    inc_highlights = _rank_block(clean_inc, inc_sims, "likely_match", min_score=0.52)
    exc_highlights = _rank_block(clean_exc, exc_sims, "potential_disqualifier", min_score=0.55)
    return inc_highlights, exc_highlights
