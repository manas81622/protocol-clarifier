'use client';

import React, { useState } from 'react';
import { ALL_MODES, MODE_META } from '@/lib/presets';
import type { SearchMode, SearchResponse } from '@/lib/types';

interface CompareViewProps {
  query: string;
  onChangeQuery: (q: string) => void;
  onRunCompare: (e?: React.FormEvent) => void;
  loading: boolean;
  responses: Partial<Record<SearchMode, SearchResponse>>;
}

function statusLabel(status?: string): { label: string; cls: string } | null {
  if (!status) return null;
  if (status === 'ELIGIBLE_CANDIDATE') return { label: 'Eligible candidate', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70' };
  if (status === 'LIKELY_INELIGIBLE') return { label: 'Likely ineligible', cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70' };
  return { label: 'Needs review', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70' };
}

export function CompareView({
  query,
  onChangeQuery,
  onRunCompare,
  loading,
  responses,
}: CompareViewProps) {
  const [leftMode, setLeftMode] = useState<SearchMode>('lexical');
  const [rightMode, setRightMode] = useState<SearchMode>('hybrid_rerank');

  const leftResp = responses[leftMode];
  const rightResp = responses[rightMode];

  const leftIds = new Set(leftResp?.results.map((r) => r.nctId) ?? []);
  const overlapCount =
    rightResp?.results.filter((r) => leftIds.has(r.nctId)).length ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-20 pt-8">
      <div className="max-w-2xl">
        <p className="inline-flex rounded-full border border-teal-200/70 bg-white/80 px-3 py-1 text-[11.5px] font-bold text-teal-800 shadow-sm">
          Side-by-side retrieval analysis
        </p>
        <h1 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-slate-900 sm:text-[36px]">
          Compare retrieval stages
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">
          Inspect how lexical search, dense vector search, RRF fusion, and cross-encoder
          reranking reorder the same clinical query. Trials shared by both columns are marked.
        </p>
      </div>

      <form
        onSubmit={onRunCompare}
        className="mt-6 flex max-w-3xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 pl-4 shadow-md shadow-slate-900/[0.04] transition-all focus-within:border-teal-400 focus-within:ring-4 focus-within:ring-teal-500/10"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          aria-label="Query to compare across stages"
          placeholder="Enter a clinical query to compare all 4 stages…"
          className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="brand-gradient shrink-0 rounded-xl px-5 py-2.5 text-[13.5px] font-bold text-white shadow-glow transition-all hover:brightness-105 disabled:opacity-60"
        >
          {loading ? 'Running…' : 'Compare stages'}
        </button>
      </form>

      {leftResp && rightResp && (
        <p className="mt-5 inline-flex rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[12.5px] text-slate-600 shadow-sm">
          Top-5 overlap between {MODE_META[leftMode].short} and {MODE_META[rightMode].short}:{' '}
          <strong className="font-mono font-bold tabular-nums text-teal-700">{overlapCount} / 5</strong>{' '}
          trials
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {(
          [
            { selected: leftMode, setSelected: setLeftMode, resp: leftResp, other: rightResp, label: 'Left stage', tag: 'A' },
            { selected: rightMode, setSelected: setRightMode, resp: rightResp, other: leftResp, label: 'Right stage', tag: 'B' },
          ] as const
        ).map((col, idx) => {
          const otherIds = new Set(col.other?.results.map((r) => r.nctId) ?? []);
          return (
            <div key={idx} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
                <div className="flex items-center gap-3">
                  <span className="brand-gradient flex h-7 w-7 items-center justify-center rounded-lg font-display text-[13px] font-bold text-white">{col.tag}</span>
                  <select
                    aria-label={col.label}
                    value={col.selected}
                    onChange={(e) => col.setSelected(e.target.value as SearchMode)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13.5px] font-semibold text-slate-900 focus:border-teal-500 focus:outline-none"
                  >
                    {ALL_MODES.map((m) => (
                      <option key={m} value={m}>
                        {MODE_META[m].short}
                      </option>
                    ))}
                  </select>
                </div>
                {col.resp && (
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums text-teal-700 ring-1 ring-teal-200/70">
                    {Math.round(col.resp.timingsMs.totalMs)} ms
                  </span>
                )}
              </div>
              <p className="mt-2.5 text-[12px] text-slate-500">{MODE_META[col.selected].detail}</p>

              {!col.resp ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  Run comparison to inspect ranked trials.
                </p>
              ) : (
                <ol className="mt-2 divide-y divide-slate-100">
                  {col.resp.results.map((trial, i) => {
                    const shared = otherIds.has(trial.nctId);
                    const st = statusLabel(trial.eligibilityAudit?.summary.overallStatus);
                    return (
                      <li key={trial.nctId} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-3.5">
                        <span className="pt-0.5 font-mono text-[12.5px] font-semibold tabular-nums text-slate-400">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px]">
                            <span className="rounded bg-teal-50 px-1.5 py-px font-mono font-semibold text-teal-700">{trial.nctId}</span>
                            <span className="font-mono tabular-nums text-slate-500">
                              score {trial.score.toFixed(3)}
                            </span>
                            {shared && (
                              <span className="rounded-full bg-sky-50 px-2 py-px text-[10.5px] font-semibold text-sky-700 ring-1 ring-sky-200/70">
                                in both
                              </span>
                            )}
                            {st && (
                              <span className={`rounded-full px-2 py-px text-[10.5px] font-medium ${st.cls}`}>
                                {st.label}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 font-display text-[14.5px] font-bold leading-snug tracking-[-0.01em] text-slate-900">
                            {trial.briefTitle}
                          </h3>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
