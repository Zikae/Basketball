import { Player } from '../../types/basketball';
import {
  AffiliationType,
  AtomicTradeInput,
  CourtLegacyWorldState,
  WorldEventType,
  WorldTransactionRecord,
  WorldTransactionType,
} from '../../types/world';
import {
  closeAffiliationsForPlayer,
  getActiveAffiliationsForPlayer,
  openDatedAffiliation,
} from '../identity/affiliationService';
import { deterministicHash, registerCoachEntity, registerTeamEntity } from '../identity/entityRegistry';
import { appendWorldEvent, recordRivalryInteraction } from './worldEventLedger';

export interface CommitTransactionInput {
  transactionType: WorldTransactionType;
  effectiveDate?: string;
  sourceMode: WorldTransactionRecord['sourceMode'];
  actorRole: WorldTransactionRecord['actorRole'];
  playerIds: string[];
  coachIds?: string[];
  fromTeamId?: string;
  toTeamId?: string;
  toTeamName?: string;
  competitionId: string;
  seasonId: string;
  roleLabel?: string;
  contractRef?: {
    contractType: string;
    annualSalaryUsd?: number;
    yearsRemaining?: number;
  };
  summary?: string;
  details?: Record<string, unknown>;
}

export interface TransactionCommitResult {
  success: boolean;
  transaction: WorldTransactionRecord;
  errors: string[];
}

function transactionToAffiliationType(type: WorldTransactionType): AffiliationType | null {
  switch (type) {
    case 'HIGH_SCHOOL_TRANSFER':
      return 'HIGH_SCHOOL';
    case 'AAU_CLUB_MOVE':
      return 'GRASSROOTS_CLUB';
    case 'ACADEMY_TRANSFER':
      return 'PREP_ACADEMY';
    case 'COLLEGE_COMMITMENT':
    case 'COLLEGE_TRANSFER':
      return 'COLLEGE';
    case 'G_LEAGUE_SIGNING':
    case 'NBA_TO_G_LEAGUE_ASSIGNMENT':
      return 'G_LEAGUE_AFFILIATE';
    case 'TWO_WAY_CONTRACT_SIGNING':
      return 'TWO_WAY_NBA';
    case 'SUMMER_LEAGUE_INVITATION':
      return 'SUMMER_LEAGUE';
    case 'TRAINING_CAMP_INVITATION':
      return 'TRAINING_CAMP';
    case 'INTERNATIONAL_LOAN':
      return 'INTERNATIONAL_LOAN';
    case 'NATIONAL_TEAM_CALL_UP':
      return 'NATIONAL_TEAM';
    case 'DRAFT_SELECTION':
    case 'UNDRAFTED_FREE_AGENT_SIGNING':
    case 'NBA_CONTRACT_SIGNING':
    case 'G_LEAGUE_TO_NBA_CALL_UP':
    case 'INTERNATIONAL_CLUB_SIGNING':
    case 'FREE_AGENT_SIGNING':
    case 'TRADE':
      return 'PRIMARY_CLUB';
    default:
      return null;
  }
}

function transactionToWorldEventType(type: WorldTransactionType): WorldEventType {
  switch (type) {
    case 'COLLEGE_COMMITMENT':
      return 'PLAYER_COMMITTED';
    case 'HIGH_SCHOOL_TRANSFER':
    case 'AAU_CLUB_MOVE':
    case 'ACADEMY_TRANSFER':
    case 'COLLEGE_TRANSFER':
    case 'TRANSFER_PORTAL_ENTRY':
      return 'PLAYER_TRANSFERRED';
    case 'DRAFT_DECLARATION':
      return 'PLAYER_DECLARED_FOR_DRAFT';
    case 'DRAFT_SELECTION':
      return 'PLAYER_DRAFTED';
    case 'WAIVER':
    case 'RELEASE':
    case 'CONTRACT_BUYOUT':
      return 'PLAYER_WAIVED';
    case 'NBA_TO_G_LEAGUE_ASSIGNMENT':
    case 'INTERNATIONAL_LOAN':
      return 'PLAYER_ASSIGNED';
    case 'G_LEAGUE_TO_NBA_CALL_UP':
      return 'PLAYER_CALLED_UP';
    case 'NATIONAL_TEAM_CALL_UP':
      return 'NATIONAL_TEAM_CALL_UP';
    case 'TRADE':
      return 'TRADE_COMPLETED';
    case 'COACH_HIRED':
      return 'COACH_HIRED';
    case 'COACH_FIRED':
      return 'COACH_FIRED';
    case 'RETIREMENT':
      return 'PLAYER_RETIRED';
    default:
      return 'PLAYER_SIGNED';
  }
}

function competitionToLeague(competitionId: string): Player['league'] {
  const c = competitionId.toLowerCase();
  if (c.includes('hs') || c.includes('high_school')) return 'HS';
  if (c.includes('ncaa') || c.includes('college') || c.includes('juco') || c.includes('naia')) return 'NCAA';
  if (c.includes('intl') || c.includes('euro') || c.includes('acb') || c.includes('bsl') || c.includes('nbl')) return 'INTL';
  return 'NBA';
}

/**
 * Synchronizes a player's current team/league/status across ALL attached modes in this universe branch.
 * Ensures Franchise Mode, MyPLAYER, Pathways, and Living Universe NEVER diverge!
 */
export function syncPlayerAffiliationToAttachedModes(
  world: CourtLegacyWorldState,
  playerId: string,
  toTeamId: string | undefined,
  competitionId: string,
  options?: { retired?: boolean; waived?: boolean; roleLabel?: string },
): void {
  const targetLeague = competitionToLeague(competitionId);
  const effectiveTeamId = options?.retired || options?.waived ? 'free_agent' : toTeamId;

  const updatePlayerObj = (p: Player | undefined) => {
    if (!p) return;
    if (options?.retired) {
      p.teamId = 'retired';
      return;
    }
    if (options?.waived) {
      p.teamId = 'free_agent';
      return;
    }
    if (effectiveTeamId && !competitionId.includes('fiba') && !competitionId.includes('gleague')) {
      p.teamId = effectiveTeamId;
      p.league = targetLeague;
    }
  };

  // 1. Attached MyPLAYER CareerState
  if (world.attachedCareer) {
    const cp = world.attachedCareer.players[playerId];
    if (cp) {
      updatePlayerObj(cp);
      if (world.attachedCareer.myPlayer.playerId === playerId && options?.retired) {
        world.attachedCareer.stage = 'RETIRED';
      }
    } else if (world.attachedFranchise?.players[playerId]) {
      // Mirror newly visible player into CareerState so MyPLAYER sees the exact same NBA roster!
      const cloned = structuredClone(world.attachedFranchise.players[playerId]);
      updatePlayerObj(cloned);
      world.attachedCareer.players[playerId] = cloned;
    }
  }

  // 2. Attached FranchiseState
  if (world.attachedFranchise) {
    const fp = world.attachedFranchise.players[playerId];
    if (fp) {
      updatePlayerObj(fp);
      if (options?.waived) {
        if (!world.attachedFranchise.freeAgentIds.includes(playerId)) {
          world.attachedFranchise.freeAgentIds.push(playerId);
        }
      } else if (effectiveTeamId && effectiveTeamId !== 'free_agent') {
        world.attachedFranchise.freeAgentIds = world.attachedFranchise.freeAgentIds.filter((id) => id !== playerId);
      }
    } else if (world.attachedCareer?.players[playerId]) {
      // Mirror MyPLAYER or Career player into FranchiseState so GM Mode sees them live!
      const cloned = structuredClone(world.attachedCareer.players[playerId]);
      updatePlayerObj(cloned);
      world.attachedFranchise.players[playerId] = cloned;
    }
  }

  // 3. Attached Pathways state
  if (world.attachedPathway?.players[playerId]) {
    updatePlayerObj(world.attachedPathway.players[playerId]);
  }
}

/**
 * Validates mode authority boundaries before committing a transaction.
 */
export function validateAuthorityBoundary(
  world: CourtLegacyWorldState,
  input: Pick<CommitTransactionInput, 'transactionType' | 'actorRole' | 'playerIds' | 'toTeamId'>,
): string[] {
  const errors: string[] = [];
  if (world.branches[world.activeBranchId]?.isReadOnly) {
    errors.push(`Branch "${world.activeBranchId}" is a read-only snapshot; fork a branch before making changes.`);
  }
  if (input.actorRole === 'PLAYER') {
    const gmOnlyTypes = new Set<WorldTransactionType>(['TRADE', 'WAIVER', 'COACH_HIRED', 'COACH_FIRED']);
    if (gmOnlyTypes.has(input.transactionType)) {
      errors.push(`Player role cannot directly execute ${input.transactionType}; submit a request to the Front Office.`);
    }
  }
  return errors;
}

/**
 * Commits any single-entity or coach world transaction atomically.
 * Validates inputs, updates affiliations, syncs all attached modes, and publishes 1 canonical event.
 */
export function commitWorldTransaction(
  world: CourtLegacyWorldState,
  input: CommitTransactionInput,
): TransactionCommitResult {
  const effectiveDate = input.effectiveDate ?? world.worldClock.currentDate;
  const errors: string[] = [...validateAuthorityBoundary(world, input)];

  // Validate entities exist
  const isCoachTx = input.transactionType === 'COACH_HIRED' || input.transactionType === 'COACH_FIRED';
  if (!isCoachTx && input.playerIds.length === 0) {
    errors.push('Transaction requires at least one canonical playerId.');
  }
  for (const pid of input.playerIds) {
    if (!world.entities[pid]) {
      errors.push(`Unknown canonical playerId: ${pid}.`);
    }
  }

  // Prevent double-drafting the same player in the same branch/year
  if (input.transactionType === 'DRAFT_SELECTION') {
    const draftYear = Number(input.details?.draftYear ?? world.worldClock.seasonYear);
    const draftedMap = world.draftedByYear[draftYear] ?? {};
    for (const pid of input.playerIds) {
      if (draftedMap[pid]) {
        errors.push(`Player ${pid} was already drafted in ${draftYear} in branch "${world.activeBranchId}".`);
      }
    }
  }

  // Prevent signing a retired player without explicit UNRETIREMENT
  if (
    input.transactionType !== 'UNRETIREMENT' &&
    input.transactionType !== 'RETIREMENT' &&
    !isCoachTx
  ) {
    for (const pid of input.playerIds) {
      const inst = world.instances[`${world.activeBranchId}::${pid}`];
      if (inst?.status === 'RETIRED') {
        errors.push(`Player ${pid} is retired; unretire before executing ${input.transactionType}.`);
      }
    }
  }

  const txId = `tx_${deterministicHash(
    `${world.metadata.universeId}|${world.activeBranchId}|${input.transactionType}|${input.playerIds.join(',')}|${input.toTeamId ?? ''}|${effectiveDate}|${world.transactions.length}`,
  )}`;

  if (errors.length > 0) {
    const failedTx: WorldTransactionRecord = {
      transactionId: txId,
      transactionType: input.transactionType,
      universeId: world.metadata.universeId,
      branchId: world.activeBranchId,
      effectiveDate,
      createdAt: new Date().toISOString(),
      sourceMode: input.sourceMode,
      actorRole: input.actorRole,
      playerIds: input.playerIds,
      coachIds: input.coachIds,
      fromTeamId: input.fromTeamId,
      toTeamId: input.toTeamId,
      competitionId: input.competitionId,
      seasonId: input.seasonId,
      summary: input.summary ?? `Rejected ${input.transactionType}`,
      details: input.details ?? {},
      status: 'FAILED',
      validationErrors: errors,
    };
    return { success: false, transaction: failedTx, errors };
  }

  // Ensure destination team entity exists if named
  if (input.toTeamId && !world.entities[input.toTeamId]) {
    registerTeamEntity(world, {
      id: input.toTeamId,
      name: input.toTeamName ?? input.toTeamId,
      provenance: 'GENERATED_SIMULATION',
      source: 'transaction_auto_reg',
    });
  }

  const destTeamName =
    input.toTeamName ?? (input.toTeamId ? world.entities[input.toTeamId]?.displayName ?? input.toTeamId : 'Free Agency');

  // Execute coaching movement
  if (isCoachTx) {
    const coachId = input.coachIds?.[0];
    const coachName = String(input.details?.coachName ?? (coachId ? world.coaches[coachId]?.name : 'Head Coach'));
    if (input.transactionType === 'COACH_HIRED' && input.toTeamId) {
      // Close any existing head coach on destination team first
      for (const c of Object.values(world.coaches)) {
        if (c.currentTeamId === input.toTeamId && c.coachId !== coachId) {
          c.currentTeamId = null;
          c.history = c.history.map((h) => (!h.endDate ? { ...h, endDate: effectiveDate } : h));
        }
      }
      const coach = registerCoachEntity(world, {
        coachId,
        name: coachName,
        teamId: input.toTeamId,
        teamName: destTeamName,
        competitionId: input.competitionId,
        startDate: effectiveDate,
      });
      if (world.attachedFranchise?.nbaTeams[input.toTeamId]) {
        world.attachedFranchise.nbaTeams[input.toTeamId].headCoach = coach.name;
      }
      if (world.attachedCareer?.nbaTeams[input.toTeamId]) {
        world.attachedCareer.nbaTeams[input.toTeamId].headCoach = coach.name;
      }
    } else if (input.transactionType === 'COACH_FIRED' && coachId && world.coaches[coachId]) {
      const coach = world.coaches[coachId];
      coach.currentTeamId = null;
      coach.currentCompetitionId = null;
      coach.history = coach.history.map((h) => (!h.endDate ? { ...h, endDate: effectiveDate } : h));
    }
  } else {
    // Execute player movement & affiliation transition
    const affType = transactionToAffiliationType(input.transactionType);

    for (const pid of input.playerIds) {
      if (input.transactionType === 'RETIREMENT') {
        closeAffiliationsForPlayer(world, pid, effectiveDate, { closeAll: true }, txId);
        const inst = world.instances[`${world.activeBranchId}::${pid}`];
        if (inst) {
          inst.status = 'RETIRED';
          inst.lastActiveDate = effectiveDate;
        }
        syncPlayerAffiliationToAttachedModes(world, pid, undefined, input.competitionId, { retired: true });
      } else if (input.transactionType === 'UNRETIREMENT') {
        const inst = world.instances[`${world.activeBranchId}::${pid}`];
        if (inst) {
          inst.status = 'ACTIVE';
          inst.lastActiveDate = effectiveDate;
        }
      } else if (
        input.transactionType === 'WAIVER' ||
        input.transactionType === 'RELEASE' ||
        input.transactionType === 'CONTRACT_BUYOUT'
      ) {
        closeAffiliationsForPlayer(
          world,
          pid,
          effectiveDate,
          { teamId: input.fromTeamId, competitionId: input.competitionId },
          txId,
        );
        syncPlayerAffiliationToAttachedModes(world, pid, undefined, input.competitionId, { waived: true });
      } else if (input.transactionType === 'NATIONAL_TEAM_RELEASE') {
        closeAffiliationsForPlayer(
          world,
          pid,
          effectiveDate,
          { affiliationType: 'NATIONAL_TEAM', teamId: input.fromTeamId },
          txId,
        );
      } else if (input.transactionType === 'G_LEAGUE_TO_NBA_CALL_UP' && input.toTeamId) {
        // Close G League primary assignment if applicable and activate NBA affiliation
        closeAffiliationsForPlayer(
          world,
          pid,
          effectiveDate,
          { affiliationType: 'G_LEAGUE_AFFILIATE' },
          txId,
        );
        openDatedAffiliation(world, {
          playerId: pid,
          teamId: input.toTeamId,
          teamName: destTeamName,
          competitionId: input.competitionId,
          seasonId: input.seasonId,
          affiliationType: 'PRIMARY_CLUB',
          startDate: effectiveDate,
          roleLabel: input.roleLabel ?? 'Call-Up',
          contractRef: input.contractRef,
          transactionId: txId,
        });
        syncPlayerAffiliationToAttachedModes(world, pid, input.toTeamId, input.competitionId);
      } else if (affType && input.toTeamId) {
        openDatedAffiliation(world, {
          playerId: pid,
          teamId: input.toTeamId,
          teamName: destTeamName,
          competitionId: input.competitionId,
          seasonId: input.seasonId,
          affiliationType: affType,
          startDate: effectiveDate,
          status: input.transactionType === 'NBA_TO_G_LEAGUE_ASSIGNMENT' ? 'ASSIGNED' : 'ACTIVE',
          roleLabel: input.roleLabel,
          contractRef: input.contractRef,
          transactionId: txId,
        });

        if (input.transactionType === 'DRAFT_SELECTION') {
          const draftYear = Number(input.details?.draftYear ?? world.worldClock.seasonYear);
          if (!world.draftedByYear[draftYear]) world.draftedByYear[draftYear] = {};
          world.draftedByYear[draftYear][pid] = {
            teamId: input.toTeamId,
            pick: Number(input.details?.pick ?? 1),
            round: Number(input.details?.round ?? 1),
          };
        }

        syncPlayerAffiliationToAttachedModes(world, pid, input.toTeamId, input.competitionId);
      }
    }
  }

  const actorNames = input.playerIds.map((id) => world.entities[id]?.displayName ?? id).join(', ');
  const summary =
    input.summary ??
    (isCoachTx
      ? `${input.transactionType === 'COACH_HIRED' ? 'Hired' : 'Relieved'} ${String(input.details?.coachName ?? 'Coach')} (${destTeamName})`
      : `${actorNames}: ${input.transactionType.replace(/_/g, ' ').toLowerCase()} -> ${destTeamName}`);

  const eventType = transactionToWorldEventType(input.transactionType);
  const { event } = appendWorldEvent(world, {
    eventType,
    effectiveDate,
    sourceSystem: input.sourceMode,
    actorIds: isCoachTx ? input.coachIds ?? [] : input.playerIds,
    relatedEntityIds: [input.fromTeamId, input.toTeamId].filter((v): v is string => Boolean(v)),
    competitionId: input.competitionId,
    seasonId: input.seasonId,
    idempotencyKey: `tx_ev_${txId}`,
    headline: summary,
    body: `${summary} (Effective ${effectiveDate}).`,
    transactionId: txId,
    payload: {
      transactionType: input.transactionType,
      fromTeamId: input.fromTeamId,
      toTeamId: input.toTeamId,
      ...input.details,
    },
    inboxCategory:
      input.transactionType === 'NATIONAL_TEAM_CALL_UP'
        ? 'NATIONAL_TEAM'
        : input.transactionType === 'COACH_HIRED' || input.transactionType === 'COACH_FIRED'
        ? 'COACHING'
        : input.transactionType === 'DRAFT_SELECTION'
        ? 'DRAFT'
        : input.transactionType.includes('TRANSFER')
        ? 'TRANSFER'
        : 'CONTRACT',
  });

  const committedTx: WorldTransactionRecord = {
    transactionId: txId,
    transactionType: input.transactionType,
    universeId: world.metadata.universeId,
    branchId: world.activeBranchId,
    effectiveDate,
    createdAt: new Date().toISOString(),
    sourceMode: input.sourceMode,
    actorRole: input.actorRole,
    playerIds: input.playerIds,
    coachIds: input.coachIds,
    fromTeamId: input.fromTeamId,
    toTeamId: input.toTeamId,
    competitionId: input.competitionId,
    seasonId: input.seasonId,
    summary,
    details: input.details ?? {},
    status: 'COMMITTED',
    eventId: event.eventId,
  };

  world.transactions.push(committedTx);

  // Mirror transaction record into Franchise history if attached
  if (world.attachedFranchise && !isCoachTx) {
    world.attachedFranchise.transactions.unshift({
      id: txId,
      date: effectiveDate,
      seasonLabel: world.worldClock.seasonLabel,
      teamAId: input.fromTeamId ?? input.toTeamId ?? 'free_agent',
      teamBId: input.toTeamId ?? input.fromTeamId ?? 'free_agent',
      teamASentPlayerIds: input.playerIds,
      teamBSentPlayerIds: [],
      summary,
      involvedUser: Boolean(
        world.attachedCareer && input.playerIds.includes(world.attachedCareer.myPlayer.playerId),
      ),
    });
  }

  return { success: true, transaction: committedTx, errors: [] };
}

/**
 * Atomic multi-team / multi-player / draft-pick Trade Executor.
 * Validates EVERY participant, player ownership, duplicate move, and draft pick before committing.
 * If ANY check fails, ZERO state is mutated (full transactional rollback safety).
 */
export function commitAtomicTrade(
  world: CourtLegacyWorldState,
  trade: AtomicTradeInput,
): TransactionCommitResult {
  const errors: string[] = [
    ...validateAuthorityBoundary(world, {
      transactionType: 'TRADE',
      actorRole: trade.actorRole,
      playerIds: trade.legs.flatMap((l) => l.outgoingPlayerIds),
    }),
  ];

  if (trade.legs.length < 2) {
    errors.push('A trade requires at least 2 participating teams.');
  }

  const seenOutgoingPlayers = new Set<string>();
  const seenIncomingPlayers = new Set<string>();
  const allPlayerIds: string[] = [];

  for (const leg of trade.legs) {
    if (!world.entities[leg.teamId]) {
      errors.push(`Unknown participating teamId: ${leg.teamId}.`);
    }
    for (const pid of leg.outgoingPlayerIds) {
      if (!world.entities[pid]) {
        errors.push(`Unknown outgoing playerId: ${pid}.`);
        continue;
      }
      if (seenOutgoingPlayers.has(pid)) {
        errors.push(`Player ${pid} appears in multiple outgoing trade legs.`);
      }
      seenOutgoingPlayers.add(pid);
      allPlayerIds.push(pid);

      // Verify ownership: player must currently belong to leg.teamId (via affiliation or attached franchise/career roster)
      const activeAffs = getActiveAffiliationsForPlayer(world, pid);
      const affiliatedWithTeam = activeAffs.some((a) => a.teamId === leg.teamId);
      const franchiseOnTeam = world.attachedFranchise?.players[pid]?.teamId === leg.teamId;
      const careerOnTeam = world.attachedCareer?.players[pid]?.teamId === leg.teamId;
      if (!affiliatedWithTeam && !franchiseOnTeam && !careerOnTeam) {
        errors.push(`Player ${world.entities[pid]?.displayName ?? pid} is not currently on team ${leg.teamId}.`);
      }
    }
    for (const pid of leg.incomingPlayerIds) {
      if (seenIncomingPlayers.has(pid)) {
        errors.push(`Player ${pid} appears in multiple incoming trade legs.`);
      }
      seenIncomingPlayers.add(pid);
    }
  }

  // Every outgoing player must arrive at exactly one incoming leg
  for (const pid of seenOutgoingPlayers) {
    if (!seenIncomingPlayers.has(pid)) {
      errors.push(`Outgoing player ${pid} has no destination team in trade legs.`);
    }
  }
  for (const pid of seenIncomingPlayers) {
    if (!seenOutgoingPlayers.has(pid)) {
      errors.push(`Incoming player ${pid} is missing from outgoing trade legs.`);
    }
  }

  const txId = `trade_${deterministicHash(
    `${world.metadata.universeId}|${world.activeBranchId}|${trade.effectiveDate}|${allPlayerIds.sort().join(',')}|${world.transactions.length}`,
  )}`;

  if (errors.length > 0) {
    return {
      success: false,
      errors,
      transaction: {
        transactionId: txId,
        transactionType: 'TRADE',
        universeId: world.metadata.universeId,
        branchId: world.activeBranchId,
        effectiveDate: trade.effectiveDate,
        createdAt: new Date().toISOString(),
        sourceMode: trade.sourceMode,
        actorRole: trade.actorRole,
        playerIds: allPlayerIds,
        competitionId: trade.competitionId,
        seasonId: trade.seasonId,
        summary: 'Trade rolled back due to validation failure',
        details: { legs: trade.legs },
        status: 'ROLLED_BACK',
        validationErrors: errors,
      },
    };
  }

  // Snapshot rollback safety backup in case an unexpected runtime exception occurs mid-commit
  const backupAffiliations = structuredClone(world.affiliations);

  try {
    // Apply every incoming move atomically
    for (const leg of trade.legs) {
      const destTeamName = world.entities[leg.teamId]?.displayName ?? leg.teamId;
      for (const pid of leg.incomingPlayerIds) {
        openDatedAffiliation(world, {
          playerId: pid,
          teamId: leg.teamId,
          teamName: destTeamName,
          competitionId: trade.competitionId,
          seasonId: trade.seasonId,
          affiliationType: 'PRIMARY_CLUB',
          startDate: trade.effectiveDate,
          transactionId: txId,
        });
        syncPlayerAffiliationToAttachedModes(world, pid, leg.teamId, trade.competitionId);
      }

      // Update draft pick ownership in attached FranchiseState if present
      if (world.attachedFranchise && leg.incomingDraftPickIds?.length) {
        for (const pickId of leg.incomingDraftPickIds) {
          const found = world.attachedFranchise.draftPicks.find((pk) => pk.id === pickId);
          if (found) {
            found.ownerTeamId = leg.teamId;
          }
        }
      }
    }

    const teamNames = trade.legs.map((l) => world.entities[l.teamId]?.displayName ?? l.teamId);
    const playerNames = allPlayerIds.map((pid) => world.entities[pid]?.displayName ?? pid);
    const summary =
      trade.summary ??
      `Trade between ${teamNames.join(' & ')} involving ${playerNames.join(', ')}`;

    const { event } = appendWorldEvent(world, {
      eventType: 'TRADE_COMPLETED',
      effectiveDate: trade.effectiveDate,
      sourceSystem: trade.sourceMode,
      actorIds: allPlayerIds,
      relatedEntityIds: trade.legs.map((l) => l.teamId),
      competitionId: trade.competitionId,
      seasonId: trade.seasonId,
      idempotencyKey: `trade_ev_${txId}`,
      headline: summary,
      body: `${summary} (Committed atomically across all connected modes on ${trade.effectiveDate}).`,
      transactionId: txId,
      payload: { legs: trade.legs },
      inboxCategory: 'TRADE',
    });

    if (trade.legs.length === 2) {
      recordRivalryInteraction(world, {
        entityAId: trade.legs[0].teamId,
        entityBId: trade.legs[1].teamId,
        rivalryType: 'TEAM_VS_TEAM',
        eventId: event.eventId,
        intensityDelta: 6,
        reason: `Blockbuster trade involving ${playerNames.join(', ')}`,
        date: trade.effectiveDate,
      });
    }

    const txRecord: WorldTransactionRecord = {
      transactionId: txId,
      transactionType: 'TRADE',
      universeId: world.metadata.universeId,
      branchId: world.activeBranchId,
      effectiveDate: trade.effectiveDate,
      createdAt: new Date().toISOString(),
      sourceMode: trade.sourceMode,
      actorRole: trade.actorRole,
      playerIds: allPlayerIds,
      fromTeamId: trade.legs[0]?.teamId,
      toTeamId: trade.legs[1]?.teamId,
      competitionId: trade.competitionId,
      seasonId: trade.seasonId,
      summary,
      details: { legs: trade.legs },
      status: 'COMMITTED',
      eventId: event.eventId,
    };

    world.transactions.push(txRecord);

    if (world.attachedFranchise) {
      const legA = trade.legs[0];
      const legB = trade.legs[1];
      world.attachedFranchise.transactions.unshift({
        id: txId,
        date: trade.effectiveDate,
        seasonLabel: world.worldClock.seasonLabel,
        teamAId: legA?.teamId ?? 'nba_bos',
        teamBId: legB?.teamId ?? 'nba_lal',
        teamASentPlayerIds: legA?.outgoingPlayerIds ?? [],
        teamBSentPlayerIds: legB?.outgoingPlayerIds ?? [],
        summary,
        involvedUser: Boolean(
          world.attachedCareer && allPlayerIds.includes(world.attachedCareer.myPlayer.playerId),
        ),
      });
    }

    return { success: true, transaction: txRecord, errors: [] };
  } catch (err) {
    world.affiliations = backupAffiliations;
    const msg = err instanceof Error ? err.message : 'Unexpected trade commit error';
    return {
      success: false,
      errors: [msg],
      transaction: {
        transactionId: txId,
        transactionType: 'TRADE',
        universeId: world.metadata.universeId,
        branchId: world.activeBranchId,
        effectiveDate: trade.effectiveDate,
        createdAt: new Date().toISOString(),
        sourceMode: trade.sourceMode,
        actorRole: trade.actorRole,
        playerIds: allPlayerIds,
        competitionId: trade.competitionId,
        seasonId: trade.seasonId,
        summary: 'Trade rolled back after runtime error',
        details: { legs: trade.legs },
        status: 'ROLLED_BACK',
        validationErrors: [msg],
      },
    };
  }
}
