import { GameBoxScore, Player } from '../../types/basketball';
import {
  CompetitionSeasonStatLine,
  GLeagueAssignmentRecord,
  GLeagueTeam,
  OpportunityOffer,
  PathwayEcosystemState,
  PlayerAffiliation,
  SummerLeagueResult,
  TrainingCampOutcome,
} from '../../types/pathways';
import { PRO_BRIDGE_RULES_CONFIG } from '../../data/pathways/gLeagueData';
import { createSeededRng, hashStringToSeed, simulateBasketballGame } from '../simulation/matchEngine';
import {
  addDaysISO,
  applyDevelopmentTick,
  derivePlayerRoles,
} from './developmentAndScoutingEngine';

function ensureRosterWithUser(
  baseIds: string[],
  players: Record<string, Player>,
  userPlayer: Player | null,
): Player[] {
  const list: Player[] = [];
  if (userPlayer) list.push(userPlayer);
  for (const id of baseIds) {
    if (userPlayer && id === userPlayer.id) continue;
    const p = players[id];
    if (p) list.push(p);
  }
  return list.slice(0, 10);
}

function updateTeamRecordFromBox(
  team: GLeagueTeam,
  ptsFor: number,
  ptsAgainst: number,
  isHome: boolean,
): GLeagueTeam {
  const won = ptsFor > ptsAgainst;
  const wins = team.record.wins + (won ? 1 : 0);
  const losses = team.record.losses + (won ? 0 : 1);
  const resToken: 'W' | 'L' = won ? 'W' : 'L';
  const last10: ('W' | 'L')[] = [...team.record.last10, resToken].slice(-10);
  const streak = won
    ? team.record.streak >= 0
      ? team.record.streak + 1
      : 1
    : team.record.streak <= 0
    ? team.record.streak - 1
    : -1;
  const gp = wins + losses;
  const totalFor = team.record.pointsFor + ptsFor;
  const totalAgainst = team.record.pointsAgainst + ptsAgainst;
  return {
    ...team,
    record: {
      ...team.record,
      wins,
      losses,
      homeWins: team.record.homeWins + (isHome && won ? 1 : 0),
      homeLosses: team.record.homeLosses + (isHome && !won ? 1 : 0),
      awayWins: team.record.awayWins + (!isHome && won ? 1 : 0),
      awayLosses: team.record.awayLosses + (!isHome && !won ? 1 : 0),
      pointsFor: totalFor,
      pointsAgainst: totalAgainst,
      streak,
      last10,
      offRating: Number((totalFor / Math.max(1, gp)).toFixed(1)),
      defRating: Number((totalAgainst / Math.max(1, gp)).toFixed(1)),
      netRating: Number(((totalFor - totalAgainst) / Math.max(1, gp)).toFixed(1)),
    },
  };
}

/**
 * Simulates an NBA G League season & championship across all 31 active franchises
 * using the canonical matchEngine with the `G_LEAGUE_PRO` ruleset.
 * If the user is actively affiliated with a G League squad, logs a strictly isolated
 * G League `CompetitionSeasonStatLine` and evaluates affiliate NBA call-up / Two-Way offers.
 */
export function simulateGLeagueSeasonAndPlayoffs(
  state: PathwayEcosystemState,
  seed: number,
): {
  nextState: PathwayEcosystemState;
  championName: string;
  userGLeagueStatLine: CompetitionSeasonStatLine | null;
} {
  const rng = createSeededRng(seed);
  const nextTeams: Record<string, GLeagueTeam> = {};
  for (const [id, t] of Object.entries(state.gLeagueTeams)) {
    nextTeams[id] = {
      ...t,
      record: {
        ...t.record,
        wins: 0,
        losses: 0,
        homeWins: 0,
        homeLosses: 0,
        awayWins: 0,
        awayLosses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        streak: 0,
        last10: [],
      },
    };
  }

  const teamIds = Object.keys(nextTeams);
  const user = state.players[state.userPlayerId];
  const userAffs = state.affiliations[state.userPlayerId] ?? [];
  const activeGLeagueAff = userAffs.find((a) => a.status === 'Active' && a.level === 'G_LEAGUE');

  const recentBoxes: GameBoxScore[] = [...state.recentBoxes];
  let userGames = 0;
  let userStarts = 0;
  let userMin = 0;
  let userPts = 0;
  let userReb = 0;
  let userAst = 0;
  let userStl = 0;
  let userBlk = 0;
  let userTov = 0;
  let userFgm = 0;
  let userFga = 0;
  let user3pm = 0;
  let user3pa = 0;
  let userFtm = 0;
  let userFta = 0;

  // Simulate 6 canonical games per team (balanced home/away) so all 31 teams play real engine games swiftly
  const gamesPerTeam = 6;
  for (let round = 0; round < gamesPerTeam; round++) {
    const shuffled = [...teamIds].sort((a, b) => {
      const ha = hashStringToSeed(`${seed}_${round}_${a}`);
      const hb = hashStringToSeed(`${seed}_${round}_${b}`);
      return ha - hb;
    });

    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      const homeId = shuffled[i];
      const awayId = shuffled[i + 1];
      const home = nextTeams[homeId];
      const away = nextTeams[awayId];
      const userIsHome = activeGLeagueAff?.organizationId === homeId;
      const userIsAway = activeGLeagueAff?.organizationId === awayId;

      const box = simulateBasketballGame({
        gameId: `gl_${state.seasonLabel}_r${round}_${home.abbr}_${away.abbr}`,
        date: addDaysISO(state.currentDate, round * 14),
        seasonLabel: state.seasonLabel,
        league: 'NBA',
        competitionType: 'NBA Regular Season',
        rulesetId: 'G_LEAGUE_PRO',
        competitionId: 'comp_gleague_2025',
        home: {
          id: home.id,
          name: home.name,
          abbr: home.abbr,
          pace: home.pace,
          coachingStyle: home.coachingStyle,
          roster: ensureRosterWithUser(home.rosterIds, state.players, userIsHome ? user : null),
          userRoleOverride: userIsHome ? 'Starter' : null,
        },
        away: {
          id: away.id,
          name: away.name,
          abbr: away.abbr,
          pace: away.pace,
          coachingStyle: away.coachingStyle,
          roster: ensureRosterWithUser(away.rosterIds, state.players, userIsAway ? user : null),
          userRoleOverride: userIsAway ? 'Starter' : null,
        },
        seed: seed + round * 503 + i * 31,
      });

      nextTeams[homeId] = updateTeamRecordFromBox(home, box.home.points, box.away.points, true);
      nextTeams[awayId] = updateTeamRecordFromBox(away, box.away.points, box.home.points, false);

      if (userIsHome || userIsAway) {
        recentBoxes.unshift(box);
        const side = userIsHome ? box.home : box.away;
        const uLine = side.players.find((p) => p.playerId === user.id);
        if (uLine) {
          userGames += 1;
          if (uLine.started) userStarts += 1;
          userMin += uLine.minutes;
          userPts += uLine.points;
          userReb += uLine.rebounds;
          userAst += uLine.assists;
          userStl += uLine.steals;
          userBlk += uLine.blocks;
          userTov += uLine.turnovers;
          userFgm += uLine.fgm;
          userFga += uLine.fga;
          user3pm += uLine.tpm;
          user3pa += uLine.tpa;
          userFtm += uLine.ftm;
          userFta += uLine.fta;
        }
      }
    }
  }

  // East vs West Championship Game
  const eastSorted = Object.values(nextTeams)
    .filter((t) => t.conference === 'Eastern')
    .sort((a, b) => b.record.wins - a.record.wins || b.record.netRating - a.record.netRating);
  const westSorted = Object.values(nextTeams)
    .filter((t) => t.conference === 'Western')
    .sort((a, b) => b.record.wins - a.record.wins || b.record.netRating - a.record.netRating);

  const eastChamp = eastSorted[0];
  const westChamp = westSorted[0];
  const finalsBox = simulateBasketballGame({
    gameId: `gl_finals_${state.seasonLabel}`,
    date: addDaysISO(state.currentDate, 120),
    seasonLabel: state.seasonLabel,
    league: 'NBA',
    competitionType: 'NBA Playoffs',
    rulesetId: 'G_LEAGUE_PRO',
    competitionId: 'comp_gleague_finals',
    home: {
      id: eastChamp.id,
      name: eastChamp.name,
      abbr: eastChamp.abbr,
      pace: eastChamp.pace,
      coachingStyle: eastChamp.coachingStyle,
      roster: ensureRosterWithUser(
        eastChamp.rosterIds,
        state.players,
        activeGLeagueAff?.organizationId === eastChamp.id ? user : null,
      ),
    },
    away: {
      id: westChamp.id,
      name: westChamp.name,
      abbr: westChamp.abbr,
      pace: westChamp.pace,
      coachingStyle: westChamp.coachingStyle,
      roster: ensureRosterWithUser(
        westChamp.rosterIds,
        state.players,
        activeGLeagueAff?.organizationId === westChamp.id ? user : null,
      ),
    },
    importance: 1.15,
    seed: seed + 9991,
  });
  recentBoxes.unshift(finalsBox);
  const championName = finalsBox.home.points >= finalsBox.away.points ? eastChamp.name : westChamp.name;

  // Build user's strictly isolated G League season stat line (scaled cleanly to 34-game G League season)
  let userGLeagueStatLine: CompetitionSeasonStatLine | null = null;
  let nextPlayers = { ...state.players };
  let nextDev = { ...state.development };
  const newOffers: OpportunityOffer[] = [];
  const nextHonors = [...state.pathwayHonors];

  if (activeGLeagueAff && userGames > 0) {
    const scaleGames = 34;
    const ppg = Number((userPts / userGames).toFixed(1));
    const rpg = Number((userReb / userGames).toFixed(1));
    const apg = Number((userAst / userGames).toFixed(1));
    const spg = Number((userStl / userGames).toFixed(1));
    const bpg = Number((userBlk / userGames).toFixed(1));
    const tov = Number((userTov / userGames).toFixed(1));
    const mpg = Number((userMin / userGames).toFixed(1));
    const fgPct = userFga > 0 ? Number((userFgm / userFga).toFixed(3)) : 0.45;
    const threePct = user3pa > 0 ? Number((user3pm / user3pa).toFixed(3)) : 0.35;
    const ftPct = userFta > 0 ? Number((userFtm / userFta).toFixed(3)) : 0.78;

    userGLeagueStatLine = {
      id: `stat_${user.id}_${state.seasonLabel}_G_LEAGUE_${activeGLeagueAff.organizationId}`,
      playerId: user.id,
      seasonLabel: state.seasonLabel,
      competitionId: 'comp_gleague_2025',
      competitionName: 'NBA G League',
      organizationId: activeGLeagueAff.organizationId,
      organizationName: activeGLeagueAff.organizationName,
      level: 'G_LEAGUE',
      rulesetId: 'G_LEAGUE_PRO',
      gamesPlayed: scaleGames,
      gamesStarted: Math.round((userStarts / userGames) * scaleGames),
      minutesPerGame: mpg,
      ppg,
      rpg,
      apg,
      spg,
      bpg,
      tov,
      fgPct,
      threePct,
      ftPct,
      totalPoints: Math.round(ppg * scaleGames),
      totalRebounds: Math.round(rpg * scaleGames),
      totalAssists: Math.round(apg * scaleGames),
      isVerifiedReal: false,
    };

    // Development tick for G League season
    const userDev = state.development[user.id];
    if (userDev) {
      const devRes = applyDevelopmentTick(
        user,
        userDev,
        86,
        state.seasonLabel,
        state.currentDate,
        seed + 412,
        scaleGames,
      );
      nextPlayers[user.id] = devRes.updatedPlayer;
      nextDev[user.id] = devRes.updatedProfile;
    }

    // Evaluate NBA Affiliate Call-Up / Two-Way / 10-Day based on TWO-WAY FIT (defense + shooting + IQ + role fit), not just raw PPG!
    const team = nextTeams[activeGLeagueAff.organizationId];
    const updatedUser = nextPlayers[user.id];
    const roleTranslationScore =
      updatedUser.attributes.perimeterDefense * 0.22 +
      updatedUser.attributes.threePointShot * 0.22 +
      updatedUser.attributes.basketballIQ * 0.22 +
      updatedUser.overall * 0.24 +
      Math.min(20, ppg) * 0.5;

    const affiliateName = team?.nbaAffiliateId ? team.nbaAffiliateName : 'Miami Heat';
    const affiliateId = team?.nbaAffiliateId ?? 'nba_mia';
    const expiresDate = addDaysISO(state.currentDate, 60);

    if (roleTranslationScore >= 73) {
      newOffers.push({
        id: `offer_gl_twoway_${state.seasonLabel}_${Math.round(rng() * 999)}`,
        playerId: user.id,
        category: 'TWO_WAY_CONTRACT',
        organizationId: affiliateId,
        organizationName: affiliateName,
        level: 'NBA',
        competitionId: 'comp_nba_reg',
        competitionName: 'NBA Regular Season (Two-Way Bridge)',
        rulesetId: 'NBA_PRO',
        contractStatus: 'TwoWay',
        issuedDate: state.currentDate,
        expiresDate,
        status: 'New',
        expectedRole: derivePlayerRoles(updatedUser).primaryRole,
        projectedMinutes: 14,
        compensationLabel: `Two-Way Contract (~$578K · Max ${PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames} NBA Active Games)`,
        lengthLabel: '1 Season Two-Way',
        coachingQuality: 92,
        developmentQuality: 93,
        competitionQuality: 96,
        rosterCompetitionRisk: 'High',
        promotionProbabilityPct: Math.min(82, Math.round(roleTranslationScore - 15)),
        locationLabel: `${affiliateName} / ${team?.name ?? 'G League Affiliate'}`,
        advantages: [
          'Direct NBA active-roster eligibility (up to 50 games)',
          'Seamless affiliate assignment & recall reps without losing game rhythm',
        ],
        risks: [
          'Two-Way playoff ineligibility unless converted to Standard NBA deal',
          'High positional competition for rotation minutes',
        ],
        eligibilityConsequence: 'Activates NBA Two-Way bridge status linked to G League affiliate.',
        requiredMinAge: 19,
      });
    }

    if (roleTranslationScore >= 68) {
      newOffers.push({
        id: `offer_gl_tenday_${state.seasonLabel}_${Math.round(rng() * 999)}`,
        playerId: user.id,
        category: 'TEN_DAY_CONTRACT',
        organizationId: affiliateId,
        organizationName: affiliateName,
        level: 'NBA',
        competitionId: 'comp_nba_reg',
        competitionName: 'NBA Regular Season (10-Day Call-Up)',
        rulesetId: 'NBA_PRO',
        contractStatus: 'TenDay',
        issuedDate: state.currentDate,
        expiresDate,
        status: 'New',
        expectedRole: derivePlayerRoles(updatedUser).secondaryRole,
        projectedMinutes: 10,
        compensationLabel: 'NBA 10-Day Call-Up (~$115K pro-rated)',
        lengthLabel: '10 Days / 3–4 Games',
        coachingQuality: 90,
        developmentQuality: 89,
        competitionQuality: 96,
        rosterCompetitionRisk: 'High',
        promotionProbabilityPct: 38,
        locationLabel: `${affiliateName} (NBA Injury Hardship / Call-Up)`,
        advantages: ['Immediate NBA floor showcase', 'Can convert into second 10-Day or rest-of-season deal'],
        risks: ['Short evaluation window; requires instant defensive & decision-making trust'],
        eligibilityConsequence: 'Short-term NBA call-up contract (returns to G League rights if not renewed).',
        requiredMinAge: 19,
      });
    }

    if (ppg >= 17.5 || roleTranslationScore >= 76) {
      nextHonors.unshift({
        id: `honor_gl_${state.seasonLabel}_${user.id}`,
        seasonLabel: state.seasonLabel,
        awardTitle: 'All-G League Pathway Standout (Sim Award)',
        playerId: user.id,
        playerName: `${user.firstName} ${user.lastName}`,
        organizationName: activeGLeagueAff.organizationName,
        level: 'G_LEAGUE',
        summary: `Averaged ${ppg} PPG, ${rpg} RPG, ${apg} APG with scalable two-way impact in ${state.seasonLabel}.`,
        isGameCreatedAward: true,
      });
    }
  }

  const prevUserLines = state.seasonStats[user.id] ?? [];
  const nextUserLines = userGLeagueStatLine
    ? [
        ...prevUserLines.filter((l) => l.id !== userGLeagueStatLine!.id),
        userGLeagueStatLine,
      ]
    : prevUserLines;

  return {
    championName,
    userGLeagueStatLine,
    nextState: {
      ...state,
      players: nextPlayers,
      development: nextDev,
      gLeagueTeams: nextTeams,
      seasonStats: {
        ...state.seasonStats,
        [user.id]: nextUserLines,
      },
      offers: [...newOffers, ...state.offers],
      pathwayHonors: nextHonors,
      recentBoxes: recentBoxes.slice(0, 24),
      timeline: [
        {
          id: `tl_gl_season_${state.seasonLabel}_${Date.now().toString(36)}`,
          date: state.currentDate,
          seasonLabel: state.seasonLabel,
          playerId: user.id,
          type: 'PROMOTION',
          title: `G League Season Completed (${championName} Champions)`,
          detail: userGLeagueStatLine
            ? `Logged ${userGLeagueStatLine.ppg} PPG / ${userGLeagueStatLine.rpg} RPG / ${userGLeagueStatLine.apg} APG in isolated G League stats.`
            : `31-team G League regular season and playoffs simulated cleanly.`,
          organizationName: activeGLeagueAff?.organizationName ?? championName,
          level: 'G_LEAGUE',
        },
        ...state.timeline,
      ],
    },
  };
}

/**
 * Handles NBA <-> G League affiliate assignments, recalls, and Two-Way activations
 * while strictly enforcing verified NBA affiliate links, Two-Way 50-game active cap,
 * permanent playerId identity, and isolated stat tracking.
 */
export function assignOrRecallGLeagueAffiliate(
  state: PathwayEcosystemState,
  playerId: string,
  gLeagueTeamId: string,
  action: GLeagueAssignmentRecord['action'],
  reason: string,
): {
  nextState: PathwayEcosystemState;
  record: GLeagueAssignmentRecord | null;
  error?: string;
} {
  const player = state.players[playerId];
  const gTeam = state.gLeagueTeams[gLeagueTeamId];
  const elig = state.eligibility[playerId];
  if (!player || !gTeam) {
    return { nextState: state, record: null, error: 'Player or G League team not found.' };
  }

  if (!gTeam.nbaAffiliateId) {
    return {
      nextState: state,
      record: null,
      error: `${gTeam.name} is an independent G League franchise without a single NBA parent affiliate.`,
    };
  }

  if (
    action === 'TWO_WAY_ACTIVATED' &&
    elig &&
    elig.twoWayDaysOrGamesUsed >= PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames
  ) {
    return {
      nextState: state,
      record: null,
      error: `Two-Way active NBA game limit (${PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames} games) reached; must convert to Standard NBA contract first.`,
    };
  }

  const record: GLeagueAssignmentRecord = {
    id: `gl_asgn_${playerId}_${Date.now().toString(36)}`,
    playerId,
    playerName: `${player.firstName} ${player.lastName}`,
    nbaTeamId: gTeam.nbaAffiliateId,
    nbaTeamName: gTeam.nbaAffiliateName,
    gLeagueTeamId: gTeam.id,
    gLeagueTeamName: gTeam.name,
    action,
    date: state.currentDate,
    reason,
  };

  const existingAffs = [...(state.affiliations[playerId] ?? [])];
  const isSendingToGLeague = action === 'ASSIGNED_TO_AFFILIATE';
  const targetLevel = isSendingToGLeague ? 'G_LEAGUE' : 'NBA';
  const targetOrgId = isSendingToGLeague ? gTeam.id : gTeam.nbaAffiliateId;
  const targetOrgName = isSendingToGLeague ? gTeam.name : gTeam.nbaAffiliateName;
  const targetRuleset = isSendingToGLeague ? 'G_LEAGUE_PRO' : 'NBA_PRO';

  const updatedAffs: PlayerAffiliation[] = existingAffs.map((a) => {
    if (a.status === 'Active' && (a.level === 'G_LEAGUE' || a.level === 'NBA')) {
      if (action === 'TWO_WAY_ACTIVATED') return a; // Dual Two-Way remains active
      return {
        ...a,
        endDate: state.currentDate,
        status: isSendingToGLeague ? 'Loaned' : 'Recalled',
      };
    }
    return a;
  });

  const newAff: PlayerAffiliation = {
    id: `aff_glbridge_${playerId}_${Date.now().toString(36)}`,
    playerId,
    organizationId: targetOrgId,
    organizationName: targetOrgName,
    level: targetLevel,
    competitionId: isSendingToGLeague ? 'comp_gleague_2025' : 'comp_nba_reg',
    competitionName: isSendingToGLeague ? 'NBA G League' : 'NBA Regular Season',
    rulesetId: targetRuleset,
    startDate: state.currentDate,
    endDate: null,
    jerseyNumber: player.jerseyNumber,
    role: derivePlayerRoles(player).primaryRole,
    contractStatus:
      action === 'TWO_WAY_ACTIVATED'
        ? 'TwoWay'
        : action === 'CALL_UP_SIGNED'
        ? 'TenDay'
        : isSendingToGLeague
        ? 'TwoWay'
        : 'StandardNBA',
    gLeagueRole: isSendingToGLeague ? 'NBA Prospect on Assignment' : undefined,
    parentNbaTeamId: gTeam.nbaAffiliateId,
    status: 'Active',
  };

  const updatedGTeam: GLeagueTeam = {
    ...gTeam,
    assignedNbaPlayerIds: isSendingToGLeague
      ? Array.from(new Set([...gTeam.assignedNbaPlayerIds, playerId]))
      : gTeam.assignedNbaPlayerIds.filter((id) => id !== playerId),
    twoWayPlayerIds:
      action === 'TWO_WAY_ACTIVATED'
        ? Array.from(new Set([...gTeam.twoWayPlayerIds, playerId]))
        : gTeam.twoWayPlayerIds,
  };

  const nextEligibility = { ...state.eligibility };
  if (elig && action === 'TWO_WAY_ACTIVATED') {
    nextEligibility[playerId] = {
      ...elig,
      twoWayDaysOrGamesUsed: Math.min(
        elig.twoWayMaxGames,
        elig.twoWayDaysOrGamesUsed + 5,
      ),
    };
  }

  return {
    record,
    nextState: {
      ...state,
      affiliations: {
        ...state.affiliations,
        [playerId]: [...updatedAffs, newAff],
      },
      eligibility: nextEligibility,
      gLeagueTeams: {
        ...state.gLeagueTeams,
        [gTeam.id]: updatedGTeam,
      },
      gLeagueAssignments: [record, ...state.gLeagueAssignments].slice(0, 40),
      timeline: [
        {
          id: `tl_${record.id}`,
          date: state.currentDate,
          seasonLabel: state.seasonLabel,
          playerId,
          type: isSendingToGLeague ? 'ASSIGNMENT' : 'RECALL',
          title: isSendingToGLeague
            ? `Assigned to ${gTeam.name} (${gTeam.nbaAffiliateName} Affiliate)`
            : `Recalled / Activated by ${gTeam.nbaAffiliateName}`,
          detail: reason,
          organizationName: targetOrgName,
          level: targetLevel,
        },
        ...state.timeline,
      ],
    },
  };
}

/**
 * Simulates the 5-game Las Vegas NBA Summer League slate under authentic
 * 4×10m, 10-foul rules (`NBA_SUMMER_LEAGUE`) with STRICT stat isolation from NBA regular-season stats.
 */
export function simulateSummerLeagueSlate(
  state: PathwayEcosystemState,
  gLeagueTeamId: string,
  seed: number,
): {
  nextState: PathwayEcosystemState;
  result: SummerLeagueResult;
} {
  const user = state.players[state.userPlayerId];
  const teamIds = Object.keys(state.gLeagueTeams).slice(0, 8);
  const userTeamId = state.gLeagueTeams[gLeagueTeamId] ? gLeagueTeamId : teamIds[0];
  if (!teamIds.includes(userTeamId)) teamIds[0] = userTeamId;

  const standingsMap: Record<string, { teamName: string; wins: number; losses: number; pointDiff: number }> = {};
  for (const tid of teamIds) {
    const gt = state.gLeagueTeams[tid];
    const slName = `${gt.nbaAffiliateId ? gt.nbaAffiliateName : gt.name} Summer Squad`;
    standingsMap[tid] = { teamName: slName, wins: 0, losses: 0, pointDiff: 0 };
  }

  const boxes: GameBoxScore[] = [];
  let uGames = 0;
  let uPts = 0;
  let uReb = 0;
  let uAst = 0;
  let uStl = 0;
  let uBlk = 0;
  let uTov = 0;
  let uMin = 0;
  let uFgm = 0;
  let uFga = 0;
  let u3pm = 0;
  let u3pa = 0;
  let uFtm = 0;
  let uFta = 0;

  // 5-game Las Vegas slate (exact round-robin pairing — every squad plays exactly 1 game per round)
  const rotating = teamIds.slice(1);
  for (let gameIdx = 0; gameIdx < 5; gameIdx++) {
    const order = [teamIds[0], ...rotating];
    const half = order.length / 2;
    for (let i = 0; i < half; i++) {
      const homeId = gameIdx % 2 === 0 ? order[i] : order[order.length - 1 - i];
      const awayId = gameIdx % 2 === 0 ? order[order.length - 1 - i] : order[i];

      const hTeam = state.gLeagueTeams[homeId];
      const aTeam = state.gLeagueTeams[awayId];
      const userIsHome = homeId === userTeamId;
      const userIsAway = awayId === userTeamId;

      const box = simulateBasketballGame({
        gameId: `sl_${state.seasonLabel}_g${gameIdx}_${hTeam.abbr}_${aTeam.abbr}`,
        date: addDaysISO(state.currentDate, gameIdx * 2),
        seasonLabel: state.seasonLabel,
        league: 'NBA',
        competitionType: 'NBA Regular Season',
        rulesetId: 'NBA_SUMMER_LEAGUE',
        competitionId: 'comp_nba_summer_league',
        home: {
          id: `${hTeam.id}_sl`,
          name: standingsMap[homeId].teamName,
          abbr: hTeam.abbr,
          pace: 98,
          coachingStyle: hTeam.coachingStyle,
          roster: ensureRosterWithUser(hTeam.rosterIds, state.players, userIsHome ? user : null),
          userRoleOverride: userIsHome ? 'Starter' : null,
        },
        away: {
          id: `${aTeam.id}_sl`,
          name: standingsMap[awayId].teamName,
          abbr: aTeam.abbr,
          pace: 98,
          coachingStyle: aTeam.coachingStyle,
          roster: ensureRosterWithUser(aTeam.rosterIds, state.players, userIsAway ? user : null),
          userRoleOverride: userIsAway ? 'Starter' : null,
        },
        neutralSite: true,
        seed: seed + gameIdx * 701 + i * 29,
      });

      const hWin = box.home.points >= box.away.points;
      standingsMap[homeId].wins += hWin ? 1 : 0;
      standingsMap[homeId].losses += hWin ? 0 : 1;
      standingsMap[homeId].pointDiff += box.home.points - box.away.points;
      standingsMap[awayId].wins += hWin ? 0 : 1;
      standingsMap[awayId].losses += hWin ? 1 : 0;
      standingsMap[awayId].pointDiff += box.away.points - box.home.points;

      if (userIsHome || userIsAway) {
        boxes.push(box);
        const side = userIsHome ? box.home : box.away;
        const uLine = side.players.find((p) => p.playerId === user.id);
        if (uLine) {
          uGames += 1;
          uMin += uLine.minutes;
          uPts += uLine.points;
          uReb += uLine.rebounds;
          uAst += uLine.assists;
          uStl += uLine.steals;
          uBlk += uLine.blocks;
          uTov += uLine.turnovers;
          uFgm += uLine.fgm;
          uFga += uLine.fga;
          u3pm += uLine.tpm;
          u3pa += uLine.tpa;
          uFtm += uLine.ftm;
          uFta += uLine.fta;
        }
      }
    }
    const last = rotating.pop();
    if (last) rotating.unshift(last);
  }

  const standings = Object.values(standingsMap).sort(
    (a, b) => b.wins - a.wins || b.pointDiff - a.pointDiff,
  );
  const ppg = uGames > 0 ? Number((uPts / uGames).toFixed(1)) : 0;
  const rpg = uGames > 0 ? Number((uReb / uGames).toFixed(1)) : 0;
  const apg = uGames > 0 ? Number((uAst / uGames).toFixed(1)) : 0;
  const fgPct = uFga > 0 ? Number((uFgm / uFga).toFixed(3)) : 0.44;
  const threePct = u3pa > 0 ? Number((u3pm / u3pa).toFixed(3)) : 0.35;
  const ftPct = uFta > 0 ? Number((uFtm / uFta).toFixed(3)) : 0.78;

  const evalSummary =
    ppg >= 15 && fgPct >= 0.44
      ? 'Strong Las Vegas showing — front offices noted composed shot selection and scalable pro role traits.'
      : ppg >= 10
      ? 'Solid Summer League tape — earned Training Camp Exhibit 10 and G League affiliate interest.'
      : 'Tough pro adjustment — scouts recommended G League or European pro reps to sharpen decision speed.';

  const result: SummerLeagueResult = {
    seasonLabel: state.seasonLabel,
    championTeamName: standings[0]?.teamName ?? 'Summer League Champion',
    mvpPlayerName: ppg >= 17 ? `${user.firstName} ${user.lastName}` : 'Summer League Standout',
    userStats: {
      games: uGames,
      ppg,
      rpg,
      apg,
      fgPct,
      evaluation: evalSummary,
    },
    standings,
    boxScores: boxes,
  };

  // Strictly isolated Summer League stat line (NEVER merged into NBA regular season!)
  const slStatLine: CompetitionSeasonStatLine = {
    id: `stat_${user.id}_${state.seasonLabel}_NBA_SUMMER_LEAGUE_${userTeamId}`,
    playerId: user.id,
    seasonLabel: state.seasonLabel,
    competitionId: 'comp_nba_summer_league',
    competitionName: 'NBA Summer League (Las Vegas · 4×10m · 10 Fouls)',
    organizationId: userTeamId,
    organizationName: standingsMap[userTeamId].teamName,
    level: 'NBA_SUMMER_LEAGUE',
    rulesetId: 'NBA_SUMMER_LEAGUE',
    gamesPlayed: uGames,
    gamesStarted: uGames,
    minutesPerGame: uGames > 0 ? Number((uMin / uGames).toFixed(1)) : 24,
    ppg,
    rpg,
    apg,
    spg: uGames > 0 ? Number((uStl / uGames).toFixed(1)) : 0.8,
    bpg: uGames > 0 ? Number((uBlk / uGames).toFixed(1)) : 0.4,
    tov: uGames > 0 ? Number((uTov / uGames).toFixed(1)) : 2.1,
    fgPct,
    threePct,
    ftPct,
    totalPoints: uPts,
    totalRebounds: uReb,
    totalAssists: uAst,
    isVerifiedReal: false,
  };

  const userGTeam = state.gLeagueTeams[userTeamId];
  const nbaName = userGTeam.nbaAffiliateId ? userGTeam.nbaAffiliateName : 'San Antonio Spurs';
  const expiresDate = addDaysISO(state.currentDate, 45);
  const newOffers: OpportunityOffer[] = [
    {
      id: `offer_sl_camp_${state.seasonLabel}_${userTeamId}`,
      playerId: user.id,
      category: 'TRAINING_CAMP_INVITE',
      organizationId: userGTeam.nbaAffiliateId ?? 'nba_sas',
      organizationName: nbaName,
      level: 'NBA_TRAINING_CAMP',
      competitionId: 'comp_nba_training_camp',
      competitionName: 'NBA Training Camp (Exhibit 10)',
      rulesetId: 'NBA_PRO',
      contractStatus: 'Exhibit10',
      issuedDate: state.currentDate,
      expiresDate,
      status: 'New',
      expectedRole: derivePlayerRoles(user).primaryRole,
      projectedMinutes: 16,
      compensationLabel: 'Exhibit 10 Training Camp Deal (G League Bonus Eligible)',
      lengthLabel: 'Preseason Camp',
      coachingQuality: 91,
      developmentQuality: 92,
      competitionQuality: 96,
      rosterCompetitionRisk: 'High',
      promotionProbabilityPct: ppg >= 14 ? 54 : 32,
      locationLabel: `${nbaName} Training Facility`,
      advantages: ['Direct chance to earn Two-Way or 15th roster spot', `Retains ${userGTeam.name} G League affiliate rights`],
      risks: ['Non-guaranteed preseason roster battle'],
      eligibilityConsequence: 'Enters NBA Training Camp competition.',
      requiredMinAge: 19,
    },
    {
      id: `offer_sl_gleague_${state.seasonLabel}_${userTeamId}`,
      playerId: user.id,
      category: 'G_LEAGUE_OFFER',
      organizationId: userGTeam.id,
      organizationName: userGTeam.name,
      level: 'G_LEAGUE',
      competitionId: 'comp_gleague_2025',
      competitionName: 'NBA G League',
      rulesetId: 'G_LEAGUE_PRO',
      contractStatus: 'GLeague',
      issuedDate: state.currentDate,
      expiresDate,
      status: 'New',
      expectedRole: derivePlayerRoles(user).primaryRole,
      projectedMinutes: 30,
      compensationLabel: '$45K–$75K G League Affiliate Contract',
      lengthLabel: '1 Season',
      coachingQuality: 85,
      developmentQuality: 88,
      competitionQuality: 83,
      rosterCompetitionRisk: 'Low',
      promotionProbabilityPct: 48,
      locationLabel: `${userGTeam.city} (${nbaName} Affiliate)`,
      advantages: ['High-usage starter reps', 'Visible to all 30 NBA front offices'],
      risks: ['Lower base salary than European pro leagues'],
      eligibilityConsequence: 'Joins NBA G League affiliate roster.',
      requiredMinAge: 18,
    },
    {
      id: `offer_sl_overseas_${state.seasonLabel}`,
      playerId: user.id,
      category: 'OVERSEAS_CONTRACT',
      organizationId: 'acad_asvel_espoirs',
      organizationName: 'European Pro Domestic / Continental Club',
      level: 'INTL_DOMESTIC_PRO',
      competitionId: 'comp_euro_domestic_pro',
      competitionName: 'European Pro League (FIBA 4×10m)',
      rulesetId: 'FIBA_PRO',
      contractStatus: 'OverseasPro',
      issuedDate: state.currentDate,
      expiresDate,
      status: 'New',
      expectedRole: derivePlayerRoles(user).primaryRole,
      projectedMinutes: 27,
      compensationLabel: '€180K–€320K Net Est. + Housing (Tax-Protected)',
      lengthLabel: '1+1 Pro Deal (NBA Out Clause)',
      coachingQuality: 88,
      developmentQuality: 86,
      competitionQuality: 86,
      rosterCompetitionRisk: 'Moderate',
      promotionProbabilityPct: 41,
      locationLabel: 'Western Europe (FIBA)',
      advantages: ['Guaranteed pro salary & meaningful winning basketball', 'Includes summer NBA out clause'],
      risks: ['Fewer daily NBA in-person scout viewings than G League'],
      eligibilityConsequence: 'Signs international professional contract.',
      requiredMinAge: 18,
    },
  ];

  const prevLines = state.seasonStats[user.id] ?? [];
  return {
    result,
    nextState: {
      ...state,
      lastSummerLeague: result,
      seasonStats: {
        ...state.seasonStats,
        [user.id]: [...prevLines.filter((l) => l.id !== slStatLine.id), slStatLine],
      },
      offers: [...newOffers, ...state.offers],
      recentBoxes: [...boxes, ...state.recentBoxes].slice(0, 24),
      timeline: [
        {
          id: `tl_sl_${state.seasonLabel}_${Date.now().toString(36)}`,
          date: state.currentDate,
          seasonLabel: state.seasonLabel,
          playerId: user.id,
          type: 'SHOWCASE',
          title: `Completed NBA Summer League (${ppg} PPG · ${rpg} RPG · ${apg} APG)`,
          detail: evalSummary,
          organizationName: standingsMap[userTeamId].teamName,
          level: 'NBA_SUMMER_LEAGUE',
        },
        ...state.timeline,
      ],
    },
  };
}

/**
 * Evaluates a player in NBA Training Camp and generates transparent coaching feedback,
 * roster-competition factors, and guaranteed non-dead-end next branch options even if waived/cut.
 */
export function runNBATrainingCamp(
  state: PathwayEcosystemState,
  teamName: string,
  gLeagueAffiliateId: string,
  seed: number,
): {
  nextState: PathwayEcosystemState;
  outcome: TrainingCampOutcome;
} {
  const rng = createSeededRng(seed);
  const user = state.players[state.userPlayerId];
  const a = user.attributes;
  const gTeam = state.gLeagueTeams[gLeagueAffiliateId] ?? Object.values(state.gLeagueTeams)[0];

  const campScore =
    user.overall * 0.45 +
    a.perimeterDefense * 0.14 +
    a.threePointShot * 0.14 +
    a.basketballIQ * 0.15 +
    a.workEthic * 0.12 +
    (rng() - 0.5) * 6;

  let decision: TrainingCampOutcome['decision'];
  let contractStatusAfter: TrainingCampOutcome['contractStatusAfter'];
  let rotationProjection: string;
  let coachingFeedback: string;
  let rosterFactors: string[];
  let nextBranchOptions: string[];

  if (campScore >= 81) {
    decision = 'MADE_ACTIVE_ROSTER';
    contractStatusAfter = 'StandardNBA';
    rotationProjection = '11th–15th Active Roster / Situational Rotation';
    coachingFeedback =
      'Consistent defensive awareness and shot discipline separated you in preseason scrimmages. Staff earned immediate trust to keep you on the 15-man active roster.';
    rosterFactors = ['Open 15th roster spot converted', 'High role-fit alignment with bench unit'];
    nextBranchOptions = ['Accept Standard NBA Roster Spot', 'Maintain daily development plan for rotation minutes'];
  } else if (campScore >= 75) {
    decision = 'OFFERED_TWO_WAY';
    contractStatusAfter = 'TwoWay';
    rotationProjection = 'Two-Way Bridge (NBA Active Bench + G League Starter)';
    coachingFeedback =
      'Flashed legitimate NBA physicality and spacing, though veteran depth ahead of you limits early minutes. Organization wants you on a Two-Way deal splitting time with the G League affiliate.';
    rosterFactors = ['14 guaranteed NBA salaries ahead on depth chart', 'Open Two-Way slot available (3 max per team)'];
    nextBranchOptions = ['Sign Two-Way Contract', 'Compete for mid-season standard conversion'];
  } else if (campScore >= 69) {
    decision = 'WAIVED_G_LEAGUE_RIGHTS';
    contractStatusAfter = 'GLeague';
    rotationProjection = `Affiliate Priority Starter (${gTeam.name})`;
    coachingFeedback =
      'Waived on final roster cutdown day purely due to veteran logjam and needing cleaner live-game reads. Affiliate retains your Exhibit 10 G League rights and wants you playing 32 MPG.';
    rosterFactors = ['Veteran guaranteed contracts filled final two NBA spots', 'Exhibit 10 bonus active if joining affiliate'];
    nextBranchOptions = [
      `Report to ${gTeam.name} (G League Affiliate)`,
      'Sign Guaranteed Overseas Pro Contract',
      'Re-enter G League Open Tryout / Free Agency',
    ];
  } else {
    decision = 'CUT_FREE_AGENT';
    contractStatusAfter = 'FreeAgent';
    rotationProjection = 'Pro Free Agent (G League / Overseas / Comeback Route)';
    coachingFeedback =
      'Camp pace exposed gaps in lateral defense and decision speed. Front office encouraged you to log 30+ live games in the G League or a structured European club and return next summer.';
    rosterFactors = ['Positional depth chart crowded', 'Needs higher live-game sample & shooting consistency'];
    nextBranchOptions = [
      'Sign NBA G League Contract',
      'Accept Overseas European / Asia-Pacific Pro Offer',
      'Attend G League Open Tryout',
    ];
  }

  const outcome: TrainingCampOutcome = {
    date: state.currentDate,
    teamName,
    decision,
    contractStatusAfter,
    rotationProjection,
    coachingFeedback,
    rosterFactors,
    orgStillInterested: decision !== 'CUT_FREE_AGENT',
    nextBranchOptions,
  };

  const expiresDate = addDaysISO(state.currentDate, 45);
  const newOffers: OpportunityOffer[] = [];
  if (decision === 'MADE_ACTIVE_ROSTER') {
    newOffers.push({
      id: `offer_camp_std_${Date.now().toString(36)}`,
      playerId: user.id,
      category: 'NBA_STANDARD_CONTRACT',
      organizationId: gTeam.nbaAffiliateId ?? 'nba_gsw',
      organizationName: teamName,
      level: 'NBA',
      competitionId: 'comp_nba_reg',
      competitionName: 'NBA Regular Season',
      rulesetId: 'NBA_PRO',
      contractStatus: 'StandardNBA',
      issuedDate: state.currentDate,
      expiresDate,
      status: 'New',
      expectedRole: derivePlayerRoles(user).primaryRole,
      projectedMinutes: 15,
      compensationLabel: '$1.86M Standard NBA Rookie Minimum',
      lengthLabel: '2 Years (Partial Guarantee Yr 2)',
      coachingQuality: 93,
      developmentQuality: 93,
      competitionQuality: 98,
      rosterCompetitionRisk: 'High',
      promotionProbabilityPct: 88,
      locationLabel: `${teamName} Active Roster`,
      advantages: ['Full 15-man NBA roster security', 'Playoff eligible'],
      risks: ['Must earn regular rotation minutes nightly'],
      eligibilityConsequence: 'Converts to Standard NBA Contract.',
      requiredMinAge: 19,
    });
  } else if (decision === 'OFFERED_TWO_WAY') {
    newOffers.push({
      id: `offer_camp_2w_${Date.now().toString(36)}`,
      playerId: user.id,
      category: 'TWO_WAY_CONTRACT',
      organizationId: gTeam.nbaAffiliateId ?? 'nba_gsw',
      organizationName: teamName,
      level: 'NBA',
      competitionId: 'comp_nba_reg',
      competitionName: 'NBA Two-Way Bridge',
      rulesetId: 'NBA_PRO',
      contractStatus: 'TwoWay',
      issuedDate: state.currentDate,
      expiresDate,
      status: 'New',
      expectedRole: derivePlayerRoles(user).primaryRole,
      projectedMinutes: 12,
      compensationLabel: `$578K Two-Way (Up to ${PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames} NBA Games)`,
      lengthLabel: '1 Season Two-Way',
      coachingQuality: 92,
      developmentQuality: 92,
      competitionQuality: 95,
      rosterCompetitionRisk: 'Moderate',
      promotionProbabilityPct: 64,
      locationLabel: `${teamName} / ${gTeam.name}`,
      advantages: ['NBA staff integration + heavy G League playing time'],
      risks: ['50-game NBA active limit until converted'],
      eligibilityConsequence: 'Signs NBA Two-Way deal.',
      requiredMinAge: 19,
    });
  } else {
    // Never a dead end — guarantee G League + Overseas branch offers!
    newOffers.push(
      {
        id: `offer_camp_gl_${Date.now().toString(36)}`,
        playerId: user.id,
        category: 'G_LEAGUE_OFFER',
        organizationId: gTeam.id,
        organizationName: gTeam.name,
        level: 'G_LEAGUE',
        competitionId: 'comp_gleague_2025',
        competitionName: 'NBA G League (Affiliate Rights)',
        rulesetId: 'G_LEAGUE_PRO',
        contractStatus: 'GLeague',
        issuedDate: state.currentDate,
        expiresDate,
        status: 'New',
        expectedRole: derivePlayerRoles(user).primaryRole,
        projectedMinutes: 31,
        compensationLabel: decision === 'WAIVED_G_LEAGUE_RIGHTS' ? '$45K + $75K Exhibit 10 Bonus' : '$45K G League Standard',
        lengthLabel: '1 Season',
        coachingQuality: 85,
        developmentQuality: 88,
        competitionQuality: 83,
        rosterCompetitionRisk: 'Low',
        promotionProbabilityPct: 50,
        locationLabel: `${gTeam.city} (${teamName} Affiliate)`,
        advantages: ['Guaranteed heavy developmental minutes', 'Direct NBA call-up visibility'],
        risks: ['Must prove consistent defense & shooting for 10-Day or Two-Way recall'],
        eligibilityConsequence: 'Joins NBA G League affiliate.',
        requiredMinAge: 18,
      },
      {
        id: `offer_camp_intl_${Date.now().toString(36)}`,
        playerId: user.id,
        category: 'OVERSEAS_CONTRACT',
        organizationId: 'acad_mega_basket',
        organizationName: 'European Pro Club (FIBA Domestic)',
        level: 'INTL_DOMESTIC_PRO',
        competitionId: 'comp_euro_domestic_pro',
        competitionName: 'European Pro Basketball',
        rulesetId: 'FIBA_PRO',
        contractStatus: 'OverseasPro',
        issuedDate: state.currentDate,
        expiresDate,
        status: 'New',
        expectedRole: derivePlayerRoles(user).primaryRole,
        projectedMinutes: 26,
        compensationLabel: '€210K Net Est. + Apartment',
        lengthLabel: '1 Season (Summer NBA Out)',
        coachingQuality: 87,
        developmentQuality: 85,
        competitionQuality: 86,
        rosterCompetitionRisk: 'Moderate',
        promotionProbabilityPct: 39,
        locationLabel: 'Europe (FIBA)',
        advantages: ['Higher guaranteed cash salary', 'Tactical high-IQ pro environment'],
        risks: ['Overseas adjustment away from NBA facilities'],
        eligibilityConsequence: 'Signs overseas professional contract.',
        requiredMinAge: 18,
      },
    );
  }

  return {
    outcome,
    nextState: {
      ...state,
      lastTrainingCamp: outcome,
      offers: [...newOffers, ...state.offers],
      timeline: [
        {
          id: `tl_camp_${Date.now().toString(36)}`,
          date: state.currentDate,
          seasonLabel: state.seasonLabel,
          playerId: user.id,
          type: decision === 'MADE_ACTIVE_ROSTER' || decision === 'OFFERED_TWO_WAY' ? 'CONTRACT' : 'WAIVED',
          title: `NBA Training Camp Decision: ${decision.replace(/_/g, ' ')}`,
          detail: coachingFeedback,
          organizationName: teamName,
          level: 'NBA_TRAINING_CAMP',
        },
        ...state.timeline,
      ],
    },
  };
}
