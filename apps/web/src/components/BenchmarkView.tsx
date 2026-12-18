'use client';

import React from 'react';
import { ALL_MODES, MODE_META } from '@/lib/presets';
import type { BenchmarkReport, SearchMode } from '@/lib/types';

interface BenchmarkViewProps {
  benchmark: BenchmarkReport | null;
}

function QualitySvgChart({ benchmark }: { benchmark: BenchmarkReport }) {
  const rowHeight = 68;
  const topPad = 14;
  const leftPad = 118;
  const rightPad = 56;
  const chartWidth = 420;
  const totalWidth = leftPad + chartWidth + rightPad;
  const totalHeight = topPad + ALL_MODES.length * rowHeight + 24;

  const metrics = [
    { key: 'mrr_at_10' as const, label: 'MRR@10', color: '#0F766E' },
    { key: 'ndcg_at_10' as const, label: 'nDCG@10', color: '#1D4ED8' },
    { key: 'recall_at_10' as const, label: 'Recall@10', color: '#64748B' },
  ];

  const ticks = [0, 0.25, 0.5, 0.75, 1.0];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Retrieval Quality by Mode
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Graded relevance on 75 TREC CT 2021 topics (higher is better)
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          {metrics.map((m) => (
            <span key={m.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: m.color }}
              />
              {m.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          className="h-auto w-full min-w-[460px]"
          role="img"
          aria-label="Horizontal grouped bar chart of Recall@10, MRR@10, and nDCG@10 across 4 retrieval modes"
        >
          {/* Vertical gridlines */}
          {ticks.map((t) => {
            const x = leftPad + t * chartWidth;
            return (
              <g key={t}>
                <line
                  x1={x}
                  y1={topPad}
                  x2={x}
                  y2={totalHeight - 24}
                  stroke="#E2E8F0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={x}
                  y={totalHeight - 8}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {t.toFixed(2)}
                </text>
              </g>
            );
          })}

          {ALL_MODES.map((mode, modeIdx) => {
            const rowY = topPad + modeIdx * rowHeight;
            const data = benchmark.modes[mode];
            return (
              <g key={mode}>
                <text
                  x={leftPad - 12}
                  y={rowY + 27}
                  textAnchor="end"
                  className="fill-slate-800 text-[11px] font-semibold"
                >
                  {MODE_META[mode].label}
                </text>
                <text
                  x={leftPad - 12}
                  y={rowY + 41}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {mode}
                </text>

                {metrics.map((metric, mIdx) => {
                  const val = data[metric.key];
                  const barY = rowY + 8 + mIdx * 16;
                  const barW = Math.max(val * chartWidth, 2);
                  return (
                    <g key={metric.key}>
                      <rect
                        x={leftPad}
                        y={barY}
                        width={barW}
                        height={11}
                        rx={3}
                        fill={metric.color}
                      />
                      <text
                        x={leftPad + barW + 6}
                        y={barY + 9}
                        className="fill-slate-700 font-mono text-[10px] font-medium"
                      >
                        {val.toFixed(4)}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function LatencySvgChart({ benchmark }: { benchmark: BenchmarkReport }) {
  const rowHeight = 68;
  const topPad = 14;
  const leftPad = 118;
  const rightPad = 68;
  const chartWidth = 408;
  const totalWidth = leftPad + chartWidth + rightPad;
  const totalHeight = topPad + ALL_MODES.length * rowHeight + 24;

  const maxMs = 750;
  const ticks = [0, 150, 300, 450, 600, 750];

  const series = [
    { key: 'p50' as const, label: 'p50 Latency', color: '#0F766E' },
    { key: 'p95' as const, label: 'p95 Latency', color: '#1D4ED8' },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            End-to-End Query Latency (CPU)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            p50 &amp; p95 latency in ms across 8 CPU cores (lower is faster)
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          className="h-auto w-full min-w-[460px]"
          role="img"
          aria-label="Horizontal grouped bar chart of p50 and p95 query latency in milliseconds"
        >
          {ticks.map((t) => {
            const x = leftPad + (t / maxMs) * chartWidth;
            return (
              <g key={t}>
                <line
                  x1={x}
                  y1={topPad}
                  x2={x}
                  y2={totalHeight - 24}
                  stroke="#E2E8F0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={x}
                  y={totalHeight - 8}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {t}ms
                </text>
              </g>
            );
          })}

          {ALL_MODES.map((mode, modeIdx) => {
            const rowY = topPad + modeIdx * rowHeight;
            const lat = benchmark.modes[mode].latency_ms;
            return (
              <g key={mode}>
                <text
                  x={leftPad - 12}
                  y={rowY + 27}
                  textAnchor="end"
                  className="fill-slate-800 text-[11px] font-semibold"
                >
                  {MODE_META[mode].label}
                </text>
                <text
                  x={leftPad - 12}
                  y={rowY + 41}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {mode}
                </text>

                {series.map((s, sIdx) => {
                  const val = lat[s.key];
                  const barY = rowY + 14 + sIdx * 20;
                  const barW = Math.max((val / maxMs) * chartWidth, 4);
                  return (
                    <g key={s.key}>
                      <rect
                        x={leftPad}
                        y={barY}
                        width={barW}
                        height={13}
                        rx={3}
                        fill={s.color}
                      />
                      <text
                        x={leftPad + barW + 6}
                        y={barY + 10}
                        className="fill-slate-700 font-mono text-[10px] font-medium"
                      >
                        {val.toFixed(1)} ms
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function BenchmarkView({ benchmark }: BenchmarkViewProps) {
  if (!benchmark) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading TREC Clinical Trials 2021 benchmark results...
      </div>
    );
  }

  const lex = benchmark.modes.lexical;
  const rerank = benchmark.modes.hybrid_rerank;
  const mrrLiftPct = (((rerank.mrr_at_10 - lex.mrr_at_10) / lex.mrr_at_10) * 100).toFixed(1);

  return (
    <section className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Best MRR@10 (Hybrid + Rerank)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {rerank.mrr_at_10.toFixed(4)}
            </span>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
              +{mrrLiftPct}% vs lexical
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Best nDCG@10 (Dense Vector)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {benchmark.modes.vector.ndcg_at_10.toFixed(4)}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {rerank.ndcg_at_10.toFixed(4)} rerank
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Evaluated NIST Corpus
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {benchmark.metadata.corpus_trials.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500">
              judged trials · {benchmark.metadata.evaluated_queries} topics
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            p95 Latency Tradeoff (CPU)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {lex.latency_ms.p95.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">to</span>
            <span className="font-mono text-lg font-semibold text-slate-700 tabular-nums">
              {rerank.latency_ms.p95.toFixed(1)} ms
            </span>
          </div>
        </div>
      </div>

      {/* SVG Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <QualitySvgChart benchmark={benchmark} />
        <LatencySvgChart benchmark={benchmark} />
      </div>

      {/* Verified Metrics Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Verified 4-Mode Ablation — {benchmark.metadata.dataset}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Graded human relevance judgments (qrels2021.txt: 0 = not relevant, 1 = excludes, 2 = eligible)
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            topK={benchmark.metadata.top_k} · candidateK={benchmark.metadata.candidate_k} · rrfK={benchmark.metadata.rrf_k} · {benchmark.metadata.cpu_count} CPU cores
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-5 pr-4">Mode</th>
                <th className="px-4 py-2.5 text-right">Recall@10</th>
                <th className="px-4 py-2.5 text-right">MRR@10</th>
                <th className="px-4 py-2.5 text-right">nDCG@10</th>
                <th className="px-4 py-2.5 text-right">p50 (ms)</th>
                <th className="px-4 py-2.5 text-right">p95 (ms)</th>
                <th className="py-2.5 pl-4 pr-5 text-right">p99 (ms)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {ALL_MODES.map((m: SearchMode) => {
                const row = benchmark.modes[m];
                const isBestMrr = m === 'hybrid_rerank';
                return (
                  <tr
                    key={m}
                    className={isBestMrr ? 'bg-teal-50/40' : 'hover:bg-slate-50/60'}
                  >
                    <td className="py-3 pl-5 pr-4 font-sans">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {MODE_META[m].label}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                          {m}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {row.recall_at_10.toFixed(4)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right ${
                        isBestMrr ? 'font-semibold text-teal-800' : 'text-slate-700'
                      }`}
                    >
                      {row.mrr_at_10.toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {row.ndcg_at_10.toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {row.latency_ms.p50.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {row.latency_ms.p95.toFixed(1)}
                    </td>
                    <td className="py-3 pl-4 pr-5 text-right text-slate-600">
                      {row.latency_ms.p99.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 font-mono text-[11px] text-slate-500">
          <span>Bi-encoder: {benchmark.metadata.embedding_model}</span>
          <span>Cross-encoder: {benchmark.metadata.reranker_model}</span>
        </div>
      </div>
    </section>
  );
}
