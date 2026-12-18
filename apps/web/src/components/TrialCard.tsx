'use client';

import React, { useState } from 'react';
import type { AuditCriterionVerdict, SearchResultTrial } from '@/lib/types';

interface TrialCardProps {
  trial: SearchResultTrial;
  rank: number;
}

const CTGOV_STUDY_PREFIX = 'https://clinicaltrials.gov/';

/** Only link to canonical ClinicalTrials.gov HTTPS URLs; otherwise build one from the NCT ID. */
function safeSourceUrl(sourceUrl: string | undefined, nctId: string): string {
  if (typeof sourceUrl === 'string' && sourceUrl.startsWith(CTGOV_STUDY_PREFIX)) {
    return sourceUrl;
  }
  return `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`;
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
      cls: 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 shadow-[0_0_0_3px_rgba(16,185,129,0.08)]',
      icon: 'check' as const,
    };
  }
  if (status === 'LIKELY_INELIGIBLE') {
    return {
      label: 'Likely ineligible',
      cls: 'border-rose-200 bg-gradient-to-r from-rose-50 to-orange-50 text-rose-700 shadow-[0_0_0_3px_rgba(244,63,94,0.07)]',
      icon: 'x' as const,
    };
  }
  return {
    label: 'Needs review',
    cls: 'border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 text-amber-700 shadow-[0_0_0_3px_rgba(245,158,11,0.08)]',
    icon: 'question' as const,
  };
}

function verdictStyle(verdict: AuditCriterionVerdict['verdict']) {
  if (verdict === 'PASS') {
    return {
      label: 'Clears',
      icon: 'check' as const,
      badge: 'bg-emerald-500 text-white shadow-[0_2px_6px_-1px_rgba(16,185,129,0.5)]',
      pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
    };
  }
  if (verdict === 'FAIL') {
    return {
      label: 'Mismatch',
      icon: 'x' as const,
      badge: 'bg-rose-500 text-white shadow-[0_2px_6px_-1px_rgba(244,63,94,0.5)]',
      pill: 'bg-rose-50 text-rose-700 ring-rose-200/80',
    };
  }
  return {
    label: 'Unverified',
    icon: 'question' as const,
    badge: 'bg-amber-400 text-white shadow-[0_2px_6px_-1px_rgba(245,158,11,0.5)]',
    pill: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  };
}

function Glyph({ kind, size = 12 }: { kind: 'check' | 'x' | 'question'; size?: number }) {
  if (kind === 'check') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2.5 6.3L4.8 8.6L9.5 3.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'x') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M3.2 3.2L8.8 8.8M8.8 3.2L3.2 8.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M4.3 4.4C4.4 3.5 5.1 3 6 3C7 3 7.7 3.6 7.7 4.5C7.7 5.7 6 5.8 6 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="6" cy="9" r="0.8" fill="currentColor" />
    </svg>
  );
}

function VerdictPill({ verdict }: { verdict: AuditCriterionVerdict['verdict'] }) {
  const vs = verdictStyle(verdict);
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${vs.pill}`}>
      {vs.label}
    </span>
  );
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
    .slice(0, 6);

  const locStr = formatLocation(trial);
  const pill = audit ? statusPill(audit.summary.overallStatus) : null;

  return (
    <article className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover sm:p-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 font-display text-[11px] font-bold text-slate-600">
            {rank}
          </span>
          <span className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-[12px] font-semibold tracking-tight text-teal-700 ring-1 ring-inset ring-teal-200/70">
            {trial.nctId}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
            {formatPhase(trial.phases)}
          </span>
          {locStr && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 14.5S13 10.4 13 6.5a5 5 0 1 0-10 0c0 3.9 5 8 5 8Z" stroke="currentColor" strokeWidth="1.4" />
                <circle cx="8" cy="6.5" r="1.8" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              {locStr}
            </span>
          )}
        </div>

        {pill && audit && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden font-mono text-[11px] tabular-nums text-slate-500 sm:inline">
              <span className="font-semibold text-emerald-600">{audit.summary.passCount} clears</span>
              <span className="mx-1 text-slate-300">·</span>
              <span className={audit.summary.failCount ? 'font-semibold text-rose-600' : ''}>
                {audit.summary.failCount} mismatch
              </span>
              {audit.summary.unknownCount > 0 && (
                <>
                  <span className="mx-1 text-slate-300">·</span>
                  <span className="font-semibold text-amber-600">{audit.summary.unknownCount} unverified</span>
                </>
              )}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${pill.cls}`}>
              <Glyph kind={pill.icon} size={11} />
              {pill.label}
            </span>
          </div>
        )}
      </div>

      <h3 className="mt-3 font-display text-[18px] font-bold leading-snug tracking-[-0.02em] text-slate-900 sm:text-[19px]">
        {trial.briefTitle}
      </h3>

      {trial.snippet && (
        <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-slate-600">
          {trial.snippet}
        </p>
      )}

      {/* Eligibility audit grid */}
      {previewVerdicts.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200/60 bg-slate-50/80 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className="text-teal-600" aria-hidden="true">
                <path d="M8 1.8L13.5 4V7.6C13.5 10.8 11.2 13.3 8 14.2C4.8 13.3 2.5 10.8 2.5 7.6V4L8 1.8Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M5.8 8L7.3 9.5L10.3 6.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Eligibility audit
            </span>
            {allVerdicts.length > previewVerdicts.length && (
              <span className="text-[11px] text-slate-400">
                {previewVerdicts.length} of {allVerdicts.length} criteria
              </span>
            )}
          </div>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {previewVerdicts.map((v, i) => {
              const vs = verdictStyle(v.verdict);
              return (
                <li
                  key={`${v.section}-${v.parsedRule}-${i}`}
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200/70 bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${vs.badge}`}>
                    <Glyph kind={vs.icon} size={11} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-slate-800">{v.parsedRule}</span>
                      <span className={`shrink-0 rounded px-1 text-[10px] font-semibold uppercase tracking-wide ${
                        v.section === 'exclusion' ? 'bg-violet-50 text-violet-600' : 'bg-sky-50 text-sky-600'
                      }`}>
                        {v.section === 'exclusion' ? 'Excl' : 'Incl'}
                      </span>
                    </div>
                    <div className="truncate font-mono text-[11px] tabular-nums text-slate-500">
                      {v.patientValue ? `Patient: ${v.patientValue}` : 'Patient: not supplied'}
                    </div>
                  </div>
                  <VerdictPill verdict={v.verdict} />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-50"
        >
          <span>
            {expanded
              ? 'Hide full protocol audit & retrieval details'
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
            <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <a
          href={safeSourceUrl(trial.sourceUrl, trial.nctId)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition-colors hover:text-sky-700"
        >
          <span>ClinicalTrials.gov</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      {expanded && (
        <div className="mt-3 space-y-4 rounded-xl border border-slate-200/70 bg-gradient-to-b from-slate-50 to-white p-4 text-xs">
          {audit && allVerdicts.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-[13px] font-bold text-slate-800">Verbatim protocol lines</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">{allVerdicts.length} criteria parsed</span>
              </div>
              <ul className="mt-2.5 space-y-2">
                {allVerdicts.map((v, i) => {
                  const vs = verdictStyle(v.verdict);
                  return (
                    <li key={`full-${i}`} className="rounded-lg border border-slate-200/70 bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-semibold text-slate-800">
                          <span className={`flex h-4.5 w-4.5 h-[18px] w-[18px] items-center justify-center rounded-full ${vs.badge}`}>
                            <Glyph kind={vs.icon} size={10} />
                          </span>
                          {v.parsedRule}
                          <span className="text-[10px] font-semibold uppercase text-slate-400">{v.section}</span>
                        </span>
                        <VerdictPill verdict={v.verdict} />
                      </div>
                      <p className="mt-1.5 border-l-2 border-teal-200 pl-2.5 leading-relaxed text-slate-600">{v.line}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{v.reason}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="border-t border-slate-200/70 pt-3">
            <div className="font-display text-[13px] font-bold text-slate-800">Retrieval details</div>
            <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] tabular-nums">
              {[
                ['Rank', `#${rank}`],
                ['Score', trial.score.toFixed(4)],
                ['Lexical', trial.lexicalRank != null ? `#${trial.lexicalRank}` : '—'],
                ['Vector', trial.vectorRank != null ? `#${trial.vectorRank}` : '—'],
                ['RRF', trial.rrfScore != null ? trial.rrfScore.toFixed(4) : '—'],
                ['Rerank', trial.rerankScore != null ? trial.rerankScore.toFixed(2) : '—'],
              ].map(([k, val]) => (
                <span key={k} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1">
                  <span className="text-slate-400">{k}</span>
                  <span className="font-semibold text-slate-700">{val}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
