'use client';

import React from 'react';

export type ActiveView = 'search' | 'compare' | 'benchmarks';

interface TopHeaderProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'search', label: 'Trial Search' },
  { id: 'compare', label: 'Compare' },
  { id: 'benchmarks', label: 'TREC Evaluation' },
];

/**
 * Clinical-document + botanical-cross emblem.
 * A protocol page with a folded corner, ruled text lines, and a small
 * apothecary cross with two leaf strokes at its base.
 */
export function BrandMark({ size = 30 }: { size?: number }) {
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
      <path
        d="M7 3.5H19.5L25 9V28.5H7V3.5Z"
        stroke="#0F4C5C"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M19.5 3.5V9H25" stroke="#0F4C5C" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10.5 13H21.5" stroke="#0F4C5C" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
      <path
        d="M14.25 16.25V22.75M11 19.5H17.5"
        stroke="#0F4C5C"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Botanical sprig rising from the lower-right of the page */}
      <path d="M21.5 26.5C21.3 23.6 20.6 21.6 19.6 19.9" stroke="#0F4C5C" strokeWidth="1.1" strokeLinecap="round" />
      <path
        d="M21.1 23.9C19.3 23.9 18.1 22.9 17.8 21.2C19.6 21.1 20.8 22.1 21.1 23.9Z"
        fill="#0F4C5C"
      />
      <path
        d="M21.35 25.4C22.9 25.1 23.9 24 24.1 22.4C22.5 22.6 21.5 23.7 21.35 25.4Z"
        fill="#0F4C5C"
        opacity="0.7"
      />
    </svg>
  );
}

export function TopHeader({ activeView, onChangeView }: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E3DC] bg-[#FAF9F6]/90 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1180px] items-stretch justify-between px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onChangeView('search')}
          className="flex items-center gap-3 text-left"
        >
          <BrandMark size={30} />
          <span className="flex flex-col leading-none">
            <span className="font-serif text-[21px] font-semibold tracking-[-0.01em] text-[#1A1917]">
              Protocol Clarifier
            </span>
            <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.16em] text-[#78716C] sm:block">
              Trial eligibility workstation
            </span>
          </span>
        </button>

        <nav className="flex items-stretch gap-7" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex items-center text-[13.5px] transition-colors ${
                  active
                    ? 'font-semibold text-[#0F4C5C]'
                    : 'font-medium text-[#57534E] hover:text-[#1A1917]'
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 bottom-[-1px] h-[2px] transition-colors ${
                    active ? 'bg-[#0F4C5C]' : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
