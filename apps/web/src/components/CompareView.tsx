'use client';

import React from 'react';
import { ALL_MODES, MODE_META } from '@/lib/presets';
import type { SearchMode, SearchResponse } from '@/lib/types';
import { TrialCard } from './TrialCard';

interface CompareViewProps {
  query: string;
  onQueryChange: (q: string) => void;
  onRunCompare: (e?: React.FormEvent) => void;
  loading: boolean;
  error: string | null;
  compareResp: Partial<Record<SearchMode, SearchResponse>>;
}

export function CompareView({
  query,
  onQueryChange,
  onRunCompare,
  loading,
  error,
  compareResp,
}: CompareViewProps) {
  return (
    <section className="space-y-4">
      <form
        onSubmit={onRunCompare}
        className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Compare all 4 retrieval modes on a plain-English query..."
          className="min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
        >
          {loading ? 'Running 4 modes...' : 'Run 4-Mode Comparison'}
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          Request failed: {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        {ALL_MODES.map((m) => {
          const resp = compareResp[m];
          return (
            <div key={m} className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {MODE_META[m].short}
                  </span>
                  {resp && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 tabular-nums">
                      {resp.timingsMs.totalMs.toFixed(1)} ms
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {MODE_META[m].detail}
                </p>
              </div>

              <div className="space-y-2.5">
                {resp?.results.map((trial, i) => (
                  <TrialCard key={trial.nctId} trial={trial} rank={i + 1} compact />
                ))}
                {!resp && !loading && (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 p-6 text-center text-xs text-slate-400">
                    Click &ldquo;Run 4-Mode Comparison&rdquo; to compare rankings
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
