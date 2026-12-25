import { HighSchoolTeam, ScheduledGame } from '../../types/basketball';
import {
  auditHighSchoolScheduleGeography,
  HighSchoolScheduleGeographyAudit,
} from '../../engine/highSchool/highSchoolScheduleEngine';

export interface HighSchoolBaselineMetrics {
  snapshotLabel: string;
  totalSchools: number;
  statesCovered: number;
  statesWithMultipleSchools: number;
  verifiedLogoSchools: number;
  verifiedCompleteRosterSchools: number;
  verifiedPartialRosterSchools: number;
  verifiedPlayers: number;
  totalScheduledGames: number;
  sameStateGames: number;
  sameStatePct: number;
  crossStateGames: number;
  crossStatePct: number;
  eastAnchorageSameStateGames: number;
  eastAnchorageTotalGames: number;
  punahouSameStateGames: number;
  punahouTotalGames: number;
  duncanvilleSameStateGames: number;
  duncanvilleTotalGames: number;
}

/**
 * Exact pre-Part-9 baseline measured on the legacy 63-school high-school database & scheduler.
 */
export const HIGH_SCHOOL_PRE_PART9_BASELINE: HighSchoolBaselineMetrics = {
  snapshotLabel: 'Pre-Part 9 Legacy Baseline',
  totalSchools: 63,
  statesCovered: 51,
  statesWithMultipleSchools: 8,
  verifiedLogoSchools: 0,
  verifiedCompleteRosterSchools: 0,
  verifiedPartialRosterSchools: 10,
  verifiedPlayers: 55,
  totalScheduledGames: 682,
  sameStateGames: 16,
  sameStatePct: 2.3,
  crossStateGames: 666,
  crossStatePct: 97.7,
  eastAnchorageSameStateGames: 0,
  eastAnchorageTotalGames: 22,
  punahouSameStateGames: 0,
  punahouTotalGames: 21,
  duncanvilleSameStateGames: 1,
  duncanvilleTotalGames: 22,
};

export interface ResearchQueueRow {
  schoolId: string;
  officialName: string;
  commonName: string;
  city: string;
  stateCode: string;
  programType: string;
  districtOrLeague: string;
  priorityTier: 1 | 2 | 3 | 4 | 5 | 6;
  identityStatus: 'VERIFIED';
  rosterAuditStatus: 'verified_complete' | 'verified_partial' | 'roster_unavailable';
  verifiedRosterCount: number;
  logoStatus: 'VERIFIED_OFFICIAL_CDN' | 'FALLBACK_MONOGRAM';
  scheduleStatus: 'official_schedule_partial' | 'generated_schedule_geo_validated';
  externalRankingCount: number;
  topExternalRank?: number;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedAt: string;
  remainingGapNote: string;
}

export interface PriorityTierCoverageSummary {
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  description: string;
  schoolCount: number;
  completeRosterSchools: number;
  partialRosterSchools: number;
  verifiedPlayers: number;
  rankedSchools: number;
}

export interface HighSchoolDatabaseAuditReport {
  generatedAt: string;
  totalSchools: number;
  statesCovered: number;
  statesWithMultipleSchools: number;
  completeRosterSchools: number;
  partialRosterSchools: number;
  unavailableRosterSchools: number;
  verifiedPlayers: number;
  verifiedLogoSchools: number;
  rankedSchools: number;
  verifiedRecordSchools: number;
  programTypeBreakdown: Record<string, number>;
  priorityTiers: PriorityTierCoverageSummary[];
  scheduleAudit: HighSchoolScheduleGeographyAudit;
  queue: ResearchQueueRow[];
}

const TIER_META: Record<1 | 2 | 3 | 4 | 5 | 6, { label: string; description: string }> = {
  1: {
    label: 'Tier 1 · National Top 25 & EYBL Scholastic',
    description: '2025–26 MaxPreps Top 25, Chipotle Nationals contenders & Nike EYBL Scholastic academies',
  },
  2: {
    label: 'Tier 2 · National Top 100 & Major Private Leagues',
    description: 'WCAC, Mission League, Trinity League, CHSAA, PCL, and elite regional contenders',
  },
  3: {
    label: 'Tier 3 · Regional Powerhouses & Metro Anchors',
    description: 'Multi-title state powers, NEPSAC prep programs, and top metropolitan conferences',
  },
  4: {
    label: 'Tier 4 · 50-State + D.C. Leading Association Programs',
    description: 'State champions and premier public/private schools ensuring multi-school coverage in all 51 jurisdictions',
  },
  5: {
    label: 'Tier 5 · Complete Local District & League Networks',
    description: 'Full real opponent pools (TX UIL 11-6A, AK Cook Inlet, HI ILH/OIA, CA Mission/Trinity, WCAC)',
  },
  6: {
    label: 'Tier 6 · Rural & Small-Town District Representation',
    description: 'Authentic rural conferences such as Indiana PLAC (Springs Valley, Paoli, Orleans, Barr-Reeve)',
  },
};

export function buildHighSchoolDatabaseAuditReport(
  schools: Record<string, HighSchoolTeam>,
  schedule: ScheduledGame[],
): HighSchoolDatabaseAuditReport {
  const list = Object.values(schools);
  const byState: Record<string, number> = {};
  const programTypeBreakdown: Record<string, number> = {};

  let completeRosterSchools = 0;
  let partialRosterSchools = 0;
  let unavailableRosterSchools = 0;
  let verifiedPlayers = 0;
  let verifiedLogoSchools = 0;
  let rankedSchools = 0;
  let verifiedRecordSchools = 0;

  const tierMap: Record<1 | 2 | 3 | 4 | 5 | 6, PriorityTierCoverageSummary> = {
    1: { tier: 1, ...TIER_META[1], schoolCount: 0, completeRosterSchools: 0, partialRosterSchools: 0, verifiedPlayers: 0, rankedSchools: 0 },
    2: { tier: 2, ...TIER_META[2], schoolCount: 0, completeRosterSchools: 0, partialRosterSchools: 0, verifiedPlayers: 0, rankedSchools: 0 },
    3: { tier: 3, ...TIER_META[3], schoolCount: 0, completeRosterSchools: 0, partialRosterSchools: 0, verifiedPlayers: 0, rankedSchools: 0 },
    4: { tier: 4, ...TIER_META[4], schoolCount: 0, completeRosterSchools: 0, partialRosterSchools: 0, verifiedPlayers: 0, rankedSchools: 0 },
    5: { tier: 5, ...TIER_META[5], schoolCount: 0, completeRosterSchools: 0, partialRosterSchools: 0, verifiedPlayers: 0, rankedSchools: 0 },
    6: { tier: 6, ...TIER_META[6], schoolCount: 0, completeRosterSchools: 0, partialRosterSchools: 0, verifiedPlayers: 0, rankedSchools: 0 },
  };

  const queue: ResearchQueueRow[] = [];

  for (const s of list) {
    byState[s.stateCode] = (byState[s.stateCode] ?? 0) + 1;
    const pType = s.programType ?? 'Traditional State-Association';
    programTypeBreakdown[pType] = (programTypeBreakdown[pType] ?? 0) + 1;

    const rawAuditStatus =
      s.rosterAuditStatus ??
      (s.verifiedRosterCount >= 10
        ? 'verified_complete'
        : s.verifiedRosterCount > 0
        ? 'verified_partial'
        : 'roster_unavailable');
    const auditStatus: 'verified_complete' | 'verified_partial' | 'roster_unavailable' =
      rawAuditStatus === 'verified_complete'
        ? 'verified_complete'
        : rawAuditStatus === 'verified_partial'
        ? 'verified_partial'
        : 'roster_unavailable';

    if (auditStatus === 'verified_complete') completeRosterSchools++;
    else if (auditStatus === 'verified_partial') partialRosterSchools++;
    else unavailableRosterSchools++;

    verifiedPlayers += s.verifiedRosterCount;
    if (s.logoMeta.status === 'VERIFIED_OFFICIAL_CDN') verifiedLogoSchools++;
    const rankCount = s.externalRankings?.length ?? 0;
    if (rankCount > 0) rankedSchools++;
    if (s.verifiedSeasonRecord) verifiedRecordSchools++;

    const tier = (s.priorityTier ?? 4) as 1 | 2 | 3 | 4 | 5 | 6;
    const tBucket = tierMap[tier];
    tBucket.schoolCount++;
    if (auditStatus === 'verified_complete') tBucket.completeRosterSchools++;
    else if (auditStatus === 'verified_partial') tBucket.partialRosterSchools++;
    tBucket.verifiedPlayers += s.verifiedRosterCount;
    if (rankCount > 0) tBucket.rankedSchools++;

    const gaps: string[] = [];
    if (auditStatus === 'roster_unavailable') {
      gaps.push('2025–26 public varsity roster pending verification (using clearly labeled simulation depth)');
    } else if (auditStatus === 'verified_partial') {
      gaps.push(`${s.verifiedRosterCount} real players verified; remaining bench depth simulated`);
    }
    if (s.logoMeta.status !== 'VERIFIED_OFFICIAL_CDN') {
      gaps.push('Official licensed mark not bundled (using verified color monogram)');
    }

    queue.push({
      schoolId: s.id,
      officialName: s.officialName,
      commonName: s.commonName,
      city: s.city,
      stateCode: s.stateCode,
      programType: pType,
      districtOrLeague: s.districtOrLeague ?? s.conferenceOrCircuit,
      priorityTier: tier,
      identityStatus: 'VERIFIED',
      rosterAuditStatus: auditStatus,
      verifiedRosterCount: s.verifiedRosterCount,
      logoStatus: s.logoMeta.status === 'VERIFIED_OFFICIAL_CDN' ? 'VERIFIED_OFFICIAL_CDN' : 'FALLBACK_MONOGRAM',
      scheduleStatus: s.scheduleCoverageTier === 'official_schedule_partial'
        ? 'official_schedule_partial'
        : 'generated_schedule_geo_validated',
      externalRankingCount: rankCount,
      topExternalRank: rankCount > 0 ? Math.min(...(s.externalRankings ?? []).map((r) => r.rank)) : undefined,
      sourceName: s.sourceName,
      sourceUrl: s.sourceUrl,
      lastVerifiedAt: s.lastVerifiedAt,
      remainingGapNote: gaps.length > 0 ? gaps.join(' · ') : 'Verified identity & full varsity roster',
    });
  }

  queue.sort((a, b) => {
    if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier;
    if ((a.topExternalRank ?? 999) !== (b.topExternalRank ?? 999)) {
      return (a.topExternalRank ?? 999) - (b.topExternalRank ?? 999);
    }
    return b.verifiedRosterCount - a.verifiedRosterCount || a.commonName.localeCompare(b.commonName);
  });

  const statesCovered = Object.keys(byState).length;
  const statesWithMultipleSchools = Object.values(byState).filter((c) => c >= 2).length;
  const scheduleAudit = auditHighSchoolScheduleGeography(schedule, schools);

  return {
    generatedAt: '2026-04-15',
    totalSchools: list.length,
    statesCovered,
    statesWithMultipleSchools,
    completeRosterSchools,
    partialRosterSchools,
    unavailableRosterSchools,
    verifiedPlayers,
    verifiedLogoSchools,
    rankedSchools,
    verifiedRecordSchools,
    programTypeBreakdown,
    priorityTiers: [1, 2, 3, 4, 5, 6].map((t) => tierMap[t as 1 | 2 | 3 | 4 | 5 | 6]),
    scheduleAudit,
    queue,
  };
}
