import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { InstalledContentPack, ModConflictItem } from '../../types/universe';
import {
  createSampleContentPack,
  detectModConflicts,
  exportContentPackJson,
  validateContentPackJson,
} from '../../engine/mods/modManagerEngine';

interface ModManagerPageProps {
  mods: InstalledContentPack[];
  onUpdateMods: (next: InstalledContentPack[]) => void;
}

export const ModManagerPage: React.FC<ModManagerPageProps> = ({ mods, onUpdateMods }) => {
  const [rawJson, setRawJson] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [resolutionOverrides, setResolutionOverrides] = useState<
    Record<string, ModConflictItem['resolution']>
  >({});

  const conflicts = useMemo(
    () => detectModConflicts(mods, resolutionOverrides),
    [mods, resolutionOverrides],
  );

  const handleInstallJson = (jsonInput: string) => {
    const res = validateContentPackJson(jsonInput);
    if (!res.valid || !res.installedPack) {
      setStatusMsg({ kind: 'err', text: `Rejected unsafe/invalid pack: ${res.errors.join(' ')}` });
      return;
    }
    const filtered = mods.filter(
      (m) => m.pack.manifest.packId !== res.installedPack!.pack.manifest.packId,
    );
    onUpdateMods([res.installedPack, ...filtered]);
    setRawJson('');
    setStatusMsg({
      kind: 'ok',
      text: `Installed "${res.installedPack.pack.manifest.name}" v${res.installedPack.pack.manifest.version} safely (${res.installedPack.checksum}).`,
    });
  };

  const handleInstallSample = (variant: 'EXPANSION' | 'BALANCE') => {
    const sample = createSampleContentPack(variant);
    handleInstallJson(exportContentPackJson(sample));
  };

  const handleToggleMod = (packId: string) => {
    onUpdateMods(
      mods.map((m) => (m.pack.manifest.packId === packId ? { ...m, enabled: !m.enabled } : m)),
    );
  };

  const handlePriorityChange = (packId: string, priority: number) => {
    onUpdateMods(
      mods.map((m) =>
        m.pack.manifest.packId === packId
          ? { ...m, pack: { ...m.pack, manifest: { ...m.pack.manifest, priority } } }
          : m,
      ),
    );
  };

  const handleDeleteMod = (packId: string) => {
    onUpdateMods(mods.filter((m) => m.pack.manifest.packId !== packId));
    setStatusMsg({
      kind: 'ok',
      text: 'Content pack uninstalled cleanly. Base game data remains completely intact.',
    });
  };

  const handleExportPack = (item: InstalledContentPack) => {
    const json = exportContentPackJson(item.pack);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.pack.manifest.packId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            Safe Content Pack &amp; Mod Manager
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Browser-Native JSON Content Packs · Strict Schema &amp; Script Rejection · Non-Destructive Enable/Disable · Priority Conflict Resolver
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => handleInstallSample('EXPANSION')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Install Expansion Pack Sample
          </button>
          <button
            onClick={() => handleInstallSample('BALANCE')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-sky-400" />
            Install Ratings Override Sample
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-center gap-2.5 ${
            statusMsg.kind === 'ok'
              ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-300'
              : 'bg-rose-950/30 border-rose-700/50 text-rose-300'
          }`}
        >
          {statusMsg.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Installed Packs */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-400" />
                Installed Content Packs ({mods.length})
              </h2>
              <span className="text-xs text-slate-400">Base Game Data Protected</span>
            </div>
            {mods.length === 0 ? (
              <div className="p-6 text-xs text-slate-400 space-y-2">
                <p>No content packs installed yet.</p>
                <p>
                  Install one of the verified sample packs above or import a JSON Content Pack on the right to test non-destructive overlays, conflict detection, and export/re-import roundtrips.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {mods.map((item) => {
                  const m = item.pack.manifest;
                  return (
                    <div key={m.packId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-100">{m.name}</span>
                          <span className="text-xs font-mono text-slate-500">v{m.version}</span>
                          <span className={`text-xs font-semibold ${item.enabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {item.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">{m.description}</div>
                        <div className="text-[11px] text-slate-500">
                          Author: {m.author} · {m.categories.join(', ')} · {item.validationNotes.join(' ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="text-[11px] text-slate-400 flex items-center gap-1">
                          Priority
                          <input
                            type="number"
                            value={m.priority}
                            onChange={(e) => handlePriorityChange(m.packId, Number(e.target.value) || 0)}
                            className="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono tabular-nums"
                          />
                        </label>
                        <button
                          onClick={() => handleToggleMod(m.packId)}
                          className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                            item.enabled
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          {item.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          onClick={() => handleExportPack(item)}
                          title="Export Pack JSON"
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMod(m.packId)}
                          title="Uninstall Pack"
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Conflict Detector */}
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Conflict Detection &amp; Resolution ({conflicts.length} Active Conflicts)
            </h2>
            {conflicts.length === 0 ? (
              <p className="text-xs text-slate-400">
                Zero conflicts detected among enabled content packs. If two packs override the same player or team ID, you can choose priority resolution here.
              </p>
            ) : (
              <div className="space-y-2">
                {conflicts.map((c) => {
                  const key = `${c.targetType}:${c.targetId}`;
                  return (
                    <div
                      key={key}
                      className="p-3 rounded bg-slate-950/60 border border-amber-500/40 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-amber-300">
                          {c.targetType} Conflict: {c.targetId}
                        </div>
                        <div className="text-slate-400">
                          Packs: {c.packIds.join(' vs ')} · Winning: {c.winningPackId}
                        </div>
                      </div>
                      <select
                        value={c.resolution}
                        onChange={(e) =>
                          setResolutionOverrides((prev) => ({
                            ...prev,
                            [key]: e.target.value as ModConflictItem['resolution'],
                          }))
                        }
                        className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                      >
                        <option value="HIGHER_PRIORITY">Higher Priority Wins</option>
                        <option value="KEEP_BASE">Keep Base Game Data</option>
                        <option value="MERGE_FIELDS">Merge Non-Conflicting</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Safe JSON Importer */}
        <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Upload className="w-4 h-4 text-sky-400" />
            Import &amp; Validate Content Pack JSON
          </h2>
          <p className="text-xs text-slate-400">
            All imported packs undergo strict JSON parsing, 2 MB size cap checks, manifest validation, text sanitization, and explicit rejection of executable script/prototype fields.
          </p>
          <textarea
            rows={12}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder='Paste Content Pack JSON here (e.g. {"manifest": {"packId": "...", "name": "...", "version": "1.0.0", "supportedGameVersion": "5.0", "categories": ["ROSTER_PACK"], "priority": 25}, ...})'
            className="w-full p-3 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-xs font-mono"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleInstallJson(rawJson)}
              className="flex-1 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              Validate &amp; Install Pack
            </button>
            <button
              onClick={() =>
                setRawJson(
                  JSON.stringify(
                    {
                      manifest: {
                        packId: 'bad_script_test',
                        name: 'Malicious Script Test',
                        version: '1.0',
                        supportedGameVersion: '5.0',
                        categories: ['ROSTER_PACK'],
                      },
                      script: 'alert(1)',
                    },
                    null,
                    2,
                  ),
                )
              }
              className="px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs cursor-pointer"
            >
              Load Unsafe Test
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
