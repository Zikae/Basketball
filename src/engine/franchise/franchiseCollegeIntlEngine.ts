import { CollegeClassYear, InternationalLeague, Position } from '../../types/basketball';
import { FranchiseState } from '../../types/franchise';
import { applyArchetype } from '../../data/archetypes';
import { createSeededRng } from '../simulation/matchEngine';
import {
  buildDepthChartForTeam,
  generateCollegeRecruitClass,
  generateIntlAcademyProspects,
} from './franchiseInitializer';
import {
  createCanonicalGeneratedPlayer,
  FREE_AGENT_TEAM_ID,
  playerFullName,
} from './franchiseHelpers';
import { syncLineupOverrideFromDepthChart } from './franchiseTacticsAndRoster';
import { getTeamRosterPlayers, syncTeamFinancialPayroll } from './franchiseTransactionsEngine';

export const COLLEGE_SCHOLARSHIP_CAP = 13;

export interface CollegeScholarshipSummary {
  activeRosterCount: number;
  graduatingSeniors: number;
  committedIncoming: number;
  openScholarships: number;
  scholarshipCap: number;
  nilCollectiveBudgetM: number;
  prestige: number;
}

export interface IntlLeagueRuleProfile {
  leagueId: string;
  leagueName: string;
  maxForeignPlayers: number;
  minDomesticPlayers: number;
  promotionSpots: number;
  relegationSpots: number;
  continentalCupEligible: boolean;
  ruleSummary: string;
}

export interface IntlComplianceReport {
  compliant: boolean;
  domesticCount: number;
  foreignCount: number;
  maxForeignPlayers: number;
  minDomesticPlayers: number;
  issues: string[];
}

export function getCollegeScholarshipSummary(state: FranchiseState, teamId: string): CollegeScholarshipSummary {
  const roster = getTeamRosterPlayers(state, teamId);
  const graduatingSeniors = roster.filter((p) => p.classYear === 'SR').length;
  const committedIncoming = state.collegeRecruits.filter((r) => r.committedSchoolId === teamId).length;
  const projectedReturning = Math.max(0, roster.length - graduatingSeniors);
  const openScholarships = Math.max(0, COLLEGE_SCHOLARSHIP_CAP - projectedReturning - committedIncoming);
  const team = state.collegeTeams[teamId];
  const fin = state.finances[teamId];

  return {
    activeRosterCount: roster.length,
    graduatingSeniors,
    committedIncoming,
    openScholarships,
    scholarshipCap: COLLEGE_SCHOLARSHIP_CAP,
    nilCollectiveBudgetM: fin?.nilCollectiveBudgetM ?? 1.8,
    prestige: team?.prestige ?? 75,
  };
}

export function performCollegeRecruitAction(
  state: FranchiseState,
  recruitId: string,
  actionType: 'PITCH' | 'OFFER_SCHOLARSHIP' | 'SCHEDULE_VISIT' | 'NIL_PITCH',
): { state: FranchiseState; committed: boolean; message: string } {
  const next = structuredClone(state);
  const recruit = next.collegeRecruits.find((r) => r.id === recruitId);
  const team = next.collegeTeams[next.controlledTeamId];
  if (!recruit || !team) {
    return { state: next, committed: false, message: 'Recruit or college program not found.' };
  }
  if (recruit.committedSchoolId) {
    return { state: next, committed: false, message: `${recruit.name} is already committed.` };
  }

  const summary = getCollegeScholarshipSummary(next, next.controlledTeamId);
  const prestigeBoost = Math.round((team.prestige - 72) * 0.28);
  let gain = 0;
  let note = '';

  if (actionType === 'OFFER_SCHOLARSHIP') {
    if (summary.openScholarships <= 0) {
      return {
        state: next,
        committed: false,
        message: `No open scholarships remaining (${COLLEGE_SCHOLARSHIP_CAP} cap). Wait for graduations or manage roster.`,
      };
    }
    recruit.scholarshipOffered = true;
    gain = 16 + prestigeBoost;
    note = `Extended official athletic scholarship offer to ${recruit.name}.`;
  } else if (actionType === 'SCHEDULE_VISIT') {
    if (recruit.visitScheduled) {
      return { state: next, committed: false, message: `Official campus visit already hosted for ${recruit.name}.` };
    }
    recruit.visitScheduled = true;
    gain = 18 + prestigeBoost + (recruit.priorityFactor === 'Coach Trust' || recruit.priorityFactor === 'Prestige' ? 6 : 0);
    note = `Hosted ${recruit.name} for an official campus visit.`;
  } else if (actionType === 'NIL_PITCH') {
    const fin = next.finances[next.controlledTeamId];
    const budgetK = (fin?.nilCollectiveBudgetM ?? 1.5) * 1000;
    const canMeet = budgetK >= recruit.nilExpectationK * 1.4;
    gain = canMeet ? (recruit.priorityFactor === 'NIL Opportunity' ? 22 : 14) : 6;
    if (fin && canMeet) {
      fin.nilCollectiveBudgetM = Number(Math.max(0.2, fin.nilCollectiveBudgetM - recruit.nilExpectationK / 1000).toFixed(2));
    }
    note = canMeet
      ? `Presented simulated NIL collective package (~$${recruit.nilExpectationK}K/yr) to ${recruit.name}.`
      : `NIL collective budget is tight compared to ${recruit.name}'s ~$${recruit.nilExpectationK}K expectation.`;
  } else {
    gain = 10 + Math.max(0, prestigeBoost);
    note = `Coaching staff pitched ${recruit.priorityFactor.toLowerCase()} fit to ${recruit.name}.`;
  }

  recruit.interestInUser = Math.max(5, Math.min(100, recruit.interestInUser + gain));

  let committed = false;
  if (recruit.scholarshipOffered && recruit.interestInUser >= 86 && summary.openScholarships > 0) {
    recruit.committedSchoolId = next.controlledTeamId;
    committed = true;
    note = `COMMITMENT! ${recruit.stars}-star ${recruit.position} ${recruit.name} committed to ${team.commonName}!`;
    next.news.unshift({
      id: `news_commit_${Date.now()}_${recruit.id}`,
      date: next.currentDate,
      seasonLabel: next.seasonLabel,
      category: 'Recruiting',
      headline: `${recruit.stars}-Star ${recruit.position} ${recruit.name} commits to ${team.commonName}`,
      summary: `${recruit.isTransferPortal ? 'Transfer portal standout' : `Standout from ${recruit.highSchoolName} (${recruit.stateCode})`} chose ${team.commonName} citing ${recruit.priorityFactor}.`,
      author: 'College Recruiting Wire',
      relatedTeamId: next.controlledTeamId,
      isSimulatedEvent: true,
    });
    next.timeline.unshift({
      id: `tl_commit_${Date.now()}_${recruit.id}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Signing',
      title: `Landed ${recruit.stars}★ Recruit ${recruit.name}`,
      detail: `${recruit.position} (${recruit.archetype}) committed to ${team.commonName}.`,
    });
  }

  return { state: next, committed, message: note };
}

export function setCollegeNilStrategyAction(
  state: FranchiseState,
  strategy: FranchiseState['collegeNilStrategy'],
): FranchiseState {
  const next = structuredClone(state);
  next.collegeNilStrategy = strategy;
  return next;
}

export function finalizeCollegeOffseasonClass(state: FranchiseState): void {
  const rng = createSeededRng(state.seed + state.seasonYear * 733 + 17);
  const classNext: Record<CollegeClassYear, CollegeClassYear | 'GRAD'> = {
    FR: 'SO',
    SO: 'JR',
    JR: 'SR',
    SR: 'GRAD',
  };

  for (const p of Object.values(state.players)) {
    if (p.league !== 'NCAA' || !p.teamId || p.teamId === FREE_AGENT_TEAM_ID) continue;
    const yr: CollegeClassYear = p.classYear ?? 'FR';
    const nextYr = classNext[yr];
    const declaredEarly = (yr === 'FR' || yr === 'SO' || yr === 'JR') && p.overall >= 82 && rng() < 0.6;
    if (nextYr === 'GRAD' || declaredEarly) {
      p.teamId = FREE_AGENT_TEAM_ID;
      p.league = 'NBA';
      p.classYear = undefined;
      if (!state.freeAgentIds.includes(p.id)) {
        state.freeAgentIds.push(p.id);
      }
    } else {
      p.classYear = nextYr;
    }
  }

  const userCommits = state.collegeRecruits.filter((r) => r.committedSchoolId === state.controlledTeamId);
  for (const r of userCommits) {
    const newId = `ncaa_rec_${state.seasonYear}_${r.id}`;
    const attrs = applyArchetype(r.position, r.archetype, r.projectedOvr);
    state.players[newId] = createCanonicalGeneratedPlayer({
      id: newId,
      fullName: r.name,
      position: r.position,
      age: r.isTransferPortal ? 20 : 18,
      heightInches: r.heightInches,
      weightLbs: r.weightLbs,
      nationality: 'USA',
      league: 'NCAA',
      teamId: state.controlledTeamId,
      archetype: r.archetype,
      attributes: attrs,
      potential: r.potential,
      jerseyNumber: 1 + Math.floor(rng() * 44),
      classYear: r.isTransferPortal ? 'JR' : 'FR',
      college: state.collegeTeams[state.controlledTeamId]?.commonName,
    });
  }

  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const archetypes = ['Two-Way Wing', 'Playmaking Shot Creator', '3-and-D Wing', 'Stretch Four', 'Rim-Protecting Big'];
  const firstPool = ['Caleb', 'Jalen', 'Trey', 'Noah', 'Marcus', 'Devon', 'Bryce', 'Isaiah', 'Aiden', 'Malik', 'Nolan', 'Cameron'];
  const lastPool = ['Brooks', 'Carter', 'Holloway', 'Mercer', 'Mitchell', 'Sterling', 'Fields', 'Coleman', 'Vance', 'Dalton', 'Thornton', 'Simmons'];

  for (const team of Object.values(state.collegeTeams)) {
    let roster = getTeamRosterPlayers(state, team.id);
    let added = 0;
    while (roster.length < 11 && added < 6) {
      const pos = positions[(roster.length + added) % 5];
      const arch = archetypes[(roster.length + added) % archetypes.length];
      const baseOvr = Math.max(64, Math.min(82, Math.round(team.prestige * 0.8 + (rng() * 8 - 4))));
      const attrs = applyArchetype(pos, arch, baseOvr);
      const pid = `ncaa_walkon_${state.seasonYear}_${team.id}_${added}`;
      state.players[pid] = createCanonicalGeneratedPlayer({
        id: pid,
        fullName: `${firstPool[Math.floor(rng() * firstPool.length)]} ${lastPool[Math.floor(rng() * lastPool.length)]}`,
        position: pos,
        age: 18,
        heightInches: pos === 'C' ? 83 : pos === 'PF' ? 81 : pos === 'SF' ? 79 : pos === 'SG' ? 76 : 74,
        weightLbs: pos === 'C' ? 235 : pos === 'PF' ? 220 : 195,
        nationality: 'USA',
        league: 'NCAA',
        teamId: team.id,
        archetype: arch,
        attributes: attrs,
        potential: Math.min(93, baseOvr + 8),
        jerseyNumber: 2 + ((roster.length + added * 3) % 50),
        classYear: 'FR',
        college: team.commonName,
      });
      added++;
      roster = getTeamRosterPlayers(state, team.id);
    }
    state.depthCharts[team.id] = buildDepthChartForTeam(roster);
    syncLineupOverrideFromDepthChart(state, team.id);
  }

  const userFin = state.finances[state.controlledTeamId];
  const userTeam = state.collegeTeams[state.controlledTeamId];
  if (userFin && userTeam) {
    userFin.nilCollectiveBudgetM = Number((0.9 + (userTeam.prestige - 60) * 0.065).toFixed(2));
  }
  state.collegeRecruits = generateCollegeRecruitClass(state.seasonYear + 1, state.controlledTeamId, state.collegeTeams, state.seed);
}

// ---------- INTERNATIONAL CLUB OPERATIONS ----------

export function getIntlLeagueRuleProfile(leagueId: string, leagues: InternationalLeague[]): IntlLeagueRuleProfile {
  const lg = leagues.find((l) => l.id === leagueId);
  const name = lg?.name ?? 'International Pro League';

  if (leagueId.includes('acb') || leagueId.includes('spain')) {
    return {
      leagueId,
      leagueName: name,
      maxForeignPlayers: 5,
      minDomesticPlayers: 4,
      promotionSpots: 0,
      relegationSpots: 2,
      continentalCupEligible: true,
      ruleSummary: 'Liga ACB style: max 5 non-domestic players, 4+ homegrown/domestic required, bottom 2 relegated.',
    };
  }
  if (leagueId.includes('euroleague')) {
    return {
      leagueId,
      leagueName: name,
      maxForeignPlayers: 12,
      minDomesticPlayers: 2,
      promotionSpots: 0,
      relegationSpots: 0,
      continentalCupEligible: true,
      ruleSummary: 'EuroLeague: open multinational registration, top 8 advance to Playoffs & Final Four.',
    };
  }
  if (leagueId.includes('nbl') || leagueId.includes('australia')) {
    return {
      leagueId,
      leagueName: name,
      maxForeignPlayers: 4,
      minDomesticPlayers: 6,
      promotionSpots: 0,
      relegationSpots: 0,
      continentalCupEligible: false,
      ruleSummary: 'NBL style: max 4 import slots, strong domestic core & Next Stars youth pipeline.',
    };
  }
  return {
    leagueId,
    leagueName: name,
    maxForeignPlayers: 6,
    minDomesticPlayers: 4,
    promotionSpots: 1,
    relegationSpots: 1,
    continentalCupEligible: true,
    ruleSummary: 'FIBA domestic pro rules: max 6 foreign imports, 4+ domestic players, continental cup qualification for top finishers.',
  };
}

export function checkIntlRosterCompliance(state: FranchiseState, clubId: string): IntlComplianceReport {
  const club = state.intlClubs[clubId];
  const roster = getTeamRosterPlayers(state, clubId);
  const rules = getIntlLeagueRuleProfile(club?.domesticLeagueId ?? 'euroleague', state.intlLeagues);
  const domesticLabel = (club?.countryName ?? '').toLowerCase();

  let domesticCount = 0;
  let foreignCount = 0;
  for (const p of roster) {
    const nat = p.nationality.toLowerCase();
    if (domesticLabel && (nat.includes(domesticLabel.slice(0, 4)) || domesticLabel.includes(nat.slice(0, 4)))) {
      domesticCount++;
    } else {
      foreignCount++;
    }
  }

  const issues: string[] = [];
  if (foreignCount > rules.maxForeignPlayers) {
    issues.push(`Foreign players (${foreignCount}) exceed league registration limit (${rules.maxForeignPlayers}).`);
  }
  if (domesticCount < rules.minDomesticPlayers && roster.length >= 10) {
    issues.push(`Domestic players (${domesticCount}) below minimum requirement (${rules.minDomesticPlayers}). Promote from Youth Academy or sign domestic talent.`);
  }

  return {
    compliant: issues.length === 0,
    domesticCount,
    foreignCount,
    maxForeignPlayers: rules.maxForeignPlayers,
    minDomesticPlayers: rules.minDomesticPlayers,
    issues,
  };
}

export function executeIntlTransferBuyoutAction(
  state: FranchiseState,
  playerId: string,
  buyoutOfferM: number,
  annualWageM: number,
): { state: FranchiseState; ok: boolean; message: string } {
  const next = structuredClone(state);
  const player = next.players[playerId];
  const myClub = next.intlClubs[next.controlledTeamId];
  const fin = next.finances[next.controlledTeamId];
  if (!player || !myClub || !fin) {
    return { state: next, ok: false, message: 'Player or club not found.' };
  }
  if (player.teamId === next.controlledTeamId) {
    return { state: next, ok: false, message: 'Player is already registered with your club.' };
  }
  if (!next.intlTransferWindowOpen) {
    return { state: next, ok: false, message: 'International transfer window is currently closed.' };
  }

  const pName = playerFullName(player);
  const isFromClub = Boolean(player.teamId && player.teamId !== FREE_AGENT_TEAM_ID);
  const requiredBuyout = isFromClub ? Number(Math.max(0.2, (player.overall - 66) * 0.14).toFixed(2)) : 0;
  if (buyoutOfferM < requiredBuyout * 0.92) {
    return {
      state: next,
      ok: false,
      message: `Selling club declined $${buyoutOfferM.toFixed(2)}M buyout; seeking ~$${requiredBuyout.toFixed(2)}M.`,
    };
  }
  if (buyoutOfferM > fin.transferBudgetM) {
    return {
      state: next,
      ok: false,
      message: `Insufficient transfer budget ($${fin.transferBudgetM.toFixed(2)}M available vs $${buyoutOfferM.toFixed(2)}M buyout).`,
    };
  }

  const prevClubId = isFromClub ? player.teamId : null;
  fin.transferBudgetM = Number((fin.transferBudgetM - buyoutOfferM).toFixed(2));
  fin.cashBalanceM = Number((fin.cashBalanceM - buyoutOfferM).toFixed(2));

  player.teamId = next.controlledTeamId;
  player.league = 'INTL';
  player.contract = {
    teamId: next.controlledTeamId,
    annualSalaryM: Number(Math.max(0.25, annualWageM).toFixed(2)),
    yearsRemaining: 2,
    totalYears: 2,
    type: 'Standard',
    option: 'None',
    isEstimated: true,
  };
  next.freeAgentIds = next.freeAgentIds.filter((id) => id !== player.id);

  for (const cid of [next.controlledTeamId, prevClubId].filter((x): x is string => Boolean(x))) {
    const r = getTeamRosterPlayers(next, cid);
    next.depthCharts[cid] = buildDepthChartForTeam(r);
    syncLineupOverrideFromDepthChart(next, cid);
    syncTeamFinancialPayroll(next, cid);
  }

  const prevName = prevClubId ? next.intlClubs[prevClubId]?.canonicalName ?? prevClubId : 'Free Agency';
  next.transactions.unshift({
    id: `tx_intl_buyout_${Date.now()}_${playerId}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    teamAId: prevClubId ?? FREE_AGENT_TEAM_ID,
    teamBId: next.controlledTeamId,
    teamASentPlayerIds: [playerId],
    teamBSentPlayerIds: [],
    summary: `${myClub.canonicalName} completed $${buyoutOfferM.toFixed(2)}M transfer buyout for ${pName} from ${prevName} ($${annualWageM.toFixed(2)}M/yr).`,
    involvedUser: true,
  });
  next.timeline.unshift({
    id: `tl_intl_${Date.now()}_${playerId}`,
    seasonLabel: next.seasonLabel,
    date: next.currentDate,
    category: 'Signing',
    title: `Signed ${pName} via Transfer Buyout`,
    detail: `Paid $${buyoutOfferM.toFixed(2)}M fee from ${prevName}; 2-year deal at $${annualWageM.toFixed(2)}M/yr.`,
  });

  return {
    state: next,
    ok: true,
    message: `Transfer completed! ${pName} joined ${myClub.canonicalName} for a $${buyoutOfferM.toFixed(2)}M buyout.`,
  };
}

export function promoteIntlAcademyProspectAction(
  state: FranchiseState,
  prospectId: string,
): { state: FranchiseState; ok: boolean; message: string } {
  const next = structuredClone(state);
  const prospect = next.intlAcademyProspects.find((p) => p.id === prospectId && p.clubId === next.controlledTeamId);
  const club = next.intlClubs[next.controlledTeamId];
  if (!prospect || prospect.promoted || !club) {
    return { state: next, ok: false, message: 'Youth academy prospect unavailable.' };
  }

  const rng = createSeededRng(next.seed + prospect.id.length * 41 + next.currentDay);
  const attrs = applyArchetype(prospect.position, prospect.archetype, prospect.overall);
  const newPlayerId = `intl_acad_pro_${next.seasonYear}_${prospect.id}`;

  const promoted = createCanonicalGeneratedPlayer({
    id: newPlayerId,
    fullName: prospect.name,
    position: prospect.position,
    age: prospect.age,
    heightInches: prospect.heightInches,
    weightLbs: prospect.position === 'C' ? 230 : 195,
    nationality: prospect.nationality,
    league: 'INTL',
    teamId: next.controlledTeamId,
    archetype: prospect.archetype,
    attributes: attrs,
    potential: prospect.potential,
    jerseyNumber: 30 + (next.intlAcademyProspects.indexOf(prospect) % 25),
    contract: {
      teamId: next.controlledTeamId,
      annualSalaryM: 0.28,
      yearsRemaining: 3,
      totalYears: 3,
      type: 'Rookie Scale',
      option: 'Team Option',
      isEstimated: true,
    },
  });

  next.players[newPlayerId] = promoted;
  prospect.promoted = true;

  const roster = getTeamRosterPlayers(next, next.controlledTeamId);
  next.depthCharts[next.controlledTeamId] = buildDepthChartForTeam(roster);
  syncLineupOverrideFromDepthChart(next, next.controlledTeamId);
  syncTeamFinancialPayroll(next, next.controlledTeamId);

  next.culture.youthConfidence = Math.min(99, next.culture.youthConfidence + 4);
  next.timeline.unshift({
    id: `tl_acad_${Date.now()}_${prospect.id}`,
    seasonLabel: next.seasonLabel,
    date: next.currentDate,
    category: 'Milestone',
    title: `Promoted Youth Academy Graduate ${prospect.name}`,
    detail: `Age ${prospect.age} homegrown ${prospect.position} promoted to ${club.canonicalName} senior squad.`,
  });

  return {
    state: next,
    ok: true,
    message: `Promoted homegrown youth prospect ${prospect.name} (${promoted.overall} OVR / ${promoted.potential} POT) to the senior roster!`,
  };
}

export function applyIntlOffseasonPromotionRelegation(state: FranchiseState): void {
  const rng = createSeededRng(state.seed + state.seasonYear * 613);
  const club = state.intlClubs[state.controlledTeamId];
  if (!club) return;

  const sameLeague = Object.values(state.intlClubs)
    .filter((c) => c.domesticLeagueId === club.domesticLeagueId)
    .sort(
      (a, b) =>
        b.record.wins - a.record.wins ||
        (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst),
    );

  const rules = getIntlLeagueRuleProfile(club.domesticLeagueId, state.intlLeagues);
  const rank = sameLeague.findIndex((c) => c.id === club.id) + 1;

  if (rules.relegationSpots > 0 && rank > sameLeague.length - rules.relegationSpots) {
    club.prestige = Math.max(45, club.prestige - 6);
    state.ownerPatience = Math.max(15, state.ownerPatience - 18);
    state.news.unshift({
      id: `news_releg_${state.seasonYear}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      category: 'International',
      headline: `${club.canonicalName} finish #${rank} and face relegation pressure`,
      summary: `Board lowered club prestige and demanded an immediate domestic bounce-back next season.`,
      author: 'FIBA Global Desk',
      relatedTeamId: club.id,
      isSimulatedEvent: true,
    });
  } else if (rank <= 2) {
    club.prestige = Math.min(97, club.prestige + 3);
    if (!club.continentalLeagueIds.includes('euroleague')) {
      club.continentalLeagueIds.push('euroleague');
    }
    state.news.unshift({
      id: `news_euroqual_${state.seasonYear}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      category: 'International',
      headline: `${club.canonicalName} secure top-${rank} domestic finish and continental qualification`,
      summary: `Strong domestic campaign elevates club prestige to ${club.prestige} and expands transfer budget.`,
      author: 'FIBA Global Desk',
      relatedTeamId: club.id,
      isSimulatedEvent: true,
    });
  }

  const fin = state.finances[club.id];
  if (fin) {
    fin.transferBudgetM = Number(Math.max(1.2, fin.transferBudgetM + 1.5 + (club.prestige - 65) * 0.08).toFixed(2));
  }
  state.intlAcademyProspects = [
    ...state.intlAcademyProspects.filter((p) => !p.promoted),
    ...generateIntlAcademyProspects(club.id, club.countryName, state.seed + state.seasonYear * 613).slice(0, 3),
  ];
  state.intlTransferWindowOpen = true;
}
