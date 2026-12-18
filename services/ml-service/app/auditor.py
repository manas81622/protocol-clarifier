from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Literal, Sequence

from app.models import (
    AuditCriterionVerdict,
    AuditSummary,
    EligibilityAuditResponse,
    PatientProfile,
)

VerdictState = Literal["PASS", "FAIL", "UNKNOWN"]


@dataclass(frozen=True)
class NumericBound:
    metric: str
    label: str
    unit: str
    min_val: float | None = None
    max_val: float | None = None
    min_inclusive: bool = True
    max_inclusive: bool = True

    def format_rule(self) -> str:
        u = f" {self.unit}" if self.unit else ""
        if self.min_val is not None and self.max_val is not None:
            return f"{self.label} {self._fmt(self.min_val)}–{self._fmt(self.max_val)}{u}"
        if self.min_val is not None:
            op = ">=" if self.min_inclusive else ">"
            return f"{self.label} {op} {self._fmt(self.min_val)}{u}"
        if self.max_val is not None:
            op = "<=" if self.max_inclusive else "<"
            return f"{self.label} {op} {self._fmt(self.max_val)}{u}"
        return self.label

    @staticmethod
    def _fmt(v: float) -> str:
        return str(int(v)) if v.is_integer() else f"{v:g}"

    def satisfies(self, value: float) -> bool:
        if self.min_val is not None:
            if self.min_inclusive and value < self.min_val:
                return False
            if not self.min_inclusive and value <= self.min_val:
                return False
        if self.max_val is not None:
            if self.max_inclusive and value > self.max_val:
                return False
            if not self.max_inclusive and value >= self.max_val:
                return False
        return True


OP_PATTERN = r"(?:>=|<=|≥|≤|>|<|at\s+least|at\s+most|greater\s+than\s+or\s+equal\s+to|less\s+than\s+or\s+equal\s+to|greater\s+than|less\s+than|older\s+than|younger\s+than|above|below|of)"
NUM_PATTERN = r"(\d+(?:,\d{3})*(?:\.\d+)?)"


def _parse_num(s: str) -> float:
    return float(s.replace(",", ""))


def _parse_op_bound(
    metric: str,
    label: str,
    unit: str,
    op_raw: str,
    val: float,
) -> NumericBound:
    op = " ".join(op_raw.lower().split())
    if op in (">=", "≥", "at least", "greater than or equal to"):
        return NumericBound(metric, label, unit, min_val=val, min_inclusive=True)
    if op in (">", "greater than", "older than", "above"):
        return NumericBound(metric, label, unit, min_val=val, min_inclusive=False)
    if op in ("<=", "≤", "at most", "less than or equal to"):
        return NumericBound(metric, label, unit, max_val=val, max_inclusive=True)
    if op in ("<", "less than", "younger than", "below"):
        return NumericBound(metric, label, unit, max_val=val, max_inclusive=False)
    if metric == "ecog":
        return NumericBound(metric, label, unit, min_val=0.0, max_val=val)
    return NumericBound(metric, label, unit, min_val=val, min_inclusive=True)


def _normalize_value(metric: str, val: float) -> float:
    if metric == "anc" and val >= 50:
        return round(val / 1000.0, 3)
    if metric == "platelets" and val < 1000:
        return round(val * 1000.0, 1)
    return val


def parse_numeric_constraints(line: str) -> list[NumericBound]:
    bounds: list[NumericBound] = []

    m = re.search(
        r"(?:age[ds]?|between)\s+(\d{1,3})\s*(?:to|and|-|–)\s*(\d{1,3})\s*(?:years?|yrs?)?",
        line,
        re.IGNORECASE,
    )
    if m:
        lo, hi = float(m.group(1)), float(m.group(2))
        if 0 <= lo < hi <= 120:
            bounds.append(NumericBound("age", "Age", "yrs", min_val=lo, max_val=hi))
    else:
        m = re.search(
            rf"(?:age[ds]?|patients?)\s+(?:is\s+|are\s+)?({OP_PATTERN})\s*(\d{{1,3}})\s*(?:years?|yrs?)",
            line,
            re.IGNORECASE,
        )
        if m:
            val = float(m.group(2))
            if 0 <= val <= 120:
                bounds.append(_parse_op_bound("age", "Age", "yrs", m.group(1), val))

    m_ecog_range = re.search(
        r"ecog(?:\s+performance\s+status|\s+ps|\s+score)?(?:\s+of)?\s*[:=]?\s*([0-4])\s*(?:-|–|to|or|/)\s*([0-4])",
        line,
        re.IGNORECASE,
    )
    if m_ecog_range:
        lo, hi = float(m_ecog_range.group(1)), float(m_ecog_range.group(2))
        bounds.append(NumericBound("ecog", "ECOG", "", min_val=min(lo, hi), max_val=max(lo, hi)))
    else:
        m_ecog_op = re.search(
            rf"ecog(?:\s+performance\s+status|\s+ps|\s+score)?(?:\s+of)?\s*({OP_PATTERN})\s*([0-4])",
            line,
            re.IGNORECASE,
        )
        if m_ecog_op:
            bounds.append(_parse_op_bound("ecog", "ECOG", "", m_ecog_op.group(1), float(m_ecog_op.group(2))))

    m_a1c_range = re.search(
        r"(?:hba1c|a1c)(?:\s+level|\s+of|\s+between)?\s*[:=]?\s*(\d+(?:\.\d+)?)%?\s*(?:to|and|-|–)\s*(\d+(?:\.\d+)?)%",
        line,
        re.IGNORECASE,
    )
    if m_a1c_range:
        bounds.append(
            NumericBound("hba1c", "HbA1c", "%", min_val=float(m_a1c_range.group(1)), max_val=float(m_a1c_range.group(2)))
        )
    else:
        m_a1c_op = re.search(
            rf"(?:hba1c|a1c)(?:\s+level)?\s*({OP_PATTERN})\s*(\d+(?:\.\d+)?)%?",
            line,
            re.IGNORECASE,
        )
        if m_a1c_op:
            bounds.append(_parse_op_bound("hba1c", "HbA1c", "%", m_a1c_op.group(1), float(m_a1c_op.group(2))))

    m_egfr = re.search(
        rf"(?:egfr|crcl|creatinine\s+clearance)\s*(?:of\s*)?({OP_PATTERN})\s*{NUM_PATTERN}\s*(?:ml/min|mL/min|ml\s*/\s*min)?",
        line,
        re.IGNORECASE,
    )
    if m_egfr:
        val = _parse_num(m_egfr.group(2))
        if 5 <= val <= 150:
            bounds.append(_parse_op_bound("egfr", "eGFR/CrCl", "mL/min", m_egfr.group(1), val))

    m_anc = re.search(
        rf"(?:anc|absolute\s+neutrophil\s+count)\s*(?:of\s*)?({OP_PATTERN})\s*{NUM_PATTERN}",
        line,
        re.IGNORECASE,
    )
    if m_anc:
        val = _normalize_value("anc", _parse_num(m_anc.group(2)))
        if 0.1 <= val <= 20.0:
            bounds.append(_parse_op_bound("anc", "ANC", "x10^9/L", m_anc.group(1), val))

    m_plt = re.search(
        rf"(?:platelets?|plt)(?:\s+count)?\s*(?:of\s*)?({OP_PATTERN})\s*{NUM_PATTERN}",
        line,
        re.IGNORECASE,
    )
    if m_plt:
        val = _normalize_value("platelets", _parse_num(m_plt.group(2)))
        if 10_000 <= val <= 1_000_000:
            bounds.append(_parse_op_bound("platelets", "Platelets", "/uL", m_plt.group(1), val))

    m_hb = re.search(
        rf"(?:hemoglobin|hgb|\bhb\b)\s*(?:of\s*)?({OP_PATTERN})\s*{NUM_PATTERN}",
        line,
        re.IGNORECASE,
    )
    if m_hb:
        val = _parse_num(m_hb.group(2))
        if 4.0 <= val <= 20.0:
            bounds.append(_parse_op_bound("hemoglobin", "Hemoglobin", "g/dL", m_hb.group(1), val))

    m_lvef = re.search(
        rf"(?:lvef|left\s+ventricular\s+ejection\s+fraction)\s*(?:of\s*)?({OP_PATTERN})\s*{NUM_PATTERN}%?",
        line,
        re.IGNORECASE,
    )
    if m_lvef:
        val = _parse_num(m_lvef.group(2))
        if 10 <= val <= 85:
            bounds.append(_parse_op_bound("lvef", "LVEF", "%", m_lvef.group(1), val))

    return bounds


BIOMARKER_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("EGFR", re.compile(r"\begfr\b(?!\s*[-]?\s*tki|\s*(?:>=|<=|>|<|≥|≤)\s*\d+\s*ml)", re.IGNORECASE)),
    ("ALK", re.compile(r"\balk\b", re.IGNORECASE)),
    ("KRAS", re.compile(r"\bkras\b", re.IGNORECASE)),
    ("ROS1", re.compile(r"\bros1\b", re.IGNORECASE)),
    ("BRAF", re.compile(r"\bbraf\b", re.IGNORECASE)),
    ("HER2", re.compile(r"\bher2\b", re.IGNORECASE)),
    ("BRCA", re.compile(r"\bbrca[12]?\b", re.IGNORECASE)),
    ("PD-L1", re.compile(r"\bpd-?l1\b", re.IGNORECASE)),
    ("MSI-H", re.compile(r"\bmsi-?h\b", re.IGNORECASE)),
]

NEGATED_THERAPY_RE = re.compile(
    r"\b(?:must\s+not\s+(?:have|be|receive)|no\s+prior|without\s+prior|prior\s+.{0,40}\bis\s+not\s+(?:allowed|permitted)|cannot\s+have\s+(?:received|had)|have\s+not\s+(?:previously\s+)?(?:received|had)|not\s+(?:previously\s+)?(?:received|treated)|excluded|na[iï]ve\s+to)\b",
    re.IGNORECASE,
)

THERAPY_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("EGFR-TKI", re.compile(r"\begfr[\s-]?tki\b|\bosimertinib\b", re.IGNORECASE)),
    ("platinum chemotherapy", re.compile(r"\bplatinum\b|\bcisplatin\b|\bcarboplatin\b", re.IGNORECASE)),
    ("chemotherapy", re.compile(r"\bchemo(?:therapy)?\b", re.IGNORECASE)),
    ("immunotherapy", re.compile(r"\bimmunotherapy\b|\bcheckpoint\s+inhibitor\b|\bpd-?1\b", re.IGNORECASE)),
]


def _get_patient_metric(profile: PatientProfile, metric: str) -> float | None:
    raw = getattr(profile, metric, None)
    if raw is None:
        return None
    return _normalize_value(metric, float(raw))


def _norm_set(items: Sequence[str]) -> set[str]:
    out: set[str] = set()
    for s in items:
        low = s.strip().lower()
        if not low:
            continue
        out.add(low)
        if low in ("chemo", "chemotherapy"):
            out.update({"chemo", "chemotherapy"})
        if low in ("pdl1", "pd-l1"):
            out.update({"pdl1", "pd-l1"})
        if low in ("egfr-tki", "egfr tki", "osimertinib"):
            out.update({"egfr-tki", "egfr tki", "osimertinib"})
        if "platinum" in low:
            out.update({"platinum", "platinum chemotherapy", "chemotherapy", "chemo"})
    return out


def audit_trial_eligibility(
    profile: PatientProfile | None,
    inclusion_lines: Sequence[str],
    exclusion_lines: Sequence[str],
    trial_min_age: int | None = None,
    trial_max_age: int | None = None,
    trial_sex: str | None = None,
    max_items_per_section: int = 8,
) -> EligibilityAuditResponse:
    prof = profile or PatientProfile()
    patient_biomarkers = _norm_set(prof.biomarkers)
    patient_therapies = _norm_set(prof.prior_therapies)
    patient_conditions = _norm_set(prof.conditions)

    inc_verdicts: list[AuditCriterionVerdict] = []
    exc_verdicts: list[AuditCriterionVerdict] = []

    if trial_min_age is not None or trial_max_age is not None:
        b = NumericBound(
            "age",
            "Age",
            "yrs",
            min_val=float(trial_min_age) if trial_min_age is not None else None,
            max_val=float(trial_max_age) if trial_max_age is not None else None,
        )
        if prof.age is not None:
            ok = b.satisfies(float(prof.age))
            inc_verdicts.append(
                AuditCriterionVerdict(
                    line=f"Protocol Age Eligibility: {b.format_rule()}",
                    section="inclusion",
                    verdict="PASS" if ok else "FAIL",
                    parsedRule=b.format_rule(),
                    patientValue=f"{prof.age} yrs",
                    reason=f"{b.format_rule()} | patient: {prof.age} yrs -> {'PASS' if ok else 'FAIL'}",
                )
            )
        else:
            inc_verdicts.append(
                AuditCriterionVerdict(
                    line=f"Protocol Age Eligibility: {b.format_rule()}",
                    section="inclusion",
                    verdict="UNKNOWN",
                    parsedRule=b.format_rule(),
                    patientValue=None,
                    reason=f"Requires {b.format_rule()} (provide patient age to verify)",
                )
            )

    if trial_sex and trial_sex.upper() in ("MALE", "FEMALE"):
        req_sex = trial_sex.upper()
        if prof.sex:
            ok = prof.sex.upper() == req_sex
            inc_verdicts.append(
                AuditCriterionVerdict(
                    line=f"Protocol Sex Eligibility: {req_sex} only",
                    section="inclusion",
                    verdict="PASS" if ok else "FAIL",
                    parsedRule=f"Sex = {req_sex}",
                    patientValue=prof.sex.upper(),
                    reason=f"Sex = {req_sex} | patient: {prof.sex.upper()} -> {'PASS' if ok else 'FAIL'}",
                )
            )
        else:
            inc_verdicts.append(
                AuditCriterionVerdict(
                    line=f"Protocol Sex Eligibility: {req_sex} only",
                    section="inclusion",
                    verdict="UNKNOWN",
                    parsedRule=f"Sex = {req_sex}",
                    patientValue=None,
                    reason=f"Requires Sex = {req_sex} (provide patient sex to verify)",
                )
            )

    def _evaluate_lines(lines: Sequence[str], section: Literal["inclusion", "exclusion"]) -> list[AuditCriterionVerdict]:
        out: list[AuditCriterionVerdict] = []
        seen_metrics: set[str] = set()
        for raw_line in lines[:40]:
            line = raw_line.strip()
            if len(line) < 8:
                continue

            bounds = parse_numeric_constraints(line)
            if bounds:
                for b in bounds:
                    if b.metric == "age" and (trial_min_age is not None or trial_max_age is not None):
                        continue
                    key = f"{section}:{b.metric}:{b.format_rule()}"
                    if key in seen_metrics:
                        continue
                    seen_metrics.add(key)

                    pval = _get_patient_metric(prof, b.metric)
                    rule_str = b.format_rule()
                    unit_suffix = f" {b.unit}" if b.unit else ""
                    if pval is None:
                        out.append(
                            AuditCriterionVerdict(
                                line=line,
                                section=section,
                                verdict="UNKNOWN",
                                parsedRule=rule_str,
                                patientValue=None,
                                reason=f"Check {rule_str} (not provided in patient profile)",
                            )
                        )
                    else:
                        pval_str = f"{NumericBound._fmt(pval)}{unit_suffix}"
                        in_bound = b.satisfies(pval)
                        verdict: VerdictState = (
                            ("PASS" if in_bound else "FAIL")
                            if section == "inclusion"
                            else ("FAIL" if in_bound else "PASS")
                        )
                        out.append(
                            AuditCriterionVerdict(
                                line=line,
                                section=section,
                                verdict=verdict,
                                parsedRule=rule_str,
                                patientValue=pval_str,
                                reason=f"{rule_str} | patient: {pval_str} -> {verdict}",
                            )
                        )
                continue

            matched_bio = [name for name, pat in BIOMARKER_PATTERNS if pat.search(line)]
            if matched_bio:
                label = ", ".join(matched_bio[:2])
                has_any = any(b.lower() in patient_biomarkers or b.lower() in patient_conditions for b in matched_bio)
                if section == "inclusion":
                    verdict = "PASS" if has_any else "UNKNOWN"
                    reason = (
                        f"Biomarker {label} present in patient profile -> PASS"
                        if has_any
                        else f"Confirm biomarker status ({label}) — not listed in patient profile"
                    )
                else:
                    verdict = "FAIL" if has_any else "UNKNOWN"
                    reason = (
                        f"Exclusion mentions {label}, which is in patient profile -> FAIL"
                        if has_any
                        else f"Confirm patient does not have excluded biomarker ({label})"
                    )
                out.append(
                    AuditCriterionVerdict(
                        line=line,
                        section=section,
                        verdict=verdict,
                        parsedRule=f"Biomarker: {label}",
                        patientValue=label if has_any else None,
                        reason=reason,
                    )
                )
                continue

            matched_tx = [name for name, pat in THERAPY_PATTERNS if pat.search(line)]
            if matched_tx:
                label = matched_tx[0]
                has_tx = any(t.lower() in patient_therapies for t in matched_tx)
                is_negated = section == "inclusion" and bool(NEGATED_THERAPY_RE.search(line))
                if section == "inclusion" and not is_negated:
                    verdict = "PASS" if has_tx else "UNKNOWN"
                    reason = (
                        f"Prior therapy '{label}' matches patient history -> PASS"
                        if has_tx
                        else f"Verify prior therapy requirement ({label})"
                    )
                elif is_negated:
                    verdict = "FAIL" if has_tx else "UNKNOWN"
                    reason = (
                        f"Criterion prohibits prior '{label}', which is in patient history -> FAIL"
                        if has_tx
                        else f"Confirm no prior {label} (prohibited by criterion)"
                    )
                else:
                    verdict = "FAIL" if has_tx else "UNKNOWN"
                    reason = (
                        f"Prior therapy '{label}' may trigger exclusion criterion -> FAIL"
                        if has_tx
                        else f"Verify no excluded prior therapy ({label})"
                    )
                out.append(
                    AuditCriterionVerdict(
                        line=line,
                        section=section,
                        verdict=verdict,
                        parsedRule=f"Therapy: {label}",
                        patientValue=label if has_tx else None,
                        reason=reason,
                    )
                )

        order = {"FAIL": 0, "PASS": 1, "UNKNOWN": 2}
        out.sort(key=lambda v: order[v.verdict])
        return out[:max_items_per_section]

    inc_verdicts.extend(_evaluate_lines(inclusion_lines, "inclusion"))
    exc_verdicts.extend(_evaluate_lines(exclusion_lines, "exclusion"))

    all_v = inc_verdicts + exc_verdicts
    pass_count = sum(1 for v in all_v if v.verdict == "PASS")
    fail_count = sum(1 for v in all_v if v.verdict == "FAIL")
    unknown_count = sum(1 for v in all_v if v.verdict == "UNKNOWN")

    if fail_count > 0:
        overall: Literal["ELIGIBLE_CANDIDATE", "LIKELY_INELIGIBLE", "NEEDS_REVIEW"] = "LIKELY_INELIGIBLE"
    elif pass_count > 0:
        overall = "ELIGIBLE_CANDIDATE"
    else:
        overall = "NEEDS_REVIEW"

    return EligibilityAuditResponse(
        summary=AuditSummary(
            passCount=pass_count,
            failCount=fail_count,
            unknownCount=unknown_count,
            overallStatus=overall,
        ),
        inclusionVerdicts=inc_verdicts[:max_items_per_section],
        exclusionVerdicts=exc_verdicts[:max_items_per_section],
        latencyMs=0.0,
    )
