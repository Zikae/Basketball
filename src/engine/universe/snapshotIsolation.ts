import { Player, TimelineMode } from '../../types/basketball';

/**
 * Immutable Baseline Snapshot vs Mutable Save Universe Isolation Layer (Part 7).
 * Guarantees that simulated trades, transfers, injuries, retirements, and progression inside
 * any career or franchise save NEVER mutate the canonical real-world baseline dataset.
 */
export interface BaselineSnapshotRecord {
  snapshotId: string;
  label: string;
  seasonLabel: string;
  createdAt: string;
  playerCount: number;
  checksum: string;
  players: Readonly<Record<string, Readonly<Player>>>;
}

export interface UniverseIsolationAudit {
  baselineChecksumValid: boolean;
  sharedReferenceCount: number;
  teamChangesDetected: number;
  injuryChangesDetected: number;
  overallChangesDetected: number;
  isolated: boolean;
}

function computeRosterChecksum(players: Record<string, Player>): string {
  const keys = Object.keys(players).sort();
  let hash = 2166136261;
  for (const k of keys) {
    const p = players[k];
    const token = `${p.id}|${p.teamId}|${p.overall}|${p.rosterStatus ?? 'Active'}|${p.injury ? p.injury.type : 'H'}`;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
  }
  return `snap_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function deepFreeze<T>(obj: T): Readonly<T> {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      if (val && typeof val === 'object') {
        deepFreeze(val);
      }
    }
  }
  return obj;
}

/**
 * Creates a deep-cloned, deep-frozen immutable baseline snapshot with integrity checksum.
 */
export function createImmutableBaselineSnapshot(
  sourcePlayers: Record<string, Player>,
  label = '2025–26 Real-World Baseline',
  seasonLabel = '2025–26',
): BaselineSnapshotRecord {
  const cloned = deepClone(sourcePlayers);
  const checksum = computeRosterChecksum(cloned);
  const frozenPlayers = deepFreeze(cloned);
  return Object.freeze({
    snapshotId: `base_${seasonLabel.replace(/[^0-9a-z]/gi, '_')}_${checksum}`,
    label,
    seasonLabel,
    createdAt: new Date().toISOString(),
    playerCount: Object.keys(cloned).length,
    checksum,
    players: frozenPlayers,
  });
}

/**
 * Produces an isolated mutable universe roster cloned from an immutable baseline snapshot.
 * Optionally configures timeline mode (e.g. clearing historical injury locks in ALTERNATE_UNIVERSE).
 */
export function cloneBaselineForUniverse(
  baseline: BaselineSnapshotRecord,
  timelineMode: TimelineMode = 'HISTORICAL_ACCURACY',
): Record<string, Player> {
  const mutable = deepClone(baseline.players as Record<string, Player>);
  if (timelineMode === 'ALTERNATE_UNIVERSE' || timelineMode === 'SANDBOX') {
    for (const p of Object.values(mutable)) {
      if (p.rosterStatus === 'Injured' || p.rosterStatus === 'Waived') {
        // Preserve historicalAvailability metadata intact for transparency, while allowing active sim play
        p.rosterStatus = 'Active';
      }
    }
  }
  return mutable;
}

/**
 * Audits whether a mutated universe roster has leaked any references back into the immutable baseline,
 * and reports the exact divergence counts (trades, simulated injuries, OVR progression).
 */
export function verifyBaselineIsolation(
  baseline: BaselineSnapshotRecord,
  universePlayers: Record<string, Player>,
): UniverseIsolationAudit {
  const currentChecksum = computeRosterChecksum(baseline.players as Record<string, Player>);
  const baselineChecksumValid = currentChecksum === baseline.checksum;

  let sharedReferenceCount = 0;
  let teamChangesDetected = 0;
  let injuryChangesDetected = 0;
  let overallChangesDetected = 0;

  for (const [id, baseP] of Object.entries(baseline.players)) {
    const uniP = universePlayers[id];
    if (!uniP) continue;
    if ((baseP as unknown) === (uniP as unknown) || (baseP.attributes as unknown) === (uniP.attributes as unknown)) {
      sharedReferenceCount++;
    }
    if (baseP.teamId !== uniP.teamId) teamChangesDetected++;
    if (Boolean(baseP.injury) !== Boolean(uniP.injury)) injuryChangesDetected++;
    if (baseP.overall !== uniP.overall) overallChangesDetected++;
  }

  return {
    baselineChecksumValid,
    sharedReferenceCount,
    teamChangesDetected,
    injuryChangesDetected,
    overallChangesDetected,
    isolated: baselineChecksumValid && sharedReferenceCount === 0,
  };
}
