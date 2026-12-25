import {
  CollegeTeam,
  InternationalClub,
  LeagueType,
  NBATeam,
  Player,
  Position,
} from '../../types/basketball';
import {
  CollegeRecruitTarget,
  CustomPlayDiagram,
  DepthChartConfig,
  DraftPickAsset,
  ExpansionDraftState,
  FantasyDraftState,
  FranchiseDifficultyPreset,
  FranchiseModeType,
  FranchisePhilosophy,
  FranchiseScenarioId,
  FranchiseSettings,
  FranchiseState,
  IntlAcademyProspect,
  ManagerRolePreset,
  OffensiveSystem,
  DefensiveIdentity,
  OwnerObjective,
  PlayerOrgRole,
  ScoutedProspect,
  SituationalPreset,
  StaffMember,
  TeamFinancialState,
  TeamTacticalProfile,
} from '../../types/franchise';
import { buildInitialNBATeams } from '../../data/nba/teams';
import { buildInitialNBAPlayers, createEmptyStats } from '../../data/nba/rosters';
import { COLLEGE_CONFERENCES } from '../../data/college/conferences';
import { buildInitialCollegeTeams } from '../../data/college/schools';
import { buildInitialCollegePlayers } from '../../data/college/rosters';
import { buildInitialHighSchoolTeams } from '../../data/highSchool/schools';
import {
  INTERNATIONAL_COUNTRIES,
  INTERNATIONAL_LEAGUES,
} from '../../data/international/countriesAndLeagues';
import { buildInitialInternationalClubs } from '../../data/international/clubs';
import { buildInitialInternationalPlayers } from '../../data/international/rosters';
import { generateCollegeSchedule, generateNBASchedule } from '../scheduling/scheduleEngine';
import { generateInternationalSchedule } from '../global/globalSeasonEngine';
import { createSeededRng } from '../simulation/matchEngine';
import { calculateOverallRating } from '../ratings/overall';
import { evaluateBadges } from '../../data/badges';
import { applyArchetype } from '../../data/archetypes';
import { CURRENT_FRANCHISE_SAVE_VERSION } from '../../services/saves/franchiseSaveManager';
import { SIM_ENGINE_VERSION } from '../simulation/simConfig';
import { ensureLeagueOperationsState } from '../leagueOps';

export interface FranchiseCreationInput {
  slotId: number;
  saveName: string;
  managerName: string;
  mode: FranchiseModeType;
  role: ManagerRolePreset;
  scenario: FranchiseScenarioId;
  activeLeague: LeagueType;
  teamId: string;
  difficulty: FranchiseDifficultyPreset;
  philosophy: FranchisePhilosophy;
  strictSalaryCap: boolean;
  strictRosterRules: boolean;
  injuriesEnabled: boolean;
  scoutingFogOfWar: boolean;
  seed?: number;
  // Optional Expansion Team Configuration
  expansionTeam?: {
    city: string;
    name: string;
    abbr: string;
    conference: 'East' | 'West';
    division: 'Atlantic' | 'Central' | 'Southeast' | 'Northwest' | 'Pacific' | 'Southwest';
    primaryColor: string;
    secondaryColor: string;
    arena: string;
    arenaCapacity: number;
  };
}

const PHILOSOPHIES: FranchisePhilosophy[] = [
  'Draft and Develop',
  'Win Now',
  'Youth Movement',
  'Star-Driven Contender',
  'Defensive Identity',
  'Pace and Space',
  'International Talent Pipeline',
  'Financial Flexibility',
  'Balanced Sustainable Contender',
];

const FIRST_NAMES = [
  'Marcus', 'Jalen', 'Devon', 'Caleb', 'Trey', 'Xavier', 'Noah', 'Elijah', 'Isaiah', 'Malik',
  'Kieran', 'Mateo', 'Luka', 'Nikola', 'Soren', 'Hugo', 'Bastian', 'Tomas', 'Dario', 'Kenji',
  'Amari', 'Camden', 'Bryce', 'Nolan', 'Darius', 'Julian', 'Aiden', 'Gavin', 'Tyrese', 'Zion',
];
const LAST_NAMES = [
  'Vance', 'Brooks', 'Mercer', 'Holloway', 'Sterling', 'Carter', 'Mitchell', 'Redmond', 'Kessler', 'Novak',
  'Petrovic', 'Bianchi', 'Moreau', 'Sato', 'Diallo', 'Alvarez', 'Lindqvist', 'Kowalski', 'Okafor', 'Thornton',
  'Whitaker', 'Caldwell', 'Simmons', 'Hargrove', 'Dalton', 'Maddox', 'Prescott', 'Benson', 'Coleman', 'Fields',
];

export function buildDefaultPlaybooks(): CustomPlayDiagram[] {
  return [
    {
      id: 'play_horns_flex',
      name: 'Horns High Ball-Screen',
      category: 'Horns',
      alignment: 'Horns',
      primaryOption: 'PG',
      secondaryOption: 'PF',
      actionSummary: 'Double elbow screen for lead guard with short-roll pop/dive read and weakside corner lift.',
      situationalTag: 'General',
      isCustom: false,
    },
    {
      id: 'play_5out_zoom',
      name: '5-Out Zoom DHO',
      category: 'Off-Ball Screen',
      alignment: '5-Out',
      primaryOption: 'SG',
      secondaryOption: 'SF',
      actionSummary: 'Pin-down into dribble hand-off at the slot creating catch-and-shoot 3s or downhill drives.',
      situationalTag: 'Need a 3',
      isCustom: false,
    },
    {
      id: 'play_spain_pnr',
      name: 'Spain Pick-and-Roll',
      category: 'Pick-and-Roll',
      alignment: '4-Out 1-In',
      primaryOption: 'PG',
      secondaryOption: 'C',
      actionSummary: 'High ball screen paired with a back-screen on the drop big for lob or pop-out three.',
      situationalTag: 'Need a 2',
      isCustom: false,
    },
    {
      id: 'play_clutch_iso',
      name: 'Empty-Side Iso Clearout',
      category: 'ATO / Clutch',
      alignment: '5-Out',
      primaryOption: 'SF',
      secondaryOption: 'PG',
      actionSummary: 'Clear strong side for primary closer with weakside stagger ready if double-team arrives.',
      situationalTag: 'Last Shot',
      isCustom: false,
    },
    {
      id: 'play_zone_flash',
      name: 'High-Post Zone Flash',
      category: 'Post-Up',
      alignment: 'Box',
      primaryOption: 'PF',
      secondaryOption: 'SG',
      actionSummary: 'Flash playmaking forward to the nail to collapse 2-3 zone and kick to opposite corner.',
      situationalTag: 'Against Zone',
      isCustom: false,
    },
  ];
}

export function buildDefaultSituationalPresets(): SituationalPreset[] {
  return [
    { situation: 'End of Quarter', offensiveSystem: 'Isolation-Heavy', defensiveIdentity: 'Switch-Heavy', pace: 45, threePointEmphasis: 65, intentionalFoul: false },
    { situation: 'Last Two Minutes', offensiveSystem: 'Spread Pick-and-Roll', defensiveIdentity: 'Switch-Heavy', pace: 48, threePointEmphasis: 60, intentionalFoul: false },
    { situation: 'Protecting Lead', offensiveSystem: 'Motion Offense', defensiveIdentity: 'Pack-the-Paint', pace: 38, threePointEmphasis: 45, intentionalFoul: false },
    { situation: 'Chasing Deficit', offensiveSystem: 'Pace-and-Space', defensiveIdentity: 'Full-Court Pressure', pace: 84, threePointEmphasis: 85, intentionalFoul: true },
    { situation: 'Need a Three', offensiveSystem: 'Five-Out', defensiveIdentity: 'Switch-Heavy', pace: 72, threePointEmphasis: 95, intentionalFoul: false },
    { situation: 'Need a Stop', offensiveSystem: 'Balanced Attack', defensiveIdentity: 'Switch-Heavy', pace: 50, threePointEmphasis: 50, intentionalFoul: false },
    { situation: 'Overtime', offensiveSystem: 'Spread Pick-and-Roll', defensiveIdentity: 'Man-to-Man', pace: 55, threePointEmphasis: 60, intentionalFoul: false },
  ];
}

export function createDefaultTacticalProfile(
  coachingStyle: string,
  pace = 55,
): TeamTacticalProfile {
  let offensiveSystem: OffensiveSystem = 'Balanced Attack';
  let defensiveIdentity: DefensiveIdentity = 'Man-to-Man';
  let threePointEmphasis = 56;
  let rimPressure = 58;
  let ballMovement = 60;

  if (coachingStyle === 'Pace & Space' || coachingStyle === 'Perimeter Oriented') {
    offensiveSystem = 'Pace-and-Space';
    threePointEmphasis = 76;
    ballMovement = 68;
  } else if (coachingStyle === 'Motion Offense') {
    offensiveSystem = 'Motion Offense';
    ballMovement = 78;
  } else if (coachingStyle === 'Pick-and-Roll Heavy') {
    offensiveSystem = 'Spread Pick-and-Roll';
    rimPressure = 68;
  } else if (coachingStyle === 'Fast Pace') {
    offensiveSystem = 'Transition-Heavy';
    rimPressure = 72;
  } else if (coachingStyle === 'Defense First' || coachingStyle === 'Switch-Heavy Defense') {
    defensiveIdentity = 'Switch-Heavy';
  } else if (coachingStyle === 'Post Centric') {
    offensiveSystem = 'Post-Centric';
    threePointEmphasis = 38;
    rimPressure = 74;
  }

  return {
    offensiveSystem,
    defensiveIdentity,
    pace: Math.max(30, Math.min(88, Math.round(pace > 85 ? 62 : pace < 50 ? 45 : pace - 18))),
    threePointEmphasis,
    rimPressure,
    midRangeFrequency: 35,
    ballMovement,
    offensiveReboundPriority: 52,
    defensivePressure: 58,
    helpDefense: 62,
    transitionDefense: 60,
    playbooks: buildDefaultPlaybooks(),
    situationalPresets: buildDefaultSituationalPresets(),
  };
}

export function buildDepthChartForTeam(roster: Player[]): DepthChartConfig {
  const sorted = [...roster].sort((a, b) => b.overall - a.overall);
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const starters: Record<Position, string> = { PG: '', SG: '', SF: '', PF: '', C: '' };
  const used = new Set<string>();

  for (const pos of positions) {
    const exact = sorted.find((p) => !used.has(p.id) && p.position === pos);
    const secondary = sorted.find((p) => !used.has(p.id) && p.secondaryPosition === pos);
    const fallback = sorted.find((p) => !used.has(p.id));
    const pick = exact ?? secondary ?? fallback;
    if (pick) {
      starters[pos] = pick.id;
      used.add(pick.id);
    }
  }

  const benchOrder = sorted.filter((p) => !used.has(p.id)).map((p) => p.id);
  const minuteTargets: Record<string, number> = {};
  const playerRoles: Record<string, PlayerOrgRole> = {};

  positions.forEach((pos, idx) => {
    const id = starters[pos];
    if (!id) return;
    const p = roster.find((x) => x.id === id);
    minuteTargets[id] = idx === 0 || (p && p.overall >= 88) ? 35 : 31;
    playerRoles[id] = p && p.overall >= 90 ? 'Franchise Player' : p && p.overall >= 84 ? 'Star' : 'Starter';
  });

  benchOrder.forEach((id, idx) => {
    const p = roster.find((x) => x.id === id);
    if (idx === 0) {
      minuteTargets[id] = 24;
      playerRoles[id] = 'Sixth Man';
    } else if (idx <= 2) {
      minuteTargets[id] = 18;
      playerRoles[id] = 'Key Rotation';
    } else if (idx <= 4) {
      minuteTargets[id] = 10;
      playerRoles[id] = p && p.age <= 22 ? 'Developmental Prospect' : 'Rotation';
    } else {
      minuteTargets[id] = 0;
      playerRoles[id] = 'Bench';
    }
  });

  const targetTotalMins = roster[0]?.league === 'NBA' ? 240 : 200;
  const activeMinuteIds = Object.keys(minuteTargets).filter((id) => minuteTargets[id] > 0);
  let currentTotal = activeMinuteIds.reduce((s, id) => s + minuteTargets[id], 0);
  if (activeMinuteIds.length > 0 && currentTotal > 0 && currentTotal !== targetTotalMins) {
    const scale = targetTotalMins / currentTotal;
    activeMinuteIds.forEach((id) => {
      minuteTargets[id] = Math.max(4, Math.round(minuteTargets[id] * scale));
    });
    currentTotal = activeMinuteIds.reduce((s, id) => s + minuteTargets[id], 0);
    let diff = targetTotalMins - currentTotal;
    let cursor = 0;
    while (diff !== 0 && activeMinuteIds.length > 0) {
      const id = activeMinuteIds[cursor % activeMinuteIds.length];
      if (diff > 0) {
        minuteTargets[id] += 1;
        diff -= 1;
      } else if (minuteTargets[id] > 4) {
        minuteTargets[id] -= 1;
        diff += 1;
      }
      cursor++;
      if (cursor > 100) break;
    }
  }

  const closing = Object.values(starters).filter(Boolean);
  const defensive = [...sorted].sort((a, b) => (b.attributes.perimeterDefense + b.attributes.interiorDefense) - (a.attributes.perimeterDefense + a.attributes.interiorDefense)).slice(0, 5).map((p) => p.id);
  const smallBall = [...sorted].sort((a, b) => (b.attributes.threePointShot + b.attributes.speed) - (a.attributes.threePointShot + a.attributes.speed)).slice(0, 5).map((p) => p.id);
  const big = [...sorted].sort((a, b) => b.heightInches - a.heightInches).slice(0, 5).map((p) => p.id);
  const shooting = [...sorted].sort((a, b) => b.attributes.threePointShot - a.attributes.threePointShot).slice(0, 5).map((p) => p.id);
  const development = [...sorted].sort((a, b) => a.age - b.age || b.potential - a.potential).slice(0, 5).map((p) => p.id);

  return {
    starters,
    benchOrder,
    inactiveIds: [],
    affiliateIds: [],
    minuteTargets,
    playerRoles,
    rolePromises: {},
    situationalLineups: { closing, defensive, smallBall, big, shooting, development },
  };
}

export function generateDraftClassProspects(
  seasonYear: number,
  seed: number,
  fogOfWar: boolean,
): ScoutedProspect[] {
  const rng = createSeededRng(seed + seasonYear * 7919);
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const archetypesByPos: Record<Position, string[]> = {
    PG: ['shot_creating_playmaker', 'two_way_floor_general', 'scoring_guard'],
    SG: ['three_and_d_wing', 'shot_creator', 'slashing_scorer'],
    SF: ['two_way_wing', 'point_forward', 'three_and_d_wing'],
    PF: ['stretch_four', 'two_way_forward', 'athletic_finisher'],
    C: ['rim_protecting_center', 'stretch_five', 'post_playmaker'],
  };
  const colleges = ['Duke', 'UConn', 'Kansas', 'North Carolina', 'Kentucky', 'Houston', 'Arizona', 'Gonzaga', 'Alabama', 'Purdue', 'Auburn', 'Tennessee', 'Baylor', 'Michigan State', 'UCLA'];
  const intlClubs = ['Real Madrid (ESP)', 'ASVEL (FRA)', 'Mega MIS (SRB)', 'Ratiopharm Ulm (GER)', 'Melbourne United (AUS)', 'Joventut Badalona (ESP)', 'Partizan (SRB)', 'Valencia Basket (ESP)'];
  const intlNations = ['French', 'Spanish', 'Serbian', 'German', 'Australian', 'Lithuanian', 'Canadian', 'Slovenian'];

  const prospects: ScoutedProspect[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < 60; i++) {
    let first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
    let last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    let full = `${first} ${last}`;
    let guard = 0;
    while (usedNames.has(full) && guard < 20) {
      first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
      last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
      full = `${first} ${last}`;
      guard++;
    }
    usedNames.add(full);

    const pos = positions[i % 5];
    const archList = archetypesByPos[pos];
    const archId = archList[Math.floor(rng() * archList.length)];
    const isIntl = rng() < 0.28;
    const originLeague: 'NCAA' | 'INTL' = isIntl ? 'INTL' : 'NCAA';
    const originTeamName = isIntl
      ? intlClubs[Math.floor(rng() * intlClubs.length)]
      : colleges[Math.floor(rng() * colleges.length)];
    const nationality = isIntl
      ? intlNations[Math.floor(rng() * intlNations.length)]
      : 'American';

    // Realistic talent distribution: only 2-4 true blue-chip lottery stars, gradual slope
    const tierBase =
      i < 4 ? 78 + Math.round(rng() * 5) :
      i < 14 ? 73 + Math.round(rng() * 5) :
      i < 30 ? 70 + Math.round(rng() * 4) :
      65 + Math.round(rng() * 5);

    const attrs = applyArchetype(pos, archId, tierBase);
    const trueOverall = calculateOverallRating(attrs, pos);
    const upsideBonus = i < 6 ? 11 + Math.round(rng() * 5) : i < 20 ? 7 + Math.round(rng() * 7) : 4 + Math.round(rng() * 7);
    const truePotential = Math.min(97, trueOverall + upsideBonus);

    const heightByPos: Record<Position, number> = { PG: 74, SG: 77, SF: 79, PF: 81, C: 84 };
    const heightInches = heightByPos[pos] + Math.round((rng() - 0.5) * 4);
    const weightLbs = Math.round(180 + (heightInches - 72) * 6.5 + (rng() - 0.5) * 16);

    const spread = fogOfWar ? 5 + Math.round(rng() * 4) : 1;
    const estOvrBias = Math.round((rng() - 0.5) * (fogOfWar ? 5 : 1));
    const estPotBias = Math.round((rng() - 0.5) * (fogOfWar ? 6 : 1));

    const tier: ScoutedProspect['tier'] =
      i < 14 ? 'Lottery' : i < 30 ? 'First Round' : i < 52 ? 'Second Round' : 'Undrafted';

    prospects.push({
      playerId: `pros_${seasonYear}_${i + 1}`,
      name: full,
      position: pos,
      age: 19 + Math.floor(rng() * 3),
      originLeague,
      originTeamName,
      nationality,
      heightInches,
      weightLbs,
      archetype: archId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      scoutingProgress: fogOfWar ? 20 + Math.round(rng() * 20) : 100,
      estimatedOvrMin: Math.max(58, trueOverall + estOvrBias - spread),
      estimatedOvrMax: Math.min(92, trueOverall + estOvrBias + spread),
      estimatedPotMin: Math.max(66, truePotential + estPotBias - spread - 1),
      estimatedPotMax: Math.min(99, truePotential + estPotBias + spread + 1),
      trueOverall,
      truePotential,
      attributes: attrs,
      tier,
      userBoardRank: i + 1,
      watchlisted: i < 5,
      workoutCompleted: false,
      combineAthleticGrade: ['A+', 'A', 'A-', 'B+', 'B', 'B-'][Math.min(5, Math.floor(rng() * 6))],
      scoutNotes: [
        isIntl
          ? `Experienced against senior FIBA pro competition with ${originTeamName}.`
          : `Produced strong conference tape at ${originTeamName}.`,
        attrs.threePointShot >= 78
          ? 'Projectable NBA three-point spacing upside.'
          : attrs.interiorDefense >= 78
          ? 'Impact rim protector with switchable defensive tools.'
          : 'High-motor playmaker with multi-positional versatility.',
      ],
      riskLevel: i < 8 ? 'Low' : rng() < 0.35 ? 'High' : 'Moderate',
    });
  }

  return prospects.sort((a, b) => b.estimatedOvrMax + b.estimatedPotMax - (a.estimatedOvrMax + a.estimatedPotMax))
    .map((p, idx) => ({ ...p, userBoardRank: idx + 1 }));
}

export function generateCollegeRecruitClass(
  seasonYear: number,
  userSchoolId: string,
  collegeTeams: Record<string, CollegeTeam>,
  seed: number,
): CollegeRecruitTarget[] {
  const rng = createSeededRng(seed + seasonYear * 3571);
  const schoolIds = Object.keys(collegeTeams);
  const userSchool = collegeTeams[userSchoolId];
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const states = ['CA', 'TX', 'FL', 'NY', 'IL', 'GA', 'NC', 'VA', 'IN', 'OH', 'PA', 'NJ', 'AZ', 'WA', 'MO'];
  const hsNames = [
    'Sierra Canyon School', 'Montverde Academy', 'IMG Academy', 'Oak Hill Academy',
    'Paul VI Catholic', 'Link Academy', 'Long Island Lutheran', 'Columbus HS',
    'DeMatha Catholic', 'Mater Dei HS', 'Duncanville HS', 'St. John Bosco',
    'Wheeler HS', 'La Lumiere School', 'Brewster Academy',
  ];
  const priorities: CollegeRecruitTarget['priorityFactor'][] = [
    'Playing Time', 'Prestige', 'NIL Opportunity', 'Proximity', 'Coach Trust',
  ];

  const list: CollegeRecruitTarget[] = [];
  for (let i = 0; i < 45; i++) {
    const first = FIRST_NAMES[(i * 7 + Math.floor(rng() * 10)) % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 5 + Math.floor(rng() * 10)) % LAST_NAMES.length];
    const pos = positions[i % 5];
    const isTransfer = i >= 30;
    const stars: 3 | 4 | 5 = i < 8 ? 5 : i < 24 || (isTransfer && i < 36) ? 4 : 3;
    const projectedOvr = stars === 5 ? 77 + Math.round(rng() * 5) : stars === 4 ? 71 + Math.round(rng() * 5) : 65 + Math.round(rng() * 5);
    const potential = Math.min(95, projectedOvr + 6 + Math.round(rng() * 9));
    const stateCode = states[i % states.length];
    const baseInterest = userSchool
      ? Math.max(18, Math.min(82, Math.round(35 + (userSchool.prestige - 70) * 0.65 + (userSchool.state === stateCode ? 14 : 0) + (rng() - 0.5) * 22)))
      : 40;
    const rivals: string[] = [];
    for (let r = 0; r < 3; r++) {
      const rid = schoolIds[Math.floor(rng() * schoolIds.length)];
      if (rid !== userSchoolId && !rivals.includes(rid)) rivals.push(rid);
    }
    const prevSchool = isTransfer ? collegeTeams[rivals[0]]?.commonName ?? 'Mid-Major Transfer' : undefined;
    list.push({
      id: `rec_${seasonYear}_${i + 1}`,
      name: `${first} ${last}`,
      position: pos,
      stars,
      stateCode,
      highSchoolName: isTransfer ? `${prevSchool} (Transfer)` : hsNames[i % hsNames.length],
      heightInches: (pos === 'PG' ? 74 : pos === 'SG' ? 76 : pos === 'SF' ? 79 : pos === 'PF' ? 81 : 83) + Math.round((rng() - 0.5) * 3),
      weightLbs: Math.round(180 + (i % 5) * 14 + rng() * 14),
      projectedOvr,
      potential,
      archetype: pos === 'PG' ? 'Floor General' : pos === 'SG' ? '3-and-D Guard' : pos === 'SF' ? 'Two-Way Wing' : pos === 'PF' ? 'Stretch Forward' : 'Rim Protector',
      interestInUser: baseInterest,
      competingSchoolIds: rivals,
      scholarshipOffered: false,
      visitScheduled: false,
      committedSchoolId: null,
      isTransferPortal: isTransfer,
      previousSchoolName: prevSchool,
      nilExpectationK: stars === 5 ? 450 + Math.round(rng() * 400) : stars === 4 ? 140 + Math.round(rng() * 180) : 35 + Math.round(rng() * 65),
      priorityFactor: priorities[i % priorities.length],
    });
  }
  return list;
}

export function generateIntlAcademyProspects(
  clubId: string,
  countryName: string,
  seed: number,
): IntlAcademyProspect[] {
  const rng = createSeededRng(seed + 4219);
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  return Array.from({ length: 6 }, (_, i) => {
    const first = FIRST_NAMES[(i * 3 + 11) % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 4 + 10) % LAST_NAMES.length];
    const ovr = 62 + Math.round(rng() * 11);
    return {
      id: `acad_${clubId}_${i + 1}`,
      clubId,
      name: `${first} ${last}`,
      position: positions[i % 5],
      age: 16 + (i % 3),
      nationality: countryName,
      heightInches: 74 + (i % 5) * 2 + Math.round(rng() * 2),
      overall: ovr,
      potential: Math.min(93, ovr + 10 + Math.round(rng() * 12)),
      archetype: ['Playmaking Guard', 'Perimeter Shooter', 'Slashing Wing', 'Stretch Forward', 'Mobile Big'][i % 5],
      promoted: false,
    };
  });
}

function buildTeamFinances(
  league: LeagueType,
  roster: Player[],
  arenaCapacity: number,
  prestige: number,
  teamName: string,
): TeamFinancialState {
  const payrollM = Number(
    roster.reduce((sum, p) => sum + (p.contract?.annualSalaryM ?? (league === 'NBA' ? 6.5 : league === 'INTL' ? 0.9 : 0)), 0).toFixed(2),
  );
  const isNBA = league === 'NBA';
  const isIntl = league === 'INTL';

  const ticketPriceAvg = isNBA ? Math.round(75 + prestige * 0.85) : isIntl ? Math.round(28 + prestige * 0.35) : Math.round(22 + prestige * 0.3);
  const premiumSeatPrice = Math.round(ticketPriceAvg * 3.2);
  const broadcastShareM = isNBA ? 118.0 : isIntl ? Number((2.5 + prestige * 0.08).toFixed(2)) : Number((4.0 + prestige * 0.14).toFixed(2));
  const sponsors = [
    {
      id: 'sp_jersey',
      name: isNBA ? 'Apex Cloud Systems' : isIntl ? 'EuroAir Mobility' : 'Campus Athletics Collective',
      category: 'Jersey Patch' as const,
      annualValueM: isNBA ? Number((9 + prestige * 0.09).toFixed(1)) : Number((0.9 + prestige * 0.025).toFixed(2)),
      yearsRemaining: 3,
    },
    {
      id: 'sp_arena',
      name: `${teamName.split(' ')[0]} Financial Center Partners`,
      category: 'Arena Naming' as const,
      annualValueM: isNBA ? Number((12 + prestige * 0.1).toFixed(1)) : Number((1.2 + prestige * 0.03).toFixed(2)),
      yearsRemaining: 5,
    },
    {
      id: 'sp_equip',
      name: 'Kinetic Performance Footwear',
      category: 'Equipment' as const,
      annualValueM: isNBA ? 5.5 : 0.8,
      yearsRemaining: 2,
    },
  ];
  const sponsorTotal = Number(sponsors.reduce((s, x) => s + x.annualValueM, 0).toFixed(2));
  const staffPayrollM = isNBA ? 16.5 : isIntl ? 2.4 : 4.8;
  const luxTax = isNBA && payrollM > 187.9 ? Number(((payrollM - 187.9) * 1.75).toFixed(2)) : 0;

  return {
    isEstimatedModel: true,
    cashBalanceM: isNBA ? Number((68 + prestige * 0.4).toFixed(1)) : isIntl ? Number((8 + prestige * 0.12).toFixed(1)) : Number((12 + prestige * 0.15).toFixed(1)),
    payrollM,
    staffPayrollM,
    deadCapM: 0,
    luxuryTaxOwedM: luxTax,
    transferBudgetM: isIntl ? Number((3.5 + prestige * 0.08).toFixed(2)) : 0,
    wageBudgetM: isIntl ? Number(Math.max(payrollM * 1.18, 8.5 + prestige * 0.14).toFixed(2)) : 0,
    nilCollectiveBudgetM: league === 'NCAA' ? Number((1.5 + Math.max(0, prestige - 55) * 0.16).toFixed(2)) : 0,
    ticketPriceAvg,
    premiumSeatPrice,
    arenaCapacity,
    seasonAttendanceTotal: 0,
    homeGamesPlayed: 0,
    sellouts: 0,
    revenue: {
      ticketsM: 0,
      premiumM: 0,
      sponsorshipsM: sponsorTotal,
      merchandiseM: isNBA ? Number((18 + prestige * 0.15).toFixed(1)) : Number((1.4 + prestige * 0.03).toFixed(2)),
      broadcastShareM,
    },
    expenses: {
      playerPayrollM: payrollM,
      staffPayrollM,
      arenaOpsM: isNBA ? 19.5 : 2.8,
      travelM: isNBA ? 8.4 : 1.6,
      scoutingAndAnalyticsM: isNBA ? 4.2 : 0.9,
      facilityMaintenanceM: isNBA ? 6.0 : 1.1,
    },
    sponsors,
    facilities: [
      { id: 'fac_practice', name: 'Practice & Shooting Lab', category: 'Practice', level: prestige >= 88 ? 4 : 3, upgradeCostM: isNBA ? 14 : 2.5, upgradingDaysRemaining: 0, effectSummary: '+12% shooting & offensive skill development rate per level.' },
      { id: 'fac_recovery', name: 'Sports Science & Recovery Center', category: 'Recovery', level: prestige >= 85 ? 3 : 2, upgradeCostM: isNBA ? 12 : 2.2, upgradingDaysRemaining: 0, effectSummary: 'Faster between-game fatigue recovery & workload resilience.' },
      { id: 'fac_analytics', name: 'Basketball Analytics Room', category: 'Analytics', level: 3, upgradeCostM: isNBA ? 8 : 1.5, upgradingDaysRemaining: 0, effectSummary: 'Sharpens opponent scouting & lineup impact insights.' },
      { id: 'fac_scouting', name: 'Global Scouting Network', category: 'Scouting', level: 3, upgradeCostM: isNBA ? 9 : 1.8, upgradingDaysRemaining: 0, effectSummary: 'Faster prospect evaluation & reduced potential fog-of-war.' },
      { id: 'fac_academy', name: league === 'NCAA' ? 'Player Dorms & Recruiting Lounge' : 'Youth & Player Development Center', category: 'Academy', level: 2, upgradeCostM: isNBA ? 11 : 2.0, upgradingDaysRemaining: 0, effectSummary: league === 'NCAA' ? 'Boosts campus visit & recruiting pitch impact.' : 'Boosts rookie & academy prospect progression.' },
      { id: 'fac_arena', name: 'Arena Premium Concourse & Tech', category: 'Arena', level: 3, upgradeCostM: isNBA ? 24 : 4.5, upgradingDaysRemaining: 0, effectSummary: 'Increases attendance demand, fan excitement & premium seat yield.' },
    ],
  };
}

function buildInitialStaff(
  league: LeagueType,
  controlledTeamId: string,
  headCoachName: string,
  headCoachStatus: StaffMember['dataStatus'],
  seed: number,
): Record<string, StaffMember> {
  const rng = createSeededRng(seed + 911);
  const staff: Record<string, StaffMember> = {};
  const add = (m: StaffMember) => { staff[m.id] = m; };

  add({
    id: `st_hc_${controlledTeamId}`,
    name: headCoachName,
    role: 'Head Coach',
    teamId: controlledTeamId,
    league,
    age: 44 + Math.floor(rng() * 14),
    nationality: league === 'INTL' ? 'European' : 'American',
    salaryM: league === 'NBA' ? 6.5 : league === 'NCAA' ? 3.2 : 1.1,
    yearsRemaining: 3,
    style: 'Adaptive Modern Coach',
    dataStatus: headCoachStatus,
    ratings: { offense: 80, defense: 78, development: 79, scouting: 74, adaptability: 81, motivation: 82, medical: 65, analytics: 76 },
    reputation: 82,
    chemistryWithUser: 78,
    careerWins: 185,
    careerLosses: 142,
    championships: 0,
  });

  const userStaffTemplates: { role: StaffMember['role']; style: string; sal: number; region?: StaffMember['regionSpecialty'] }[] = [
    { role: 'Offensive Coordinator', style: 'Pace & Space Specialist', sal: league === 'NBA' ? 1.8 : 0.45 },
    { role: 'Defensive Coordinator', style: 'Switchable Scheme Tactician', sal: league === 'NBA' ? 1.7 : 0.42 },
    { role: 'Player Development Coach', style: 'Skill & Shooting Developer', sal: league === 'NBA' ? 1.2 : 0.35 },
    { role: 'Director of Scouting', style: 'Upside & Analytics Evaluator', sal: league === 'NBA' ? 1.4 : 0.38, region: 'US' },
    { role: 'International Scout', style: 'FIBA & EuroLeague Evaluator', sal: league === 'NBA' ? 0.9 : 0.28, region: 'Europe' },
    { role: 'Analytics Director', style: 'Lineup & Shot-Quality Modeler', sal: league === 'NBA' ? 1.1 : 0.3 },
    { role: 'Medical / Performance Director', style: 'Workload & Recovery Specialist', sal: league === 'NBA' ? 1.3 : 0.32 },
  ];

  userStaffTemplates.forEach((tpl, idx) => {
    const first = FIRST_NAMES[(idx * 5 + 3) % FIRST_NAMES.length];
    const last = LAST_NAMES[(idx * 3 + 7) % LAST_NAMES.length];
    add({
      id: `st_org_${idx + 1}`,
      name: `${first} ${last}`,
      role: tpl.role,
      teamId: controlledTeamId,
      league,
      age: 34 + idx * 3,
      nationality: tpl.region === 'Europe' ? 'Spanish' : 'American',
      salaryM: tpl.sal,
      yearsRemaining: 2 + (idx % 3),
      style: tpl.style,
      dataStatus: 'GENERATED_SIMULATION',
      ratings: {
        offense: 70 + Math.round(rng() * 18),
        defense: 70 + Math.round(rng() * 18),
        development: 72 + Math.round(rng() * 18),
        scouting: 72 + Math.round(rng() * 18),
        adaptability: 70 + Math.round(rng() * 18),
        motivation: 72 + Math.round(rng() * 16),
        medical: 74 + Math.round(rng() * 16),
        analytics: 72 + Math.round(rng() * 18),
      },
      regionSpecialty: tpl.region,
      reputation: 72 + Math.round(rng() * 16),
      chemistryWithUser: 75 + Math.round(rng() * 15),
      careerWins: 90 + idx * 25,
      careerLosses: 80 + idx * 20,
      championships: idx === 0 ? 1 : 0,
    });
  });

  // Hiring Market Candidates (14 free-agent coaches, coordinators, scouts & execs)
  const marketRoles: StaffMember['role'][] = [
    'Head Coach', 'Head Coach', 'Head Coach',
    'Offensive Coordinator', 'Defensive Coordinator', 'Player Development Coach', 'Shooting Coach',
    'Assistant GM', 'Director of Scouting', 'Domestic Scout', 'International Scout',
    'Analytics Director', 'Medical / Performance Director', 'Head Coach',
  ];
  marketRoles.forEach((role, idx) => {
    const first = FIRST_NAMES[(idx * 4 + 14) % FIRST_NAMES.length];
    const last = LAST_NAMES[(idx * 6 + 12) % LAST_NAMES.length];
    const elite = idx % 4 === 0;
    add({
      id: `st_mkt_${idx + 1}`,
      name: `${first} ${last}`,
      role,
      teamId: null,
      league,
      age: 36 + (idx * 2) % 24,
      nationality: role === 'International Scout' ? 'French' : 'American',
      salaryM: role === 'Head Coach' ? (elite ? 8.2 : 5.1) : elite ? 2.1 : 1.1,
      yearsRemaining: 0,
      style: elite ? 'Elite Championship Pedigree' : 'Rising Specialist',
      dataStatus: 'GENERATED_SIMULATION',
      ratings: {
        offense: (elite ? 84 : 72) + Math.round(rng() * 12),
        defense: (elite ? 82 : 70) + Math.round(rng() * 12),
        development: (elite ? 83 : 73) + Math.round(rng() * 12),
        scouting: (elite ? 85 : 71) + Math.round(rng() * 12),
        adaptability: (elite ? 84 : 72) + Math.round(rng() * 12),
        motivation: (elite ? 85 : 73) + Math.round(rng() * 12),
        medical: (elite ? 84 : 72) + Math.round(rng() * 12),
        analytics: (elite ? 85 : 72) + Math.round(rng() * 12),
      },
      regionSpecialty: role === 'International Scout' ? 'Europe' : 'US',
      reputation: elite ? 88 : 74,
      chemistryWithUser: 76,
      careerWins: elite ? 320 : 110,
      careerLosses: elite ? 210 : 105,
      championships: elite ? 2 : 0,
    });
  });

  return staff;
}

function generateInitialDraftPicks(teamIds: string[], startYear: number): DraftPickAsset[] {
  const picks: DraftPickAsset[] = [];
  for (let yr = startYear; yr <= startYear + 3; yr++) {
    for (const tid of teamIds) {
      picks.push({
        id: `pk_${yr}_r1_${tid}`,
        year: yr,
        round: 1,
        originalTeamId: tid,
        ownerTeamId: tid,
        protection: 'Unprotected',
        isSwap: false,
      });
      picks.push({
        id: `pk_${yr}_r2_${tid}`,
        year: yr,
        round: 2,
        originalTeamId: tid,
        ownerTeamId: tid,
        protection: 'Unprotected',
        isSwap: false,
      });
    }
  }
  return picks;
}

function generateFreeAgentPool(
  league: LeagueType,
  seasonYear: number,
  seed: number,
): Record<string, Player> {
  const rng = createSeededRng(seed + 5511);
  const pool: Record<string, Player> = {};
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const archMap: Record<Position, string> = {
    PG: 'two_way_floor_general',
    SG: 'three_and_d_wing',
    SF: 'two_way_wing',
    PF: 'stretch_four',
    C: 'rim_protecting_center',
  };

  for (let i = 0; i < 24; i++) {
    const pos = positions[i % 5];
    const base = league === 'NBA' ? 72 + Math.round(rng() * 9) : 68 + Math.round(rng() * 10);
    const attrs = applyArchetype(pos, archMap[pos], base);
    const ovr = calculateOverallRating(attrs, pos);
    const age = 23 + Math.floor(rng() * 11);
    const id = `fa_${league.toLowerCase()}_${seasonYear}_${i + 1}`;
    const first = FIRST_NAMES[(i * 3 + 5) % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 7 + 2) % LAST_NAMES.length];
    const heightByPos: Record<Position, number> = { PG: 74, SG: 77, SF: 79, PF: 81, C: 84 };
    pool[id] = {
      id,
      firstName: first,
      lastName: last,
      position: pos,
      secondaryPosition: positions[(i + 1) % 5],
      jerseyNumber: (i % 45) + 1,
      age,
      heightInches: heightByPos[pos],
      weightLbs: 192 + (i % 5) * 14,
      wingspanInches: heightByPos[pos] + 4,
      standingReachInches: heightByPos[pos] + 24,
      bodyFrame: 'Athletic',
      preferredHand: i % 5 === 0 ? 'Left' : 'Right',
      nationality: league === 'INTL' ? 'European' : 'American',
      nbaExperience: Math.max(1, age - 20),
      teamId: 'FREE_AGENT',
      league,
      overall: ovr,
      potential: Math.min(90, ovr + Math.max(0, 27 - age)),
      archetype: 'Veteran Free Agent',
      attributes: attrs,
      badges: evaluateBadges(attrs, pos),
      dataProvenance: 'generated_fictional',
      attributesProvenance: 'generated_fictional',
      dataStatus: 'GENERATED_SIMULATION',
      ratingContext: league === 'NBA' ? 'NBA_SIM_OVR' : league === 'INTL' ? 'INTL_SIM_OVR' : 'COLLEGE_SIM_OVR',
      fatigue: 0,
      recentForm: 0,
      injury: null,
      seasonStats: createEmptyStats(),
      careerStats: createEmptyStats(),
    };
  }
  return pool;
}

export function createFranchiseSave(input: FranchiseCreationInput): FranchiseState {
  const seed = input.seed ?? Math.floor(Date.now() % 1_000_000) + input.slotId * 73;
  const rng = createSeededRng(seed);
  const seasonYear = input.scenario === 'HISTORICAL_ERA' ? 2016 : 2026;
  const seasonLabel = `${seasonYear - 1}–${String(seasonYear).slice(-2)}`;

  // Load canonical shared datasets
  const nbaTeams = buildInitialNBATeams();
  const collegeTeams = buildInitialCollegeTeams();
  const highSchoolTeams = buildInitialHighSchoolTeams();
  const intlClubs = buildInitialInternationalClubs();

  // Build active league players (plus free agents) so Franchise Mode runs fast & stays lean in IndexedDB
  const nbaPlayers = buildInitialNBAPlayers();
  const collegePlayers = input.activeLeague === 'NCAA' ? buildInitialCollegePlayers(collegeTeams) : {};
  const intlPlayers = input.activeLeague === 'INTL' || input.activeLeague === 'NBA'
    ? buildInitialInternationalPlayers(intlClubs)
    : {};

  const players: Record<string, Player> = {
    ...nbaPlayers,
    ...collegePlayers,
    ...intlPlayers,
  };

  // Add Free Agent pool for active league
  const freeAgents = generateFreeAgentPool(input.activeLeague, seasonYear, seed);
  Object.assign(players, freeAgents);
  const freeAgentIds = Object.keys(freeAgents);

  // Ensure every NBA player has realistic estimated contract if missing
  for (const p of Object.values(players)) {
    if (p.league === 'NBA' && !p.contract && p.teamId !== 'FREE_AGENT') {
      const sal = Number(Math.max(2.2, Math.min(54, (p.overall - 67) * 1.65)).toFixed(1));
      p.contract = {
        teamId: p.teamId,
        annualSalaryM: sal,
        yearsRemaining: 1 + (p.age % 4),
        totalYears: 4,
        type: p.age <= 22 ? 'Rookie Scale' : sal >= 42 ? 'Max' : 'Standard',
        option: 'None',
        isEstimated: true,
      };
    } else if (p.league === 'INTL' && !p.contract && p.teamId !== 'FREE_AGENT') {
      const sal = Number(Math.max(0.25, Math.min(3.8, (p.overall - 62) * 0.11)).toFixed(2));
      p.contract = {
        teamId: p.teamId,
        annualSalaryM: sal,
        yearsRemaining: 1 + (p.age % 3),
        totalYears: 3,
        type: 'Standard',
        option: 'None',
        isEstimated: true,
      };
    }
  }

  let controlledTeamId = input.teamId;
  const customTeamIds: string[] = [];
  let expansionDraft: ExpansionDraftState | null = null;
  let fantasyDraft: FantasyDraftState | null = null;

  // Handle Expansion Franchise creation
  if (input.mode === 'EXPANSION_FRANCHISE' || input.scenario === 'EXPANSION_CHALLENGE') {
    const exp = input.expansionTeam ?? {
      city: 'Seattle',
      name: 'SuperSonics',
      abbr: 'SEA',
      conference: 'West' as const,
      division: 'Northwest' as const,
      primaryColor: '#047857',
      secondaryColor: '#FACC15',
      arena: 'Climate Pledge Arena',
      arenaCapacity: 18300,
    };
    const expId = `nba_exp_${exp.abbr.toLowerCase()}`;
    controlledTeamId = expId;
    customTeamIds.push(expId);
    const confCanonical: 'Eastern' | 'Western' = exp.conference === 'East' ? 'Eastern' : 'Western';
    nbaTeams[expId] = {
      id: expId,
      city: exp.city,
      name: exp.name,
      fullName: `${exp.city} ${exp.name}`,
      abbr: exp.abbr.toUpperCase(),
      conference: confCanonical,
      division: exp.division,
      primaryColor: exp.primaryColor,
      secondaryColor: exp.secondaryColor,
      logoUrl: '',
      logoSourceUrl: '',
      arena: exp.arena,
      arenaCity: exp.city,
      headCoach: input.managerName,
      coachingStyle: 'Balanced',
      pace: 99,
      championships: 0,
      teamOverall: 75,
      offStrength: 75,
      defStrength: 75,
      rivals: [],
      record: {
        wins: 0, losses: 0, confWins: 0, confLosses: 0, homeWins: 0, homeLosses: 0,
        awayWins: 0, awayLosses: 0, neutralWins: 0, neutralLosses: 0, pointsFor: 0, pointsAgainst: 0,
        streak: 0, last10: [], offRating: 110, defRating: 110, netRating: 0,
      },
      cupGroup: confCanonical === 'Western' ? 'West Group C' : 'East Group C',
      cupWins: 0,
      cupLosses: 0,
      cupPointDiff: 0,
    };

    // Existing 30 NBA teams protect their top 7 players (by overall + upside)
    const protectedByTeam: Record<string, string[]> = {};
    const exposedPlayerIds: string[] = [];
    for (const tid of Object.keys(nbaTeams)) {
      if (tid === expId) continue;
      const teamRoster = Object.values(players)
        .filter((p) => p.league === 'NBA' && p.teamId === tid)
        .sort((a, b) => (b.overall + b.potential * 0.25) - (a.overall + a.potential * 0.25));
      const prot = teamRoster.slice(0, 7).map((p) => p.id);
      protectedByTeam[tid] = prot;
      teamRoster.slice(7).forEach((p) => exposedPlayerIds.push(p.id));
    }

    expansionDraft = {
      active: true,
      expansionTeamId: expId,
      protectedByTeam,
      exposedPlayerIds,
      selectedPlayerIds: [],
      picksRequired: 10,
      completed: false,
    };
  }

  // Handle Fantasy Draft Setup (NBA)
  if (input.mode === 'FANTASY_DRAFT' || input.scenario === 'FANTASY_DRAFT') {
    const nbaTeamIds = Object.keys(nbaTeams);
    const shuffled = [...nbaTeamIds].sort(() => rng() - 0.5);
    const poolIds = Object.values(players)
      .filter((p) => p.league === 'NBA' && p.teamId !== 'FREE_AGENT')
      .sort((a, b) => b.overall - a.overall)
      .map((p) => p.id);
    // Clear NBA rosters so Fantasy Draft assigns them cleanly
    for (const pid of poolIds) {
      players[pid].teamId = 'FANTASY_POOL';
    }
    fantasyDraft = {
      active: true,
      totalRounds: 10,
      currentRound: 1,
      currentPickOverall: 0,
      draftOrderTeamIds: shuffled,
      availablePlayerIds: poolIds,
      picksLog: [],
      completed: false,
    };
  }

  // Generate schedules for active league
  const schedule =
    input.activeLeague === 'NBA'
      ? generateNBASchedule(seasonYear, nbaTeams)
      : input.activeLeague === 'NCAA'
      ? generateCollegeSchedule(seasonYear, COLLEGE_CONFERENCES, collegeTeams)
      : generateInternationalSchedule(seasonYear, intlClubs);

  // Build AI philosophies, tactics, depth charts & finances
  const aiPhilosophies: Record<string, FranchisePhilosophy> = {};
  const tactics: Record<string, TeamTacticalProfile> = {};
  const depthCharts: Record<string, DepthChartConfig> = {};
  const finances: Record<string, TeamFinancialState> = {};

  const activeTeamList =
    input.activeLeague === 'NBA'
      ? Object.values(nbaTeams)
      : input.activeLeague === 'NCAA'
      ? Object.values(collegeTeams)
      : Object.values(intlClubs);

  activeTeamList.forEach((team, idx) => {
    const tid = team.id;
    aiPhilosophies[tid] = tid === controlledTeamId ? input.philosophy : PHILOSOPHIES[idx % PHILOSOPHIES.length];
    const teamRoster = Object.values(players).filter((p) => p.teamId === tid && p.league === input.activeLeague);
    tactics[tid] = createDefaultTacticalProfile(team.coachingStyle, team.pace);
    depthCharts[tid] = buildDepthChartForTeam(teamRoster);

    if (tid === controlledTeamId || input.activeLeague === 'NBA' || input.activeLeague === 'INTL') {
      const cap =
        input.activeLeague === 'NBA' ? 19200 :
        input.activeLeague === 'INTL' ? ((team as InternationalClub).arenaCapacity ?? 10500) :
        12500;
      const prestige =
        input.activeLeague === 'NBA' ? (team as NBATeam).teamOverall :
        input.activeLeague === 'INTL' ? (team as InternationalClub).prestige :
        (team as CollegeTeam).prestige;
      const tName =
        input.activeLeague === 'NBA' ? (team as NBATeam).fullName :
        input.activeLeague === 'INTL' ? (team as InternationalClub).canonicalName :
        `${(team as CollegeTeam).commonName} ${(team as CollegeTeam).mascot}`;
      finances[tid] = buildTeamFinances(input.activeLeague, teamRoster, cap, prestige, tName);
    }
  });

  // Resolve active team display metadata
  const controlledName =
    input.activeLeague === 'NBA'
      ? nbaTeams[controlledTeamId]?.fullName ?? 'Franchise'
      : input.activeLeague === 'NCAA'
      ? `${collegeTeams[controlledTeamId]?.commonName ?? ''} ${collegeTeams[controlledTeamId]?.mascot ?? ''}`.trim()
      : intlClubs[controlledTeamId]?.canonicalName ?? 'Club';

  const headCoachName =
    input.activeLeague === 'NBA'
      ? nbaTeams[controlledTeamId]?.headCoach ?? input.managerName
      : input.activeLeague === 'NCAA'
      ? collegeTeams[controlledTeamId]?.headCoach ?? input.managerName
      : intlClubs[controlledTeamId]?.headCoach ?? input.managerName;

  const headCoachStatus: StaffMember['dataStatus'] =
    input.activeLeague === 'INTL'
      ? intlClubs[controlledTeamId]?.coachStatus ?? 'VERIFIED_REPUTABLE_SOURCE'
      : 'VERIFIED_REPUTABLE_SOURCE';

  const staff = buildInitialStaff(input.activeLeague, controlledTeamId, headCoachName, headCoachStatus, seed);
  const draftPicks = input.activeLeague === 'NBA'
    ? generateInitialDraftPicks(Object.keys(nbaTeams), seasonYear)
    : [];
  const draftClass = generateDraftClassProspects(seasonYear, seed, input.scoutingFogOfWar);
  const collegeRecruits = input.activeLeague === 'NCAA'
    ? generateCollegeRecruitClass(seasonYear, controlledTeamId, collegeTeams, seed)
    : [];
  const intlAcademyProspects = input.activeLeague === 'INTL'
    ? generateIntlAcademyProspects(controlledTeamId, intlClubs[controlledTeamId]?.countryName ?? 'Spain', seed)
    : [];

  // Owner / Board Objectives calibrated to team tier
  const teamOvr =
    input.activeLeague === 'NBA'
      ? nbaTeams[controlledTeamId]?.teamOverall ?? 80
      : input.activeLeague === 'NCAA'
      ? collegeTeams[controlledTeamId]?.teamOverall ?? 78
      : intlClubs[controlledTeamId]?.teamOverall ?? 80;

  const ownerObjectives: OwnerObjective[] =
    input.activeLeague === 'NBA'
      ? [
          {
            id: 'obj_wins',
            title: teamOvr >= 86 ? 'Win 50+ Regular Season Games' : teamOvr >= 80 ? 'Finish Above .500 (42+ Wins)' : 'Build Core Toward 30+ Wins',
            targetType: 'WINS',
            targetValue: teamOvr >= 86 ? 50 : teamOvr >= 80 ? 42 : 30,
            currentValue: 0,
            status: 'Active',
            importance: 'High',
            deadlineSeasonYear: seasonYear,
          },
          {
            id: 'obj_playoffs',
            title: teamOvr >= 86 ? 'Reach Conference Finals or NBA Finals' : 'Qualify for NBA Playoffs',
            targetType: 'PLAYOFFS',
            targetValue: 1,
            currentValue: 0,
            status: 'Active',
            importance: teamOvr >= 85 ? 'High' : 'Medium',
            deadlineSeasonYear: seasonYear,
          },
          {
            id: 'obj_att',
            title: 'Maintain 85%+ Home Arena Attendance',
            targetType: 'ATTENDANCE',
            targetValue: 85,
            currentValue: 88,
            status: 'Active',
            importance: 'Low',
            deadlineSeasonYear: seasonYear,
          },
        ]
      : input.activeLeague === 'NCAA'
      ? [
          {
            id: 'obj_ncaa_wins',
            title: teamOvr >= 82 ? 'Win 24+ Games & Earn Top-4 NCAA Seed' : 'Win 18+ Games & Compete in Conference',
            targetType: 'WINS',
            targetValue: teamOvr >= 82 ? 24 : 18,
            currentValue: 0,
            status: 'Active',
            importance: 'High',
            deadlineSeasonYear: seasonYear,
          },
          {
            id: 'obj_mm',
            title: 'Qualify for 68-Team March Madness',
            targetType: 'TOURNAMENT',
            targetValue: 1,
            currentValue: 0,
            status: 'Active',
            importance: 'High',
            deadlineSeasonYear: seasonYear,
          },
        ]
      : [
          {
            id: 'obj_intl_wins',
            title: teamOvr >= 85 ? 'Finish Top 4 in Domestic & Continental Play' : 'Secure Playoff Spot & Avoid Relegation',
            targetType: 'WINS',
            targetValue: teamOvr >= 85 ? 24 : 16,
            currentValue: 0,
            status: 'Active',
            importance: 'High',
            deadlineSeasonYear: seasonYear,
          },
          {
            id: 'obj_intl_fin',
            title: 'Keep Club Wage Bill Inside Board Budget',
            targetType: 'PAYROLL_UNDER',
            targetValue: Math.round(finances[controlledTeamId]?.wageBudgetM ?? 14),
            currentValue: Math.round(finances[controlledTeamId]?.payrollM ?? 10),
            status: 'Active',
            importance: 'Medium',
            deadlineSeasonYear: seasonYear,
          },
        ];

  const initialStage: FranchiseState['stage'] = expansionDraft
    ? 'EXPANSION_DRAFT'
    : fantasyDraft
    ? 'FANTASY_DRAFT'
    : input.scenario === 'OFFSEASON'
    ? input.activeLeague === 'NBA'
      ? 'OFFSEASON_LOTTERY'
      : input.activeLeague === 'NCAA'
      ? 'OFFSEASON_RECRUITING'
      : 'OFFSEASON_FREE_AGENCY'
    : input.scenario === 'PRESEASON'
    ? 'TRAINING_CAMP'
    : 'REGULAR_SEASON';

  const startDate = `${seasonYear - 1}-10-20`;
  const settings: FranchiseSettings = {
    difficulty: input.difficulty,
    strictSalaryCap: input.strictSalaryCap,
    strictRosterRules: input.strictRosterRules,
    injuriesEnabled: input.injuriesEnabled,
    moraleEnabled: true,
    aiTradeFrequency: 'Normal',
    aiFreeAgencyAggression: 'Normal',
    scoutingFogOfWar: input.scoutingFogOfWar,
    allowSandboxRelocationExpansion: true,
    delegation: {
      autoRotations: input.role === 'OWNER_GOVERNOR' || input.role === 'GM_ONLY',
      autoTraining: input.role === 'OWNER_GOVERNOR',
      autoScouting: input.role === 'HEAD_COACH',
      autoFinances: input.role === 'HEAD_COACH',
    },
  };

  const createdState: FranchiseState = {
    version: CURRENT_FRANCHISE_SAVE_VERSION,
    slotId: input.slotId,
    saveName: input.saveName || `${controlledName} (${seasonLabel})`,
    createdAt: new Date().toISOString(),
    lastSavedAt: new Date().toISOString(),
    seed,
    mode: input.mode,
    role: input.role,
    scenario: input.scenario,
    activeLeague: input.activeLeague,
    controlledTeamId,
    controlledTeamIds: [controlledTeamId],
    seasonYear,
    seasonLabel,
    currentDay: 1,
    currentDate: startDate,
    stage: initialStage,
    settings,
    rulesetId: input.activeLeague === 'NBA' ? 'NBA_PRO' : input.activeLeague === 'NCAA' ? 'NCAA_D1' : 'FIBA_PRO',
    nbaTeams,
    collegeConferences: COLLEGE_CONFERENCES,
    collegeTeams,
    highSchoolTeams,
    intlCountries: INTERNATIONAL_COUNTRIES,
    intlLeagues: INTERNATIONAL_LEAGUES,
    intlClubs,
    players,
    freeAgentIds,
    schedule,
    boxScores: {},
    nbaPlayoffs: null,
    marchMadness: null,
    intlPlayoffs: null,
    philosophy: input.philosophy,
    aiPhilosophies,
    culture: {
      accountability: 74,
      playerDevelopment: 76,
      professionalism: 78,
      defenseFirst: 72,
      teamFirst: 75,
      competitiveIntensity: 77,
      stability: 74,
      youthConfidence: 73,
      veteranLeadership: 76,
      lockerRoomTrust: 75,
    },
    tactics,
    depthCharts,
    lineupOverrides: {},
    trainingCampDone: initialStage === 'REGULAR_SEASON',
    weeklyPracticeFocus: 'Team Tactics',
    weeklyPracticeIntensity: 'Moderate',
    developmentPlans: {},
    staff,
    draftPicks,
    tradeBlockPlayerIds: [],
    tradeProposals: [],
    transactions: [],
    draftClass,
    scoutingAssignments: [],
    draftOrder: Object.keys(nbaTeams),
    draftCurrentPick: 0,
    draftResults: [],
    pendingFAOffers: [],
    collegeRecruits,
    collegeNilStrategy: 'Balanced Roster',
    intlAcademyProspects,
    intlTransferWindowOpen: true,
    finances,
    ownerObjectives,
    ownerPatience: 80,
    fanSentiment: {
      excitement: Math.min(92, Math.max(52, teamOvr - 6)),
      managementConfidence: 76,
      coachingSatisfaction: 75,
      rosterDirectionTrust: 74,
      ticketPriceFairness: 78,
      rivalryIntensity: 70,
    },
    inbox: [
      {
        id: 'msg_welcome_1',
        date: startDate,
        day: 1,
        sender: 'Board of Governors',
        senderRole: 'Owner',
        subject: `Welcome to ${controlledName} — ${seasonLabel} Directives`,
        body: `Welcome aboard, ${input.managerName}. Ownership has aligned on a "${input.philosophy}" direction for ${seasonLabel}. Review your roster needs, staff alignment, and tactical identity before tip-off.`,
        category: 'Owner',
        read: false,
        archived: false,
        relatedTeamId: controlledTeamId,
        actions: [
          { id: 'ack_welcome', label: 'Acknowledge Directives', effectType: 'ACKNOWLEDGE' },
        ],
      },
      {
        id: 'msg_press_intro',
        date: startDate,
        day: 1,
        sender: 'Beat Reporters & League Media',
        senderRole: 'Media',
        subject: `Introductory Press Conference: Setting Tone for ${controlledName}`,
        body: `Local media wants to know your top priority entering ${seasonLabel}: are you backing the current coaching staff to contend right away, or prioritizing long-term youth development?`,
        category: 'Media',
        read: false,
        archived: false,
        actions: [
          { id: 'pr_coach', label: 'Publicly Back Coaching Staff & Contend', effectType: 'PRESS_SUPPORT_COACH' },
          { id: 'pr_dev', label: 'Emphasize Long-Term Development', effectType: 'PRESS_REBUILD' },
          { id: 'pr_own', label: 'Take Accountability & Promise Discipline', effectType: 'PRESS_OWN_IT' },
        ],
      },
    ],
    news: [
      {
        id: `news_hire_${seed}`,
        date: startDate,
        seasonLabel,
        category: input.activeLeague === 'NBA' ? 'NBA' : input.activeLeague === 'NCAA' ? 'NCAA' : 'International',
        headline: `${controlledName} Officially Appoint ${input.managerName} (${input.role.replace(/_/g, ' ')})`,
        summary: `Entering ${seasonLabel} under a ${input.philosophy} philosophy, ${controlledName} look to reshape their competitive trajectory.`,
        author: 'Court Legacy Front Office Wire',
        relatedTeamId: controlledTeamId,
        isSimulatedEvent: true,
      },
    ],
    timeline: [
      {
        id: `tl_hire_${seed}`,
        seasonLabel,
        date: startDate,
        category: 'Hire',
        title: `${input.managerName} Hired by ${controlledName}`,
        detail: `Appointed in ${input.role.replace(/_/g, ' ')} capacity under ${input.philosophy} philosophy.`,
      },
    ],
    awardsHistory: [],
    seasonHistory: [],
    retiredJerseys: {},
    managerLegacy: {
      managerName: input.managerName || 'Alex Mercer',
      seasonsManaged: 0,
      totalWins: 0,
      totalLosses: 0,
      playoffAppearances: 0,
      championships: 0,
      executiveAwards: 0,
      coachAwards: 0,
      tradesCompleted: 0,
      draftPicksMade: 0,
      reputation: {
        talentEvaluator: 68,
        negotiator: 66,
        developer: 68,
        cultureBuilder: 70,
        financialManager: 70,
      },
    },
    expansionDraft,
    fantasyDraft,
    dashboardHiddenWidgets: [],
    pinnedWidgets: ['executive_summary', 'upcoming_fixtures', 'inbox', 'roster_needs'],
    customTeamIds,
    simEngineVersion: SIM_ENGINE_VERSION,
  };
  ensureLeagueOperationsState(createdState);
  return createdState;
}
