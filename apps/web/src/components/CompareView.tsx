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
    <div className="mx-auto max-w-6xl px-6 pb-24 pt-12">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-white">
          Compare Retrieval Stages
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Inspect how lexical search, dense vector search, RRF fusion, and cross-encoder
          reranking reorder the same clinical query side by side.
        </p>
      </div>

      <form
        onSubmit={onRunCompare}
        className="mt-7 flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.09] bg-[#0B0F15] p-2.5"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          placeholder="Enter a clinical query to compare all 4 stages..."
          className="min-w-[240px] flex-1 bg-transparent px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#05070A] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'Running...' : 'Compare stages'}
        </button>
      </form>

      {leftResp && rightResp && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            Top-5 overlap between {MODE_META[leftMode].short} and{' '}
            {MODE_META[rightMode].short}:{' '}
            <strong className="text-zinc-200">{overlapCount} / 5 trials</strong>
          </span>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {(
          [
            { selected: leftMode, setSelected: setLeftMode, resp: leftResp, label: 'Left stage' },
            { selected: rightMode, setSelected: setRightMode, resp: rightResp, label: 'Right stage' },
          ] as const
        ).map((col, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-white/[0.07] bg-[#0B0F15] p-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
              <select
                aria-label={col.label}
                value={col.selected}
                onChange={(e) => col.setSelected(e.target.value as SearchMode)}
                className="rounded-xl border border-white/[0.1] bg-[#06090E] px-3 py-1.5 text-sm font-medium text-white focus:border-teal-400/50 focus:outline-none"
              >
                {ALL_MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_META[m].short}
                  </option>
                ))}
              </select>
              {col.resp && (
                <span className="font-mono text-xs text-zinc-500">
                  {Math.round(col.resp.timingsMs.totalMs)} ms
                </span>
              )}
            </div>

            {!col.resp ? (
              <p className="py-12 text-center text-sm text-zinc-500">
                Run comparison to inspect ranked trials.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {col.resp.results.map((trial, i) => (
                  <div
                    key={trial.nctId}
                    className="rounded-xl border border-white/[0.05] bg-[#070A0F] p-4"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span className="font-mono">
                        #{i + 1} · {trial.nctId}
                      </span>
                      <span className="font-mono text-zinc-400">
                        {trial.score.toFixed(3)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-medium leading-snug text-zinc-100">
                      {trial.briefTitle}
                    </h3>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
