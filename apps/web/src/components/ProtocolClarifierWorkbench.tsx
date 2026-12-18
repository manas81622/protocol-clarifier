'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_MODES, MODE_META, PRESET_VIGNETTES } from '@/lib/presets';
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
import { LatencyBar } from './LatencyBar';
import { EMPTY_PROFILE, PatientProfileSidebar } from './PatientProfileSidebar';
import { TopHeader, type ActiveView } from './TopHeader';
import { TrialCard } from './TrialCard';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const PHASE_OPTIONS = [
  { value: '', label: 'All Phases' },
  { value: 'PHASE1', label: 'Phase 1' },
  { value: 'PHASE2', label: 'Phase 2' },
  { value: 'PHASE3', label: 'Phase 3' },
];

const STATUS_OPTIONS = [
  { value: 'RECRUITING', label: 'Recruiting' },
  { value: '', label: 'Any Status' },
];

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

  const [activeTab, setActiveTab] = useState<ActiveView>('search');
  const [query, setQuery] = useState(defaultPreset.query);
  const [mode, setMode] = useState<SearchMode>('hybrid_rerank');
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>('boost');
  const [status, setStatus] = useState('RECRUITING');
  const [phase, setPhase] = useState('');
  const [location, setLocation] = useState('');

  const [profile, setProfile] = useState<PatientProfileForm>(defaultPreset.profile);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);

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

  function handleApplyPreset(preset: PresetVignette) {
    setActivePresetId(preset.id);
    setQuery(preset.query);
    setProfile(preset.profile);
    void executeSingleSearch({ q: preset.query, prof: preset.profile });
  }

  function handleProfilePatch(patch: Partial<PatientProfileForm>) {
    setActivePresetId(null);
    setProfile((prev) => ({ ...prev, ...patch }));
  }

  function handleClearProfile() {
    setActivePresetId(null);
    setProfile(EMPTY_PROFILE);
  }

  function handleModeSelect(m: SearchMode) {
    setMode(m);
    void executeSingleSearch({ m });
  }

  function handleConstraintModeChange(cm: ConstraintMode) {
    setConstraintMode(cm);
    void executeSingleSearch({ cm });
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <TopHeader activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6">
        {activeTab === 'search' && (
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
            <PatientProfileSidebar
              profile={profile}
              activePresetId={activePresetId}
              constraintMode={constraintMode}
              onChangeProfile={handleProfilePatch}
              onApplyPreset={handleApplyPreset}
              onClearProfile={handleClearProfile}
              onConstraintModeChange={handleConstraintModeChange}
              onApplyAndSearch={() => void executeSingleSearch()}
              loading={loading}
            />

            <div className="min-w-0 flex-1 space-y-4">
              {/* Search & Filter Controls */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSingleSearch();
                }}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-card"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative min-w-[260px] flex-1">
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Describe condition, line of therapy, or target biomarker..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
                  >
                    {loading ? 'Searching...' : 'Search Trials'}
                  </button>
                </div>

                {/* Mode pills + Phase/Status/Location filters */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-medium text-slate-500">
                      Retrieval:
                    </span>
                    {(['hybrid_rerank', 'hybrid', 'vector', 'lexical'] as SearchMode[]).map(
                      (m) => {
                        const active = mode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleModeSelect(m)}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? 'border-teal-600 bg-teal-50 text-teal-900'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                            }`}
                          >
                            {MODE_META[m].label}
                          </button>
                        );
                      },
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setStatus(opt.value);
                            void executeSingleSearch({ st: opt.value });
                          }}
                          className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            status === opt.value
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <select
                      aria-label="Trial phase"
                      value={phase}
                      onChange={(e) => {
                        const nextPhase = e.target.value;
                        setPhase(nextPhase);
                        void executeSingleSearch({ ph: nextPhase });
                      }}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      {PHASE_OPTIONS.map((opt) => (
                        <option key={opt.label} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City or state"
                      className="w-28 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </form>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                  Unable to reach API ({API_URL}): {error}
                </div>
              )}

              {singleResp && (
                <>
                  <LatencyBar
                    resultCount={singleResp.results.length}
                    mode={singleResp.mode}
                    constraintMode={singleResp.constraintMode}
                    timings={singleResp.timingsMs}
                  />

                  <div className="space-y-3">
                    {singleResp.results.map((trial, idx) => (
                      <TrialCard key={trial.nctId} trial={trial} rank={idx + 1} />
                    ))}
                    {singleResp.results.length === 0 && (
                      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                        No matching trials under current filters. Try switching Constraint Mode to
                        &ldquo;Boost&rdquo; or broadening the phase filter.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'compare' && (
          <CompareView
            query={query}
            onQueryChange={setQuery}
            onRunCompare={executeCompareSearch}
            loading={loading}
            error={error}
            compareResp={compareResp}
          />
        )}

        {activeTab === 'benchmark' && <BenchmarkView benchmark={benchmark} />}
      </main>
    </div>
  );
}
