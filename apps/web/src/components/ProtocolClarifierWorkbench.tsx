'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_MODES, CONSTRAINT_META, MODE_META, PRESET_VIGNETTES } from '@/lib/presets';
import type {
  BenchmarkReport,
  ConstraintMode,
  PatientProfileForm,
  PresetVignette,
  SearchMode,
  SearchResponse,
} from '@/lib/types';
import { BenchmarkView } from './BenchmarkView';
import { CompareView } from './CompareView';
import { EMPTY_PROFILE, PatientProfileDrawer } from './PatientProfileDrawer';
import { BrandMark, TopHeader, type ActiveView } from './TopHeader';
import { TrialCard } from './TrialCard';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function serializeProfile(form: PatientProfileForm): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {};
  if (form.age.trim()) out.age = Number(form.age);
  if (form.sex) out.sex = form.sex;
  if (form.ecog.trim()) out.ecog = Number(form.ecog);
  if (form.egfr.trim()) out.egfr = Number(form.egfr);
  if (form.hba1c.trim()) out.hba1c = Number(form.hba1c);
  if (form.anc.trim()) out.anc = Number(form.anc);
  if (form.platelets.trim()) out.platelets = Number(form.platelets);
  if (form.hemoglobin.trim()) out.hemoglobin = Number(form.hemoglobin);
  if (form.lvef.trim()) out.lvef = Number(form.lvef);

  const bioList = form.biomarkers
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (bioList.length) out.biomarkers = bioList;

  const txList = form.priorTherapies
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (txList.length) out.priorTherapies = txList;

  return Object.keys(out).length > 0 ? out : undefined;
}

export default function ProtocolClarifierWorkbench() {
  const defaultPreset = PRESET_VIGNETTES[0];

  const [activeView, setActiveView] = useState<ActiveView>('search');
  const [query, setQuery] = useState(defaultPreset.query);
  const [mode, setMode] = useState<SearchMode>('hybrid_rerank');
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>('boost');
  const [status, setStatus] = useState('RECRUITING');
  const [phase, setPhase] = useState('');
  const [location, setLocation] = useState('');

  const [profile, setProfile] = useState<PatientProfileForm>(defaultPreset.profile);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [singleResp, setSingleResp] = useState<SearchResponse | null>(null);
  const [compareResp, setCompareResp] = useState<Partial<Record<SearchMode, SearchResponse>>>({});
  const [benchmark, setBenchmark] = useState<BenchmarkReport | null>(null);

  const didInitialRun = useRef(false);

  useEffect(() => {
    fetch('/benchmark_results.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBenchmark(data as BenchmarkReport);
      })
      .catch(() => undefined);
  }, []);

  const executeSingleSearch = useCallback(
    async (opts?: {
      q?: string;
      m?: SearchMode;
      cm?: ConstraintMode;
      prof?: PatientProfileForm;
      st?: string;
      ph?: string;
      loc?: string;
    }) => {
      const qVal = (opts?.q ?? query).trim();
      if (!qVal) return;

      const mVal = opts?.m ?? mode;
      const cmVal = opts?.cm ?? constraintMode;
      const profVal = opts?.prof ?? profile;
      const stVal = opts?.st ?? status;
      const phVal = opts?.ph ?? phase;
      const locVal = opts?.loc ?? location;

      const filters: Record<string, string> = {};
      if (stVal) filters.status = stVal;
      if (phVal) filters.phase = phVal;
      if (locVal.trim()) filters.location = locVal.trim();

      setLoading(true);
      setError(null);
      try {
        const r = await fetch(`${API_URL}/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: qVal,
            mode: mVal,
            constraintMode: cmVal,
            filters,
            patientProfile: serializeProfile(profVal),
            topK: 8,
            candidateK: 25,
            includeEligibilityHighlights: false,
          }),
        });
        if (!r.ok) throw new Error(`API returned HTTP ${r.status}`);
        setSingleResp((await r.json()) as SearchResponse);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [query, mode, constraintMode, profile, status, phase, location],
  );

  const executeCompareSearch = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!query.trim()) return;
      setLoading(true);
      setError(null);

      const filters: Record<string, string> = {};
      if (status) filters.status = status;
      if (phase) filters.phase = phase;
      if (location.trim()) filters.location = location.trim();

      try {
        const entries = await Promise.all(
          ALL_MODES.map(async (m) => {
            const r = await fetch(`${API_URL}/search`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query: query.trim(),
                mode: m,
                filters,
                topK: 5,
                candidateK: 25,
                includeEligibilityHighlights: false,
              }),
            });
            if (!r.ok) throw new Error(`API returned HTTP ${r.status}`);
            return [m, (await r.json()) as SearchResponse] as const;
          }),
        );
        setCompareResp(Object.fromEntries(entries));
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [query, status, phase, location],
  );

  useEffect(() => {
    if (didInitialRun.current) return;
    didInitialRun.current = true;
    void executeSingleSearch();
  }, [executeSingleSearch]);

  const handleViewChange = (next: ActiveView) => {
    setActiveView(next);
    if (next === 'compare' && Object.keys(compareResp).length === 0) {
      void executeCompareSearch();
    }
  };

  const handleSelectPreset = (preset: PresetVignette) => {
    setActivePresetId(preset.id);
    setQuery(preset.query);
    setProfile(preset.profile);
    void executeSingleSearch({ q: preset.query, prof: preset.profile });
  };

  const handleUpdateField = (key: keyof PatientProfileForm, value: string) => {
    setActivePresetId(null);
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearProfile = () => {
    setActivePresetId(null);
    setProfile(EMPTY_PROFILE);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSingleSearch();
  };

  return (
    <div className="sunlit-mesh flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">
      <TopHeader activeView={activeView} onChangeView={handleViewChange} />

      <main className="flex-1">
        {activeView === 'search' && (
          <div className="mx-auto max-w-6xl px-6">
            {/* Compact, punchy hero */}
            <section className="pb-5 pt-7 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/80 px-3 py-1 text-[11.5px] font-semibold text-teal-800 shadow-sm backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                ClinicalTrials.gov API v2 · Hybrid retrieval · Deterministic eligibility audit
              </div>
              <h1 className="mx-auto mt-3 font-display text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-900 sm:text-[40px]">
                Find trials your labs <span className="brand-text-gradient">actually clear.</span>
              </h1>
              <p className="mx-auto mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-slate-600">
                Plain-English search over recruiting trials, with every protocol threshold checked
                against the patient&rsquo;s labs&mdash;no LLM guesswork.
              </p>

              <form
                onSubmit={handleSearchSubmit}
                role="search"
                className="mx-auto mt-5 flex max-w-3xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 pl-4 shadow-md shadow-slate-900/[0.04] transition-all focus-within:border-teal-400 focus-within:ring-4 focus-within:ring-teal-500/10"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" className="shrink-0 text-slate-400" aria-hidden="true">
                  <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Clinical trial search query"
                  placeholder="Describe condition, stage, biomarker, or prior treatment…"
                  className="min-w-0 flex-1 bg-transparent px-2 py-2 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="brand-gradient inline-flex shrink-0 items-center gap-1.5 rounded-xl px-5 py-2.5 text-[13.5px] font-bold text-white shadow-glow transition-all hover:brightness-105 disabled:opacity-60"
                >
                  {loading ? 'Searching…' : 'Search'}
                  {!loading && (
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M3 8H13M9 4L13 8L9 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </form>

              <div className="mx-auto mt-3.5 max-w-6xl text-left">
                <PatientProfileDrawer
                  profile={profile}
                  activePresetId={activePresetId}
                  mode={mode}
                  constraintMode={constraintMode}
                  phase={phase}
                  status={status}
                  location={location}
                  isOpen={drawerOpen}
                  onToggleOpen={() => setDrawerOpen((prev) => !prev)}
                  onSelectPreset={handleSelectPreset}
                  onUpdateField={handleUpdateField}
                  onClearProfile={handleClearProfile}
                  onChangeMode={setMode}
                  onChangeConstraintMode={setConstraintMode}
                  onChangePhase={setPhase}
                  onChangeStatus={setStatus}
                  onChangeLocation={setLocation}
                  onApply={() => void executeSingleSearch()}
                />
              </div>
            </section>

            {/* Results */}
            <section className="mx-auto max-w-5xl pb-20 pt-3">
              {error && (
                <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
                  Unable to reach the search API ({error}). Ensure the local NestJS and ML
                  services are running.
                </div>
              )}

              {singleResp && (
                <>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                    <h2 className="font-display text-[15px] font-bold tracking-[-0.01em] text-slate-900">
                      {singleResp.results.length} ranked trials
                      <span className="ml-2 font-sans text-[13px] font-normal text-slate-500">
                        for &ldquo;{singleResp.query}&rdquo;
                      </span>
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold">
                      <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">
                        {MODE_META[singleResp.mode].short}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">
                        {CONSTRAINT_META[singleResp.constraintMode].label}
                      </span>
                      <span className="rounded-full bg-teal-50 px-2.5 py-1 font-mono tabular-nums text-teal-700 ring-1 ring-teal-200/70">
                        {Math.round(singleResp.timingsMs.totalMs)} ms
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {singleResp.results.map((trial, index) => (
                      <TrialCard key={trial.nctId} trial={trial} rank={index + 1} />
                    ))}
                  </div>
                </>
              )}

              {!singleResp && !error && loading && (
                <div className="space-y-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-56 animate-pulse rounded-2xl border border-slate-200/80 bg-white" />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeView === 'compare' && (
          <CompareView
            query={query}
            onChangeQuery={setQuery}
            onRunCompare={executeCompareSearch}
            loading={loading}
            responses={compareResp}
          />
        )}

        {activeView === 'benchmarks' && <BenchmarkView benchmark={benchmark} />}
      </main>

      <footer className="border-t border-slate-200/70 bg-white/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <BrandMark size={24} />
            <span className="font-display text-[14px] font-bold tracking-[-0.02em] text-slate-800">Protocol Clarifier</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>PostgreSQL tsvector + pgvector</span>
            <span>TREC Clinical Trials 2021</span>
            <span>Research prototype · Not medical advice</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
