import type { ConstraintMode, PatientProfileForm, PresetVignette, SearchMode } from './types';

export const EMPTY_PROFILE: PatientProfileForm = {
  age: '',
  sex: '',
  ecog: '',
  egfr: '',
  hba1c: '',
  anc: '',
  platelets: '',
  hemoglobin: '',
  lvef: '',
  biomarkers: '',
  priorTherapies: '',
};

export const PRESET_VIGNETTES: PresetVignette[] = [
  {
    id: 'nsclc-egfr',
    shortTitle: 'EGFR+ NSCLC',
    subtitle: '58F · eGFR 42',
    query: 'lung cancer after chemo failed EGFR',
    profile: {
      age: '58',
      sex: 'FEMALE',
      ecog: '1',
      egfr: '42',
      hba1c: '',
      anc: '1800',
      platelets: '145000',
      hemoglobin: '11.2',
      lvef: '',
      biomarkers: 'EGFR',
      priorTherapies: 'platinum chemotherapy, EGFR-TKI',
    },
  },
  {
    id: 't2d-oral',
    shortTitle: 'Type 2 Diabetes',
    subtitle: '64M · HbA1c 8.2%',
    query: 'type 2 diabetes oral medication',
    profile: {
      age: '64',
      sex: 'MALE',
      ecog: '0',
      egfr: '55',
      hba1c: '8.2',
      anc: '',
      platelets: '',
      hemoglobin: '',
      lvef: '',
      biomarkers: '',
      priorTherapies: '',
    },
  },
  {
    id: 'her2-breast',
    shortTitle: 'HER2+ Breast',
    subtitle: '49F · LVEF 58%',
    query: 'stage 3 breast cancer immunotherapy',
    profile: {
      age: '49',
      sex: 'FEMALE',
      ecog: '1',
      egfr: '85',
      hba1c: '',
      anc: '2100',
      platelets: '190000',
      hemoglobin: '12.1',
      lvef: '58',
      biomarkers: 'HER2, PD-L1',
      priorTherapies: 'chemotherapy',
    },
  },
  {
    id: 'hfref-cardio',
    shortTitle: 'HFrEF Cardiology',
    subtitle: '67M · LVEF 32%',
    query: 'heart failure reduced ejection fraction',
    profile: {
      age: '67',
      sex: 'MALE',
      ecog: '1',
      egfr: '48',
      hba1c: '6.4',
      anc: '',
      platelets: '',
      hemoglobin: '12.8',
      lvef: '32',
      biomarkers: '',
      priorTherapies: '',
    },
  },
];

export const ALL_MODES: SearchMode[] = ['lexical', 'vector', 'hybrid', 'hybrid_rerank'];

export const MODE_META: Record<SearchMode, { label: string; short: string; detail: string }> = {
  hybrid_rerank: {
    label: 'Hybrid + Rerank',
    short: 'Hybrid + Rerank',
    detail: 'RRF fusion + ms-marco-MiniLM-L-6-v2',
  },
  hybrid: {
    label: 'Hybrid RRF',
    short: 'Hybrid RRF',
    detail: 'tsvector + pgvector (k=60)',
  },
  vector: {
    label: 'Vector',
    short: 'Dense Vector',
    detail: 'bge-small-en-v1.5 HNSW cosine',
  },
  lexical: {
    label: 'Lexical',
    short: 'Lexical BM25/FTS',
    detail: 'PostgreSQL tsvector GIN',
  },
};

export const CONSTRAINT_META: Record<ConstraintMode, { label: string; hint: string }> = {
  boost: {
    label: 'Boost',
    hint: 'Re-ranks trials using PASS/FAIL audit counts without dropping borderline matches.',
  },
  filter: {
    label: 'Filter',
    hint: 'Removes trials with deterministic FAIL verdicts against the supplied labs.',
  },
  audit_only: {
    label: 'Audit Only',
    hint: 'Preserves pure retrieval order while attaching line-by-line PASS/FAIL/UNKNOWN verdicts.',
  },
};
