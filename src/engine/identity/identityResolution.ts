import {
  CanonicalEntityIdentity,
  CanonicalEntityType,
  CourtLegacyWorldState,
  DuplicateEntityFinding,
  IdentityResolutionCandidate,
  IdentityReviewItem,
  WorldDataProvenance,
} from '../../types/world';
import { deterministicHash, normalizeUnicodeName, sourceKeyString } from './entityRegistry';

export interface IncomingEntityDescriptor {
  entityType: CanonicalEntityType;
  displayName: string;
  source: string;
  sourceId?: string;
  dateOfBirth?: string;
  nationality?: string;
  historicalTeamId?: string;
  position?: string;
  provenance: WorldDataProvenance;
}

/**
 * Controlled Identity Resolution Service.
 * Rules:
 * 1. Exact stable source ID or canonical ID match -> 1.00 AUTO_LINKED.
 * 2. Source-key alias match -> 0.98 AUTO_LINKED.
 * 3. Multi-signal evidence (normalized name + DOB + nationality + historical team):
 *    - Never auto-merges solely on similar or identical name!
 *    - Auto-links ONLY when confidence >= 0.90 AND at least one secondary identifier agrees
 *      AND provenance is compatible (never links a GENERATED_SIMULATION player to VERIFIED_REAL).
 * 4. Ambiguous matches (0.55 - 0.89) -> REVIEW_REQUIRED (pushed to review queue, non-destructive).
 * 5. Below 0.55 -> CREATE_NEW.
 */
export function resolveIncomingEntity(
  world: CourtLegacyWorldState,
  incoming: IncomingEntityDescriptor,
  queueAmbiguousReview = true,
): IdentityResolutionCandidate {
  // 1. Direct canonical ID match
  if (incoming.sourceId && world.entities[incoming.sourceId]) {
    const existing = world.entities[incoming.sourceId];
    if (existing.entityType === incoming.entityType) {
      return {
        incomingName: incoming.displayName,
        incomingSource: incoming.source,
        incomingSourceId: incoming.sourceId,
        matchedEntityId: existing.id,
        matchedDisplayName: existing.displayName,
        confidence: 1.0,
        decision: 'AUTO_LINKED',
        reasons: ['Exact canonical entity ID match'],
      };
    }
  }

  // 2. Exact sourceKey alias match
  if (incoming.sourceId) {
    const sk = sourceKeyString(incoming.source, incoming.sourceId);
    const mappedId = world.sourceKeyIndex[sk];
    if (mappedId && world.entities[mappedId]) {
      const existing = world.entities[mappedId];
      return {
        incomingName: incoming.displayName,
        incomingSource: incoming.source,
        incomingSourceId: incoming.sourceId,
        matchedEntityId: existing.id,
        matchedDisplayName: existing.displayName,
        confidence: 0.98,
        decision: 'AUTO_LINKED',
        reasons: [`Exact source-key alias match (${sk})`],
      };
    }
  }

  // 3. Multi-signal attribute comparison
  const normIncoming = normalizeUnicodeName(incoming.displayName);
  let bestMatch: { entity: CanonicalEntityIdentity; confidence: number; reasons: string[]; secondaryMatched: boolean } | null =
    null;

  for (const entity of Object.values(world.entities)) {
    if (entity.entityType !== incoming.entityType) continue;

    // Strict provenance guard: never merge generated fictional player into verified real athlete
    if (
      (entity.provenance === 'VERIFIED_REAL' && incoming.provenance === 'GENERATED_SIMULATION') ||
      (entity.provenance === 'GENERATED_SIMULATION' && incoming.provenance === 'VERIFIED_REAL')
    ) {
      continue;
    }

    const nameMatches =
      entity.normalizedName === normIncoming ||
      entity.aliases.some((a) => normalizeUnicodeName(a) === normIncoming);

    if (!nameMatches) continue;

    // Name match alone is capped at 0.62 -> ALWAYS requires secondary evidence to auto-link!
    let confidence = 0.62;
    let secondaryMatched = false;
    const reasons: string[] = ['Normalized display/alias name match'];

    if (incoming.dateOfBirth && entity.dateOfBirth) {
      if (incoming.dateOfBirth === entity.dateOfBirth) {
        confidence += 0.28;
        secondaryMatched = true;
        reasons.push('Exact date of birth match');
      } else {
        confidence -= 0.35;
        reasons.push('Date of birth mismatch (distinct person)');
      }
    }

    if (incoming.nationality && entity.nationality) {
      if (normalizeUnicodeName(incoming.nationality) === normalizeUnicodeName(entity.nationality)) {
        confidence += 0.08;
        secondaryMatched = true;
        reasons.push('Nationality match');
      } else {
        confidence -= 0.12;
      }
    }

    if (incoming.historicalTeamId) {
      const hasTeamAffil = world.affiliations.some(
        (a) => a.playerId === entity.id && a.teamId === incoming.historicalTeamId,
      );
      if (hasTeamAffil) {
        confidence += 0.12;
        secondaryMatched = true;
        reasons.push('Shared historical team affiliation');
      }
    }

    if (incoming.position && entity.position && incoming.position === entity.position) {
      confidence += 0.04;
      reasons.push('Position match');
    }

    confidence = Math.max(0, Math.min(0.97, Number(confidence.toFixed(2))));

    if (!bestMatch || confidence > bestMatch.confidence) {
      bestMatch = { entity, confidence, reasons, secondaryMatched };
    }
  }

  if (bestMatch && bestMatch.confidence >= 0.9 && bestMatch.secondaryMatched) {
    return {
      incomingName: incoming.displayName,
      incomingSource: incoming.source,
      incomingSourceId: incoming.sourceId,
      matchedEntityId: bestMatch.entity.id,
      matchedDisplayName: bestMatch.entity.displayName,
      confidence: bestMatch.confidence,
      decision: 'AUTO_LINKED',
      reasons: bestMatch.reasons,
    };
  }

  if (bestMatch && bestMatch.confidence >= 0.55) {
    if (queueAmbiguousReview) {
      const reviewId = `rev_${deterministicHash(
        `${incoming.entityType}|${incoming.displayName}|${bestMatch.entity.id}|${incoming.sourceId ?? ''}`,
      )}`;
      if (!world.identityReviewQueue.some((r) => r.reviewId === reviewId)) {
        const item: IdentityReviewItem = {
          reviewId,
          createdAt: new Date().toISOString(),
          incomingEntityType: incoming.entityType,
          incomingName: incoming.displayName,
          incomingMetadata: {
            source: incoming.source,
            sourceId: incoming.sourceId,
            dateOfBirth: incoming.dateOfBirth,
            nationality: incoming.nationality,
            historicalTeamId: incoming.historicalTeamId,
          },
          candidateEntityId: bestMatch.entity.id,
          candidateDisplayName: bestMatch.entity.displayName,
          confidence: bestMatch.confidence,
          reasons: bestMatch.reasons,
          status: 'PENDING',
        };
        world.identityReviewQueue.push(item);
      }
    }

    return {
      incomingName: incoming.displayName,
      incomingSource: incoming.source,
      incomingSourceId: incoming.sourceId,
      matchedEntityId: bestMatch.entity.id,
      matchedDisplayName: bestMatch.entity.displayName,
      confidence: bestMatch.confidence,
      decision: 'REVIEW_REQUIRED',
      reasons: bestMatch.reasons,
    };
  }

  return {
    incomingName: incoming.displayName,
    incomingSource: incoming.source,
    incomingSourceId: incoming.sourceId,
    matchedEntityId: null,
    confidence: 0,
    decision: 'CREATE_NEW',
    reasons: ['No matching canonical identity found'],
  };
}

export function resolveIdentityReviewItem(
  world: CourtLegacyWorldState,
  reviewId: string,
  decision: 'LINKED' | 'KEPT_SEPARATE',
): boolean {
  const item = world.identityReviewQueue.find((r) => r.reviewId === reviewId);
  if (!item) return false;
  item.status = decision;
  if (decision === 'LINKED' && item.incomingMetadata.source && item.incomingMetadata.sourceId) {
    const target = world.entities[item.candidateEntityId];
    if (target) {
      const sk = sourceKeyString(String(item.incomingMetadata.source), String(item.incomingMetadata.sourceId));
      world.sourceKeyIndex[sk] = target.id;
      if (!target.sourceKeys.some((k) => sourceKeyString(k.source, k.sourceId) === sk)) {
        target.sourceKeys.push({
          source: String(item.incomingMetadata.source),
          sourceId: String(item.incomingMetadata.sourceId),
        });
      }
    }
  }
  return true;
}

/**
 * Non-destructive duplicate detector.
 * Identifies potential duplicates across canonical entities without automatically deleting or merging records.
 */
export function detectDuplicateEntities(world: CourtLegacyWorldState): DuplicateEntityFinding[] {
  const byTypeAndName = new Map<string, CanonicalEntityIdentity[]>();

  for (const entity of Object.values(world.entities)) {
    const key = `${entity.entityType}::${entity.normalizedName}`;
    const list = byTypeAndName.get(key) ?? [];
    list.push(entity);
    byTypeAndName.set(key, list);
  }

  const findings: DuplicateEntityFinding[] = [];

  for (const [key, group] of byTypeAndName.entries()) {
    if (group.length < 2) continue;

    // Check if DOBs explicitly prove they are distinct people
    const dobs = group.map((g) => g.dateOfBirth).filter(Boolean);
    const uniqueDobs = new Set(dobs);
    const sameDob = dobs.length >= 2 && uniqueDobs.size === 1;
    const distinctDobs = dobs.length >= 2 && uniqueDobs.size === dobs.length;

    if (distinctDobs) {
      findings.push({
        findingId: `dup_${deterministicHash(key)}`,
        entityType: group[0].entityType,
        entityIds: group.map((g) => g.id),
        displayNames: group.map((g) => g.displayName),
        reason: 'Identical normalized name but distinct dates of birth — confirmed separate individuals.',
        confidence: 0.25,
        recommendedAction: 'KEEP_SEPARATE',
      });
      continue;
    }

    const sameProvenance = new Set(group.map((g) => g.provenance)).size === 1;
    findings.push({
      findingId: `dup_${deterministicHash(key)}`,
      entityType: group[0].entityType,
      entityIds: group.map((g) => g.id),
      displayNames: group.map((g) => g.displayName),
      reason: sameDob
        ? 'Identical normalized name and matching date of birth — probable duplicate requiring review.'
        : sameProvenance
        ? 'Shared normalized name with missing distinguishing DOB — review before linking.'
        : 'Shared normalized name across different provenance classes (e.g., real vs generated) — keep separate unless verified.',
      confidence: sameDob ? 0.92 : sameProvenance ? 0.65 : 0.35,
      recommendedAction: sameDob || sameProvenance ? 'REVIEW_MERGE' : 'KEEP_SEPARATE',
    });
  }

  return findings.sort((a, b) => b.confidence - a.confidence);
}
