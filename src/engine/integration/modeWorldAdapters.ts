import { CareerState, Player } from '../../types/basketball';
import { FranchiseState } from '../../types/franchise';
import { PathwayEcosystemState } from '../../types/pathways';
import { UniverseSaveSlot } from '../../types/universe';
import { AffiliationType, CourtLegacyWorldState } from '../../types/world';
import {
  openDatedAffiliation,
  syncPlayerInjuryToAttachedModes,
} from '../identity/affiliationService';
import {
  mapDataStatusToWorldProvenance,
  registerCoachEntity,
  registerPlayerEntity,
  registerTeamEntity,
} from '../identity/entityRegistry';
import { appendWorldEvent } from '../world/worldEventLedger';

function leagueToCompetitionId(league: Player['league']): string {
  if (league === 'NBA') return 'comp_nba_2025_26';
  if (league === 'NCAA') return 'comp_ncaa_d1_2025_26';
  if (league === 'HS') return 'comp_us_hs_2025_26';
  return 'comp_intl_pro_2025_26';
}

function leagueToAffiliationType(league: Player['league']): AffiliationType {
  if (league === 'HS') return 'HIGH_SCHOOL';
  if (league === 'NCAA') return 'COLLEGE';
  return 'PRIMARY_CLUB';
}

function resolveTeamNameFromCareer(career: CareerState, player: Player): string {
  if (player.league === 'NBA') return career.nbaTeams[player.teamId]?.fullName ?? player.teamId;
  if (player.league === 'NCAA') return career.collegeTeams[player.teamId]?.commonName ?? player.college ?? player.teamId;
  if (player.league === 'HS') return career.highSchoolTeams?.[player.teamId]?.commonName ?? player.teamId;
  return career.intlClubs?.[player.teamId]?.canonicalName ?? player.teamId;
}

/**
 * Attaches a MyPLAYER CareerState to a Unified World branch and registers all teams,
 * coaches, players (including the canonical MyPLAYER), and dated affiliations.
 */
export function attachCareerToWorld(
  world: CourtLegacyWorldState,
  career: CareerState,
): { playersRegistered: number; teamsRegistered: number } {
  world.attachedCareer = career;
  world.metadata.attachedModes.careerSlotId = career.slotId;
  world.metadata.authority.myPlayerId = career.myPlayer.playerId;

  // Align worldTimelineId so Part 10 draft class registry binds cleanly to this universe branch
  career.worldTimelineId = `${world.metadata.universeId}_${world.activeBranchId}`;

  // Sync world clock to career date if world has no advanced events yet
  if (world.eventLedger.length === 0 && career.currentDate) {
    world.worldClock.currentDate = career.currentDate;
    world.worldClock.seasonYear = career.seasonYear;
    world.worldClock.seasonLabel = career.seasonLabel;
  }

  let teamsRegistered = 0;
  let playersRegistered = 0;

  // Register NBA teams + head coaches
  for (const t of Object.values(career.nbaTeams)) {
    registerTeamEntity(world, {
      id: t.id,
      name: t.fullName,
      shortName: t.name,
      abbr: t.abbr,
      provenance: 'VERIFIED_REAL',
      source: 'nba_core',
    });
    if (t.headCoach) {
      registerCoachEntity(world, {
        name: t.headCoach,
        teamId: t.id,
        teamName: t.fullName,
        competitionId: 'comp_nba_2025_26',
        provenance: 'VERIFIED_REAL',
        startDate: world.worldClock.currentDate,
      });
    }
    teamsRegistered += 1;
  }

  // Register NCAA teams
  for (const c of Object.values(career.collegeTeams)) {
    registerTeamEntity(world, {
      id: c.id,
      name: `${c.commonName} ${c.mascot}`.trim(),
      shortName: c.commonName,
      abbr: c.abbr,
      provenance: 'VERIFIED_REAL',
      source: 'ncaa_core',
    });
    teamsRegistered += 1;
  }

  // Register High School & International clubs if hydrated
  for (const hs of Object.values(career.highSchoolTeams ?? {})) {
    registerTeamEntity(world, {
      id: hs.id,
      name: hs.commonName,
      abbr: hs.abbr,
      provenance: mapDataStatusToWorldProvenance(hs.dataStatus),
      source: 'hs_core',
    });
    teamsRegistered += 1;
  }
  for (const club of Object.values(career.intlClubs ?? {})) {
    registerTeamEntity(world, {
      id: club.id,
      name: club.canonicalName,
      shortName: club.shortName,
      abbr: club.abbr,
      provenance: mapDataStatusToWorldProvenance(club.dataStatus),
      source: 'intl_core',
    });
    teamsRegistered += 1;
  }

  // Register players & dated affiliations (prioritizing user + NBA + active league players)
  for (const p of Object.values(career.players)) {
    const shouldRegisterFull =
      p.isUser ||
      p.league === 'NBA' ||
      p.dataProvenance === 'verified_real' ||
      p.teamId === career.players[career.myPlayer.playerId]?.teamId;
    if (!shouldRegisterFull) continue;

    registerPlayerEntity(world, p, 'career_mode');
    playersRegistered += 1;

    const teamIdLower = (p.teamId ?? '').toLowerCase();
    if (
      p.teamId &&
      teamIdLower !== 'free_agent' &&
      teamIdLower !== 'retired' &&
      teamIdLower !== 'uncommitted'
    ) {
      const compId = leagueToCompetitionId(p.league);
      openDatedAffiliation(world, {
        playerId: p.id,
        teamId: p.teamId,
        teamName: resolveTeamNameFromCareer(career, p),
        competitionId: compId,
        seasonId: `${p.league.toLowerCase()}_${career.seasonYear}`,
        affiliationType: leagueToAffiliationType(p.league),
        startDate: world.worldClock.currentDate,
        roleLabel: p.isUser ? career.myPlayer.manualRoleOverride ?? undefined : undefined,
      });
    }
  }

  const user = career.players[career.myPlayer.playerId];
  if (user) {
    appendWorldEvent(world, {
      eventType: 'PLAYER_CREATED',
      effectiveDate: world.worldClock.currentDate,
      sourceSystem: 'MYPLAYER',
      actorIds: [user.id],
      relatedEntityIds: user.teamId ? [user.teamId] : [],
      competitionId: leagueToCompetitionId(user.league),
      seasonId: `${user.league.toLowerCase()}_${career.seasonYear}`,
      idempotencyKey: `career_attach_${career.slotId}_${user.id}`,
      headline: `${user.firstName} ${user.lastName} entered the Unified Basketball Universe`,
      body: `Connected MyPLAYER ${user.firstName} ${user.lastName} (${user.position}, ${user.overall} OVR) into ${world.metadata.name}.`,
      provenance: 'CUSTOM_USER_CREATED',
    });
  }

  // If a Franchise is already attached, synchronize NBA rosters immediately!
  if (world.attachedFranchise) {
    synchronizeCareerAndFranchiseRosters(world);
  }

  return { playersRegistered, teamsRegistered };
}

/**
 * Attaches a FranchiseState to the Unified World branch so Franchise / GM / Coaching and MyPLAYER
 * share the EXACT SAME authoritative NBA/NCAA/International roster state!
 */
export function attachFranchiseToWorld(
  world: CourtLegacyWorldState,
  franchise: FranchiseState,
): { playersRegistered: number; teamsRegistered: number } {
  world.attachedFranchise = franchise;
  world.metadata.attachedModes.franchiseSlotId = franchise.slotId;
  world.metadata.authority.franchiseTeamId = franchise.controlledTeamId;
  if (franchise.role === 'HEAD_COACH' || franchise.role === 'FULL_CONTROL') {
    world.metadata.authority.headCoachTeamId = franchise.controlledTeamId;
  }

  let teamsRegistered = 0;
  let playersRegistered = 0;

  for (const t of Object.values(franchise.nbaTeams)) {
    registerTeamEntity(world, {
      id: t.id,
      name: t.fullName,
      shortName: t.name,
      abbr: t.abbr,
      provenance: 'VERIFIED_REAL',
      source: 'franchise_nba',
    });
    if (t.headCoach) {
      registerCoachEntity(world, {
        name: t.headCoach,
        teamId: t.id,
        teamName: t.fullName,
        competitionId: 'comp_nba_2025_26',
        provenance: 'VERIFIED_REAL',
        startDate: world.worldClock.currentDate,
      });
    }
    teamsRegistered += 1;
  }

  for (const p of Object.values(franchise.players)) {
    registerPlayerEntity(world, p, 'franchise_mode');
    playersRegistered += 1;

    const teamIdLower = (p.teamId ?? '').toLowerCase();
    if (
      p.teamId &&
      teamIdLower !== 'free_agent' &&
      teamIdLower !== 'retired' &&
      teamIdLower !== 'uncommitted'
    ) {
      const compId = leagueToCompetitionId(p.league);
      const teamName =
        p.league === 'NBA'
          ? franchise.nbaTeams[p.teamId]?.fullName ?? p.teamId
          : p.league === 'NCAA'
          ? franchise.collegeTeams[p.teamId]?.commonName ?? p.teamId
          : franchise.intlClubs[p.teamId]?.canonicalName ?? p.teamId;
      if (!world.entities[p.teamId]) {
        registerTeamEntity(world, {
          id: p.teamId,
          name: teamName,
          provenance: 'VERIFIED_REAL',
          source: 'franchise_auto_team',
        });
      }
      openDatedAffiliation(world, {
        playerId: p.id,
        teamId: p.teamId,
        teamName,
        competitionId: compId,
        seasonId: `${p.league.toLowerCase()}_${franchise.seasonYear}`,
        affiliationType: leagueToAffiliationType(p.league),
        startDate: world.worldClock.currentDate,
      });
    }
  }

  // Synchronize with CareerState if already attached!
  if (world.attachedCareer) {
    synchronizeCareerAndFranchiseRosters(world);
  }

  return { playersRegistered, teamsRegistered };
}

/**
 * Bidirectional synchronization between attached CareerState and FranchiseState.
 * Ensures:
 * - MyPLAYER exists as a live player inside FranchiseState (scouting, rosters, leaders, awards).
 * - Any Franchise NBA roster move (trade, signing, waiver) is mirrored into CareerState.
 * - Active canonical injuries apply equally to both modes.
 */
export function synchronizeCareerAndFranchiseRosters(world: CourtLegacyWorldState): {
  syncedPlayers: number;
} {
  const career = world.attachedCareer;
  const franchise = world.attachedFranchise;
  if (!career || !franchise) return { syncedPlayers: 0 };

  let syncedPlayers = 0;

  // 1. Ensure MyPLAYER is present in FranchiseState under their canonical ID
  const userId = career.myPlayer.playerId;
  const userPlayer = career.players[userId];
  if (userPlayer) {
    franchise.players[userId] = structuredClone(userPlayer);
    syncedPlayers += 1;
  }

  // 2. Apply canonical active affiliations as single source of truth for both modes' NBA rosters
  for (const aff of world.affiliations) {
    if (aff.status === 'ENDED' || aff.affiliationType !== 'PRIMARY_CLUB') continue;
    if (aff.competitionId !== 'comp_nba_2025_26') continue;

    const fp = franchise.players[aff.playerId];
    const cp = career.players[aff.playerId];

    if (fp && fp.teamId !== aff.teamId) {
      fp.teamId = aff.teamId;
      fp.league = 'NBA';
      syncedPlayers += 1;
    }
    if (cp && cp.teamId !== aff.teamId) {
      cp.teamId = aff.teamId;
      cp.league = 'NBA';
      syncedPlayers += 1;
    } else if (!cp && fp) {
      career.players[aff.playerId] = structuredClone(fp);
      syncedPlayers += 1;
    }
  }

  // 3. Re-sync active canonical injuries across both modes
  for (const inj of world.injuries) {
    if (inj.status !== 'CLEARED') {
      syncPlayerInjuryToAttachedModes(world, inj.playerId, inj);
    }
  }

  // 4. Sync world date
  career.currentDate = world.worldClock.currentDate;
  franchise.currentDate = world.worldClock.currentDate;

  return { syncedPlayers };
}

/**
 * Attaches a PathwayEcosystemState to the Unified World, linking the canonical MyPLAYER ID
 * so High School -> College -> Undrafted -> G League -> Overseas -> NBA share ONE identity and development profile!
 */
export function attachPathwayToWorld(
  world: CourtLegacyWorldState,
  pathway: PathwayEcosystemState,
): { canonicalPlayerId: string; affiliationsLinked: number } {
  world.attachedPathway = pathway;
  world.metadata.attachedModes.pathwaySlotId = pathway.slotId;

  const userP = pathway.players[pathway.userPlayerId];
  let affiliationsLinked = 0;

  if (userP) {
    // If MyPLAYER Career is already attached, link Pathway player's source key to the canonical MyPLAYER identity
    const canonicalId = world.metadata.authority.myPlayerId ?? userP.id;
    registerPlayerEntity(world, { ...userP, id: canonicalId }, 'pathway_mode', userP.provenanceClass);

    for (const aff of pathway.affiliations[pathway.userPlayerId] ?? []) {
      const affType: AffiliationType =
        aff.level === 'G_LEAGUE'
          ? 'G_LEAGUE_AFFILIATE'
          : aff.level === 'HS_VARSITY' || aff.level === 'HS_FRESHMAN_JV'
          ? 'HIGH_SCHOOL'
          : aff.level === 'NCAA_D1' || aff.level === 'NCAA_D2' || aff.level === 'NCAA_D3' || aff.level === 'JUCO' || aff.level === 'NAIA'
          ? 'COLLEGE'
          : aff.level === 'NATIONAL_TEAM'
          ? 'NATIONAL_TEAM'
          : 'PRIMARY_CLUB';
      if (aff.organizationId && !world.entities[aff.organizationId]) {
        registerTeamEntity(world, {
          id: aff.organizationId,
          name: aff.organizationName || aff.organizationId,
          provenance: 'GENERATED_SIMULATION',
          source: 'pathway_org',
        });
      }
      openDatedAffiliation(world, {
        playerId: canonicalId,
        teamId: aff.organizationId,
        teamName: aff.organizationName,
        competitionId: aff.competitionId || (aff.level === 'G_LEAGUE' ? 'comp_gleague_2025_26' : 'comp_nba_2025_26'),
        seasonId: `${aff.level.toLowerCase()}_${world.worldClock.seasonYear}`,
        affiliationType: affType,
        startDate: aff.startDate || world.worldClock.currentDate,
        status: aff.status === 'Active' ? 'ACTIVE' : 'ENDED',
      });
      affiliationsLinked += 1;
    }

    return { canonicalPlayerId: canonicalId, affiliationsLinked };
  }

  return { canonicalPlayerId: pathway.userPlayerId, affiliationsLinked: 0 };
}

/**
 * Attaches a Living Universe slot (FIBA National Teams, WNBA, Coaching Career, Mods) to the Unified World.
 * Registers FIBA national teams and links canonical players so injuries & affiliations carry across club and country!
 */
export function attachLivingUniverseToWorld(
  world: CourtLegacyWorldState,
  universeSlot: UniverseSaveSlot,
): { nationalTeamsRegistered: number; playersLinked: number } {
  world.attachedUniverse = universeSlot;
  world.metadata.attachedModes.universeSlotId = universeSlot.slotId;

  let nationalTeamsRegistered = 0;
  let playersLinked = 0;

  for (const nt of Object.values(universeSlot.nationalTeams ?? {})) {
    registerTeamEntity(world, {
      id: nt.id,
      name: nt.countryName,
      abbr: nt.countryCode,
      provenance: 'VERIFIED_REAL',
      source: 'fiba_national_teams',
    });
    nationalTeamsRegistered += 1;
  }

  for (const p of Object.values(universeSlot.nationalTeamPlayers ?? {})) {
    registerPlayerEntity(world, p, 'fiba_national_teams', p.provenanceClass);
    if (p.teamId) {
      openDatedAffiliation(world, {
        playerId: p.id,
        teamId: p.teamId,
        teamName: universeSlot.nationalTeams?.[p.teamId]?.countryName ?? p.teamId,
        competitionId: 'comp_fiba_nt_2025_26',
        seasonId: `fiba_${world.worldClock.seasonYear}`,
        affiliationType: 'NATIONAL_TEAM',
        startDate: world.worldClock.currentDate,
      });
    }
    playersLinked += 1;
  }

  // Re-propagate global canonical injuries into FIBA national team rosters!
  for (const inj of world.injuries) {
    if (inj.status !== 'CLEARED') {
      syncPlayerInjuryToAttachedModes(world, inj.playerId, inj);
    }
  }

  return { nationalTeamsRegistered, playersLinked };
}

/**
 * Logs a unified training session event so MyPLAYER and Pathways never double-train the same player on the same day.
 */
export function recordUnifiedTrainingEvent(
  world: CourtLegacyWorldState,
  params: {
    playerId: string;
    drillId: string;
    drillName: string;
    sourceMode: 'MYPLAYER' | 'PATHWAYS' | 'FRANCHISE';
    date?: string;
  },
): { recorded: boolean; alreadyTrainedToday: boolean } {
  const date = params.date ?? world.worldClock.currentDate;
  const idempotencyKey = `train_${params.playerId}_${params.drillId}_${date}`;
  const { duplicated } = appendWorldEvent(world, {
    eventType: 'TRAINING_COMPLETED',
    effectiveDate: date,
    sourceSystem: params.sourceMode,
    actorIds: [params.playerId],
    idempotencyKey,
    visibility: 'PRIVATE_USER',
    headline: `Training Completed: ${params.drillName}`,
    body: `Logged canonical development session "${params.drillName}" via ${params.sourceMode}.`,
    payload: { drillId: params.drillId, sourceMode: params.sourceMode },
  });
  return { recorded: !duplicated, alreadyTrainedToday: duplicated };
}
