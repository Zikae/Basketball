import {
  CourtLegacyWorldState,
  RivalryMemoryRecord,
  WorldDataProvenance,
  WorldEventEnvelope,
  WorldEventType,
  WorldInboxItem,
  WorldNewsProjection,
} from '../../types/world';
import { deterministicHash } from '../identity/entityRegistry';

type WorldEventListener = (event: WorldEventEnvelope, world: CourtLegacyWorldState) => void;

const listeners = new Set<WorldEventListener>();

export function subscribeWorldEvents(listener: WorldEventListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface AppendWorldEventInput {
  eventType: WorldEventType;
  effectiveDate?: string;
  sourceSystem: string;
  actorIds: string[];
  relatedEntityIds?: string[];
  competitionId?: string;
  seasonId?: string;
  idempotencyKey: string;
  visibility?: WorldEventEnvelope['visibility'];
  provenance?: WorldDataProvenance;
  simulationSeed?: string;
  transactionId?: string;
  headline: string;
  body: string;
  payload?: Record<string, unknown>;
  /** Optional inbox item creation (deduplicated by eventId) */
  inboxCategory?: WorldInboxItem['category'];
  inboxDeadlineDate?: string;
  inboxActions?: WorldInboxItem['availableActions'];
}

/**
 * Appends a canonical event to the universe ledger with strict idempotency protection.
 * If `idempotencyKey` was already applied in this branch, returns the original event without mutating state.
 */
export function appendWorldEvent(
  world: CourtLegacyWorldState,
  input: AppendWorldEventInput,
): { event: WorldEventEnvelope; duplicated: boolean } {
  const existingEventId = world.appliedIdempotencyKeys[input.idempotencyKey];
  if (existingEventId) {
    const existing = world.eventLedger.find((e) => e.eventId === existingEventId);
    if (existing) {
      return { event: existing, duplicated: true };
    }
  }

  const eventId = `wev_${deterministicHash(
    `${world.metadata.universeId}|${world.activeBranchId}|${input.idempotencyKey}`,
  )}`;

  const envelope: WorldEventEnvelope = {
    eventId,
    eventType: input.eventType,
    universeId: world.metadata.universeId,
    branchId: world.activeBranchId,
    worldDate: world.worldClock.currentDate,
    effectiveDate: input.effectiveDate ?? world.worldClock.currentDate,
    sourceSystem: input.sourceSystem,
    actorIds: Array.from(new Set(input.actorIds)),
    relatedEntityIds: Array.from(new Set(input.relatedEntityIds ?? [])),
    competitionId: input.competitionId,
    seasonId: input.seasonId,
    payloadVersion: 1,
    idempotencyKey: input.idempotencyKey,
    visibility: input.visibility ?? 'PUBLIC',
    provenance: input.provenance ?? 'GENERATED_SIMULATION',
    simulationSeed: input.simulationSeed,
    transactionId: input.transactionId,
    headline: input.headline,
    body: input.body,
    payload: input.payload ?? {},
  };

  world.eventLedger.push(envelope);
  world.appliedIdempotencyKeys[input.idempotencyKey] = eventId;

  // Deduplicated inbox item projection if requested
  if (input.inboxCategory && !world.inbox.some((i) => i.eventId === eventId)) {
    world.inbox.unshift({
      inboxId: `inb_${eventId}`,
      eventId,
      date: envelope.effectiveDate,
      category: input.inboxCategory,
      title: envelope.headline,
      body: envelope.body,
      deadlineDate: input.inboxDeadlineDate,
      affectsWholeWorld: envelope.visibility === 'PUBLIC',
      read: false,
      resolved: !(input.inboxActions && input.inboxActions.length > 0),
      availableActions: input.inboxActions ?? [],
    });
    if (world.inbox.length > 120) {
      world.inbox = world.inbox.slice(0, 120);
    }
  }

  // Propagate canonical headline into attached Career & Franchise news feeds (never duplicate)
  if (envelope.visibility === 'PUBLIC') {
    const careerNews = world.attachedCareer?.news;
    if (careerNews && !careerNews.some((n) => n.id === eventId)) {
      careerNews.unshift({
        id: eventId,
        date: envelope.effectiveDate,
        seasonLabel: world.worldClock.seasonLabel,
        headline: envelope.headline,
        summary: envelope.body,
        author: 'Court Legacy Wire',
        category:
          envelope.eventType === 'TRADE_COMPLETED' ||
          envelope.eventType === 'PLAYER_SIGNED' ||
          envelope.eventType === 'PLAYER_WAIVED'
            ? 'Transactions'
            : envelope.eventType === 'PLAYER_DRAFTED' || envelope.eventType === 'DRAFT_COMPLETED'
            ? 'Draft'
            : envelope.eventType === 'AWARD_WON' || envelope.eventType === 'CHAMPIONSHIP_WON'
            ? 'Awards'
            : 'Career',
      });
      if (careerNews.length > 150) careerNews.length = 150;
    }

    const franchiseNews = world.attachedFranchise?.news;
    if (franchiseNews && !franchiseNews.some((n) => n.id === eventId)) {
      franchiseNews.unshift({
        id: eventId,
        date: envelope.effectiveDate,
        seasonLabel: world.worldClock.seasonLabel,
        headline: envelope.headline,
        summary: envelope.body,
        author: 'Court Legacy Wire',
        category:
          envelope.eventType === 'TRADE_COMPLETED' ||
          envelope.eventType === 'PLAYER_SIGNED' ||
          envelope.eventType === 'PLAYER_WAIVED'
            ? 'Transactions'
            : envelope.eventType === 'PLAYER_DRAFTED' || envelope.eventType === 'DRAFT_COMPLETED'
            ? 'Draft'
            : envelope.eventType === 'AWARD_WON' || envelope.eventType === 'CHAMPIONSHIP_WON'
            ? 'Awards'
            : 'NBA',
      });
      if (franchiseNews.length > 150) franchiseNews.length = 150;
    }
  }

  for (const listener of listeners) {
    try {
      listener(envelope, world);
    } catch {
      // Listeners must not break ledger commit
    }
  }

  return { event: envelope, duplicated: false };
}

/**
 * Projects canonical world events into a deduplicated, filterable news stream.
 */
export function buildWorldNewsFeed(
  world: CourtLegacyWorldState,
  filters?: { competitionId?: string; entityId?: string; limit?: number },
): WorldNewsProjection[] {
  const limit = filters?.limit ?? 60;
  const items: WorldNewsProjection[] = [];

  for (let i = world.eventLedger.length - 1; i >= 0 && items.length < limit; i--) {
    const ev = world.eventLedger[i];
    if (ev.visibility === 'PRIVATE_USER') continue;
    if (filters?.competitionId && ev.competitionId !== filters.competitionId) continue;
    if (
      filters?.entityId &&
      !ev.actorIds.includes(filters.entityId) &&
      !ev.relatedEntityIds.includes(filters.entityId)
    ) {
      continue;
    }

    const category: WorldNewsProjection['category'] =
      ev.eventType === 'TRADE_COMPLETED' ||
      ev.eventType === 'PLAYER_SIGNED' ||
      ev.eventType === 'PLAYER_WAIVED' ||
      ev.eventType === 'PLAYER_TRANSFERRED'
        ? 'TRANSACTION'
        : ev.eventType === 'PLAYER_INJURED' || ev.eventType === 'PLAYER_RETURNED'
        ? 'INJURY'
        : ev.eventType === 'PLAYER_DRAFTED' ||
          ev.eventType === 'PLAYER_WENT_UNDRAFTED' ||
          ev.eventType === 'DRAFT_COMPLETED'
        ? 'DRAFT'
        : ev.eventType === 'AWARD_WON' || ev.eventType === 'CHAMPIONSHIP_WON'
        ? 'AWARD'
        : ev.eventType === 'COACH_HIRED' || ev.eventType === 'COACH_FIRED'
        ? 'COACHING'
        : ev.eventType === 'GAME_COMPLETED'
        ? 'GAME'
        : ev.eventType === 'PLAYER_RETIRED' || ev.eventType === 'PLAYER_COMMITTED'
        ? 'CAREER'
        : 'LEAGUE';

    items.push({
      id: `news_${ev.eventId}`,
      eventId: ev.eventId,
      date: ev.effectiveDate,
      competitionId: ev.competitionId,
      category,
      headline: ev.headline,
      summary: ev.body,
      entityIds: Array.from(new Set([...ev.actorIds, ...ev.relatedEntityIds])),
    });
  }

  return items;
}

/**
 * Generates Career Documentary chapters purely from committed canonical events (never duplicated).
 */
export function buildCareerDocumentaryChapters(
  world: CourtLegacyWorldState,
  playerId: string,
): Array<{ chapterId: string; title: string; date: string; summary: string; eventId: string }> {
  const milestoneTypes = new Set<WorldEventType>([
    'PLAYER_CREATED',
    'PLAYER_COMMITTED',
    'PLAYER_TRANSFERRED',
    'PLAYER_DECLARED_FOR_DRAFT',
    'PLAYER_DRAFTED',
    'PLAYER_WENT_UNDRAFTED',
    'PLAYER_SIGNED',
    'PLAYER_CALLED_UP',
    'NATIONAL_TEAM_CALL_UP',
    'AWARD_WON',
    'CHAMPIONSHIP_WON',
    'RECORD_BROKEN',
    'PLAYER_RETIRED',
  ]);

  const titleByType: Partial<Record<WorldEventType, string>> = {
    PLAYER_CREATED: 'Chapter: Origin & Prospect Debut',
    PLAYER_COMMITTED: 'Chapter: The Recruiting Decision',
    PLAYER_TRANSFERRED: 'Chapter: The Transfer That Changed Everything',
    PLAYER_DECLARED_FOR_DRAFT: 'Chapter: Declaring for the NBA Draft',
    PLAYER_DRAFTED: 'Chapter: Draft Night Calling',
    PLAYER_WENT_UNDRAFTED: 'Chapter: The Undrafted Chip on the Shoulder',
    PLAYER_SIGNED: 'Chapter: A New Professional Contract',
    PLAYER_CALLED_UP: 'Chapter: The G League Call-Up',
    NATIONAL_TEAM_CALL_UP: 'Chapter: Representing the Flag',
    AWARD_WON: 'Chapter: Hardware & Recognition',
    CHAMPIONSHIP_WON: 'Chapter: Championship Glory',
    RECORD_BROKEN: 'Chapter: Etched in the Record Books',
    PLAYER_RETIRED: 'Chapter: The Final Curtain',
  };

  return world.eventLedger
    .filter(
      (ev) =>
        milestoneTypes.has(ev.eventType) &&
        (ev.actorIds.includes(playerId) || ev.relatedEntityIds.includes(playerId)),
    )
    .map((ev) => ({
      chapterId: `doc_${ev.eventId}`,
      title: titleByType[ev.eventType] ?? ev.headline,
      date: ev.effectiveDate,
      summary: ev.body,
      eventId: ev.eventId,
    }));
}

/**
 * Updates Rivalry Memory strictly from real committed events (close games, playoff clashes, trades, awards races).
 */
export function recordRivalryInteraction(
  world: CourtLegacyWorldState,
  params: {
    entityAId: string;
    entityBId: string;
    rivalryType: RivalryMemoryRecord['rivalryType'];
    eventId: string;
    intensityDelta: number;
    reason: string;
    date?: string;
  },
): RivalryMemoryRecord {
  const [aId, bId] = [params.entityAId, params.entityBId].sort();
  const rivalryId = `riv_${deterministicHash(`${params.rivalryType}|${aId}|${bId}`)}`;
  const date = params.date ?? world.worldClock.currentDate;

  const existing = world.rivalries.find((r) => r.rivalryId === rivalryId);
  if (existing) {
    if (!existing.triggerEventIds.includes(params.eventId)) {
      existing.triggerEventIds.push(params.eventId);
      existing.meetingsCount += 1;
      existing.intensity = Math.max(0, Math.min(100, existing.intensity + params.intensityDelta));
      existing.lastEventDate = date;
      existing.narrativeSummary = params.reason;
    }
    return existing;
  }

  const created: RivalryMemoryRecord = {
    rivalryId,
    entityAId: aId,
    entityBId: bId,
    entityAName: world.entities[aId]?.displayName ?? aId,
    entityBName: world.entities[bId]?.displayName ?? bId,
    rivalryType: params.rivalryType,
    intensity: Math.max(10, Math.min(100, 15 + params.intensityDelta)),
    meetingsCount: 1,
    lastEventDate: date,
    triggerEventIds: [params.eventId],
    narrativeSummary: params.reason,
  };
  world.rivalries.push(created);
  return created;
}
