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
    <div className="paper-grain flex min-h-screen flex-col bg-[#FAF9F6] text-[#1A1917]">
      <TopHeader activeView={activeView} onChangeView={handleViewChange} />

      <main className="flex-1">
        {activeView === 'search' && (
          <div className="mx-auto max-w-[1180px] px-6 lg:px-8">
            {/* Left-aligned editorial masthead */}
            <section className="grid gap-10 pb-8 pt-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:pt-11">
              <div className="max-w-[760px]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F4C5C]">
                  ClinicalTrials.gov API v2 · Deterministic eligibility audit
                </p>

                <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.12] tracking-[-0.02em] text-[#1A1917] sm:text-[2.75rem]">
                  Find recruiting trials your labs actually clear.
                </h1>

                <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-[#57534E] sm:text-base">
                  Search in plain English, then see each protocol&rsquo;s inclusion and exclusion
                  thresholds checked line by line against the patient&rsquo;s labs&mdash;with the exact
                  rule quoted, and no LLM guesswork.
                </p>
              </div>

              {/* Colophon-style method notes */}
              <aside className="hidden border-l border-[#E6E3DC] pl-6 text-[12.5px] leading-relaxed text-[#57534E] lg:block">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                  How a result is ranked
                </p>
                <ol className="mt-3 space-y-2.5">
                  <li className="flex gap-2.5">
                    <span className="font-serif italic text-[#0F4C5C]">i.</span>
                    <span>Lexical <span className="font-mono text-[11.5px]">tsvector</span> and dense <span className="font-mono text-[11.5px]">pgvector</span> retrieval.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-serif italic text-[#0F4C5C]">ii.</span>
                    <span>Reciprocal Rank Fusion, then cross-encoder reranking.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-serif italic text-[#0F4C5C]">iii.</span>
                    <span>Deterministic lab-threshold audit of every parsed criterion.</span>
                  </li>
                </ol>
              </aside>
            </section>

            {/* Full-width tactile search bar */}
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="flex items-center gap-2 rounded-xl border border-[#DCD8CF] bg-white p-1.5 pl-4 shadow-sm transition-colors focus-within:border-[#0F4C5C] focus-within:ring-4 focus-within:ring-[#0F4C5C]/10"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                className="shrink-0 text-[#78716C]"
                aria-hidden="true"
              >
                <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.6" />
                <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Clinical trial search query"
                placeholder="Describe condition, stage, biomarker, or prior treatment…"
                className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-[15px] text-[#1A1917] placeholder:text-[#A8A29E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="shrink-0 rounded-lg bg-[#0F4C5C] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0B3B48] disabled:opacity-60 sm:px-5"
              >
                {loading ? 'Searching…' : 'Search trials'}
              </button>
            </form>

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

            {/* Results: manuscript column with a narrow index margin */}
            <section className="grid gap-10 pb-24 pt-8 lg:grid-cols-[200px_minmax(0,1fr)]">
              <aside className="hidden lg:block">
                <div className="sticky top-[96px] border-t-2 border-[#1A1917] pt-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                    Result set
                  </p>
                  {singleResp ? (
                    <dl className="mt-3 space-y-3 text-[12.5px]">
                      <div>
                        <dt className="text-[#78716C]">Trials ranked</dt>
                        <dd className="font-mono text-[15px] tabular-nums text-[#1A1917]">
                          {singleResp.results.length}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#78716C]">Retrieval stage</dt>
                        <dd className="text-[#1A1917]">{MODE_META[singleResp.mode].short}</dd>
                      </div>
                      <div>
                        <dt className="text-[#78716C]">Constraint policy</dt>
                        <dd className="text-[#1A1917]">{CONSTRAINT_META[singleResp.constraintMode].label}</dd>
                      </div>
                      <div>
                        <dt className="text-[#78716C]">End-to-end latency</dt>
                        <dd className="font-mono tabular-nums text-[#1A1917]">
                          {Math.round(singleResp.timingsMs.totalMs)} ms
                        </dd>
                      </div>
                      <div className="border-t border-[#E6E3DC] pt-3">
                        <dt className="text-[#78716C]">Audit legend</dt>
                        <dd className="mt-1.5 space-y-1">
                          <span className="flex items-center gap-2 text-[#15653B]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#15653B]" /> Clears
                          </span>
                          <span className="flex items-center gap-2 text-[#A62626]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#A62626]" /> Mismatch
                          </span>
                          <span className="flex items-center gap-2 text-[#92570D]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#92570D]" /> Unverified
                          </span>
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-3 text-[12.5px] text-[#78716C]">Awaiting results…</p>
                  )}
                </div>
              </aside>

              <div className="min-w-0">
                {error && (
                  <div className="mb-6 rounded-lg border border-[#A62626]/25 bg-[#FDF2F2] px-5 py-4 text-sm text-[#A62626]">
                    Unable to reach the search API ({error}). Ensure the local NestJS and ML
                    services are running.
                  </div>
                )}

                {singleResp && (
                  <>
                    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6E3DC] pb-3">
                      <h2 className="font-serif text-[22px] font-medium text-[#1A1917]">
                        Ranked trials
                        <span className="ml-2 font-sans text-[13px] font-normal text-[#78716C]">
                          for &ldquo;{singleResp.query}&rdquo;
                        </span>
                      </h2>
                      <span className="font-mono text-[12px] tabular-nums text-[#78716C] lg:hidden">
                        {singleResp.results.length} trials · {Math.round(singleResp.timingsMs.totalMs)} ms
                      </span>
                    </div>

                    <div className="space-y-5">
                      {singleResp.results.map((trial, index) => (
                        <TrialCard key={trial.nctId} trial={trial} rank={index + 1} />
                      ))}
                    </div>
                  </>
                )}

                {!singleResp && !error && loading && (
                  <div className="space-y-5">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-56 animate-pulse rounded-xl border border-[#E6E3DC] bg-white"
                      />
                    ))}
                  </div>
                )}
              </div>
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

      <footer className="border-t border-[#E6E3DC] bg-[#FAF9F6]">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-6 py-8 text-[12px] text-[#78716C] lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark size={22} />
            <span className="font-serif text-[15px] font-semibold text-[#1A1917]">Protocol Clarifier</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>PostgreSQL tsvector + pgvector</span>
            <span>TREC Clinical Trials 2021</span>
            <span className="italic">Research prototype · Not medical advice</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
