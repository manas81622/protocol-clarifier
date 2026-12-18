'use client';

import React from 'react';
import { CONSTRAINT_META, EMPTY_PROFILE, PRESET_VIGNETTES } from '@/lib/presets';
import type { ConstraintMode, PatientProfileForm, PresetVignette } from '@/lib/types';

interface PatientProfileSidebarProps {
  profile: PatientProfileForm;
  activePresetId: string | null;
  constraintMode: ConstraintMode;
  onChangeProfile: (patch: Partial<PatientProfileForm>) => void;
  onApplyPreset: (preset: PresetVignette) => void;
  onClearProfile: () => void;
  onConstraintModeChange: (mode: ConstraintMode) => void;
  onApplyAndSearch: () => void;
  loading: boolean;
}

function LabInput({
  label,
  unit,
  value,
  placeholder,
  onChange,
  type = 'number',
  step,
}: {
  label: string;
  unit?: string;
  value: string;
  placeholder: string;
  onChange: (val: string) => void;
  type?: 'number' | 'text';
  step?: string;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-600">{label}</span>
        {unit && <span className="font-mono text-[10px] text-slate-400">{unit}</span>}
      </div>
      <input
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
      />
    </label>
  );
}

export function PatientProfileSidebar({
  profile,
  activePresetId,
  constraintMode,
  onChangeProfile,
  onApplyPreset,
  onClearProfile,
  onConstraintModeChange,
  onApplyAndSearch,
  loading,
}: PatientProfileSidebarProps) {
  const filledCount = Object.values(profile).filter((v) => v.trim().length > 0).length;

  return (
    <aside className="w-full lg:sticky lg:top-[72px] lg:w-[336px] lg:shrink-0 lg:self-start">
      <div className="rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
              Patient Profile &amp; Labs
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Missing labs stay UNKNOWN
            </p>
          </div>
          {filledCount > 0 && (
            <button
              type="button"
              onClick={onClearProfile}
              className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-500 hover:text-slate-800"
            >
              Clear ({filledCount})
            </button>
          )}
        </div>

        <div className="space-y-4 p-4">
          {/* Vignettes */}
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-500">
              Clinical vignettes
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_VIGNETTES.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/70 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[11px] font-semibold leading-tight">
                      {preset.shortTitle}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                      {preset.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Constraint Mode */}
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-500">
              Eligibility constraint mode
            </div>
            <div className="grid grid-cols-3 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
              {(['boost', 'filter', 'audit_only'] as ConstraintMode[]).map((cm) => {
                const active = constraintMode === cm;
                return (
                  <button
                    key={cm}
                    type="button"
                    onClick={() => onConstraintModeChange(cm)}
                    className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {CONSTRAINT_META[cm].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              {CONSTRAINT_META[constraintMode].hint}
            </p>
          </div>

          {/* Demographics & Core Labs */}
          <div className="border-t border-slate-100 pt-3.5">
            <div className="mb-2 text-[11px] font-medium text-slate-500">
              Demographics &amp; organ function
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <LabInput
                label="Age"
                unit="yrs"
                value={profile.age}
                placeholder="58"
                onChange={(age) => onChangeProfile({ age })}
              />
              <label className="block">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-600">Sex</span>
                </div>
                <select
                  value={profile.sex}
                  onChange={(e) => onChangeProfile({ sex: e.target.value })}
                  className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                >
                  <option value="">Any</option>
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                </select>
              </label>

              <LabInput
                label="ECOG PS"
                unit="0-4"
                value={profile.ecog}
                placeholder="1"
                onChange={(ecog) => onChangeProfile({ ecog })}
              />
              <LabInput
                label="eGFR / CrCl"
                unit="mL/min"
                value={profile.egfr}
                placeholder="42"
                onChange={(egfr) => onChangeProfile({ egfr })}
              />
              <LabInput
                label="HbA1c"
                unit="%"
                step="0.1"
                value={profile.hba1c}
                placeholder="8.2"
                onChange={(hba1c) => onChangeProfile({ hba1c })}
              />
              <LabInput
                label="LVEF"
                unit="%"
                value={profile.lvef}
                placeholder="55"
                onChange={(lvef) => onChangeProfile({ lvef })}
              />
            </div>
          </div>

          {/* Hematology */}
          <div className="border-t border-slate-100 pt-3.5">
            <div className="mb-2 text-[11px] font-medium text-slate-500">Hematology</div>
            <div className="grid grid-cols-3 gap-2">
              <LabInput
                label="ANC"
                unit="/µL"
                value={profile.anc}
                placeholder="1800"
                onChange={(anc) => onChangeProfile({ anc })}
              />
              <LabInput
                label="Platelets"
                unit="/µL"
                value={profile.platelets}
                placeholder="145000"
                onChange={(platelets) => onChangeProfile({ platelets })}
              />
              <LabInput
                label="Hgb"
                unit="g/dL"
                step="0.1"
                value={profile.hemoglobin}
                placeholder="11.2"
                onChange={(hemoglobin) => onChangeProfile({ hemoglobin })}
              />
            </div>
          </div>

          {/* Biomarkers & Prior Therapies */}
          <div className="space-y-2.5 border-t border-slate-100 pt-3.5">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-600">
                Biomarkers (comma-separated)
              </span>
              <input
                type="text"
                value={profile.biomarkers}
                onChange={(e) => onChangeProfile({ biomarkers: e.target.value })}
                placeholder="EGFR, HER2, PD-L1"
                className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-600">
                Prior therapies
              </span>
              <input
                type="text"
                value={profile.priorTherapies}
                onChange={(e) => onChangeProfile({ priorTherapies: e.target.value })}
                placeholder="platinum chemotherapy, EGFR-TKI"
                className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onApplyAndSearch}
            className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Auditing trials...' : 'Run Audit with Profile'}
          </button>
        </div>
      </div>
    </aside>
  );
}

export { EMPTY_PROFILE };
