'use client';

import React, { useState } from 'react';
import type { AuditCriterionVerdict, SearchResultTrial } from '@/lib/types';

interface TrialCardProps {
  trial: SearchResultTrial;
  rank: number;
}

function formatPhase(phases: string[]): string {
  if (!phases || phases.length === 0) return 'Observational / N/A';
  return phases
    .map((p) =>
      p
        .replace('EARLY_PHASE1', 'Early Phase 1')
        .replace('PHASE', 'Phase ')
        .replace('NA', 'N/A'),
    )
    .join(' / ');
}

function formatLocation(trial: SearchResultTrial): string | null {
  const loc = trial.locations?.[0];
  if (!loc) return null;
  const parts = [loc.city, loc.state || loc.country].filter(Boolean);
  if (parts.length === 0) return null;
  const extra = trial.locations.length > 1 ? ` +${trial.locations.length - 1}` : '';
  return `${parts.join(', ')}${extra}`;
}

function statusPill(status: 'ELIGIBLE_CANDIDATE' | 'LIKELY_INELIGIBLE' | 'NEEDS_REVIEW') {
  if (status === 'ELIGIBLE_CANDIDATE') {
    return {
      label: 'Eligible candidate',
      cls: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
      dot: 'bg-emerald-400',
    };
  }
  if (status === 'LIKELY_INELIGIBLE') {
    return {
      label: 'Likely ineligible',
      cls: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
      dot: 'bg-rose-400',
    };
  }
  return {
    label: 'Needs review',
    cls: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
  };
}

function verdictStyle(verdict: AuditCriterionVerdict['verdict']) {
  if (verdict === 'PASS') {
    return { dot: 'bg-emerald-400', label: 'Clears', text: 'text-emerald-300/90' };
  }
  if (verdict === 'FAIL') {
    return { dot: 'bg-rose-400', label: 'Conflict', text: 'text-rose-300/90' };
  }
  return { dot: 'bg-amber-400/80', label: 'Verify', text: 'text-zinc-400' };
}

export function TrialCard({ trial, rank }: TrialCardProps) {
  const [expanded, setExpanded] = useState(false);

  const audit = trial.eligibilityAudit;
  const allVerdicts: AuditCriterionVerdict[] = audit
    ? [...audit.inclusionVerdicts, ...audit.exclusionVerdicts]
    : [];

  // Prioritize FAIL first, then PASS, then UNKNOWN for scannable preview
  const priorityOrder = { FAIL: 0, PASS: 1, UNKNOWN: 2 };
  const previewVerdicts = [...allVerdicts]
    .sort((a, b) => priorityOrder[a.verdict] - priorityOrder[b.verdict])
    .slice(0, 4);

  const locStr = formatLocation(trial);
  const pill = audit ? statusPill(audit.summary.overallStatus) : null;

  return (
    <article className="rounded-2xl border border-white/[0.07] bg-[#0B0F15] p-6 transition-colors hover:border-white/[0.13] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span className="font-mono text-zinc-400">{trial.nctId}</span>
          <span className="opacity-40">·</span>
          <span>{formatPhase(trial.phases)}</span>
          {locStr && (
            <>
              <span className="opacity-40">·</span>
              <span>{locStr}</span>
            </>
          )}
        </div>

        {pill && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${pill.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
            {pill.label}
          </span>
        )}
      </div>

      <h3 className="mt-3 text-[18px] font-semibold leading-snug tracking-[-0.015em] text-zinc-50 sm:text-[19px]">
        {trial.briefTitle}
      </h3>

      {trial.snippet && (
        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-zinc-400">
          {trial.snippet}
        </p>
      )}

      {previewVerdicts.length > 0 && (
        <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.05] bg-[#070A0F]">
          <div className="divide-y divide-white/[0.04]">
            {previewVerdicts.map((v, i) => {
              const vs = verdictStyle(v.verdict);
              return (
                <div
                  key={`${v.section}-${v.parsedRule}-${i}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[13px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${vs.dot}`} />
                    <span className="truncate font-medium text-zinc-200">
                      {v.parsedRule}
                    </span>
                    <span className="hidden text-xs text-zinc-600 sm:inline">
                      {v.section === 'exclusion' ? 'Exclusion' : 'Inclusion'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-zinc-500">
                      {v.patientValue ? `Patient: ${v.patientValue}` : 'Lab not supplied'}
                    </span>
                    <span className={`font-medium ${vs.text}`}>{vs.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200"
        >
          <span>
            {expanded
              ? 'Hide protocol audit & retrieval details'
              : 'View full protocol audit & retrieval details'}
          </span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            <path
              d="M3 4.5L6 7.5L9 4.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <a
          href={trial.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 transition-colors hover:text-teal-300"
        >
          <span>ClinicalTrials.gov</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 rounded-xl border border-white/[0.06] bg-[#070A0F] p-5 text-xs">
          {audit && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-400">
                <span className="font-medium text-zinc-200">Verbatim protocol audit</span>
                <span>
                  {audit.summary.passCount} cleared · {audit.summary.failCount} conflict ·{' '}
                  {audit.summary.unknownCount} to verify
                </span>
              </div>
              <div className="space-y-2">
                {allVerdicts.map((v, i) => {
                  const vs = verdictStyle(v.verdict);
                  return (
                    <div
                      key={`full-${i}`}
                      className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-zinc-200">{v.parsedRule}</span>
                        <span className={`font-medium ${vs.text}`}>{v.verdict}</span>
                      </div>
                      <p className="mt-1 text-zinc-400">{v.line}</p>
                      <p className="mt-1 text-[11px] text-zinc-500">{v.reason}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="border-t border-white/[0.06] pt-3">
            <div className="font-medium text-zinc-300">Retrieval telemetry</div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[11px] text-zinc-500">
              <span>Rank #{rank}</span>
              <span>Score {trial.score.toFixed(4)}</span>
              {trial.lexicalRank != null && <span>Lexical #{trial.lexicalRank}</span>}
              {trial.vectorRank != null && <span>Vector #{trial.vectorRank}</span>}
              {trial.rrfScore != null && <span>RRF {trial.rrfScore.toFixed(4)}</span>}
              {trial.rerankScore != null && <span>Rerank {trial.rerankScore.toFixed(2)}</span>}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
