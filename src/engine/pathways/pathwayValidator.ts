import {
  CalendarConflictCheck,
  CompetitionSeasonStatLine,
  DataImportPreview,
  OpportunityOffer,
  PathwayLevel,
  PlayerAffiliation,
  PlayerEligibilityRecord,
} from '../../types/pathways';
import { UniversePlayer } from '../../types/universe';

const COLLEGE_LEVELS: PathwayLevel[] = ['JUCO', 'NCAA_D3', 'NAIA', 'NCAA_D2', 'NCAA_D1', 'NCAA_W_D1'];
const SCHOLASTIC_LEVELS: PathwayLevel[] = ['LOCAL_YOUTH', 'HS_FRESHMAN_JV', 'HS_VARSITY', 'PREP_SCHOOL', 'POSTGRAD_PREP'];
const PRO_PRIMARY_LEVELS: PathwayLevel[] = [
  'G_LEAGUE',
  'NBA',
  'WNBA',
  'INTL_DOMESTIC_PRO',
  'INTL_CONTINENTAL_PRO',
];
const MENS_ONLY_LEVELS: PathwayLevel[] = ['NBA', 'G_LEAGUE', 'NBA_SUMMER_LEAGUE', 'NBA_TRAINING_CAMP'];
const WOMENS_ONLY_LEVELS: PathwayLevel[] = ['WNBA', 'NCAA_W_D1'];

export function isCollegeLevel(level: PathwayLevel): boolean {
  return COLLEGE_LEVELS.includes(level);
}

export function isScholasticLevel(level: PathwayLevel): boolean {
  return SCHOLASTIC_LEVELS.includes(level);
}

export function isProPrimaryLevel(level: PathwayLevel): boolean {
  return PRO_PRIMARY_LEVELS.includes(level);
}

/**
 * Ensures all players in the ecosystem carry unique permanent IDs.
 */
export function validateUniquePlayerIds(
  players: Record<string, UniversePlayer>,
): { valid: boolean; duplicateIds: string[] } {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const [key, player] of Object.entries(players)) {
    const id = player.id;
    if (key !== id || seen.has(id)) {
      duplicates.push(id);
    }
    seen.add(id);
  }
  return { valid: duplicates.length === 0, duplicateIds: duplicates };
}

/**
 * Checks whether adding a proposed active affiliation conflicts with existing active affiliations.
 * Explicitly allows legitimate concurrent registrations:
 *  - Grassroots summer club alongside HS/Prep scholastic team
 *  - Summer League alongside NBA / G League affiliate
 *  - National Team call-up alongside any active club/school/pro affiliation
 *  - Two-Way NBA + G League affiliate pairing
 * Blocks impossible overlaps:
 *  - Two simultaneous college registrations
 *  - Active college + Standard NBA / OverseasPro / WNBA contract
 *  - Duplicate active registration with the same organization & level
 */
export function validateAffiliationOverlap(
  existingAffiliations: PlayerAffiliation[],
  proposed: Pick<
    PlayerAffiliation,
    'organizationId' | 'level' | 'contractStatus' | 'isSecondaryConcurrent' | 'parentNbaTeamId'
  >,
): CalendarConflictCheck {
  const active = existingAffiliations.filter((a) => a.status === 'Active' && a.endDate === null);

  for (const cur of active) {
    if (cur.organizationId === proposed.organizationId && cur.level === proposed.level) {
      return {
        hasConflict: true,
        code: 'INCOMPATIBLE_AFFILIATION',
        message: `Already actively affiliated with ${cur.organizationName} at the ${cur.level} level.`,
      };
    }

    // National team is always allowed concurrently
    if (proposed.level === 'NATIONAL_TEAM' || cur.level === 'NATIONAL_TEAM') {
      continue;
    }

    // Grassroots club + scholastic HS/Prep is legitimately concurrent (different calendar windows)
    if (
      (proposed.level === 'GRASSROOTS_CLUB' && isScholasticLevel(cur.level)) ||
      (cur.level === 'GRASSROOTS_CLUB' && isScholasticLevel(proposed.level))
    ) {
      continue;
    }

    // Summer League + NBA / G League / Training Camp is allowed
    if (
      proposed.level === 'NBA_SUMMER_LEAGUE' &&
      (cur.level === 'G_LEAGUE' || cur.level === 'NBA' || cur.level === 'NBA_TRAINING_CAMP')
    ) {
      continue;
    }

    // Two-Way NBA + G League affiliate dual affiliation is allowed
    if (
      (proposed.contractStatus === 'TwoWay' || cur.contractStatus === 'TwoWay') &&
      ((proposed.level === 'G_LEAGUE' && cur.level === 'NBA') ||
        (proposed.level === 'NBA' && cur.level === 'G_LEAGUE'))
    ) {
      continue;
    }

    // College + College overlap is impossible
    if (isCollegeLevel(cur.level) && isCollegeLevel(proposed.level)) {
      return {
        hasConflict: true,
        code: 'INCOMPATIBLE_AFFILIATION',
        message: `Cannot hold simultaneous active collegiate registrations (${cur.organizationName} and ${proposed.organizationId}).`,
      };
    }

    // College amateur + Pro primary contract overlap is impossible
    if (
      (isCollegeLevel(cur.level) && isProPrimaryLevel(proposed.level)) ||
      (isProPrimaryLevel(cur.level) && isCollegeLevel(proposed.level))
    ) {
      return {
        hasConflict: true,
        code: 'INCOMPATIBLE_AFFILIATION',
        message: `Cannot combine active college eligibility (${cur.organizationName}) with an active professional contract (${proposed.level}).`,
      };
    }

    // Two concurrent grassroots clubs in the same window
    if (cur.level === 'GRASSROOTS_CLUB' && proposed.level === 'GRASSROOTS_CLUB') {
      return {
        hasConflict: true,
        code: 'CLUB_WINDOW_OVERLAP',
        message: `Already registered on active grassroots club roster (${cur.organizationName}).`,
      };
    }

    // Two primary pro contracts (except Two-Way NBA/G League handled above)
    if (isProPrimaryLevel(cur.level) && isProPrimaryLevel(proposed.level)) {
      return {
        hasConflict: true,
        code: 'INCOMPATIBLE_AFFILIATION',
        message: `Cannot hold two simultaneous primary professional contracts (${cur.organizationName} and ${proposed.level}).`,
      };
    }
  }

  return { hasConflict: false, message: 'Affiliation window is clear.' };
}

/**
 * Validates whether a player is eligible to accept an OpportunityOffer on `currentDate`.
 * Checks expiration date, gender/league rules, D3 zero-scholarship enforcement,
 * age thresholds, college/JUCO eligibility limits, and concurrent affiliation rules.
 */
export function validateOfferAcceptance(
  offer: OpportunityOffer,
  eligibility: PlayerEligibilityRecord,
  existingAffiliations: PlayerAffiliation[],
  currentDate: string,
  allowTransitionReplace = true,
): CalendarConflictCheck {
  if (offer.status === 'Expired' || offer.expiresDate < currentDate) {
    return {
      hasConflict: true,
      code: 'EXPIRED_OFFER',
      message: `Offer from ${offer.organizationName} expired on ${offer.expiresDate}.`,
    };
  }

  if (offer.status === 'Rejected' || offer.status === 'Withdrawn' || offer.status === 'Accepted') {
    return {
      hasConflict: true,
      code: 'EXPIRED_OFFER',
      message: `Offer from ${offer.organizationName} is no longer open (${offer.status}).`,
    };
  }

  if (offer.status === 'Ineligible' || offer.ineligibleReason) {
    return {
      hasConflict: true,
      code: 'INELIGIBLE_COMPETITION',
      message: offer.ineligibleReason || `Player is currently ineligible for ${offer.organizationName}.`,
    };
  }

  if (offer.requiredMinAge && eligibility.age < offer.requiredMinAge) {
    return {
      hasConflict: true,
      code: 'INELIGIBLE_COMPETITION',
      message: `Minimum age for ${offer.competitionName} is ${offer.requiredMinAge} (current age: ${eligibility.age}).`,
    };
  }

  if (eligibility.gender === 'W' && MENS_ONLY_LEVELS.includes(offer.level)) {
    return {
      hasConflict: true,
      code: 'INELIGIBLE_COMPETITION',
      message: `${offer.competitionName} is a men's competition and incompatible with a Women's Pathway player.`,
    };
  }

  if (eligibility.gender === 'M' && WOMENS_ONLY_LEVELS.includes(offer.level)) {
    return {
      hasConflict: true,
      code: 'INELIGIBLE_COMPETITION',
      message: `${offer.competitionName} is a women's competition and incompatible with a Men's Pathway player.`,
    };
  }

  // NCAA Division III strictly forbids athletic scholarships!
  if (offer.level === 'NCAA_D3' && offer.contractStatus === 'Scholarship') {
    return {
      hasConflict: true,
      code: 'INELIGIBLE_COMPETITION',
      message: `NCAA Division III forbids athletic scholarships; offers must use non-athletic / Walk-On financial aid status.`,
    };
  }

  // College & JUCO eligibility clocks
  if (offer.level === 'JUCO' && eligibility.jucoYearsUsed >= 2) {
    return {
      hasConflict: true,
      code: 'INELIGIBLE_COMPETITION',
      message: `Two-year JUCO athletic eligibility is exhausted.`,
    };
  }

  if (isCollegeLevel(offer.level) && offer.level !== 'JUCO') {
    if (eligibility.academicStanding === 'ProDeclared') {
      return {
        hasConflict: true,
        code: 'INELIGIBLE_COMPETITION',
        message: `Player has declared professional status and can no longer accept amateur collegiate offers.`,
      };
    }
    if (eligibility.collegeYearsUsed >= 4) {
      return {
        hasConflict: true,
        code: 'INELIGIBLE_COMPETITION',
        message: `Four-year collegiate playing eligibility has been exhausted.`,
      };
    }
  }

  // If this is a concurrent addition (not a primary transition), verify zero overlap conflicts
  if (!allowTransitionReplace) {
    const overlap = validateAffiliationOverlap(existingAffiliations, {
      organizationId: offer.organizationId,
      level: offer.level,
      contractStatus: offer.contractStatus,
      isSecondaryConcurrent: offer.level === 'GRASSROOTS_CLUB' || offer.level === 'NBA_SUMMER_LEAGUE',
    });
    if (overlap.hasConflict) return overlap;
  }

  return { hasConflict: false, message: 'Offer is valid and eligible for acceptance.' };
}

export interface DeduplicatedCareerSummary {
  uniqueSeasonLines: CompetitionSeasonStatLine[];
  byLevel: Record<
    string,
    {
      level: PathwayLevel;
      seasons: number;
      gamesPlayed: number;
      ppg: number;
      rpg: number;
      apg: number;
      totalPoints: number;
    }
  >;
  totalGames: number;
  totalPoints: number;
  totalRebounds: number;
  totalAssists: number;
  duplicatesRemoved: number;
}

/**
 * Computes deduplicated multi-level career statistics while keeping each competition strictly separated
 * (Grassroots vs HS vs Prep vs JUCO vs D2/D3/NAIA vs D1 vs G League vs Summer League vs NBA/WNBA vs International).
 */
export function computeDeduplicatedCareerSummary(
  lines: CompetitionSeasonStatLine[],
): DeduplicatedCareerSummary {
  const seenKeys = new Set<string>();
  const uniqueSeasonLines: CompetitionSeasonStatLine[] = [];
  let duplicatesRemoved = 0;

  for (const line of lines) {
    const dedupKey = `${line.playerId}|${line.seasonLabel}|${line.competitionId}|${line.organizationId}|${line.level}`;
    if (seenKeys.has(dedupKey)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenKeys.add(dedupKey);
    uniqueSeasonLines.push(line);
  }

  const byLevel: DeduplicatedCareerSummary['byLevel'] = {};
  let totalGames = 0;
  let totalPoints = 0;
  let totalRebounds = 0;
  let totalAssists = 0;

  for (const line of uniqueSeasonLines) {
    totalGames += line.gamesPlayed;
    totalPoints += line.totalPoints;
    totalRebounds += line.totalRebounds;
    totalAssists += line.totalAssists;

    const bucket = byLevel[line.level] ?? {
      level: line.level,
      seasons: 0,
      gamesPlayed: 0,
      ppg: 0,
      rpg: 0,
      apg: 0,
      totalPoints: 0,
    };
    bucket.seasons += 1;
    bucket.gamesPlayed += line.gamesPlayed;
    bucket.totalPoints += line.totalPoints;
    const prevPts = bucket.ppg * (bucket.gamesPlayed - line.gamesPlayed);
    const prevReb = bucket.rpg * (bucket.gamesPlayed - line.gamesPlayed);
    const prevAst = bucket.apg * (bucket.gamesPlayed - line.gamesPlayed);
    bucket.ppg = bucket.gamesPlayed > 0 ? Number(((prevPts + line.totalPoints) / bucket.gamesPlayed).toFixed(1)) : 0;
    bucket.rpg = bucket.gamesPlayed > 0 ? Number(((prevReb + line.totalRebounds) / bucket.gamesPlayed).toFixed(1)) : 0;
    bucket.apg = bucket.gamesPlayed > 0 ? Number(((prevAst + line.totalAssists) / bucket.gamesPlayed).toFixed(1)) : 0;
    byLevel[line.level] = bucket;
  }

  return {
    uniqueSeasonLines,
    byLevel,
    totalGames,
    totalPoints,
    totalRebounds,
    totalAssists,
    duplicatesRemoved,
  };
}

/**
 * Validates and previews an external versioned JSON roster import without overwriting existing identities.
 */
export function previewVersionedRosterImport(
  rawJson: string,
  existingPlayers: Record<string, UniversePlayer>,
): DataImportPreview {
  const warnings: string[] = [];
  const errors: string[] = [];
  const potentialDuplicates: string[] = [];

  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return {
        valid: false,
        sourceLabel: 'Unknown JSON',
        newPlayers: 0,
        matchedExistingPlayers: 0,
        potentialDuplicates: [],
        warnings: [],
        errors: ['Root JSON payload must be an object.'],
      };
    }

    const sourceLabel =
      typeof parsed.sourceLabel === 'string' && parsed.sourceLabel.trim()
        ? parsed.sourceLabel.trim()
        : 'User Versioned Roster Pack';

    const incoming: unknown[] = Array.isArray(parsed.players)
      ? parsed.players
      : parsed.userPlayer
      ? [parsed.userPlayer]
      : [];

    if (incoming.length === 0) {
      errors.push('No players array or userPlayer found in JSON.');
    }

    const existingNameIndex = new Map<string, string>();
    for (const p of Object.values(existingPlayers)) {
      const key = `${p.firstName.trim().toLowerCase()}_${p.lastName.trim().toLowerCase()}`;
      existingNameIndex.set(key, p.id);
    }

    let newPlayers = 0;
    let matchedExistingPlayers = 0;
    const seenIncomingIds = new Set<string>();

    for (let i = 0; i < incoming.length; i++) {
      const item = incoming[i] as Record<string, unknown>;
      if (!item || typeof item !== 'object') {
        errors.push(`Player entry #${i + 1} is not an object.`);
        continue;
      }
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const firstName = typeof item.firstName === 'string' ? item.firstName.trim() : '';
      const lastName = typeof item.lastName === 'string' ? item.lastName.trim() : '';
      if (!id || !firstName || !lastName) {
        errors.push(`Player entry #${i + 1} is missing required id, firstName, or lastName.`);
        continue;
      }
      if (seenIncomingIds.has(id)) {
        errors.push(`Duplicate playerId "${id}" found inside imported file.`);
        continue;
      }
      seenIncomingIds.add(id);

      if (existingPlayers[id]) {
        matchedExistingPlayers += 1;
      } else {
        newPlayers += 1;
        const nameKey = `${firstName.toLowerCase()}_${lastName.toLowerCase()}`;
        const existingMatch = existingNameIndex.get(nameKey);
        if (existingMatch) {
          potentialDuplicates.push(`${firstName} ${lastName} (incoming ${id} matches name of existing ${existingMatch})`);
        }
      }
    }

    if (potentialDuplicates.length > 0) {
      warnings.push(
        `Detected ${potentialDuplicates.length} name match(es) against existing roster IDs; review before merging to prevent duplicate identities.`,
      );
    }

    if (typeof parsed.schemaVersion !== 'number' && typeof parsed.saveVersion !== 'number') {
      warnings.push('Import file lacks explicit schemaVersion/saveVersion metadata; treated as v5 compatible preview.');
    }

    return {
      valid: errors.length === 0,
      sourceLabel,
      newPlayers,
      matchedExistingPlayers,
      potentialDuplicates,
      warnings,
      errors,
    };
  } catch (err) {
    return {
      valid: false,
      sourceLabel: 'Invalid JSON',
      newPlayers: 0,
      matchedExistingPlayers: 0,
      potentialDuplicates: [],
      warnings: [],
      errors: [`JSON parse failed: ${err instanceof Error ? err.message : 'Syntax error'}`],
    };
  }
}
