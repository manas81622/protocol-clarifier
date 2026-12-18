export type SearchMode = 'lexical' | 'vector' | 'hybrid' | 'hybrid_rerank';
export type ConstraintMode = 'audit_only' | 'boost' | 'filter';

export interface PatientProfileForm {
  age: string;
  sex: string;
  ecog: string;
  egfr: string;
  hba1c: string;
  anc: string;
  platelets: string;
  hemoglobin: string;
  lvef: string;
  biomarkers: string;
  priorTherapies: string;
}

export interface PresetVignette {
  id: string;
  shortTitle: string;
  subtitle: string;
  query: string;
  profile: PatientProfileForm;
}

export interface HighlightedCriterion {
  line: string;
  status: 'likely_match' | 'potential_disqualifier';
  score: number;
  matchedTerms: string[];
}

export interface AuditCriterionVerdict {
  line: string;
  section: 'inclusion' | 'exclusion';
  verdict: 'PASS' | 'FAIL' | 'UNKNOWN';
  parsedRule: string;
  patientValue: string | null;
  reason: string;
}

export interface AuditSummary {
  passCount: number;
  failCount: number;
  unknownCount: number;
  overallStatus: 'ELIGIBLE_CANDIDATE' | 'LIKELY_INELIGIBLE' | 'NEEDS_REVIEW';
}

export interface EligibilityAudit {
  summary: AuditSummary;
  inclusionVerdicts: AuditCriterionVerdict[];
  exclusionVerdicts: AuditCriterionVerdict[];
}

export interface SearchResultTrial {
  nctId: string;
  briefTitle: string;
  officialTitle: string | null;
  snippet: string;
  conditions: string[];
  interventions: string[];
  overallStatus: string;
  phases: string[];
  minAgeYears: number | null;
  maxAgeYears: number | null;
  sex: string | null;
  locations: Array<{ facility: string; city: string; state: string; country: string }>;
  sourceUrl: string;
  score: number;
  lexicalRank: number | null;
  vectorRank: number | null;
  rrfScore: number | null;
  rerankScore: number | null;
  eligibilityHighlights?: {
    inclusionHighlights: HighlightedCriterion[];
    exclusionHighlights: HighlightedCriterion[];
  };
  eligibilityAudit?: EligibilityAudit;
}

export interface SearchTimingsMs {
  embedMs: number;
  lexicalMs: number;
  vectorMs: number;
  fusionMs: number;
  rerankMs: number;
  auditMs: number;
  highlightMs: number;
  totalMs: number;
}

export interface SearchResponse {
  query: string;
  mode: SearchMode;
  constraintMode: ConstraintMode;
  results: SearchResultTrial[];
  timingsMs: SearchTimingsMs;
}

export interface BenchmarkModeMetrics {
  recall_at_10: number;
  mrr_at_10: number;
  ndcg_at_10: number;
  latency_ms: { mean: number; p50: number; p95: number; p99: number };
  mean_stage_timings_ms?: {
    embedMs: number;
    lexicalMs: number;
    vectorMs: number;
    fusionMs: number;
    rerankMs: number;
    highlightMs: number;
    totalMs: number;
  };
}

export interface BenchmarkReport {
  metadata: {
    dataset: string;
    corpus_trials: number;
    evaluated_queries: number;
    top_k: number;
    candidate_k: number;
    rrf_k: number;
    embedding_model: string;
    reranker_model: string;
    device: string;
    cpu_count: number;
    timestamp_utc: string;
  };
  modes: Record<SearchMode, BenchmarkModeMetrics>;
}
