import { buildCanonicalCompetitionRegistry } from '../../data/canonicalRegistry';
import {
  CourtLegacyWorldState,
  GlobalPlayerProfileView,
  GlobalTeamProfileView,
  UnifiedWorldSearchResult,
} from '../../types/world';
import {
  derivePlayerAvailability,
  getActiveAffiliationsForPlayer,
  getActiveRosterAffiliationsForTeam,
  getAllAffiliationsForPlayer,
} from '../identity/affiliationService';
import { getEntityInstance, normalizeUnicodeName } from '../identity/entityRegistry';
import { buildCareerDocumentaryChapters } from './worldEventLedger';

export function queryGlobalPlayerProfile(
  world: CourtLegacyWorldState,
  playerId: string,
): GlobalPlayerProfileView | null {
  const identity = world.entities[playerId];
  if (!identity || identity.entityType !== 'PLAYER') return null;

  const instance = getEntityInstance(world, playerId);
  const allAffs = getAllAffiliationsForPlayer(world, playerId);
  const currentAffiliations = getActiveAffiliationsForPlayer(world, playerId);
  const historicalAffiliations = allAffs.filter((a) => a.status === 'ENDED');

  const compIds = new Set<string>(allAffs.map((a) => a.competitionId));
  if (compIds.size === 0) compIds.add('comp_nba_2025_26');
  const availabilityByCompetition = Array.from(compIds).map((cid) =>
    derivePlayerAvailability(world, playerId, cid, world.worldClock.currentDate),
  );

  const playerInjuries = world.injuries.filter((i) => i.playerId === playerId);
  const activeInjuries = playerInjuries.filter((i) => i.status !== 'CLEARED');
  const livePlayerSnapshot =
    world.attachedCareer?.players[playerId] ??
    world.attachedFranchise?.players[playerId] ??
    world.attachedPathway?.players[playerId] ??
    null;

  const statsByCompetition = Object.values(world.competitionStats).filter(
    (s) => s.playerId === playerId,
  );

  // Aggregate strictly per competitionId (NEVER mix NBA + NCAA + EuroLeague + G League!)
  const grouped = new Map<
    string,
    {
      competitionId: string;
      competitionName: string;
      seasons: Set<string>;
      gp: number;
      pts: number;
      reb: number;
      ast: number;
    }
  >();

  for (const s of statsByCompetition) {
    const existing = grouped.get(s.competitionId) ?? {
      competitionId: s.competitionId,
      competitionName: s.competitionName,
      seasons: new Set<string>(),
      gp: 0,
      pts: 0,
      reb: 0,
      ast: 0,
    };
    existing.seasons.add(s.seasonId);
    existing.gp += s.gamesPlayed;
    existing.pts += s.points;
    existing.reb += s.rebounds;
    existing.ast += s.assists;
    grouped.set(s.competitionId, existing);
  }

  const careerTotalsByCompetition = Array.from(grouped.values()).map((g) => ({
    competitionId: g.competitionId,
    competitionName: g.competitionName,
    seasons: g.seasons.size,
    gamesPlayed: g.gp,
    points: g.pts,
    rebounds: g.reb,
    assists: g.ast,
    ppg: g.gp > 0 ? Number((g.pts / g.gp).toFixed(1)) : 0,
    rpg: g.gp > 0 ? Number((g.reb / g.gp).toFixed(1)) : 0,
    apg: g.gp > 0 ? Number((g.ast / g.gp).toFixed(1)) : 0,
  }));

  const transactions = world.transactions.filter((tx) => tx.playerIds.includes(playerId));
  const timelineEvents = world.eventLedger.filter(
    (ev) => ev.actorIds.includes(playerId) || ev.relatedEntityIds.includes(playerId),
  );
  const documentaryChapters = buildCareerDocumentaryChapters(world, playerId);
  const rivalries = world.rivalries.filter(
    (r) => r.entityAId === playerId || r.entityBId === playerId,
  );

  return {
    identity,
    instance,
    currentAffiliations,
    historicalAffiliations,
    availabilityByCompetition,
    activeInjuries,
    injuryHistory: playerInjuries,
    livePlayerSnapshot,
    statsByCompetition,
    careerTotalsByCompetition,
    transactions,
    timelineEvents,
    documentaryChapters,
    rivalries,
  };
}

export function queryGlobalTeamProfile(
  world: CourtLegacyWorldState,
  teamId: string,
): GlobalTeamProfileView | null {
  const identity = world.entities[teamId];
  if (!identity || identity.entityType !== 'TEAM') return null;

  const activeRosterAffiliations = getActiveRosterAffiliationsForTeam(world, teamId);
  const historicalAffiliations = world.affiliations.filter(
    (a) => a.teamId === teamId && a.status === 'ENDED',
  );
  const activeCoach =
    Object.values(world.coaches).find((c) => c.currentTeamId === teamId) ?? null;
  const recentGames = Object.values(world.simulatedGames)
    .filter((g) => g.homeTeamId === teamId || g.awayTeamId === teamId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20);
  const transactions = world.transactions.filter(
    (tx) => tx.fromTeamId === teamId || tx.toTeamId === teamId,
  );
  const timelineEvents = world.eventLedger.filter(
    (ev) => ev.actorIds.includes(teamId) || ev.relatedEntityIds.includes(teamId),
  );
  const rivalries = world.rivalries.filter((r) => r.entityAId === teamId || r.entityBId === teamId);

  return {
    identity,
    brandOverride: world.teamBrandOverrides[teamId],
    activeRosterAffiliations,
    historicalAffiliations,
    activeCoach,
    recentGames,
    transactions,
    timelineEvents,
    rivalries,
  };
}

/**
 * Branch-aware, Unicode-safe Global World Search across Players, Teams, Coaches, Competitions, Transactions, and Events.
 */
export function searchUnifiedWorld(
  world: CourtLegacyWorldState,
  query: string,
  limit = 24,
): UnifiedWorldSearchResult[] {
  const norm = normalizeUnicodeName(query);
  if (!norm) return [];

  const results: UnifiedWorldSearchResult[] = [];

  for (const ent of Object.values(world.entities)) {
    if (results.length >= limit) break;
    const match =
      ent.normalizedName.includes(norm) ||
      ent.id.toLowerCase().includes(norm) ||
      ent.aliases.some((a) => normalizeUnicodeName(a).includes(norm));
    if (!match) continue;

    if (ent.entityType === 'PLAYER') {
      const primary = getActiveAffiliationsForPlayer(world, ent.id)[0];
      results.push({
        id: ent.id,
        kind: 'PLAYER',
        title: ent.displayName,
        subtitle: `${ent.position ?? 'Player'} · ${primary ? primary.teamName : 'Free Agent / Unaffiliated'} · ${ent.provenance}`,
        competitionId: primary?.competitionId,
        provenance: ent.provenance,
      });
    } else if (ent.entityType === 'TEAM') {
      const rosterCount = getActiveRosterAffiliationsForTeam(world, ent.id).length;
      results.push({
        id: ent.id,
        kind: 'TEAM',
        title: ent.displayName,
        subtitle: `Organization · ${rosterCount} active affiliations · ${ent.provenance}`,
        provenance: ent.provenance,
      });
    } else if (ent.entityType === 'COACH') {
      const coach = world.coaches[ent.id];
      results.push({
        id: ent.id,
        kind: 'COACH',
        title: ent.displayName,
        subtitle: coach?.currentTeamId
          ? `Head Coach · ${world.entities[coach.currentTeamId]?.displayName ?? coach.currentTeamId}`
          : 'Available Coach',
        provenance: ent.provenance,
      });
    }
  }

  // Also search canonical competition registry
  if (results.length < limit) {
    for (const comp of buildCanonicalCompetitionRegistry()) {
      if (results.length >= limit) break;
      if (
        normalizeUnicodeName(comp.name).includes(norm) ||
        normalizeUnicodeName(comp.shortName).includes(norm)
      ) {
        results.push({
          id: comp.competitionId,
          kind: 'COMPETITION',
          title: comp.name,
          subtitle: `${comp.divisionTier} · ${comp.representedTeams} teams · ${comp.seasonLabel}`,
          competitionId: comp.competitionId,
          provenance: 'VERIFIED_REAL',
        });
      }
    }
  }

  // Also search committed transactions
  if (results.length < limit) {
    for (let i = world.transactions.length - 1; i >= 0 && results.length < limit; i--) {
      const tx = world.transactions[i];
      if (normalizeUnicodeName(tx.summary).includes(norm)) {
        results.push({
          id: tx.transactionId,
          kind: 'TRANSACTION',
          title: tx.summary,
          subtitle: `${tx.transactionType.replace(/_/g, ' ')} · ${tx.effectiveDate}`,
          competitionId: tx.competitionId,
        });
      }
    }
  }

  return results;
}

export interface CrossModeMatrixRow {
  pair: string;
  playerIdentity: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  teamIdentity: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  rosterState: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  calendar: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  transactions: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  statistics: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  injuries: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
  careerHistory: 'COMPLETE' | 'PARTIAL' | 'ISOLATED BY DESIGN';
}

export function getCrossModeIntegrationMatrix(world: CourtLegacyWorldState): CrossModeMatrixRow[] {
  const connected = world.metadata.connectionStatus === 'CONNECTED';
  const s = connected ? 'COMPLETE' : 'ISOLATED BY DESIGN';
  return [
    {
      pair: 'MyPLAYER ↔ Franchise / GM',
      playerIdentity: s,
      teamIdentity: s,
      rosterState: s,
      calendar: s,
      transactions: s,
      statistics: s,
      injuries: s,
      careerHistory: s,
    },
    {
      pair: 'MyPLAYER ↔ Pathways (HS/NCAA/G League/Intl)',
      playerIdentity: s,
      teamIdentity: s,
      rosterState: s,
      calendar: s,
      transactions: s,
      statistics: s,
      injuries: s,
      careerHistory: s,
    },
    {
      pair: 'Franchise / GM ↔ Coaching Career',
      playerIdentity: s,
      teamIdentity: s,
      rosterState: s,
      calendar: s,
      transactions: s,
      statistics: 'PARTIAL',
      injuries: s,
      careerHistory: s,
    },
    {
      pair: 'MyPLAYER & Franchise ↔ FIBA National Teams',
      playerIdentity: s,
      teamIdentity: s,
      rosterState: 'COMPLETE',
      calendar: s,
      transactions: s,
      statistics: s,
      injuries: s,
      careerHistory: s,
    },
    {
      pair: 'Active World ↔ Historical / What-If Branches',
      playerIdentity: 'ISOLATED BY DESIGN',
      teamIdentity: 'ISOLATED BY DESIGN',
      rosterState: 'ISOLATED BY DESIGN',
      calendar: 'ISOLATED BY DESIGN',
      transactions: 'ISOLATED BY DESIGN',
      statistics: 'ISOLATED BY DESIGN',
      injuries: 'ISOLATED BY DESIGN',
      careerHistory: 'ISOLATED BY DESIGN',
    },
  ];
}
