import React, { useRef, useState } from 'react';
import { ArrowRight, Building2, Compass, Database, FolderOpen, GitBranch, Globe2, Layers, Plus, Trash2, Upload } from 'lucide-react';
import arenaHero from '../../assets/images/arena_hardwood_hero_1797979480098.jpg';
import { SaveSlotMeta } from '../../types/basketball';
import { FranchiseSaveSlotMeta } from '../../types/franchise';
import { UnifiedWorldSummaryMeta } from '../../services/saves/worldSaveManager';

interface MainMenuPageProps {
  slots: SaveSlotMeta[];
  franchiseSlots: FranchiseSaveSlotMeta[];
  unifiedWorlds?: UnifiedWorldSummaryMeta[];
  onStartNewCareer: (slotId: number) => void;
  onLoadSlot: (slotId: number) => void;
  onDeleteSlot: (slotId: number) => void;
  onImportSave: (jsonText: string, slotId: number) => string | null;
  onStartNewFranchise: (slotId: number) => void;
  onLoadFranchiseSlot: (slotId: number) => void;
  onDeleteFranchiseSlot: (slotId: number) => void;
  onImportFranchiseSave: (jsonText: string, slotId: number) => string | null;
  onOpenUnifiedUniverseSetup?: () => void;
  onLoadUnifiedWorld?: (universeId: string) => void;
  onDeleteUnifiedWorld?: (universeId: string) => void;
  onOpenLivingUniverse: () => void;
  onOpenPathways?: () => void;
  onOpenDataSources: () => void;
  onOpenSimLab?: () => void;
}

export const MainMenuPage: React.FC<MainMenuPageProps> = ({
  slots,
  franchiseSlots,
  unifiedWorlds = [],
  onStartNewCareer,
  onLoadSlot,
  onDeleteSlot,
  onImportSave,
  onStartNewFranchise,
  onLoadFranchiseSlot,
  onDeleteFranchiseSlot,
  onImportFranchiseSave,
  onOpenUnifiedUniverseSetup,
  onLoadUnifiedWorld,
  onDeleteUnifiedWorld,
  onOpenLivingUniverse,
  onOpenPathways,
  onOpenDataSources,
  onOpenSimLab,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const franchiseFileRef = useRef<HTMLInputElement>(null);
  const [importSlot, setImportSlot] = useState<number>(1);
  const [importError, setImportError] = useState<string | null>(null);
  const [franchiseImportSlot, setFranchiseImportSlot] = useState<number>(1);
  const [franchiseImportError, setFranchiseImportError] = useState<string | null>(null);

  const firstEmptySlot = slots.find((s) => !s.exists)?.slotId ?? 1;
  const firstEmptyFranchiseSlot = franchiseSlots.find((s) => !s.exists)?.slotId ?? 1;
  const latestSaved = slots
    .filter((s) => s.exists)
    .sort((a, b) => (b.lastSavedAt ?? '').localeCompare(a.lastSavedAt ?? ''))[0];
  const latestFranchise = franchiseSlots
    .filter((s) => s.exists)
    .sort((a, b) => (b.lastSavedAt ?? '').localeCompare(a.lastSavedAt ?? ''))[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const err = onImportSave(text, importSlot);
      setImportError(err);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleFranchiseFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const err = onImportFranchiseSave(text, franchiseImportSlot);
      setFranchiseImportError(err);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
      {/* Top Bar Contract (3 zones) */}
      <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#0D1017]">
        <div className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap shrink-0">
          COURT LEGACY
        </div>
        <nav className="hidden xl:flex items-center gap-3 text-xs text-slate-400 min-w-0">
          <span className="whitespace-nowrap shrink-0">U.S. High School</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">365 NCAA D1</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">61 Intl Clubs</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">30 NBA</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenDataSources}
            className="text-slate-300 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Data Sources
          </button>
          {onOpenSimLab && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                data-testid="header-simlab-btn"
                onClick={onOpenSimLab}
                className="text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Simulation Lab
              </button>
            </>
          )}
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="header-universe-btn"
            onClick={onOpenLivingUniverse}
            className="px-3 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Living Universe
          </button>
          <button
            type="button"
            data-testid="header-franchise-btn"
            onClick={() => onStartNewFranchise(firstEmptyFranchiseSlot)}
            className="px-3 py-2 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Franchise / GM
          </button>
          <button
            type="button"
            onClick={() => onStartNewCareer(firstEmptySlot)}
            className="px-3 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New MyPLAYER
          </button>
        </div>
      </header>

      {/* Hero Banner with Generated Arena Photography & Measured Scrim */}
      <section className="relative w-full min-h-[380px] flex items-end border-b border-white/10 overflow-hidden">
        <img
          src={arenaHero}
          alt="Championship basketball arena hardwood floor under spotlights"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/75 to-[#090B10]/30" />
        <div className="relative z-10 max-w-6xl mx-auto w-full px-8 py-12 flex flex-col gap-6">
          <div className="max-w-3xl">
            <div className="text-xs font-medium text-amber-400 tracking-wide mb-2">
              2025–26 Global Basketball Simulation · MyPLAYER Career &amp; Full Franchise / GM Operations
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.02] tracking-tight">
              Play Your Legacy or Run the Entire Front Office
            </h1>
            <p className="text-slate-300 text-base mt-4 max-w-2xl leading-relaxed">
              Rise as a MyPLAYER from High School to the Hall of Fame, or take full control as General Manager, Head Coach, Athletic Director, or Sporting Director across all 30 NBA franchises, 365 NCAA D1 programs, and 61 international pro clubs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onOpenUnifiedUniverseSetup && (
              <button
                type="button"
                data-testid="open-unified-universe-btn"
                onClick={onOpenUnifiedUniverseSetup}
                className="flex items-center gap-2 px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                Launch Unified Universe
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            {latestSaved && (
              <button
                type="button"
                onClick={() => onLoadSlot(latestSaved.slotId)}
                className="flex items-center gap-2 px-5 py-3 bg-[#171C28] hover:bg-[#1E2536] text-amber-300 border border-amber-500/40 font-semibold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                Continue {latestSaved.playerName}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartNewCareer(firstEmptySlot)}
              className="flex items-center gap-2 px-5 py-3 bg-[#171C28] hover:bg-[#1E2536] text-white border border-white/15 font-semibold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create New MyPLAYER
            </button>
            <button
              type="button"
              data-testid="open-franchise-setup-btn"
              onClick={() => onStartNewFranchise(firstEmptyFranchiseSlot)}
              className="flex items-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              Launch Franchise / GM Mode
            </button>
            <button
              type="button"
              data-testid="open-universe-hub-btn"
              onClick={onOpenLivingUniverse}
              className="flex items-center gap-2 px-5 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Globe2 className="w-4 h-4" />
              Open Living Universe Hub
            </button>
            {onOpenPathways && (
              <button
                type="button"
                data-testid="open-pathways-btn"
                onClick={onOpenPathways}
                className="flex items-center gap-2 px-5 py-3 bg-[#171C28] hover:bg-[#1E2536] text-amber-300 border border-amber-400/40 font-semibold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                Player Pathways Hub
              </button>
            )}
            {latestFranchise && (
              <button
                type="button"
                onClick={() => onLoadFranchiseSlot(latestFranchise.slotId)}
                className="flex items-center gap-2 px-4 py-3 bg-[#171C28] hover:bg-[#1E2536] text-emerald-300 border border-emerald-500/35 font-semibold text-sm rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                Resume {latestFranchise.teamName}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Save Slots & Import */}
      <main className="max-w-6xl mx-auto w-full px-8 py-10 flex-1 space-y-12">
        {/* SECTION 0: UNIFIED CONNECTED BASKETBALL UNIVERSES (PART 11) */}
        {onOpenUnifiedUniverseSetup && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-amber-400" />
                  Unified Connected Basketball Universes
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  One canonical world state linking MyPLAYER, Franchise / GM, Coaching, Pathways, and FIBA National Teams with a shared global calendar, unified rosters, and isolated timeline branches.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenUnifiedUniverseSetup}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Connected Universe
              </button>
            </div>

            {unifiedWorlds.length === 0 ? (
              <div className="bg-[#11151E] border border-amber-500/20 rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="text-sm font-semibold text-white">
                    Start a Connected World or Attach Existing Saves Non-Destructively
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Trades, signings, injuries, draft picks, and coaching hires propagate across every attached mode on a single canonical timeline—while keeping your standalone saves untouched.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenUnifiedUniverseSetup}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#171C28] hover:bg-amber-500 hover:text-slate-950 border border-amber-500/35 text-amber-300 font-semibold text-xs rounded transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Universe Wizard
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {unifiedWorlds.map((w) => {
                  const modes = [
                    w.hasCareer ? 'MyPLAYER' : null,
                    w.hasFranchise ? 'Franchise' : null,
                    w.hasPathway ? 'Pathways' : null,
                    w.hasLivingUniverse ? 'FIBA / World' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <div
                      key={w.universeId}
                      data-testid={`saved-unified-world-${w.universeId}`}
                      className="bg-[#11151E] border border-amber-500/25 rounded-md p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1 font-mono text-sky-400">
                            <GitBranch className="w-3.5 h-3.5" />
                            {w.activeBranchId} ({w.branchCount})
                          </span>
                          <span className="font-mono tabular-nums text-amber-400">{w.currentDate}</span>
                        </div>
                        <div className="font-display text-lg font-bold text-white leading-tight truncate">
                          {w.name}
                        </div>
                        <div className="text-xs text-slate-300 truncate">
                          {modes || 'Canonical World'}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {w.entityCount} Entities · {w.eventCount} Events · {w.seasonLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {onLoadUnifiedWorld && (
                          <button
                            type="button"
                            onClick={() => onLoadUnifiedWorld(w.universeId)}
                            className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded transition-colors cursor-pointer"
                          >
                            Enter Connected World
                          </button>
                        )}
                        {onDeleteUnifiedWorld && (
                          <button
                            type="button"
                            onClick={() => onDeleteUnifiedWorld(w.universeId)}
                            aria-label={`Delete Unified World ${w.name}`}
                            className="p-2 bg-[#171C28] hover:bg-rose-950/60 hover:text-rose-300 border border-white/10 rounded text-slate-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SECTION 1: FRANCHISE & BASKETBALL OPERATIONS SLOTS */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-emerald-400" />
                Franchise, GM &amp; Coaching Save Slots
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Run NBA franchises, Expansion or Fantasy Draft leagues, NCAA D1 programs, or International clubs with full CBA cap, tactics, scouting, and business ops.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs text-slate-400 flex items-center gap-2">
                Import into:
                <select
                  value={franchiseImportSlot}
                  onChange={(e) => setFranchiseImportSlot(Number(e.target.value))}
                  className="bg-[#11151E] border border-white/15 rounded px-2.5 py-1.5 text-xs text-white"
                >
                  {franchiseSlots.map((s) => (
                    <option key={s.slotId} value={s.slotId}>
                      Franchise Slot {s.slotId}
                    </option>
                  ))}
                </select>
              </label>
              <input
                ref={franchiseFileRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFranchiseFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => franchiseFileRef.current?.click()}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#11151E] hover:bg-[#171C28] border border-white/15 rounded text-slate-200 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Franchise JSON
              </button>
            </div>
          </div>

          {franchiseImportError && (
            <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded text-xs text-rose-200">
              Franchise import error: {franchiseImportError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {franchiseSlots.map((slot) => (
              <div
                key={slot.slotId}
                className="bg-[#11151E] border border-emerald-500/20 rounded-md p-5 flex flex-col justify-between min-h-[188px]"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Franchise Slot {slot.slotId}</span>
                    {slot.exists && slot.recordLabel && (
                      <span className="font-mono tabular-nums font-bold text-emerald-400">
                        {slot.recordLabel}
                      </span>
                    )}
                  </div>

                  {slot.exists ? (
                    <div className="mt-3 space-y-1">
                      <div className="font-display text-xl font-bold text-white leading-tight truncate">
                        {slot.teamName}
                      </div>
                      <div className="text-xs text-emerald-300 truncate">
                        {slot.league} · {slot.mode?.replace(/_/g, ' ')}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {slot.seasonLabel} · {slot.stage?.replace(/_/g, ' ')}
                      </div>
                      {slot.lastSavedAt && (
                        <div className="text-[11px] text-slate-500 font-mono pt-1">
                          Saved {new Date(slot.lastSavedAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 text-sm text-slate-400">
                      Empty Front Office slot ready for NBA, NCAA, International, Expansion, or Fantasy Draft.
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2">
                  {slot.exists ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onLoadFranchiseSlot(slot.slotId)}
                        className="flex-1 py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs rounded transition-colors"
                      >
                        Load Franchise
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFranchiseSlot(slot.slotId)}
                        aria-label={`Delete Franchise Slot ${slot.slotId}`}
                        className="p-2 bg-[#171C28] hover:bg-rose-950/60 hover:text-rose-300 border border-white/10 rounded text-slate-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartNewFranchise(slot.slotId)}
                      className="w-full py-2 px-3 bg-[#171C28] hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/25 text-slate-200 font-semibold text-xs rounded transition-colors"
                    >
                      New Franchise in Slot {slot.slotId}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 2: MYPLAYER CAREER SAVE SLOTS */}
        <section className="space-y-5 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">MyPLAYER Career Save Slots</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Careers auto-save locally in IndexedDB and support full JSON export and import.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs text-slate-400 flex items-center gap-2">
                Import into:
                <select
                  value={importSlot}
                  onChange={(e) => setImportSlot(Number(e.target.value))}
                  className="bg-[#11151E] border border-white/15 rounded px-2.5 py-1.5 text-xs text-white"
                >
                  {slots.map((s) => (
                    <option key={s.slotId} value={s.slotId}>
                      Slot {s.slotId}
                    </option>
                  ))}
                </select>
              </label>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#11151E] hover:bg-[#171C28] border border-white/15 rounded text-slate-200 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Career JSON
              </button>
              <button
                type="button"
                onClick={onOpenDataSources}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#11151E] hover:bg-[#171C28] border border-white/15 rounded text-slate-200 transition-colors"
              >
                <Database className="w-3.5 h-3.5" />
                Data Sources
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded text-xs text-rose-200">
              Import error: {importError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {slots.map((slot) => (
              <div
                key={slot.slotId}
                className="bg-[#11151E] border border-white/10 rounded-md p-5 flex flex-col justify-between min-h-[188px]"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Save Slot {slot.slotId}</span>
                    {slot.exists && slot.overall && (
                      <span className="font-mono tabular-nums font-bold text-amber-400">
                        {slot.overall} OVR
                      </span>
                    )}
                  </div>

                  {slot.exists ? (
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display text-xl font-bold text-white leading-tight truncate">
                          {slot.playerName}
                        </div>
                        <span
                          className={`text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                            slot.careerMode === 'CHEAT_SANDBOX'
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {slot.careerMode === 'CHEAT_SANDBOX' ? 'Sandbox' : 'Standard'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300">
                        {slot.position} · {slot.teamName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {slot.seasonLabel} Season · {slot.stage?.replace(/_/g, ' ')}
                      </div>
                      {slot.lastSavedAt && (
                        <div className="text-[11px] text-slate-500 font-mono pt-1">
                          Saved {new Date(slot.lastSavedAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 text-sm text-slate-400">
                      Empty career slot ready for a new MyPLAYER.
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2">
                  {slot.exists ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onLoadSlot(slot.slotId)}
                        className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded transition-colors"
                      >
                        Load Career
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(slot.slotId)}
                        aria-label={`Delete Save Slot ${slot.slotId}`}
                        className="p-2 bg-[#171C28] hover:bg-rose-950/60 hover:text-rose-300 border border-white/10 rounded text-slate-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartNewCareer(slot.slotId)}
                      className="w-full py-2 px-3 bg-[#171C28] hover:bg-amber-500 hover:text-slate-950 border border-white/10 text-slate-200 font-semibold text-xs rounded transition-colors"
                    >
                      Start Career in Slot {slot.slotId}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
