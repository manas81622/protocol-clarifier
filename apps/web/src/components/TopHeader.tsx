'use client';

import React from 'react';

export type ActiveView = 'search' | 'compare' | 'benchmarks';

interface TopHeaderProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'search', label: 'Search' },
  { id: 'compare', label: 'Compare' },
  { id: 'benchmarks', label: 'Benchmarks' },
];

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill="#0B111A"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1.25"
      />
      <path
        d="M9 12.5V10.5C9 9.67 9.67 9 10.5 9H12.5M19.5 9H21.5C22.33 9 23 9.67 23 10.5V12.5M23 19.5V21.5C23 22.33 22.33 23 21.5 23H19.5M12.5 23H10.5C9.67 23 9 22.33 9 21.5V19.5"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M16 11.5V20.5M11.5 16H20.5"
        stroke="#2DD4BF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TopHeader({ activeView, onChangeView }: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05070A]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <button
          type="button"
          onClick={() => onChangeView('search')}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <BrandMark size={28} />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-white">
            Protocol Clarifier
          </span>
        </button>

        <nav className="flex items-center gap-8" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-teal-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 text-xs text-zinc-500 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-400/90" />
          <span>ClinicalTrials.gov v2</span>
        </div>
      </div>
    </header>
  );
}
