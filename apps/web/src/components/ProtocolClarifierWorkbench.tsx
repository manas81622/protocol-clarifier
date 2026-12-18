'use client';

import React, { useEffect, useState } from 'react';
import type {
  AuditCriterionVerdict,
  BenchmarkReport,
  ConstraintMode,
  SearchMode,
  SearchResponse,
  SearchResultTrial,
} from '@/lib/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const SAMPLE_QUERIES = [
  'lung cancer after chemo failed EGFR',
  'stage 3 breast cancer immunotherapy',
  'type 2 diabetes oral medication',
  'heart failure reduced ejection fraction',
];

const PRESET_PROFILES = [
  {
    label: 'NSCLC EGFR+ (Age 58, ECOG 1, eGFR 42)',
    query: 'lung cancer after chemo failed EGFR',
    age: '58',
    sex: 'FEMALE',
    ecog: '1',
    egfr: '42',
    hba1c: '',
    biomarkers: 'EGFR',
    priorTherapies: 'platinum chemotherapy, EGFR-TKI',
  },
  {
    label: 'Type 2 Diabetes (Age 64, HbA1c 8.2%, eGFR 55)',
    query: 'type 2 diabetes oral medication',
    age: '64',
    sex: 'MALE',
    ecog: '0',
    egfr: '55',
    hba1c: '8.2',
    biomarkers: '',
    priorTherapies: '',
  },
  {
    label: 'Breast Cancer HER2+ (Age 49, ECOG 1, eGFR 85)',
    query: 'stage 3 breast cancer immunotherapy',
    age: '49',
    sex: 'FEMALE',
    ecog: '1',
    egfr: '85',
    hba1c: '',
    biomarkers: 'HER2, PD-L1',
    priorTherapies: 'chemotherapy',
  },
];

const MODE_LABELS: Record<SearchMode, string> = {
  lexical: 'Lexical (tsvector)',
  vector: 'Dense Vector (pgvector)',
  hybrid: 'Hybrid (RRF)',
  hybrid_rerank: 'Hybrid + Cross-Encoder Rerank',
};

const ALL_MODES: SearchMode[] = ['lexical', 'vector', 'hybrid', 'hybrid_rerank'];

function formatAgeRange(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `Ages ${min}–${max}`;
  if (min !== null) return `Ages ${min}+`;
  if (max !== null) return `Up to age ${max}`;
  return 'All ages';
}

function verdictBadgeClasses(v: AuditCriterionVerdict['verdict']): string {
  if (v === 'PASS')
    return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
  if (v === 'FAIL') return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
  return 'border-amber-500/35 bg-amber-500/10 text-amber-200';
}

function overallBadgeClasses(status: string): string {
  if (status === 'ELIGIBLE_CANDIDATE')
    return 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200';
  if (status === 'LIKELY_INELIGIBLE')
    return 'border-rose-500/40 bg-rose-500/20 text-rose-200';
  return 'border-slate-600 bg-slate-800 text-slate-200';
}

function LatencyBars({ timings }: { timings: SearchResponse['timingsMs'] }) {
  const total = Math.max(timings.totalMs, 1);
  const stages = [
    { label: 'Embed', ms: timings.embedMs, color: 'bg-sky-500' },
    { label: 'Lexical', ms: timings.lexicalMs, color: 'bg-amber-500' },
    { label: 'Vector', ms: timings.vectorMs, color: 'bg-indigo-500' },
    { label: 'RRF', ms: timings.fusionMs, color: 'bg-emerald-500' },
    { label: 'Rerank', ms: timings.rerankMs, color: 'bg-purple-500' },
    { label: 'Audit', ms: timings.auditMs, color: 'bg-rose-400' },
    { label: 'Highlights', ms: timings.highlightMs, color: 'bg-teal-400' },
  ].filter((s) => s.ms > 0);

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs">
      <div className="mb-1.5 flex items-center justify-between text-slate-300">
        <span className="font-medium">Pipeline Latency Breakdown</span>
        <span className="font-mono text-emerald-400">
          {timings.totalMs.toFixed(1)} ms total
        </span>
      </div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
        {stages.map((s) => (
          <div
            key={s.label}
            className={s.color}
            style={{ width: `${Math.max((s.ms / total) * 100, 3)}%` }}
            title={`${s.label}: ${s.ms.toFixed(1)} ms`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-slate-400">
        {stages.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className={`inline-block h-2 w-2 rounded-full ${s.color}`} />
            {s.label}: <span className="font-mono text-slate-200">{s.ms.toFixed(1)}ms</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function TrialCard({
  trial,
  rank,
  compact = false,
}: {
  trial: SearchResultTrial;
  rank: number;
  compact?: boolean;
}) {
  const loc = trial.locations[0];
  const locLabel = loc
    ? [loc.city, loc.state, loc.country].filter(Boolean).join(', ')
    : 'Multiple / Unspecified';
  const audit = trial.eligibilityAudit;

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm transition hover:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/20 font-mono text-xs font-semibold text-sky-300">
            #{rank}
          </span>
          <a
            href={trial.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-xs font-semibold text-sky-400 hover:underline"
          >
            {trial.nctId} ↗
          </a>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            {trial.overallStatus}
          </span>
          {trial.phases.map((p) => (
            <span
              key={p}
              className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
            >
              {p}
            </span>
          ))}
          {audit && (
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${overallBadgeClasses(
                audit.summary.overallStatus,
              )}`}
            >
              {audit.summary.overallStatus} ({audit.summary.passCount}P / {audit.summary.failCount}F / {audit.summary.unknownCount}U)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-400">
          {trial.lexicalRank !== null && (
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
              Lex #{trial.lexicalRank}
            </span>
          )}
          {trial.vectorRank !== null && (
            <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-indigo-300">
              Vec #{trial.vectorRank}
            </span>
          )}
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">
            score {trial.score.toFixed(3)}
          </span>
        </div>
      </div>

      <h3 className="mt-2 text-sm font-semibold leading-snug text-slate-100">
        {trial.briefTitle}
      </h3>

      {!compact && (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          {trial.snippet}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
        <span>{formatAgeRange(trial.minAgeYears, trial.maxAgeYears)}</span>
        <span>Sex: {trial.sex || 'ALL'}</span>
        <span>Location: {locLabel}</span>
      </div>

      {!compact && audit && (audit.inclusionVerdicts.length > 0 || audit.exclusionVerdicts.length > 0) && (
        <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-400">
              Three-State Eligibility Audit (PASS / FAIL / UNKNOWN)
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {audit.summary.passCount} PASS · {audit.summary.failCount} FAIL · {audit.summary.unknownCount} UNKNOWN
            </span>
          </div>
          <div className="space-y-1.5">
            {[...audit.inclusionVerdicts, ...audit.exclusionVerdicts].slice(0, 6).map((v, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-1 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${verdictBadgeClasses(
                        v.verdict,
                      )}`}
                    >
                      {v.verdict}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {v.section.toUpperCase()}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-slate-200">
                      {v.parsedRule}
                    </span>
                    {v.patientValue && (
                      <span className="font-mono text-[11px] text-sky-300">
                        (patient: {v.patientValue})
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-400" title={v.line}>
                    {v.line}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export default function ProtocolClarifierWorkbench() {
  const [activeTab, setActiveTab] = useState<'search' | 'compare' | 'benchmark'>('search');
  const [query, setQuery] = useState(SAMPLE_QUERIES[0]);
  const [mode, setMode] = useState<SearchMode>('hybrid_rerank');
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>('boost');
  const [status, setStatus] = useState('RECRUITING');
  const [phase, setPhase] = useState('');
  const [location, setLocation] = useState('');

  // Expandable Patient Profile & Labs (Three-State Auditor)
  const [showProfile, setShowProfile] = useState(true);
  const [age, setAge] = useState('58');
  const [sex, setSex] = useState('FEMALE');
  const [ecog, setEcog] = useState('1');
  const [egfr, setEgfr] = useState('42');
  const [hba1c, setHba1c] = useState('');
  const [biomarkers, setBiomarkers] = useState('EGFR');
  const [priorTherapies, setPriorTherapies] = useState('platinum chemotherapy, EGFR-TKI');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [singleResp, setSingleResp] = useState<SearchResponse | null>(null);
  const [compareResp, setCompareResp] = useState<Partial<Record<SearchMode, SearchResponse>>>({});
  const [benchmark, setBenchmark] = useState<BenchmarkReport | null>(null);

  useEffect(() => {
    fetch('/benchmark_results.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBenchmark(data as BenchmarkReport);
      })
      .catch(() => undefined);
  }, []);

  function applyPreset(p: (typeof PRESET_PROFILES)[number]) {
    setQuery(p.query);
    setAge(p.age);
    setSex(p.sex);
    setEcog(p.ecog);
    setEgfr(p.egfr);
    setHba1c(p.hba1c);
    setBiomarkers(p.biomarkers);
    setPriorTherapies(p.priorTherapies);
    setShowProfile(true);
  }

  function buildPatientProfile() {
    const profile: Record<string, unknown> = {};
    if (age.trim()) profile.age = Number(age);
    if (sex) profile.sex = sex;
    if (ecog.trim()) profile.ecog = Number(ecog);
    if (egfr.trim()) profile.egfr = Number(egfr);
    if (hba1c.trim()) profile.hba1c = Number(hba1c);
    const bioList = biomarkers.split(',').map((s) => s.trim()).filter(Boolean);
    if (bioList.length) profile.biomarkers = bioList;
    const txList = priorTherapies.split(',').map((s) => s.trim()).filter(Boolean);
    if (txList.length) profile.priorTherapies = txList;
    return Object.keys(profile).length > 0 ? profile : undefined;
  }

  function buildFilters() {
    const f: Record<string, string | number> = {};
    if (status) f.status = status;
    if (phase) f.phase = phase;
    if (location.trim()) f.location = location.trim();
    return f;
  }

  async function runSearch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    const filters = buildFilters();
    const patientProfile = buildPatientProfile();

    try {
      if (activeTab === 'compare') {
        const entries = await Promise.all(
          ALL_MODES.map(async (m) => {
            const r = await fetch(`${API_URL}/search`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query,
                mode: m,
                filters,
                topK: 5,
                candidateK: 25,
                includeEligibilityHighlights: false,
              }),
            });
            if (!r.ok) throw new Error(`API returned ${r.status}`);
            return [m, (await r.json()) as SearchResponse] as const;
          }),
        );
        setCompareResp(Object.fromEntries(entries));
      } else {
        const r = await fetch(`${API_URL}/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            mode,
            constraintMode,
            filters,
            patientProfile,
            topK: 8,
            candidateK: 25,
            includeEligibilityHighlights: false,
          }),
        });
        if (!r.ok) throw new Error(`API returned ${r.status}`);
        setSingleResp((await r.json()) as SearchResponse);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sm font-bold text-sky-400">
              PC
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Protocol Clarifier
            </h1>
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300">
              Constraint-Aware Clinical Trial Engine
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Live ClinicalTrials.gov API v2 hybrid retrieval with deterministic Three-State Eligibility Auditing (PASS / FAIL / UNKNOWN).
          </p>
        </div>

        <nav className="flex rounded-lg border border-slate-800 bg-slate-900 p-1 text-xs font-medium">
          {(
            [
              ['search', 'Trial Finder + Auditor'],
              ['compare', 'Compare 4 Modes'],
              ['benchmark', 'TREC CT 2021 Ablation'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {activeTab !== 'benchmark' && (
        <form
          onSubmit={runSearch}
          className="mb-6 space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Describe the condition, biomarker, or prior treatment in plain English..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {loading ? 'Auditing...' : activeTab === 'compare' ? 'Compare All 4 Modes' : 'Search & Audit'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="RECRUITING">RECRUITING</option>
                <option value="">Any status</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Phase</label>
              <select
                value={phase}
                onChange={(e) => setPhase(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="">Any phase</option>
                <option value="PHASE1">Phase 1</option>
                <option value="PHASE2">Phase 2</option>
                <option value="PHASE3">Phase 3</option>
                <option value="PHASE4">Phase 4</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, state, country"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              />
            </div>
            {activeTab === 'search' && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Retrieval Mode</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as SearchMode)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {ALL_MODES.map((m) => (
                      <option key={m} value={m}>
                        {MODE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Constraint Mode</label>
                  <select
                    value={constraintMode}
                    onChange={(e) => setConstraintMode(e.target.value as ConstraintMode)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="boost">Boost Eligible</option>
                    <option value="filter">Filter Out Ineligible</option>
                    <option value="audit_only">Audit Only</option>
                  </select>
                </div>
              </>
            )}
          </div>

          {activeTab === 'search' && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfile((v) => !v)}
                  className="text-xs font-semibold text-sky-300 hover:text-sky-200"
                >
                  {showProfile ? '▾' : '▸'} Patient Profile &amp; Labs (Three-State Eligibility Auditor)
                </button>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_PROFILES.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-500/60 hover:text-sky-300"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {showProfile && (
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Age (yrs)</label>
                    <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Sex</label>
                    <select value={sex} onChange={(e) => setSex(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white">
                      <option value="">Unspecified</option>
                      <option value="FEMALE">FEMALE</option>
                      <option value="MALE">MALE</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">ECOG (0–4)</label>
                    <input type="number" min={0} max={4} value={ecog} onChange={(e) => setEcog(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">eGFR (mL/min)</label>
                    <input type="number" value={egfr} onChange={(e) => setEgfr(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">HbA1c (%)</label>
                    <input type="number" step="0.1" value={hba1c} onChange={(e) => setHba1c(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Biomarkers</label>
                    <input type="text" value={biomarkers} onChange={(e) => setBiomarkers(e.target.value)} placeholder="EGFR, ALK" className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Prior Therapies</label>
                    <input type="text" value={priorTherapies} onChange={(e) => setPriorTherapies(e.target.value)} placeholder="platinum chemo" className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white" />
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
          Error contacting Protocol Clarifier API ({API_URL}): {error}
        </div>
      )}

      {activeTab === 'search' && singleResp && (
        <section className="space-y-4">
          <LatencyBars timings={singleResp.timingsMs} />
          <div className="space-y-3">
            {singleResp.results.map((trial, i) => (
              <TrialCard key={trial.nctId} trial={trial} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      {activeTab === 'compare' && Object.keys(compareResp).length > 0 && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-4">
          {ALL_MODES.map((m) => {
            const resp = compareResp[m];
            return (
              <div key={m} className="space-y-3">
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                  <div className="text-xs font-semibold text-white">{MODE_LABELS[m]}</div>
                  {resp && (
                    <div className="mt-1 font-mono text-[11px] text-emerald-400">
                      {resp.timingsMs.totalMs.toFixed(1)} ms ({resp.results.length} hits)
                    </div>
                  )}
                </div>
                <div className="space-y-2.5">
                  {resp?.results.map((trial, i) => (
                    <TrialCard key={trial.nctId} trial={trial} rank={i + 1} compact />
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {activeTab === 'benchmark' && benchmark && (
        <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Offline IR Evaluation — {benchmark.metadata.dataset}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Verified end-to-end against {benchmark.metadata.corpus_trials.toLocaleString()} real ClinicalTrials.gov studies and{' '}
              {benchmark.metadata.evaluated_queries} official NIST patient case narratives with graded human relevance judgments (qrels).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 px-3 text-right">Recall@10</th>
                  <th className="py-2 px-3 text-right">MRR@10</th>
                  <th className="py-2 px-3 text-right">nDCG@10</th>
                  <th className="py-2 px-3 text-right">p50 (ms)</th>
                  <th className="py-2 px-3 text-right">p95 (ms)</th>
                  <th className="py-2 pl-3 text-right">p99 (ms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {ALL_MODES.map((m) => {
                  const row = benchmark.modes[m];
                  return (
                    <tr key={m} className="text-slate-200">
                      <td className="py-2.5 pr-4 font-sans font-medium text-white">{MODE_LABELS[m]}</td>
                      <td className="py-2.5 px-3 text-right">{row.recall_at_10.toFixed(4)}</td>
                      <td className="py-2.5 px-3 text-right text-sky-300">{row.mrr_at_10.toFixed(4)}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-300">{row.ndcg_at_10.toFixed(4)}</td>
                      <td className="py-2.5 px-3 text-right">{row.latency_ms.p50.toFixed(1)}</td>
                      <td className="py-2.5 px-3 text-right">{row.latency_ms.p95.toFixed(1)}</td>
                      <td className="py-2.5 pl-3 text-right">{row.latency_ms.p99.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
