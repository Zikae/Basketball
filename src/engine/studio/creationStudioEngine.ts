import { CoachingStyle, CompetitionRulesetId, Position } from '../../types/basketball';
import {
  CourtArenaDesign,
  CustomLeagueConfig,
  CustomLeagueTemplate,
  CustomTeamDesign,
  StudioAssetsStore,
  UniformContrastReport,
  UniformKit,
  UniversePlayer,
  VectorLogoDesign,
  WomensBracketMatchup,
} from '../../types/universe';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { createUniversePlayer } from '../universe/playerFactory';

/* ========================= WCAG CONTRAST VALIDATOR ========================= */

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [15, 23, 42];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function validateUniformContrast(kit: UniformKit): UniformContrastReport {
  const numRatio = computeContrastRatio(kit.baseColor, kit.numberColor);
  const wordRatio = computeContrastRatio(kit.baseColor, kit.wordmarkColor);
  const minRatio = Math.min(numRatio, wordRatio);
  const wcagPass = minRatio >= 4.5;
  return {
    kitLabel: kit.label,
    contrastRatio: minRatio,
    wcagPass,
    warning: wcagPass
      ? null
      : `Low legibility (${minRatio}:1). Increase contrast between jersey base and number/wordmark to at least 4.5:1.`,
  };
}

/* ========================= SVG VECTOR LOGO SERIALIZER ========================= */

export function renderLogoToSvgString(logo: VectorLogoDesign): string {
  const safeMono = (logo.monogram || 'CL').replace(/[<>&"']/g, '').toUpperCase().slice(0, 4);
  const shapeMarkup =
    logo.shape === 'circle'
      ? `<circle cx="100" cy="100" r="82" fill="${logo.primaryColor}" stroke="${logo.secondaryColor}" stroke-width="${logo.outlineWidth}" />`
      : logo.shape === 'hexagon'
      ? `<polygon points="100,14 176,57 176,143 100,186 24,143 24,57" fill="${logo.primaryColor}" stroke="${logo.secondaryColor}" stroke-width="${logo.outlineWidth}" />`
      : logo.shape === 'diamond'
      ? `<polygon points="100,12 188,100 100,188 12,100" fill="${logo.primaryColor}" stroke="${logo.secondaryColor}" stroke-width="${logo.outlineWidth}" />`
      : logo.shape === 'basketball'
      ? `<circle cx="100" cy="100" r="82" fill="${logo.primaryColor}" stroke="${logo.secondaryColor}" stroke-width="${logo.outlineWidth}" /><path d="M18 100 H182 M100 18 V182 M42 42 Q100 95 42 158 M158 42 Q100 95 158 158" fill="none" stroke="${logo.accentColor}" stroke-width="4" opacity="0.55" />`
      : `<path d="M100 14 L174 42 V108 C174 150 142 174 100 188 C58 174 26 150 26 108 V42 Z" fill="${logo.primaryColor}" stroke="${logo.secondaryColor}" stroke-width="${logo.outlineWidth}" />`;

  const patternMarkup =
    logo.pattern === 'split'
      ? `<rect x="100" y="18" width="80" height="164" fill="${logo.accentColor}" opacity="0.22" />`
      : logo.pattern === 'stripes'
      ? `<rect x="52" y="24" width="14" height="152" fill="${logo.accentColor}" opacity="0.24" /><rect x="134" y="24" width="14" height="152" fill="${logo.accentColor}" opacity="0.24" />`
      : logo.pattern === 'ring'
      ? `<circle cx="100" cy="100" r="64" fill="none" stroke="${logo.accentColor}" stroke-width="5" opacity="0.65" />`
      : logo.pattern === 'chevron'
      ? `<polygon points="36,132 100,82 164,132 164,154 100,104 36,154" fill="${logo.accentColor}" opacity="0.32" />`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <g transform="translate(100 100) scale(${logo.scale}) rotate(${logo.rotation}) translate(-100 -100)">
    ${shapeMarkup}
    ${patternMarkup}
    <text x="100" y="114" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="800" font-size="${safeMono.length >= 4 ? 42 : 52}" fill="${logo.secondaryColor}" letter-spacing="2">${safeMono}</text>
  </g>
</svg>`;
}

/* ========================= DEFAULT STUDIO SEED & BUILDERS ========================= */

const STUDIO_POS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF', 'PF', 'C'];
const STUDIO_NAMES: [string, string][] = [
  ['Devon', 'Mercer'],
  ['Kieran', 'Holt'],
  ['Marcus', 'Vega'],
  ['Julian', 'Sloane'],
  ['Tariq', 'Okafor'],
  ['Nolan', 'Price'],
  ['Dante', 'Romero'],
  ['Caleb', 'Sterling'],
  ['Isaiah', 'Gentry'],
  ['Malik', 'Benson'],
];

export function generateCustomTeamRoster(
  teamId: string,
  baseOvr = 80,
  gender: 'M' | 'W' = 'M',
): UniversePlayer[] {
  return STUDIO_POS.map((pos, idx) => {
    const [fn, ln] = STUDIO_NAMES[idx % STUDIO_NAMES.length];
    const ht =
      gender === 'M'
        ? pos === 'C'
          ? 83
          : pos === 'PF'
          ? 81
          : pos === 'SF'
          ? 79
          : pos === 'SG'
          ? 77
          : 74
        : pos === 'C'
        ? 76
        : pos === 'PF'
        ? 74
        : pos === 'SF'
        ? 72
        : pos === 'SG'
        ? 70
        : 68;
    return createUniversePlayer({
      id: `${teamId}_cp_${idx + 1}`,
      firstName: fn,
      lastName: `${ln}`,
      position: pos,
      age: 21 + (idx % 8),
      heightInches: ht,
      weightLbs: gender === 'M' ? ht * 2 + 52 : ht * 2 + 18,
      jerseyNumber: 1 + idx * 4,
      teamId,
      league: 'NBA',
      targetOvr: Math.max(70, Math.min(93, baseOvr + (idx < 2 ? 7 : idx < 5 ? 2 : -4))),
      archetype: idx === 0 ? 'Franchise Lead Guard' : idx === 1 ? 'Two-Way Wing Star' : 'Custom League Contributor',
      gender,
      provenanceClass: 'user_created',
      universeRatingContext: 'CUSTOM_SIM_OVR',
      nationalityCode: 'US',
    });
  });
}

export function createCustomTeamDesign(input: {
  id?: string;
  city: string;
  name: string;
  abbr: string;
  conference?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  arenaName?: string;
  coachingStyle?: CoachingStyle;
  baseOvr?: number;
}): { team: CustomTeamDesign; players: UniversePlayer[] } {
  const id = input.id ?? `custom_team_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const abbr = input.abbr.toUpperCase().slice(0, 4) || 'CTM';
  const accent = input.accentColor ?? '#F59E0B';
  const players = generateCustomTeamRoster(id, input.baseOvr ?? 80);

  const team: CustomTeamDesign = {
    id,
    city: input.city,
    name: input.name,
    fullName: `${input.city} ${input.name}`,
    abbr,
    conference: input.conference ?? 'Custom Conference',
    coachingStyle: input.coachingStyle ?? 'Fast Pace',
    pace: 96,
    logo: {
      shape: 'shield',
      pattern: 'chevron',
      monogram: abbr,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      accentColor: accent,
      outlineWidth: 5,
      scale: 1,
      rotation: 0,
    },
    uniforms: {
      home: {
        label: 'Home',
        baseColor: '#F8FAFC',
        trimColor: input.primaryColor,
        numberColor: input.primaryColor,
        wordmarkColor: input.primaryColor,
        pattern: 'side_panels',
        wordmark: input.name.toUpperCase(),
        sampleNumber: '23',
      },
      away: {
        label: 'Away',
        baseColor: input.primaryColor,
        trimColor: accent,
        numberColor: '#FFFFFF',
        wordmarkColor: '#FFFFFF',
        pattern: 'chest_band',
        wordmark: input.city.toUpperCase(),
        sampleNumber: '23',
      },
      alternate: {
        label: 'Alternate',
        baseColor: '#0F172A',
        trimColor: accent,
        numberColor: accent,
        wordmarkColor: '#F8FAFC',
        pattern: 'pinstripes',
        wordmark: abbr,
        sampleNumber: '23',
      },
    },
    court: {
      arenaName: input.arenaName ?? `${input.city} Center`,
      capacity: 18500,
      woodTone: 'maple_light',
      paintColor: input.primaryColor,
      borderColor: '#0F172A',
      lineColor: '#FFFFFF',
      threePointFillColor: '#E8CFA8',
      baselineText: `${input.city.toUpperCase()} ${input.name.toUpperCase()}`,
      centerLogoScale: 1,
      lightingMood: 'Bright Broadcast',
    },
    rosterIds: players.map((p) => p.id),
    provenanceClass: 'user_created',
    createdAt: new Date().toISOString(),
  };

  return { team, players };
}

export function createDefaultStudioAssets(): StudioAssetsStore {
  const presets = [
    createCustomTeamDesign({
      id: 'custom_team_seattle_emeralds',
      city: 'Seattle',
      name: 'Emeralds',
      abbr: 'SEA',
      conference: 'Pacific',
      primaryColor: '#047857',
      secondaryColor: '#FDE047',
      accentColor: '#10B981',
      arenaName: 'Emerald Sound Arena',
      baseOvr: 84,
    }),
    createCustomTeamDesign({
      id: 'custom_team_vegas_royals',
      city: 'Las Vegas',
      name: 'Royals',
      abbr: 'LVR',
      conference: 'Pacific',
      primaryColor: '#7C2D12',
      secondaryColor: '#FBBF24',
      accentColor: '#F59E0B',
      arenaName: 'Mojave Dome',
      baseOvr: 83,
    }),
    createCustomTeamDesign({
      id: 'custom_team_vancouver_pines',
      city: 'Vancouver',
      name: 'Pines',
      abbr: 'VAN',
      conference: 'Northwest',
      primaryColor: '#0E7490',
      secondaryColor: '#F8FAFC',
      accentColor: '#38BDF8',
      arenaName: 'Cascadia Pavilion',
      baseOvr: 81,
    }),
    createCustomTeamDesign({
      id: 'custom_team_montreal_nordics',
      city: 'Montreal',
      name: 'Nordics',
      abbr: 'MTL',
      conference: 'Atlantic',
      primaryColor: '#1D4ED8',
      secondaryColor: '#FFFFFF',
      accentColor: '#EF4444',
      arenaName: 'Centre Saint-Laurent',
      baseOvr: 82,
    }),
  ];

  const teams = presets.map((p) => p.team);
  const players = presets.flatMap((p) => p.players);

  const starterLeague: CustomLeagueConfig = {
    id: 'custom_league_expansion_cup',
    name: 'North American Expansion Premier League',
    shortName: 'NAEPL',
    template: 'PROMO_RELEGATION',
    rulesetId: 'NBA_PRO',
    teamIds: teams.map((t) => t.id),
    gamesPerTeam: 12,
    playoffTeams: 4,
    seriesLength: 1,
    salaryCapEnabled: true,
    salaryCapM: 140.5,
    promotionSlots: 1,
    createdAt: new Date().toISOString(),
    lastSeasonResult: null,
  };

  return {
    teams,
    players,
    leagues: [starterLeague],
    updatedAt: new Date().toISOString(),
  };
}

/* ========================= CUSTOM LEAGUE VALIDATOR & SIMULATOR ========================= */

export function validateCustomLeagueConfig(config: CustomLeagueConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!config.name.trim()) errors.push('League name is required.');
  if (config.teamIds.length < 4) errors.push('Custom league requires at least 4 teams.');
  if (config.playoffTeams < 2 || config.playoffTeams > config.teamIds.length) {
    errors.push(`Playoff teams (${config.playoffTeams}) must be between 2 and total teams (${config.teamIds.length}).`);
  }
  if (![2, 4, 8, 16].includes(config.playoffTeams)) {
    errors.push('Playoff bracket size must be a power of 2 (2, 4, 8, or 16).');
  }
  if (config.gamesPerTeam < 2 || config.gamesPerTeam > 82) {
    errors.push('Games per team must be between 2 and 82.');
  }
  return { valid: errors.length === 0, errors };
}

export function getTemplateDefaults(template: CustomLeagueTemplate): {
  rulesetId: CompetitionRulesetId;
  gamesPerTeam: number;
  playoffTeams: number;
  salaryCapEnabled: boolean;
  promotionSlots: number;
} {
  switch (template) {
    case 'WNBA_STYLE':
      return { rulesetId: 'WNBA_PRO', gamesPerTeam: 24, playoffTeams: 4, salaryCapEnabled: true, promotionSlots: 0 };
    case 'COLLEGE_CONFERENCE':
      return { rulesetId: 'NCAA_D1', gamesPerTeam: 18, playoffTeams: 4, salaryCapEnabled: false, promotionSlots: 0 };
    case 'EURO_PRO':
      return { rulesetId: 'FIBA_PRO', gamesPerTeam: 20, playoffTeams: 4, salaryCapEnabled: false, promotionSlots: 0 };
    case 'PROMO_RELEGATION':
      return { rulesetId: 'FIBA_PRO', gamesPerTeam: 14, playoffTeams: 4, salaryCapEnabled: false, promotionSlots: 1 };
    case 'KNOCKOUT_CUP':
      return { rulesetId: 'FIBA_NATIONAL_TEAM', gamesPerTeam: 6, playoffTeams: 4, salaryCapEnabled: false, promotionSlots: 0 };
    default:
      return { rulesetId: 'NBA_PRO', gamesPerTeam: 18, playoffTeams: 4, salaryCapEnabled: true, promotionSlots: 0 };
  }
}

export function simulateCustomLeagueSeason(
  league: CustomLeagueConfig,
  allTeams: CustomTeamDesign[],
  allPlayers: UniversePlayer[],
  seedOffset = 808,
): CustomLeagueConfig {
  const check = validateCustomLeagueConfig(league);
  if (!check.valid) return league;

  const teamMap = new Map(allTeams.map((t) => [t.id, t]));
  const playerMap = new Map(allPlayers.map((p) => [p.id, p]));
  const teams = league.teamIds.map((id) => teamMap.get(id)).filter((t): t is CustomTeamDesign => Boolean(t));
  if (teams.length < 4) return league;

  const rec: Record<string, { wins: number; losses: number; pf: number; pa: number }> = {};
  for (const t of teams) rec[t.id] = { wins: 0, losses: 0, pf: 0, pa: 0 };
  const pScores: Record<string, { name: string; score: number }> = {};

  const rounds = Math.max(2, Math.round(league.gamesPerTeam / Math.max(1, teams.length - 1)));
  let gIdx = 0;
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        gIdx++;
        const home = r % 2 === 0 ? teams[i] : teams[j];
        const away = r % 2 === 0 ? teams[j] : teams[i];
        const box = simulateBasketballGame({
          gameId: `cl_${league.id}_${gIdx}_${seedOffset}`,
          date: `2026-01-${String(1 + (gIdx % 28)).padStart(2, '0')}`,
          seasonLabel: '2025–26',
          league: league.rulesetId.startsWith('NCAA') ? 'NCAA' : league.rulesetId === 'NBA_PRO' || league.rulesetId.startsWith('ERA_') ? 'NBA' : 'INTL',
          rulesetId: league.rulesetId,
          competitionType: 'NBA Regular Season',
          home: {
            id: home.id,
            name: home.fullName,
            abbr: home.abbr,
            pace: home.pace,
            coachingStyle: home.coachingStyle,
            roster: home.rosterIds.map((id) => playerMap.get(id)).filter((p): p is UniversePlayer => Boolean(p)),
          },
          away: {
            id: away.id,
            name: away.fullName,
            abbr: away.abbr,
            pace: away.pace,
            coachingStyle: away.coachingStyle,
            roster: away.rosterIds.map((id) => playerMap.get(id)).filter((p): p is UniversePlayer => Boolean(p)),
          },
          seed: seedOffset * 1000 + gIdx,
        });
        rec[home.id].pf += box.home.points;
        rec[home.id].pa += box.away.points;
        rec[away.id].pf += box.away.points;
        rec[away.id].pa += box.home.points;
        if (box.home.points >= box.away.points) {
          rec[home.id].wins++;
          rec[away.id].losses++;
        } else {
          rec[away.id].wins++;
          rec[home.id].losses++;
        }
        for (const side of [box.home, box.away]) {
          for (const p of side.players) {
            if (!pScores[p.playerId]) pScores[p.playerId] = { name: p.playerName, score: 0 };
            pScores[p.playerId].score += p.gameScore;
          }
        }
      }
    }
  }

  const standings = teams
    .map((t) => {
      const r = rec[t.id];
      const gp = Math.max(1, r.wins + r.losses);
      return {
        teamId: t.id,
        teamName: t.fullName,
        abbr: t.abbr,
        wins: r.wins,
        losses: r.losses,
        ppg: Number((r.pf / gp).toFixed(1)),
        oppPpg: Number((r.pa / gp).toFixed(1)),
      };
    })
    .sort((a, b) => b.wins - a.wins || (b.ppg - b.oppPpg) - (a.ppg - a.oppPpg));

  // Knockout Playoffs (Top 2 or Top 4)
  const bracket: WomensBracketMatchup[] = [];
  const seeded = standings.slice(0, Math.min(4, league.playoffTeams)).map((s, idx) => ({
    team: teamMap.get(s.teamId)!,
    seed: idx + 1,
  }));

  const simMatch = (id: string, round: number, roundName: string, a: typeof seeded[0], b: typeof seeded[0], salt: number) => {
    const box = simulateBasketballGame({
      gameId: `cl_po_${league.id}_${id}_${seedOffset}`,
      date: '2026-05-20',
      seasonLabel: '2025–26',
      league: league.rulesetId === 'NBA_PRO' ? 'NBA' : 'INTL',
      rulesetId: league.rulesetId,
      competitionType: 'NBA Playoffs',
      home: {
        id: a.team.id,
        name: a.team.fullName,
        abbr: a.team.abbr,
        pace: a.team.pace,
        coachingStyle: a.team.coachingStyle,
        roster: a.team.rosterIds.map((pid) => playerMap.get(pid)).filter((p): p is UniversePlayer => Boolean(p)),
      },
      away: {
        id: b.team.id,
        name: b.team.fullName,
        abbr: b.team.abbr,
        pace: b.team.pace,
        coachingStyle: b.team.coachingStyle,
        roster: b.team.rosterIds.map((pid) => playerMap.get(pid)).filter((p): p is UniversePlayer => Boolean(p)),
      },
      importance: 1.15,
      seed: seedOffset * 400 + salt,
    });
    const winner = box.home.points >= box.away.points ? a : b;
    bracket.push({
      id,
      round,
      roundName,
      seedA: a.seed,
      seedB: b.seed,
      teamAId: a.team.id,
      teamBId: b.team.id,
      scoreA: box.home.points,
      scoreB: box.away.points,
      winnerId: winner.team.id,
      boxScoreId: box.gameId,
    });
    return winner;
  };

  let champion: typeof seeded[0];
  if (seeded.length >= 4) {
    const w1 = simMatch('sf1', 1, 'Semifinal', seeded[0], seeded[3], 10);
    const w2 = simMatch('sf2', 1, 'Semifinal', seeded[1], seeded[2], 20);
    champion = simMatch('final', 2, 'League Championship', w1, w2, 30);
  } else {
    champion = simMatch('final', 1, 'League Championship', seeded[0], seeded[1], 30);
  }

  const mvp = Object.values(pScores).sort((a, b) => b.score - a.score)[0];
  const promotedTeamNames =
    league.template === 'PROMO_RELEGATION' && league.promotionSlots > 0
      ? standings.slice(0, league.promotionSlots).map((s) => s.teamName)
      : [];
  const relegatedTeamNames =
    league.template === 'PROMO_RELEGATION' && league.promotionSlots > 0
      ? standings.slice(-league.promotionSlots).map((s) => s.teamName)
      : [];

  return {
    ...league,
    lastSeasonResult: {
      seasonLabel: '2025–26',
      standings,
      championTeamId: champion.team.id,
      championTeamName: champion.team.fullName,
      mvpName: mvp?.name ?? 'League MVP',
      promotedTeamNames,
      relegatedTeamNames,
      playoffs: bracket,
    },
  };
}
