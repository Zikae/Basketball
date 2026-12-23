import {
  CareerState,
  GameBoxScore,
  MultidimensionalReputation,
  PersonalPriorityId,
  PlayerBoxScore,
  PlayerRivalryMemory,
  SignatureMomentRecord,
} from '../../types/basketball';
import { computePlayerAverages } from '../statistics/statsEngine';

export interface CareerChapter {
  id: string;
  chapterNumber: number;
  title: string;
  eraLabel: string;
  summary: string;
  keyStatsLine: string;
  status: 'COMPLETED' | 'ACTIVE';
}

export interface MediaStoryItem {
  id: string;
  voiceName: string;
  voicePersona: 'Beat Reporter' | 'Film Analyst' | 'Draft Scout' | 'National Columnist' | 'Simulated Social';
  outlet: string;
  headline: string;
  body: string;
  evidenceTag: string;
  isSimulatedSocial: boolean;
}

export interface SeasonReviewPackage {
  seasonLabel: string;
  league: string;
  gamesPlayed: number;
  statLine: string;
  bestGameSummary: string;
  headlineTakeaway: string;
  reputationShift: string;
}

export interface PersonalPriorityOption {
  id: PersonalPriorityId;
  label: string;
  tagline: string;
  skillFocus: string;
  fatigueImpact: string;
  reputationEffect: string;
}

export const PERSONAL_PRIORITIES: PersonalPriorityOption[] = [
  {
    id: 'Basketball Development',
    label: 'Basketball Development',
    tagline: 'Extra shooting reps, late film sessions, and craft discipline.',
    skillFocus: '+15% skill progression efficiency',
    fatigueImpact: '+6 weekly fatigue',
    reputationEffect: '+Basketball Rep & Coach Trust',
  },
  {
    id: 'Community Involvement',
    label: 'Community & Team Chemistry',
    tagline: 'Extra teammate sessions, youth clinics, and vocal locker-room leadership.',
    skillFocus: '+10% team chemistry & connector mastery',
    fatigueImpact: 'Neutral fatigue',
    reputationEffect: '+Teammate Trust & Leadership Rep',
  },
  {
    id: 'Brand Building',
    label: 'Media & Brand Spotlight',
    tagline: 'National interviews, sponsor appearances, and commercial outreach.',
    skillFocus: '+Endorsement & marketability growth',
    fatigueImpact: '+4 weekly fatigue',
    reputationEffect: '+Fan Popularity & Marketability',
  },
  {
    id: 'Recovery & Wellbeing',
    label: 'Recovery & Longevity',
    tagline: 'Sleep optimization, soft-tissue recovery, and load management.',
    skillFocus: 'Preserves athleticism & injury resilience',
    fatigueImpact: '-14 weekly fatigue',
    reputationEffect: '+Reliability & Late-Career Peak',
  },
  {
    id: 'Education',
    label: 'Education & Film Study',
    tagline: 'Classroom excellence, tactical film study, and basketball IQ growth.',
    skillFocus: '+Basketball IQ & Coachability',
    fatigueImpact: '-4 weekly fatigue',
    reputationEffect: '+Recruiting / Pro Credibility',
  },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function getUserBoxScores(
  state: CareerState,
): { box: GameBoxScore; myLine: PlayerBoxScore; mySide: 'home' | 'away' }[] {
  const pid = state.myPlayer.playerId;
  const rows: { box: GameBoxScore; myLine: PlayerBoxScore; mySide: 'home' | 'away' }[] = [];
  for (const box of Object.values(state.boxScores)) {
    const hLine = box.home.players.find((p) => p.playerId === pid);
    if (hLine) {
      rows.push({ box, myLine: hLine, mySide: 'home' });
      continue;
    }
    const aLine = box.away.players.find((p) => p.playerId === pid);
    if (aLine) {
      rows.push({ box, myLine: aLine, mySide: 'away' });
    }
  }
  return rows.sort((a, b) => a.box.date.localeCompare(b.box.date));
}

/**
 * Derives dynamic, evidence-grounded Career Documentary Chapters from the user's real played timeline,
 * stage history, and accumulated statistics.
 */
export function deriveCareerChapters(state: CareerState): CareerChapter[] {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return [];
  const avgs = computePlayerAverages(user.seasonStats);
  const careerAvgs = computePlayerAverages(user.careerStats);
  const chapters: CareerChapter[] = [];

  const stage = state.stage;
  const isHS = stage.startsWith('HS_');
  const isCollege =
    stage.startsWith('COLLEGE_') ||
    stage === 'RECRUITING' ||
    stage === 'COMMITMENT' ||
    stage === 'TRANSFER_PORTAL';
  const isIntl = stage.startsWith('INTL_');
  const isNBA = stage.startsWith('NBA_') || stage === 'RETIRED';

  chapters.push({
    id: 'ch_origin',
    chapterNumber: 1,
    title: isHS ? 'Under the Friday Lights' : isIntl ? 'Proving Ground Abroad' : 'The Opening Tip',
    eraLabel: `${user.archetype} · Origin`,
    summary: isHS
      ? `Entered the ${state.seasonLabel} high school varsity circuit building a recruiting profile from the ground up.`
      : isIntl
      ? `Chose the international professional route, adapting to FIBA physicality and European tactical spacing.`
      : `Stepped onto the floor as a ${user.position} (${user.overall} OVR) aiming to carve out a lasting basketball identity.`,
    keyStatsLine:
      user.careerStats.gamesPlayed > 0
        ? `${user.careerStats.gamesPlayed} Career GP · ${careerAvgs.ppg} PPG / ${careerAvgs.rpg} RPG / ${careerAvgs.apg} APG`
        : 'Opening season underway',
    status: isHS ? 'ACTIVE' : 'COMPLETED',
  });

  const collegeSeasons = state.myPlayer.collegeYearsCompleted ?? 0;
  if (isCollege || isNBA || collegeSeasons > 0) {
    const collegeName =
      state.collegeTeams[user.teamId]?.commonName ?? (user.college && user.college !== 'None' ? user.college : undefined);
    const collegeTitle = collegeName
      ? `Campus Cornerstone (${collegeName})`
      : 'Campus Spotlight & Draft Radar';
    chapters.push({
      id: 'ch_college',
      chapterNumber: chapters.length + 1,
      title: collegeTitle,
      eraLabel: isCollege ? `${state.seasonLabel} NCAA` : 'Collegiate Years',
      summary:
        collegeSeasons > 0
          ? `Logged ${collegeSeasons} collegiate season(s) sharpening decision-making under tournament pressure.`
          : `Navigating the ${state.seasonLabel} college schedule while building scouts’ confidence in NBA translatability.`,
      keyStatsLine: isCollege
        ? `${user.seasonStats.gamesPlayed} GP · ${avgs.ppg} PPG · ${avgs.rpg} RPG · ${avgs.apg} APG (${avgs.tsPct}% TS)`
        : `${Math.max(1, collegeSeasons)} Collegiate Season(s) Completed`,
      status: isCollege ? 'ACTIVE' : 'COMPLETED',
    });
  }

  if (isNBA || isIntl) {
    const nbaTeam = state.nbaTeams[user.teamId];
    const intlClub = state.intlClubs?.[user.teamId];
    const teamName = nbaTeam?.fullName ?? intlClub?.canonicalName ?? 'Pro Franchise';
    const isStar = user.overall >= 88 || avgs.ppg >= 22;
    chapters.push({
      id: 'ch_pro',
      chapterNumber: chapters.length + 1,
      title: isStar ? `Franchise Pillar in ${teamName}` : `Earning the Stage with ${teamName}`,
      eraLabel: `${state.seasonLabel} · ${isNBA ? 'NBA' : 'International Pro'}`,
      summary:
        user.seasonStats.gamesPlayed > 0
          ? `Averaging ${avgs.ppg} PPG, ${avgs.rpg} RPG, and ${avgs.apg} APG on ${avgs.fgPct}% FG across ${user.seasonStats.gamesPlayed} games.`
          : `Preparing to make a defining mark for ${teamName} during the ${state.seasonLabel} campaign.`,
      keyStatsLine: `${user.seasonStats.gamesPlayed} GP · ${avgs.ppg} PPG / ${avgs.rpg} RPG / ${avgs.apg} APG · ${user.overall} OVR`,
      status: stage === 'RETIRED' ? 'COMPLETED' : 'ACTIVE',
    });
  }

  return chapters;
}

/**
 * Extracts strictly evidence-backed Signature Moments tied to real played GameBoxScores (never invented games).
 */
export function extractSignatureMoments(
  state: CareerState,
  pinnedIds: string[] = [],
): SignatureMomentRecord[] {
  const userGames = getUserBoxScores(state);
  const pinnedSet = new Set(pinnedIds);
  const moments: SignatureMomentRecord[] = [];
  const pid = state.myPlayer.playerId;

  for (const { box, myLine, mySide } of userGames) {
    const myTeam = mySide === 'home' ? box.home : box.away;
    const oppTeam = mySide === 'home' ? box.away : box.home;
    const won = myTeam.points > oppTeam.points;
    const margin = Math.abs(myTeam.points - oppTeam.points);
    const statContext = `${myLine.points} PTS · ${myLine.rebounds} REB · ${myLine.assists} AST · ${myLine.steals} STL · ${myLine.blocks} BLK`;
    const scoreContext = `${myTeam.teamAbbr} ${myTeam.points}–${oppTeam.points} ${oppTeam.teamAbbr}`;
    const isTripleDouble =
      [myLine.points, myLine.rebounds, myLine.assists, myLine.steals, myLine.blocks].filter((v) => v >= 10)
        .length >= 3;

    let eventType: SignatureMomentRecord['eventType'] | null = null;
    let title = '';
    let significanceReason = '';

    if (isTripleDouble) {
      eventType = 'TRIPLE_DOUBLE';
      title = `Triple-Double Masterclass vs ${oppTeam.teamAbbr}`;
      significanceReason = `Recorded a complete all-around triple-double (${myLine.points}/${myLine.rebounds}/${myLine.assists}) in ${won ? 'a win' : 'a battle'}.`;
    } else if (myLine.points >= 40) {
      eventType = 'FORTY_POINT_GAME';
      title = `${myLine.points}-Point Scoring Explosion vs ${oppTeam.teamAbbr}`;
      significanceReason = `Shot ${myLine.fgm}-${myLine.fga} FG (${myLine.tpm}-${myLine.tpa} 3P) with Game Score ${myLine.gameScore.toFixed(1)}.`;
    } else if (myLine.points >= 30) {
      eventType = 'THIRTY_POINT_GAME';
      title = `${myLine.points}-Point Scoring Showcase vs ${oppTeam.teamAbbr}`;
      significanceReason = `Shot ${myLine.fgm}-${myLine.fga} FG (${myLine.tpm}-${myLine.tpa} 3P) with Game Score ${myLine.gameScore.toFixed(1)}.`;
    } else if (won && margin <= 4 && myLine.points >= 18) {
      eventType = 'GAME_WINNER';
      title = `Clutch ${margin}-Point Victory over ${oppTeam.teamAbbr}`;
      significanceReason = `Closed out a tight finish (${scoreContext}) with ${myLine.points} PTS and ${myLine.assists} AST.`;
    } else if (myLine.steals + myLine.blocks >= 5) {
      eventType = 'BREAKOUT_PERFORMANCE';
      title = `Two-Way Defensive Clinic vs ${oppTeam.teamAbbr}`;
      significanceReason = `Disrupted ${oppTeam.teamName} with ${myLine.steals} STL and ${myLine.blocks} BLK.`;
    } else if (
      box.competitionType.includes('Playoff') ||
      box.competitionType.includes('Tournament') ||
      box.competitionType.includes('Finals')
    ) {
      eventType = 'CHAMPIONSHIP_CLINCHER';
      title = `Postseason Statement vs ${oppTeam.teamAbbr}`;
      significanceReason = `Delivered ${myLine.points} PTS in ${box.competitionType} (${scoreContext}).`;
    } else if (moments.length === 0) {
      eventType = 'BREAKOUT_PERFORMANCE';
      title = `${box.league} Showcase vs ${oppTeam.teamAbbr}`;
      significanceReason = `Logged ${myLine.minutes} MIN in ${scoreContext} (${statContext}).`;
    }

    if (eventType) {
      const id = `mom_${box.gameId}`;
      moments.push({
        id,
        gameId: box.gameId,
        date: box.date,
        seasonLabel: box.seasonLabel,
        competition: box.competitionType,
        teamId: myTeam.teamId,
        teamName: myTeam.teamName,
        opponentName: oppTeam.teamName,
        playerIds: [pid],
        eventType,
        title,
        statContext,
        scoreContext,
        significanceReason,
        chapterTitle: `${box.seasonLabel} ${box.league}`,
        pinned: pinnedSet.has(id),
      });
    }
  }

  return moments.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.date.localeCompare(a.date));
}

/**
 * Builds earned Player & Team Rivalries and Sample-Gated Matchup Memory from real played BoxScores.
 */
export function buildBasketballMemory(state: CareerState): {
  rivalries: PlayerRivalryMemory[];
  seasonReview: SeasonReviewPackage;
} {
  const user = state.players[state.myPlayer.playerId];
  const userGames = getUserBoxScores(state);
  const byOppTeam = new Map<
    string,
    {
      oppName: string;
      oppAbbr: string;
      meetings: number;
      wins: number;
      losses: number;
      playoffMeetings: number;
      myPtsSum: number;
      oppStarName: string;
      oppStarId: string;
      oppStarPos: PlayerBoxScore['position'];
      oppStarPtsSum: number;
      closeGames: number;
      lastMeetingDate: string;
      lastGameId: string;
    }
  >();

  for (const { box, myLine, mySide } of userGames) {
    const myTeam = mySide === 'home' ? box.home : box.away;
    const oppTeam = mySide === 'home' ? box.away : box.home;
    const won = myTeam.points > oppTeam.points;
    const margin = Math.abs(myTeam.points - oppTeam.points);
    const isPlayoff =
      box.competitionType.includes('Playoff') ||
      box.competitionType.includes('Tournament') ||
      box.competitionType.includes('Finals');
    const oppTop = [...oppTeam.players].sort((a, b) => b.points - a.points)[0];

    const existing = byOppTeam.get(oppTeam.teamId) ?? {
      oppName: oppTeam.teamName,
      oppAbbr: oppTeam.teamAbbr,
      meetings: 0,
      wins: 0,
      losses: 0,
      playoffMeetings: 0,
      myPtsSum: 0,
      oppStarName: oppTop?.playerName ?? oppTeam.teamName,
      oppStarId: oppTop?.playerId ?? oppTeam.teamId,
      oppStarPos: oppTop?.position ?? 'SG',
      oppStarPtsSum: 0,
      closeGames: 0,
      lastMeetingDate: box.date,
      lastGameId: box.gameId,
    };

    existing.meetings += 1;
    if (won) existing.wins += 1;
    else existing.losses += 1;
    if (isPlayoff) existing.playoffMeetings += 1;
    existing.myPtsSum += myLine.points;
    existing.oppStarPtsSum += oppTop?.points ?? 0;
    if (margin <= 6) existing.closeGames += 1;
    if (box.date >= existing.lastMeetingDate) {
      existing.lastMeetingDate = box.date;
      existing.lastGameId = box.gameId;
    }
    byOppTeam.set(oppTeam.teamId, existing);
  }

  const rivalries: PlayerRivalryMemory[] = Array.from(byOppTeam.entries())
    .map(([teamId, m]) => {
      const intensity = clamp(
        22 + m.meetings * 14 + m.closeGames * 15 + m.playoffMeetings * 12 + (m.wins > 0 && m.losses > 0 ? 18 : 0),
        15,
        99,
      );
      const userAvg = (m.myPtsSum / Math.max(1, m.meetings)).toFixed(1);
      const oppAvg = (m.oppStarPtsSum / Math.max(1, m.meetings)).toFixed(1);
      return {
        id: `riv_${teamId}_${m.oppStarId}`,
        opponentPlayerId: m.oppStarId,
        opponentName: m.oppStarName,
        opponentTeamName: `${m.oppName} (${m.oppAbbr})`,
        opponentPosition: m.oppStarPos,
        gamesFaced: m.meetings,
        userWins: m.wins,
        opponentWins: m.losses,
        playoffMeetings: m.playoffMeetings,
        intensity,
        reason:
          m.meetings < 2
            ? `Early sample (1 meeting vs ${m.oppAbbr}, ${userAvg} PPG vs ${oppAvg} PPG) — rivalry deepens across repeat matchups.`
            : m.closeGames > 0
            ? `${m.meetings} fierce matchups vs ${m.oppName} (${m.wins}–${m.losses}, ${userAvg} vs ${oppAvg} PPG), including ${m.closeGames} clutch finish(es).`
            : `${m.meetings} head-to-head games vs ${m.oppName} (${m.wins}–${m.losses}) averaging ${userAvg} PPG against ${oppAvg} PPG.`,
        memorableGameId: m.lastGameId,
        memorableHeadline: `H2H Avg: ${userAvg} PPG vs ${oppAvg} PPG`,
        lastMeetingDate: m.lastMeetingDate,
      };
    })
    .sort((a, b) => b.intensity - a.intensity)
    .slice(0, 6);

  const avgs = user ? computePlayerAverages(user.seasonStats) : null;
  const bestGame = [...userGames].sort((a, b) => b.myLine.gameScore - a.myLine.gameScore)[0];
  const seasonReview: SeasonReviewPackage = {
    seasonLabel: state.seasonLabel,
    league: user?.league ?? 'NBA',
    gamesPlayed: user?.seasonStats.gamesPlayed ?? 0,
    statLine: avgs
      ? `${avgs.ppg} PPG · ${avgs.rpg} RPG · ${avgs.apg} APG · ${avgs.fgPct}% FG · ${avgs.tsPct}% TS`
      : '0 GP logged',
    bestGameSummary: bestGame
      ? `${bestGame.myLine.points} PTS / ${bestGame.myLine.rebounds} REB / ${bestGame.myLine.assists} AST vs ${
          bestGame.mySide === 'home' ? bestGame.box.away.teamAbbr : bestGame.box.home.teamAbbr
        } (${bestGame.box.date})`
      : 'No completed games recorded yet this season.',
    headlineTakeaway:
      !user || user.seasonStats.gamesPlayed < 3
        ? 'Early season sample — play additional games to generate a full scouting & documentary season package.'
        : avgs && avgs.ppg >= 24
        ? `All-League caliber scoring surge (${avgs.ppg} PPG on ${avgs.tsPct}% TS) reshaping opponent defensive gameplans.`
        : avgs && avgs.apg >= 6.5
        ? `Commanding floor-general season (${avgs.apg} APG) elevating teammates across half-court sets.`
        : `Steady rotation contributor logging ${avgs?.mpg ?? 0} MPG with growing two-way trust.`,
    reputationShift:
      (user?.seasonStats.gamesPlayed ?? 0) >= 5
        ? 'Coach Trust and Pro Credibility trending upward on verified game film.'
        : 'Baseline season evaluation in progress.',
  };

  return { rivalries, seasonReview };
}

/**
 * Computes all 11 canonical Part 7 Multidimensional Reputation pillars grounded strictly in player stats,
 * career-life state, personal priorities, and real game performance.
 */
export function computeMultidimensionalReputation(state: CareerState): MultidimensionalReputation {
  const user = state.players[state.myPlayer.playerId];
  const life = state.careerLife;
  const avgs = user ? computePlayerAverages(user.seasonStats) : null;
  const gp = user?.seasonStats.gamesPlayed ?? 0;
  const prio = state.personalPriorities?.[0] ?? 'Basketball Development';

  const baseTrust = state.myPlayer.coachTrust ?? 65;
  const baseChem = life?.teamChemistry ?? 68;
  const basePop = state.myPlayer.fanPopularity ?? 55;
  const baseRep = state.myPlayer.reputation ?? 60;

  return {
    basketballRep: clamp(
      Math.round(54 + (user ? (user.overall - 70) * 1.1 : 0) + (avgs && gp >= 2 ? (avgs.tsPct - 54) * 0.5 : 0) + (prio === 'Basketball Development' ? 6 : 0)),
      20,
      99,
    ),
    recruitingRep: clamp(
      Math.round(56 + (user ? (user.potential - 72) * 0.85 : 0) + (prio === 'Education' ? 6 : 0)),
      20,
      99,
    ),
    proRep: clamp(
      Math.round(52 + (user ? (user.overall - 70) * 1.05 : 0) + Math.min(10, gp * 0.2)),
      20,
      99,
    ),
    coachTrust: clamp(
      Math.round(baseTrust + (prio === 'Basketball Development' ? 5 : prio === 'Education' ? 4 : 0)),
      20,
      99,
    ),
    teammateTrust: clamp(
      Math.round(baseChem + (avgs && gp >= 3 ? avgs.apg * 1.3 : 0) + (prio === 'Community Involvement' ? 6 : 0)),
      20,
      99,
    ),
    fanPopularity: clamp(
      Math.round(basePop + (avgs && gp >= 2 ? avgs.ppg * 0.65 : 0) + (prio === 'Brand Building' ? 7 : 0)),
      20,
      99,
    ),
    mediaVisibility: clamp(
      Math.round(baseRep + (avgs && gp >= 2 ? avgs.ppg * 0.4 : 0) + (prio === 'Brand Building' ? 8 : 0)),
      20,
      99,
    ),
    leadershipRep: clamp(
      Math.round(56 + (user ? (user.attributes.leadership - 70) * 0.9 : 0) + (prio === 'Community Involvement' ? 7 : 0)),
      20,
      99,
    ),
    reliability: clamp(
      Math.round(64 + (user ? (user.attributes.durability - 72) * 0.6 : 0) + (prio === 'Recovery & Wellbeing' ? 10 : 0)),
      20,
      99,
    ),
    marketability: clamp(
      Math.round(basePop * 0.85 + 14 + (prio === 'Brand Building' ? 10 : 0)),
      20,
      99,
    ),
    internationalRep: clamp(
      Math.round(48 + (user?.league === 'INTL' ? 18 : 0) + (user ? (user.overall - 72) * 0.75 : 0) + Math.min(10, gp * 0.15)),
      20,
      99,
    ),
  };
}

/**
 * Generates evidence-based articles and clearly labeled simulated social posts from distinct fictional voices.
 * Every claim cites real played game totals, averages, or verified season state.
 */
export function buildEvidenceMediaFeed(state: CareerState): MediaStoryItem[] {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return [];
  const avgs = computePlayerAverages(user.seasonStats);
  const gp = user.seasonStats.gamesPlayed;
  const fullName = `${user.firstName} ${user.lastName}`;
  const teamName =
    state.nbaTeams[user.teamId]?.fullName ??
    state.collegeTeams[user.teamId]?.commonName ??
    state.intlClubs?.[user.teamId]?.canonicalName ??
    state.highSchoolTeams?.[user.teamId]?.commonName ??
    'the club';

  return [
    {
      id: 'med_beat',
      voiceName: 'Marcus Delgado',
      voicePersona: 'Beat Reporter',
      outlet: 'Baseline Daily',
      headline:
        gp > 0
          ? `${fullName} settling into ${teamName} rotation through ${gp} game(s)`
          : `${teamName} camp notebook: High expectations around ${fullName}`,
      body:
        gp > 0
          ? `Through ${gp} games of the ${state.seasonLabel} slate, ${fullName} is posting ${avgs.ppg} PPG, ${avgs.rpg} RPG, and ${avgs.apg} APG in ${avgs.mpg} MPG (${avgs.fgPct}% FG / ${avgs.tsPct}% TS). Coaching staff members highlighted consistent decision-making in late-clock possessions.`
          : `Ahead of opening tip for ${state.seasonLabel}, ${teamName} coaches are mapping ${fullName} (${user.overall} OVR, ${user.archetype}) into key half-court sets.`,
      evidenceTag: gp > 0 ? `Evidence: ${gp} GP · ${avgs.ppg}/${avgs.rpg}/${avgs.apg}` : `Snapshot: ${user.overall} OVR`,
      isSimulatedSocial: false,
    },
    {
      id: 'med_film',
      voiceName: 'Elena Novak',
      voicePersona: 'Film Analyst',
      outlet: 'Synergy Chalkboard',
      headline: `Film Study: Reading ${fullName}’s shot profile & playmaking gravity`,
      body:
        gp > 0
          ? `On ${avgs.tsPct}% True Shooting with ${avgs.apg} assists against ${avgs.tpg} turnovers per contest, ${fullName} forces defenders to honor both perimeter spacing (${avgs.tpPct}% 3P) and paint pressure.`
          : `Scouting tape projects ${fullName} as a ${user.archetype} with ${user.attributes.threePointShot} three-point touch and ${user.attributes.passVision} court vision.`,
      evidenceTag:
        gp > 0
          ? `Film Sample: ${avgs.tsPct}% TS · ${avgs.tpg} TPG`
          : `Attributes: 3PT ${user.attributes.threePointShot} / VIS ${user.attributes.passVision}`,
      isSimulatedSocial: false,
    },
    {
      id: 'med_scout',
      voiceName: 'Derrick Vance',
      voicePersona: 'Draft Scout',
      outlet: 'Hardwood Scouting Ledger',
      headline: `Evaluation Check-In: ${fullName}’s two-way translation`,
      body:
        gp >= 3
          ? `With ${avgs.spg} steals and ${avgs.bpg} blocks per game across ${gp} appearances, front offices are tracking whether ${fullName}’s defensive activity holds up against top opposing initiators.`
          : `Early evaluation notes ${user.position} size (${Math.floor(user.heightInches / 12)}'${user.heightInches % 12}") and ${user.overall} OVR baseline; larger game sample needed before updating tier projection.`,
      evidenceTag: gp >= 3 ? `Defense: ${avgs.spg} STL · ${avgs.bpg} BLK` : `Small Sample Disclosure (${gp} GP)`,
      isSimulatedSocial: false,
    },
    {
      id: 'med_social_1',
      voiceName: '@CourtSideMetrics (Simulated)',
      voicePersona: 'Simulated Social',
      outlet: 'Simulated Fan Feed',
      headline: `Fan Reaction · ${teamName}`,
      body:
        gp > 0
          ? `Watching ${fullName} put up ${avgs.ppg} PPG & ${avgs.apg} APG on ${avgs.fgPct}% FG for ${teamName} has been must-see hoops this season.`
          : `Cannot wait to see ${fullName} debut for ${teamName} this ${state.seasonLabel} season!`,
      evidenceTag: 'Simulated Social Reaction',
      isSimulatedSocial: true,
    },
  ];
}

/**
 * Exports a clean Markdown Career Documentary & Highlights summary for the player's archive.
 */
export function exportCareerDocumentaryMarkdown(state: CareerState, pinnedIds: string[] = []): string {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return '# Career Documentary\nNo active career loaded.';
  const chapters = deriveCareerChapters(state);
  const moments = extractSignatureMoments(state, pinnedIds);
  const { rivalries, seasonReview } = buildBasketballMemory(state);
  const rep = computeMultidimensionalReputation(state);

  const lines: string[] = [
    `# Career Documentary — ${user.firstName} ${user.lastName}`,
    `Season: ${state.seasonLabel} | Position: ${user.position} | Archetype: ${user.archetype} | OVR: ${user.overall}`,
    '',
    '## Season Review Package',
    `- **Stat Line**: ${seasonReview.statLine} (${seasonReview.gamesPlayed} GP)`,
    `- **Best Game**: ${seasonReview.bestGameSummary}`,
    `- **Takeaway**: ${seasonReview.headlineTakeaway}`,
    '',
    '## Documentary Chapters',
    ...chapters.map(
      (c) => `### Chapter ${c.chapterNumber}: ${c.title} (${c.eraLabel})\n${c.summary}\n*${c.keyStatsLine}*\n`,
    ),
    '## Signature Moments & Highlights Archive',
    ...(moments.length === 0
      ? ['- No completed games recorded yet.']
      : moments
          .slice(0, 15)
          .map((m) => `- **${m.date} — ${m.title}** (${m.scoreContext}): ${m.statContext}. ${m.significanceReason}`)),
    '',
    '## Head-to-Head Rivalries & Matchup Memory',
    ...(rivalries.length === 0
      ? ['- Play head-to-head games to build matchup memory.']
      : rivalries.map(
          (r) =>
            `- **vs ${r.opponentName} (${r.opponentTeamName})** [${r.userWins}–${r.opponentWins}, Intensity ${r.intensity}/99]: ${r.reason}`,
        )),
    '',
    '## 11-Dimension Reputation Ledger',
    `- Basketball Rep: ${rep.basketballRep} | Pro Rep: ${rep.proRep} | Coach Trust: ${rep.coachTrust}`,
    `- Teammate Trust: ${rep.teammateTrust} | Leadership: ${rep.leadershipRep} | Reliability: ${rep.reliability}`,
    `- Fan Popularity: ${rep.fanPopularity} | Media Visibility: ${rep.mediaVisibility} | Marketability: ${rep.marketability}`,
    `- Recruiting Rep: ${rep.recruitingRep} | International Rep: ${rep.internationalRep}`,
  ];

  return lines.join('\n');
}
