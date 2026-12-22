import {
  AttributeKey,
  BodyFrame,
  CareerSeasonLog,
  CareerState,
  CollegeClassYear,
  FreeAgentOffer,
  GameBoxScore,
  GameSettings,
  HandPreference,
  NBARole,
  NewsItem,
  Player,
  PlayerAttributes,
  Position,
  PregamePlan,
  ScheduledGame,
  TeamLineupOverride,
} from '../../types/basketball';
import { applyArchetype, clampAttributes, classifyDynamicArchetype } from '../../data/archetypes';
import { evaluateBadges } from '../../data/badges';
import { COLLEGE_CONFERENCES } from '../../data/college/conferences';
import { buildInitialCollegePlayers } from '../../data/college/rosters';
import { buildInitialCollegeTeams } from '../../data/college/schools';
import { buildInitialNBAPlayers, createEmptyStats } from '../../data/nba/rosters';
import { buildInitialNBATeams, createEmptyTeamRecord } from '../../data/nba/teams';
import {
  CURRENT_SAVE_VERSION,
  CustomRosterPackage,
  DEFAULT_SETTINGS,
} from '../../services/saves/saveManager';
import {
  assignNBAFrontOfficeStrategies,
  evaluateTradeFairness,
} from '../analytics/scoutingEngine';
import { addTimelineEvent, ensureCareerLife } from '../career/careerLifeEngine';
import {
  computeCollegeSeasonAwards,
  computeNBASeasonAwards,
  evaluateLegacyAndHallOfFame,
} from '../awards/awardsEngine';
import { advanceNBADraftPicks, initializeNBADraft } from '../drafting/draftEngine';
import { calculateOverallRating, refreshAllTeamRatings } from '../ratings/overall';
import {
  determineCollegeRole,
  generateRecruitingProfile,
  generateTransferPortalOffers,
} from '../recruiting/recruitingEngine';
import { generateCollegeSchedule, generateNBASchedule } from '../scheduling/scheduleEngine';
import { simulateBasketballGame } from '../simulation/matchEngine';
import {
  applyBoxScoreToStats,
  applyGameToTeamRecord,
  computePlayerAverages,
  createBaselineRecords,
  gradeBoxScore,
  updateLeagueRecordsFromBoxScore,
} from '../statistics/statsEngine';
import {
  advanceNBAPlayoffsRound,
  buildAndRunNBAPlayIn,
  buildConferenceTournaments,
  buildMarchMadnessBracket,
  resolveNBACupKnockout,
  runAllStarWeekend,
  simulateAllConferenceTournaments,
  simulateFullMarchMadness,
  simulateFullNBAPlayoffs,
  simulateMarchMadnessRound,
} from '../tournaments/tournamentEngine';

export interface CharacterCreationInput {
  firstName: string;
  lastName: string;
  nickname: string;
  jerseyNumber: number;
  dateOfBirth: string;
  age: number;
  nationality: string;
  country: string;
  hometown: string;
  stateOrRegion: string;
  highSchool: string;
  preferredHand: HandPreference;
  secondaryHand: HandPreference;
  position: Position;
  secondaryPosition: Position | null;
  heightInches: number;
  weightLbs: number;
  wingspanInches: number;
  standingReachInches: number;
  bodyFrame: BodyFrame;
  shoeSize: number;
  playStyle: string;
  archetypeId: string;
  attributes: PlayerAttributes;
  overdriveEnabled: boolean;
}

export function formatSeasonLabel(year: number): string {
  return `${year - 1}–${String(year).slice(-2)}`;
}

const NEWS_AUTHORS = [
  'Adrian Vance · National Hoops Desk',
  'Marcus Holloway · College Hoops Insider',
  'Elena Morales · Pro Scouting Bureau',
  'Devon Mercer · Analytics Wire',
];

export function pushNews(
  state: CareerState,
  item: Omit<NewsItem, 'id' | 'date' | 'seasonLabel' | 'author'>,
): void {
  const entry: NewsItem = {
    id: `news_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    author: NEWS_AUTHORS[state.news.length % NEWS_AUTHORS.length],
    ...item,
  };
  state.news.unshift(entry);
  if (state.news.length > 250) state.news.length = 250;
}

function recordMilestone(
  state: CareerState,
  key: string,
  title: string,
  description: string,
  league: 'NCAA' | 'NBA',
): void {
  if (state.myPlayer.milestones.some((m) => m.id === key)) return;
  state.myPlayer.milestones.unshift({
    id: key,
    title,
    description,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    league,
  });
}

export function determineNBARole(
  player: Player,
  teammates: Player[],
  coachTrust: number,
  manualOverride?: string | null,
): NBARole {
  if (manualOverride) return manualOverride as NBARole;
  const sorted = [...teammates].sort((a, b) => b.overall - a.overall);
  const rank = sorted.findIndex((p) => p.id === player.id) + 1;
  if (player.overall >= 94 && rank === 1) return 'Superstar';
  if (player.overall >= 88 && rank <= 2) return 'Franchise Cornerstone';
  if (player.overall >= 84 && rank <= 3) return 'All-Star';
  if (rank <= 5 || (rank === 6 && coachTrust >= 78)) return 'Starter';
  if (rank === 6) return 'Sixth Man';
  if (rank <= 9) return 'Rotation Player';
  if (player.age <= 22) return 'Developmental Prospect';
  return 'End of Bench';
}

/**
 * Bootstraps an entire connected NCAA Division I (362 schools, 31 conferences) +
 * NBA (30 franchises, 300 real players) career universe.
 */
export function createCareerFromCharacter(
  slotId: number,
  input: CharacterCreationInput,
  settings: GameSettings = DEFAULT_SETTINGS,
): CareerState {
  const seasonYear = 2026;
  const seasonLabel = formatSeasonLabel(seasonYear);

  const collegeTeams = buildInitialCollegeTeams();
  const nbaTeams = buildInitialNBATeams();
  const collegePlayers = buildInitialCollegePlayers(collegeTeams);
  const nbaPlayers = buildInitialNBAPlayers();

  const userId = 'myplayer_user';
  const maxCap = input.overdriveEnabled || settings.overdriveAttributes ? 120 : 99;
  const cleanAttrs = clampAttributes(input.attributes, maxCap);
  const overall = calculateOverallRating(cleanAttrs, input.position, input.overdriveEnabled);
  const badges = evaluateBadges(cleanAttrs, input.position);
  const archetype = classifyDynamicArchetype(cleanAttrs, input.position);

  const userPlayer: Player = {
    id: userId,
    firstName: input.firstName.trim() || 'Jordan',
    lastName: input.lastName.trim() || 'Vance',
    nickname: input.nickname.trim() || undefined,
    position: input.position,
    secondaryPosition: input.secondaryPosition,
    jerseyNumber: input.jerseyNumber,
    age: input.age,
    heightInches: input.heightInches,
    weightLbs: input.weightLbs,
    wingspanInches: input.wingspanInches,
    standingReachInches: input.standingReachInches,
    bodyFrame: input.bodyFrame,
    preferredHand: input.preferredHand,
    nationality: input.nationality,
    classYear: 'FR',
    nbaExperience: 0,
    teamId: 'uncommitted',
    league: 'NCAA',
    overall,
    potential: Math.max(overall, Math.min(99, overall + 14)),
    archetype,
    attributes: cleanAttrs,
    badges,
    dataProvenance: 'simulated',
    attributesProvenance: 'simulated',
    isUser: true,
    fatigue: 0,
    recentForm: 0,
    injury: null,
    seasonStats: createEmptyStats(),
    careerStats: createEmptyStats(),
  };

  const players: Record<string, Player> = {
    ...collegePlayers,
    ...nbaPlayers,
    [userId]: userPlayer,
  };

  refreshAllTeamRatings(players, collegeTeams, nbaTeams);

  const recruitingProfile = generateRecruitingProfile(userPlayer, collegeTeams, players);
  const collegeSchedule = generateCollegeSchedule(seasonYear, COLLEGE_CONFERENCES, collegeTeams);
  const nbaSchedule = generateNBASchedule(seasonYear, nbaTeams);

  const state: CareerState = {
    version: CURRENT_SAVE_VERSION,
    slotId,
    saveName: `${userPlayer.firstName} ${userPlayer.lastName} Career`,
    lastSavedAt: new Date().toISOString(),
    seasonYear,
    seasonLabel,
    currentDay: 0,
    lineupOverrides: {},
    nbaStrategies: {},
    currentDate: `${seasonYear - 1}-11-01`,
    stage: 'RECRUITING',
    myPlayer: {
      playerId: userId,
      dateOfBirth: input.dateOfBirth,
      country: input.country,
      hometown: input.hometown,
      stateOrRegion: input.stateOrRegion,
      highSchool: input.highSchool,
      secondaryHand: input.secondaryHand,
      shoeSize: input.shoeSize,
      playStyle: input.playStyle,
      overdriveEnabled: input.overdriveEnabled,
      experienceXp: 0,
      reputation: recruitingProfile.stars * 12,
      coachTrust: 50,
      fanPopularity: recruitingProfile.stars * 10,
      collegeRole: 'Rotation Player',
      nbaRole: 'Developmental Prospect',
      manualRoleOverride: null,
      collegeYearsCompleted: 0,
      redshirtUsed: false,
      commitmentDate: null,
      commitmentCoachQuote: null,
      recruitingProfile,
      draftInfo: null,
      careerSeasons: [],
      gameLog: [],
      milestones: [],
      awards: [],
      championships: [],
      allStarSelections: 0,
      allNbaSelections: 0,
      retiredJerseys: [],
      hallOfFameInducted: false,
      legacyScore: 0,
    },
    players,
    collegeConferences: COLLEGE_CONFERENCES,
    collegeTeams,
    nbaTeams,
    collegeSchedule,
    nbaSchedule,
    boxScores: {},
    conferenceTournaments: {},
    marchMadness: null,
    nbaCup: null,
    allStarWeekend: null,
    nbaPlayoffs: null,
    nbaDraft: null,
    freeAgentOffers: [],
    transferOffers: [],
    trades: [],
    news: [],
    collegeAwards: [],
    nbaAwards: [],
    records: createBaselineRecords(),
    history: [],
    settings: { ...settings, overdriveAttributes: input.overdriveEnabled },
  };

  pushNews(state, {
    category: 'Recruiting',
    headline: `${recruitingProfile.stars}-Star ${input.position} ${userPlayer.firstName} ${userPlayer.lastName} Opens College Recruitment`,
    summary: `Ranked #${recruitingProfile.nationalRank} nationally by the Court Legacy Scouting Model out of ${input.highSchool} (${input.hometown}, ${input.stateOrRegion}), ${userPlayer.lastName} holds ${recruitingProfile.offers.length} Division I scholarship offers.`,
    relatedPlayerId: userId,
  });

  ensureCareerLife(state);
  assignNBAFrontOfficeStrategies(state);
  addTimelineEvent(state, {
    category: 'Recruiting',
    title: `${recruitingProfile.stars}-Star National Prospect Ranked #${recruitingProfile.nationalRank}`,
    description: `Opened Division I recruiting with ${recruitingProfile.offers.length} scholarship offers out of ${input.highSchool}.`,
  });

  return state;
}

/**
 * Infinite Attribute Upgrades (∞ ATTRIBUTE POINTS — zero deduction, instant OVR, badges, archetype & team ratings update).
 */
export function upgradeMyPlayerAttribute(
  state: CareerState,
  key: AttributeKey,
  value: number,
): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return next;

  const maxCap = next.myPlayer.overdriveEnabled || next.settings.overdriveAttributes ? 120 : 99;
  user.attributes[key] = Math.max(25, Math.min(maxCap, Math.round(value)));
  recomputeMyPlayerDerived(next);
  return next;
}

export function setAllMyPlayerAttributes(
  state: CareerState,
  attrs: PlayerAttributes,
): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return next;

  const maxCap = next.myPlayer.overdriveEnabled || next.settings.overdriveAttributes ? 120 : 99;
  user.attributes = clampAttributes(attrs, maxCap);
  recomputeMyPlayerDerived(next);
  return next;
}

export function toggleOverdriveMode(state: CareerState, enabled: boolean): CareerState {
  const next = cloneState(state);
  next.myPlayer.overdriveEnabled = enabled;
  next.settings.overdriveAttributes = enabled;
  const user = next.players[next.myPlayer.playerId];
  if (user && !enabled) {
    user.attributes = clampAttributes(user.attributes, 99);
  }
  recomputeMyPlayerDerived(next);
  return next;
}

export function recomputeMyPlayerDerived(state: CareerState): void {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return;
  user.overall = calculateOverallRating(
    user.attributes,
    user.position,
    state.myPlayer.overdriveEnabled || state.settings.overdriveAttributes,
  );
  user.potential = Math.max(user.overall, user.potential);
  user.badges = evaluateBadges(user.attributes, user.position);
  user.archetype = classifyDynamicArchetype(user.attributes, user.position);

  if (state.stage === 'RECRUITING') {
    state.myPlayer.recruitingProfile = generateRecruitingProfile(
      user,
      state.collegeTeams,
      state.players,
    );
  } else if (user.teamId && user.teamId !== 'uncommitted') {
    refreshAllTeamRatings(state.players, state.collegeTeams, state.nbaTeams);
    const teammates = Object.values(state.players).filter((p) => p.teamId === user.teamId);
    if (user.league === 'NCAA') {
      state.myPlayer.collegeRole = determineCollegeRole(
        user,
        teammates,
        state.myPlayer.coachTrust,
        state.myPlayer.manualRoleOverride,
      );
    } else {
      state.myPlayer.nbaRole = determineNBARole(
        user,
        teammates,
        state.myPlayer.coachTrust,
        state.myPlayer.manualRoleOverride,
      );
    }
  }
}

export function commitToCollege(state: CareerState, schoolId: string): CareerState {
  const next = cloneState(state);
  const school = next.collegeTeams[schoolId];
  const user = next.players[next.myPlayer.playerId];
  if (!school || !user) return next;

  user.teamId = schoolId;
  user.league = 'NCAA';
  user.college = school.commonName;
  next.myPlayer.commitmentDate = next.currentDate;

  const teammates = Object.values(next.players).filter((p) => p.teamId === schoolId);
  const role = determineCollegeRole(
    user,
    teammates,
    next.myPlayer.coachTrust,
    next.myPlayer.manualRoleOverride,
  );
  next.myPlayer.collegeRole = role;

  const coachLabel =
    school.headCoach !== 'Program Head Coach' ? school.headCoach : `${school.commonName} Coaching Staff`;
  next.myPlayer.commitmentCoachQuote = `"We are thrilled to welcome ${user.firstName} ${user.lastName} to ${school.commonName}. Their ${user.archetype} skill set fits our ${school.coachingStyle} identity, and we project them to step in as a ${role} right away." — ${coachLabel}`;

  refreshAllTeamRatings(next.players, next.collegeTeams, next.nbaTeams);
  next.stage = 'COMMITMENT';

  pushNews(next, {
    category: 'Recruiting',
    headline: `${user.firstName} ${user.lastName} Commits to ${school.commonName} ${school.mascot}`,
    summary: `The ${next.myPlayer.recruitingProfile?.stars ?? 4}-star ${user.position} chooses ${school.officialName} and projects as a ${role} entering the ${next.seasonLabel} NCAA season.`,
    relatedTeamId: schoolId,
    relatedPlayerId: user.id,
  });

  ensureCareerLife(next);
  addTimelineEvent(next, {
    category: 'Recruiting',
    title: `Committed to ${school.commonName} ${school.mascot}`,
    description: `Signed with ${school.officialName} projected as a ${role} entering ${next.seasonLabel}.`,
  });

  return next;
}

export function beginCollegeSeasonFromCommitment(state: CareerState): CareerState {
  const next = cloneState(state);
  next.stage = 'COLLEGE_SEASON';
  return next;
}

// ============================================================================
// CORE GAME-DAY & SEASON SIMULATION ENGINE
// ============================================================================

function maybeTriggerInjury(
  player: Player,
  settings: GameSettings,
  currentDate: string,
): void {
  if (!settings.injuriesEnabled) return;
  if (player.injury) {
    player.injury.gamesRemaining--;
    if (player.injury.gamesRemaining <= 0) player.injury = null;
    return;
  }
  const freqMult =
    settings.injuryFrequency === 'Low' ? 0.45 : settings.injuryFrequency === 'High' ? 1.8 : 1.0;
  const durFactor = Math.max(0.3, (105 - player.attributes.durability) / 40);
  const prob = 0.0022 * freqMult * durFactor;
  if (Math.random() < prob) {
    const roll = Math.random();
    if (roll < 0.72) {
      player.injury = {
        type: 'Ankle Sprain',
        gamesRemaining: 2 + Math.floor(Math.random() * 4),
        severity: 'Minor',
        occurredOn: currentDate,
      };
    } else if (roll < 0.94) {
      player.injury = {
        type: 'Hamstring Strain',
        gamesRemaining: 6 + Math.floor(Math.random() * 8),
        severity: 'Moderate',
        occurredOn: currentDate,
      };
    } else {
      player.injury = {
        type: 'Knee MCL Sprain',
        gamesRemaining: 14 + Math.floor(Math.random() * 14),
        severity: 'Major',
        occurredOn: currentDate,
      };
    }
  }
}

function buildRosterIndex(players: Record<string, Player>): Record<string, Player[]> {
  const byTeam: Record<string, Player[]> = {};
  for (const p of Object.values(players)) {
    if (!byTeam[p.teamId]) byTeam[p.teamId] = [];
    byTeam[p.teamId].push(p);
  }
  return byTeam;
}

function buildSimInputForGame(
  state: CareerState,
  game: ScheduledGame,
  rosterIndex?: Record<string, Player[]>,
  planOverride?: PregamePlan,
  seedOverride?: number,
) {
  const isNBA = game.league === 'NBA';
  const homeTeam = isNBA ? state.nbaTeams[game.homeTeamId] : state.collegeTeams[game.homeTeamId];
  const awayTeam = isNBA ? state.nbaTeams[game.awayTeamId] : state.collegeTeams[game.awayTeamId];
  if (!homeTeam || !awayTeam) return null;

  const user = state.players[state.myPlayer.playerId];
  const userTeamId = user?.teamId;
  const involvesUser = homeTeam.id === userTeamId || awayTeam.id === userTeamId;
  const life = involvesUser ? ensureCareerLife(state) : state.careerLife;
  const activePlan = planOverride ?? life?.defaultGamePlan;

  const homeRoster = rosterIndex
    ? rosterIndex[homeTeam.id] ?? []
    : Object.values(state.players).filter((p) => p.teamId === homeTeam.id);
  const awayRoster = rosterIndex
    ? rosterIndex[awayTeam.id] ?? []
    : Object.values(state.players).filter((p) => p.teamId === awayTeam.id);

  return {
    homeTeam,
    awayTeam,
    homeRoster,
    awayRoster,
    involvesUser,
    options: {
      gameId: game.id,
      date: game.date,
      seasonLabel: state.seasonLabel,
      league: game.league,
      competitionType: game.competitionType,
      neutralSite: game.neutralSite,
      detailed: involvesUser,
      seed: seedOverride,
      home: {
        id: homeTeam.id,
        name: isNBA
          ? (homeTeam as typeof state.nbaTeams[string]).fullName
          : (homeTeam as typeof state.collegeTeams[string]).commonName,
        abbr: homeTeam.abbr,
        pace: homeTeam.pace,
        coachingStyle: homeTeam.coachingStyle,
        roster: homeRoster,
        userRoleOverride: homeTeam.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
        coachTrust: state.myPlayer.coachTrust,
        pregamePlan: homeTeam.id === userTeamId ? activePlan : undefined,
        lineupOverride: state.lineupOverrides?.[homeTeam.id],
        confidence: homeTeam.id === userTeamId ? life?.confidence : undefined,
        readiness: homeTeam.id === userTeamId ? life?.readiness : undefined,
        teamChemistry: homeTeam.id === userTeamId ? life?.teamChemistry : undefined,
      },
      away: {
        id: awayTeam.id,
        name: isNBA
          ? (awayTeam as typeof state.nbaTeams[string]).fullName
          : (awayTeam as typeof state.collegeTeams[string]).commonName,
        abbr: awayTeam.abbr,
        pace: awayTeam.pace,
        coachingStyle: awayTeam.coachingStyle,
        roster: awayRoster,
        userRoleOverride: awayTeam.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
        coachTrust: state.myPlayer.coachTrust,
        pregamePlan: awayTeam.id === userTeamId ? activePlan : undefined,
        lineupOverride: state.lineupOverrides?.[awayTeam.id],
        confidence: awayTeam.id === userTeamId ? life?.confidence : undefined,
        readiness: awayTeam.id === userTeamId ? life?.readiness : undefined,
        teamChemistry: awayTeam.id === userTeamId ? life?.teamChemistry : undefined,
      },
    },
  };
}

function applySimulatedGameBoxScore(
  state: CareerState,
  game: ScheduledGame,
  box: GameBoxScore,
  storeBox: boolean,
  rosterIndex?: Record<string, Player[]>,
): void {
  const isNBA = game.league === 'NBA';
  const homeTeam = isNBA ? state.nbaTeams[game.homeTeamId] : state.collegeTeams[game.homeTeamId];
  const awayTeam = isNBA ? state.nbaTeams[game.awayTeamId] : state.collegeTeams[game.awayTeamId];
  if (!homeTeam || !awayTeam) return;

  const user = state.players[state.myPlayer.playerId];
  const userTeamId = user?.teamId;
  const involvesUser = homeTeam.id === userTeamId || awayTeam.id === userTeamId;

  game.played = true;
  game.homeScore = box.home.points;
  game.awayScore = box.away.points;
  game.boxScoreId = box.gameId;

  if (storeBox || involvesUser) {
    state.boxScores[box.gameId] = box;
  }

  // Update team standings
  applyGameToTeamRecord(
    homeTeam.record,
    box.home.points,
    box.away.points,
    box.home.possessions,
    game.neutralSite ? 'neutral' : 'home',
    Boolean(game.isConferenceGame),
  );
  applyGameToTeamRecord(
    awayTeam.record,
    box.away.points,
    box.home.points,
    box.away.possessions,
    game.neutralSite ? 'neutral' : 'away',
    Boolean(game.isConferenceGame),
  );

  // NBA Cup group standings (tracked separately from regular standings)
  if (isNBA && game.isCupGame) {
    const hNBA = state.nbaTeams[homeTeam.id];
    const aNBA = state.nbaTeams[awayTeam.id];
    const diff = box.home.points - box.away.points;
    if (diff > 0) {
      hNBA.cupWins++;
      aNBA.cupLosses++;
    } else {
      aNBA.cupWins++;
      hNBA.cupLosses++;
    }
    hNBA.cupPointDiff += diff;
    aNBA.cupPointDiff -= diff;
  }

  const fatigueScale =
    state.settings.fatigueImpact === 'Low' ? 0.65 : state.settings.fatigueImpact === 'High' ? 1.35 : 1.0;

  // Apply player stats, controlled recent form, fatigue, and injury checks
  for (const line of [...box.home.players, ...box.away.players]) {
    const p = state.players[line.playerId];
    if (!p) continue;
    applyBoxScoreToStats(p.seasonStats, line);
    applyBoxScoreToStats(p.careerStats, line);
    const formDelta = line.gameScore > 16 ? 0.6 : line.gameScore < 6 ? -0.5 : 0;
    p.recentForm = Math.max(-4, Math.min(4, Number((p.recentForm * 0.75 + formDelta).toFixed(2))));
    p.fatigue = Math.min(55, p.fatigue + Math.round(line.minutes * 0.45 * fatigueScale));
    maybeTriggerInjury(p, state.settings, game.date);
  }

  updateLeagueRecordsFromBoxScore(state, box);

  // Track MyPlayer Game Log, Coach Trust, Milestones, Shot History, Career Life, & News
  if (involvesUser && user) {
    const isHome = homeTeam.id === userTeamId;
    const myBox = isHome ? box.home : box.away;
    const oppBox = isHome ? box.away : box.home;
    const myLine = myBox.players.find((p) => p.playerId === user.id);

    if (myLine) {
      const result: 'W' | 'L' = myBox.points > oppBox.points ? 'W' : 'L';
      const grade = gradeBoxScore(myLine);
      state.myPlayer.gameLog.unshift({
        gameId: box.gameId,
        date: game.date,
        seasonLabel: state.seasonLabel,
        league: game.league,
        competitionType: game.competitionType,
        teamId: myBox.teamId,
        opponentId: oppBox.teamId,
        opponentAbbr: oppBox.teamAbbr,
        opponentName: oppBox.teamName,
        isHome,
        result,
        teamScore: myBox.points,
        opponentScore: oppBox.points,
        stats: myLine,
        grade,
      });

      const strictFactor =
        state.settings.coachStrictness === 'Demanding'
          ? 0.85
          : state.settings.coachStrictness === 'Relaxed'
          ? 1.2
          : 1.0;

      // Coach trust, XP, Reputation & Popularity progression
      const rawTrustChange =
        (myLine.gameScore >= 18 ? 3 : myLine.gameScore >= 11 ? 1.5 : myLine.gameScore < 5 ? -1.5 : 0.4) +
        (result === 'W' ? 0.8 : -0.4);
      const trustChange = rawTrustChange > 0 ? rawTrustChange * strictFactor : rawTrustChange / strictFactor;

      state.myPlayer.coachTrust = Math.max(
        10,
        Math.min(100, Number((state.myPlayer.coachTrust + trustChange).toFixed(1))),
      );
      state.myPlayer.experienceXp += Math.max(25, Math.round(myLine.gameScore * 12 + myLine.minutes * 3));
      if (myLine.points >= 25 || myLine.gameScore >= 22) {
        state.myPlayer.fanPopularity = Math.min(100, Number((state.myPlayer.fanPopularity + 1.5).toFixed(1)));
        state.myPlayer.reputation = Math.min(100, Number((state.myPlayer.reputation + 1).toFixed(1)));
      }

      // Career Life updates: shot chart history, confidence, readiness reset, weekly actions replenished
      const life = ensureCareerLife(state);
      if (box.shots?.length) {
        const userShots = box.shots.filter((s) => s.playerId === user.id);
        life.userShotHistory.push(...userShots);
        if (life.userShotHistory.length > 600) {
          life.userShotHistory = life.userShotHistory.slice(-600);
        }
      }
      life.confidence = Math.max(
        25,
        Math.min(100, Math.round(life.confidence + (myLine.gameScore >= 15 ? 3 : myLine.gameScore < 6 ? -3 : 0) + (result === 'W' ? 2 : -1))),
      );
      life.readiness = Math.max(55, Math.round(life.readiness - 6));
      life.weeklyActionsRemaining = 3;

      // Dynamic role update
      const teammates = rosterIndex
        ? rosterIndex[user.teamId] ?? []
        : Object.values(state.players).filter((p) => p.teamId === user.teamId);
      if (game.league === 'NCAA') {
        state.myPlayer.collegeRole = determineCollegeRole(
          user,
          teammates,
          state.myPlayer.coachTrust,
          state.myPlayer.manualRoleOverride,
        );
      } else {
        state.myPlayer.nbaRole = determineNBARole(
          user,
          teammates,
          state.myPlayer.coachTrust,
          state.myPlayer.manualRoleOverride,
        );
      }

      // Authentic career milestones + timeline entries
      if (game.league === 'NCAA') {
        if (state.myPlayer.gameLog.length === 1) {
          addTimelineEvent(state, {
            category: 'Debut',
            title: `NCAA Debut vs ${oppBox.teamName}`,
            description: `Logged ${myLine.points} PTS, ${myLine.rebounds} REB, ${myLine.assists} AST in ${myBox.teamName}'s ${myBox.points}-${oppBox.points} ${result === 'W' ? 'win' : 'loss'}.`,
            boxScoreId: box.gameId,
          });
        }
        if (myLine.started) {
          recordMilestone(state, 'first_ncaa_start', 'First College Start', `Started for ${myBox.teamName} vs ${oppBox.teamName}.`, 'NCAA');
        }
        if (myLine.points >= 20) {
          recordMilestone(state, 'first_ncaa_20', 'First 20-Point College Game', `Dropped ${myLine.points} points against ${oppBox.teamName}.`, 'NCAA');
        }
      } else {
        recordMilestone(state, 'first_nba_game', 'NBA Debut', `Made NBA debut with ${myBox.teamName} against ${oppBox.teamName}.`, 'NBA');
        addTimelineEvent(state, {
          category: 'Debut',
          title: `NBA Debut vs ${oppBox.teamName}`,
          description: `Posted ${myLine.points} PTS, ${myLine.rebounds} REB, ${myLine.assists} AST for ${myBox.teamName}.`,
          boxScoreId: box.gameId,
        });
        if (myLine.started) {
          recordMilestone(state, 'first_nba_start', 'First NBA Start', `Entered the starting lineup for ${myBox.teamName}.`, 'NBA');
        }
        if (myLine.points >= 30) {
          recordMilestone(state, 'first_nba_30', 'First 30-Point NBA Game', `Exploded for ${myLine.points} points vs ${oppBox.teamName}.`, 'NBA');
          addTimelineEvent(state, {
            category: 'Breakout',
            title: `${myLine.points}-Point NBA Explosion vs ${oppBox.teamAbbr}`,
            description: `Shot ${myLine.fgm}-${myLine.fga} FG (${myLine.tpm}-${myLine.tpa} 3PT) with ${myLine.assists} AST.`,
            boxScoreId: box.gameId,
          });
        }
        if (myLine.points >= 40) {
          recordMilestone(state, 'first_nba_40', 'First 40-Point NBA Game', `Torched ${oppBox.teamName} for ${myLine.points} points!`, 'NBA');
        }
      }
      const dCats = [myLine.points, myLine.rebounds, myLine.assists, myLine.steals, myLine.blocks].filter((v) => v >= 10).length;
      if (dCats >= 2) {
        recordMilestone(state, 'first_dd', 'First Career Double-Double', `Recorded ${myLine.points} PTS / ${myLine.rebounds} REB / ${myLine.assists} AST vs ${oppBox.teamName}.`, game.league);
      }
      if (dCats >= 3) {
        recordMilestone(state, 'first_td', 'First Career Triple-Double', `Logged a triple-double (${myLine.points}/${myLine.rebounds}/${myLine.assists}) against ${oppBox.teamName}!`, game.league);
        addTimelineEvent(state, {
          category: 'Breakout',
          title: `Triple-Double vs ${oppBox.teamName}`,
          description: `Recorded ${myLine.points} PTS / ${myLine.rebounds} REB / ${myLine.assists} AST.`,
          boxScoreId: box.gameId,
        });
      }

      // Notable performance news
      if (myLine.points >= 32 || dCats >= 3) {
        pushNews(state, {
          category: 'Career',
          headline: `${user.firstName} ${user.lastName} Erupts for ${myLine.points} PTS in ${myBox.teamName} ${result === 'W' ? 'Win' : 'Battle'}`,
          summary: `${user.lastName} finished with ${myLine.points} PTS, ${myLine.rebounds} REB, ${myLine.assists} AST (${myLine.fgm}-${myLine.fga} FG) against ${oppBox.teamName}.`,
          relatedTeamId: myBox.teamId,
          relatedPlayerId: user.id,
        });
      }

      ensureCareerLife(state);
    }
  }
}

function runScheduledGame(
  state: CareerState,
  game: ScheduledGame,
  storeBox: boolean,
  rosterIndex?: Record<string, Player[]>,
): GameBoxScore | null {
  if (game.played) return null;
  const built = buildSimInputForGame(state, game, rosterIndex);
  if (!built) return null;

  // Decrement injury timers & recover fatigue before tipoff
  for (const p of [...built.homeRoster, ...built.awayRoster]) {
    if (p.injury) {
      p.injury.gamesRemaining--;
      if (p.injury.gamesRemaining <= 0) p.injury = null;
    }
    p.fatigue = Math.max(0, p.fatigue - 10);
  }

  const box = simulateBasketballGame(built.options);
  applySimulatedGameBoxScore(state, game, box, storeBox, rosterIndex);
  return box;
}

/**
 * Advances background league games up to (but NOT playing) the user's next scheduled game,
 * returning the updated CareerState and the ScheduledGame ready for Pregame Hub / Live Game Center.
 */
export function prepareNextUserGame(state: CareerState): {
  state: CareerState;
  game: ScheduledGame | null;
} {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return { state, game: null };
  const isNBA = state.stage === 'NBA_SEASON';
  const isCollege = state.stage === 'COLLEGE_SEASON';
  if (!isNBA && !isCollege) return { state, game: null };

  const sched = isNBA ? state.nbaSchedule : state.collegeSchedule;
  const nextGame = sched.find(
    (g) => !g.played && (g.homeTeamId === user.teamId || g.awayTeamId === user.teamId),
  );
  if (!nextGame) return { state, game: null };

  let updated = state;
  if (nextGame.day > state.currentDay + 1) {
    updated = simulateDays(state, nextGame.day - state.currentDay - 1);
  }
  const updatedSched = isNBA ? updated.nbaSchedule : updated.collegeSchedule;
  const freshGame = updatedSched.find((g) => g.id === nextGame.id) ?? null;
  return { state: updated, game: freshGame };
}

/**
 * Deterministically simulates a user game with full PlayByPlayEvent[], ShotEvent[],
 * Highlights, and Film Room notes without committing it to CareerState yet (for Live Game Center playback).
 */
export function simulateLiveUserGameBox(
  state: CareerState,
  gameId: string,
  plan: PregamePlan,
  seedOverride?: number,
): GameBoxScore | null {
  const sched = state.stage === 'NBA_SEASON' ? state.nbaSchedule : state.collegeSchedule;
  const game = sched.find((g) => g.id === gameId);
  if (!game) return null;
  const built = buildSimInputForGame(state, game, undefined, plan, seedOverride);
  if (!built) return null;
  return simulateBasketballGame({ ...built.options, detailed: true });
}

/**
 * Commits a played/watched Live Game Center GameBoxScore cleanly into CareerState,
 * simulating all other league games on that same day and checking season/event milestones.
 */
export function commitPlayedUserGame(
  state: CareerState,
  gameId: string,
  box: GameBoxScore,
  plan: PregamePlan,
): CareerState {
  const next = cloneState(state);
  const life = ensureCareerLife(next);
  life.defaultGamePlan = { ...plan };

  const isNBA = next.stage === 'NBA_SEASON';
  const sched = isNBA ? next.nbaSchedule : next.collegeSchedule;
  const game = sched.find((g) => g.id === gameId);
  if (!game || game.played) return next;

  const rosterIndex = buildRosterIndex(next.players);
  applySimulatedGameBoxScore(next, game, box, true, rosterIndex);
  if (game.date > next.currentDate) next.currentDate = game.date;

  // Sync all other games on or before game.day
  const targetDay = Math.max(next.currentDay, game.day);
  const daysToSync = Math.max(0, targetDay - next.currentDay);
  return simulateDays(next, daysToSync);
}

/**
 * Sandbox / Coach Lineup & Rotation Override (passing null restores AI-recommended lineup).
 */
export function setTeamLineupOverride(
  state: CareerState,
  teamId: string,
  override: TeamLineupOverride | null,
): CareerState {
  const next = cloneState(state);
  if (!next.lineupOverrides) next.lineupOverrides = {};
  if (!override) {
    delete next.lineupOverrides[teamId];
  } else {
    next.lineupOverrides[teamId] = { ...override };
  }
  return next;
}

/**
 * Adds a clearly badged custom fictional player into the career universe without altering base real datasets.
 */
export function addCustomFictionalPlayer(state: CareerState, player: Player): CareerState {
  const next = cloneState(state);
  const cleanId = player.id.startsWith('custom_')
    ? player.id
    : `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const created: Player = {
    ...player,
    id: cleanId,
    dataProvenance: 'generated_fictional',
    attributesProvenance: 'generated_fictional',
    isUser: false,
  };
  next.players[cleanId] = created;
  refreshAllTeamRatings(next.players, next.collegeTeams, next.nbaTeams);
  pushNews(next, {
    category: created.league === 'NBA' ? 'NBA' : 'NCAA',
    headline: `Custom Prospect ${created.firstName} ${created.lastName} (${created.overall} OVR) Joins Roster`,
    summary: `Added to the ${created.league} universe as a custom fictional ${created.position} (${created.archetype}).`,
    relatedTeamId: created.teamId,
    relatedPlayerId: cleanId,
  });
  return next;
}

export function applyCustomPackageAction(
  state: CareerState,
  pkg: CustomRosterPackage,
): CareerState {
  const next = cloneState(state);
  for (const p of pkg.customPlayers) {
    next.players[p.id] = {
      ...p,
      dataProvenance: 'generated_fictional',
      attributesProvenance: 'generated_fictional',
      isUser: false,
    };
  }
  next.lineupOverrides = {
    ...(next.lineupOverrides ?? {}),
    ...(pkg.lineupOverrides ?? {}),
  };
  refreshAllTeamRatings(next.players, next.collegeTeams, next.nbaTeams);
  return next;
}

/**
 * Simulates N days forward across the active league (and keeps the parallel league moving in sync!).
 */
export function simulateDays(state: CareerState, daysCount: number): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return next;

  const isCollegeCareer = next.stage === 'COLLEGE_SEASON';
  const isNBACareer = next.stage === 'NBA_SEASON';
  if (!isCollegeCareer && !isNBACareer) return next;

  const targetDay = next.currentDay + daysCount;
  const userTeamId = user.teamId;
  let rosterIndex = buildRosterIndex(next.players);

  // Simulate college games up to targetDay
  for (const g of next.collegeSchedule) {
    if (!g.played && g.day <= targetDay) {
      const isUserGame = g.homeTeamId === userTeamId || g.awayTeamId === userTeamId;
      runScheduledGame(next, g, isUserGame, rosterIndex);
      if (g.date > next.currentDate) next.currentDate = g.date;
    }
  }

  // Simulate NBA games up to targetDay (keep NBA ecosystem alive even while user is in college!)
  for (const g of next.nbaSchedule) {
    if (!g.played && g.day <= targetDay) {
      const isUserGame = g.homeTeamId === userTeamId || g.awayTeamId === userTeamId;
      runScheduledGame(next, g, isUserGame || g.isCupGame === true, rosterIndex);
      if (isNBACareer && g.date > next.currentDate) next.currentDate = g.date;
    }
  }

  next.currentDay = targetDay;

  // NBA Mid-Season Events: NBA Cup Knockout (~day 45), Trade Deadline (~day 105), All-Star Weekend (~day 115)
  if (!next.nbaCup && targetDay >= 45) {
    next.nbaCup = resolveNBACupKnockout(next);
    if (next.nbaCup.championId) {
      const champ = next.nbaTeams[next.nbaCup.championId];
      pushNews(next, {
        category: 'NBA',
        headline: `${champ.fullName} Capture the ${next.seasonLabel} NBA Cup in Las Vegas`,
        summary: `${champ.fullName} won the single-elimination knockout stage to claim the mid-season NBA Cup trophy.`,
        relatedTeamId: champ.id,
      });
    }
  }

  if (targetDay >= 102 && next.trades.filter((t) => t.seasonLabel === next.seasonLabel).length === 0) {
    runAITradeDeadline(next);
    rosterIndex = buildRosterIndex(next.players);
  }

  if (!next.allStarWeekend && targetDay >= 115) {
    next.allStarWeekend = runAllStarWeekend(next);
    const asgMvp = next.allStarWeekend.allStarMvpId
      ? next.players[next.allStarWeekend.allStarMvpId]
      : null;
    pushNews(next, {
      category: 'NBA',
      headline: `${next.seasonLabel} NBA All-Star Weekend Recap: East ${next.allStarWeekend.gameScore?.east} – West ${next.allStarWeekend.gameScore?.west}`,
      summary: `${asgMvp ? `${asgMvp.firstName} ${asgMvp.lastName} earned All-Star Game MVP honors.` : 'Stars shined across All-Star Saturday and Sunday.'}`,
    });
    if (
      next.allStarWeekend.eastStarters.includes(user.id) ||
      next.allStarWeekend.eastReserves.includes(user.id) ||
      next.allStarWeekend.westStarters.includes(user.id) ||
      next.allStarWeekend.westReserves.includes(user.id)
    ) {
      recordMilestone(
        next,
        'first_all_star',
        'First NBA All-Star Selection',
        `Selected to the ${next.seasonLabel} NBA All-Star Game!`,
        'NBA',
      );
    }
  }

  // Check if regular season finished for user's active league
  if (isCollegeCareer) {
    const remainingCollege = next.collegeSchedule.some((g) => !g.played);
    if (!remainingCollege) {
      next.conferenceTournaments = buildConferenceTournaments(next);
      next.stage = 'COLLEGE_CONF_TOURNAMENT';
      pushNews(next, {
        category: 'NCAA',
        headline: `${next.seasonLabel} College Basketball Regular Season Concludes — Championship Week Begins`,
        summary: `All 31 Division I conference tournaments are set with automatic March Madness bids on the line.`,
      });
    }
  } else if (isNBACareer) {
    const remainingNBA = next.nbaSchedule.some((g) => !g.played);
    if (!remainingNBA) {
      // Ensure college season also finishes in background so draft class is ready
      finishBackgroundCollegeSeason(next);
      const nbaAw = computeNBASeasonAwards(next);
      next.nbaAwards.unshift(nbaAw);
      next.nbaPlayoffs = buildAndRunNBAPlayIn(next);
      next.stage = 'NBA_PLAYOFFS';
      const mvp = nbaAw.individual[0];
      pushNews(next, {
        category: 'Awards',
        headline: `${mvp?.playerName ?? 'League Star'} Named ${next.seasonLabel} NBA MVP as Playoffs Tip Off`,
        summary: `The Play-In Tournament has locked in the 16-team NBA Playoff bracket.`,
        relatedPlayerId: mvp?.playerId,
      });
    }
  }

  return next;
}

export function simulateUntilNextUserGame(state: CareerState, playThatGame = true): CareerState {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return state;
  const sched = state.stage === 'NBA_SEASON' ? state.nbaSchedule : state.collegeSchedule;
  const nextGame = sched.find(
    (g) => !g.played && (g.homeTeamId === user.teamId || g.awayTeamId === user.teamId),
  );
  if (!nextGame) {
    // Finish remaining regular season days
    const lastUnplayed = sched.reduce((m, g) => (!g.played ? Math.max(m, g.day) : m), state.currentDay);
    return simulateDays(state, Math.max(1, lastUnplayed - state.currentDay));
  }
  const delta = Math.max(1, nextGame.day - state.currentDay);
  return simulateDays(state, playThatGame ? delta : Math.max(0, delta - 1));
}

export function simulateRemainingRegularSeason(state: CareerState): CareerState {
  const sched = state.stage === 'NBA_SEASON' ? state.nbaSchedule : state.collegeSchedule;
  const maxDay = sched.reduce((m, g) => Math.max(m, g.day), state.currentDay);
  return simulateDays(state, Math.max(1, maxDay - state.currentDay + 2));
}

function finishBackgroundCollegeSeason(state: CareerState): void {
  const rosterIndex = buildRosterIndex(state.players);
  for (const g of state.collegeSchedule) {
    if (!g.played) runScheduledGame(state, g, false, rosterIndex);
  }
  if (Object.keys(state.conferenceTournaments).length === 0) {
    simulateAllConferenceTournaments(state);
  }
  if (!state.marchMadness?.completed) {
    simulateFullMarchMadness(state);
  }
  if (!state.collegeAwards.some((a) => a.seasonLabel === state.seasonLabel)) {
    state.collegeAwards.unshift(computeCollegeSeasonAwards(state));
  }
}

function finishBackgroundNBASeason(state: CareerState): void {
  const rosterIndex = buildRosterIndex(state.players);
  for (const g of state.nbaSchedule) {
    if (!g.played) runScheduledGame(state, g, false, rosterIndex);
  }
  if (!state.nbaCup) state.nbaCup = resolveNBACupKnockout(state);
  if (!state.allStarWeekend) state.allStarWeekend = runAllStarWeekend(state);
  if (!state.nbaAwards.some((a) => a.seasonLabel === state.seasonLabel)) {
    state.nbaAwards.unshift(computeNBASeasonAwards(state));
  }
  if (!state.nbaPlayoffs?.completed) {
    simulateFullNBAPlayoffs(state);
  }
}

// ============================================================================
// COLLEGE POSTSEASON & OFFSEASON FLOW
// ============================================================================

export function runConferenceTournamentsAction(state: CareerState): CareerState {
  const next = cloneState(state);
  simulateAllConferenceTournaments(next);
  next.marchMadness = buildMarchMadnessBracket(next);
  next.stage = 'COLLEGE_MARCH_MADNESS';

  const user = next.players[next.myPlayer.playerId];
  const userSchool = user ? next.collegeTeams[user.teamId] : null;
  const userTourney = userSchool ? next.conferenceTournaments[userSchool.conferenceId] : null;
  if (userTourney?.championId === user?.teamId) {
    recordMilestone(
      next,
      `conf_champ_${next.seasonYear}`,
      `${userTourney.conferenceName} Champion`,
      `Cut down the nets with ${userSchool?.commonName} to clinch an automatic March Madness bid!`,
      'NCAA',
    );
  }
  if (user && next.marchMadness.selection.seeds[user.teamId]) {
    const s = next.marchMadness.selection.seeds[user.teamId];
    recordMilestone(
      next,
      'first_mm',
      'First NCAA Tournament Appearance',
      `Earned a #${s.seed} seed in the ${s.region} Region with ${userSchool?.commonName}.`,
      'NCAA',
    );
  }

  pushNews(next, {
    category: 'NCAA',
    headline: `Selection Sunday Complete — 68-Team ${next.seasonLabel} March Madness Bracket Revealed`,
    summary: `31 conference champions and 37 at-large bids are locked into the East, West, South, and Midwest regions.`,
  });
  return next;
}

export function advanceMarchMadnessAction(state: CareerState, fullTournament = false): CareerState {
  const next = cloneState(state);
  if (fullTournament) {
    simulateFullMarchMadness(next);
  } else {
    simulateMarchMadnessRound(next);
  }

  if (next.marchMadness?.completed) {
    const awards = computeCollegeSeasonAwards(next);
    next.collegeAwards.unshift(awards);

    // Sync NBA season in background so NBA Draft order is authentic!
    finishBackgroundNBASeason(next);

    const champTeam = next.marchMadness.championId
      ? next.collegeTeams[next.marchMadness.championId]
      : null;
    const user = next.players[next.myPlayer.playerId];

    if (champTeam && user && champTeam.id === user.teamId) {
      next.myPlayer.championships.push({
        season: next.seasonLabel,
        league: 'NCAA',
        teamName: champTeam.commonName,
      });
      recordMilestone(
        next,
        `ncaa_champ_${next.seasonYear}`,
        'NCAA National Champion',
        `Won the ${next.seasonLabel} NCAA Division I National Championship with ${champTeam.commonName}!`,
        'NCAA',
      );
    }

    // Record user's college season log
    if (user && user.league === 'NCAA') {
      const school = next.collegeTeams[user.teamId];
      const userAwards = next.myPlayer.awards
        .filter((a) => a.season === next.seasonLabel && a.league === 'NCAA')
        .map((a) => a.award);
      const seedInfo = next.marchMadness.selection.seeds[user.teamId];
      const postResult =
        champTeam?.id === user.teamId
          ? 'NCAA National Champion'
          : seedInfo
          ? `NCAA Tournament (#${seedInfo.seed} ${seedInfo.region})`
          : 'Missed NCAA Tournament';

      const seasonLog: CareerSeasonLog = {
        seasonLabel: next.seasonLabel,
        seasonYear: next.seasonYear,
        league: 'NCAA',
        teamId: user.teamId,
        teamName: school?.commonName ?? 'NCAA',
        teamAbbr: school?.abbr ?? 'NCAA',
        classYear: user.classYear,
        role: next.myPlayer.collegeRole,
        overallAtEnd: user.overall,
        stats: { ...user.seasonStats },
        awards: userAwards,
        teamRecord: school ? `${school.record.wins}-${school.record.losses}` : '0-0',
        postseasonResult: postResult,
      };
      next.myPlayer.careerSeasons.push(seasonLog);
      next.myPlayer.collegeYearsCompleted += 1;
    }

    recordHistoricalSeasonSnapshot(next);

    if (champTeam) {
      pushNews(next, {
        category: 'NCAA',
        headline: `${champTeam.commonName} ${champTeam.mascot} Win the ${next.seasonLabel} NCAA National Championship`,
        summary: `${champTeam.officialName} cuts down the nets to capture national title #${champTeam.nationalChampionships}.`,
        relatedTeamId: champTeam.id,
      });
    }

    next.stage = 'COLLEGE_OFFSEASON';
  }

  return next;
}

export function enterTransferPortalAction(state: CareerState): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return next;
  next.transferOffers = generateTransferPortalOffers(
    user,
    user.teamId,
    next.collegeTeams,
    next.players,
  );
  next.stage = 'TRANSFER_PORTAL';
  pushNews(next, {
    category: 'NCAA',
    headline: `${user.firstName} ${user.lastName} Enters the NCAA Transfer Portal`,
    summary: `Multiple Division I programs have reached out immediately regarding a starting opportunity.`,
    relatedPlayerId: user.id,
  });
  return next;
}

export function commitTransferAndStartNextCollegeSeason(
  state: CareerState,
  newSchoolId: string,
): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  const school = next.collegeTeams[newSchoolId];
  if (!user || !school) return next;

  user.teamId = newSchoolId;
  user.college = school.commonName;
  pushNews(next, {
    category: 'NCAA',
    headline: `${user.firstName} ${user.lastName} Transfers to ${school.commonName}`,
    summary: `${user.lastName} commits to ${school.officialName} via the Transfer Portal for the upcoming season.`,
    relatedTeamId: newSchoolId,
    relatedPlayerId: user.id,
  });
  return startNextSeason(next, 'COLLEGE');
}

export function returnToCollegeAction(state: CareerState): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return next;
  pushNews(next, {
    category: 'Career',
    headline: `${user.firstName} ${user.lastName} Returns to ${next.collegeTeams[user.teamId]?.commonName ?? 'College'} for Next Season`,
    summary: `${user.lastName} withdraws from draft consideration to pursue another NCAA championship run.`,
    relatedPlayerId: user.id,
  });
  return startNextSeason(next, 'COLLEGE');
}

export function declareForNBADraftAction(state: CareerState): CareerState {
  const next = cloneState(state);
  next.nbaDraft = initializeNBADraft(next, true);
  next.stage = 'NBA_DRAFT_PREP';

  const user = next.players[next.myPlayer.playerId];
  const userProspect = next.nbaDraft.prospects.find((p) => p.isUser);
  if (user) {
    pushNews(next, {
      category: 'Draft',
      headline: `${user.firstName} ${user.lastName} Officially Declares for the ${next.seasonYear} NBA Draft`,
      summary: `Projected as a ${userProspect?.tier ?? 'Draft'} prospect (${userProspect?.projectedRange ?? '2nd Round'}) entering the NBA Draft Combine.`,
      relatedPlayerId: user.id,
    });
  }
  return next;
}

export function updateDraftPrepAction(
  state: CareerState,
  payload: { agent?: string; interviewTeamId?: string; runCombine?: boolean },
): CareerState {
  const next = cloneState(state);
  if (!next.nbaDraft) return next;
  const user = next.players[next.myPlayer.playerId];

  if (payload.agent) next.nbaDraft.userAgent = payload.agent;
  if (payload.interviewTeamId && !next.nbaDraft.userInterviewsCompleted.includes(payload.interviewTeamId)) {
    next.nbaDraft.userInterviewsCompleted.push(payload.interviewTeamId);
  }
  if (payload.runCombine && user) {
    const score = Math.min(
      99,
      Math.round(
        (user.attributes.speed +
          user.attributes.vertical +
          user.attributes.agility +
          user.attributes.threePointShot +
          user.attributes.basketballIQ) /
          5 +
          4,
      ),
    );
    next.nbaDraft.combineScore = score;
  }
  return next;
}

export function enterDraftRoomAction(state: CareerState): CareerState {
  const next = cloneState(state);
  if (!next.nbaDraft) next.nbaDraft = initializeNBADraft(next, true);
  next.stage = 'NBA_DRAFT';
  return next;
}

export function simDraftPicksAction(state: CareerState, count: number): CareerState {
  const next = cloneState(state);
  const made = advanceNBADraftPicks(next, count);
  const userPick = made.find((p) => p.prospect.isUser);
  if (userPick) {
    const team = next.nbaTeams[userPick.teamId];
    recordMilestone(
      next,
      'nba_drafted',
      `Selected #${userPick.pick} Overall in the NBA Draft`,
      `Drafted in Round ${userPick.round}, Pick #${userPick.pick} by the ${team?.fullName ?? userPick.teamAbbr}.`,
      'NBA',
    );
    pushNews(next, {
      category: 'Draft',
      headline: `${team?.fullName ?? userPick.teamAbbr} Select ${userPick.prospect.name} with Pick #${userPick.pick}`,
      summary: `Draft Grade: ${userPick.grade}. ${userPick.prospect.name} signs a rookie-scale NBA contract and joins ${team?.city ?? 'the roster'}.`,
      relatedTeamId: userPick.teamId,
      relatedPlayerId: userPick.prospect.playerId,
    });
  }
  return next;
}

export function finishDraftAndBeginNBASeason(state: CareerState): CareerState {
  const next = cloneState(state);
  if (next.nbaDraft && !next.nbaDraft.completed) {
    advanceNBADraftPicks(next, 60);
  }
  return startNextSeason(next, 'NBA');
}

// ============================================================================
// NBA POSTSEASON, TRADES, FREE AGENCY, NEXT SEASON & RETIREMENT
// ============================================================================

export function advanceNBAPlayoffsAction(state: CareerState, fullPlayoffs = false): CareerState {
  const next = cloneState(state);
  if (fullPlayoffs) {
    simulateFullNBAPlayoffs(next);
  } else {
    advanceNBAPlayoffsRound(next);
  }

  if (next.nbaPlayoffs?.completed) {
    const champTeam = next.nbaPlayoffs.championId
      ? next.nbaTeams[next.nbaPlayoffs.championId]
      : null;
    const fmvp = next.nbaPlayoffs.finalsMvpId
      ? next.players[next.nbaPlayoffs.finalsMvpId]
      : null;
    const user = next.players[next.myPlayer.playerId];

    if (fmvp && fmvp.isUser) {
      next.myPlayer.awards.push({
        season: next.seasonLabel,
        league: 'NBA',
        award: 'NBA Finals MVP',
      });
    }

    if (champTeam && user && champTeam.id === user.teamId) {
      next.myPlayer.championships.push({
        season: next.seasonLabel,
        league: 'NBA',
        teamName: champTeam.fullName,
      });
      recordMilestone(
        next,
        `nba_champ_${next.seasonYear}`,
        'NBA Champion',
        `Captured the ${next.seasonLabel} NBA Championship with the ${champTeam.fullName}!`,
        'NBA',
      );
    }

    if (user && user.league === 'NBA') {
      const team = next.nbaTeams[user.teamId];
      const userAwards = next.myPlayer.awards
        .filter((a) => a.season === next.seasonLabel && a.league === 'NBA')
        .map((a) => a.award);
      const madePlayoffs =
        next.nbaPlayoffs.eastSeeds.includes(user.teamId) ||
        next.nbaPlayoffs.westSeeds.includes(user.teamId);

      next.myPlayer.careerSeasons.push({
        seasonLabel: next.seasonLabel,
        seasonYear: next.seasonYear,
        league: 'NBA',
        teamId: user.teamId,
        teamName: team?.fullName ?? 'NBA',
        teamAbbr: team?.abbr ?? 'NBA',
        role: next.myPlayer.nbaRole,
        overallAtEnd: user.overall,
        stats: { ...user.seasonStats },
        awards: userAwards,
        teamRecord: team ? `${team.record.wins}-${team.record.losses}` : '0-0',
        postseasonResult:
          champTeam?.id === user.teamId
            ? 'NBA Champion'
            : madePlayoffs
            ? 'NBA Playoffs'
            : 'Missed Playoffs',
      });
    }

    recordHistoricalSeasonSnapshot(next);

    if (champTeam) {
      pushNews(next, {
        category: 'NBA',
        headline: `${champTeam.fullName} Win the ${next.seasonLabel} NBA Finals!`,
        summary: `${fmvp ? `${fmvp.firstName} ${fmvp.lastName} took home Bill Russell NBA Finals MVP honors.` : ''} Franchise title #${champTeam.championships}.`,
        relatedTeamId: champTeam.id,
      });
    }

    // Update Legacy Score
    const legacy = evaluateLegacyAndHallOfFame(next);
    next.myPlayer.legacyScore = legacy.legacyScore;

    // Decrement user contract years & build Free Agency offers if expiring!
    if (user?.contract) {
      user.contract.yearsRemaining = Math.max(0, user.contract.yearsRemaining - 1);
    }

    if (user && (!user.contract || user.contract.yearsRemaining <= 0)) {
      next.freeAgentOffers = buildFreeAgentOffers(next, user);
      next.stage = 'NBA_FREE_AGENCY';
    } else {
      next.stage = 'NBA_OFFSEASON';
    }
  }

  return next;
}

function buildFreeAgentOffers(state: CareerState, user: Player): FreeAgentOffer[] {
  const avg = computePlayerAverages(user.seasonStats);
  const marketSalary = Math.min(
    58,
    Math.max(3.5, Number(((user.overall - 68) * 1.9 + avg.ppg * 0.45).toFixed(1))),
  );

  const teams = Object.values(state.nbaTeams);
  const ranked = teams
    .map((t) => {
      const roster = Object.values(state.players).filter((p) => p.teamId === t.id && !p.isUser);
      const posCount = roster.filter((r) => r.position === user.position).length;
      const needScore = (posCount <= 1 ? 12 : 4) + (t.id === user.teamId ? 10 : 0) + Math.random() * 15;
      return { team: t, roster, score: needScore };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return ranked.map(({ team, roster }, idx) => {
    const mult = idx === 0 ? 1.05 : 0.92 + Math.random() * 0.14;
    const years = user.overall >= 85 ? 4 : user.overall >= 78 ? 3 : 2;
    const projectedRole = determineNBARole(user, [...roster, user], 65, null);
    return {
      id: `fa_${team.id}_${state.seasonYear}`,
      teamId: team.id,
      teamName: team.fullName,
      annualSalaryM: Number(Math.min(60, Math.max(2.5, marketSalary * mult)).toFixed(1)),
      years,
      option: years >= 3 ? 'Player Option' : 'Team Option',
      projectedRole,
      pitch:
        team.id === user.teamId
          ? `Re-sign with ${team.fullName} and continue building your legacy in ${team.city}.`
          : `${team.fullName} wants you as a ${projectedRole} in ${team.headCoach}'s ${team.coachingStyle} system.`,
    };
  });
}

export function signFreeAgentOfferAction(state: CareerState, offerId: string): CareerState {
  const next = cloneState(state);
  const offer = next.freeAgentOffers.find((o) => o.id === offerId);
  const user = next.players[next.myPlayer.playerId];
  if (!offer || !user) return next;

  user.teamId = offer.teamId;
  user.contract = {
    teamId: offer.teamId,
    annualSalaryM: offer.annualSalaryM,
    yearsRemaining: offer.years,
    totalYears: offer.years,
    type: offer.annualSalaryM >= 38 ? 'Max' : 'Standard',
    option: offer.option,
    isEstimated: false,
  };
  next.freeAgentOffers = [];

  pushNews(next, {
    category: 'Transactions',
    headline: `${user.firstName} ${user.lastName} Signs ${offer.years}-Year, $${(offer.annualSalaryM * offer.years).toFixed(1)}M Deal with ${offer.teamName}`,
    summary: `In a headline free agency move, ${user.lastName} joins ${offer.teamName} projected as a ${offer.projectedRole}.`,
    relatedTeamId: offer.teamId,
    relatedPlayerId: user.id,
  });

  return startNextSeason(next, 'NBA');
}

export function requestTradeAction(state: CareerState, targetTeamId?: string): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user || user.league !== 'NBA') return next;
  const oldTeam = next.nbaTeams[user.teamId];
  const candidates = Object.values(next.nbaTeams).filter((t) => t.id !== user.teamId);
  const dest =
    (targetTeamId && next.nbaTeams[targetTeamId]) ||
    candidates[Math.floor(Math.random() * candidates.length)];
  if (!oldTeam || !dest) return next;

  // Pick a matching salary/talent player going back to oldTeam
  const destPlayers = Object.values(next.players)
    .filter((p) => p.teamId === dest.id && !p.isUser)
    .sort((a, b) => Math.abs(a.overall - user.overall) - Math.abs(b.overall - user.overall));
  const swapped = destPlayers[0];

  user.teamId = dest.id;
  if (user.contract) user.contract.teamId = dest.id;
  if (swapped) {
    swapped.teamId = oldTeam.id;
    if (swapped.contract) swapped.contract.teamId = oldTeam.id;
  }

  const summary = `${dest.fullName} acquire ${user.firstName} ${user.lastName} from ${oldTeam.fullName}${swapped ? ` in exchange for ${swapped.firstName} ${swapped.lastName} and draft compensation` : ''}.`;
  next.trades.unshift({
    id: `tr_${Date.now()}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    teamAId: oldTeam.id,
    teamBId: dest.id,
    teamASentPlayerIds: [user.id],
    teamBSentPlayerIds: swapped ? [swapped.id] : [],
    summary,
    involvedUser: true,
  });

  pushNews(next, {
    category: 'Transactions',
    headline: `BLOCKBUSTER: ${user.firstName} ${user.lastName} Traded to ${dest.fullName}`,
    summary,
    relatedTeamId: dest.id,
    relatedPlayerId: user.id,
  });

  refreshAllTeamRatings(next.players, next.collegeTeams, next.nbaTeams);
  return next;
}

function runAITradeDeadline(state: CareerState): void {
  const strategies = assignNBAFrontOfficeStrategies(state);
  const teams = Object.values(state.nbaTeams);
  const freq = state.settings.tradeFrequency ?? 'Normal';
  const targetTrades = freq === 'Low' ? 2 : freq === 'High' ? 6 : 4;

  let completed = 0;
  let attempts = 0;
  while (completed < targetTrades && attempts < 24) {
    attempts++;
    const tA = teams[Math.floor(Math.random() * teams.length)];
    const tB = teams[Math.floor(Math.random() * teams.length)];
    if (!tA || !tB || tA.id === tB.id) continue;

    const stratA = strategies[tA.id] ?? 'Retooling';
    const stratB = strategies[tB.id] ?? 'Retooling';
    const pA = Object.values(state.players).filter(
      (p) => p.teamId === tA.id && !p.isUser && p.overall < 87 && (stratA === 'Rebuilding' ? p.age >= 25 : p.age <= 26),
    );
    const pB = Object.values(state.players).filter(
      (p) => p.teamId === tB.id && !p.isUser && p.overall < 87 && (stratB === 'Rebuilding' ? p.age >= 25 : p.age <= 26),
    );
    if (!pA.length || !pB.length) continue;

    const sA = pA[Math.floor(Math.random() * pA.length)];
    const sB = pB[Math.floor(Math.random() * pB.length)];
    const check = evaluateTradeFairness(state, tA.id, tB.id, [sA.id], [sB.id]);
    if (!check.accepted) continue;

    sA.teamId = tB.id;
    sB.teamId = tA.id;
    if (sA.contract) sA.contract.teamId = tB.id;
    if (sB.contract) sB.contract.teamId = tA.id;

    const summary = `${tA.abbr} (${stratA}) sends ${sA.firstName} ${sA.lastName} (${sA.overall} OVR) to ${tB.abbr} (${stratB}) for ${sB.firstName} ${sB.lastName} (${sB.overall} OVR).`;
    state.trades.unshift({
      id: `tr_ai_${state.seasonYear}_${completed}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      teamAId: tA.id,
      teamBId: tB.id,
      teamASentPlayerIds: [sA.id],
      teamBSentPlayerIds: [sB.id],
      summary,
      involvedUser: false,
    });
    pushNews(state, {
      category: 'Transactions',
      headline: `Trade Deadline Deal: ${tA.name} & ${tB.name} Swap ${sA.lastName} for ${sB.lastName}`,
      summary,
      relatedTeamId: tA.id,
    });
    completed++;
  }
  refreshAllTeamRatings(state.players, state.collegeTeams, state.nbaTeams);
}

function recordHistoricalSeasonSnapshot(state: CareerState): void {
  if (state.history.some((h) => h.seasonYear === state.seasonYear)) return;
  const ncaaChampId = state.marchMadness?.championId ?? '';
  const ncaaChamp = state.collegeTeams[ncaaChampId];
  const ncaaMop = state.marchMadness?.mopPlayerId ? state.players[state.marchMadness.mopPlayerId] : null;
  const ncaaPoy = state.collegeAwards[0]?.individual[0]?.playerName ?? '—';

  const nbaChampId = state.nbaPlayoffs?.championId ?? '';
  const nbaChamp = state.nbaTeams[nbaChampId];
  const fmvp = state.nbaPlayoffs?.finalsMvpId ? state.players[state.nbaPlayoffs.finalsMvpId] : null;
  const nbaMvp = state.nbaAwards[0]?.individual[0]?.playerName ?? '—';
  const cupChamp = state.nbaCup?.championId ? state.nbaTeams[state.nbaCup.championId]?.fullName ?? '—' : '—';
  const topPick = state.nbaDraft?.picks[0]?.prospect.name ?? 'Pending Draft';

  state.history.unshift({
    seasonLabel: state.seasonLabel,
    seasonYear: state.seasonYear,
    ncaaChampionId: ncaaChampId,
    ncaaChampionName: ncaaChamp ? `${ncaaChamp.commonName} ${ncaaChamp.mascot}` : '—',
    ncaaMopName: ncaaMop ? `${ncaaMop.firstName} ${ncaaMop.lastName}` : '—',
    ncaaPoyName: ncaaPoy,
    nbaChampionId: nbaChampId,
    nbaChampionName: nbaChamp?.fullName ?? '—',
    nbaFinalsMvpName: fmvp ? `${fmvp.firstName} ${fmvp.lastName}` : '—',
    nbaMvpName: nbaMvp,
    nbaCupChampionName: cupChamp,
    draftNumberOnePick: topPick,
  });
}

export function startNextSeason(state: CareerState, mode: 'COLLEGE' | 'NBA'): CareerState {
  const next = cloneState(state);
  next.seasonYear += 1;
  next.seasonLabel = formatSeasonLabel(next.seasonYear);
  next.currentDay = 0;
  next.currentDate = `${next.seasonYear - 1}-${mode === 'NBA' ? '10-21' : '11-04'}`;

  // Reset team records
  for (const t of Object.values(next.collegeTeams)) {
    t.record = createEmptyTeamRecord();
  }
  for (const t of Object.values(next.nbaTeams)) {
    t.record = createEmptyTeamRecord();
    t.cupWins = 0;
    t.cupLosses = 0;
    t.cupPointDiff = 0;
  }

  // Age players, reset season stats, progress young players / decline older vets, advance college classes
  const nextClass: Record<CollegeClassYear, CollegeClassYear> = {
    FR: 'SO',
    SO: 'JR',
    JR: 'SR',
    SR: 'SR',
  };

  for (const p of Object.values(next.players)) {
    p.age += 1;
    p.seasonStats = createEmptyStats();
    p.fatigue = 0;
    p.recentForm = 0;
    p.injury = null;

    if (p.league === 'NBA') {
      p.nbaExperience += 1;
      if (!p.isUser) {
        const delta = p.age <= 24 ? 2 : p.age <= 28 ? 0 : p.age <= 32 ? -1 : -2;
        p.overall = Math.max(66, Math.min(99, p.overall + delta));
        if (p.contract) {
          p.contract.yearsRemaining = Math.max(1, p.contract.yearsRemaining - 1);
        }
      }
    } else {
      // College progression & turnover
      if (p.isUser) {
        p.classYear = nextClass[p.classYear ?? 'FR'];
      } else if (p.classYear === 'SR') {
        // Replace graduating senior with an incoming generated freshman on the same school
        p.classYear = 'FR';
        p.age = 19;
        const school = next.collegeTeams[p.teamId];
        const base = school ? 56 + Math.round(school.prestige * 0.24) : 70;
        p.overall = Math.max(60, Math.min(82, base + Math.floor(Math.random() * 5 - 2)));
        p.dataProvenance = 'generated_fictional';
        p.attributesProvenance = 'generated_fictional';
      } else {
        p.classYear = nextClass[p.classYear ?? 'FR'];
        p.overall = Math.min(88, p.overall + 1);
      }
    }
  }

  // Clear per-season tournaments & build fresh schedules
  next.conferenceTournaments = {};
  next.marchMadness = null;
  next.nbaCup = null;
  next.allStarWeekend = null;
  next.nbaPlayoffs = null;
  next.nbaDraft = null;
  next.transferOffers = [];
  next.freeAgentOffers = [];

  refreshAllTeamRatings(next.players, next.collegeTeams, next.nbaTeams);
  next.collegeSchedule = generateCollegeSchedule(
    next.seasonYear,
    next.collegeConferences,
    next.collegeTeams,
  );
  next.nbaSchedule = generateNBASchedule(next.seasonYear, next.nbaTeams);
  next.stage = mode === 'NBA' ? 'NBA_SEASON' : 'COLLEGE_SEASON';

  recomputeMyPlayerDerived(next);
  assignNBAFrontOfficeStrategies(next);
  const life = ensureCareerLife(next);
  life.weeklyActionsRemaining = 3;
  life.readiness = 85;
  life.userShotHistory = [];

  pushNews(next, {
    category: mode === 'NBA' ? 'NBA' : 'NCAA',
    headline: `Welcome to the ${next.seasonLabel} ${mode === 'NBA' ? 'NBA' : 'NCAA Division I'} Basketball Season`,
    summary: `Training camps are complete, offseason roster turnover and recruiting classes are locked in, and opening night schedules are live.`,
  });

  return next;
}

export function retireMyPlayerAction(state: CareerState): CareerState {
  const next = cloneState(state);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return next;

  const evalResult = evaluateLegacyAndHallOfFame(next);
  next.myPlayer.legacyScore = evalResult.legacyScore;
  next.myPlayer.hallOfFameInducted = evalResult.hallOfFameInducted;

  // Check Jersey Retirement eligibility with franchises where user played >= 2 seasons or won a title
  const teamTenure: Record<string, { name: string; seasons: number; titles: number }> = {};
  for (const s of next.myPlayer.careerSeasons) {
    if (!teamTenure[s.teamId]) {
      teamTenure[s.teamId] = { name: s.teamName, seasons: 0, titles: 0 };
    }
    teamTenure[s.teamId].seasons += 1;
    if (s.postseasonResult.includes('Champion')) teamTenure[s.teamId].titles += 1;
  }
  for (const [teamId, info] of Object.entries(teamTenure)) {
    if (info.titles >= 1 || info.seasons >= 3) {
      if (!next.myPlayer.retiredJerseys.some((j) => j.teamId === teamId)) {
        next.myPlayer.retiredJerseys.push({
          teamId,
          teamName: info.name,
          number: user.jerseyNumber,
          year: next.seasonYear,
        });
      }
    }
  }

  next.stage = 'RETIRED';
  pushNews(next, {
    category: 'Career',
    headline: `${user.firstName} ${user.lastName} Announces Retirement — Legacy Score ${evalResult.legacyScore}`,
    summary: `${evalResult.hallOfFameInducted ? 'Officially inducted into the Basketball Hall of Fame!' : `Concludes an unforgettable career as a ${evalResult.tierLabel}.`}`,
    relatedPlayerId: user.id,
  });

  return next;
}

export function createDemoAutostartCareer(): CareerState {
  const attrs = applyArchetype('PG', 'shot_creating_playmaker', 72);
  const created = createCareerFromCharacter(1, {
    firstName: 'Devon',
    lastName: 'Mercer',
    nickname: 'Ice',
    jerseyNumber: 3,
    dateOfBirth: '2006-04-14',
    age: 19,
    nationality: 'American',
    country: 'United States',
    hometown: 'Charlotte',
    stateOrRegion: 'North Carolina',
    highSchool: 'Oak Hill Academy',
    preferredHand: 'Right',
    secondaryHand: 'Left',
    position: 'PG',
    secondaryPosition: 'SG',
    heightInches: 75,
    weightLbs: 194,
    wingspanInches: 79,
    standingReachInches: 99,
    bodyFrame: 'Athletic',
    shoeSize: 13,
    playStyle: 'Three-Level Lead Guard',
    archetypeId: 'shot_creating_playmaker',
    attributes: attrs,
    overdriveEnabled: false,
  });
  const committed = commitToCollege(created, 'ncaa_duke');
  return beginCollegeSeasonFromCommitment(committed);
}

function cloneState(state: CareerState): CareerState {
  return structuredClone(state);
}
