import React, { useRef, useState } from 'react';
import { Database, Download, ExternalLink, FlaskConical, Home, RotateCcw, Save, Settings, Upload } from 'lucide-react';
import { DATA_SOURCES_REGISTRY } from '../../data/dataSources';
import { SIM_ENGINE_VERSION } from '../../engine/simulation/simConfig';
import { exportCareerJson } from '../../services/saves/saveManager';
import { CareerState, GameSettings } from '../../types/basketball';

interface SettingsAndDataPageProps {
  state: CareerState | null;
  settings: GameSettings;
  defaultTab?: 'settings' | 'saves' | 'datasources';
  onUpdateSettings: (next: GameSettings) => void;
  onManualSave?: () => void;
  onRestoreBackup?: () => Promise<boolean>;
  onImportSave?: (jsonText: string) => string | null;
  onOpenSimLab?: () => void;
  onReturnToMenu: () => void;
}

const CATEGORIES = [
  'Verified Real-World Data',
  'Estimated Simulation Attributes',
  'Generated Fictional Players',
  'Simulated Game Statistics',
  'Historical Data',
] as const;

export const SettingsAndDataPage: React.FC<SettingsAndDataPageProps> = ({
  state,
  settings,
  defaultTab = 'datasources',
  onUpdateSettings,
  onManualSave,
  onRestoreBackup,
  onImportSave,
  onOpenSimLab,
  onReturnToMenu,
}) => {
  const [subTab, setSubTab] = useState<'settings' | 'saves' | 'datasources'>(defaultTab);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    if (!state) return;
    const blob = new Blob([exportCareerJson(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `court-legacy-slot-${state.slotId}-${state.seasonYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSaveToast('Exported career save JSON file.');
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleManualSaveClick = () => {
    onManualSave?.();
    setSaveToast('Career saved to local IndexedDB storage.');
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportSave) return;
    const reader = new FileReader();
    reader.onload = () => {
      const err = onImportSave(String(reader.result ?? ''));
      setImportError(err);
      if (!err) {
        setSaveToast('Imported career save successfully.');
        setTimeout(() => setSaveToast(null), 3000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Configuration, Saves &amp; Transparency · Sim Engine v{state?.simEngineVersion ?? SIM_ENGINE_VERSION}
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
            Data Sources, Settings &amp; Save Management
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('datasources')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold ${
              subTab === 'datasources'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0D1017] border border-white/10 text-slate-300'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            Data Sources & Provenance
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold ${
              subTab === 'settings'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0D1017] border border-white/10 text-slate-300'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Game Settings
          </button>
          {state && (
            <button
              type="button"
              onClick={() => setSubTab('saves')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold ${
                subTab === 'saves'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] border border-white/10 text-slate-300'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              Save Slots & JSON
            </button>
          )}
          {onOpenSimLab && (
            <button
              type="button"
              onClick={onOpenSimLab}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0D1017] border border-amber-500/40 hover:border-amber-400 text-xs font-semibold text-amber-300"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Simulation Lab
            </button>
          )}
          <button
            type="button"
            onClick={onReturnToMenu}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-xs font-semibold text-slate-300"
          >
            <Home className="w-3.5 h-3.5" />
            Main Menu
          </button>
        </div>
      </div>

      {/* TAB 1: DATA SOURCES & PROVENANCE */}
      {subTab === 'datasources' && (
        <div className="space-y-5">
          {CATEGORIES.map((category) => {
            const entries = DATA_SOURCES_REGISTRY.filter((e) => e.category === category);
            if (entries.length === 0) return null;
            return (
              <div key={category} className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-amber-400">{category}</h2>
                <div className="space-y-3">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 rounded-md bg-[#0D1017] border border-white/10 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{entry.datasetName}</div>
                        <span className="text-[11px] font-mono text-slate-400">
                          {entry.season} · Retrieved {entry.retrievalDate}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{entry.coverageNotes}</p>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2 pt-1">
                        <span>Source: {entry.sourceName}</span>
                        {entry.sourceUrl.startsWith('http') && (
                          <a
                            href={entry.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                          >
                            {entry.sourceUrl}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: SETTINGS */}
      {subTab === 'settings' && (() => {
        const isStandardLocked = Boolean(
          state && (state.careerMode ?? state.myPlayer.careerMode ?? 'STANDARD') !== 'CHEAT_SANDBOX',
        );
        return (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-5 max-w-3xl">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Simulation & Sandbox Settings</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a quick career difficulty preset or customize individual simulation rules. Standard Mode careers earn progression organically; Cheat / Sandbox careers unlock unrestricted editors.
            </p>
          </div>

          {isStandardLocked && (
            <div
              data-testid="settings-standard-lock-banner"
              className="p-3.5 rounded-md bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 leading-relaxed"
            >
              <span className="font-semibold text-emerald-300">Standard Mode Locked:</span> This save was created in Standard Mode. Cheat / Sandbox presets, Overdrive (&gt;99), manual role overrides, and direct school overrides are permanently locked for this career. Create a new save in Cheat / Sandbox Mode to use sandbox toggles.
            </div>
          )}

          {/* Career Difficulty Presets */}
          <div className="grid sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'Sandbox' as const,
                  desc: 'Full freedom: direct 365-school picker, manual roles, relaxed coach & low fatigue.',
                  patch: {
                    careerPreset: 'Sandbox' as const,
                    sandboxDirectSchoolPick: true,
                    sandboxManualRole: true,
                    fatigueImpact: 'Low' as const,
                    coachStrictness: 'Relaxed' as const,
                    injuryFrequency: 'Low' as const,
                  },
                },
                {
                  id: 'Balanced Career' as const,
                  desc: 'Default realistic progression with balanced fatigue, coach trust & trade pace.',
                  patch: {
                    careerPreset: 'Balanced Career' as const,
                    sandboxDirectSchoolPick: !isStandardLocked,
                    sandboxManualRole: false,
                    fatigueImpact: 'Normal' as const,
                    coachStrictness: 'Balanced' as const,
                    injuryFrequency: 'Normal' as const,
                  },
                },
                {
                  id: 'Authentic Simulation' as const,
                  desc: 'Strict earned roles, demanding coaching staff, full fatigue & realistic injuries.',
                  patch: {
                    careerPreset: 'Authentic Simulation' as const,
                    sandboxDirectSchoolPick: false,
                    sandboxManualRole: false,
                    fatigueImpact: 'High' as const,
                    coachStrictness: 'Demanding' as const,
                    injuryFrequency: 'Normal' as const,
                    injuriesEnabled: true,
                  },
                },
              ] as const
            ).map((preset) => {
              const presetDisabled = isStandardLocked && preset.id === 'Sandbox';
              return (
              <button
                key={preset.id}
                type="button"
                disabled={presetDisabled}
                onClick={() => {
                  if (presetDisabled) return;
                  onUpdateSettings({ ...settings, ...preset.patch });
                }}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  presetDisabled
                    ? 'bg-[#0D1017]/60 border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                    : settings.careerPreset === preset.id
                    ? 'bg-amber-500/15 border-amber-500 text-white'
                    : 'bg-[#0D1017] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  {preset.id} {presetDisabled ? '(Locked)' : ''}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">{preset.desc}</p>
              </button>
              );
            })}
          </div>

          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10 cursor-pointer">
              <div>
                <div className="font-semibold text-white">Enable Injuries</div>
                <div className="text-xs text-slate-400">Durability-weighted injuries during simulated games.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.injuriesEnabled}
                onChange={(e) => onUpdateSettings({ ...settings, injuriesEnabled: e.target.checked })}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <div className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10">
              <div>
                <div className="font-semibold text-white">Injury Frequency</div>
                <div className="text-xs text-slate-400">Adjusts per-game injury probability when injuries are on.</div>
              </div>
              <select
                value={settings.injuryFrequency}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    injuryFrequency: e.target.value as GameSettings['injuryFrequency'],
                  })
                }
                className="px-3 py-1.5 rounded bg-[#11151E] border border-white/15 text-xs text-white"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
              </select>
            </div>

            <label
              className={`flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10 ${
                isStandardLocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <div>
                <div className="font-semibold text-white">Sandbox: Direct 365-School College Picker</div>
                <div className="text-xs text-slate-400">Allow committing directly to any Division I school regardless of offers.</div>
              </div>
              <input
                type="checkbox"
                data-testid="setting-sandbox-school-pick"
                disabled={isStandardLocked}
                checked={!isStandardLocked && settings.sandboxDirectSchoolPick}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sandboxDirectSchoolPick: e.target.checked })
                }
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <label
              className={`flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10 ${
                isStandardLocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <div>
                <div className="font-semibold text-white">Sandbox: Manual Rotation Role Override</div>
                <div className="text-xs text-slate-400">Allow forcing Starter / Star / Sixth Man / Bench role in MyPlayer Hub.</div>
              </div>
              <input
                type="checkbox"
                data-testid="setting-sandbox-manual-role"
                disabled={isStandardLocked}
                checked={!isStandardLocked && settings.sandboxManualRole}
                onChange={(e) => onUpdateSettings({ ...settings, sandboxManualRole: e.target.checked })}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <label
              className={`flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10 ${
                isStandardLocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <div>
                <div className="font-semibold text-white">Overdrive Attribute Cap (&gt;99 up to 120)</div>
                <div className="text-xs text-slate-400">Unlock attribute sliders past 99 up to 120 in Infinite Upgrades.</div>
              </div>
              <input
                type="checkbox"
                data-testid="setting-overdrive-attributes"
                disabled={isStandardLocked}
                checked={!isStandardLocked && settings.overdriveAttributes}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, overdriveAttributes: e.target.checked })
                }
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10">
                <div>
                  <div className="font-semibold text-white text-xs">Fatigue Impact</div>
                  <div className="text-[11px] text-slate-400">Wear & tear from minutes & drills.</div>
                </div>
                <select
                  value={settings.fatigueImpact ?? 'Normal'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      fatigueImpact: e.target.value as GameSettings['fatigueImpact'],
                    })
                  }
                  className="px-2.5 py-1.5 rounded bg-[#11151E] border border-white/15 text-xs text-white"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10">
                <div>
                  <div className="font-semibold text-white text-xs">Coach Strictness</div>
                  <div className="text-[11px] text-slate-400">Trust threshold for starting looks.</div>
                </div>
                <select
                  value={settings.coachStrictness ?? 'Balanced'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      coachStrictness: e.target.value as GameSettings['coachStrictness'],
                    })
                  }
                  className="px-2.5 py-1.5 rounded bg-[#11151E] border border-white/15 text-xs text-white"
                >
                  <option value="Relaxed">Relaxed</option>
                  <option value="Balanced">Balanced</option>
                  <option value="Demanding">Demanding</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10">
                <div>
                  <div className="font-semibold text-white text-xs">NBA Trade Frequency</div>
                  <div className="text-[11px] text-slate-400">AI deadline deal activity volume.</div>
                </div>
                <select
                  value={settings.tradeFrequency ?? 'Normal'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      tradeFrequency: e.target.value as GameSettings['tradeFrequency'],
                    })
                  }
                  className="px-2.5 py-1.5 rounded bg-[#11151E] border border-white/15 text-xs text-white"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10">
                <div>
                  <div className="font-semibold text-white text-xs">Storyline Frequency</div>
                  <div className="text-[11px] text-slate-400">Career & locker-room event pacing.</div>
                </div>
                <select
                  value={settings.storylineFrequency ?? 'Normal'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      storylineFrequency: e.target.value as GameSettings['storylineFrequency'],
                    })
                  }
                  className="px-2.5 py-1.5 rounded bg-[#11151E] border border-white/15 text-xs text-white"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-md bg-[#0D1017] border border-white/10 cursor-pointer">
              <div>
                <div className="font-semibold text-white">Auto-Save to IndexedDB</div>
                <div className="text-xs text-slate-400">Automatically persist career progress & recovery backups after every action.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSave}
                onChange={(e) => onUpdateSettings({ ...settings, autoSave: e.target.checked })}
                className="accent-amber-500 w-4 h-4"
              />
            </label>
          </div>
        </div>
        );
      })()}

      {/* TAB 3: SAVES & JSON */}
      {subTab === 'saves' && state && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4 max-w-3xl">
          <h2 className="font-display text-2xl font-bold text-white">
            Active Save Slot #{state.slotId} — {state.saveName}
          </h2>
          <p className="text-xs text-slate-400">
            Last saved: {new Date(state.lastSavedAt).toLocaleString()} · Season {state.seasonLabel} · Stage {state.stage}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleManualSaveClick}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              <Save className="w-4 h-4" />
              Save Now
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-white font-semibold text-xs"
            >
              <Download className="w-4 h-4" />
              Export Save (.json)
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-white font-semibold text-xs"
            >
              <Upload className="w-4 h-4" />
              Import Save (.json)
            </button>
            {onRestoreBackup && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await onRestoreBackup();
                  setSaveToast(
                    ok
                      ? 'Restored previous automatic checkpoint backup!'
                      : 'No prior checkpoint backup available for this slot yet.',
                  );
                  setTimeout(() => setSaveToast(null), 3500);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0D1017] border border-amber-500/40 hover:border-amber-400 text-amber-300 font-semibold text-xs"
              >
                <RotateCcw className="w-4 h-4" />
                Restore Checkpoint Backup
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>

          {saveToast && <div className="text-xs text-emerald-400 font-medium">{saveToast}</div>}
          {importError && <div className="text-xs text-rose-400 font-medium">{importError}</div>}
        </div>
      )}
    </div>
  );
};
