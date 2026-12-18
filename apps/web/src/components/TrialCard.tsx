'use client';

import React, { useState } from 'react';
import type { AuditCriterionVerdict, SearchResultTrial } from '@/lib/types';

function formatAgeRange(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `Ages ${min}–${max}`;
  if (min !== null) return `Ages ${min}+`;
  if (max !== null) return `Up to ${max} yrs`;
  return 'All ages';
}

function overallStatusStyle(status: string): { label: string; classes: string } {
  if (status === 'ELIGIBLE_CANDIDATE') {
    return {
      label: 'ELIGIBLE CANDIDATE',
      classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    };
  }
  if (status === 'LIKELY_INELIGIBLE') {
    return {
      label: 'LIKELY INELIGIBLE',
      classes: 'border-rose-200 bg-rose-50 text-rose-800',
    };
  }
  return {
    label: 'NEEDS REVIEW',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
  };
}

function verdictPillClasses(verdict: AuditCriterionVerdict['verdict']): string {
  if (verdict === 'PASS') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }
  if (verdict === 'FAIL') {
    return 'border-rose-200 bg-rose-50 text-rose-800';
  }
  return 'border-amber-200 bg-amber-50 text-amber-800';
}

function sortVerdicts(verdicts: AuditCriterionVerdict[]): AuditCriterionVerdict[] {
  const rank = { FAIL: 0, PASS: 1, UNKNOWN: 2 } as const;
  return [...verdicts].sort((a, b) => rank[a.verdict] - rank[b.verdict]);
}

interface TrialCardProps {
  trial: SearchResultTrial;
  rank: number;
  compact?: boolean;
}

export function TrialCard({ trial, rank, compact = false }: TrialCardProps) {
  const [expanded, setExpanded] = useState(false);

  const audit = trial.eligibilityAudit;
  const allVerdicts = audit
    ? sortVerdicts([...audit.inclusionVerdicts, ...audit.exclusionVerdicts])
    : [];
  const previewCount = compact ? 2 : 4;
  const visibleVerdicts = expanded ? allVerdicts : allVerdicts.slice(0, previewCount);
  const hiddenCount = Math.max(0, allVerdicts.length - visibleVerdicts.length);

  const firstLoc = trial.locations?.[0];
  const locText = firstLoc
    ? [firstLoc.city, firstLoc.state || firstLoc.country].filter(Boolean).join(', ')
    : null;

  const overall = audit ? overallStatusStyle(audit.summary.overallStatus) : null;

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-colors hover:border-slate-300">
      {/* Top Row: NCT + Phase + Status | Verdict + Counts */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
            #{rank}
          </span>
          <a
            href={trial.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded border border-teal-200 bg-teal-50/80 px-2 py-0.5 font-mono text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
          >
            {trial.nctId}
          </a>
          {trial.phases.length > 0 && (
            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              {trial.phases.join(' / ')}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {trial.overallStatus}
          </span>
        </div>

        {audit && overall && (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-tight ${overall.classes}`}
            >
              {overall.label}
            </span>
            <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] tabular-nums">
              <span className="font-semibold text-emerald-700">
                {audit.summary.passCount}P
              </span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-rose-700">
                {audit.summary.failCount}F
              </span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-amber-700">
                {audit.summary.unknownCount}U
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Title */}
      <h3
        className={`mt-2.5 font-semibold leading-snug text-slate-900 ${
          compact ? 'text-[13px]' : 'text-[15px]'
        }`}
      >
        {trial.briefTitle}
      </h3>

      {/* Metadata strip */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
        <span>{formatAgeRange(trial.minAgeYears, trial.maxAgeYears)}</span>
        <span className="text-slate-300">·</span>
        <span>Sex: {trial.sex || 'ALL'}</span>
        {trial.conditions.length > 0 && (
          <>
            <span className="text-slate-300">·</span>
            <span className="truncate max-w-[380px] text-slate-600">
              {trial.conditions.slice(0, 3).join(', ')}
            </span>
          </>
        )}
        {locText && !compact && (
          <>
            <span className="text-slate-300">·</span>
            <span>{locText}</span>
          </>
        )}
      </div>

      {/* Retrieval diagnostics */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-500 tabular-nums">
        <span>
          score <strong className="font-semibold text-slate-800">{trial.score.toFixed(4)}</strong>
        </span>
        {trial.lexicalRank !== null && <span>lex #{trial.lexicalRank}</span>}
        {trial.vectorRank !== null && <span>vec #{trial.vectorRank}</span>}
        {trial.rrfScore !== null && <span>rrf {trial.rrfScore.toFixed(4)}</span>}
        {trial.rerankScore !== null && (
          <span>
            rerank <strong className="font-medium text-blue-700">{trial.rerankScore.toFixed(2)}</strong>
          </span>
        )}
      </div>

      {/* Audited Eligibility Criteria */}
      {!compact && allVerdicts.length > 0 && (
        <div className="mt-3.5 overflow-hidden rounded-lg border border-slate-200/90 bg-slate-50/60">
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-100/70 px-3 py-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Audited Eligibility Rules ({allVerdicts.length})
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Parsed Protocol Threshold vs. Patient Lab
            </span>
          </div>

          <div className="divide-y divide-slate-200/70">
            {visibleVerdicts.map((v, idx) => (
              <div
                key={`${trial.nctId}-${idx}`}
                className="flex items-start gap-2.5 px-3 py-2 text-xs"
              >
                <span
                  className={`mt-0.5 inline-flex w-[62px] shrink-0 justify-center rounded border py-0.5 font-mono text-[10px] font-semibold ${verdictPillClasses(
                    v.verdict,
                  )}`}
                >
                  {v.verdict}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-600">
                      {v.section === 'inclusion' ? 'INCL' : 'EXCL'}
                    </span>
                    <span className="font-mono text-[12px] font-medium text-slate-900">
                      {v.parsedRule}
                    </span>
                    <span className="text-slate-300">→</span>
                    {v.patientValue ? (
                      <span
                        className={`font-mono text-[11px] font-medium ${
                          v.verdict === 'FAIL'
                            ? 'text-rose-700'
                            : v.verdict === 'PASS'
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                        }`}
                      >
                        Patient: {v.patientValue}
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-amber-700">
                        Patient lab not provided
                      </span>
                    )}
                  </div>
                  <p
                    className="mt-0.5 truncate text-[11px] text-slate-500"
                    title={v.line}
                  >
                    {v.line}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {(hiddenCount > 0 || expanded) && allVerdicts.length > previewCount && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="w-full border-t border-slate-200/80 bg-white px-3 py-1.5 text-center text-[11px] font-medium text-teal-700 transition-colors hover:bg-slate-50"
            >
              {expanded
                ? 'Collapse criteria'
                : `Show all ${allVerdicts.length} audited criteria (+${hiddenCount} more)`}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
