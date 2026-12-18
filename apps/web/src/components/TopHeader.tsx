'use client';

import React from 'react';

export type ActiveView = 'search' | 'compare' | 'benchmark';

interface TopHeaderProps {
  activeTab: ActiveView;
  onTabChange: (tab: ActiveView) => void;
}

const TABS: Array<{ id: ActiveView; label: string }> = [
  { id: 'search', label: 'Trial Search & Eligibility Auditor' },
  { id: 'compare', label: '4-Mode Retrieval Comparator' },
  { id: 'benchmark', label: 'TREC CT 2021 Benchmark' },
];

export function TopHeader({ activeTab, onTabChange }: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-teal-700/20 bg-teal-700 text-white">
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M8 2.5V13.5M2.5 8H13.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <rect
                x="4.5"
                y="4.5"
                width="7"
                height="7"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.25"
                opacity="0.7"
              />
            </svg>
          </div>
          <div className="flex items-baseline gap-2.5 truncate">
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">
              Protocol Clarifier
            </span>
            <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden items-center gap-1.5 font-mono text-[11px] text-slate-500 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              1,300 Recruiting Trials · ClinicalTrials.gov v2
            </span>
          </div>
        </div>

        <nav
          aria-label="Workspace views"
          className="flex items-center rounded-lg border border-slate-200/80 bg-slate-100/90 p-0.5"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
