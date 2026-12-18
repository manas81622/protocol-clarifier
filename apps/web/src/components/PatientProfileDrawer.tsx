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
    'w-full rounded-xl border border-white/[0.08] bg-[#06090E] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400/50 focus:outline-none transition-colors';
  const labelClass = 'block text-xs font-medium text-zinc-400 mb-1.5';

  return (
    <div className="mx-auto mt-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-0.5 text-xs text-zinc-500">Profile:</span>
          {PRESET_VIGNETTES.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'border border-teal-400/40 bg-teal-400/12 text-teal-200'
                    : 'border border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:border-white/[0.14] hover:text-zinc-200'
                }`}
              >
                {preset.shortTitle}
                
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
            isOpen
              ? 'border-white/20 bg-white/[0.08] text-white'
              : 'border-white/[0.08] bg-white/[0.02] text-zinc-300 hover:border-white/[0.16] hover:text-white'
          }`}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            className="opacity-80"
            aria-hidden="true"
          >
            <path
              d="M2.5 4.5H13.5M4.5 8H11.5M6.5 11.5H9.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span>Edit labs &amp; filters</span>
          {filledCount > 0 && (
            <span className="rounded-full bg-teal-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
              {filledCount}
            </span>
          )}
        </button>
      </div>

      {isOpen && (
        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#0B0F15] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Patient Labs &amp; Retrieval Controls
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500">
                Audited deterministically against protocol inclusion and exclusion thresholds.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearProfile}
              className="text-xs text-zinc-400 transition-colors hover:text-zinc-200"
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
                className={inputClass}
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
                className={inputClass}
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

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-4">
            <div>
              <label className={labelClass}>Retrieval stage</label>
              <select
                value={mode}
                onChange={(e) => onChangeMode(e.target.value as SearchMode)}
                className={inputClass}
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
                className={inputClass}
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
                className={inputClass}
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
                className={inputClass}
              >
                <option value="RECRUITING">Recruiting</option>
                <option value="">Any status</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onToggleOpen}
              className="rounded-full px-4 py-2 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onApply();
                onToggleOpen();
              }}
              className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#05070A] transition-opacity hover:opacity-90"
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
