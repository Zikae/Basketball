import {
  CareerState,
  Player,
  Position,
  SeasonAwardsSummary,
  SeasonAwardWinner,
} from '../../types/basketball';
import { computePlayerAverages } from '../statistics/statsEngine';

function teamWinPct(state: CareerState, p: Player): number {
  const rec =
    p.league === 'NBA'
      ? state.nbaTeams[p.teamId]?.record
      : state.collegeTeams[p.teamId]?.record;
  if (!rec) return 0.5;
  return rec.wins / Math.max(1, rec.wins + rec.losses);
}

function teamAbbr(state: CareerState, p: Player): string {
  return p.league === 'NBA'
    ? state.nbaTeams[p.teamId]?.abbr ?? 'NBA'
    : state.collegeTeams[p.teamId]?.abbr ?? 'NCAA';
}

function statSummary(p: Player): string {
  const a = computePlayerAverages(p.seasonStats);
  return `${a.ppg} PPG · ${a.rpg} RPG · ${a.apg} APG · ${a.fgPct}% FG`;
}

/**
 * Computes authentic, performance-driven College Basketball Season Awards.
 */
export function computeCollegeSeasonAwards(state: CareerState): SeasonAwardsSummary {
  const qualified = Object.values(state.players).filter(
    (p) => p.league === 'NCAA' && p.seasonStats.gamesPlayed >= 12,
  );

  const mvpScore = (p: Player) => {
    const a = computePlayerAverages(p.seasonStats);
    const w = teamWinPct(state, p);
    const prestige = (state.collegeTeams[p.teamId]?.prestige ?? 72) / 100;
    return (a.ppg * 1.4 + a.rpg * 0.75 + a.apg * 1.0 + a.spg * 1.3 + a.bpg * 1.2 + (a.tsPct - 50) * 0.25) * (0.75 + w * 0.4) * (0.85 + prestige * 0.25);
  };

  const defScore = (p: Player) => {
    const a = computePlayerAverages(p.seasonStats);
    const w = teamWinPct(state, p);
    return (
      a.spg * 4.5 +
      a.bpg * 4.2 +
      (p.attributes.perimeterDefense + p.attributes.interiorDefense) * 0.08 +
      w * 5
    );
  };

  const byMvp = [...qualified].sort((a, b) => mvpScore(b) - mvpScore(a));
  const byDef = [...qualified].sort((a, b) => defScore(b) - defScore(a));
  const freshmen = byMvp.filter((p) => p.classYear === 'FR');
  const byPos = (pos: Position) => byMvp.filter((p) => p.position === pos)[0];

  const makeWinner = (
    awardName: string,
    p: Player | undefined,
    isOfficialRealAward = true,
  ): SeasonAwardWinner | null => {
    if (!p) return null;
    return {
      awardName,
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      teamId: p.teamId,
      teamAbbr: teamAbbr(state, p),
      statLine: statSummary(p),
      isOfficialRealAward,
    };
  };

  const individual = [
    makeWinner('John R. Wooden Award (National POY)', byMvp[0]),
    makeWinner('Naismith Men\'s College Player of the Year', byMvp[0]),
    makeWinner('NABC Defensive Player of the Year', byDef[0]),
    makeWinner('Wayman Tisdale Freshman of the Year', freshmen[0]),
    makeWinner('Bob Cousy Award (Best PG)', byPos('PG')),
    makeWinner('Jerry West Award (Best SG)', byPos('SG')),
    makeWinner('Julius Erving Award (Best SF)', byPos('SF')),
    makeWinner('Karl Malone Award (Best PF)', byPos('PF')),
    makeWinner('Kareem Abdul-Jabbar Award (Best C)', byPos('C')),
  ].filter(Boolean) as SeasonAwardWinner[];

  // Add user's conference Player of the Year if user is in NCAA
  const user = state.players[state.myPlayer.playerId];
  if (user && user.league === 'NCAA') {
    const confId = state.collegeTeams[user.teamId]?.conferenceId;
    const confName = state.collegeConferences.find((c) => c.id === confId)?.shortName;
    if (confId && confName) {
      const confBest = byMvp.find((p) => state.collegeTeams[p.teamId]?.conferenceId === confId);
      const w = makeWinner(`${confName} Player of the Year`, confBest);
      if (w) individual.push(w);
    }
  }

  // Record awards earned by MyPlayer
  for (const w of individual) {
    if (w.playerId === state.myPlayer.playerId) {
      state.myPlayer.awards.push({
        season: state.seasonLabel,
        league: 'NCAA',
        award: w.awardName,
      });
    }
  }

  const allTeams = [
    { teamName: 'Consensus All-American First Team', playerIds: byMvp.slice(0, 5).map((p) => p.id) },
    { teamName: 'Consensus All-American Second Team', playerIds: byMvp.slice(5, 10).map((p) => p.id) },
  ];

  const statLeaders = buildStatLeaders(state, qualified);

  return {
    seasonLabel: state.seasonLabel,
    league: 'NCAA',
    individual,
    allTeams,
    statLeaders,
  };
}

/**
 * Computes authentic, performance-driven NBA Season Awards (MVP, ROY, DPOY, 6MOY, MIP, Clutch, All-NBA).
 */
export function computeNBASeasonAwards(state: CareerState): SeasonAwardsSummary {
  const qualified = Object.values(state.players).filter(
    (p) => p.league === 'NBA' && p.seasonStats.gamesPlayed >= 35,
  );
  const pool = qualified.length >= 15 ? qualified : Object.values(state.players).filter((p) => p.league === 'NBA' && p.seasonStats.gamesPlayed > 0);

  const mvpScore = (p: Player) => {
    const a = computePlayerAverages(p.seasonStats);
    const w = teamWinPct(state, p);
    const avail = Math.min(1, p.seasonStats.gamesPlayed / 65);
    return (a.ppg * 1.35 + a.rpg * 0.72 + a.apg * 1.05 + a.spg * 1.4 + a.bpg * 1.3 + (a.tsPct - 55) * 0.3) * (0.68 + w * 0.55) * (0.85 + avail * 0.15);
  };

  const dpoyScore = (p: Player) => {
    const a = computePlayerAverages(p.seasonStats);
    const defRtgBonus = Math.max(0, 114 - (state.nbaTeams[p.teamId]?.record.defRating ?? 112));
    return a.bpg * 4.5 + a.spg * 4.8 + (p.attributes.interiorDefense + p.attributes.perimeterDefense) * 0.08 + defRtgBonus * 1.1;
  };

  const byMvp = [...pool].sort((a, b) => mvpScore(b) - mvpScore(a));
  const byDpoy = [...pool].sort((a, b) => dpoyScore(b) - dpoyScore(a));
  const rookies = byMvp.filter((p) => p.nbaExperience === 0);
  const sixthMen = byMvp.filter(
    (p) => p.seasonStats.gamesPlayed > 0 && p.seasonStats.gamesStarted / p.seasonStats.gamesPlayed < 0.5,
  );
  const byClutch = [...pool].sort(
    (a, b) =>
      computePlayerAverages(b.seasonStats).ppg * 0.6 +
      b.attributes.clutch * 0.4 -
      (computePlayerAverages(a.seasonStats).ppg * 0.6 + a.attributes.clutch * 0.4),
  );
  const byMip = [...pool]
    .filter((p) => p.nbaExperience >= 1 && p.age <= 26)
    .sort((a, b) => computePlayerAverages(b.seasonStats).ppg - computePlayerAverages(a.seasonStats).ppg);

  const makeWinner = (awardName: string, p: Player | undefined): SeasonAwardWinner | null => {
    if (!p) return null;
    return {
      awardName,
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      teamId: p.teamId,
      teamAbbr: teamAbbr(state, p),
      statLine: statSummary(p),
      isOfficialRealAward: true,
    };
  };

  const individual = [
    makeWinner('NBA Most Valuable Player (MVP)', byMvp[0]),
    makeWinner('NBA Rookie of the Year', rookies[0]),
    makeWinner('NBA Defensive Player of the Year', byDpoy[0]),
    makeWinner('NBA Sixth Man of the Year', sixthMen[0]),
    makeWinner('NBA Most Improved Player', byMip[0]),
    makeWinner('NBA Clutch Player of the Year', byClutch[0]),
  ].filter(Boolean) as SeasonAwardWinner[];

  const allNba1 = byMvp.slice(0, 5).map((p) => p.id);
  const allNba2 = byMvp.slice(5, 10).map((p) => p.id);
  const allNba3 = byMvp.slice(10, 15).map((p) => p.id);
  const allDef1 = byDpoy.slice(0, 5).map((p) => p.id);
  const allDef2 = byDpoy.slice(5, 10).map((p) => p.id);
  const allRookie1 = rookies.slice(0, 5).map((p) => p.id);
  const allRookie2 = rookies.slice(5, 10).map((p) => p.id);

  // Track MyPlayer honors
  for (const w of individual) {
    if (w.playerId === state.myPlayer.playerId) {
      state.myPlayer.awards.push({
        season: state.seasonLabel,
        league: 'NBA',
        award: w.awardName,
      });
    }
  }
  if ([...allNba1, ...allNba2, ...allNba3].includes(state.myPlayer.playerId)) {
    state.myPlayer.allNbaSelections += 1;
    const tier = allNba1.includes(state.myPlayer.playerId)
      ? 'All-NBA First Team'
      : allNba2.includes(state.myPlayer.playerId)
      ? 'All-NBA Second Team'
      : 'All-NBA Third Team';
    state.myPlayer.awards.push({ season: state.seasonLabel, league: 'NBA', award: tier });
  }

  return {
    seasonLabel: state.seasonLabel,
    league: 'NBA',
    individual,
    allTeams: [
      { teamName: 'All-NBA First Team', playerIds: allNba1 },
      { teamName: 'All-NBA Second Team', playerIds: allNba2 },
      { teamName: 'All-NBA Third Team', playerIds: allNba3 },
      { teamName: 'All-Defensive First Team', playerIds: allDef1 },
      { teamName: 'All-Defensive Second Team', playerIds: allDef2 },
      { teamName: 'All-Rookie First Team', playerIds: allRookie1 },
      { teamName: 'All-Rookie Second Team', playerIds: allRookie2 },
    ],
    statLeaders: buildStatLeaders(state, pool),
  };
}

function buildStatLeaders(state: CareerState, pool: Player[]) {
  if (pool.length === 0) return [];
  const pickLeader = (
    category: string,
    metric: (p: Player) => number,
    fmt: (v: number) => string,
  ) => {
    const best = [...pool].sort((a, b) => metric(b) - metric(a))[0];
    return {
      category,
      playerId: best.id,
      playerName: `${best.firstName} ${best.lastName}`,
      teamAbbr: teamAbbr(state, best),
      value: fmt(metric(best)),
    };
  };

  return [
    pickLeader('Scoring Leader', (p) => computePlayerAverages(p.seasonStats).ppg, (v) => `${v.toFixed(1)} PPG`),
    pickLeader('Rebound Leader', (p) => computePlayerAverages(p.seasonStats).rpg, (v) => `${v.toFixed(1)} RPG`),
    pickLeader('Assist Leader', (p) => computePlayerAverages(p.seasonStats).apg, (v) => `${v.toFixed(1)} APG`),
    pickLeader('Steals Leader', (p) => computePlayerAverages(p.seasonStats).spg, (v) => `${v.toFixed(1)} SPG`),
    pickLeader('Blocks Leader', (p) => computePlayerAverages(p.seasonStats).bpg, (v) => `${v.toFixed(1)} BPG`),
    pickLeader('3-Pointers Made', (p) => p.seasonStats.tpm, (v) => `${v} 3PM`),
  ];
}

/**
 * Calculates a multi-factor Hall of Fame & Career Legacy Score (never based on OVR alone).
 */
export function evaluateLegacyAndHallOfFame(state: CareerState): {
  legacyScore: number;
  hofProbability: number;
  hallOfFameInducted: boolean;
  tierLabel: string;
} {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return { legacyScore: 0, hofProbability: 0, hallOfFameInducted: false, tierLabel: 'Prospect' };

  const nbaTitles = state.myPlayer.championships.filter((c) => c.league === 'NBA').length;
  const ncaaTitles = state.myPlayer.championships.filter((c) => c.league === 'NCAA').length;
  const nbaMvps = state.myPlayer.awards.filter((a) => a.award.includes('Most Valuable Player')).length;
  const finalsMvps = state.myPlayer.awards.filter((a) => a.award.includes('Finals MVP')).length;
  const otherAwards = state.myPlayer.awards.length - nbaMvps - finalsMvps;

  const pts = user.careerStats.points;
  const reb = user.careerStats.rebounds;
  const ast = user.careerStats.assists;
  const seasons = state.myPlayer.careerSeasons.length;

  const legacyScore = Math.round(
    nbaTitles * 180 +
      finalsMvps * 140 +
      nbaMvps * 165 +
      ncaaTitles * 55 +
      state.myPlayer.allNbaSelections * 65 +
      state.myPlayer.allStarSelections * 40 +
      otherAwards * 25 +
      pts * 0.018 +
      reb * 0.025 +
      ast * 0.032 +
      seasons * 12,
  );

  const hofProbability = Math.min(100, Math.round((legacyScore / 520) * 100));
  const hallOfFameInducted = legacyScore >= 460;

  const tierLabel =
    legacyScore >= 1200
      ? 'Inner-Circle GOAT Contender'
      : legacyScore >= 750
      ? 'First-Ballot Hall of Famer'
      : legacyScore >= 460
      ? 'Hall of Fame Inductee'
      : legacyScore >= 240
      ? 'Franchise Great'
      : legacyScore >= 100
      ? 'Established Pro'
      : 'Rising Career';

  return { legacyScore, hofProbability, hallOfFameInducted, tierLabel };
}
