'use client';

import React from 'react';
import { MODE_META } from '@/lib/presets';
import type { BenchmarkReport, SearchMode } from '@/lib/types';

interface BenchmarkViewProps {
  benchmark: BenchmarkReport | null;
}

const STAGE_ORDER: SearchMode[] = ['lexical', 'hybrid', 'vector', 'hybrid_rerank'];

export function BenchmarkView({ benchmark }: BenchmarkViewProps) {
  if (!benchmark) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-24 text-center text-sm text-zinc-500">
        Loading TREC Clinical Trials 2021 benchmark report…
      </div>
    );
  }

  const m = benchmark.modes;
  const rerank = m.hybrid_rerank;
  const lexical = m.lexical;
  const vector = m.vector;

  const mrrPct = Math.round(rerank.mrr_at_10 * 100);
  const mrrLiftPct = Math.round(
    ((rerank.mrr_at_10 - lexical.mrr_at_10) / Math.max(lexical.mrr_at_10, 0.001)) * 100,
  );

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - rerank.mrr_at_10);

  return (
    <div className="pb-24">
      {/* Deep midnight-slate hero band */}
      <section className="benchmark-hero-bg border-b border-white/[0.06] pb-24 pt-12">
        <div className="mx-auto max-w-5xl px-6">
          <div className="flex flex-wrap items-start justify-between gap-8">
            <div>
              <p className="text-xs font-medium tracking-wide text-teal-300/90">
                NIST Evaluation Benchmark
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
                {benchmark.metadata.dataset}
              </h1>
              <p className="mt-2 text-sm text-zinc-400">
                {benchmark.metadata.evaluated_queries} clinical patient topics ·{' '}
                {benchmark.metadata.corpus_trials.toLocaleString()} judged trials ·{' '}
                {benchmark.metadata.device.toUpperCase()} inference
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-7">
                {/* Luminous circular SVG ring */}
                <div className="relative flex h-32 w-32 items-center justify-center">
                  <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                    <defs>
                      <linearGradient id="mrrRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#2DD4BF" />
                        <stop offset="100%" stopColor="#38BDF8" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      stroke="rgba(255,255,255,0.09)"
                      strokeWidth="9"
                      fill="none"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      stroke="url(#mrrRingGrad)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-bold tracking-tight text-white">
                      {rerank.mrr_at_10.toFixed(3)}
                    </span>
                    <span className="text-[10px] font-medium tracking-wider text-zinc-400">
                      MRR@10
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1 text-xs font-medium text-sky-300">
                    Hybrid RRF + Cross-Encoder
                  </span>
                  <p className="text-sm text-zinc-300">
                    <span className="font-semibold text-white">+{mrrLiftPct}%</span> higher
                    MRR@10 over lexical baseline
                  </p>
                  <p className="text-xs text-zinc-500">
                    {mrrPct}% reciprocal rank top-10 precision · RRF k={benchmark.metadata.rrf_k}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#070E1A]/75 px-5 py-4 text-xs text-zinc-400 backdrop-blur-md">
              <div className="font-medium text-zinc-200">Pipeline models</div>
              <div className="mt-2 space-y-1.5">
                <div>
                  <span className="text-zinc-500">Embeddings: </span>
                  <span className="font-mono text-zinc-300">
                    {benchmark.metadata.embedding_model}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Reranker: </span>
                  <span className="font-mono text-zinc-300">
                    {benchmark.metadata.reranker_model.replace('cross-encoder/', '')}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Candidates: </span>
                  <span className="text-zinc-300">
                    Top-{benchmark.metadata.candidate_k} → Top-{benchmark.metadata.top_k}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping elevated obsidian stat cards */}
      <div className="mx-auto -mt-12 max-w-5xl px-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0F15]/95 p-6 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-300">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
              <span>MRR@10 · Hybrid + Rerank</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tracking-tight text-white">
                {rerank.mrr_at_10.toFixed(3)}
              </span>
              <span className="text-xs text-zinc-500">
                vs {lexical.mrr_at_10.toFixed(3)} lexical
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0F15]/95 p-6 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              <span>nDCG@10 · Ranking Quality</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tracking-tight text-white">
                {rerank.ndcg_at_10.toFixed(3)}
              </span>
              <span className="text-xs text-zinc-500">
                {vector.ndcg_at_10.toFixed(3)} dense peak
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0F15]/95 p-6 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
              <span>p95 Latency · CPU</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tracking-tight text-white">
                {Math.round(rerank.latency_ms.p95)}
                <span className="ml-1 text-base font-normal text-zinc-400">ms</span>
              </span>
              <span className="text-xs text-zinc-500">
                {Math.round(lexical.latency_ms.p95)} ms lexical
              </span>
            </div>
          </div>
        </div>

        {/* Visual stage comparison bars */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.07] bg-[#0B0F15] p-7">
            <h2 className="text-base font-semibold text-white">MRR@10 by Retrieval Stage</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Higher indicates the first relevant trial appears closer to rank #1.
            </p>
            <div className="mt-6 space-y-4">
              {STAGE_ORDER.map((modeKey) => {
                const val = m[modeKey].mrr_at_10;
                const isBest = modeKey === 'hybrid_rerank';
                return (
                  <div key={modeKey}>
                    <div className="flex items-center justify-between text-xs">
                      <span className={isBest ? 'font-medium text-white' : 'text-zinc-400'}>
                        {MODE_META[modeKey].short}
                      </span>
                      <span className={`font-mono ${isBest ? 'text-teal-300' : 'text-zinc-400'}`}>
                        {val.toFixed(4)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${
                          isBest
                            ? 'bg-gradient-to-r from-teal-400 to-sky-400'
                            : 'bg-zinc-600/70'
                        }`}
                        style={{ width: `${Math.round(val * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-[#0B0F15] p-7">
            <h2 className="text-base font-semibold text-white">nDCG@10 by Retrieval Stage</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Measures graded relevance across all top-10 clinical trial positions.
            </p>
            <div className="mt-6 space-y-4">
              {STAGE_ORDER.map((modeKey) => {
                const val = m[modeKey].ndcg_at_10;
                const isBest = modeKey === 'vector';
                const isRerank = modeKey === 'hybrid_rerank';
                return (
                  <div key={modeKey}>
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={
                          isBest || isRerank ? 'font-medium text-white' : 'text-zinc-400'
                        }
                      >
                        {MODE_META[modeKey].short}
                      </span>
                      <span
                        className={`font-mono ${
                          isBest
                            ? 'text-sky-300'
                            : isRerank
                              ? 'text-teal-300'
                              : 'text-zinc-400'
                        }`}
                      >
                        {val.toFixed(4)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${
                          isBest
                            ? 'bg-sky-400'
                            : isRerank
                              ? 'bg-teal-400/85'
                              : 'bg-zinc-600/70'
                        }`}
                        style={{ width: `${Math.min(100, Math.round(val * 150))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full honest evaluation table */}
        <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#0B0F15] p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-white">Full Evaluation Breakdown</h2>
            <span className="text-xs text-zinc-500">
              Measured on CPU without GPU acceleration
            </span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.07] text-xs font-medium text-zinc-500">
                  <th className="pb-3 pr-4">Mode</th>
                  <th className="pb-3 px-4">Recall@10</th>
                  <th className="pb-3 px-4">MRR@10</th>
                  <th className="pb-3 px-4">nDCG@10</th>
                  <th className="pb-3 px-4">p50 Latency</th>
                  <th className="pb-3 pl-4 text-right">p95 Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {STAGE_ORDER.map((modeKey) => {
                  const row = m[modeKey];
                  const highlight = modeKey === 'hybrid_rerank';
                  return (
                    <tr
                      key={modeKey}
                      className={highlight ? 'bg-white/[0.02]' : undefined}
                    >
                      <td className="py-3.5 pr-4 font-medium text-zinc-100">
                        {MODE_META[modeKey].short}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">
                        {row.recall_at_10.toFixed(4)}
                      </td>
                      <td
                        className={`py-3.5 px-4 font-mono text-xs ${
                          highlight ? 'font-semibold text-teal-300' : 'text-zinc-300'
                        }`}
                      >
                        {row.mrr_at_10.toFixed(4)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">
                        {row.ndcg_at_10.toFixed(4)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-400">
                        {row.latency_ms.p50.toFixed(1)} ms
                      </td>
                      <td className="py-3.5 pl-4 text-right font-mono text-xs text-zinc-400">
                        {row.latency_ms.p95.toFixed(1)} ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-zinc-500">
            Tradeoff note: Dense Vector edges out Hybrid + Rerank on nDCG@10 (0.5118 vs 0.4853)
            because long TREC patient narratives dilute keyword FTS recall before RRF fusion, while
            cross-encoder reranking achieves the strongest MRR@10 (0.8827) at 674 ms p95 CPU
            latency.
          </p>
        </div>
      </div>
    </div>
  );
}
