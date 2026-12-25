import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  Database,
  Flame,
  FlaskConical,
  Globe,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  Play,
  School,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trophy,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { BasketballEncyclopediaModal } from './components/common/BasketballEncyclopediaModal';
import { BoxScoreModal } from './components/common/BoxScoreModal';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { TeamLogo } from './components/common/TeamLogo';
import { DraftClassStudio } from './components/draft/DraftClassStudio';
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
import { RoleConflictResolutionChoice } from './engine/player/personalityEngine';
import { TendencyKey } from './engine/player/tendenciesEngine';
import {
  acceptUndraftedOfferAction,
  addCustomFictionalPlayer,
  advanceHSPlayoffsAction,
  advanceIntlPlayoffsAction,
  advanceMarchMadnessAction,
  advanceNBAPlayoffsAction,
  applyCustomPackageAction,
  beginCollegeSeasonFromCommitment,
  CharacterCreationInput,
  commitPlayedUserGame,
  commitToCollege,
  commitTransferAndStartNextCollegeSeason,
  continueInternationalCareerAction,
  createCareerFromCharacter,
  createDemoAutostartCareer,
  declareForNBADraftAction,
  declareForNBADraftFromIntlAction,
  ensureGlobalWorldLoaded,
  enterDraftRoomAction,
  enterTransferPortalAction,
  finishDraftAndBeginNBASeason,
  graduateHSToCollegeRecruitingAction,
  isCheatSandboxCareer,
  prepareNextUserGame,
  recomputeMyPlayerDerived,
  requestTradeAction,
  resolveMyPlayerRoleConflictAction,
  retireMyPlayerAction,
  returnToCollegeAction,
  returnToHighSchoolAction,
  runConferenceTournamentsAction,
  runMyPlayerOffseasonCampAction,
  runMyPlayerTrainingDrillAction,
  setAllMyPlayerAttributes,
  setTeamLineupOverride,
  setWeeklyTrainingPlanAction,
  signFreeAgentOfferAction,
  signWithInternationalClubAction,
  simDraftPicksAction,
  simulateDays,
  simulateRemainingRegularSeason,
  simulateUntilNextUserGame,
  startNextSeason,
  toggleOverdriveMode,
  updateCheatTendencyAction,
  updateDraftPrepAction,
  updateTendencyGoalsAction,
  upgradeMyPlayerAttribute,
  withdrawFromDraftAction,
} from './engine/season-management/careerManager';
import { AnalyticsAndSandboxPage } from './pages/Analytics/AnalyticsAndSandboxPage';
import { AwardsHistoryPage } from './pages/Awards/AwardsHistoryPage';
import { CareerLifePage } from './pages/CareerLife/CareerLifePage';
import { CharacterCreationPage } from './pages/CharacterCreation/CharacterCreationPage';
import { CollegeHubPage } from './pages/College/CollegeHubPage';
import { CareerDashboardPage } from './pages/Dashboard/CareerDashboardPage';
import { DataCoveragePage } from './pages/DataCoverage/DataCoveragePage';
import { DraftPage } from './pages/Draft/DraftPage';
import { GameDayPage } from './pages/GameDay/GameDayPage';
import { HighSchoolHubPage } from './pages/HighSchool/HighSchoolHubPage';
import { InternationalHubPage } from './pages/International/InternationalHubPage';
import { MainMenuPage } from './pages/MainMenu/MainMenuPage';
import { MyPlayerPage } from './pages/MyPlayer/MyPlayerPage';
import { NBAHubPage } from './pages/NBA/NBAHubPage';
import { RecruitingPage } from './pages/Recruiting/RecruitingPage';
import { SettingsAndDataPage } from './pages/Settings/SettingsAndDataPage';
import { SimulationLabPage } from './pages/SimLab/SimulationLabPage';
import { StatsAndSchedulePage } from './pages/Statistics/StatsAndSchedulePage';
import { FranchiseSetupPage } from './pages/Franchise/FranchiseSetupPage';
import { FranchiseShellPage } from './pages/Franchise/FranchiseShellPage';
import { UniverseHubPage } from './pages/Universe/UniverseHubPage';
import { UniverseTabId } from './types/universe';
import { createFranchiseSave } from './engine/franchise/franchiseInitializer';
import {
  deleteFranchiseSlot,
  listFranchiseSaveSlots,
  loadFranchiseFromSlot,
  parseImportedFranchiseJson,
  saveFranchiseToSlot,
} from './services/saves/franchiseSaveManager';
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
  LeagueType,
  PersonalPriorityId,
  PlayerAttributes,
  RealismPresetId,
  SaveSlotMeta,
  ScheduledGame,
  TrainingCategory,
  TrainingIntensityPlan,
} from './types/basketball';
import { FranchiseSaveSlotMeta, FranchiseState } from './types/franchise';
import { CourtLegacyWorldState } from './types/world';
import { ConnectedWorldBar } from './components/world/ConnectedWorldBar';
import { WorldInboxDrawer } from './components/world/WorldInboxDrawer';
import {
  UnifiedUniverseLaunchConfig,
  UnifiedUniverseSetupModal,
} from './pages/World/UnifiedUniverseSetupModal';
import { WorldKernel } from './engine/world/worldKernel';
import {
  deleteUnifiedWorld,
  listUnifiedWorlds,
  loadUnifiedWorld,
  loadWorldBranchSnapshot,
  saveUnifiedWorld,
  UnifiedWorldSummaryMeta,
} from './services/saves/worldSaveManager';

const WorldIntegrityStudioPage = lazy(() =>
  import('./pages/World/WorldIntegrityStudioPage').then((m) => ({
    default: m.WorldIntegrityStudioPage,
  })),
);

type AppView =
  | 'menu'
  | 'creation'
  | 'career'
  | 'datasources_standalone'
  | 'franchise_setup'
  | 'franchise'
  | 'universe'
  | 'simlab'
  | 'world_integrity';
type CareerTab =
  | 'dashboard'
  | 'gameday'
  | 'careerlife'
  | 'myplayer'
  | 'draftclasses'
  | 'analytics'
  | 'recruiting'
  | 'draft'
  | 'highschool'
  | 'college'
  | 'international'
  | 'nba'
  | 'coverage'
  | 'stats'
  | 'awards'
  | 'simlab'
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
  const [franchiseSlots, setFranchiseSlots] = useState<FranchiseSaveSlotMeta[]>([
    { slotId: 1, exists: false },
    { slotId: 2, exists: false },
    { slotId: 3, exists: false },
    { slotId: 4, exists: false },
  ]);
  const [activeFranchiseSlotId, setActiveFranchiseSlotId] = useState<number>(1);
  const [franchise, setFranchise] = useState<FranchiseState | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadLocalSettings());
  const [career, setCareer] = useState<CareerState | null>(null);
  const [tab, setTab] = useState<CareerTab>('dashboard');
  const [universeInitialTab, setUniverseInitialTab] = useState<UniverseTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [queuedGame, setQueuedGame] = useState<ScheduledGame | null>(null);

  // Global inspection modals
  const [activeBoxScoreId, setActiveBoxScoreId] = useState<string | null>(null);
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [activeTeamModal, setActiveTeamModal] = useState<{
    teamId: string;
    league: LeagueType;
  } | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [encyclopediaOpen, setEncyclopediaOpen] = useState(false);

  // Unified Basketball World (Part 11)
  const [activeWorld, setActiveWorld] = useState<CourtLegacyWorldState | null>(null);
  const [savedWorlds, setSavedWorlds] = useState<UnifiedWorldSummaryMeta[]>([]);
  const [universeSetupOpen, setUniverseSetupOpen] = useState(false);
  const [worldInboxOpen, setWorldInboxOpen] = useState(false);
  const [worldSaveStatus, setWorldSaveStatus] = useState<'Saved' | 'Saving' | 'Needs Attention'>('Saved');

  // Cmd/Ctrl + K opens Global Search & Compare inside career view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (view === 'career' && career) {
          e.preventDefault();
          setGlobalSearchOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, career]);

  const refreshSlots = useCallback(async () => {
    const [loadedCareers, loadedFranchises, loadedWorlds] = await Promise.all([
      listSaveSlots(4),
      listFranchiseSaveSlots(4),
      listUnifiedWorlds(),
    ]);
    setSlots(loadedCareers);
    setFranchiseSlots(loadedFranchises);
    setSavedWorlds(loadedWorlds);
  }, []);

  const persistWorld = useCallback(async (nextWorld: CourtLegacyWorldState) => {
    setActiveWorld(nextWorld);
    setWorldSaveStatus('Saving');
    const res = await saveUnifiedWorld(nextWorld);
    setWorldSaveStatus(res.ok ? 'Saved' : 'Needs Attention');
    const updatedList = await listUnifiedWorlds();
    setSavedWorlds(updatedList);
  }, []);

  const buildConnectedDemoWorld = useCallback((name = '2025–26 Connected Basketball World') => {
    const demoCareer = createDemoAutostartCareer();
    const demoFranchise = createFranchiseSave({
      slotId: 1,
      saveName: 'Boston Celtics Franchise',
      managerName: 'Alex Vance',
      mode: 'NBA_FRANCHISE',
      role: 'FULL_CONTROL',
      scenario: 'START_TODAY',
      activeLeague: 'NBA',
      teamId: 'nba_bos',
      difficulty: 'Standard',
      philosophy: 'Win Now',
      strictSalaryCap: true,
      strictRosterRules: true,
      injuriesEnabled: true,
      scoutingFogOfWar: true,
    });
    const world = WorldKernel.createUniverse({
      name,
      profileType: 'CONNECTED_UNIVERSE',
      startDate: demoCareer.currentDate,
      seasonLabel: demoCareer.seasonLabel,
    });
    WorldKernel.attachCareer(world, demoCareer);
    WorldKernel.attachFranchise(world, demoFranchise);
    WorldKernel.syncCareerAndFranchise(world);
    WorldKernel.appendEvent(world, {
      eventType: 'PLAYER_CREATED',
      effectiveDate: world.worldClock.currentDate,
      sourceSystem: 'WORLD_KERNEL',
      actorIds: [demoCareer.myPlayer.playerId, demoFranchise.controlledTeamId],
      competitionId: 'comp_nba_2025_26',
      idempotencyKey: `world_init_${world.metadata.universeId}`,
      headline: `${name} initialized`,
      body: `Connected MyPLAYER (${demoCareer.players[demoCareer.myPlayer.playerId]?.firstName ?? 'Player'}) and NBA Franchise (${demoFranchise.saveName}) on a shared canonical timeline.`,
      inboxCategory: 'MILESTONE',
    });
    return world;
  }, []);

  useEffect(() => {
    void refreshSlots();

    // Support ?autostart=1, ?franchise=1, or ?world_integrity=1 for instant demo/automated verification
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('world_integrity') === '1') {
        const demoWorld = buildConnectedDemoWorld('Connected Basketball Integrity Demo');
        setActiveWorld(demoWorld);
        if (demoWorld.attachedCareer) setCareer(demoWorld.attachedCareer);
        if (demoWorld.attachedFranchise) setFranchise(demoWorld.attachedFranchise);
        setView('world_integrity');
      } else if (params.get('autostart') === '1') {
        const demo = createDemoAutostartCareer();
        setCareer(demo);
        setActiveSlotId(demo.slotId);
        setTab('dashboard');
        setView('career');
      } else if (params.get('franchise') === '1') {
        const demoFranchise = createFranchiseSave({
          slotId: 1,
          saveName: 'Boston Celtics Franchise',
          managerName: 'Alex Vance',
          mode: 'NBA_FRANCHISE',
          role: 'FULL_CONTROL',
          scenario: 'START_TODAY',
          activeLeague: 'NBA',
          teamId: 'nba_bos',
          difficulty: 'Standard',
          philosophy: 'Win Now',
          strictSalaryCap: true,
          strictRosterRules: true,
          injuriesEnabled: true,
          scoutingFogOfWar: true,
        });
        setFranchise(demoFranchise);
        setActiveFranchiseSlotId(1);
        setView('franchise');
      } else if (params.get('franchise_setup') === '1') {
        setActiveFranchiseSlotId(1);
        setView('franchise_setup');
      } else if (params.get('universe') === '1') {
        const uTab = params.get('tab') as UniverseTabId | null;
        if (uTab) setUniverseInitialTab(uTab);
        setView('universe');
      } else if (params.get('pathways') === '1') {
        setUniverseInitialTab('pathways');
        setView('universe');
      } else if (params.get('simlab') === '1') {
        setView('simlab');
      }
    }
  }, [refreshSlots, buildConnectedDemoWorld]);

  const commitCareerUpdate = useCallback(
    (next: CareerState, targetTab?: CareerTab) => {
      setCareer(next);
      if (targetTab) setTab(targetTab);
      if (activeWorld) {
        const nextWorld = structuredClone(activeWorld);
        nextWorld.attachedCareer = next;
        nextWorld.worldClock.currentDate = next.currentDate || nextWorld.worldClock.currentDate;
        WorldKernel.syncCareerAndFranchise(nextWorld);
        if (nextWorld.attachedFranchise) setFranchise(nextWorld.attachedFranchise);
        void persistWorld(nextWorld);
      } else if (next.settings.autoSave) {
        void saveCareerToSlot(next);
      }
    },
    [activeWorld, persistWorld],
  );

  const handleStartNewCareer = (slotId: number) => {
    setActiveWorld(null);
    setActiveSlotId(slotId);
    setView('creation');
  };

  const handleLoadSlot = async (slotId: number) => {
    const rawLoaded = await loadCareerFromSlot(slotId);
    if (!rawLoaded) return;
    const loaded = ensureGlobalWorldLoaded(rawLoaded);
    setActiveWorld(null);
    setCareer(loaded);
    setActiveSlotId(slotId);
    if (loaded.stage === 'RECRUITING' || loaded.stage === 'COMMITMENT' || loaded.stage === 'TRANSFER_PORTAL') {
      setTab('recruiting');
    } else if (
      loaded.stage === 'NBA_DRAFT_PREP' ||
      loaded.stage === 'NBA_DRAFT' ||
      loaded.stage === 'UNDRAFTED_OUTCOME'
    ) {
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
    const imported: CareerState = ensureGlobalWorldLoaded({ ...parsed.state, slotId });
    void saveCareerToSlot(imported).then(() => refreshSlots());
    setCareer(imported);
    setActiveSlotId(slotId);
    setTab('dashboard');
    setView('career');
    return null;
  };

  const handleCompleteCreation = (input: CharacterCreationInput) => {
    const created = createCareerFromCharacter(activeSlotId, input, settings);
    const initialTab: CareerTab =
      created.stage === 'RECRUITING' || created.stage === 'COMMITMENT' ? 'recruiting' : 'dashboard';
    commitCareerUpdate(created, initialTab);
    setView('career');
  };

  const handleReturnToMenu = async () => {
    if (activeWorld) {
      await persistWorld(activeWorld);
    } else if (career && career.settings.autoSave) {
      await saveCareerToSlot(career);
    }
    await refreshSlots();
    setView('menu');
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    const lockedStandard = Boolean(career && !isCheatSandboxCareer(career));
    const sanitized: GameSettings = lockedStandard
      ? {
          ...nextSettings,
          overdriveAttributes: false,
          sandboxDirectSchoolPick: false,
          sandboxManualRole: false,
          careerPreset: nextSettings.careerPreset === 'Sandbox' ? 'Balanced Career' : nextSettings.careerPreset,
        }
      : nextSettings;
    setSettings(sanitized);
    saveLocalSettings(sanitized);
    if (career) {
      const updated: CareerState = {
        ...career,
        settings: sanitized,
        myPlayer: { ...career.myPlayer, overdriveEnabled: lockedStandard ? false : sanitized.overdriveAttributes },
      };
      commitCareerUpdate(updated);
    }
  };

  const handleSetManualRole = (role: string | null) => {
    if (!career || !isCheatSandboxCareer(career)) return;
    const next = structuredClone(career);
    next.myPlayer.manualRoleOverride = role;
    recomputeMyPlayerDerived(next);
    commitCareerUpdate(next);
  };

  const handleSetPersonalPriority = (priority: PersonalPriorityId) => {
    if (!career) return;
    const next = structuredClone(career);
    next.personalPriorities = [priority];
    commitCareerUpdate(next);
  };

  const handleSelectRealismPreset = (preset: RealismPresetId) => {
    const lockedStandard = Boolean(career && !isCheatSandboxCareer(career));
    const effectivePreset: RealismPresetId = lockedStandard && preset === 'SANDBOX' ? 'HISTORICAL_SIMULATION' : preset;
    const nextTimeline = effectivePreset === 'SANDBOX' ? 'ALTERNATE_UNIVERSE' : 'HISTORICAL_ACCURACY';
    const nextSettings: GameSettings = {
      ...settings,
      realismPreset: effectivePreset,
      timelineMode: nextTimeline,
      overdriveAttributes: lockedStandard ? false : effectivePreset === 'SANDBOX' ? true : settings.overdriveAttributes,
    };
    handleUpdateSettings(nextSettings);
  };

  const handleOpenGameDay = () => {
    if (!career) return;
    const { state: prepared, game } = prepareNextUserGame(career);
    setQueuedGame(game);
    commitCareerUpdate(prepared, 'gameday');
  };

  const commitFranchiseUpdate = useCallback(
    (next: FranchiseState) => {
      setFranchise(next);
      if (activeWorld) {
        const nextWorld = structuredClone(activeWorld);
        nextWorld.attachedFranchise = next;
        WorldKernel.syncCareerAndFranchise(nextWorld);
        if (nextWorld.attachedCareer) setCareer(nextWorld.attachedCareer);
        void persistWorld(nextWorld);
      } else if (settings.autoSave) {
        void saveFranchiseToSlot(next);
      }
    },
    [activeWorld, persistWorld, settings.autoSave],
  );

  const handleStartNewFranchise = (slotId: number) => {
    setActiveWorld(null);
    setActiveFranchiseSlotId(slotId);
    setView('franchise_setup');
  };

  const handleLoadFranchiseSlot = async (slotId: number) => {
    const loaded = await loadFranchiseFromSlot(slotId);
    if (!loaded) return;
    setActiveWorld(null);
    setFranchise(loaded);
    setActiveFranchiseSlotId(slotId);
    setView('franchise');
  };

  const handleDeleteFranchiseSlot = async (slotId: number) => {
    await deleteFranchiseSlot(slotId);
    await refreshSlots();
  };

  const handleImportFranchiseToSlot = (jsonText: string, slotId: number): string | null => {
    const parsed = parseImportedFranchiseJson(jsonText);
    if (parsed.error || !parsed.state) return parsed.error ?? 'Invalid franchise save file.';
    const imported: FranchiseState = { ...parsed.state, slotId };
    void saveFranchiseToSlot(imported).then(() => refreshSlots());
    setActiveWorld(null);
    setFranchise(imported);
    setActiveFranchiseSlotId(slotId);
    setView('franchise');
    return null;
  };

  const handleFranchiseCreated = (created: FranchiseState) => {
    setFranchise(created);
    setActiveFranchiseSlotId(created.slotId);
    void saveFranchiseToSlot(created).then(() => refreshSlots());
    setView('franchise');
  };

  const handleReturnFromFranchise = async () => {
    if (activeWorld) {
      await persistWorld(activeWorld);
    } else if (franchise) {
      await saveFranchiseToSlot(franchise);
    }
    await refreshSlots();
    setView('menu');
  };

  // UNIFIED BASKETBALL WORLD HANDLERS (PART 11)
  const handleLaunchUnifiedUniverse = async (config: UnifiedUniverseLaunchConfig) => {
    let world = WorldKernel.createUniverse({
      name: config.universeName,
      profileType: config.profileType,
    });

    // Attach or create MyPLAYER Career
    if (config.attachCareerSlotId !== null) {
      const rawCareer = await loadCareerFromSlot(config.attachCareerSlotId);
      if (rawCareer) {
        const hydrated = ensureGlobalWorldLoaded(rawCareer);
        const mig = WorldKernel.migrateLegacySave(
          world,
          { type: 'CAREER', slotId: String(config.attachCareerSlotId), data: hydrated },
          {
            importAsCopy: config.importAsCopy,
            conflictPolicy: config.conflictPolicy,
          },
        );
        if (mig.success) world = mig.world;
      }
    } else if (config.profileType !== 'FRANCHISE_UNIVERSE') {
      const freshCareer = createDemoAutostartCareer();
      WorldKernel.attachCareer(world, freshCareer);
    }

    // Attach or create NBA Franchise
    if (config.attachFranchiseSlotId !== null) {
      const rawFranchise = await loadFranchiseFromSlot(config.attachFranchiseSlotId);
      if (rawFranchise) {
        const mig = WorldKernel.migrateLegacySave(
          world,
          { type: 'FRANCHISE', slotId: String(config.attachFranchiseSlotId), data: rawFranchise },
          {
            importAsCopy: config.importAsCopy,
            conflictPolicy: config.conflictPolicy,
          },
        );
        if (mig.success) world = mig.world;
      }
    } else if (config.profileType !== 'CAREER_FOCUSED') {
      const freshFranchise = createFranchiseSave({
        slotId: 1,
        saveName: `${config.universeName} · Celtics GM`,
        managerName: 'Alex Vance',
        mode: 'NBA_FRANCHISE',
        role: 'FULL_CONTROL',
        scenario: 'START_TODAY',
        activeLeague: 'NBA',
        teamId: 'nba_bos',
        difficulty: 'Standard',
        philosophy: 'Win Now',
        strictSalaryCap: true,
        strictRosterRules: true,
        injuriesEnabled: true,
        scoutingFogOfWar: true,
      });
      WorldKernel.attachFranchise(world, freshFranchise);
    }

    WorldKernel.syncCareerAndFranchise(world);
    WorldKernel.appendEvent(world, {
      eventType: 'PLAYER_CREATED',
      effectiveDate: world.worldClock.currentDate,
      sourceSystem: 'WORLD_KERNEL',
      actorIds: [
        ...(world.attachedCareer ? [world.attachedCareer.myPlayer.playerId] : []),
        ...(world.attachedFranchise ? [world.attachedFranchise.controlledTeamId] : []),
      ],
      competitionId: 'comp_nba_2025_26',
      idempotencyKey: `world_launch_${world.metadata.universeId}`,
      headline: `${world.metadata.name} launched`,
      body: `Connected Basketball Universe active on branch "${world.activeBranchId}" (${Object.keys(world.entities).length} canonical entities linked).`,
      inboxCategory: 'MILESTONE',
    });

    await persistWorld(world);
    if (world.attachedCareer) {
      setCareer(world.attachedCareer);
      setActiveSlotId(world.attachedCareer.slotId);
    }
    if (world.attachedFranchise) {
      setFranchise(world.attachedFranchise);
      setActiveFranchiseSlotId(world.attachedFranchise.slotId);
    }
    setUniverseSetupOpen(false);
    setTab('dashboard');
    if (config.profileType === 'FRANCHISE_UNIVERSE' && world.attachedFranchise) {
      setView('franchise');
    } else if (world.attachedCareer) {
      setView('career');
    } else if (world.attachedFranchise) {
      setView('franchise');
    } else {
      setView('world_integrity');
    }
  };

  const handleLoadUnifiedWorld = async (universeId: string) => {
    const loaded = await loadUnifiedWorld(universeId);
    if (!loaded) return;
    setActiveWorld(loaded);
    if (loaded.attachedCareer) {
      setCareer(loaded.attachedCareer);
      setActiveSlotId(loaded.attachedCareer.slotId);
    }
    if (loaded.attachedFranchise) {
      setFranchise(loaded.attachedFranchise);
      setActiveFranchiseSlotId(loaded.attachedFranchise.slotId);
    }
    setTab('dashboard');
    if (loaded.attachedCareer) {
      setView('career');
    } else if (loaded.attachedFranchise) {
      setView('franchise');
    } else {
      setView('world_integrity');
    }
  };

  const handleDeleteUnifiedWorld = async (universeId: string) => {
    await deleteUnifiedWorld(universeId);
    if (activeWorld?.metadata.universeId === universeId) {
      setActiveWorld(null);
    }
    await refreshSlots();
  };

  const handleSwitchWorldView = (target: 'career' | 'franchise' | 'universe' | 'world_integrity') => {
    if (target === 'career' && activeWorld?.attachedCareer) {
      setCareer(activeWorld.attachedCareer);
      setView('career');
    } else if (target === 'franchise' && activeWorld?.attachedFranchise) {
      setFranchise(activeWorld.attachedFranchise);
      setView('franchise');
    } else if (target === 'universe') {
      setUniverseInitialTab('overview');
      setView('universe');
    } else if (target === 'world_integrity') {
      setView('world_integrity');
    }
  };

  const handleAdvanceWorldDay = () => {
    if (!activeWorld) return;
    const cloned = structuredClone(activeWorld);
    WorldKernel.advanceDay(cloned);
    if (cloned.attachedCareer) setCareer(cloned.attachedCareer);
    if (cloned.attachedFranchise) setFranchise(cloned.attachedFranchise);
    void persistWorld(cloned);
  };

  const handleUpdateWorld = (next: CourtLegacyWorldState) => {
    if (next.attachedCareer) setCareer(next.attachedCareer);
    if (next.attachedFranchise) setFranchise(next.attachedFranchise);
    void persistWorld(next);
  };

  const handleForkWorldBranch = async (branchName: string, description: string) => {
    if (!activeWorld) return;
    // Save current branch snapshot first so switching back restores the exact pre-fork state
    await saveUnifiedWorld(activeWorld);
    const { forkedWorld } = WorldKernel.forkBranch(activeWorld, branchName, description);
    if (forkedWorld.attachedCareer) setCareer(forkedWorld.attachedCareer);
    if (forkedWorld.attachedFranchise) setFranchise(forkedWorld.attachedFranchise);
    await persistWorld(forkedWorld);
  };

  const handleSwitchWorldBranch = async (branchId: string) => {
    if (!activeWorld || branchId === activeWorld.activeBranchId) return;
    await saveUnifiedWorld(activeWorld);
    const loadedBranch = await loadWorldBranchSnapshot(activeWorld.metadata.universeId, branchId);
    if (loadedBranch) {
      // Ensure branch registry stays up to date across branches
      loadedBranch.branches = { ...loadedBranch.branches, ...activeWorld.branches };
      setActiveWorld(loadedBranch);
      if (loadedBranch.attachedCareer) setCareer(loadedBranch.attachedCareer);
      if (loadedBranch.attachedFranchise) setFranchise(loadedBranch.attachedFranchise);
    } else {
      const cloned = structuredClone(activeWorld);
      cloned.activeBranchId = branchId;
      await persistWorld(cloned);
    }
  };

  const handleMarkInboxAllRead = () => {
    if (!activeWorld) return;
    const cloned = structuredClone(activeWorld);
    for (const item of cloned.inbox) item.read = true;
    void persistWorld(cloned);
  };

  const handleResolveInboxAction = (inboxId: string, actionLabel: string) => {
    if (!activeWorld) return;
    const cloned = structuredClone(activeWorld);
    const item = cloned.inbox.find((i) => i.inboxId === inboxId);
    if (item) {
      item.read = true;
      item.resolved = true;
      item.resolutionNote = `Resolved: ${actionLabel} on ${cloned.worldClock.currentDate}`;
    }
    void persistWorld(cloned);
  };

  // MAIN MENU
  if (view === 'menu') {
    return (
      <>
        <MainMenuPage
          slots={slots}
          franchiseSlots={franchiseSlots}
          unifiedWorlds={savedWorlds}
          onStartNewCareer={handleStartNewCareer}
          onLoadSlot={(slotId) => void handleLoadSlot(slotId)}
          onDeleteSlot={(slotId) => void handleDeleteSlot(slotId)}
          onImportSave={handleImportSaveToSlot}
          onStartNewFranchise={handleStartNewFranchise}
          onLoadFranchiseSlot={(slotId) => void handleLoadFranchiseSlot(slotId)}
          onDeleteFranchiseSlot={(slotId) => void handleDeleteFranchiseSlot(slotId)}
          onImportFranchiseSave={handleImportFranchiseToSlot}
          onOpenUnifiedUniverseSetup={() => setUniverseSetupOpen(true)}
          onLoadUnifiedWorld={(id) => void handleLoadUnifiedWorld(id)}
          onDeleteUnifiedWorld={(id) => void handleDeleteUnifiedWorld(id)}
          onOpenLivingUniverse={() => {
            setActiveWorld(null);
            setUniverseInitialTab('overview');
            setView('universe');
          }}
          onOpenPathways={() => {
            setActiveWorld(null);
            setUniverseInitialTab('pathways');
            setView('universe');
          }}
          onOpenDataSources={() => setView('datasources_standalone')}
          onOpenSimLab={() => setView('simlab')}
        />
        <UnifiedUniverseSetupModal
          open={universeSetupOpen}
          careerSlots={slots}
          franchiseSlots={franchiseSlots}
          onClose={() => setUniverseSetupOpen(false)}
          onLaunchUniverse={(cfg) => void handleLaunchUnifiedUniverse(cfg)}
        />
      </>
    );
  }

  // WORLD INTEGRITY & SYNCHRONIZATION STUDIO (PART 11)
  if (view === 'world_integrity' && activeWorld) {
    return (
      <div className="min-h-screen bg-[#090B10] flex flex-col">
        <ConnectedWorldBar
          world={activeWorld}
          activeView="world_integrity"
          saveStatus={worldSaveStatus}
          onSwitchView={handleSwitchWorldView}
          onOpenInbox={() => setWorldInboxOpen(true)}
          onAdvanceWorldDay={handleAdvanceWorldDay}
        />
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-400">
              Loading World Integrity &amp; Synchronization Studio...
            </div>
          }
        >
          <WorldIntegrityStudioPage
            world={activeWorld}
            onUpdateWorld={handleUpdateWorld}
            onForkBranch={(name, desc) => void handleForkWorldBranch(name, desc)}
            onSwitchBranch={(bid) => void handleSwitchWorldBranch(bid)}
            onOpenSimLab={() => setView('simlab')}
            onReturnToMenu={() => void handleReturnToMenu()}
          />
        </Suspense>
        <WorldInboxDrawer
          open={worldInboxOpen}
          world={activeWorld}
          onClose={() => setWorldInboxOpen(false)}
          onMarkAllRead={handleMarkInboxAllRead}
          onResolveInboxAction={handleResolveInboxAction}
        />
      </div>
    );
  }

  // BASKETBALL SIMULATION LAB (STANDALONE)
  if (view === 'simlab') {
    return (
      <SimulationLabPage
        onBack={() => setView(activeWorld ? 'world_integrity' : 'menu')}
      />
    );
  }

  // LIVING BASKETBALL UNIVERSE HUB (PART 5)
  if (view === 'universe') {
    return (
      <div className="min-h-screen bg-[#090B10] flex flex-col">
        {activeWorld && (
          <ConnectedWorldBar
            world={activeWorld}
            activeView="universe"
            saveStatus={worldSaveStatus}
            onSwitchView={handleSwitchWorldView}
            onOpenInbox={() => setWorldInboxOpen(true)}
            onAdvanceWorldDay={handleAdvanceWorldDay}
          />
        )}
        <UniverseHubPage
          initialTab={universeInitialTab}
          onReturnToMenu={() => void handleReturnToMenu()}
        />
        {activeWorld && (
          <WorldInboxDrawer
            open={worldInboxOpen}
            world={activeWorld}
            onClose={() => setWorldInboxOpen(false)}
            onMarkAllRead={handleMarkInboxAllRead}
            onResolveInboxAction={handleResolveInboxAction}
          />
        )}
      </div>
    );
  }

  // FRANCHISE SETUP
  if (view === 'franchise_setup') {
    return (
      <FranchiseSetupPage
        slotId={activeFranchiseSlotId}
        onCancel={() => setView('menu')}
        onCreated={handleFranchiseCreated}
      />
    );
  }

  // FRANCHISE / GM / COACHING OPERATIONS SHELL
  if (view === 'franchise' && franchise) {
    return (
      <div className="min-h-screen bg-[#090B10] flex flex-col">
        {activeWorld && (
          <ConnectedWorldBar
            world={activeWorld}
            activeView="franchise"
            saveStatus={worldSaveStatus}
            onSwitchView={handleSwitchWorldView}
            onOpenInbox={() => setWorldInboxOpen(true)}
            onAdvanceWorldDay={handleAdvanceWorldDay}
          />
        )}
        <FranchiseShellPage
          state={franchise}
          onUpdateState={commitFranchiseUpdate}
          onSaveNow={async (next) => {
            const target = next ?? franchise;
            if (activeWorld) {
              const nextWorld = structuredClone(activeWorld);
              nextWorld.attachedFranchise = target;
              WorldKernel.syncCareerAndFranchise(nextWorld);
              await persistWorld(nextWorld);
            } else {
              await saveFranchiseToSlot(target);
              await refreshSlots();
            }
          }}
          onReturnToMenu={() => void handleReturnFromFranchise()}
        />
        {activeWorld && (
          <WorldInboxDrawer
            open={worldInboxOpen}
            world={activeWorld}
            onClose={() => setWorldInboxOpen(false)}
            onMarkAllRead={handleMarkInboxAllRead}
            onResolveInboxAction={handleResolveInboxAction}
          />
        )}
      </div>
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
          onOpenSimLab={() => setView('simlab')}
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
      : user?.league === 'HS'
      ? career.highSchoolTeams?.[user.teamId]
      : user?.league === 'INTL'
      ? career.intlClubs?.[user.teamId]
      : user?.teamId !== 'uncommitted'
      ? career.collegeTeams[user.teamId]
      : undefined;
  const activeTeamLogo =
    activeTeam && 'logoUrl' in activeTeam
      ? activeTeam.logoUrl
      : activeTeam && 'logoMeta' in activeTeam
      ? activeTeam.logoMeta.logoUrl ?? undefined
      : undefined;
  const activeTeamName =
    user?.league === 'NBA'
      ? career.nbaTeams[user.teamId]?.fullName ?? 'Free Agent'
      : user?.league === 'HS'
      ? career.highSchoolTeams?.[user.teamId]?.commonName ?? 'High School'
      : user?.league === 'INTL'
      ? career.intlClubs?.[user.teamId]?.shortName ?? 'International Club'
      : career.collegeTeams[user.teamId]?.commonName ?? 'Uncommitted';

  const showRecruitingNav =
    career.stage === 'RECRUITING' ||
    career.stage === 'COMMITMENT' ||
    career.stage === 'TRANSFER_PORTAL';
  const showDraftNav =
    career.stage === 'NBA_DRAFT_PREP' ||
    career.stage === 'NBA_DRAFT' ||
    career.stage === 'UNDRAFTED_OUTCOME';
  const cheatSandbox = isCheatSandboxCareer(career);

  const navItems: { id: CareerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(showRecruitingNav ? [{ id: 'recruiting' as const, label: career.stage === 'TRANSFER_PORTAL' ? 'Transfer Portal' : 'Recruiting', icon: Sparkles }] : []),
    ...(showDraftNav
      ? [
          {
            id: 'draft' as const,
            label: career.stage === 'UNDRAFTED_OUTCOME' ? 'Undrafted Pathways' : 'NBA Draft Room',
            icon: UserCheck,
          },
        ]
      : []),
    { id: 'dashboard', label: 'Career Home', icon: LayoutDashboard },
    { id: 'gameday', label: 'Game Day Hub', icon: Zap },
    { id: 'careerlife', label: 'Career Life', icon: Flame },
    { id: 'myplayer', label: cheatSandbox ? 'MyPlayer (Sandbox)' : 'MyPlayer & Dev', icon: Sliders },
    { id: 'draftclasses', label: 'Draft Classes', icon: UserCheck },
    { id: 'analytics', label: 'Analytics & Search', icon: BarChart3 },
    { id: 'highschool', label: 'High School (50 States)', icon: School },
    { id: 'college', label: 'NCAA Division I', icon: GraduationCap },
    { id: 'international', label: 'International Pro', icon: Globe },
    { id: 'nba', label: 'NBA League', icon: Trophy },
    { id: 'stats', label: 'Schedule & Leaders', icon: Calendar },
    { id: 'awards', label: 'Awards & History', icon: Award },
    { id: 'coverage', label: 'Data Coverage Audit', icon: ShieldCheck },
    { id: 'simlab', label: 'Simulation Lab', icon: FlaskConical },
    { id: 'settings', label: 'Data & Settings', icon: Database },
  ];

  const stageLabelMap: Record<CareerState['stage'], string> = {
    CREATION: 'Creation',
    HS_SEASON: 'HS Regular Season',
    HS_STATE_PLAYOFFS: 'HS State Playoffs',
    HS_OFFSEASON: 'HS Offseason',
    RECRUITING: 'Recruiting',
    COMMITMENT: 'Commitment',
    COLLEGE_SEASON: 'NCAA Regular Season',
    COLLEGE_CONF_TOURNAMENT: 'Conf. Tournaments',
    COLLEGE_MARCH_MADNESS: 'March Madness',
    COLLEGE_OFFSEASON: 'College Offseason',
    TRANSFER_PORTAL: 'Transfer Portal',
    INTL_SEASON: 'International Season',
    INTL_PLAYOFFS: 'EuroLeague & Pro Playoffs',
    INTL_OFFSEASON: 'International Offseason',
    NBA_DRAFT_PREP: 'Draft Combine',
    NBA_DRAFT: 'NBA Draft Night',
    UNDRAFTED_OUTCOME: 'Undrafted Free Agent',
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
              logoUrl={activeTeamLogo}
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
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
      {activeWorld && (
        <ConnectedWorldBar
          world={activeWorld}
          activeView="career"
          saveStatus={worldSaveStatus}
          onSwitchView={handleSwitchWorldView}
          onOpenInbox={() => setWorldInboxOpen(true)}
          onAdvanceWorldDay={handleAdvanceWorldDay}
        />
      )}
      <div className="flex-1 flex min-w-0">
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
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#11151E] border border-white/10 hover:border-amber-500/40 text-slate-300 hover:text-white text-xs font-medium transition-colors"
              title="Global Search, Compare & Watchlist (Cmd/Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">Search / Compare</span>
              <span className="hidden xl:inline font-mono text-[10px] text-slate-500">⌘K</span>
            </button>
            <button
              type="button"
              onClick={() => setEncyclopediaOpen(true)}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#11151E] border border-white/10 hover:border-amber-500/40 text-slate-300 hover:text-white text-xs font-medium transition-colors"
              title="Basketball Encyclopedia & Realism Guide"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">Encyclopedia</span>
            </button>
            {(career.stage === 'HS_SEASON' ||
              career.stage === 'COLLEGE_SEASON' ||
              career.stage === 'INTL_SEASON' ||
              career.stage === 'NBA_SEASON') && (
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
              onWithdrawFromDraft={() => {
                const next = withdrawFromDraftAction(career);
                commitCareerUpdate(next, 'dashboard');
              }}
              onFinishDraftAndEnterNBA={() => {
                const next = finishDraftAndBeginNBASeason(career);
                commitCareerUpdate(next, next.stage === 'UNDRAFTED_OUTCOME' ? 'draft' : 'dashboard');
              }}
              onAcceptUndraftedOffer={(offerId) => {
                const next = acceptUndraftedOfferAction(career, offerId);
                commitCareerUpdate(next, 'dashboard');
              }}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
            />
          )}

          {tab === 'draftclasses' && (
            <DraftClassStudio
              state={career}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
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
              onAdvanceHSPlayoffs={(full) => commitCareerUpdate(advanceHSPlayoffsAction(career, full))}
              onReturnToHighSchool={() => commitCareerUpdate(returnToHighSchoolAction(career), 'dashboard')}
              onGraduateHSToRecruiting={() =>
                commitCareerUpdate(graduateHSToCollegeRecruitingAction(career), 'recruiting')
              }
              onSignIntlClubOffer={(clubId) =>
                commitCareerUpdate(signWithInternationalClubAction(career, clubId), 'dashboard')
              }
              onAdvanceIntlPlayoffs={(full) => commitCareerUpdate(advanceIntlPlayoffsAction(career, full))}
              onDeclareForDraftFromIntl={() =>
                commitCareerUpdate(declareForNBADraftFromIntlAction(career), 'draft')
              }
              onContinueIntlCareer={() =>
                commitCareerUpdate(continueInternationalCareerAction(career), 'dashboard')
              }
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
              onSetPersonalPriority={handleSetPersonalPriority}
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
              onRunTrainingDrill={(drillId: string) => {
                const res = runMyPlayerTrainingDrillAction(career, drillId);
                commitCareerUpdate(res.state);
                return { ok: res.ok, reason: res.reason, summary: res.summary };
              }}
              onSetIntensityPlan={(plan: TrainingIntensityPlan) =>
                commitCareerUpdate(setWeeklyTrainingPlanAction(career, plan))
              }
              onRunOffseasonCamp={(focusCategory: TrainingCategory) => {
                const res = runMyPlayerOffseasonCampAction(career, focusCategory);
                commitCareerUpdate(res.state);
                return res.summary;
              }}
              onUpdateTendencyGoals={(goalIds: string[]) =>
                commitCareerUpdate(updateTendencyGoalsAction(career, goalIds))
              }
              onUpdateCheatTendency={(key: TendencyKey, value: number) =>
                commitCareerUpdate(updateCheatTendencyAction(career, key, value))
              }
              onResolveRoleConflict={(conflictId: string, choice: RoleConflictResolutionChoice) => {
                const res = resolveMyPlayerRoleConflictAction(career, conflictId, choice);
                commitCareerUpdate(res.state);
                return res.summary;
              }}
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
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
            />
          )}

          {tab === 'highschool' && (
            <HighSchoolHubPage
              state={career}
              onAdvanceHSPlayoffs={(full) => commitCareerUpdate(advanceHSPlayoffsAction(career, full))}
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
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

          {tab === 'international' && (
            <InternationalHubPage
              state={career}
              onAdvanceIntlPlayoffs={(full) => commitCareerUpdate(advanceIntlPlayoffsAction(career, full))}
              onSignIntlClubOffer={(clubId) =>
                commitCareerUpdate(signWithInternationalClubAction(career, clubId), 'dashboard')
              }
              onSelectPlayer={(pid) => setActivePlayerId(pid)}
              onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
              onSelectBoxScore={(id) => setActiveBoxScoreId(id)}
            />
          )}

          {tab === 'coverage' && <DataCoveragePage state={career} />}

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

          {tab === 'simlab' && <SimulationLabPage embedded />}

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
              onOpenSimLab={() => setTab('simlab')}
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

      {globalSearchOpen && (
        <GlobalSearchModal
          state={career}
          onClose={() => setGlobalSearchOpen(false)}
          onSelectPlayer={(pid) => setActivePlayerId(pid)}
          onSelectTeam={(teamId, league) => setActiveTeamModal({ teamId, league })}
        />
      )}

      {encyclopediaOpen && (
        <BasketballEncyclopediaModal
          currentRealismPreset={career.settings.realismPreset ?? 'HISTORICAL_SIMULATION'}
          onSelectRealismPreset={handleSelectRealismPreset}
          onClose={() => setEncyclopediaOpen(false)}
        />
      )}

      {activeWorld && (
        <WorldInboxDrawer
          open={worldInboxOpen}
          world={activeWorld}
          onClose={() => setWorldInboxOpen(false)}
          onMarkAllRead={handleMarkInboxAllRead}
          onResolveInboxAction={handleResolveInboxAction}
        />
      )}
      </div>
    </div>
  );
}

export default App;
