import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FlaskConical,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';
import { CourtLegacyWorldState } from '../../types/world';
import { WorldKernel } from '../../engine/world/worldKernel';

interface WorldIntegrityStudioPageProps {
  world: CourtLegacyWorldState;
  onUpdateWorld: (next: CourtLegacyWorldState) => void;
  onForkBranch: (branchName: string, description: string) => void;
  onSwitchBranch: (branchId: string) => void;
  onOpenSimLab: () => void;
  onReturnToMenu: () => void;
}

type StudioTab = 'integrity' | 'branches' | 'matrix' | 'persistence';

export const WorldIntegrityStudioPage: React.FC<WorldIntegrityStudioPageProps> = ({
  world,
  onUpdateWorld,
  onForkBranch,
  onSwitchBranch,
  onOpenSimLab,
  onReturnToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('integrity');
  const [forkName, setForkName] = useState('');
  const [forkDesc, setForkDesc] = useState('Alternate what-if timeline branch');
  const [repairMessage, setRepairMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const report = useMemo(() => WorldKernel.validateIntegrity(world), [world]);
  const matrix = useMemo(() => WorldKernel.getIntegrationMatrix(world), [world]);
  const searchResults = useMemo(
    () => (searchQuery.trim() ? WorldKernel.search(world, searchQuery, 18) : []),
    [world, searchQuery],
  );
  const inspectedPlayer = useMemo(
    () => (selectedEntityId ? WorldKernel.queryPlayer(world, selectedEntityId) : null),
    [world, selectedEntityId],
  );

  const handleRunRepair = () => {
    const cloned = structuredClone(world);
    const res = WorldKernel.runSafeRepair(cloned);
    onUpdateWorld(cloned);
    setRepairMessage(res.repairedItems.join(' · '));
  };

  const handleAdvanceDays = (days: number) => {
    const cloned = structuredClone(world);
    const res = WorldKernel.advanceDays(cloned, days);
    onUpdateWorld(cloned);
    setRepairMessage(
      `Advanced global calendar ${res.daysAdvanced} day(s) to ${res.finalDate} (${res.totalGamesSimulated} games simulated, ${res.totalInjuriesCleared} injuries cleared).`,
    );
  };

  const handleExportWorld = () => {
    const json = WorldKernel.exportWorldJson(world);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `court-legacy-world-${world.metadata.universeId}-${world.activeBranchId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportWorld = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = WorldKernel.parseImportedWorldJson(String(reader.result ?? ''));
      if (parsed.error || !parsed.world) {
        setImportStatus(`Import failed: ${parsed.error ?? 'Unknown error'}`);
      } else {
        onUpdateWorld(parsed.world);
        setImportStatus(
          `Imported "${parsed.world.metadata.name}" (${Object.keys(parsed.world.entities).length} canonical entities).`,
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const branchesList = Object.values(world.branches);

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="text-xs font-medium text-amber-400">
              Court Legacy World Kernel · Schema v{world.schemaVersion} · Sim {world.metadata.simEngineVersion}
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white mt-1">
              World Integrity &amp; Synchronization Studio
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Active Universe: {world.metadata.name} · Branch: {world.activeBranchId} · World Date:{' '}
              <span className="font-mono tabular-nums text-slate-200">{world.worldClock.currentDate}</span> · Snapshot:{' '}
              <span className="font-mono text-slate-300">{world.metadata.pinnedSnapshot.snapshotId}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSimLab}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#11151E] hover:bg-white/10 border border-white/15 text-xs font-medium text-amber-300 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Calibration Lab
            </button>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#11151E] hover:bg-white/10 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Main Menu
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              label: 'Integrity Status',
              value:
                report.overallStatus === 'HEALTHY'
                  ? 'Healthy'
                  : report.overallStatus === 'WARNINGS'
                  ? 'Warnings'
                  : 'Issues Found',
              accent:
                report.overallStatus === 'HEALTHY'
                  ? 'text-emerald-400'
                  : report.overallStatus === 'WARNINGS'
                  ? 'text-amber-400'
                  : 'text-rose-400',
            },
            { label: 'Canonical Players', value: String(report.summaryCounts.canonicalPlayers), accent: 'text-white' },
            { label: 'Canonical Teams', value: String(report.summaryCounts.canonicalTeams), accent: 'text-white' },
            {
              label: 'Affiliations',
              value: `${report.summaryCounts.activeAffiliations} / ${report.summaryCounts.historicalAffiliations}`,
              accent: 'text-sky-400',
            },
            { label: 'World Events', value: String(report.summaryCounts.worldEvents), accent: 'text-amber-400' },
            { label: 'Transactions', value: String(report.summaryCounts.transactions), accent: 'text-emerald-400' },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#11151E] border border-white/10 rounded-md p-3.5">
              <div className="text-[11px] text-slate-400">{stat.label}</div>
              <div className={`font-mono tabular-nums text-lg font-bold mt-1 ${stat.accent}`}>{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Segmented Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#11151E] border border-white/10 rounded p-1">
            {[
              { id: 'integrity' as const, label: 'Integrity Checks & Repair', icon: ShieldCheck },
              { id: 'branches' as const, label: `Branches (${branchesList.length})`, icon: GitBranch },
              { id: 'matrix' as const, label: 'Cross-Mode Matrix & Search', icon: Layers },
              { id: 'persistence' as const, label: 'Export / Import & Migrations', icon: Download },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`integrity-tab-${t.id}`}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="studio-advance-7d-btn"
              onClick={() => handleAdvanceDays(7)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#11151E] hover:bg-white/10 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-amber-400" />
              Advance 7 World Days
            </button>
            <button
              type="button"
              data-testid="studio-safe-repair-btn"
              onClick={handleRunRepair}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              Run Safe Index Repair
            </button>
          </div>
        </div>

        {repairMessage && (
          <div
            data-testid="studio-feedback-banner"
            className="bg-[#11151E] border border-emerald-500/40 rounded-md px-4 py-3 text-xs text-emerald-300 flex items-center justify-between gap-3"
          >
            <span>{repairMessage}</span>
            <button
              type="button"
              onClick={() => setRepairMessage(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: INTEGRITY CHECKS */}
        {activeTab === 'integrity' && (
          <div className="bg-[#11151E] border border-white/10 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                5-Domain World Consistency Audit ({report.passedChecks}/{report.totalChecks} Passed)
              </h2>
              <span className="font-mono tabular-nums text-xs text-slate-400">
                Active Injuries: {report.summaryCounts.activeInjuries} · Calendar Events:{' '}
                {report.summaryCounts.calendarEvents} · Games: {report.summaryCounts.simulatedGames}
              </span>
            </div>
            <div className="divide-y divide-white/10">
              {report.checks.map((chk) => (
                <div key={chk.checkId} className="px-5 py-3.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      {chk.status === 'PASS' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : chk.status === 'WARNING' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span className="text-sm font-medium text-white">{chk.label}</span>
                      <span className="text-xs text-slate-500">· {chk.category}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                      <span
                        className={
                          chk.status === 'PASS'
                            ? 'text-emerald-400 font-semibold'
                            : chk.status === 'WARNING'
                            ? 'text-amber-400 font-semibold'
                            : 'text-rose-400 font-semibold'
                        }
                      >
                        {chk.status} ({chk.count})
                      </span>
                    </div>
                  </div>
                  {chk.details.length > 0 && (
                    <ul className="pl-7 text-xs text-slate-400 space-y-1">
                      {chk.details.map((d, idx) => (
                        <li key={idx}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: BRANCHES & SNAPSHOT ISOLATION */}
        {activeTab === 'branches' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-md p-5 space-y-3">
              <h2 className="text-sm font-bold text-white">Timeline Branches</h2>
              <p className="text-xs text-slate-400">
                Every forked branch keeps isolated rosters, draft outcomes, brand overrides, and calendar progression.
                Source snapshots remain immutable.
              </p>
              <div className="divide-y divide-white/10 pt-2">
                {branchesList.map((b) => {
                  const isActive = b.branchId === world.activeBranchId;
                  return (
                    <div key={b.branchId} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {b.name}{' '}
                          {isActive && <span className="text-xs text-emerald-400 font-medium">· Active</span>}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          ID: <span className="font-mono">{b.branchId}</span> · Fork Date:{' '}
                          <span className="font-mono tabular-nums">{b.forkDate}</span> · Parent:{' '}
                          {b.parentBranchId ?? 'Root'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{b.description}</div>
                      </div>
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSwitchBranch(b.branchId)}
                          className="px-3 py-1.5 rounded bg-[#090B10] border border-white/15 text-xs text-slate-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                        >
                          Switch Branch
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#11151E] border border-white/10 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">Fork Isolated Timeline Branch</h2>
              <label className="block space-y-1">
                <span className="text-xs text-slate-400">New Branch Name</span>
                <input
                  type="text"
                  data-testid="fork-branch-name-input"
                  placeholder="e.g. 2026 Draft What-If"
                  value={forkName}
                  onChange={(e) => setForkName(e.target.value)}
                  className="w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-400">Scenario Description</span>
                <input
                  type="text"
                  value={forkDesc}
                  onChange={(e) => setForkDesc(e.target.value)}
                  className="w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                />
              </label>
              <button
                type="button"
                data-testid="fork-branch-submit-btn"
                onClick={() => {
                  const name = forkName.trim() || `What-If Branch ${branchesList.length + 1}`;
                  onForkBranch(name, forkDesc);
                  setForkName('');
                  setRepairMessage(`Forked isolated branch "${name}" from ${world.worldClock.currentDate}.`);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                Fork Branch from {world.worldClock.currentDate}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: CROSS-MODE MATRIX & CANONICAL SEARCH */}
        {activeTab === 'matrix' && (
          <div className="space-y-5">
            <div className="bg-[#11151E] border border-white/10 rounded-md overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400 bg-[#0D1017]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Mode Pair</th>
                    <th className="py-3 px-3 font-semibold">Player ID</th>
                    <th className="py-3 px-3 font-semibold">Team ID</th>
                    <th className="py-3 px-3 font-semibold">Rosters</th>
                    <th className="py-3 px-3 font-semibold">Calendar</th>
                    <th className="py-3 px-3 font-semibold">Transactions</th>
                    <th className="py-3 px-3 font-semibold">Injuries</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {matrix.map((row) => (
                    <tr key={row.pair} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-white whitespace-nowrap">{row.pair}</td>
                      {[
                        row.playerIdentity,
                        row.teamIdentity,
                        row.rosterState,
                        row.calendar,
                        row.transactions,
                        row.injuries,
                      ].map((val, i) => (
                        <td
                          key={i}
                          className={`py-3 px-3 font-mono whitespace-nowrap ${
                            val === 'COMPLETE'
                              ? 'text-emerald-400'
                              : val === 'PARTIAL'
                              ? 'text-amber-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Canonical Global Search Inspector */}
            <div className="bg-[#11151E] border border-white/10 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-white">Canonical Global Entity Search (Branch-Aware)</h2>
                <span className="text-xs text-slate-400">
                  Supports Unicode names (Jokić, Dončić), teams, coaches, competitions &amp; transactions
                </span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  data-testid="world-canonical-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search canonical player, team, coach, or competition..."
                  className="w-full bg-[#090B10] border border-white/15 rounded pl-9 pr-3 py-2 text-xs text-white"
                />
              </div>

              {searchResults.length > 0 && (
                <div className="divide-y divide-white/10 border border-white/10 rounded bg-[#090B10]">
                  {searchResults.map((res) => (
                    <button
                      key={`${res.kind}_${res.id}`}
                      type="button"
                      onClick={() => res.kind === 'PLAYER' && setSelectedEntityId(res.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-white/5 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{res.title}</div>
                        <div className="text-[11px] text-slate-400">{res.subtitle}</div>
                      </div>
                      <span className="font-mono text-[11px] text-amber-400">{res.kind}</span>
                    </button>
                  ))}
                </div>
              )}

              {inspectedPlayer && (
                <div className="bg-[#090B10] border border-white/10 rounded p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-white">{inspectedPlayer.identity.displayName}</div>
                      <div className="text-xs text-slate-400">
                        Canonical ID: <span className="font-mono">{inspectedPlayer.identity.id}</span> · Provenance:{' '}
                        {inspectedPlayer.identity.provenance}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedEntityId(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="text-xs text-slate-300">
                    Active Affiliations:{' '}
                    {inspectedPlayer.currentAffiliations.length > 0
                      ? inspectedPlayer.currentAffiliations
                          .map((a) => `${a.teamName} (${a.affiliationType})`)
                          .join(' · ')
                      : 'None'}
                  </div>
                  <div className="text-xs text-slate-400">
                    Historical Affiliations: {inspectedPlayer.historicalAffiliations.length} · Transactions:{' '}
                    {inspectedPlayer.transactions.length} · Documentary Chapters:{' '}
                    {inspectedPlayer.documentaryChapters.length}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: EXPORT / IMPORT & MIGRATIONS */}
        {activeTab === 'persistence' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#11151E] border border-white/10 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">Unified World Package Export &amp; Import</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Export the complete connected universe—including canonical identities, dated affiliations, event
                ledger, transactions, attached mode profiles, and pinned data snapshot manifest—as portable JSON.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportWorld}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Unified World JSON
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#090B10] hover:bg-white/10 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import Unified World JSON
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportWorld}
                  className="hidden"
                />
              </div>
              {importStatus && <div className="text-xs text-emerald-400">{importStatus}</div>}
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-md p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <RefreshCw className="w-4 h-4 text-sky-400" />
                Save Migration Audit Log ({world.migrations.length})
              </div>
              {world.migrations.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No legacy saves migrated into this universe yet. You can attach existing MyPLAYER, Franchise,
                  Pathways, or Universe saves non-destructively from the Main Menu Unified Universe launcher.
                </p>
              ) : (
                <div className="divide-y divide-white/10 text-xs">
                  {world.migrations.map((m) => (
                    <div key={m.migrationId} className="py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {m.sourceType} Slot {m.sourceSlotId}
                        </span>
                        <span
                          className={
                            m.status === 'COMPLETED' ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'
                          }
                        >
                          {m.status}
                        </span>
                      </div>
                      <div className="text-slate-400">{m.notes}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Backup: {m.backupKey} · Linked: {m.entitiesLinked} · Conflicts: {m.conflictsDetected}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
