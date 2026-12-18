'use client';

import React from 'react';
import { CONSTRAINT_META, MODE_META } from '@/lib/presets';
import type { ConstraintMode, SearchMode, SearchTimingsMs } from '@/lib/types';

interface LatencyBarProps {
  resultCount: number;
  mode: SearchMode;
  constraintMode: ConstraintMode;
  timings: SearchTimingsMs;
}

export function LatencyBar({
  resultCount,
  mode,
  constraintMode,
  timings,
}: LatencyBarProps) {
  const total = Math.max(timings.totalMs, 1);
  const stages = [
    { label: 'Embed', ms: timings.embedMs, color: 'bg-sky-600' },
    { label: 'Lexical', ms: timings.lexicalMs, color: 'bg-amber-500' },
    { label: 'Vector', ms: timings.vectorMs, color: 'bg-blue-600' },
    { label: 'RRF', ms: timings.fusionMs, color: 'bg-slate-400' },
    { label: 'Rerank', ms: timings.rerankMs, color: 'bg-teal-600' },
    { label: 'Audit', ms: timings.auditMs, color: 'bg-emerald-600' },
  ].filter((s) => s.ms > 0.05);

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">
            {resultCount} {resultCount === 1 ? 'trial' : 'trials'}
          </span>
          <span className="text-slate-300">·</span>
          <span>{MODE_META[mode].label}</span>
          <span className="text-slate-300">·</span>
          <span>Constraint: {CONSTRAINT_META[constraintMode].label}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-900">
            total {timings.totalMs.toFixed(1)} ms
          </span>
          {timings.auditMs > 0 && (
            <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
              audit {timings.auditMs.toFixed(1)} ms
            </span>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        {stages.map((s) => (
          <div
            key={s.label}
            className={s.color}
            style={{ width: `${Math.max((s.ms / total) * 100, 2)}%` }}
            title={`${s.label}: ${s.ms.toFixed(1)} ms`}
          />
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-500 tabular-nums">
        {stages.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${s.color}`} />
            <span>{s.label}</span>
            <span className="text-slate-700">{s.ms.toFixed(1)}ms</span>
          </span>
        ))}
      </div>
    </div>
  );
}
