'use client';

import React from 'react';
import { ALL_MODES, CONSTRAINT_META, EMPTY_PROFILE, MODE_META, PRESET_VIGNETTES } from '@/lib/presets';
import type {
  ConstraintMode,
  PatientProfileForm,
  PresetVignette,
  SearchMode,
} from '@/lib/types';

interface PatientProfileDrawerProps {
  profile: PatientProfileForm;
  activePresetId: string | null;
  mode: SearchMode;
  constraintMode: ConstraintMode;
  phase: string;
  status: string;
  location: string;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectPreset: (preset: PresetVignette) => void;
  onUpdateField: (key: keyof PatientProfileForm, value: string) => void;
  onClearProfile: () => void;
  onChangeMode: (m: SearchMode) => void;
  onChangeConstraintMode: (cm: ConstraintMode) => void;
  onChangePhase: (v: string) => void;
  onChangeStatus: (v: string) => void;
  onChangeLocation: (v: string) => void;
  onApply: () => void;
}

function countFilledLabs(p: PatientProfileForm): number {
  return Object.values(p).filter((v) => v.trim().length > 0).length;
}

export function PatientProfileDrawer({
  profile,
  activePresetId,
  mode,
  constraintMode,
  phase,
  status,
  location,
  isOpen,
  onToggleOpen,
  onSelectPreset,
  onUpdateField,
  onClearProfile,
  onChangeMode,
  onChangeConstraintMode,
  onChangePhase,
  onChangeStatus,
  onChangeLocation,
  onApply,
}: PatientProfileDrawerProps) {
  const filledCount = countFilledLabs(profile);

  const inputClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[13px] tabular-nums text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/10';
  const selectClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 shadow-sm transition-colors focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/10';
  const labelClass =
    'mb-1.5 block text-[11px] font-semibold text-slate-500';

  return (
    <div className="mt-3.5">
      {/* Compact tactile profile pill row */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
            Patient
          </span>
          {PRESET_VIGNETTES.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-all ${
                  active
                    ? 'border-teal-500/70 bg-gradient-to-r from-teal-50 to-sky-50 text-teal-800 shadow-[0_0_0_3px_rgba(13,148,136,0.10)]'
                    : 'border-slate-200 bg-white text-slate-600 shadow-sm hover:-translate-y-px hover:border-teal-300 hover:text-slate-900'
                }`}
              >
                {active && <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />}
                <span>{preset.shortTitle}</span>
                <span className={`hidden font-mono text-[10.5px] font-normal tabular-nums 2xl:inline ${active ? 'text-teal-600/80' : 'text-slate-400'}`}>
                  {preset.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold shadow-sm transition-all ${
            isOpen
              ? 'border-sky-300 bg-sky-50 text-sky-800'
              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:text-slate-900'
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2.5 4.5H13.5M4.5 8H11.5M6.5 11.5H9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span>Edit labs &amp; filters</span>
          {filledCount > 0 && (
            <span className="rounded-full bg-teal-600 px-1.5 py-px font-mono text-[10.5px] font-bold tabular-nums text-white">
              {filledCount}
            </span>
          )}
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true">
            <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card-hover">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 pb-4">
            <div>
              <h3 className="font-display text-[17px] font-bold tracking-[-0.02em] text-slate-900">
                Patient labs &amp; retrieval controls
              </h3>
              <p className="mt-0.5 text-[12.5px] text-slate-500">
                Audited deterministically against protocol inclusion and exclusion thresholds.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearProfile}
              className="text-[12.5px] font-medium text-slate-500 underline-offset-4 hover:text-rose-600 hover:underline"
            >
              Reset labs
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            <div>
              <label className={labelClass}>Age (yrs)</label>
              <input
                type="number"
                value={profile.age}
                onChange={(e) => onUpdateField('age', e.target.value)}
                placeholder="58"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Sex</label>
              <select
                value={profile.sex}
                onChange={(e) => onUpdateField('sex', e.target.value)}
                className={selectClass}
              >
                <option value="">Any</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>ECOG (0–4)</label>
              <input
                type="number"
                value={profile.ecog}
                onChange={(e) => onUpdateField('ecog', e.target.value)}
                placeholder="1"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>eGFR (mL/min)</label>
              <input
                type="number"
                value={profile.egfr}
                onChange={(e) => onUpdateField('egfr', e.target.value)}
                placeholder="60"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>HbA1c (%)</label>
              <input
                type="number"
                step="0.1"
                value={profile.hba1c}
                onChange={(e) => onUpdateField('hba1c', e.target.value)}
                placeholder="7.2"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>ANC (/µL)</label>
              <input
                type="number"
                value={profile.anc}
                onChange={(e) => onUpdateField('anc', e.target.value)}
                placeholder="1800"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Platelets (/µL)</label>
              <input
                type="number"
                value={profile.platelets}
                onChange={(e) => onUpdateField('platelets', e.target.value)}
                placeholder="150000"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Hemoglobin (g/dL)</label>
              <input
                type="number"
                step="0.1"
                value={profile.hemoglobin}
                onChange={(e) => onUpdateField('hemoglobin', e.target.value)}
                placeholder="11.5"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>LVEF (%)</label>
              <input
                type="number"
                value={profile.lvef}
                onChange={(e) => onUpdateField('lvef', e.target.value)}
                placeholder="55"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>City / State</label>
              <input
                type="text"
                value={location}
                onChange={(e) => onChangeLocation(e.target.value)}
                placeholder="Boston, MA"
                className={inputClass.replace('font-mono ', '')}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Biomarkers (comma-separated)</label>
              <input
                type="text"
                value={profile.biomarkers}
                onChange={(e) => onUpdateField('biomarkers', e.target.value)}
                placeholder="EGFR, HER2, PD-L1"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Prior therapies (comma-separated)</label>
              <input
                type="text"
                value={profile.priorTherapies}
                onChange={(e) => onUpdateField('priorTherapies', e.target.value)}
                placeholder="platinum chemotherapy, EGFR-TKI"
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200/70 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass}>Retrieval stage</label>
              <select
                value={mode}
                onChange={(e) => onChangeMode(e.target.value as SearchMode)}
                className={selectClass}
              >
                {ALL_MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_META[m].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Constraint policy</label>
              <select
                value={constraintMode}
                onChange={(e) => onChangeConstraintMode(e.target.value as ConstraintMode)}
                className={selectClass}
              >
                {(['boost', 'filter', 'audit_only'] as ConstraintMode[]).map((cm) => (
                  <option key={cm} value={cm}>
                    {CONSTRAINT_META[cm].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Trial phase</label>
              <select
                value={phase}
                onChange={(e) => onChangePhase(e.target.value)}
                className={selectClass}
              >
                <option value="">All phases</option>
                <option value="PHASE1">Phase 1</option>
                <option value="PHASE2">Phase 2</option>
                <option value="PHASE3">Phase 3</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Recruitment</label>
              <select
                value={status}
                onChange={(e) => onChangeStatus(e.target.value)}
                className={selectClass}
              >
                <option value="RECRUITING">Recruiting</option>
                <option value="">Any status</option>
              </select>
            </div>
          </div>

          <p className="mt-3 text-[12px] text-slate-500">{CONSTRAINT_META[constraintMode].hint}</p>

          <div className="mt-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onToggleOpen}
              className="rounded-md px-3 py-2 text-[12.5px] font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onApply();
                onToggleOpen();
              }}
              className="brand-gradient rounded-lg px-4 py-2 text-[12.5px] font-semibold text-white shadow-glow transition-opacity hover:opacity-95"
            >
              Apply &amp; re-rank
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export { EMPTY_PROFILE };
