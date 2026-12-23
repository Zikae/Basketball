import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalCompetitionRegistry,
  buildCoverageManifestJSON,
  getHistorical202526AuditSummary,
} from '../../src/data/canonicalRegistry';
import { buildInitialNBAPlayers } from '../../src/data/nba/rosters';
import {
  cloneBaselineForUniverse,
  createImmutableBaselineSnapshot,
  verifyBaselineIsolation,
} from '../../src/engine/universe/snapshotIsolation';
import {
  buildBasketballMemory,
  buildEvidenceMediaFeed,
  computeMultidimensionalReputation,
  deriveCareerChapters,
  exportCareerDocumentaryMarkdown,
  extractSignatureMoments,
} from '../../src/engine/career/documentaryEngine';
import { applySeasonProgressionStep, projectCareerArc } from '../../src/engine/ratings/careerArcEngine';
import { buildPlayerIdentityDNACard, computePlayerRoleMastery } from '../../src/engine/simulation/playerIdentity';
import { createDemoAutostartCareer } from '../../src/engine/season-management/careerManager';

describe('Part 7 — Definitive Basketball Universe, Documentary, Identity DNA & Career Arc', () => {
  it('builds unified canonical competition registry with honest counts and zero duplicate IDs', () => {
    const registry = buildCanonicalCompetitionRegistry();
    assert.ok(registry.length >= 10, `Expected >= 10 canonical competitions, got ${registry.length}`);

    const ids = new Set(registry.map((c) => c.competitionId));
    assert.equal(ids.size, registry.length, 'Canonical competition IDs must be unique');

    const nba = registry.find((c) => c.competitionId === 'comp_nba_2025_26');
    assert.ok(nba, 'NBA 2025-26 must exist in canonical registry');
    assert.equal(nba.representedTeams, 30);
    assert.equal(nba.verifiedRealPlayers, 300);
    assert.equal(nba.rosterCompleteness, 'PARTIAL_VERIFIED');

    const histAudit = getHistorical202526AuditSummary();
    assert.ok(histAudit.length >= 3, 'Expected >= 3 verified 2025-26 historical availability records');

    const manifestJson = buildCoverageManifestJSON();
    const parsed = JSON.parse(manifestJson);
    assert.ok(String(parsed.seasonSnapshot).includes('2025'), 'Manifest seasonSnapshot must reference 2025-26');
    assert.ok(Array.isArray(parsed.competitions) && parsed.competitions.length === registry.length);
  });

  it('isolates mutable universe saves from the immutable real-world baseline snapshot', () => {
    const sourcePlayers = buildInitialNBAPlayers();
    const baseline = createImmutableBaselineSnapshot(sourcePlayers, '2025–26 Real-World Baseline', '2025–26');
    const universePlayers = cloneBaselineForUniverse(baseline, 'HISTORICAL_ACCURACY');

    // Mutate the universe roster aggressively (simulate trade + attribute edit + injury)
    const firstPlayerId = Object.keys(universePlayers)[0];
    const originalTeam = baseline.players[firstPlayerId].teamId;
    const originalOvr = baseline.players[firstPlayerId].overall;

    universePlayers[firstPlayerId].teamId = 'mutated_team_xyz';
    universePlayers[firstPlayerId].overall = 99;
    universePlayers[firstPlayerId].injury = {
      type: 'Ankle Sprain',
      severity: 'Minor',
      daysRemaining: 14,
      gamesRemaining: 6,
    };

    const check = verifyBaselineIsolation(baseline, universePlayers);
    assert.equal(check.isolated, true, 'Mutating universe must never alter baseline snapshot');
    assert.equal(check.baselineChecksumValid, true, 'Baseline checksum must remain intact');
    assert.equal(check.teamChangesDetected, 1);
    assert.equal(check.overallChangesDetected, 1);
    assert.equal(baseline.players[firstPlayerId].teamId, originalTeam);
    assert.equal(baseline.players[firstPlayerId].overall, originalOvr);
  });

  it('derives career chapters, signature moments, memory, 11-dimension reputation, media feed, and markdown documentary', () => {
    const career = createDemoAutostartCareer();
    const chapters = deriveCareerChapters(career);
    assert.ok(chapters.length >= 1, 'Expected at least 1 documentary chapter');

    const moments = extractSignatureMoments(career);
    assert.ok(Array.isArray(moments));

    const memory = buildBasketballMemory(career);
    assert.ok(Array.isArray(memory.rivalries));
    assert.ok(typeof memory.seasonReview.statLine === 'string');

    const rep = computeMultidimensionalReputation(career);
    const repKeys = Object.keys(rep) as (keyof typeof rep)[];
    assert.equal(repKeys.length, 11, 'Expected exactly 11 reputation dimensions');
    for (const k of repKeys) {
      assert.ok(rep[k] >= 20 && rep[k] <= 99, `Reputation dimension ${k}=${rep[k]} out of [20, 99]`);
    }

    const media = buildEvidenceMediaFeed(career);
    assert.ok(media.length >= 2, 'Expected evidence-based media items');
    assert.ok(media.every((m) => m.evidenceTag && m.evidenceTag.length > 0), 'Every media item must cite concrete evidence');

    const md = exportCareerDocumentaryMarkdown(career);
    assert.ok(md.includes('Career Documentary') && md.includes('Reputation Ledger'));
  });

  it('computes 14-role mastery, Identity DNA, and role-aware aging curves cleanly', () => {
    const career = createDemoAutostartCareer();
    const user = career.players[career.myPlayer.playerId];
    const roles = computePlayerRoleMastery(user);
    assert.equal(roles.length, 14, 'Expected exactly 14 tactical roles');

    const dna = buildPlayerIdentityDNACard(user);
    assert.ok(dna.signatureStrengths.length === 3);
    assert.ok(dna.preferredZones.length === 5);
    assert.ok(dna.fitAnalysis.roleFit >= 50 && dna.fitAnalysis.roleFit <= 99);

    // Young prospect grows, veteran 35-year-old loses physical athleticism faster than IQ/craft
    const young = { ...user, age: 20, potential: Math.max(92, user.overall + 10) };
    const vet = { ...user, age: 35, overall: 86 };

    const youngArc = projectCareerArc(young);
    const vetArc = projectCareerArc(vet);
    assert.equal(youngArc.currentPhase, 'Developing Prospect');
    assert.equal(vetArc.currentPhase, 'Twilight');
    assert.ok(vetArc.projections[0].athleticismDelta < vetArc.projections[0].skillCraftDelta);

    const stepYoung = applySeasonProgressionStep(young, 'Basketball Development', () => 0.5);
    const stepVet = applySeasonProgressionStep(vet, 'Recovery & Wellbeing', () => 0.5);
    assert.ok(stepYoung.skillCraftDeltaAvg > 0, 'Young prospect skill craft should increase');
    assert.ok(stepVet.athleticismDeltaAvg < stepVet.iqDeltaAvg, '36yo veteran athleticism must decline faster than IQ');
  });
});
