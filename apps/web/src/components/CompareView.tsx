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
  if (status === 'ELIGIBLE_CANDIDATE') return { label: 'Eligible candidate', cls: 'bg-[#EDF7F1] text-[#15653B]' };
  if (status === 'LIKELY_INELIGIBLE') return { label: 'Likely ineligible', cls: 'bg-[#FDF2F2] text-[#A62626]' };
  return { label: 'Needs review', cls: 'bg-[#FEF8EC] text-[#92570D]' };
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
    <div className="mx-auto max-w-[1180px] px-6 pb-24 pt-12 lg:px-8 lg:pt-16">
      <div className="max-w-[760px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F4C5C]">
          Side-by-side retrieval analysis
        </p>
        <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.12] tracking-[-0.02em] text-[#1A1917] sm:text-[2.75rem]">
          Compare retrieval stages
        </h1>
        <p className="mt-4 max-w-[62ch] text-[15px] leading-relaxed text-[#57534E] sm:text-base">
          Inspect how lexical search, dense vector search, RRF fusion, and cross-encoder
          reranking reorder the same clinical query. Trials shared by both columns are marked.
        </p>
      </div>

      <form
        onSubmit={onRunCompare}
        className="mt-8 flex items-center gap-2 rounded-xl border border-[#DCD8CF] bg-white p-1.5 pl-4 shadow-sm transition-colors focus-within:border-[#0F4C5C] focus-within:ring-4 focus-within:ring-[#0F4C5C]/10"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          aria-label="Query to compare across stages"
          placeholder="Enter a clinical query to compare all 4 stages…"
          className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-[15px] text-[#1A1917] placeholder:text-[#A8A29E] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="shrink-0 rounded-lg bg-[#0F4C5C] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0B3B48] disabled:opacity-60 sm:px-5"
        >
          {loading ? 'Running…' : 'Compare stages'}
        </button>
      </form>

      {leftResp && rightResp && (
        <p className="mt-5 border-y border-[#E6E3DC] py-2.5 text-[12.5px] text-[#57534E]">
          Top-5 overlap between {MODE_META[leftMode].short} and {MODE_META[rightMode].short}:{' '}
          <strong className="font-mono font-semibold tabular-nums text-[#1A1917]">{overlapCount} / 5</strong>{' '}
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
            <div key={idx} className="rounded-xl border border-[#E6E3DC] bg-white p-6 shadow-paper">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1A1917] pb-3">
                <div className="flex items-center gap-3">
                  <span className="font-serif text-[20px] italic text-[#0F4C5C]">{col.tag}</span>
                  <select
                    aria-label={col.label}
                    value={col.selected}
                    onChange={(e) => col.setSelected(e.target.value as SearchMode)}
                    className="rounded-md border border-[#DCD8CF] bg-white px-3 py-1.5 text-[13.5px] font-medium text-[#1A1917] focus:border-[#0F4C5C] focus:outline-none"
                  >
                    {ALL_MODES.map((m) => (
                      <option key={m} value={m}>
                        {MODE_META[m].short}
                      </option>
                    ))}
                  </select>
                </div>
                {col.resp && (
                  <span className="font-mono text-[12px] tabular-nums text-[#78716C]">
                    {Math.round(col.resp.timingsMs.totalMs)} ms
                  </span>
                )}
              </div>
              <p className="mt-2 text-[12px] italic text-[#78716C]">{MODE_META[col.selected].detail}</p>

              {!col.resp ? (
                <p className="py-12 text-center font-serif text-[16px] italic text-[#78716C]">
                  Run comparison to inspect ranked trials.
                </p>
              ) : (
                <ol className="mt-2 divide-y divide-[#EAE7E0]">
                  {col.resp.results.map((trial, i) => {
                    const shared = otherIds.has(trial.nctId);
                    const st = statusLabel(trial.eligibilityAudit?.summary.overallStatus);
                    return (
                      <li key={trial.nctId} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-3.5">
                        <span className="pt-0.5 font-mono text-[12.5px] tabular-nums text-[#78716C]">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px]">
                            <span className="font-mono font-medium text-[#0F4C5C]">{trial.nctId}</span>
                            <span className="text-[#C9C4B9]">·</span>
                            <span className="font-mono tabular-nums text-[#78716C]">
                              score {trial.score.toFixed(3)}
                            </span>
                            {shared && (
                              <span className="rounded-[4px] border border-[#E6E3DC] px-1.5 py-px text-[10.5px] font-medium text-[#57534E]">
                                in both
                              </span>
                            )}
                            {st && (
                              <span className={`rounded-[4px] px-1.5 py-px text-[10.5px] font-medium ${st.cls}`}>
                                {st.label}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 font-serif text-[16.5px] font-medium leading-snug text-[#1A1917]">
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
