import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Compass,
  Copy,
  Download,
  Flame,
  Globe2,
  History,
  LayoutGrid,
  Package,
  Palette,
  Save,
  Trophy,
} from 'lucide-react';
import {
  InstalledContentPack,
  StudioAssetsStore,
  UniverseSaveSlot,
  UniverseSlotMeta,
  UniverseTabId,
} from '../../types/universe';
import {
  cloneUniverseSlot,
  exportUniverseJson,
  listUniverseSlots,
  loadInstalledMods,
  loadStudioAssets,
  loadUniverseSlot,
  saveInstalledMods,
  saveStudioAssets,
  saveUniverseSlot,
} from '../../services/saves/universeSaveManager';
import {
  createInitialUniverseSlot,
  unlockAchievement,
} from '../../engine/universe/universeInitializer';
import { createDefaultStudioAssets } from '../../engine/studio/creationStudioEngine';
import { WomensBasketballPage } from './WomensBasketballPage';
import { NationalTeamsPage } from './NationalTeamsPage';
import { HistoricalAndWhatIfPage } from './HistoricalAndWhatIfPage';
import { CreationStudioPage } from './CreationStudioPage';
import { ModManagerPage } from './ModManagerPage';
import { ChallengesAndCoachingPage } from './ChallengesAndCoachingPage';
import { AnalyticsLabAndSearchPage } from './AnalyticsLabAndSearchPage';
import { PathwaysEcosystemPage } from '../Pathways/PathwaysEcosystemPage';

interface UniverseHubPageProps {
  initialTab?: UniverseTabId;
  onReturnToMenu: () => void;
}

const NAV_ITEMS: { id: UniverseTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Universe Overview', icon: LayoutGrid },
  { id: 'pathways', label: 'Player Pathways', icon: Compass },
  { id: 'womens', label: "Women's Basketball", icon: Trophy },
  { id: 'national_teams', label: 'National Teams & FIBA', icon: Globe2 },
  { id: 'historical', label: 'Historical & What-If', icon: History },
  { id: 'studio', label: 'Creation Studio', icon: Palette },
  { id: 'mods', label: 'Mod Manager', icon: Package },
  { id: 'challenges_coaching', label: 'Challenges & Coaching', icon: Flame },
  { id: 'analytics_search', label: 'Analytics Lab & Search', icon: BarChart3 },
];

export const UniverseHubPage: React.FC<UniverseHubPageProps> = ({
  initialTab = 'overview',
  onReturnToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<UniverseTabId>(initialTab);
  const [universe, setUniverse] = useState<UniverseSaveSlot>(() =>
    createInitialUniverseSlot('universe_primary', 'Living Basketball Universe #1', 'WOMENS'),
  );
  const [slotList, setSlotList] = useState<UniverseSlotMeta[]>([]);
  const [studio, setStudio] = useState<StudioAssetsStore>(() => createDefaultStudioAssets());
  const [mods, setMods] = useState<InstalledContentPack[]>([]);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [savedPrimary, savedSlots, savedStudio, savedMods] = await Promise.all([
        loadUniverseSlot('universe_primary'),
        listUniverseSlots(),
        loadStudioAssets(),
        loadInstalledMods(),
      ]);
      if (!mounted) return;
      if (savedPrimary) setUniverse(savedPrimary);
      if (savedSlots.length > 0) setSlotList(savedSlots);
      if (savedStudio && savedStudio.teams.length > 0) setStudio(savedStudio);
      if (savedMods.length > 0) setMods(savedMods);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const flashToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 2600);
  };

  const commitUniverse = (next: UniverseSaveSlot, unlockAchId?: string) => {
    const withAch: UniverseSaveSlot = unlockAchId
      ? { ...next, achievements: unlockAchievement(next.achievements, unlockAchId) }
      : next;
    setUniverse(withAch);
    void saveUniverseSlot(withAch).then(async () => {
      const list = await listUniverseSlots();
      setSlotList(list);
    });
  };

  const commitStudio = (next: StudioAssetsStore, unlockAchId?: string) => {
    setStudio(next);
    void saveStudioAssets(next);
    if (unlockAchId) {
      commitUniverse(universe, unlockAchId);
    }
  };

  const commitMods = (next: InstalledContentPack[]) => {
    setMods(next);
    void saveInstalledMods(next);
  };

  const handleSaveNow = async () => {
    await saveUniverseSlot(universe);
    const list = await listUniverseSlots();
    setSlotList(list);
    flashToast(`Saved "${universe.name}" locally to IndexedDB.`);
  };

  const handleCloneUniverseSlot = async () => {
    const newId = `universe_${Date.now()}`;
    const cloned = cloneUniverseSlot(universe, newId, `${universe.name} (Clone)`);
    await saveUniverseSlot(cloned);
    const list = await listUniverseSlots();
    setSlotList(list);
    setUniverse(cloned);
    flashToast(`Created independent universe slot "${cloned.name}".`);
  };

  const handleSwitchUniverseSlot = async (slotId: string) => {
    const loaded = await loadUniverseSlot(slotId);
    if (loaded) {
      setUniverse(loaded);
      flashToast(`Switched to "${loaded.name}".`);
    }
  };

  const handleExportUniverse = () => {
    const json = exportUniverseJson(universe);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${universe.slotId}_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col lg:flex-row">
      {/* Left Sidebar (256px) */}
      <aside className="w-full lg:w-64 bg-[#0D1017] border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="font-display text-lg font-extrabold tracking-wide text-white">
              COURT LEGACY
            </div>
            <div className="text-[11px] text-amber-400 font-medium">
              Living Basketball Universe
            </div>
          </div>
          <button
            onClick={onReturnToMenu}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Menu
          </button>
        </div>

        <nav className="p-2.5 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                data-testid={`universe-nav-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Multi-Universe Slot Panel */}
        <div className="p-3 border-t border-slate-800 space-y-2 text-xs">
          <div className="text-[11px] font-semibold text-slate-400">Active Universe Slot</div>
          <select
            value={universe.slotId}
            onChange={(e) => void handleSwitchUniverseSlot(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
          >
            <option value={universe.slotId}>{universe.name}</option>
            {slotList
              .filter((s) => s.slotId !== universe.slotId)
              .map((s) => (
                <option key={s.slotId} value={s.slotId}>
                  {s.name} ({s.seasonLabel})
                </option>
              ))}
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => void handleCloneUniverseSlot()}
              className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Clone Slot
            </button>
            <button
              onClick={handleExportUniverse}
              className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              Export JSON
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="px-6 py-3 border-b border-slate-800 bg-[#0D1017]/90 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-400 truncate">
            Living Universe / <span className="text-slate-100 font-semibold">{activeNavLabel}</span>
            <span className="ml-3 text-slate-500 hidden sm:inline">
              · {Object.keys(universe.womens.wnbaTeams).length} WNBA · {Object.keys(universe.nationalTeams).length} National Teams · {universe.historicalBranches.length} Timeline Branches · {studio.teams.length} Custom Teams
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {saveToast && <span className="text-xs text-emerald-400 hidden md:inline">{saveToast}</span>}
            <button
              onClick={() => void handleSaveNow()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" />
              Save Universe
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {/* OVERVIEW HUB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
                  The Living Basketball Universe
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  One shared canonical simulation engine powering Women&apos;s Basketball, Men&apos;s &amp; Women&apos;s National Teams, Historical Eras, What-If Alternate Timelines, Creation Studio, Safe Mod Packs, Challenge Mode, Coaching Careers, and Analytics Lab.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {(
                  [
                    {
                      id: 'pathways' as const,
                      title: 'Player Pathways & Development',
                      metric: '16 Origins · 31 G League · Prep/JUCO/D2/D3/NAIA',
                      desc: 'Unified pathway graph from Grassroots Clubs, Prep, JUCO, NCAA D2/D3/NAIA & Intl Academies through Summer League, Training Camp, G League & NBA/WNBA.',
                      accent: 'text-amber-400',
                    },
                    {
                      id: 'womens' as const,
                      title: "Women's Basketball Ecosystem",
                      metric: `${Object.keys(universe.womens.wnbaTeams).length} WNBA · ${Object.keys(universe.womens.collegeTeams).length} NCAAW · ${Object.keys(universe.womens.intlClubs).length} Intl Clubs`,
                      desc: 'Full WNBA 4×10m seasons incl. Golden State Valkyries, Commissioner’s Cup, NCAA Women’s March Madness, EuroLeague Women & Women’s MyPLAYER.',
                      accent: 'text-amber-300',
                    },
                    {
                      id: 'national_teams' as const,
                      title: 'National Teams & FIBA World',
                      metric: `${Object.keys(universe.nationalTeams).length} Men's & Women's Squads`,
                      desc: 'Olympics, FIBA World Cup, EuroBasket, AmeriCup, AsiaCup, AfroBasket, single naturalized-slot validation, and non-conflicting summer windows.',
                      accent: 'text-sky-400',
                    },
                    {
                      id: 'historical' as const,
                      title: 'Historical Eras & What-If Universes',
                      metric: `${universe.historicalBranches.length} Active Timeline Branches`,
                      desc: 'Play 1976–77 Pre-3PT (0 3PA), 1985–86, 1995–96, 2003–04 Deadball, 2015–16, or branch independent What-If universes with side-by-side divergence audits.',
                      accent: 'text-emerald-400',
                    },
                    {
                      id: 'studio' as const,
                      title: 'Create-a-Basketball-World Studio',
                      metric: `${studio.teams.length} Custom Teams · ${studio.leagues.length} Custom Leagues`,
                      desc: 'Design vector SVG logos, WCAG-validated home/away/alternate uniforms, interactive hardwood courts, custom players, and playable custom leagues.',
                      accent: 'text-violet-300',
                    },
                    {
                      id: 'mods' as const,
                      title: 'Safe Content Pack Mod Manager',
                      metric: `${mods.filter((m) => m.enabled).length} Active Packs`,
                      desc: 'Install, validate, toggle, export, and resolve conflicts across browser-native JSON content packs with strict executable rejection.',
                      accent: 'text-fuchsia-300',
                    },
                    {
                      id: 'challenges_coaching' as const,
                      title: 'Challenge Mode & Coaching Career',
                      metric: `${universe.challengeRuns.length} Runs · Rep ${universe.coachingCareer.reputation}`,
                      desc: 'Tackle multi-factor rubric challenges or rise from HS/NCAA assistant to NBA, WNBA, EuroLeague, and Olympic Head Coach with a full Coaching Tree.',
                      accent: 'text-orange-300',
                    },
                  ]
                ).map((card) => (
                  <button
                    key={card.id}
                    onClick={() => setActiveTab(card.id)}
                    className="p-5 rounded-lg bg-slate-900/75 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 text-left space-y-2 transition cursor-pointer"
                  >
                    <div className={`text-xs font-mono tabular-nums font-semibold ${card.accent}`}>
                      {card.metric}
                    </div>
                    <div className="text-base font-bold text-slate-100">{card.title}</div>
                    <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
                  </button>
                ))}
              </div>

              <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    Analytics Lab, Multi-League Calibration &amp; Universal Provenance Search
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Audit live engine PPG/3PA differentiation across 7 rulesets, inspect real-event SVG shot charts, and search every verified, historical, custom, and modded entity.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('analytics_search')}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Analytics Lab &amp; Search
                </button>
              </div>
            </div>
          )}

          {activeTab === 'pathways' && <PathwaysEcosystemPage />}

          {activeTab === 'womens' && (
            <WomensBasketballPage
              womens={universe.womens}
              onUpdateWomens={(nextWomens, achId) =>
                commitUniverse({ ...universe, womens: nextWomens }, achId)
              }
            />
          )}

          {activeTab === 'national_teams' && (
            <NationalTeamsPage
              teams={universe.nationalTeams}
              players={universe.nationalTeamPlayers}
              tournamentHistory={universe.tournamentHistory}
              medalTable={universe.medalTable}
              onRecordTournament={(result, nextMedals) =>
                commitUniverse(
                  {
                    ...universe,
                    tournamentHistory: [result, ...universe.tournamentHistory],
                    medalTable: nextMedals,
                    auditBoxes: [...universe.auditBoxes, ...result.boxScores].slice(-40),
                  },
                  'ach_olympic_gold',
                )
              }
            />
          )}

          {activeTab === 'historical' && (
            <HistoricalAndWhatIfPage
              branches={universe.historicalBranches}
              activeBranchId={universe.activeBranchId}
              onUpdateBranches={(nextBranches, nextActiveId, achId) =>
                commitUniverse(
                  {
                    ...universe,
                    historicalBranches: nextBranches,
                    activeBranchId: nextActiveId,
                  },
                  achId,
                )
              }
            />
          )}

          {activeTab === 'studio' && (
            <CreationStudioPage studio={studio} onUpdateStudio={commitStudio} />
          )}

          {activeTab === 'mods' && (
            <ModManagerPage mods={mods} onUpdateMods={commitMods} />
          )}

          {activeTab === 'challenges_coaching' && (
            <ChallengesAndCoachingPage
              challengeRuns={universe.challengeRuns}
              customChallenges={universe.customChallenges}
              coachingCareer={universe.coachingCareer}
              onRecordChallengeRun={(run, boxes) =>
                commitUniverse(
                  {
                    ...universe,
                    challengeRuns: [run, ...universe.challengeRuns],
                    auditBoxes: [...universe.auditBoxes, ...boxes].slice(-40),
                  },
                  run.passed ? 'ach_challenge_grade_a' : undefined,
                )
              }
              onAddCustomChallenge={(ch) =>
                commitUniverse({
                  ...universe,
                  customChallenges: [ch, ...universe.customChallenges],
                })
              }
              onUpdateCoaching={(nextCoaching) =>
                commitUniverse(
                  { ...universe, coachingCareer: nextCoaching },
                  nextCoaching.seasonsCoached > 0 ? 'ach_coaching_tree' : undefined,
                )
              }
            />
          )}

          {activeTab === 'analytics_search' && (
            <AnalyticsLabAndSearchPage
              universe={universe}
              studio={studio}
              mods={mods}
              onNavigateTab={setActiveTab}
            />
          )}
        </main>
      </div>
    </div>
  );
};
