from __future__ import annotations

import re
from typing import Any

AGE_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(year|month|week|day)s?", re.IGNORECASE)
INC_HEADER_RE = re.compile(r"^\s*(key\s+)?inclusion\s+criteria\s*:?\s*$", re.IGNORECASE)
EXC_HEADER_RE = re.compile(r"^\s*(key\s+)?exclusion\s+criteria\s*:?\s*$", re.IGNORECASE)
BULLET_PREFIX_RE = re.compile(r"^[\s\-*•·]+|(?:^\s*\d+[\.)]\s+)")


def parse_age_years(age_str: str | None) -> int | None:
    """Convert ClinicalTrials.gov age strings like '18 Years', '6 Months' to integer years."""
    if not age_str:
        return None
    m = AGE_RE.search(age_str)
    if not m:
        return None
    val = float(m.group(1))
    unit = m.group(2).lower()
    if unit == "year":
        return int(round(val))
    if unit == "month":
        return int(val // 12)
    if unit == "week":
        return int(val // 52)
    if unit == "day":
        return int(val // 365)
    return None


def split_eligibility_criteria(raw: str | None) -> tuple[list[str], list[str]]:
    """Parse free-text ClinicalTrials.gov eligibilityCriteria into clean inclusion & exclusion lines."""
    if not raw or not raw.strip():
        return [], []

    inclusion: list[str] = []
    exclusion: list[str] = []
    section: str | None = None

    for raw_line in raw.splitlines():
        stripped = raw_line.strip()
        if not stripped:
            continue
        if INC_HEADER_RE.match(stripped):
            section = "inc"
            continue
        if EXC_HEADER_RE.match(stripped):
            section = "exc"
            continue
        # Handle inline headers like "Inclusion Criteria: Must be >= 18 years"
        low = stripped.lower()
        if low.startswith("inclusion criteria:"):
            section = "inc"
            stripped = stripped.split(":", 1)[1].strip()
        elif low.startswith("exclusion criteria:"):
            section = "exc"
            stripped = stripped.split(":", 1)[1].strip()

        cleaned = BULLET_PREFIX_RE.sub("", stripped).strip()
        if len(cleaned) < 5:
            continue

        if section == "exc":
            exclusion.append(cleaned)
        elif section == "inc":
            inclusion.append(cleaned)
        else:
            # Default unheaded lines to inclusion
            inclusion.append(cleaned)

    return inclusion[:50], exclusion[:50]


def parse_ctgov_study(study: dict[str, Any]) -> dict[str, Any] | None:
    """Convert a ClinicalTrials.gov API v2 study object into Protocol Clarifier's normalized schema."""
    proto = study.get("protocolSection") or {}
    ident = proto.get("identificationModule") or {}
    nct_id = (ident.get("nctId") or "").strip()
    brief_title = (ident.get("briefTitle") or "").strip()
    if not nct_id or not brief_title:
        return None

    official_title = (ident.get("officialTitle") or "").strip() or None
    status_mod = proto.get("statusModule") or {}
    overall_status = (status_mod.get("overallStatus") or "UNKNOWN").strip()

    desc_mod = proto.get("descriptionModule") or {}
    brief_summary = (desc_mod.get("briefSummary") or "").strip()
    if not brief_summary:
        brief_summary = (desc_mod.get("detailedDescription") or brief_title).strip()

    cond_mod = proto.get("conditionsModule") or {}
    conditions = [str(c).strip() for c in (cond_mod.get("conditions") or []) if str(c).strip()]

    arms_mod = proto.get("armsInterventionsModule") or {}
    interventions = []
    for iv in arms_mod.get("interventions") or []:
        name = (iv.get("name") or "").strip()
        if name and name not in interventions:
            interventions.append(name)

    design_mod = proto.get("designModule") or {}
    phases = [str(p).strip() for p in (design_mod.get("phases") or []) if str(p).strip()]

    elig_mod = proto.get("eligibilityModule") or {}
    min_age = parse_age_years(elig_mod.get("minimumAge"))
    max_age = parse_age_years(elig_mod.get("maximumAge"))
    sex = (elig_mod.get("sex") or "ALL").strip().upper()
    eligibility_criteria = (elig_mod.get("eligibilityCriteria") or "").strip()
    inclusion_lines, exclusion_lines = split_eligibility_criteria(eligibility_criteria)

    loc_mod = proto.get("contactsLocationsModule") or {}
    locations: list[dict[str, str]] = []
    loc_tokens: list[str] = []
    for loc in (loc_mod.get("locations") or [])[:25]:
        facility = (loc.get("facility") or "").strip()
        city = (loc.get("city") or "").strip()
        state = (loc.get("state") or "").strip()
        country = (loc.get("country") or "").strip()
        if any((facility, city, state, country)):
            locations.append(
                {
                    "facility": facility,
                    "city": city,
                    "state": state,
                    "country": country,
                }
            )
            for part in (city, state, country):
                if part and part not in loc_tokens:
                    loc_tokens.append(part)

    return {
        "nctId": nct_id,
        "briefTitle": brief_title,
        "officialTitle": official_title,
        "briefSummary": brief_summary,
        "conditions": conditions,
        "interventions": interventions,
        "overallStatus": overall_status,
        "phases": phases,
        "minAgeYears": min_age,
        "maxAgeYears": max_age,
        "sex": sex,
        "locations": locations,
        "locationSearch": ", ".join(loc_tokens),
        "eligibilityCriteria": eligibility_criteria,
        "inclusionLines": inclusion_lines,
        "exclusionLines": exclusion_lines,
        "sourceUrl": f"https://clinicaltrials.gov/study/{nct_id}",
    }
