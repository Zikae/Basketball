import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Calendar,
  Database,
  Flame,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  Play,
  Sliders,
  Sparkles,
  Trophy,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { BoxScoreModal } from './components/common/BoxScoreModal';
import { TeamLogo } from './components/common/TeamLogo';
import { PlayerProfileModal } from './components/players/PlayerProfileModal';
import { TeamProfileModal } from './components/teams/TeamProfileModal';
import {
  applyPostgameInterviewChoice,
  interactWithTeammate,
  performWeeklyActivity,
  resolveStorylineChoice,
  runCoachConversation,
  setTrainingFocusAction,
  signBrandDeal,
} from './engine/career/careerLifeEngine';
import {
  addCustomFictionalPlayer,
  advanceMarchMadnessAction,
  advanceNBAPlayoffsAction,
  applyCustomPackageAction,
  beginCollegeSeasonFromCommitment,
  CharacterCreationInput,
  commitPlayedUserGame,
  commitToCollege,
  commitTransferAndStartNextCollegeSeason,
  createCareerFromCharacter,
  createDemoAutostartCareer,
  declareForNBADraftAction,
  enterDraftRoomAction,
  enterTransferPortalAction,
  finishDraftAndBeginNBASeason,
  prepareNextUserGame,
  recomputeMyPlayerDerived,
  requestTradeAction,
  retireMyPlayerAction,
  returnToCollegeAction,
  runConferenceTournamentsAction,
  setAllMyPlayerAttributes,
  setTeamLineupOverride,
  signFreeAgentOfferAction,
  simDraftPicksAction,
  simulateDays,
  simulateRemainingRegularSeason,
  simulateUntilNextUserGame,
  startNextSeason,
  toggleOverdriveMode,
  updateDraftPrepAction,
  upgradeMyPlayerAttribute,
} from './engine/season-management/careerManager';
import { AnalyticsAndSandboxPage } from './pages/Analytics/AnalyticsAndSandboxPage';
import { AwardsHistoryPage } from './pages/Awards/AwardsHistoryPage';
import { CareerLifePage } from './pages/CareerLife/CareerLifePage';
import { CharacterCreationPage } from './pages/CharacterCreation/CharacterCreationPage';
import { CollegeHubPage } from './pages/College/CollegeHubPage';
import { CareerDashboardPage } from './pages/Dashboard/CareerDashboardPage';
import { DraftPage } from './pages/Draft/DraftPage';
import { GameDayPage } from './pages/GameDay/GameDayPage';
import { MainMenuPage } from './pages/MainMenu/MainMenuPage';
import { MyPlayerPage } from './pages/MyPlayer/MyPlayerPage';
import { NBAHubPage } from './pages/NBA/NBAHubPage';
import { RecruitingPage } from './pages/Recruiting/RecruitingPage';
import { SettingsAndDataPage } from './pages/Settings/SettingsAndDataPage';
import { StatsAndSchedulePage } from './pages/Statistics/StatsAndSchedulePage';
import {
  deleteCareerSlot,
  listSaveSlots,
  loadCareerFromSlot,
  loadLocalSettings,
  parseImportedCareerJson,
  restoreBackupSlot,
  saveCareerToSlot,
  saveLocalSettings,
} from './services/saves/saveManager';
import {
  AttributeKey,
  CareerState,
  GameSettings,
  PlayerAttributes,
  SaveSlotMeta,
  ScheduledGame,
} from './types/basketball';

type AppView = 'menu' | 'creation' | 'career' | 'datasources_standalone';
type CareerTab =
  | 'dashboard'
  | 'gameday'
  | 'careerlife'
  | 'myplayer'
  | 'analytics'
  | 'recruiting'
  | 'draft'
  | 'college'
  | 'nba'
  | 'stats'
  | 'awards'
  | 'settings';

export function App() {
  const [view, setView] = useState<AppView>('menu');
  const [activeSlotId, setActiveSlotId] = useState<number>(1);
  const [slots, setSlots] = useState<SaveSlotMeta[]>([
    { slotId: 1, exists: false },
    { slotId: 2, exists: false },
    { slotId: 3, exists: false },
    { slotId: 4, exists: false },
  ]);
  const [settings, setSettings] = useState<GameSettings>(() => loadLocalSettings());
  const [career, setCareer] = useState<CareerState | null>(null);
  const [tab, setTab] = useState<CareerTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [queuedGame, setQueuedGame] = useState<ScheduledGame | null>(null);

  // Global inspection modals
  const [activeBoxScoreId, setActiveBoxScoreId] = useState<string | null>(null);
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [activeTeamModal, setActiveTeamModal] = useState<{
    teamId: string;
    league: 'NCAA' | 'NBA';
  } | null>(null);

  const refreshSlots = useCallback(async () => {
    const loaded = await listSaveSlots(4);
    setSlots(loaded);
  }, []);

  useEffect(() => {
    void refreshSlots();

    // Support ?autostart=1 for instant demo/automated verification
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const demo = createDemoAutostartCareer();
        setCareer(demo);
        setActiveSlotId(demo.slotId);
        setTab('dashboard');
        setView('career');
      }
    }
  }, [refreshSlots]);

  const commitCareerUpdate = useCallback((next: CareerState, targetTab?: CareerTab) => {
    setCareer(next);
    if (targetTab) setTab(targetTab);
    if (next.settings.autoSave) {
      void saveCareerToSlot(next);
    }
  }, []);

  const handleStartNewCareer = (slotId: number) => {
    setActiveSlotId(slotId);
    setView('creation');
  };

  const handleLoadSlot = async (slotId: number) => {
    const loaded = await loadCareerFromSlot(slotId);
    if (!loaded) return;
    setCareer(loaded);
    setActiveSlotId(slotId);
    if (loaded.stage === 'RECRUITING' || loaded.stage === 'COMMITMENT' || loaded.stage === 'TRANSFER_PORTAL') {
      setTab('recruiting');
    } else if (loaded.stage === 'NBA_DRAFT_PREP' || loaded.stage === 'NBA_DRAFT') {
      setTab('draft');
    } else {
      setTab('dashboard');
    }
    setView('career');
  };

  const handleDeleteSlot = async (slotId: number) => {
    await deleteCareerSlot(slotId);
    await refreshSlots();
  };

  const handleImportSaveToSlot = (jsonText: string, slotId: number): string | null => {
    const parsed = parseImportedCareerJson(jsonText);
    if (parsed.error || !parsed.state) return parsed.error ?? 'Invalid save file.';
    const imported: CareerState = { ...parsed.state, slotId };
    void saveCareerToSlot(imported).then(() => refreshSlots());
    setCareer(imported);
    setActiveSlotId(slotId);
    setTab('dashboard');
    setView('career');
    return null;
  };

  const handleCompleteCreation = (input: CharacterCreationInput) => {
    const created = createCareerFromCharacter(activeSlotId, input, settings);
    commitCareerUpdate(created, 'recruiting');
    setView('career');
  };

  const handleReturnToMenu = async () => {
    if (career && career.settings.autoSave) {
      await saveCareerToSlot(career);
    }
    await refreshSlots();
    setView('menu');
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    setSettings(nextSettings);
    saveLocalSettings(nextSettings);
    if (career) {
      const updated: CareerState = {
        ...career,
        settings: nextSettings,
        myPlayer: { ...career.myPlayer, overdriveEnabled: nextSettings.overdriveAttributes },
      };
      commitCareerUpdate(updated);
    }
  };

  const handleSetManualRole = (role: string | null) => {
    if (!career) return;
    const next = structuredClone(career);
    next.myPlayer.manualRoleOverride = role;
    recomputeMyPlayerDerived(next);
    commitCareerUpdate(next);
  };

  const handleOpenGameDay = () => {
    if (!career) return;
    const { state: prepared, game } = prepareNextUserGame(career);
    setQueuedGame(game);
    commitCareerUpdate(prepared, 'gameday');
  };

  // MAIN MENU
  if (view === 'menu') {
    return (
      <MainMenuPage
        slots={slots}
        onStartNewCareer={handleStartNewCareer}
        onLoadSlot={(slotId) => void handleLoadSlot(slotId)}
        onDeleteSlot={(slotId) => void handleDeleteSlot(slotId)}
        onImportSave={handleImportSaveToSlot}
        onOpenDataSources={() => setView('datasources_standalone')}
      />
    );
  }

  // STANDALONE DATA SOURCES VIEW FROM MENU
  if (view === 'datasources_standalone') {
    return (
      <div className="min-h-screen bg-[#090B10] text-slate-100 p-6 max-w-6xl mx-auto">
        <SettingsAndDataPage
          state={null}
          settings={settings}
          defaultTab="datasources"
          onUpdateSettings={handleUpdateSettings}
          onReturnToMenu={() => setView('menu')}
        />
      </div>
    );
  }

  // CHARACTER CREATION
  if (view === 'creation') {
    return (
      <CharacterCreationPage
        slotId={activeSlotId}
        onBack={() => setView('menu')}
        onComplete={handleCompleteCreation}
      />
    );
  }

  if (!career) return null;

  const user = career.players[career.myPlayer.playerId];
  const activeTeam =
    user?.league === 'NBA'
      ? career.nbaTeams[user.teamId]
      : user?.teamId !== 'uncommitted'
      ? career.collegeTeams[user.teamId]
      : undefined;
  const activeTeamName =
    user?.league === 'NBA'
      ? career.nbaTeams[user.teamId]?.fullName ?? 'Free Agent'
      : career.collegeTeams[user.teamId]?.commonName ?? 'Uncommitted';

  const showRecruitingNav =
    career.stage === 'RECRUITING' ||
    career.stage === 'COMMITMENT' ||
    career.stage === 'TRANSFER_PORTAL';
  const showDraftNav = career.stage === 'NBA_DRAFT_PREP' || career.stage === 'NBA_DRAFT';

  const navItems: { id: CareerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(showRecruitingNav ? [{ id: 'recruiting' as const, label: career.stage === 'TRANSFER_PORTAL' ? 'Transfer Portal' : 'Recruiting', icon: Sparkles }] : []),
    ...(showDraftNav ? [{ id: 'draft' as const, label: 'NBA Draft Room', icon: UserCheck }] : []),
    { id: 'dashboard', label: 'Career Home', icon: LayoutDashboard },
    { id: 'gameday', label: 'Game Day Hub', icon: Zap },
    { id: 'careerlife', label: 'Career Life', icon: Flame },
    { id: 'myplayer', label: 'MyPlayer (∞)', icon: Sliders },
    { id: 'analytics', label: 'Analytics & Roster', icon: BarChart3 },
    { id: 'college', label: 'NCAA Division I', icon: GraduationCap },
    { id: 'nba', label: 'NBA League', icon: Trophy },
    { id: 'stats', label: 'Schedule & Leaders', icon: Calendar },
    { id: 'awards', label: 'Awards & History', icon: Award },
    { id: 'settings', label: 'Data & Settings', icon: Database },
  ];

  const stageLabelMap: Record<CareerState['stage'], string> = {
    CREATION: 'Creation',
    RECRUITING: 'Recruiting',
    COMMITMENT: 'Commitment',
    COLLEGE_SEASON: 'NCAA Regular Season',
    COLLEGE_CONF_TOURNAMENT: 'Conf. Tournaments',
    COLLEGE_MARCH_MADNESS: 'March Madness',
    COLLEGE_OFFSEASON: 'College Offseason',
    TRANSFER_PORTAL: 'Transfer Portal',
    NBA_DRAFT_PREP: 'Draft Combine',
    NBA_DRAFT: 'NBA Draft Night',
    NBA_SEASON: 'NBA Regular Season',
    NBA_PLAY_IN: 'NBA Play-In',
    NBA_PLAYOFFS: 'NBA Playoffs',
    NBA_OFFSEASON: 'NBA Offseason',
    NBA_FREE_AGENCY: 'NBA Free Agency',
    RETIRED: 'Hall of Fame',
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-white/10">
        <div className="font-display text-xl font-extrabold tracking-wide text-white">
          COURT <span className="text-amber-400">LEGACY</span>
        </div>
        <div className="text-[11px] text-slate-400 mt-0.5">
          {career.seasonLabel} · {stageLabelMap[career.stage]}
        </div>
      </div>

      {/* Mini Player Card */}
      {user && (
        <div className="p-3.5 mx-3 mt-3 rounded-md bg-[#0D1017] border border-white/10 flex items-center gap-3">
          {activeTeam ? (
            <TeamLogo
              logoUrl={activeTeam.logoUrl}
              abbr={activeTeam.abbr}
              name={activeTeamName}
              primaryColor={activeTeam.primaryColor}
              secondaryColor={activeTeam.secondaryColor}
              size={34}
            />
          ) : (
            <div className="w-8 h-8 rounded bg-amber-500/20 border border-amber-500/40 flex items-center justify-center font-mono text-xs font-bold text-amber-400">
              {user.position}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {user.firstName} {user.lastName}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {activeTeamName} · <span className="font-mono text-amber-400 font-bold">{user.overall} OVR</span>
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Career navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'gameday') {
                  handleOpenGameDay();
                } else {
                  setTab(item.id);
                }
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold transition-colors ${
                active
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => void handleReturnToMenu()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-300 transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
          Save & Main Menu
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-[#11151E] border-r border-white/10 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#11151E] border-r border-white/10 h-full relative z-10">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/70"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#0D1017]/95 backdrop-blur border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden p-1.5 rounded hover:bg-white/10 text-slate-300"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="text-xs text-slate-400 truncate">
              <span className="font-mono text-white font-semibold">{career.currentDate}</span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="text-amber-400 font-semibold">{stageLabelMap[career.stage]}</span>
              <span className="hidden sm:inline mx-2 text-slate-600">·</span>
              <span className="hidden sm:inline text-slate-300">
                Slot #{career.slotId}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(career.stage === 'COLLEGE_SEASON' || career.stage === 'NBA_SEASON') && (
              <>
                <button
                  type="button"
                  onClick={handleOpenGameDay}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  <Zap className="w-3.5 h-3.5 fill-slate-950" />
                  Game Day
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const updated = simulateUntilNextUserGame(career, true);
                    if (tab === 'gameday') {
                      const nextPrep = prepareNextUserGame(updated);
                      setQueuedGame(nextPrep.game);
                      commitCareerUpdate(nextPrep.state);
                    } else {
                      commitCareerUpdate(updated);
                    }
                  }}
                  className="hidden sm:inline-flex whitespace-nowrap items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#11151E] border border-white/15 hover:border-amber-500/50 text-slate-200 font-semibold text-xs transition-colors"
                >
                  <Play className="w-3 h-3" />
                  Quick Sim
                </button>
              </>
            )}
          </div>
        </header>

        {/* Active Page Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {tab === 'recruiting' && (
            <RecruitingPage
              state={career}
              onCommitSchool={(schoolId) => commitCareerUpdate(commitToCollege(career, schoolId), 'recruiting')}
              onBeginCollegeSeason={() =>
                commitCareerUpdate(beginCollegeSeasonFromCommitment(career), 'dashboard')
              }
              onCommitTransfer={(schoolId) =>
                commitCareerUpdate(commitTransferAndStartNextCollegeSeason(career, schoolId), 'dashboard')
              }
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
            />
          )}

          {tab === 'draft' && (
            <DraftPage
              state={career}
              onUpdateDraftPrep={(payload) => commitCareerUpdate(updateDraftPrepAction(career, payload))}
              onEnterDraftRoom={() => commitCareerUpdate(enterDraftRoomAction(career), 'draft')}
              onSimDraftPicks={(count) => commitCareerUpdate(simDraftPicksAction(career, count))}
              onFinishDraftAndEnterNBA={() =>
                commitCareerUpdate(finishDraftAndBeginNBASeason(career), 'dashboard')
              }
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
            />
          )}

          {tab === 'dashboard' && (
            <CareerDashboardPage
              state={career}
              onEnterGameDay={handleOpenGameDay}
              onSimNextGame={() => commitCareerUpdate(simulateUntilNextUserGame(career, true))}
              onSimDay={() => commitCareerUpdate(simulateDays(career, 1))}
              onSimWeek={() => commitCareerUpdate(simulateDays(career, 7))}
              onSimSeason={() => commitCareerUpdate(simulateRemainingRegularSeason(career))}
              onRunConfTourneys={() => commitCareerUpdate(runConferenceTournamentsAction(career), 'college')}
              onAdvanceMarchMadness={(full) => commitCareerUpdate(advanceMarchMadnessAction(career, full))}
              onReturnToCollege={() => commitCareerUpdate(returnToCollegeAction(career), 'dashboard')}
              onEnterTransferPortal={() => commitCareerUpdate(enterTransferPortalAction(career), 'recruiting')}
              onDeclareForDraft={() => commitCareerUpdate(declareForNBADraftAction(career), 'draft')}
              onAdvanceNBAPlayoffs={(full) => commitCareerUpdate(advanceNBAPlayoffsAction(career, full))}
              onStartNextNBASeason={() => commitCareerUpdate(startNextSeason(career, 'NBA'), 'dashboard')}
              onRetire={() => commitCareerUpdate(retireMyPlayerAction(career))}
              onNavigate={(nextTab) => {
                if (nextTab === 'gameday') {
                  handleOpenGameDay();
                } else {
                  setTab(nextTab as CareerTab);
                }
              }}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
            />
          )}

          {tab === 'gameday' && (
            <GameDayPage
              state={career}
              activeGame={queuedGame}
              onPrepareNextGame={handleOpenGameDay}
              onCommitGame={(gameId, box, plan) => {
                const updated = commitPlayedUserGame(career, gameId, box, plan);
                commitCareerUpdate(updated);
              }}
              onInterviewChoice={(tone) =>
                commitCareerUpdate(applyPostgameInterviewChoice(career, tone))
              }
              onReturnHome={() => setTab('dashboard')}
              onOpenBoxScore={(box) => setActiveBoxScoreId(box.gameId)}
            />
          )}

          {tab === 'careerlife' && (
            <CareerLifePage
              state={career}
              onWeeklyActivity={(activity) => {
                const res = performWeeklyActivity(career, activity);
                commitCareerUpdate(res.state);
                return res.message;
              }}
              onSetTrainingFocus={(focus) =>
                commitCareerUpdate(setTrainingFocusAction(career, focus))
              }
              onCoachTalk={(topic) => {
                const res = runCoachConversation(career, topic);
                commitCareerUpdate(res.state);
                return res.coachResponse;
              }}
              onTeammateInteract={(personId, action) => {
                const res = interactWithTeammate(career, personId, action);
                commitCareerUpdate(res.state);
                return res.message;
              }}
              onResolveStoryline={(storyId, choiceId) => {
                const res = resolveStorylineChoice(career, storyId, choiceId);
                commitCareerUpdate(res.state);
                return res.summary;
              }}
              onSignBrandDeal={(dealId) => {
                const res = signBrandDeal(career, dealId);
                if (res.signed) commitCareerUpdate(res.state);
                return { message: res.message, signed: res.signed };
              }}
            />
          )}

          {tab === 'myplayer' && (
            <MyPlayerPage
              state={career}
              onUpgradeAttribute={(k: AttributeKey, v: number) =>
                commitCareerUpdate(upgradeMyPlayerAttribute(career, k, v))
              }
              onSetAllAttributes={(attrs: PlayerAttributes) =>
                commitCareerUpdate(setAllMyPlayerAttributes(career, attrs))
              }
              onToggleOverdrive={(enabled: boolean) =>
                commitCareerUpdate(toggleOverdriveMode(career, enabled))
              }
              onSetManualRole={handleSetManualRole}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
            />
          )}

          {tab === 'analytics' && (
            <AnalyticsAndSandboxPage
              state={career}
              onSaveLineupOverride={(teamId, override) =>
                commitCareerUpdate(setTeamLineupOverride(career, teamId, override))
              }
              onAddCustomPlayer={(player) =>
                commitCareerUpdate(addCustomFictionalPlayer(career, player))
              }
              onApplyCustomPackage={(pkg) =>
                commitCareerUpdate(applyCustomPackageAction(career, pkg))
              }
            />
          )}

          {tab === 'college' && (
            <CollegeHubPage
              state={career}
              onRunConfTourneys={() => commitCareerUpdate(runConferenceTournamentsAction(career))}
              onAdvanceMarchMadness={(full) => commitCareerUpdate(advanceMarchMadnessAction(career, full))}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
            />
          )}

          {tab === 'nba' && (
            <NBAHubPage
              state={career}
              onAdvanceNBAPlayoffs={(full) => commitCareerUpdate(advanceNBAPlayoffsAction(career, full))}
              onRequestTrade={(destId) => commitCareerUpdate(requestTradeAction(career, destId))}
              onSignFreeAgentOffer={(offerId) =>
                commitCareerUpdate(signFreeAgentOfferAction(career, offerId), 'dashboard')
              }
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
            />
          )}

          {tab === 'stats' && (
            <StatsAndSchedulePage
              state={career}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
            />
          )}

          {tab === 'awards' && (
            <AwardsHistoryPage
              state={career}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
              onRetire={() => commitCareerUpdate(retireMyPlayerAction(career))}
            />
          )}

          {tab === 'settings' && (
            <SettingsAndDataPage
              state={career}
              settings={career.settings}
              defaultTab="settings"
              onUpdateSettings={handleUpdateSettings}
              onManualSave={() => void saveCareerToSlot(career)}
              onRestoreBackup={async () => {
                const restored = await restoreBackupSlot(career.slotId);
                if (!restored) return false;
                setCareer(restored);
                return true;
              }}
              onImportSave={(json) => handleImportSaveToSlot(json, career.slotId)}
              onReturnToMenu={() => void handleReturnToMenu()}
            />
          )}
        </main>
      </div>

      {/* MODALS */}
      {activeBoxScoreId && career.boxScores[activeBoxScoreId] && (
        <BoxScoreModal
          box={career.boxScores[activeBoxScoreId]}
          state={career}
          onClose={() => setActiveBoxScoreId(null)}
          onSelectPlayer={(pid) => {
            setActiveBoxScoreId(null);
            setActivePlayerId(pid);
          }}
          onSelectTeam={(teamId, league) => {
            setActiveBoxScoreId(null);
            setActiveTeamModal({ teamId, league });
          }}
        />
      )}

      {activePlayerId && career.players[activePlayerId] && (
        <PlayerProfileModal
          player={career.players[activePlayerId]}
          state={career}
          onClose={() => setActivePlayerId(null)}
          onSelectPlayer={(pid) => setActivePlayerId(pid)}
          onSelectTeam={(teamId, league) => {
            setActivePlayerId(null);
            setActiveTeamModal({ teamId, league });
          }}
        />
      )}

      {activeTeamModal && (
        <TeamProfileModal
          teamId={activeTeamModal.teamId}
          league={activeTeamModal.league}
          state={career}
          onClose={() => setActiveTeamModal(null)}
          onSelectPlayer={(pid) => {
            setActiveTeamModal(null);
            setActivePlayerId(pid);
          }}
          onSelectBoxScore={(boxId) => {
            setActiveTeamModal(null);
            setActiveBoxScoreId(boxId);
          }}
        />
      )}
    </div>
  );
}

export default App;
