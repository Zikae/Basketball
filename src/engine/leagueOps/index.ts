import { FranchiseState } from '../../types/franchise';
import { LeagueOperationsState } from '../../types/leagueOps';
import {
  applyAnnualCapGrowth,
  calculateTeamSalaryLedger,
  ensureBaseLeagueOperationsState,
  getContractSalaryForSeason,
  invalidateTeamLedgerCache,
  roundMoney,
} from './financialEngine';
import { ensureFrontOfficeProfiles, refreshLeagueStrategiesAndJobSecurity } from './frontOfficeAI';
import { generateOffseasonSummaryReport, refreshFreeAgentMarket } from './freeAgencyEngine';
import { resolveContractOptionAction } from './contractEngine';
import { processLeagueWaiverWire } from './tradeAndRosterEngine';
import { isFreeAgentPlayer } from '../franchise/franchiseHelpers';

/**
 * Unified Part 12 League Operations bootstrapper:
 * Ensures financial config, structured player contracts, contract history,
 * dead cap schedules, and all 30 team Front-Office GM/Owner profiles exist.
 */
export function ensureLeagueOperationsState(state: FranchiseState): LeagueOperationsState {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  return ops;
}

/**
 * Synchronizes structured annual salary schedules, resolves pending AI options,
 * applies annual cap growth, clears expired waivers, updates 30-team strategies
 * and GM job security, and produces an Offseason Summary Report during season rollover.
 */
export function syncLeagueOperationsForNewSeason(state: FranchiseState): void {
  const ops = ensureLeagueOperationsState(state);

  // Resolve any lingering waiver wire entries before new season begins
  processLeagueWaiverWire(state, true);

  // Apply annual league salary cap / tax / apron growth
  applyAnnualCapGrowth(state, state.seasonYear);

  // Sync structured annualSalariesM schedules to the new seasonYear & resolve AI options
  for (const player of Object.values(state.players)) {
    if (player.league !== 'NBA' || isFreeAgentPlayer(player) || !player.contract) continue;
    const c = player.contract;
    const slot = getContractSalaryForSeason(c, state.seasonYear, state.seasonYear);

    // If this season is an option year for an AI team, make an intelligent Exercise/Decline decision
    if (
      player.teamId !== state.controlledTeamId &&
      c.yearsRemaining === 1 &&
      (c.option === 'Player Option' || c.option === 'Team Option')
    ) {
      const marketEst = Math.max(2, (player.overall - 68) * 1.9);
      const shouldExercise =
        c.option === 'Player Option'
          ? c.annualSalaryM >= marketEst * 0.92
          : c.annualSalaryM <= marketEst * 1.15;
      resolveContractOptionAction(state, player.id, shouldExercise ? 'Exercise' : 'Decline');
      continue;
    }

    if (slot.salaryM > 0) {
      c.annualSalaryM = roundMoney(slot.salaryM);
      if (c.annualSalariesM) {
        c.annualSalariesM = c.annualSalariesM.filter((y) => y.seasonYear >= state.seasonYear);
        c.guaranteedM = roundMoney(c.annualSalariesM.reduce((s, y) => s + y.guaranteedM, 0));
        c.nonGuaranteedM = roundMoney(c.annualSalariesM.reduce((s, y) => s + y.nonGuaranteedM, 0));
      }
    }
    c.status =
      c.yearsRemaining === 1 && c.option !== 'None'
        ? 'Option Pending'
        : c.yearsRemaining === 1
          ? 'Expiring'
          : 'Active';
    c.extensionEligible =
      c.type !== 'Two-Way' && ((c.type === 'Rookie Scale' && c.yearsRemaining <= 2) || (c.yearsRemaining <= 2 && c.totalYears >= 2));
  }

  // Ensure every NBA team has future draft picks generated up to seasonYear + 5
  const targetMaxYear = state.seasonYear + 5;
  for (const teamId of Object.keys(state.nbaTeams)) {
    for (let yr = state.seasonYear; yr <= targetMaxYear; yr++) {
      for (const round of [1, 2] as const) {
        const exists = state.draftPicks.some(
          (pk) => pk.year === yr && pk.round === round && pk.originalTeamId === teamId
        );
        if (!exists) {
          state.draftPicks.push({
            id: `pk_${yr}_r${round}_${teamId}`,
            year: yr,
            round,
            originalTeamId: teamId,
            ownerTeamId: teamId,
            protection: 'Unprotected',
            isSwap: false,
          });
        }
      }
    }
  }

  ops.offseasonPhase = null;
  ops.completedOffseasonPhases = [];
  refreshFreeAgentMarket(state);
  refreshLeagueStrategiesAndJobSecurity(state, true);
  generateOffseasonSummaryReport(state);
  invalidateTeamLedgerCache(state);
  for (const tid of Object.keys(state.nbaTeams)) {
    calculateTeamSalaryLedger(state, tid);
  }
}

export * from './financialEngine';
export * from './contractEngine';
export * from './freeAgencyEngine';
export * from './tradeAndRosterEngine';
export * from './frontOfficeAI';
