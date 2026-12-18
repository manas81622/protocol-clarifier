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
  decimals = 4,
}: {
  title: string;
  caption: string;
  values: Record<SearchMode, number>;
  winner: SearchMode;
  decimals?: number;
}) {
  const max = Math.max(...STAGE_ORDER.map((k) => values[k]), 0.0001);
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
      <h3 className="font-display text-[16px] font-bold tracking-[-0.02em] text-slate-900">{title}</h3>
      <p className="mt-1 text-[12.5px] text-slate-500">{caption}</p>
      <div className="mt-5 space-y-4">
        {STAGE_ORDER.map((modeKey) => {
          const val = values[modeKey];
          const isWinner = modeKey === winner;
          return (
            <div key={modeKey}>
              <div className="flex items-center justify-between text-[12.5px]">
                <span className={`flex items-center gap-1.5 ${isWinner ? 'font-bold text-slate-900' : 'font-medium text-slate-600'}`}>
                  {MODE_META[modeKey].short}
                  {isWinner && (
                    <span className="rounded-full bg-teal-50 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-teal-700 ring-1 ring-teal-200/70">
                      Best
                    </span>
                  )}
                </span>
                <span className={`font-mono tabular-nums ${isWinner ? 'font-bold text-teal-700' : 'text-slate-500'}`}>
                  {val.toFixed(decimals)}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    isWinner
                      ? 'bg-gradient-to-r from-teal-500 to-sky-500 shadow-[0_0_12px_rgba(13,148,136,0.35)]'
                      : 'bg-slate-300'
                  }`}
                  style={{ width: `${Math.max(2, (val / max) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KpiIcon({ kind }: { kind: 'target' | 'bars' | 'clock' | 'db' }) {
  const common = { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true } as const;
  if (kind === 'target')
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="10" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="10" cy="10" r="1" fill="currentColor" />
      </svg>
    );
  if (kind === 'bars')
    return (
      <svg {...common}>
        <path d="M4 16V10M8 16V6M12 16V8M16 16V4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  if (kind === 'clock')
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 6V10L12.8 11.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg {...common}>
      <ellipse cx="10" cy="5" rx="6" ry="2.4" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 5V15C4 16.3 6.7 17.4 10 17.4S16 16.3 16 15V5M4 10C4 11.3 6.7 12.4 10 12.4S16 11.3 16 10" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function BenchmarkView({ benchmark }: BenchmarkViewProps) {
  if (!benchmark) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-24 text-center text-sm text-slate-500">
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

  const bestOf = (key: 'mrr_at_10' | 'ndcg_at_10' | 'recall_at_10'): SearchMode =>
    STAGE_ORDER.reduce((best, k) => (m[k][key] > m[best][key] ? k : best), STAGE_ORDER[0]);

  const kpis = [
    {
      label: 'MRR@10',
      sub: 'Hybrid + Rerank',
      value: rerank.mrr_at_10.toFixed(3),
      icon: 'target' as const,
      tint: 'bg-teal-50 text-teal-700 ring-teal-200/70',
      pill: `+${mrrLiftPct}% vs lexical`,
      pillCls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
    },
    {
      label: 'nDCG@10',
      sub: 'Hybrid + Rerank',
      value: rerank.ndcg_at_10.toFixed(3),
      icon: 'bars' as const,
      tint: 'bg-sky-50 text-sky-700 ring-sky-200/70',
      pill: `Vector peak ${vector.ndcg_at_10.toFixed(3)}`,
      pillCls: 'bg-sky-50 text-sky-700 ring-sky-200/70',
    },
    {
      label: 'p95 Latency',
      sub: 'Hybrid + Rerank · CPU',
      value: Math.round(rerank.latency_ms.p95).toString(),
      unit: 'ms',
      icon: 'clock' as const,
      tint: 'bg-violet-50 text-violet-700 ring-violet-200/70',
      pill: `${Math.round(lexical.latency_ms.p95)} ms lexical`,
      pillCls: 'bg-slate-100 text-slate-600 ring-slate-200',
    },
    {
      label: 'Judged Trials',
      sub: `${meta.evaluated_queries} patient topics`,
      value: meta.corpus_trials.toLocaleString('en-US'),
      icon: 'db' as const,
      tint: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
      pill: `Top-${meta.top_k} cut-off`,
      pillCls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
    },
  ];

  const cols: Array<{ key: 'recall_at_10' | 'mrr_at_10' | 'ndcg_at_10'; label: string }> = [
    { key: 'recall_at_10', label: 'Recall@10' },
    { key: 'mrr_at_10', label: 'MRR@10' },
    { key: 'ndcg_at_10', label: 'nDCG@10' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-6 pb-20 pt-8">
      {/* Sunlit tinted header card */}
      <section className="relative overflow-hidden rounded-3xl border border-teal-200/50 bg-gradient-to-br from-teal-50/90 via-white to-sky-50/90 p-7 shadow-card">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/70 bg-white/80 px-3 py-1 text-[11.5px] font-bold text-teal-800 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
              NIST benchmark · {meta.device.toUpperCase()} inference
            </span>
            <h1 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-slate-900 sm:text-[36px]">
              {meta.dataset} <span className="brand-text-gradient">Evaluation</span>
            </h1>
            <p className="mt-2 text-[14.5px] text-slate-600">
              {meta.evaluated_queries} clinical patient topics ·{' '}
              {meta.corpus_trials.toLocaleString('en-US')} judged trials · four retrieval stages scored
              on the same judged pool.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11.5px] font-semibold">
            <span className="rounded-lg border border-white bg-white/80 px-2.5 py-1.5 text-slate-600 shadow-sm">
              Candidates <span className="font-mono text-slate-900">top-{meta.candidate_k} → top-{meta.top_k}</span>
            </span>
            <span className="rounded-lg border border-white bg-white/80 px-2.5 py-1.5 text-slate-600 shadow-sm">
              RRF <span className="font-mono text-slate-900">k={meta.rrf_k}</span>
            </span>
            <span className="rounded-lg border border-white bg-white/80 px-2.5 py-1.5 text-slate-600 shadow-sm">
              <span className="font-mono text-slate-900">{meta.cpu_count}</span> CPU cores
            </span>
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <section aria-label="Headline metrics" className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset ${k.tint}`}>
                <KpiIcon kind={k.icon} />
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${k.pillCls}`}>
                {k.pill}
              </span>
            </div>
            <div className="mt-4 font-mono text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">
              {k.value}
              {k.unit && <span className="ml-1 text-[15px] font-medium text-slate-400">{k.unit}</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 text-[12.5px]">
              <span className="font-display font-bold text-slate-800">{k.label}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">{k.sub}</span>
            </div>
          </div>
        ))}
      </section>

      {/* Stage comparison */}
      <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StageBars
          title="MRR@10 by retrieval stage"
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
          title="nDCG@10 by retrieval stage"
          caption="Graded relevance across all ten top-ranked positions."
          values={{
            lexical: m.lexical.ndcg_at_10,
            hybrid: m.hybrid.ndcg_at_10,
            vector: m.vector.ndcg_at_10,
            hybrid_rerank: m.hybrid_rerank.ndcg_at_10,
          }}
          winner={bestOf('ndcg_at_10')}
        />
      </section>

      {/* Stage table */}
      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/70 px-6 py-4">
          <h2 className="font-display text-[16px] font-bold tracking-[-0.02em] text-slate-900">
            Full evaluation breakdown
          </h2>
          <span className="text-xs text-slate-500">Measured on CPU without GPU acceleration · bold = best in column</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500">
                <th className="px-6 py-3">Retrieval stage</th>
                {cols.map((c) => (
                  <th key={c.key} className="px-4 py-3 text-right">{c.label}</th>
                ))}
                <th className="px-4 py-3 text-right">p50 latency</th>
                <th className="px-6 py-3 text-right">p95 latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {STAGE_ORDER.map((modeKey) => {
                const row = m[modeKey];
                const highlight = modeKey === 'hybrid_rerank';
                return (
                  <tr key={modeKey} className={highlight ? 'bg-gradient-to-r from-teal-50/70 to-sky-50/40' : undefined}>
                    <td className="px-6 py-3.5">
                      <span className={`font-semibold ${highlight ? 'text-teal-800' : 'text-slate-800'}`}>
                        {MODE_META[modeKey].short}
                      </span>
                      <span className="ml-2 hidden text-xs text-slate-400 sm:inline">{MODE_META[modeKey].detail}</span>
                    </td>
                    {cols.map((c) => {
                      const best = bestOf(c.key) === modeKey;
                      return (
                        <td
                          key={c.key}
                          className={`px-4 py-3.5 text-right font-mono text-[12.5px] tabular-nums ${
                            best ? 'font-bold text-teal-700' : 'text-slate-600'
                          }`}
                        >
                          {row[c.key].toFixed(4)}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3.5 text-right font-mono text-[12.5px] tabular-nums text-slate-500">
                      {row.latency_ms.p50.toFixed(1)} ms
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-[12.5px] tabular-nums text-slate-500">
                      {row.latency_ms.p95.toFixed(1)} ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Notes + pipeline models */}
      <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="rounded-2xl border border-amber-200/60 bg-gradient-to-br from-amber-50/70 to-white p-5 text-[13px] leading-relaxed text-slate-600">
          <span className="font-display font-bold text-slate-900">Tradeoff note. </span>
          Dense Vector edges out Hybrid + Rerank on nDCG@10 ({vector.ndcg_at_10.toFixed(4)} vs{' '}
          {rerank.ndcg_at_10.toFixed(4)}) because long TREC patient narratives dilute keyword FTS
          recall before RRF fusion, while cross-encoder reranking achieves the strongest MRR@10 (
          {rerank.mrr_at_10.toFixed(4)}) at {rerank.latency_ms.p95.toFixed(0)} ms p95 CPU latency.
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="font-display text-[13px] font-bold text-slate-900">Pipeline models</div>
          <dl className="mt-3 space-y-2 text-[12px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Embeddings</dt>
              <dd className="rounded-md bg-sky-50 px-2 py-0.5 font-mono text-sky-800">{meta.embedding_model}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Reranker</dt>
              <dd className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-teal-800">{meta.reranker_model}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Lexical</dt>
              <dd className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-700">tsvector · GIN</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
