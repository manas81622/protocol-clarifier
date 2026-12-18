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
    'w-full rounded-md border border-[#DCD8CF] bg-white px-3 py-2 font-mono text-[13px] tabular-nums text-[#1A1917] placeholder:text-[#A8A29E] shadow-paper transition-colors focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15';
  const selectClass =
    'w-full rounded-md border border-[#DCD8CF] bg-white px-3 py-2 text-[13px] text-[#1A1917] shadow-paper transition-colors focus:border-[#0F4C5C] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/15';
  const labelClass =
    'mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#78716C]';

  return (
    <div className="mt-5">
      {/* Inline patient-profile selector row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E6E3DC] py-3">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#78716C]">
            Patient profile
          </span>
          {PRESET_VIGNETTES.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                aria-pressed={active}
                className={`group inline-flex items-baseline gap-1.5 border-b pb-0.5 text-[13.5px] transition-colors ${
                  active
                    ? 'border-[#0F4C5C] font-semibold text-[#0F4C5C]'
                    : 'border-transparent font-medium text-[#57534E] hover:border-[#C9C4B9] hover:text-[#1A1917]'
                }`}
              >
                <span>{preset.shortTitle}</span>
                <span
                  className={`hidden font-mono text-[11px] font-normal tabular-nums md:inline ${
                    active ? 'text-[#0F4C5C]/75' : 'text-[#78716C]'
                  }`}
                >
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
          className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-[12.5px] font-medium shadow-paper transition-colors ${
            isOpen
              ? 'border-[#0F4C5C] bg-[#EFF6F5] text-[#0F4C5C]'
              : 'border-[#DCD8CF] bg-white text-[#1A1917] hover:border-[#0F4C5C]/50'
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M2.5 4.5H13.5M4.5 8H11.5M6.5 11.5H9.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span>Edit labs &amp; filters</span>
          {filledCount > 0 && (
            <span className="rounded-[4px] bg-[#EFF6F5] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-[#0F4C5C]">
              {filledCount}
            </span>
          )}
          <svg
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="none"
            className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div className="mt-4 rounded-xl border border-[#E6E3DC] bg-white p-6 shadow-paper-md">
          <div className="flex items-start justify-between gap-4 border-b border-[#E6E3DC] pb-4">
            <div>
              <h3 className="font-serif text-[19px] font-medium text-[#1A1917]">
                Patient labs &amp; retrieval controls
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#57534E]">
                Audited deterministically against protocol inclusion and exclusion thresholds.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearProfile}
              className="text-[12.5px] font-medium text-[#57534E] underline-offset-4 hover:text-[#A62626] hover:underline"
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

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E6E3DC] pt-5 sm:grid-cols-2 lg:grid-cols-4">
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

          <p className="mt-3 text-[12px] italic text-[#78716C]">{CONSTRAINT_META[constraintMode].hint}</p>

          <div className="mt-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onToggleOpen}
              className="rounded-md px-3 py-2 text-[12.5px] font-medium text-[#57534E] transition-colors hover:text-[#1A1917]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onApply();
                onToggleOpen();
              }}
              className="rounded-md bg-[#0F4C5C] px-4 py-2 text-[12.5px] font-semibold text-white shadow-paper transition-colors hover:bg-[#0B3B48]"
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
