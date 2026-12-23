import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildInitialNBATeams } from '../../src/data/nba/teams';
import { buildInitialNBAPlayers } from '../../src/data/nba/rosters';
import { simulateBasketballGame } from '../../src/engine/simulation/matchEngine';
import { CALIBRATED_SIM_CONFIG_V2 } from '../../src/engine/simulation/simConfig';
import { exportSimLabRunToCSV, runSimLabBenchmark } from '../../src/engine/simulation/simLabEngine';

describe('Statistical Calibration Part 2 (v2.1 Engine & 2025-26 Historical Accuracy)', () => {
  const fullSeason = runSimLabBenchmark('1_NBA_SEASON', CALIBRATED_SIM_CONFIG_V2, 202601, {
    timelineMode: 'HISTORICAL_ACCURACY',
    referenceSeason: '2025-26',
  });

  it('produces realistic 2025-26 NBA team averages across a full 82-game season', () => {
    const t = fullSeason.teamAverages;
    assert.ok(t.ppg >= 108 && t.ppg <= 118, `Team PPG ${t.ppg} outside [108, 118]`);
    assert.ok(t.rpg >= 41.5 && t.rpg <= 46.5, `Team RPG ${t.rpg} outside [41.5, 46.5]`);
    assert.ok(t.apg >= 23.5 && t.apg <= 28.5, `Team APG ${t.apg} outside [23.5, 28.5]`);
    assert.ok(t.spg >= 7.0 && t.spg <= 9.0, `Team SPG ${t.spg} outside [7.0, 9.0]`);
    assert.ok(t.bpg >= 4.3 && t.bpg <= 5.6, `Team BPG ${t.bpg} outside [4.3, 5.6]`);
    assert.ok(t.fgPct >= 45.0 && t.fgPct <= 48.5, `Team FG% ${t.fgPct} outside [45.0, 48.5]`);
    assert.ok(t.tpPct >= 34.0 && t.tpPct <= 38.0, `Team 3P% ${t.tpPct} outside [34.0, 38.0]`);
    assert.ok(t.tsPct >= 55.5 && t.tsPct <= 59.5, `Team TS% ${t.tsPct} outside [55.5, 59.5]`);
  });

  it('eliminates assist tail inflation (<= 5 players at 9+ APG, top APG realistic)', () => {
    assert.ok(
      fullSeason.thresholdCounts.apg9Plus <= 5,
      `Expected <= 5 players with 9+ APG, got ${fullSeason.thresholdCounts.apg9Plus}`,
    );
    const topAst = fullSeason.leaderboards.apg[0];
    assert.ok(topAst && topAst.apg <= 11.8, `Top APG ${topAst?.apg} unexpectedly inflated`);
    assert.ok(fullSeason.leaderboards.apg.length >= 40, 'SimLab should return Top-50 qualified leaders');
    assert.ok(
      fullSeason.percentiles.every((p) => typeof p.p95 === 'number' && p.p95 >= p.p90 && p.p99 >= p.p95),
      'Percentiles should include valid monotonic P95 column',
    );
  });

  it('maintains realistic scoring & usage balance with frontcourt star representation', () => {
    const topUsage = fullSeason.leaderboards.usgPct[0];
    assert.ok(topUsage && topUsage.usgPct < 39.5, `Top USG% ${topUsage?.usgPct} exceeded 39.5% guard`);
    const top15Scorers = fullSeason.leaderboards.ppg.slice(0, 15);
    const frontcourtCount = top15Scorers.filter((p) => p.position === 'PF' || p.position === 'C' || p.position === 'SF').length;
    assert.ok(frontcourtCount >= 4, `Expected >= 4 frontcourt/wing stars in top 15 PPG, got ${frontcourtCount}`);
  });

  it('preserves Wembanyama rim-protection outlier while keeping non-shot-blocking centers realistic', () => {
    const top5Blockers = fullSeason.leaderboards.bpg.slice(0, 5);
    const wembyInTop3 = top5Blockers.slice(0, 3).some((p) => p.name.toLowerCase().includes('wembanyama'));
    assert.ok(wembyInTop3, `Expected Wembanyama in top 3 BPG, got: ${top5Blockers.map((x) => `${x.name} (${x.bpg})`).join(', ')}`);

    const vuc = fullSeason.leaderboards.bpg.find((p) => p.name.toLowerCase().includes('vucevic') || p.name.toLowerCase().includes('vučević'));
    if (vuc) {
      assert.ok(vuc.bpg < 1.5, `Expected Vucevic BPG < 1.5, got ${vuc.bpg}`);
    }
  });

  it('enforces 2025-26 historical absences (Lillard, Haliburton, Irving = 0 GP) in HISTORICAL_ACCURACY and allows them in ALTERNATE_UNIVERSE', () => {
    assert.ok(fullSeason.historicalAbsences.length >= 3, 'Should track at least 3 verified 2025-26 season-ending absences');
    for (const ha of fullSeason.historicalAbsences) {
      assert.equal(
        ha.gamesPlayedInRun,
        0,
        `Expected ${ha.name} to have 0 GP in HISTORICAL_ACCURACY, got ${ha.gamesPlayedInRun}`,
      );
      assert.ok(ha.sourceUrl.startsWith('https://www.nba.com/'), `Expected primary NBA.com source for ${ha.name}`);
    }

    const altRun = runSimLabBenchmark('100_GAMES', CALIBRATED_SIM_CONFIG_V2, 202601, {
      timelineMode: 'ALTERNATE_UNIVERSE',
      referenceSeason: '2025-26',
    });
    const activeInAlt = altRun.historicalAbsences.filter((ha) => ha.gamesPlayedInRun > 0);
    assert.ok(activeInAlt.length >= 2, 'Historically injured stars should be active in ALTERNATE_UNIVERSE mode');
  });

  it('reconciles 1:1 shot/assist event links and separates rim contests & deflections in detailed game box scores', () => {
    const teams = buildInitialNBATeams();
    const players = buildInitialNBAPlayers();
    const bos = teams['nba_bos'];
    const okc = teams['nba_okc'];
    const bosRoster = Object.values(players).filter((p) => p.teamId === bos.id);
    const okcRoster = Object.values(players).filter((p) => p.teamId === okc.id);

    const box = simulateBasketballGame({
      gameId: 'cal_detail_test',
      date: '2026-01-20',
      seasonLabel: '2025-26',
      league: 'NBA',
      competitionType: 'NBA Regular Season',
      rulesetId: 'NBA_PRO',
      home: { id: bos.id, name: bos.fullName, abbr: bos.abbr, pace: bos.pace, coachingStyle: bos.coachingStyle, roster: bosRoster },
      away: { id: okc.id, name: okc.fullName, abbr: okc.abbr, pace: okc.pace, coachingStyle: okc.coachingStyle, roster: okcRoster },
      seed: 99123,
      detailed: true,
      simConfig: CALIBRATED_SIM_CONFIG_V2,
    });

    const assistedEvents = box.playByPlay.filter((ev) => Boolean(ev.assistEventId));
    const uniqueShotIds = new Set(assistedEvents.map((ev) => ev.madeShotEventId));
    assert.equal(uniqueShotIds.size, assistedEvents.length, 'Every assistEventId must map 1:1 to a unique madeShotEventId');

    for (const side of [box.home, box.away]) {
      for (const line of side.players) {
        assert.ok((line.rimContests ?? 0) >= line.blocks, `rimContests (${line.rimContests}) must be >= blocks (${line.blocks})`);
        assert.ok((line.deflections ?? 0) >= line.steals, `deflections (${line.deflections}) must be >= steals (${line.steals})`);
      }
    }

    const csv = exportSimLabRunToCSV(fullSeason, 'ppg');
    assert.ok(csv.includes('OffensiveRole') && csv.includes('PTS/36') && csv.includes('PTS/100'));
  });
});
