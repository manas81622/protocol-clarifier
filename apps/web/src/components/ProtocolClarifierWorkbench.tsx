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
    <div className="flex min-h-screen flex-col bg-[#05070A] text-[#F4F6F9]">
      <TopHeader activeView={activeView} onChangeView={handleViewChange} />

      <main className="flex-1">
        {activeView === 'search' && (
          <div className="hero-ambient">
            {/* Editorial Search Hero */}
            <section className="mx-auto max-w-5xl px-6 pb-7 pt-10 text-center sm:pt-11">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1 text-xs text-zinc-300">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                <span>1,300 Recruiting Trials · Deterministic Eligibility Audit</span>
              </div>

              <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-[-0.035em] text-white sm:text-5xl">
                Find trials your labs{' '}
                <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
                  actually clear.
                </span>
              </h1>

              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                Hybrid clinical trial retrieval over ClinicalTrials.gov v2 with deterministic
                lab-threshold verification—no LLM guesswork.
              </p>

              {/* Tactile Dark-Glass Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="mx-auto mt-7 flex max-w-3xl items-center gap-2 rounded-2xl border border-white/[0.11] bg-[#0B0F15]/95 p-2 shadow-[0_20px_60px_rgba(0,0,0,0.75)] transition-colors focus-within:border-teal-400/40"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 20 20"
                  fill="none"
                  className="ml-3 shrink-0 text-zinc-500"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M13.5 13.5L17 17"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Describe condition, stage, biomarker, or prior treatment..."
                  className="flex-1 bg-transparent px-2 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none sm:text-[15px]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-white px-5 py-2.5 text-xs font-semibold text-[#05070A] transition-opacity hover:opacity-90 disabled:opacity-50 sm:text-sm"
                >
                  {loading ? 'Searching…' : 'Search'}
                </button>
              </form>

              {/* Progressive-Disclosure Patient Profile Bar + Drawer */}
              <div className="text-left">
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

            {/* Results Feed */}
            <section className="mx-auto max-w-3xl px-6 pb-24">
              {error && (
                <div className="mb-6 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-5 py-4 text-sm text-rose-200">
                  Unable to reach the search API ({error}). Ensure the local NestJS and ML
                  services are running.
                </div>
              )}

              {singleResp && (
                <>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>
                      <strong className="font-medium text-zinc-200">
                        {singleResp.results.length} trials
                      </strong>{' '}
                      ranked by {MODE_META[singleResp.mode].short} ·{' '}
                      {CONSTRAINT_META[singleResp.constraintMode].label} mode
                    </span>
                    <span className="font-mono text-zinc-500">
                      {Math.round(singleResp.timingsMs.totalMs)} ms
                    </span>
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
                    <div
                      key={i}
                      className="h-44 animate-pulse rounded-2xl border border-white/[0.06] bg-[#0B0F15]"
                    />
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

      <footer className="border-t border-white/[0.06] bg-[#05070A]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-xs text-zinc-500">
          <div className="flex items-center gap-2.5">
            <BrandMark size={20} />
            <span className="font-medium text-zinc-300">Protocol Clarifier</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <span>PostgreSQL tsvector + pgvector</span>
            <span>TREC Clinical Trials 2021</span>
            <span>Research prototype · Not medical advice</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
