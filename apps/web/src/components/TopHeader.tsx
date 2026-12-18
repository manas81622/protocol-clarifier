'use client';

import React, { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export type ActiveView = 'search' | 'compare' | 'benchmarks';

interface TopHeaderProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'search', label: 'Trial Search' },
  { id: 'compare', label: 'Compare' },
  { id: 'benchmarks', label: 'Benchmarks' },
];

/** Rounded gradient badge with a white clinical pulse + crosshair mark. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <span
      className="brand-gradient inline-flex shrink-0 items-center justify-center rounded-xl shadow-glow ring-1 ring-white/40"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="white" strokeOpacity="0.45" strokeWidth="1.4" />
        <path
          d="M3.5 12.5H7L9 8L12 16.5L14.2 11.5L15.5 12.5H20.5"
          stroke="white"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M12 1.8V4.2M12 19.8V22.2" stroke="white" strokeOpacity="0.8" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/**
 * Live indexed-trial count from GET /stats (`trialCount`).
 * `null` while loading or if the API is unreachable, so the badge keeps a stable width
 * (no layout shift) and never shows a stale hardcoded number.
 */
function useLiveTrialCount(): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/stats`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { trialCount?: unknown } | null) => {
        if (data && typeof data.trialCount === 'number' && Number.isFinite(data.trialCount)) {
          setCount(data.trialCount);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return count;
}

export function TopHeader({ activeView, onChangeView }: TopHeaderProps) {
  const trialCount = useLiveTrialCount();
  const countLabel =
    trialCount === null ? 'Live trial index' : `${trialCount.toLocaleString('en-US')} live trials`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto] items-center gap-4 px-6 md:grid-cols-[1fr_auto_1fr]">
        <button
          type="button"
          onClick={() => onChangeView('search')}
          className="flex items-center gap-2.5 justify-self-start text-left"
        >
          <BrandMark size={34} />
          <span className="font-display text-[17px] font-bold tracking-[-0.025em] text-slate-900">
            Protocol Clarifier
          </span>
        </button>

        <nav
          className="hidden items-center gap-1 rounded-full bg-slate-100/90 p-1 ring-1 ring-slate-200/60 md:flex"
          aria-label="Primary"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-all ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-self-end gap-3">
          <nav className="flex items-center gap-1 md:hidden" aria-label="Primary mobile">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  activeView === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <span
            className="hidden min-w-[8.5rem] items-center justify-center gap-1.5 rounded-full border border-emerald-200/60 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-700 sm:inline-flex"
            title="Trials currently indexed in PostgreSQL (live from /stats)"
            aria-live="polite"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {countLabel}
          </span>
        </div>
      </div>
    </header>
  );
}
