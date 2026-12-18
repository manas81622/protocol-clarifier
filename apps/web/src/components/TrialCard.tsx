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
      cls: 'border-[#15653B]/20 bg-[#EDF7F1] text-[#15653B]',
      dot: 'bg-[#15653B]',
    };
  }
  if (status === 'LIKELY_INELIGIBLE') {
    return {
      label: 'Likely ineligible',
      cls: 'border-[#A62626]/20 bg-[#FDF2F2] text-[#A62626]',
      dot: 'bg-[#A62626]',
    };
  }
  return {
    label: 'Needs review',
    cls: 'border-[#92570D]/20 bg-[#FEF8EC] text-[#92570D]',
    dot: 'bg-[#92570D]',
  };
}

function verdictStyle(verdict: AuditCriterionVerdict['verdict']) {
  if (verdict === 'PASS') {
    return { dot: 'bg-[#15653B]', label: 'Clears', text: 'text-[#15653B]', bg: 'bg-[#EDF7F1]' };
  }
  if (verdict === 'FAIL') {
    return { dot: 'bg-[#A62626]', label: 'Mismatch', text: 'text-[#A62626]', bg: 'bg-[#FDF2F2]' };
  }
  return { dot: 'bg-[#92570D]', label: 'Unverified', text: 'text-[#92570D]', bg: 'bg-[#FEF8EC]' };
}

function VerdictPill({ verdict }: { verdict: AuditCriterionVerdict['verdict'] }) {
  const vs = verdictStyle(verdict);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[5px] px-2 py-0.5 text-[11.5px] font-medium ${vs.bg} ${vs.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${vs.dot}`} />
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
    .slice(0, 4);

  const locStr = formatLocation(trial);
  const pill = audit ? statusPill(audit.summary.overallStatus) : null;

  return (
    <article className="rounded-xl border border-[#E6E3DC] bg-white p-6 shadow-paper transition-colors hover:border-[#D6D2C8] sm:p-7">
      {/* Manuscript metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#78716C]">
          <span className="font-mono text-[12px] font-medium tracking-tight text-[#0F4C5C]">
            {trial.nctId}
          </span>
          <span className="text-[#C9C4B9]">·</span>
          <span>{formatPhase(trial.phases)}</span>
          {locStr && (
            <>
              <span className="text-[#C9C4B9]">·</span>
              <span>{locStr}</span>
            </>
          )}
          <span className="text-[#C9C4B9]">·</span>
          <span className="font-mono tabular-nums">#{rank}</span>
        </div>

        {pill && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${pill.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
            {pill.label}
          </span>
        )}
      </div>

      <h3 className="mt-3 font-serif text-xl font-medium leading-snug tracking-[-0.005em] text-[#1A1917] sm:text-[1.35rem]">
        {trial.briefTitle}
      </h3>

      {trial.snippet && (
        <p className="mt-2 line-clamp-2 max-w-[68ch] text-[14px] leading-relaxed text-[#57534E]">
          {trial.snippet}
        </p>
      )}

      {/* Lab-report style audit table */}
      {previewVerdicts.length > 0 && audit && (
        <div className="mt-5 overflow-hidden rounded-lg border border-[#E6E3DC] bg-[#FAF9F6]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6E3DC] px-4 py-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
              Eligibility audit
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#78716C]">
              <span className="text-[#15653B]">{audit.summary.passCount} clears</span>
              {'  ·  '}
              <span className="text-[#A62626]">{audit.summary.failCount} mismatch</span>
              {'  ·  '}
              <span className="text-[#92570D]">{audit.summary.unknownCount} unverified</span>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E6E3DC] text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#78716C]">
                  <th scope="col" className="px-4 py-1.5 font-medium">Criterion</th>
                  <th scope="col" className="hidden px-4 py-1.5 font-medium sm:table-cell">Patient value</th>
                  <th scope="col" className="px-4 py-1.5 text-right font-medium">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE7E0]">
                {previewVerdicts.map((v, i) => (
                  <tr key={`${v.section}-${v.parsedRule}-${i}`} className="align-top">
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium text-[#1A1917]">{v.parsedRule}</span>
                        <span className="text-[11px] italic text-[#78716C]">
                          {v.section === 'exclusion' ? 'exclusion' : 'inclusion'}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11.5px] text-[#57534E] sm:hidden">
                        {v.patientValue ? v.patientValue : 'Lab not supplied'}
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-2.5 font-mono text-[12px] tabular-nums text-[#57534E] sm:table-cell">
                      {v.patientValue ? v.patientValue : <span className="italic text-[#A8A29E]">not supplied</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <VerdictPill verdict={v.verdict} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {allVerdicts.length > previewVerdicts.length && !expanded && (
            <div className="border-t border-[#E6E3DC] px-4 py-1.5 text-[11.5px] text-[#78716C]">
              Showing {previewVerdicts.length} of {allVerdicts.length} parsed criteria
            </div>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE5] pt-4">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#0F4C5C] underline-offset-4 transition-colors hover:text-[#0B3B48] hover:underline"
        >
          <span>
            {expanded
              ? 'Hide full protocol audit & retrieval breakdown'
              : 'View full protocol audit & retrieval breakdown'}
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
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#57534E] underline-offset-4 transition-colors hover:text-[#0F4C5C] hover:underline"
        >
          <span>ClinicalTrials.gov</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      {expanded && (
        <div className="mt-4 space-y-5 rounded-lg border border-[#E6E3DC] bg-[#FAF9F6] p-5 text-xs">
          {audit && allVerdicts.length > 0 && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-serif text-[15px] font-medium text-[#1A1917]">
                  Verbatim protocol lines
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#78716C]">
                  {allVerdicts.length} criteria parsed
                </span>
              </div>
              <ol className="mt-3 divide-y divide-[#E6E3DC] border-y border-[#E6E3DC]">
                {allVerdicts.map((v, i) => (
                  <li key={`full-${i}`} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto]">
                    <div>
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-[12.5px] font-semibold text-[#1A1917]">{v.parsedRule}</span>
                        <span className="text-[11px] italic text-[#78716C]">{v.section}</span>
                      </div>
                      <p className="mt-1 border-l-2 border-[#D6D2C8] pl-3 font-serif text-[13.5px] leading-relaxed text-[#44403C]">
                        {v.line}
                      </p>
                      <p className="mt-1 text-[11.5px] text-[#78716C]">{v.reason}</p>
                    </div>
                    <div className="sm:pt-0.5">
                      <VerdictPill verdict={v.verdict} />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div>
            <div className="font-serif text-[15px] font-medium text-[#1A1917]">Retrieval breakdown</div>
            <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-[11.5px] tabular-nums sm:grid-cols-3">
              <div className="flex justify-between gap-2 border-b border-[#EAE7E0] pb-1">
                <dt className="text-[#78716C]">Final rank</dt>
                <dd className="text-[#1A1917]">#{rank}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#EAE7E0] pb-1">
                <dt className="text-[#78716C]">Score</dt>
                <dd className="text-[#1A1917]">{trial.score.toFixed(4)}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#EAE7E0] pb-1">
                <dt className="text-[#78716C]">Lexical rank</dt>
                <dd className="text-[#1A1917]">{trial.lexicalRank != null ? `#${trial.lexicalRank}` : '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#EAE7E0] pb-1">
                <dt className="text-[#78716C]">Vector rank</dt>
                <dd className="text-[#1A1917]">{trial.vectorRank != null ? `#${trial.vectorRank}` : '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#EAE7E0] pb-1">
                <dt className="text-[#78716C]">RRF score</dt>
                <dd className="text-[#1A1917]">{trial.rrfScore != null ? trial.rrfScore.toFixed(4) : '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#EAE7E0] pb-1">
                <dt className="text-[#78716C]">Rerank score</dt>
                <dd className="text-[#1A1917]">{trial.rerankScore != null ? trial.rerankScore.toFixed(2) : '—'}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </article>
  );
}
