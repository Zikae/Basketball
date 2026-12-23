import {
  BrandDeal,
  CareerGoal,
  CareerLifeState,
  CareerState,
  CareerTimelineEvent,
  DefensiveScheme,
  GameBoxScore,
  LeagueType,
  PersonalityArchetype,
  Player,
  RelationshipEntry,
  ScheduledGame,
  StorylineEntry,
  TrainingFocus,
} from '../../types/basketball';
import { createDefaultCareerLife } from '../../services/saves/saveManager';
import { pickDefensiveScheme } from '../simulation/matchEngine';
import { computePlayerAverages, gradeBoxScore } from '../statistics/statsEngine';

export type WeeklyActivityType =
  | 'team_practice'
  | 'shooting_drill'
  | 'finishing_drill'
  | 'playmaking_film'
  | 'defensive_grind'
  | 'recovery'
  | 'academic_study'
  | 'media_brand';

export type CoachConversationTopic =
  | 'ask_role'
  | 'ask_improve'
  | 'discuss_strategy'
  | 'request_start';

export type TeammateInteractionType = 'workout' | 'film' | 'encourage';

export interface PregameScoutingReport {
  game: ScheduledGame;
  isUserHome: boolean;
  userTeamName: string;
  userTeamAbbr: string;
  userTeamRecord: string;
  userTeamColor: string;
  userTeamLogo: string;
  oppTeamId: string;
  oppTeamName: string;
  oppTeamAbbr: string;
  oppTeamRecord: string;
  oppTeamColor: string;
  oppTeamLogo: string;
  arena: string;
  isRivalry: boolean;
  stageTag: string;
  oppPpg: number;
  oppOppg: number;
  oppPace: number;
  oppCoachingStyle: string;
  oppProjectedScheme: DefensiveScheme;
  oppTopPlayers: { player: Player; ppg: number; rpg: number; apg: number }[];
  userProjectedStarters: Player[];
  oppProjectedStarters: Player[];
  userExpectedStarter: boolean;
  userRoleReason: string;
  keyMatchupNote: string;
}

export interface PostgameReportData {
  grade: string;
  gradeSummary: string;
  coachQuote: string;
  mediaHeadline: string;
  teammateReaction: string;
  interviewQuestion: string;
  interviewOptions: {
    tone: PersonalityArchetype;
    label: string;
    quote: string;
    effectNote: string;
  }[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number(v.toFixed(1))));
}

function getTeamMeta(state: CareerState, league: LeagueType, teamId: string) {
  if (league === 'NBA') {
    const t = state.nbaTeams[teamId];
    return t
      ? {
          id: t.id,
          name: t.fullName,
          shortName: t.name,
          abbr: t.abbr,
          coach: t.headCoach,
          arena: t.arena,
          color: t.primaryColor,
          logo: t.logoUrl,
          pace: t.pace,
          coachingStyle: t.coachingStyle,
          record: t.record,
          rivals: t.rivals,
        }
      : null;
  }
  if (league === 'HS') {
    const hs = state.highSchoolTeams?.[teamId];
    return hs
      ? {
          id: hs.id,
          name: hs.officialName,
          shortName: hs.commonName,
          abbr: hs.abbr,
          coach: hs.headCoach,
          arena: hs.arenaOrGym,
          color: hs.primaryColor,
          logo: hs.logoMeta.logoUrl ?? '',
          pace: hs.pace,
          coachingStyle: hs.coachingStyle,
          record: hs.record,
          rivals: [] as string[],
        }
      : null;
  }
  if (league === 'INTL') {
    const club = state.intlClubs?.[teamId];
    return club
      ? {
          id: club.id,
          name: club.canonicalName,
          shortName: club.shortName,
          abbr: club.abbr,
          coach: club.headCoach,
          arena: club.arena,
          color: club.primaryColor,
          logo: club.logoMeta.logoUrl ?? '',
          pace: club.pace,
          coachingStyle: club.coachingStyle,
          record: club.record,
          rivals: [] as string[],
        }
      : null;
  }
  const c = state.collegeTeams[teamId];
  return c
    ? {
        id: c.id,
        name: `${c.commonName} ${c.mascot}`,
        shortName: c.commonName,
        abbr: c.abbr,
        coach: c.headCoach !== 'Program Head Coach' ? c.headCoach : `${c.commonName} Head Coach`,
        arena: c.arena,
        color: c.primaryColor,
        logo: c.logoUrl,
        pace: c.pace,
        coachingStyle: c.coachingStyle,
        record: c.record,
        rivals: c.rivals,
      }
    : null;
}

export function addTimelineEvent(
  state: CareerState,
  event: Omit<CareerTimelineEvent, 'id' | 'date' | 'seasonLabel' | 'league'>,
): void {
  const life = ensureCareerLife(state);
  const user = state.players[state.myPlayer.playerId];
  const league = user?.league ?? 'NCAA';
  const entry: CareerTimelineEvent = {
    id: `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    league,
    ...event,
  };
  if (life.timeline.some((e) => e.title === entry.title && e.seasonLabel === entry.seasonLabel)) {
    return;
  }
  life.timeline.unshift(entry);
  if (life.timeline.length > 120) life.timeline.length = 120;
}

function syncTeamRelationships(state: CareerState, life: CareerLifeState): void {
  const user = state.players[state.myPlayer.playerId];
  if (!user || user.teamId === 'uncommitted') return;
  const team = getTeamMeta(state, user.league, user.teamId);
  if (!team) return;

  const existingById = new Map(life.relationships.map((r) => [r.personId, r]));
  const coachId = `coach_${team.id}`;
  const coachRel: RelationshipEntry = existingById.get(coachId) ?? {
    personId: coachId,
    name: team.coach,
    roleLabel: 'Head Coach',
    teamId: team.id,
    trust: Math.round(state.myPlayer.coachTrust),
    chemistry: Math.round(state.myPlayer.coachTrust),
  };
  coachRel.trust = Math.round(state.myPlayer.coachTrust);

  const teammates = Object.values(state.players)
    .filter((p) => p.teamId === user.teamId && !p.isUser)
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 5);

  const oldestVet = [...teammates].sort((a, b) => b.age - a.age)[0];

  const nextRels: RelationshipEntry[] = [coachRel];
  teammates.forEach((tm, idx) => {
    const prev = existingById.get(tm.id);
    const isMentor = oldestVet?.id === tm.id && tm.age >= user.age + 1;
    const roleLabel = isMentor
      ? 'Veteran Mentor'
      : idx === 0
      ? 'Team Star'
      : tm.position === user.position
      ? 'Position Rival / Partner'
      : 'Rotation Teammate';
    nextRels.push(
      prev
        ? { ...prev, name: `${tm.firstName} ${tm.lastName}`, roleLabel, isMentor }
        : {
            personId: tm.id,
            name: `${tm.firstName} ${tm.lastName}`,
            roleLabel,
            teamId: team.id,
            trust: isMentor ? 74 : 68,
            chemistry: isMentor ? 76 : 70,
            isMentor,
          },
    );
  });

  life.relationships = nextRels;
  const tmRels = nextRels.filter((r) => !r.personId.startsWith('coach_'));
  if (tmRels.length > 0) {
    life.teamChemistry = Math.round(
      tmRels.reduce((sum, r) => sum + r.chemistry, 0) / tmRels.length,
    );
  }
}

function buildSeasonGoals(state: CareerState, life: CareerLifeState): CareerGoal[] {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return [];
  const avg = computePlayerAverages(user.seasonStats);
  const team = getTeamMeta(state, user.league, user.teamId);
  const isStarter =
    user.league === 'NCAA'
      ? ['Starter', 'Star Player', 'Team Leader'].includes(state.myPlayer.collegeRole)
      : ['Starter', 'All-Star', 'Franchise Cornerstone', 'Superstar', 'League Legend'].includes(
          state.myPlayer.nbaRole,
        );

  const ppgTarget = user.league === 'NBA' ? (user.overall >= 84 ? 22 : 14) : user.overall >= 78 ? 16 : 11;
  const winTarget = user.league === 'NBA' ? 42 : 20;

  return [
    {
      id: `goal_short_train_${state.seasonYear}`,
      scope: 'Short-Term',
      title: 'Lock In Weekly Preparation',
      description: 'Complete 3 focused training or film sessions to elevate game-day readiness.',
      metric: 'training',
      targetValue: 3,
      currentValue: Math.min(3, life.trainingSessionsTotal),
      completed: life.trainingSessionsTotal >= 3,
      rewardText: '+4 Coach Trust & +5 Readiness floor',
    },
    {
      id: `goal_short_trust_${state.seasonYear}`,
      scope: 'Short-Term',
      title: isStarter ? 'Cement Locker-Room Leadership' : 'Earn Starting Lineup Consideration',
      description: isStarter
        ? 'Reach 75 Coach Trust through efficient play and team-first decisions.'
        : 'Build Coach Trust to 70 to earn a consistent starting role.',
      metric: 'coachTrust',
      targetValue: isStarter ? 75 : 70,
      currentValue: Math.round(state.myPlayer.coachTrust),
      completed: state.myPlayer.coachTrust >= (isStarter ? 75 : 70),
      rewardText: 'Expanded minutes & play-calling influence',
    },
    {
      id: `goal_season_ppg_${state.seasonYear}`,
      scope: 'Season',
      title: `Average ${ppgTarget}.0+ PPG This Season`,
      description: `Sustain at least ${ppgTarget} points per game across the ${state.seasonLabel} schedule.`,
      metric: 'ppg',
      targetValue: ppgTarget,
      currentValue: avg.ppg,
      completed: user.seasonStats.gamesPlayed >= 5 && avg.ppg >= ppgTarget,
      rewardText: '+6 Reputation & stronger brand offers',
    },
    {
      id: `goal_season_wins_${state.seasonYear}`,
      scope: 'Season',
      title: `Lead Team to ${winTarget}+ Wins`,
      description: `Help ${team?.shortName ?? 'your squad'} reach ${winTarget} victories in ${state.seasonLabel}.`,
      metric: 'wins',
      targetValue: winTarget,
      currentValue: team?.record.wins ?? 0,
      completed: (team?.record.wins ?? 0) >= winTarget,
      rewardText: 'Postseason momentum & legacy boost',
    },
  ];
}

function syncBrandDeals(state: CareerState, life: CareerLifeState): void {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return;
  const desiredType: 'NIL' | 'Endorsement' = user.league === 'NCAA' ? 'NIL' : 'Endorsement';
  const hasCurrentType = life.brandDeals.some((d) => d.type === desiredType);
  if (hasCurrentType) return;

  if (desiredType === 'NIL') {
    life.brandDeals = [
      {
        id: 'nil_campus_hydration',
        type: 'NIL',
        brandName: 'Summit Electrolyte Co.',
        category: 'Sports Hydration',
        annualValueK: 35,
        seasonsRemaining: 1,
        active: false,
        requirement: 'Open to all Division I student-athletes',
        pitch: 'Campus hydration campaign featuring game-day preparation clips and local signage.',
      },
      {
        id: 'nil_local_auto',
        type: 'NIL',
        brandName: 'Heritage Motor Group',
        category: 'Regional Partner',
        annualValueK: 85,
        seasonsRemaining: 1,
        active: false,
        requirement: 'Requires 45+ Fan Popularity or Starter role',
        pitch: 'Regional NIL showcase spot highlighting student-athlete community appearances.',
      },
      {
        id: 'nil_national_apparel',
        type: 'NIL',
        brandName: 'Apex Court Apparel',
        category: 'Footwear & Gear',
        annualValueK: 175,
        seasonsRemaining: 2,
        active: false,
        requirement: 'Requires 65+ Fan Popularity & 76+ OVR',
        pitch: 'National collegiate signature capsule with March Madness spotlight appearances.',
      },
    ];
  } else {
    life.brandDeals = [
      {
        id: 'nba_shoe_partner',
        type: 'Endorsement',
        brandName: 'Vanguard Athletics',
        category: 'Signature Footwear',
        annualValueK: 1200,
        seasonsRemaining: 3,
        active: false,
        requirement: 'Open to active NBA roster players',
        pitch: 'Multi-year NBA footwear deal with player-exclusive colorways on national broadcasts.',
      },
      {
        id: 'nba_beverage',
        type: 'Endorsement',
        brandName: 'Pulse Pro Hydration',
        category: 'National Media',
        annualValueK: 2400,
        seasonsRemaining: 2,
        active: false,
        requirement: 'Requires 60+ Fan Popularity',
        pitch: 'Prime-time NBA commercial series built around clutch moments and playoff intensity.',
      },
      {
        id: 'nba_global_watch',
        type: 'Endorsement',
        brandName: 'Aurelia Chronographs',
        category: 'Luxury Global Brand',
        annualValueK: 4800,
        seasonsRemaining: 3,
        active: false,
        requirement: 'Requires 80+ Fan Popularity & 84+ OVR',
        pitch: 'Global ambassador partnership reserved for All-Star caliber NBA headliners.',
      },
    ];
  }
}

function seedContextualStorylines(state: CareerState, life: CareerLifeState): void {
  const user = state.players[state.myPlayer.playerId];
  if (!user || user.teamId === 'uncommitted') return;
  const team = getTeamMeta(state, user.league, user.teamId);
  if (!team) return;

  const activeCount = life.storylines.filter((s) => s.status === 'Active').length;
  if (activeCount >= 2) return;

  const freq = state.settings.storylineFrequency ?? 'Normal';
  if (freq === 'Low' && activeCount >= 1) return;

  const openerId = `story_camp_${user.league}_${state.seasonYear}`;
  if (!life.storylines.some((s) => s.id === openerId)) {
    life.storylines.unshift({
      id: openerId,
      title: user.league === 'NCAA' ? 'Freshman Spotlight on Campus' : 'Training Camp Role Statement',
      category: 'Role',
      status: 'Active',
      summary: `${team.coach} is evaluating lineups early in the ${state.seasonLabel} campaign, and local beat writers asked how you view your role with ${team.shortName}.`,
      startedDate: state.currentDate,
      pendingPrompt: {
        question: `How do you respond during ${team.shortName} media availability?`,
        choices: [
          {
            id: 'team_first',
            label: 'Put the Team System First',
            tone: 'Humble & Team-First',
            trustDelta: 4,
            chemistryDelta: 4,
            popularityDelta: 1,
            confidenceDelta: 2,
            resultSummary: `${team.coach} praised your maturity in front of the locker room.`,
          },
          {
            id: 'bold_claim',
            label: 'Declare Ready for Big Moments',
            tone: 'Confident & Outspoken',
            trustDelta: -1,
            chemistryDelta: 1,
            popularityDelta: 6,
            confidenceDelta: 6,
            resultSummary: 'Your bold confidence sparked immediate buzz with fans and national media.',
          },
          {
            id: 'work_ethic',
            label: 'Let Film and Practice Speak',
            tone: 'Quiet Professional',
            trustDelta: 3,
            chemistryDelta: 2,
            popularityDelta: 2,
            confidenceDelta: 3,
            resultSummary: 'Veteran teammates respected your no-nonsense approach to preparation.',
          },
        ],
      },
    });
  }

  // Trigger a streak/performance storyline once user has played >= 3 games
  if (user.seasonStats.gamesPlayed >= 3) {
    const avg = computePlayerAverages(user.seasonStats);
    const streakId = `story_mid_${user.league}_${state.seasonYear}`;
    if (!life.storylines.some((s) => s.id === streakId)) {
      const hot = avg.ppg >= 15;
      life.storylines.unshift({
        id: streakId,
        title: hot ? 'Scouting Reports Adjusting to You' : 'Navigating Early-Season Adjustments',
        category: hot ? 'Media' : 'Locker Room',
        status: 'Active',
        summary: hot
          ? `Opposing coaches are starting to send extra help and trap your ball screens after your ${avg.ppg} PPG start.`
          : `Early matchups have tested your rhythm (${avg.ppg} PPG). Your mentor pulled you aside after film study.`,
        startedDate: state.currentDate,
        pendingPrompt: {
          question: hot
            ? 'How will you counter opponents loading up against you?'
            : 'How do you respond to the early-season learning curve?',
          choices: [
            {
              id: 'trust_pass',
              label: hot ? 'Embrace Playmaking & Punish Double-Teams' : 'Study Extra Film with Mentor',
              tone: 'Competitive Leader',
              trustDelta: 4,
              chemistryDelta: 5,
              popularityDelta: 2,
              confidenceDelta: 3,
              resultSummary: 'Teammates immediately noticed your sharper reads and communication.',
            },
            {
              id: 'extra_shots',
              label: hot ? 'Stay Aggressive & Hunt Tough Buckets' : 'Put Up Late-Night Reps Alone',
              tone: 'Confident & Outspoken',
              trustDelta: 2,
              chemistryDelta: 1,
              popularityDelta: 4,
              confidenceDelta: 5,
              resultSummary: 'Your edge and scoring confidence surged heading into the next matchup.',
            },
          ],
        },
      });
    }
  }
}

export function ensureCareerLife(state: CareerState): CareerLifeState {
  if (!state.careerLife) {
    state.careerLife = createDefaultCareerLife(state);
  }
  const life = state.careerLife;
  const user = state.players[state.myPlayer.playerId];

  if (user && user.league === 'NBA' && !life.agent) {
    life.agent = {
      name: state.myPlayer.draftInfo?.agentName ?? 'Marcus Vance (Apex Sports Group)',
      negotiation: 84,
      brandNetwork: 82,
      marketInsight: 86,
      style: 'Long-Term Legacy & Market Positioning',
    };
  }

  syncTeamRelationships(state, life);
  syncBrandDeals(state, life);
  life.goals = buildSeasonGoals(state, life);
  seedContextualStorylines(state, life);

  return life;
}

export function buildPregameScoutingReport(
  state: CareerState,
  game: ScheduledGame,
): PregameScoutingReport {
  const user = state.players[state.myPlayer.playerId];
  const isUserHome = user?.teamId === game.homeTeamId;
  const userTeamId = isUserHome ? game.homeTeamId : game.awayTeamId;
  const oppTeamId = isUserHome ? game.awayTeamId : game.homeTeamId;

  const userTeam = getTeamMeta(state, game.league, userTeamId)!;
  const oppTeam = getTeamMeta(state, game.league, oppTeamId)!;

  const oppGames = Math.max(1, oppTeam.record.wins + oppTeam.record.losses);
  const oppPpg =
    oppTeam.record.wins + oppTeam.record.losses > 0
      ? Number((oppTeam.record.pointsFor / oppGames).toFixed(1))
      : game.league === 'NBA'
      ? 112.4
      : 74.2;
  const oppOppg =
    oppTeam.record.wins + oppTeam.record.losses > 0
      ? Number((oppTeam.record.pointsAgainst / oppGames).toFixed(1))
      : game.league === 'NBA'
      ? 111.8
      : 71.8;

  const userRoster = Object.values(state.players)
    .filter((p) => p.teamId === userTeamId && !p.injury)
    .sort((a, b) => b.overall - a.overall);
  const oppRoster = Object.values(state.players)
    .filter((p) => p.teamId === oppTeamId && !p.injury)
    .sort((a, b) => b.overall - a.overall);

  const override = state.lineupOverrides?.[userTeamId];
  const userProjectedStarters = override?.starterIds?.length
    ? override.starterIds.map((id) => state.players[id]).filter(Boolean).slice(0, 5)
    : userRoster.slice(0, 5);
  const oppProjectedStarters = oppRoster.slice(0, 5);

  const oppTopPlayers = oppRoster.slice(0, 3).map((p) => {
    const avg = computePlayerAverages(p.seasonStats);
    return {
      player: p,
      ppg: p.seasonStats.gamesPlayed > 0 ? avg.ppg : Number(((p.overall - 54) * 0.58).toFixed(1)),
      rpg: p.seasonStats.gamesPlayed > 0 ? avg.rpg : Number((3.2 + (p.attributes.defensiveRebound - 65) * 0.12).toFixed(1)),
      apg: p.seasonStats.gamesPlayed > 0 ? avg.apg : Number((1.8 + (p.attributes.passVision - 65) * 0.14).toFixed(1)),
    };
  });

  const userExpectedStarter = Boolean(
    user &&
      (userProjectedStarters.some((p) => p.id === user.id) ||
        ['Starter', 'Star Player', 'Team Leader', 'All-Star', 'Franchise Cornerstone', 'Superstar'].includes(
          user.league === 'NCAA' ? state.myPlayer.collegeRole : state.myPlayer.nbaRole,
        )),
  );

  const userRoleReason = userExpectedStarter
    ? `Projected to start (${user.league === 'NCAA' ? state.myPlayer.collegeRole : state.myPlayer.nbaRole}) with ${Math.round(state.myPlayer.coachTrust)} Coach Trust and ${user.overall} OVR.`
    : `Projected off the bench (${user.league === 'NCAA' ? state.myPlayer.collegeRole : state.myPlayer.nbaRole}). Build Coach Trust past 70 or outplay roster competition to claim a starting spot.`;

  const isRivalry = userTeam.rivals.includes(oppTeamId) || oppTeam.rivals.includes(userTeamId);
  const oppProjectedScheme = pickDefensiveScheme(oppTeam.coachingStyle);

  const primaryOpp = oppTopPlayers[0];
  const keyMatchupNote = primaryOpp
    ? `${oppTeam.shortName} runs a ${oppTeam.coachingStyle} identity with ${oppProjectedScheme} defense. Slowing ${primaryOpp.player.firstName} ${primaryOpp.player.lastName} (${primaryOpp.player.overall} OVR ${primaryOpp.player.position}) is the top defensive priority.`
    : `Expect a disciplined ${oppTeam.coachingStyle} battle in ${oppTeam.arena}.`;

  return {
    game,
    isUserHome,
    userTeamName: userTeam.name,
    userTeamAbbr: userTeam.abbr,
    userTeamRecord: `${userTeam.record.wins}-${userTeam.record.losses}`,
    userTeamColor: userTeam.color,
    userTeamLogo: userTeam.logo,
    oppTeamId,
    oppTeamName: oppTeam.name,
    oppTeamAbbr: oppTeam.abbr,
    oppTeamRecord: `${oppTeam.record.wins}-${oppTeam.record.losses}`,
    oppTeamColor: oppTeam.color,
    oppTeamLogo: oppTeam.logo,
    arena: game.neutralSite ? 'Neutral Tournament Floor' : isUserHome ? userTeam.arena : oppTeam.arena,
    isRivalry,
    stageTag: isRivalry ? `Rivalry Game · ${game.competitionType}` : game.competitionType,
    oppPpg,
    oppOppg,
    oppPace: oppTeam.pace,
    oppCoachingStyle: oppTeam.coachingStyle,
    oppProjectedScheme,
    oppTopPlayers,
    userProjectedStarters,
    oppProjectedStarters,
    userExpectedStarter,
    userRoleReason,
    keyMatchupNote,
  };
}

export function performWeeklyActivity(
  state: CareerState,
  activityType: WeeklyActivityType,
): { state: CareerState; message: string } {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return { state: next, message: 'No active player found.' };

  if (life.weeklyActionsRemaining <= 0) {
    return {
      state: next,
      message: 'No weekly preparation slots left before the next game. Play or advance a game to reset weekly slots.',
    };
  }

  const fatigueScale =
    next.settings.fatigueImpact === 'Low' ? 0.65 : next.settings.fatigueImpact === 'High' ? 1.35 : 1.0;

  let title = '';
  let calType: CareerLifeState['weeklyLog'][number]['type'] = 'Training';
  let fatigueDelta = 0;
  let summary = '';

  switch (activityType) {
    case 'team_practice':
      title = 'Full Team Practice';
      calType = 'Practice';
      fatigueDelta = Math.round(7 * fatigueScale);
      life.readiness = clamp(life.readiness + 7, 30, 100);
      life.teamChemistry = clamp(life.teamChemistry + 4, 20, 100);
      next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 2.5, 10, 100);
      summary = 'Sharpened set execution with the first unit (+7 Readiness, +4 Chemistry, +2.5 Coach Trust).';
      break;
    case 'shooting_drill':
      title = 'Game-Speed Shooting Lab';
      calType = 'Training';
      fatigueDelta = Math.round(6 * fatigueScale);
      life.readiness = clamp(life.readiness + 6, 30, 100);
      life.confidence = clamp(life.confidence + 5, 25, 100);
      summary = 'Logged 300 catch-and-shoot & pull-up reps (+6 Readiness, +5 Confidence).';
      break;
    case 'finishing_drill':
      title = 'Contact Finishing & Footwork';
      calType = 'Training';
      fatigueDelta = Math.round(8 * fatigueScale);
      life.readiness = clamp(life.readiness + 6, 30, 100);
      life.confidence = clamp(life.confidence + 4, 25, 100);
      summary = 'Worked through bump-and-finish angles around the rim (+6 Readiness, +4 Confidence).';
      break;
    case 'playmaking_film':
      title = 'Opponent Film & Read Progression';
      calType = 'Film Study';
      fatigueDelta = 1;
      life.readiness = clamp(life.readiness + 8, 30, 100);
      life.composure = clamp(life.composure + 4, 30, 100);
      next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 2, 10, 100);
      summary = 'Broke down opponent pick-and-roll coverages (+8 Readiness, +4 Composure, +2 Trust).';
      break;
    case 'defensive_grind':
      title = 'Defensive Shell & Closeout Clinic';
      calType = 'Practice';
      fatigueDelta = Math.round(8 * fatigueScale);
      life.readiness = clamp(life.readiness + 5, 30, 100);
      next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 3.5, 10, 100);
      life.teamChemistry = clamp(life.teamChemistry + 2, 20, 100);
      summary = 'Impressed the coaching staff with lockdown slide drills (+3.5 Coach Trust, +5 Readiness).';
      break;
    case 'recovery':
      title = 'Recovery, Mobility & Ice Bath';
      calType = 'Recovery';
      fatigueDelta = -16;
      life.readiness = clamp(life.readiness + 5, 30, 100);
      summary = 'Restored fresh legs and lowered wear ahead of tipoff (-16 Fatigue, +5 Readiness).';
      break;
    case 'academic_study':
      title = 'Student-Athlete Academic Session';
      calType = 'Academics';
      fatigueDelta = 0;
      life.academics.studySessionsCompleted += 1;
      life.academics.gpa = clamp(life.academics.gpa + 0.12, 2.0, 4.0);
      life.academics.standing =
        life.academics.gpa >= 3.5 ? 'Honor Roll' : life.academics.gpa >= 2.6 ? 'Good Standing' : 'Academic Watch';
      next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 1.5, 10, 100);
      summary = `Strong classroom session pushed GPA to ${life.academics.gpa.toFixed(2)} (${life.academics.standing}).`;
      break;
    case 'media_brand':
      title = user.league === 'NCAA' ? 'Campus Media & NIL Appearance' : 'Media Day & Brand Activation';
      calType = user.league === 'NCAA' ? 'NIL / Brand' : 'Media';
      fatigueDelta = Math.round(3 * fatigueScale);
      next.myPlayer.fanPopularity = clamp(next.myPlayer.fanPopularity + 4.5, 5, 100);
      next.myPlayer.reputation = clamp(next.myPlayer.reputation + 2, 5, 100);
      life.confidence = clamp(life.confidence + 2, 25, 100);
      summary = 'Connected with supporters and boosted brand profile (+4.5 Fan Popularity, +2 Reputation).';
      break;
  }

  user.fatigue = Math.max(0, Math.min(60, user.fatigue + fatigueDelta));
  life.weeklyActionsRemaining -= 1;
  life.lastActivityDay = next.currentDay;
  if (activityType !== 'recovery' && activityType !== 'media_brand') {
    life.trainingSessionsTotal += 1;
  }

  life.weeklyLog.unshift({
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dayOffset: next.currentDay,
    date: next.currentDate,
    type: calType,
    title,
    completed: true,
    fatigueDelta,
    summary,
  });
  if (life.weeklyLog.length > 24) life.weeklyLog.length = 24;

  life.goals = buildSeasonGoals(next, life);
  return { state: next, message: summary };
}

export function setTrainingFocusAction(state: CareerState, focus: TrainingFocus): CareerState {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  life.trainingFocus = focus;
  return next;
}

export function runCoachConversation(
  state: CareerState,
  topic: CoachConversationTopic,
): { state: CareerState; coachResponse: string } {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  const user = next.players[next.myPlayer.playerId];
  if (!user) return { state: next, coachResponse: 'Coach is unavailable right now.' };
  const team = getTeamMeta(next, user.league, user.teamId);
  const coachName = team?.coach ?? 'Head Coach';
  const avg = computePlayerAverages(user.seasonStats);
  const strictMult =
    next.settings.coachStrictness === 'Demanding'
      ? 1.25
      : next.settings.coachStrictness === 'Relaxed'
      ? 0.75
      : 1.0;

  let response = '';
  switch (topic) {
    case 'ask_role': {
      const role = user.league === 'NCAA' ? next.myPlayer.collegeRole : next.myPlayer.nbaRole;
      response = `${coachName}: "Right now we view you as our ${role}. Your Coach Trust sits at ${Math.round(next.myPlayer.coachTrust)}/100. Keep protecting the ball and competing defensively—minutes always follow winning impact."`;
      break;
    }
    case 'ask_improve': {
      const weakest =
        user.attributes.threePointShot < 74
          ? 'perimeter shot consistency'
          : user.attributes.perimeterDefense < 74
          ? 'point-of-attack defense and closeouts'
          : user.attributes.ballSecurity < 74
          ? 'taking care of the basketball under pressure'
          : 'making the extra pass when defenses collapse';
      next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 1.5, 10, 100);
      response = `${coachName}: "I love that you're asking. On film, our biggest leap for you is ${weakest}. Lock in on that during practice and your floor impact will jump immediately."`;
      break;
    }
    case 'discuss_strategy': {
      life.readiness = clamp(life.readiness + 3, 30, 100);
      next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 1, 10, 100);
      response = `${coachName}: "We're committed to our ${team?.coachingStyle ?? 'Balanced'} principles. In the Pregame Hub, feel free to tailor your personal focus and defensive assignment—I'll listen to your read during stoppages too."`;
      break;
    }
    case 'request_start': {
      const threshold = Math.round(68 * strictMult);
      if (next.myPlayer.coachTrust >= threshold || user.overall >= 80) {
        next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 3, 10, 100);
        if (user.league === 'NCAA' && !['Starter', 'Star Player', 'Team Leader'].includes(next.myPlayer.collegeRole)) {
          next.myPlayer.collegeRole = 'Starter';
        } else if (user.league === 'NBA' && ['End of Bench', 'Developmental Prospect', 'Rotation Player', 'Sixth Man'].includes(next.myPlayer.nbaRole)) {
          next.myPlayer.nbaRole = 'Starter';
        }
        life.coachPromise = {
          description: 'Hold onto the starting spot by maintaining efficient play over the next 5 games.',
          targetDate: next.currentDate,
          fulfilled: true,
        };
        response = `${coachName}: "You've earned it. You're going into the starting lineup—bring energy from the opening tip and reward the staff's trust."`;
      } else {
        life.coachPromise = {
          description: `Raise Coach Trust to ${threshold} (currently ${Math.round(next.myPlayer.coachTrust)}) and keep turnovers low to earn a starting look.`,
          targetDate: next.currentDate,
          fulfilled: null,
        };
        response = `${coachName}: "I like the hunger, ${user.firstName}, and ${avg.ppg > 0 ? `you're giving us ${avg.ppg} PPG` : 'you are flashing real tools'}. Get your Coach Trust up to ${threshold} through practice and strong two-way minutes, and I'll give you that starting look."`;
      }
      break;
    }
  }

  syncTeamRelationships(next, life);
  life.goals = buildSeasonGoals(next, life);
  return { state: next, coachResponse: response };
}

export function interactWithTeammate(
  state: CareerState,
  personId: string,
  action: TeammateInteractionType,
): { state: CareerState; message: string } {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  const rel = life.relationships.find((r) => r.personId === personId);
  if (!rel) return { state: next, message: 'Teammate not found on current roster.' };

  if (rel.lastInteractionDate === next.currentDate) {
    return { state: next, message: `You already connected with ${rel.name} today.` };
  }

  let message = '';
  if (action === 'workout') {
    rel.chemistry = clamp(rel.chemistry + 5, 0, 100);
    rel.trust = clamp(rel.trust + 3, 0, 100);
    life.readiness = clamp(life.readiness + 2, 30, 100);
    message = `Got extra shots and two-man actions up with ${rel.name} (+5 Chemistry, +3 Trust).`;
  } else if (action === 'film') {
    rel.trust = clamp(rel.trust + 5, 0, 100);
    rel.chemistry = clamp(rel.chemistry + 3, 0, 100);
    life.composure = clamp(life.composure + 2, 30, 100);
    message = `Reviewed spacing and pick-and-roll timing with ${rel.name} (+5 Trust, +3 Chemistry).`;
  } else {
    rel.chemistry = clamp(rel.chemistry + 4, 0, 100);
    life.confidence = clamp(life.confidence + 2, 25, 100);
    message = `Shared positive locker-room energy with ${rel.name} (+4 Chemistry, +2 Confidence).`;
  }

  rel.lastInteractionDate = next.currentDate;
  const tmRels = life.relationships.filter((r) => !r.personId.startsWith('coach_'));
  if (tmRels.length) {
    life.teamChemistry = Math.round(tmRels.reduce((s, r) => s + r.chemistry, 0) / tmRels.length);
  }
  return { state: next, message };
}

export function resolveStorylineChoice(
  state: CareerState,
  storylineId: string,
  choiceId: string,
): { state: CareerState; summary: string } {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  const story = life.storylines.find((s) => s.id === storylineId);
  const choice = story?.pendingPrompt?.choices.find((c) => c.id === choiceId);
  if (!story || !choice) return { state: next, summary: 'Storyline already resolved.' };

  next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + choice.trustDelta, 10, 100);
  life.teamChemistry = clamp(life.teamChemistry + choice.chemistryDelta, 20, 100);
  next.myPlayer.fanPopularity = clamp(next.myPlayer.fanPopularity + choice.popularityDelta, 5, 100);
  life.confidence = clamp(life.confidence + choice.confidenceDelta, 25, 100);

  story.status = 'Resolved';
  story.resolvedDate = next.currentDate;
  story.outcomeNote = `${choice.label}: ${choice.resultSummary}`;
  story.pendingPrompt = undefined;

  addTimelineEvent(next, {
    category: 'Storyline',
    title: story.title,
    description: story.outcomeNote,
  });

  life.goals = buildSeasonGoals(next, life);
  return { state: next, summary: choice.resultSummary };
}

export function signBrandDeal(
  state: CareerState,
  dealId: string,
): { state: CareerState; message: string; signed: boolean } {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  const user = next.players[next.myPlayer.playerId];
  const deal = life.brandDeals.find((d) => d.id === dealId);
  if (!user || !deal) return { state: next, message: 'Offer not found.', signed: false };
  if (deal.active) return { state: next, message: `Already signed with ${deal.brandName}.`, signed: false };

  // Honest eligibility check matching requirement text
  const pop = next.myPlayer.fanPopularity;
  if (deal.id === 'nil_local_auto' && pop < 45 && !['Starter', 'Star Player', 'Team Leader'].includes(next.myPlayer.collegeRole)) {
    return { state: next, message: 'Requires 45+ Fan Popularity or a Starter role to sign.', signed: false };
  }
  if (deal.id === 'nil_national_apparel' && (pop < 65 || user.overall < 76)) {
    return { state: next, message: 'Requires 65+ Fan Popularity and 76+ OVR to unlock this NIL capsule.', signed: false };
  }
  if (deal.id === 'nba_beverage' && pop < 60) {
    return { state: next, message: 'Requires 60+ Fan Popularity to sign.', signed: false };
  }
  if (deal.id === 'nba_global_watch' && (pop < 80 || user.overall < 84)) {
    return { state: next, message: 'Requires 80+ Fan Popularity and 84+ OVR.', signed: false };
  }

  deal.active = true;
  next.myPlayer.fanPopularity = clamp(next.myPlayer.fanPopularity + 4, 5, 100);
  next.myPlayer.reputation = clamp(next.myPlayer.reputation + 3, 5, 100);
  addTimelineEvent(next, {
    category: 'Milestone',
    title: `Signed ${deal.type}: ${deal.brandName}`,
    description: `Agreed to a $${deal.annualValueK >= 1000 ? `${(deal.annualValueK / 1000).toFixed(1)}M` : `${deal.annualValueK}K`}/yr ${deal.category} partnership.`,
  });

  return { state: next, message: `Officially partnered with ${deal.brandName}! (+4 Popularity, +3 Reputation)`, signed: true };
}

export function evaluatePostgameReport(
  state: CareerState,
  box: GameBoxScore,
): PostgameReportData {
  const user = state.players[state.myPlayer.playerId];
  const isHome = user && box.home.teamId === user.teamId;
  const myTeam = isHome ? box.home : box.away;
  const oppTeam = isHome ? box.away : box.home;
  const won = myTeam.points > oppTeam.points;
  const myLine = myTeam.players.find((p) => p.playerId === state.myPlayer.playerId);

  const grade = myLine ? gradeBoxScore(myLine) : 'B';
  const fgPct = myLine && myLine.fga > 0 ? Math.round((myLine.fgm / myLine.fga) * 100) : 0;

  let gradeSummary = 'Solid two-way minutes contributing within the team concept.';
  if (myLine) {
    if (grade.startsWith('A')) {
      gradeSummary = `Standout ${myLine.points} PTS / ${myLine.rebounds} REB / ${myLine.assists} AST (${fgPct}% FG) line with high two-way efficiency.`;
    } else if (myLine.turnovers >= 4) {
      gradeSummary = `Active production (${myLine.points} PTS, ${myLine.assists} AST), though ${myLine.turnovers} turnovers cut into overall efficiency.`;
    } else if (fgPct < 38 && myLine.fga >= 8) {
      gradeSummary = `Shots didn't fall (${myLine.fgm}-${myLine.fga} FG), making rebounding (${myLine.rebounds}) and defensive effort key.`;
    } else {
      gradeSummary = `Steady ${myLine.points} PTS, ${myLine.rebounds} REB, ${myLine.assists} AST in ${myLine.minutes} minutes (${myLine.plusMinus >= 0 ? '+' : ''}${myLine.plusMinus} +/-).`;
    }
  }

  const teamMeta = user ? getTeamMeta(state, box.league, user.teamId) : null;
  const coachName = teamMeta?.coach ?? 'Head Coach';

  const coachQuote = won
    ? grade.startsWith('A')
      ? `${coachName}: "${user?.firstName ?? 'Our guy'} controlled the tempo tonight. That's the exact standard we want every night."`
      : `${coachName}: "Gutsy team win over ${oppTeam.teamAbbr}. We'll clean up a few reads on film tomorrow and build on this."`
    : grade.startsWith('A')
    ? `${coachName}: "${user?.firstName ?? 'They'} gave us everything we asked for. As a group we have to tighten up our defensive shell."`
    : `${coachName}: "Tough road lesson against ${oppTeam.teamAbbr}. Flush it, watch the tape, and come back sharper."`;

  const mediaHeadline = won
    ? `${myTeam.teamName} Top ${oppTeam.teamName} ${myTeam.points}-${oppTeam.points}${myLine && myLine.points >= 20 ? ` Behind ${user?.lastName}'s ${myLine.points}` : ''}`
    : `${oppTeam.teamName} Hold Off ${myTeam.teamName} ${oppTeam.points}-${myTeam.points}`;

  const teammateReaction = won
    ? `Locker room buzz is high—teammates gave you props for your ${myLine && myLine.assists >= 5 ? 'playmaking reads' : 'energy on both ends'}.`
    : `Veteran teammates kept the room focused: "Long season—let's bounce back in practice."`;

  return {
    grade,
    gradeSummary,
    coachQuote,
    mediaHeadline,
    teammateReaction,
    interviewQuestion: won
      ? `Big ${myTeam.points}-${oppTeam.points} win over ${oppTeam.teamName}. What stood out most to you tonight?`
      : `Tough ${oppTeam.points}-${myTeam.points} loss to ${oppTeam.teamName}. What's the immediate takeaway?`,
    interviewOptions: [
      {
        tone: 'Humble & Team-First',
        label: 'Credit Teammates & Coaching',
        quote: won
          ? '"Our defense and ball movement won this game. Coaches put us in great spots."'
          : '"We win and lose together. Credit to them—we’ll watch film and respond as a unit."',
        effectNote: '+2 Coach Trust · +3 Team Chemistry',
      },
      {
        tone: 'Confident & Outspoken',
        label: 'Show Competitive Fire',
        quote: won
          ? '"We knew we could dictate the matchup, and when it’s winning time I want the ball."'
          : '"It stings, and I’m circling the rematch. I’ll be much better next time out."',
        effectNote: '+4 Fan Popularity · +3 Confidence',
      },
      {
        tone: 'Quiet Professional',
        label: 'Stay Measured & Process-Driven',
        quote: '"It’s one game in a long season. Onto recovery, film, and getting 1% better tomorrow."',
        effectNote: '+2 Composure · +2 Readiness',
      },
    ],
  };
}

export function applyPostgameInterviewChoice(
  state: CareerState,
  tone: PersonalityArchetype,
): CareerState {
  const next = structuredClone(state);
  const life = ensureCareerLife(next);
  life.personality = tone;

  if (tone === 'Humble & Team-First') {
    next.myPlayer.coachTrust = clamp(next.myPlayer.coachTrust + 2, 10, 100);
    life.teamChemistry = clamp(life.teamChemistry + 3, 20, 100);
  } else if (tone === 'Confident & Outspoken') {
    next.myPlayer.fanPopularity = clamp(next.myPlayer.fanPopularity + 4, 5, 100);
    life.confidence = clamp(life.confidence + 3, 25, 100);
  } else {
    life.composure = clamp(life.composure + 2, 30, 100);
    life.readiness = clamp(life.readiness + 2, 30, 100);
  }

  return next;
}
