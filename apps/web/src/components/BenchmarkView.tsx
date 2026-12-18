'use client';

import React from 'react';
import { MODE_META } from '@/lib/presets';
import type { BenchmarkReport, SearchMode } from '@/lib/types';

interface BenchmarkViewProps {
  benchmark: BenchmarkReport | null;
}

const STAGE_ORDER: SearchMode[] = ['lexical', 'hybrid', 'vector', 'hybrid_rerank'];

function StageBars({
  title,
  caption,
  values,
  winner,
}: {
  title: string;
  caption: string;
  values: Record<SearchMode, number>;
  winner: SearchMode;
}) {
  return (
    <figure className="rounded-xl border border-[#E6E3DC] bg-white p-6 shadow-paper sm:p-7">
      <figcaption>
        <h2 className="font-serif text-[20px] font-medium text-[#1A1917]">{title}</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#57534E]">{caption}</p>
      </figcaption>
      <div className="mt-6 space-y-3.5">
        {STAGE_ORDER.map((modeKey, idx) => {
          const val = values[modeKey];
          const isWinner = modeKey === winner;
          return (
            <div key={modeKey} className="grid grid-cols-[128px_minmax(0,1fr)_58px] items-center gap-3 text-[12.5px]">
              <span className={`truncate ${isWinner ? 'font-semibold text-[#1A1917]' : 'text-[#57534E]'}`}>
                <span className="mr-1.5 font-serif italic text-[#A8A29E]">{['i', 'ii', 'iii', 'iv'][idx]}.</span>
                {MODE_META[modeKey].short}
              </span>
              <div className="relative h-[14px] border-l border-[#1A1917]/60 bg-[#F3F1EB]">
                <div
                  className={`absolute inset-y-0 left-0 ${isWinner ? 'bg-[#0F4C5C]' : 'bg-[#C9C4B9]'}`}
                  style={{ width: `${Math.max(0, Math.min(100, val * 100))}%` }}
                />
              </div>
              <span
                className={`text-right font-mono text-[12px] tabular-nums ${
                  isWinner ? 'font-semibold text-[#0F4C5C]' : 'text-[#57534E]'
                }`}
              >
                {val.toFixed(4)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex items-center gap-5 border-t border-[#EFECE5] pt-3 text-[11.5px] text-[#78716C]">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 bg-[#0F4C5C]" /> Best stage
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 bg-[#C9C4B9]" /> Other stages
        </span>
        <span className="ml-auto font-mono tabular-nums">scale 0 – 1</span>
      </div>
    </figure>
  );
}

export function BenchmarkView({ benchmark }: BenchmarkViewProps) {
  if (!benchmark) {
    return (
      <div className="mx-auto max-w-[1180px] px-6 py-24 text-center font-serif text-[17px] italic text-[#78716C]">
        Loading TREC Clinical Trials 2021 benchmark report…
      </div>
    );
  }

  const m = benchmark.modes;
  const rerank = m.hybrid_rerank;
  const lexical = m.lexical;
  const vector = m.vector;
  const meta = benchmark.metadata;

  const mrrLiftPct = Math.round(
    ((rerank.mrr_at_10 - lexical.mrr_at_10) / Math.max(lexical.mrr_at_10, 0.001)) * 100,
  );

  const bestOf = (key: 'mrr_at_10' | 'ndcg_at_10'): SearchMode =>
    STAGE_ORDER.reduce((best, k) => (m[k][key] > m[best][key] ? k : best), STAGE_ORDER[0]);

  const evaluatedOn = new Date(meta.timestamp_utc);
  const evaluatedLabel = Number.isNaN(evaluatedOn.getTime())
    ? meta.timestamp_utc
    : evaluatedOn.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      });

  const kpis: Array<{ label: string; value: string; unit?: string; note: React.ReactNode }> = [
    {
      label: 'MRR@10',
      value: rerank.mrr_at_10.toFixed(3),
      note: (
        <>
          <span className="font-medium text-[#15653B]">+{mrrLiftPct}%</span> vs lexical (
          {lexical.mrr_at_10.toFixed(3)})
        </>
      ),
    },
    {
      label: 'nDCG@10',
      value: rerank.ndcg_at_10.toFixed(3),
      note: <>Dense vector peaks at {vector.ndcg_at_10.toFixed(3)}</>,
    },
    {
      label: 'p95 latency',
      value: Math.round(rerank.latency_ms.p95).toString(),
      unit: 'ms',
      note: <>CPU inference · {Math.round(lexical.latency_ms.p95)} ms lexical</>,
    },
    {
      label: 'Judged trials',
      value: meta.corpus_trials.toLocaleString('en-US'),
      note: <>{meta.evaluated_queries} patient topics · top-{meta.top_k}</>,
    },
  ];

  return (
    <div className="mx-auto max-w-[1180px] px-6 pb-24 pt-12 lg:px-8 lg:pt-16">
      {/* Journal-style article header */}
      <header className="border-b border-[#E6E3DC] pb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F4C5C]">
          Retrieval evaluation · NIST benchmark
        </p>
        <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <h1 className="font-serif text-4xl font-medium leading-[1.12] tracking-[-0.02em] text-[#1A1917] sm:text-[2.75rem]">
              {meta.dataset} Evaluation
            </h1>
            <p className="mt-4 max-w-[64ch] text-[15px] leading-relaxed text-[#57534E] sm:text-base">
              {meta.evaluated_queries} clinical patient topics ·{' '}
              {meta.corpus_trials.toLocaleString('en-US')} judged trials ·{' '}
              {meta.device.toUpperCase()} inference. Each pipeline stage is scored on the same
              judged pool so gains and regressions are directly comparable.
            </p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 self-end border-l border-[#E6E3DC] pl-6 text-[12.5px]">
            <dt className="text-[#78716C]">Run date</dt>
            <dd className="text-[#1A1917]">{evaluatedLabel}</dd>
            <dt className="text-[#78716C]">Candidates</dt>
            <dd className="font-mono tabular-nums text-[#1A1917]">
              top-{meta.candidate_k} → top-{meta.top_k}
            </dd>
            <dt className="text-[#78716C]">RRF constant</dt>
            <dd className="font-mono tabular-nums text-[#1A1917]">k = {meta.rrf_k}</dd>
            <dt className="text-[#78716C]">Hardware</dt>
            <dd className="text-[#1A1917]">
              {meta.cpu_count} CPU cores, {meta.device.toUpperCase()}
            </dd>
          </dl>
        </div>
      </header>

      {/* Typographic KPI ledger */}
      <section aria-label="Headline metrics" className="mt-10">
        <p className="mb-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
          Table 1 · Hybrid + Rerank headline results
        </p>
        <div className="grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="border-t-2 border-[#1A1917] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
                {k.label}
              </p>
              <p className="mt-2 font-mono text-[2.4rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-[#1A1917]">
                {k.value}
                {k.unit && <span className="ml-1.5 text-[1.1rem] font-normal text-[#78716C]">{k.unit}</span>}
              </p>
              <p className="mt-2.5 text-[12.5px] leading-snug text-[#57534E]">{k.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Stage comparison charts */}
      <section className="mt-14">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-[24px] font-medium text-[#1A1917]">Stage-by-stage comparison</h2>
          <p className="text-[12.5px] italic text-[#78716C]">
            Lexical BM25/FTS → Hybrid RRF → Dense Vector → Hybrid + Rerank
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <StageBars
            title="Figure 1 · MRR@10 by retrieval stage"
            caption="Higher means the first relevant trial appears closer to rank #1."
            values={{
              lexical: m.lexical.mrr_at_10,
              hybrid: m.hybrid.mrr_at_10,
              vector: m.vector.mrr_at_10,
              hybrid_rerank: m.hybrid_rerank.mrr_at_10,
            }}
            winner={bestOf('mrr_at_10')}
          />
          <StageBars
            title="Figure 2 · nDCG@10 by retrieval stage"
            caption="Graded relevance across all ten top-ranked positions."
            values={{
              lexical: m.lexical.ndcg_at_10,
              hybrid: m.hybrid.ndcg_at_10,
              vector: m.vector.ndcg_at_10,
              hybrid_rerank: m.hybrid_rerank.ndcg_at_10,
            }}
            winner={bestOf('ndcg_at_10')}
          />
        </div>
      </section>

      {/* Academic comparison table */}
      <section className="mt-14">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-[24px] font-medium text-[#1A1917]">
            Table 2 · Full evaluation breakdown
          </h2>
          <span className="text-[12.5px] text-[#78716C]">Measured on CPU without GPU acceleration</span>
        </div>

        <div className="overflow-x-auto bg-white px-5 pb-2 pt-1 shadow-paper sm:px-6">
          <table className="w-full border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b-[1.5px] border-t-2 border-[#1A1917] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534E] [border-top-color:#1A1917]">
                <th scope="col" className="py-2.5 pr-4">Retrieval stage</th>
                <th scope="col" className="px-4 py-2.5 text-right">Recall@10</th>
                <th scope="col" className="px-4 py-2.5 text-right">MRR@10</th>
                <th scope="col" className="px-4 py-2.5 text-right">nDCG@10</th>
                <th scope="col" className="px-4 py-2.5 text-right">p50 latency</th>
                <th scope="col" className="py-2.5 pl-4 text-right">p95 latency</th>
              </tr>
            </thead>
            <tbody>
              {STAGE_ORDER.map((modeKey) => {
                const row = m[modeKey];
                const highlight = modeKey === 'hybrid_rerank';
                const cell = (v: number, best: boolean) =>
                  `px-4 py-3 text-right font-mono text-[12.5px] tabular-nums ${
                    best ? 'font-semibold text-[#0F4C5C]' : 'text-[#44403C]'
                  }`;
                const bestRecall = Math.max(...STAGE_ORDER.map((k) => m[k].recall_at_10));
                const bestMrr = Math.max(...STAGE_ORDER.map((k) => m[k].mrr_at_10));
                const bestNdcg = Math.max(...STAGE_ORDER.map((k) => m[k].ndcg_at_10));
                return (
                  <tr
                    key={modeKey}
                    className={`border-b border-[#E6E3DC] ${highlight ? 'bg-[#EFF6F5]/70' : ''}`}
                  >
                    <td className="py-3 pr-4">
                      <span className={`${highlight ? 'font-semibold text-[#0F4C5C]' : 'font-medium text-[#1A1917]'}`}>
                        {MODE_META[modeKey].short}
                      </span>
                      <span className="ml-2 hidden text-[11.5px] italic text-[#78716C] sm:inline">
                        {MODE_META[modeKey].detail}
                      </span>
                    </td>
                    <td className={cell(row.recall_at_10, row.recall_at_10 === bestRecall)}>
                      {row.recall_at_10.toFixed(4)}
                    </td>
                    <td className={cell(row.mrr_at_10, row.mrr_at_10 === bestMrr)}>
                      {row.mrr_at_10.toFixed(4)}
                    </td>
                    <td className={cell(row.ndcg_at_10, row.ndcg_at_10 === bestNdcg)}>
                      {row.ndcg_at_10.toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[12.5px] tabular-nums text-[#57534E]">
                      {row.latency_ms.p50.toFixed(1)} ms
                    </td>
                    <td className="py-3 pl-4 text-right font-mono text-[12.5px] tabular-nums text-[#57534E]">
                      {row.latency_ms.p95.toFixed(1)} ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="border-t-[1.5px] border-[#1A1917]" />
        </div>

        <div className="mt-4 grid gap-6 text-[12.5px] leading-relaxed text-[#57534E] lg:grid-cols-[minmax(0,1fr)_320px]">
          <p>
            <span className="font-semibold text-[#1A1917]">Note. </span>
            Dense Vector edges out Hybrid + Rerank on nDCG@10 ({vector.ndcg_at_10.toFixed(4)} vs{' '}
            {rerank.ndcg_at_10.toFixed(4)}) because long TREC patient narratives dilute keyword FTS
            recall before RRF fusion, while cross-encoder reranking achieves the strongest MRR@10 (
            {rerank.mrr_at_10.toFixed(4)}) at {rerank.latency_ms.p95.toFixed(0)} ms p95 CPU latency.
            Bold teal figures mark the best value in each column.
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-l border-[#E6E3DC] pl-5 text-[12px]">
            <dt className="text-[#78716C]">Embeddings</dt>
            <dd className="font-mono text-[#1A1917]">{meta.embedding_model}</dd>
            <dt className="text-[#78716C]">Reranker</dt>
            <dd className="font-mono text-[#1A1917]">{meta.reranker_model}</dd>
            <dt className="text-[#78716C]">Lexical</dt>
            <dd className="text-[#1A1917]">PostgreSQL tsvector, GIN index</dd>
          </dl>
        </div>
      </section>
    </div>
  );
}
