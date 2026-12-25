import { DataStatus, Player } from '../../types/basketball';
import { DataProvenanceClass } from '../../types/universe';
import {
  CanonicalEntityIdentity,
  CanonicalEntityType,
  CoachCanonicalRecord,
  CourtLegacyWorldState,
  EntitySourceKey,
  UniverseEntityInstance,
  WorldDataProvenance,
} from '../../types/world';

/**
 * Strips accents/diacritics ONLY for normalized search & comparison keys,
 * while preserving original Unicode display names (e.g., Nikola Jokić, Luka Dončić).
 */
export function normalizeUnicodeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function deterministicHash(input: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(36).padStart(7, '0');
}

export function deterministicGeneratedEntityId(
  entityType: CanonicalEntityType,
  universeId: string,
  seed: string,
  creationKey: string,
): string {
  const prefix =
    entityType === 'PLAYER'
      ? 'gen_pl'
      : entityType === 'TEAM'
      ? 'gen_tm'
      : entityType === 'COACH'
      ? 'gen_ch'
      : 'gen_en';
  return `${prefix}_${deterministicHash(`${universeId}|${seed}|${creationKey}`)}`;
}

export function mapPlayerProvenance(
  player: Pick<Player, 'id' | 'isUser' | 'dataProvenance' | 'dataStatus'>,
  universeProvenance?: DataProvenanceClass,
): WorldDataProvenance {
  if (player.isUser || player.id.startsWith('user_') || player.id.startsWith('custom_')) {
    return 'CUSTOM_USER_CREATED';
  }
  if (player.id.startsWith('mod_') || universeProvenance === 'mod_provided') {
    return 'MOD_IMPORTED';
  }
  if (universeProvenance === 'historical_verified' || universeProvenance === 'estimated_reconstructed') {
    return 'HISTORICAL_RECONSTRUCTED';
  }
  if (
    player.dataProvenance === 'verified_real' ||
    player.dataStatus === 'VERIFIED_OFFICIAL' ||
    player.dataStatus === 'VERIFIED_LEAGUE_SOURCE' ||
    player.dataStatus === 'PARTIALLY_VERIFIED' ||
    universeProvenance === 'verified_real_world'
  ) {
    return 'VERIFIED_REAL';
  }
  if (player.dataStatus === 'HISTORICAL') {
    return 'HISTORICAL_RECONSTRUCTED';
  }
  if (player.dataStatus === 'ESTIMATED') {
    return 'ESTIMATED_SIMULATION';
  }
  return 'GENERATED_SIMULATION';
}

export function mapDataStatusToWorldProvenance(status?: DataStatus): WorldDataProvenance {
  if (status === 'VERIFIED_OFFICIAL' || status === 'VERIFIED_LEAGUE_SOURCE' || status === 'PARTIALLY_VERIFIED') {
    return 'VERIFIED_REAL';
  }
  if (status === 'HISTORICAL') return 'HISTORICAL_RECONSTRUCTED';
  if (status === 'ESTIMATED') return 'ESTIMATED_SIMULATION';
  return 'GENERATED_SIMULATION';
}

export function sourceKeyString(source: string, sourceId: string): string {
  return `${source.toLowerCase()}::${sourceId}`;
}

/**
 * Registers or updates a canonical entity identity inside the World State without changing its stable ID.
 * Preserves existing sourceKeys, aliases, and original provenance (never turns a generated entity into VERIFIED_REAL).
 */
export function registerCanonicalEntity(
  world: CourtLegacyWorldState,
  params: {
    id: string;
    entityType: CanonicalEntityType;
    displayName: string;
    legalName?: string;
    jerseyName?: string;
    aliases?: string[];
    dateOfBirth?: string;
    nationality?: string;
    position?: Player['position'];
    provenance: WorldDataProvenance;
    sourceKeys?: EntitySourceKey[];
    status?: UniverseEntityInstance['status'];
    activeDate?: string;
  },
): CanonicalEntityIdentity {
  const now = new Date().toISOString();
  const activeDate = params.activeDate ?? world.worldClock.currentDate;
  const existing = world.entities[params.id];

  if (existing) {
    const mergedAliases = Array.from(
      new Set([
        ...existing.aliases,
        ...(params.aliases ?? []),
        ...(existing.displayName !== params.displayName ? [existing.displayName] : []),
      ]),
    );
    const existingKeys = new Set(existing.sourceKeys.map((k) => sourceKeyString(k.source, k.sourceId)));
    const mergedSourceKeys = [...existing.sourceKeys];
    for (const sk of params.sourceKeys ?? []) {
      const keyStr = sourceKeyString(sk.source, sk.sourceId);
      if (!existingKeys.has(keyStr)) {
        mergedSourceKeys.push(sk);
        existingKeys.add(keyStr);
      }
      world.sourceKeyIndex[keyStr] = existing.id;
    }

    // Provenance guard: never silently promote GENERATED_SIMULATION -> VERIFIED_REAL
    const preservedProvenance =
      existing.provenance === 'GENERATED_SIMULATION' && params.provenance === 'VERIFIED_REAL'
        ? existing.provenance
        : existing.provenance;

    const updated: CanonicalEntityIdentity = {
      ...existing,
      displayName: params.displayName || existing.displayName,
      legalName: params.legalName ?? existing.legalName,
      normalizedName: normalizeUnicodeName(params.displayName || existing.displayName),
      jerseyName: params.jerseyName ?? existing.jerseyName,
      aliases: mergedAliases,
      dateOfBirth: existing.dateOfBirth ?? params.dateOfBirth,
      nationality: existing.nationality ?? params.nationality,
      position: params.position ?? existing.position,
      provenance: preservedProvenance,
      sourceKeys: mergedSourceKeys,
      updatedAt: now,
    };
    world.entities[existing.id] = updated;

    const instKey = `${world.activeBranchId}::${existing.id}`;
    const existingInst = world.instances[instKey];
    if (existingInst) {
      world.instances[instKey] = {
        ...existingInst,
        status: params.status ?? existingInst.status,
        lastActiveDate: activeDate,
        overlayVersion: existingInst.overlayVersion + 1,
      };
    } else {
      world.instances[instKey] = {
        universeId: world.metadata.universeId,
        entityId: existing.id,
        branchId: world.activeBranchId,
        entityType: params.entityType,
        firstActiveDate: activeDate,
        lastActiveDate: activeDate,
        status: params.status ?? 'ACTIVE',
        overlayVersion: 1,
      };
    }
    return updated;
  }

  const created: CanonicalEntityIdentity = {
    id: params.id,
    entityType: params.entityType,
    displayName: params.displayName,
    legalName: params.legalName,
    normalizedName: normalizeUnicodeName(params.displayName),
    aliases: Array.from(new Set(params.aliases ?? [])),
    jerseyName: params.jerseyName,
    dateOfBirth: params.dateOfBirth,
    nationality: params.nationality,
    position: params.position,
    provenance: params.provenance,
    sourceKeys: [...(params.sourceKeys ?? [])],
    createdAt: now,
    updatedAt: now,
  };

  world.entities[created.id] = created;
  for (const sk of created.sourceKeys) {
    world.sourceKeyIndex[sourceKeyString(sk.source, sk.sourceId)] = created.id;
  }

  const instKey = `${world.activeBranchId}::${created.id}`;
  world.instances[instKey] = {
    universeId: world.metadata.universeId,
    entityId: created.id,
    branchId: world.activeBranchId,
    entityType: params.entityType,
    firstActiveDate: activeDate,
    lastActiveDate: activeDate,
    status: params.status ?? 'ACTIVE',
    overlayVersion: 1,
  };

  return created;
}

export function registerPlayerEntity(
  world: CourtLegacyWorldState,
  player: Player,
  source = 'court_legacy_core',
  universeProvenance?: DataProvenanceClass,
): CanonicalEntityIdentity {
  const displayName = `${player.firstName} ${player.lastName}`.trim();
  const provenance = mapPlayerProvenance(player, universeProvenance);
  return registerCanonicalEntity(world, {
    id: player.id,
    entityType: 'PLAYER',
    displayName,
    legalName: displayName,
    jerseyName: player.lastName,
    aliases: player.nickname ? [player.nickname] : [],
    nationality: player.nationality,
    position: player.position,
    provenance,
    sourceKeys: [{ source, sourceId: player.id }],
    status: player.teamId === 'retired' ? 'RETIRED' : 'ACTIVE',
  });
}

export function registerTeamEntity(
  world: CourtLegacyWorldState,
  team: {
    id: string;
    name: string;
    shortName?: string;
    abbr?: string;
    provenance: WorldDataProvenance;
    source?: string;
  },
): CanonicalEntityIdentity {
  return registerCanonicalEntity(world, {
    id: team.id,
    entityType: 'TEAM',
    displayName: team.name,
    aliases: [team.shortName, team.abbr].filter((v): v is string => Boolean(v && v !== team.name)),
    provenance: team.provenance,
    sourceKeys: [{ source: team.source ?? 'court_legacy_teams', sourceId: team.id }],
    status: 'ACTIVE',
  });
}

export function registerCoachEntity(
  world: CourtLegacyWorldState,
  params: {
    coachId?: string;
    name: string;
    teamId: string | null;
    teamName?: string;
    competitionId: string | null;
    role?: string;
    provenance?: WorldDataProvenance;
    startDate?: string;
  },
): CoachCanonicalRecord {
  const normalized = normalizeUnicodeName(params.name);
  const coachId = params.coachId ?? `coach_${deterministicHash(normalized)}`;
  const provenance = params.provenance ?? 'VERIFIED_REAL';
  const startDate = params.startDate ?? world.worldClock.currentDate;

  registerCanonicalEntity(world, {
    id: coachId,
    entityType: 'COACH',
    displayName: params.name,
    provenance,
    sourceKeys: [{ source: 'court_legacy_coaches', sourceId: coachId }],
    status: 'ACTIVE',
  });

  const existing = world.coaches[coachId];
  if (existing) {
    if (params.teamId && existing.currentTeamId !== params.teamId) {
      // Close old stint and open new stint
      const closedHistory = existing.history.map((h) =>
        !h.endDate ? { ...h, endDate: startDate } : h,
      );
      closedHistory.push({
        teamId: params.teamId,
        teamName: params.teamName ?? world.entities[params.teamId]?.displayName ?? params.teamId,
        competitionId: params.competitionId ?? 'comp_nba_2025_26',
        startDate,
        role: params.role ?? 'Head Coach',
      });
      existing.currentTeamId = params.teamId;
      existing.currentCompetitionId = params.competitionId;
      existing.history = closedHistory;
    }
    return existing;
  }

  const created: CoachCanonicalRecord = {
    coachId,
    name: params.name,
    currentTeamId: params.teamId,
    currentCompetitionId: params.competitionId,
    careerWins: 0,
    careerLosses: 0,
    championships: 0,
    history: params.teamId
      ? [
          {
            teamId: params.teamId,
            teamName: params.teamName ?? world.entities[params.teamId]?.displayName ?? params.teamId,
            competitionId: params.competitionId ?? 'comp_nba_2025_26',
            startDate,
            role: params.role ?? 'Head Coach',
          },
        ]
      : [],
    provenance,
  };
  world.coaches[coachId] = created;
  return created;
}

export function getEntityInstance(
  world: CourtLegacyWorldState,
  entityId: string,
  branchId = world.activeBranchId,
): UniverseEntityInstance | null {
  return world.instances[`${branchId}::${entityId}`] ?? null;
}
