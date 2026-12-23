import {
  AttributeKey,
  CompetitionRulesetId,
  GameBoxScore,
  Player,
  Position,
} from '../../types/basketball';
import {
  AIProspectLifecycle,
  CareerOriginPreset,
  CompetitionSeasonStatLine,
  ContractStatusType,
  OpportunityOffer,
  PathwayDifficultyMode,
  PathwayEdge,
  PathwayEcosystemState,
  PathwayLevel,
  PathwayMilestone,
  PathwayModeId,
  PathwayNode,
  PlayerAffiliation,
  PlayerEligibilityRecord,
  ScoutingRegionId,
  TrainingFocusTemplateId,
} from '../../types/pathways';
import { UniversePlayer } from '../../types/universe';
import {
  buildGrassrootsClubsAndRosters,
  CAREER_ORIGIN_PRESETS,
} from '../../data/pathways/grassrootsAndShowcasesData';
import {
  buildExpandedCollegeAndAcademies,
  PART6_DATA_COVERAGE_REGISTRY,
} from '../../data/pathways/expandedCollegeData';
import { buildGLeagueEcosystem, PRO_BRIDGE_RULES_CONFIG } from '../../data/pathways/gLeagueData';
import { createUniversePlayer } from '../universe/playerFactory';
import { calculateOverallRating } from '../ratings/overall';
import { evaluateBadges } from '../../data/badges';
import { createSeededRng, hashStringToSeed, simulateBasketballGame } from '../simulation/matchEngine';
import {
  addDaysISO,
  applyDevelopmentTick,
  createInitialDevelopmentProfile,
  createSkillSnapshot,
  createDefaultScouts,
  derivePlayerRoles,
  deriveSignaturePackages,
  generateScoutReport,
  TRAINING_FOCUS_TEMPLATES,
} from './developmentAndScoutingEngine';
import {
  isCollegeLevel,
  isProPrimaryLevel,
  isScholasticLevel,
  validateOfferAcceptance,
} from './pathwayValidator';

export interface CustomOriginOptions {
  firstName?: string;
  lastName?: string;
  position?: Position;
  gender?: 'M' | 'W';
  age?: number;
  startingLevel?: PathwayLevel;
  startingOverall?: number;
  mode?: PathwayModeId;
  difficultyMode?: PathwayDifficultyMode;
  unlimitedSandboxUpgrades?: boolean;
}

export function getRulesetForPathwayLevel(
  level: PathwayLevel,
  gender: 'M' | 'W',
): CompetitionRulesetId {
  switch (level) {
    case 'LOCAL_YOUTH':
    case 'GRASSROOTS_CLUB':
      return 'GRASSROOTS_CLUB';
    case 'HS_FRESHMAN_JV':
    case 'HS_VARSITY':
    case 'PREP_SCHOOL':
    case 'POSTGRAD_PREP':
      return 'HS_NFHS';
    case 'JUCO':
      return 'JUCO_NJCAA';
    case 'NCAA_D3':
      return 'NCAA_D3';
    case 'NAIA':
      return 'NAIA_COLLEGE';
    case 'NCAA_D2':
      return 'NCAA_D2';
    case 'NCAA_D1':
      return gender === 'W' ? 'NCAA_W_D1' : 'NCAA_D1';
    case 'NCAA_W_D1':
      return 'NCAA_W_D1';
    case 'INTL_ACADEMY':
    case 'INTL_RESERVE':
      return 'INTL_ACADEMY';
    case 'INTL_DOMESTIC_PRO':
    case 'INTL_CONTINENTAL_PRO':
      return gender === 'W' ? 'FIBA_WOMEN_PRO' : 'FIBA_PRO';
    case 'NBA_SUMMER_LEAGUE':
      return 'NBA_SUMMER_LEAGUE';
    case 'G_LEAGUE':
      return 'G_LEAGUE_PRO';
    case 'NBA_TRAINING_CAMP':
    case 'NBA':
      return 'NBA_PRO';
    case 'WNBA':
      return 'WNBA_PRO';
    case 'NATIONAL_TEAM':
      return gender === 'W' ? 'FIBA_WOMEN_PRO' : 'FIBA_NATIONAL_TEAM';
    default:
      return 'NBA_PRO';
  }
}

export function getCompetitionTypeForLevel(level: PathwayLevel): GameBoxScore['competitionType'] {
  if (isScholasticLevel(level) || level === 'GRASSROOTS_CLUB') return 'HS National Showcase';
  if (isCollegeLevel(level)) return 'Conference';
  if (level === 'INTL_ACADEMY' || level === 'INTL_RESERVE' || level === 'INTL_DOMESTIC_PRO' || level === 'INTL_CONTINENTAL_PRO') {
    return 'International Domestic';
  }
  return 'NBA Regular Season';
}

function buildDefaultMilestones(): PathwayMilestone[] {
  return [
    { id: 'ms_club_debut', title: 'Grassroots Circuit Debut', category: 'Grassroots', achieved: false, description: 'Compete in an organized grassroots club season or national showcase.' },
    { id: 'ms_college_offer', title: 'First Collegiate Roster Offer', category: 'College', achieved: false, description: 'Earn and accept a JUCO, NCAA D3, NAIA, NCAA D2, or NCAA D1 roster spot.' },
    { id: 'ms_juco_or_transfer', title: 'Four-Year Bridge / Step Up', category: 'College', achieved: false, description: 'Advance upward from Prep, JUCO, or Lower Division to a higher tier.' },
    { id: 'ms_pro_contract', title: 'First Professional Contract', category: 'Pro Bridge', achieved: false, description: 'Sign a G League, Overseas Pro, Two-Way, WNBA, or NBA contract.' },
    { id: 'ms_nba_wnba_debut', title: 'Top-Flight League Arrival', category: 'Legacy', achieved: false, description: 'Reach an NBA or WNBA active or Two-Way roster.' },
    { id: 'ms_intl_senior', title: 'International Senior Promotion', category: 'International', achieved: false, description: 'Graduate from a youth academy or reserve team into senior pro basketball.' },
  ];
}

function buildInitialAIProspects(seed = 2026): {
  aiPlayers: Record<string, UniversePlayer>;
  aiLifecycles: Record<string, AIProspectLifecycle>;
} {
  const aiPlayers: Record<string, UniversePlayer> = {};
  const aiLifecycles: Record<string, AIProspectLifecycle> = {};

  const specs: {
    id: string;
    first: string;
    last: string;
    gender: 'M' | 'W';
    age: number;
    pos: Position;
    region: ScoutingRegionId;
    orgId: string;
    orgName: string;
    level: PathwayLevel;
    contract: ContractStatusType;
    ovr: number;
    arc: AIProspectLifecycle['arcTag'];
    goal: AIProspectLifecycle['goal'];
    vis: number;
    nat: string;
  }[] = [
    { id: 'ai_p_01', first: 'Dante', last: 'Calloway', gender: 'M', age: 17, pos: 'PG', region: 'US_NORTHEAST', orgId: 'prep_montverde', orgName: 'Montverde Academy', level: 'PREP_SCHOOL', contract: 'Amateur', ovr: 79, arc: 'Blue-Chip Star', goal: 'RECRUITED_STRONGER_PROGRAM', vis: 90, nat: 'US' },
    { id: 'ai_p_02', first: 'Kevon', last: 'Tate', gender: 'M', age: 19, pos: 'SG', region: 'US_MIDWEST', orgId: 'juco_hutchinson', orgName: 'Hutchinson CC', level: 'JUCO', contract: 'Scholarship', ovr: 74, arc: 'JUCO / Lower-Div Sleeper', goal: 'RECRUITED_STRONGER_PROGRAM', vis: 32, nat: 'US' },
    { id: 'ai_p_03', first: 'Bryce', last: 'Aldridge', gender: 'M', age: 21, pos: 'SF', region: 'US_MIDWEST', orgId: 'd2_nw_missouri', orgName: 'Northwest Missouri State', level: 'NCAA_D2', contract: 'Scholarship', ovr: 75, arc: 'Late Bloomer', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 36, nat: 'US' },
    { id: 'ai_p_04', first: 'Sam', last: 'Keller', gender: 'M', age: 20, pos: 'PG', region: 'US_NORTHEAST', orgId: 'd3_nyu', orgName: 'NYU Violets (D3)', level: 'NCAA_D3', contract: 'WalkOn', ovr: 72, arc: 'JUCO / Lower-Div Sleeper', goal: 'IMPROVE_SKILL', vis: 28, nat: 'US' },
    { id: 'ai_p_05', first: 'Tyson', last: 'Mercer', gender: 'M', age: 21, pos: 'PF', region: 'US_SOUTH', orgId: 'naia_freed_hardeman', orgName: 'Freed-Hardeman (NAIA)', level: 'NAIA', contract: 'Scholarship', ovr: 73, arc: 'JUCO / Lower-Div Sleeper', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 31, nat: 'US' },
    { id: 'ai_p_06', first: 'Mateo', last: 'Vidal', gender: 'M', age: 17, pos: 'SF', region: 'EUROPE_WEST', orgId: 'acad_real_madrid', orgName: 'Real Madrid Cantera', level: 'INTL_ACADEMY', contract: 'YouthAcademy', ovr: 76, arc: 'International Risers', goal: 'EARN_STARTING_ROLE', vis: 62, nat: 'ES' },
    { id: 'ai_p_07', first: 'Nikola', last: 'Petrovic', gender: 'M', age: 19, pos: 'C', region: 'EUROPE_EAST', orgId: 'acad_mega_basket', orgName: 'Mega Basket Belgrade', level: 'INTL_RESERVE', contract: 'YouthAcademy', ovr: 77, arc: 'International Risers', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 58, nat: 'RS' },
    { id: 'ai_p_08', first: 'Théo', last: 'Marchand', gender: 'M', age: 19, pos: 'PF', region: 'EUROPE_WEST', orgId: 'acad_asvel_espoirs', orgName: 'LDLC ASVEL Espoirs', level: 'INTL_RESERVE', contract: 'YouthAcademy', ovr: 74, arc: 'Late Bloomer', goal: 'EARN_STARTING_ROLE', vis: 41, nat: 'FR' },
    { id: 'ai_p_09', first: 'Lachlan', last: 'Reid', gender: 'M', age: 18, pos: 'SG', region: 'OCEANIA', orgId: 'acad_nbl_next_stars', orgName: 'NBL Next Stars', level: 'INTL_DOMESTIC_PRO', contract: 'OverseasPro', ovr: 76, arc: 'International Risers', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 67, nat: 'AU' },
    { id: 'ai_p_10', first: 'Jalen', last: 'Vance', gender: 'M', age: 23, pos: 'SG', region: 'US_WEST', orgId: 'gl_south_bay', orgName: 'South Bay Lakers', level: 'G_LEAGUE', contract: 'GLeague', ovr: 76, arc: 'Undrafted Grinder', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 42, nat: 'US' },
    { id: 'ai_p_11', first: 'Terrence', last: 'Boone', gender: 'M', age: 25, pos: 'PF', region: 'US_SOUTH', orgId: 'gl_sioux_falls', orgName: 'Sioux Falls Skyforce', level: 'G_LEAGUE', contract: 'TwoWay', ovr: 77, arc: 'G League Veteran', goal: 'EARN_LARGER_CONTRACT', vis: 55, nat: 'US' },
    { id: 'ai_p_12', first: 'Diego', last: 'Salazar', gender: 'M', age: 24, pos: 'PG', region: 'LATIN_AMERICA', orgId: 'gl_capitanes', orgName: 'Mexico City Capitanes', level: 'G_LEAGUE', contract: 'GLeague', ovr: 75, arc: 'Late Bloomer', goal: 'BETTER_ROLE_FIT', vis: 39, nat: 'MX' },
    { id: 'ai_p_13', first: 'Kofi', last: 'Mensah', gender: 'M', age: 18, pos: 'C', region: 'AFRICA', orgId: 'prep_img', orgName: 'IMG Academy', level: 'POSTGRAD_PREP', contract: 'Amateur', ovr: 75, arc: 'Late Bloomer', goal: 'IMPROVE_SKILL', vis: 38, nat: 'GH' },
    { id: 'ai_p_14', first: 'Yuto', last: 'Sato', gender: 'M', age: 21, pos: 'PG', region: 'ASIA', orgId: 'acad_nbl_next_stars', orgName: 'Asia-Pacific Pro Bridge', level: 'INTL_DOMESTIC_PRO', contract: 'OverseasPro', ovr: 73, arc: 'JUCO / Lower-Div Sleeper', goal: 'BETTER_ROLE_FIT', vis: 34, nat: 'JP' },
    { id: 'ai_p_15', first: 'Isaiah', last: 'Pruitt', gender: 'M', age: 19, pos: 'SF', region: 'US_SOUTH', orgId: 'prep_brewster', orgName: 'Brewster Academy', level: 'POSTGRAD_PREP', contract: 'Amateur', ovr: 76, arc: 'Stagnating Prospect', goal: 'REBOUND_SEASON', vis: 74, nat: 'US' },
    { id: 'ai_p_16', first: 'Devon', last: 'Pryor', gender: 'M', age: 22, pos: 'PG', region: 'US_NORTHEAST', orgId: 'gl_maine', orgName: 'Maine Celtics', level: 'G_LEAGUE', contract: 'TwoWay', ovr: 78, arc: 'Undrafted Grinder', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 61, nat: 'US' },
    { id: 'ai_p_17', first: 'Liam', last: 'Tremblay', gender: 'M', age: 18, pos: 'SG', region: 'CANADA', orgId: 'club_eybl_expressions', orgName: 'Expressions Elite', level: 'GRASSROOTS_CLUB', contract: 'Amateur', ovr: 73, arc: 'Late Bloomer', goal: 'RECRUITED_STRONGER_PROGRAM', vis: 40, nat: 'CA' },
    { id: 'ai_p_18', first: 'Malik', last: 'Gaines', gender: 'M', age: 17, pos: 'SF', region: 'US_MIDWEST', orgId: 'club_reg_heartland', orgName: 'Heartland Metro Hoops', level: 'GRASSROOTS_CLUB', contract: 'Amateur', ovr: 72, arc: 'JUCO / Lower-Div Sleeper', goal: 'IMPROVE_SKILL', vis: 24, nat: 'US' },
    { id: 'ai_p_19', first: 'Andre', last: 'Benson', gender: 'M', age: 33, pos: 'C', region: 'US_WEST', orgId: 'gl_santa_cruz', orgName: 'Santa Cruz Warriors', level: 'G_LEAGUE', contract: 'GLeague', ovr: 74, arc: 'Overseas Veteran', goal: 'TEAM_LEADER', vis: 66, nat: 'US' },
    { id: 'ai_p_20', first: 'Carlos', last: 'Navarro', gender: 'M', age: 34, pos: 'SG', region: 'EUROPE_WEST', orgId: 'acad_real_madrid', orgName: 'ACB Veteran Club', level: 'INTL_DOMESTIC_PRO', contract: 'OverseasPro', ovr: 75, arc: 'Overseas Veteran', goal: 'STAY_SUCCESSFUL_ORG', vis: 70, nat: 'ES' },
    // Women's Pathway AI Prospects (separate pool)
    { id: 'ai_w_01', first: 'Zoe', last: 'Ramsey', gender: 'W', age: 17, pos: 'PG', region: 'US_WEST', orgId: 'club_geybl_cal_stars', orgName: 'Cal Stars (Girls EYBL)', level: 'GRASSROOTS_CLUB', contract: 'Amateur', ovr: 77, arc: 'Blue-Chip Star', goal: 'RECRUITED_STRONGER_PROGRAM', vis: 84, nat: 'US' },
    { id: 'ai_w_02', first: 'Brianna', last: 'Holt', gender: 'W', age: 19, pos: 'PF', region: 'US_SOUTH', orgId: 'juco_trinity_valley_w', orgName: 'Trinity Valley CC (W)', level: 'JUCO', contract: 'Scholarship', ovr: 74, arc: 'JUCO / Lower-Div Sleeper', goal: 'RECRUITED_STRONGER_PROGRAM', vis: 35, nat: 'US' },
    { id: 'ai_w_03', first: 'Claire', last: 'Schaefer', gender: 'W', age: 21, pos: 'SG', region: 'US_MIDWEST', orgId: 'd2_ashland_w', orgName: 'Ashland Eagles (D2 W)', level: 'NCAA_D2', contract: 'Scholarship', ovr: 75, arc: 'Late Bloomer', goal: 'PURSUE_PRO_OPPORTUNITY', vis: 40, nat: 'US' },
    { id: 'ai_w_04', first: 'Camille', last: 'Dupont', gender: 'W', age: 18, pos: 'SF', region: 'EUROPE_WEST', orgId: 'acad_bourges_w', orgName: 'Tango Bourges Academy (W)', level: 'INTL_ACADEMY', contract: 'YouthAcademy', ovr: 75, arc: 'International Risers', goal: 'EARN_STARTING_ROLE', vis: 52, nat: 'FR' },
  ];

  specs.forEach((s, idx) => {
    const p = createUniversePlayer({
      id: s.id,
      firstName: s.first,
      lastName: s.last,
      position: s.pos,
      age: s.age,
      heightInches:
        s.gender === 'W'
          ? s.pos === 'PG' ? 68 : s.pos === 'SG' ? 71 : s.pos === 'SF' ? 73 : s.pos === 'PF' ? 75 : 77
          : s.pos === 'PG' ? 74 : s.pos === 'SG' ? 77 : s.pos === 'SF' ? 79 : s.pos === 'PF' ? 81 : 84,
      weightLbs: s.gender === 'W' ? 150 + (idx % 4) * 7 : 185 + (idx % 5) * 9,
      jerseyNumber: 3 + ((idx * 5) % 41),
      teamId: s.orgId,
      league: s.level === 'INTL_ACADEMY' || s.level === 'INTL_RESERVE' || s.level === 'INTL_DOMESTIC_PRO' ? 'INTL' : s.level === 'G_LEAGUE' ? 'NBA' : 'NCAA',
      targetOvr: s.ovr,
      archetype: s.arc,
      gender: s.gender,
      provenanceClass: 'generated_simulation',
      universeRatingContext: s.gender === 'W' ? 'NCAAW_SIM_OVR' : 'CUSTOM_SIM_OVR',
      nationalityCode: s.nat,
    });
    aiPlayers[s.id] = p;
    aiLifecycles[s.id] = {
      playerId: s.id,
      playerName: `${s.first} ${s.last}`,
      gender: s.gender,
      age: s.age,
      position: s.pos,
      region: s.region,
      currentOrgId: s.orgId,
      currentOrgName: s.orgName,
      currentLevel: s.level,
      contractStatus: s.contract,
      overall: p.overall,
      startingOverall: p.overall,
      goal: s.goal,
      arcTag: s.arc,
      visibilityScore: s.vis,
      discoveredByUser: s.vis >= 45,
      careerMoves: [`${seed}: Active with ${s.orgName} (${s.level})`],
      postPlayingRole: null,
      retired: false,
    };
  });

  return { aiPlayers, aiLifecycles };
}

function buildContextualOffersForLevel(
  player: UniversePlayer,
  level: PathwayLevel,
  gender: 'M' | 'W',
  currentDate: string,
  stateRef: {
    collegePrograms: PathwayEcosystemState['collegePrograms'];
    gLeagueTeams: PathwayEcosystemState['gLeagueTeams'];
    grassrootsClubs: PathwayEcosystemState['grassrootsClubs'];
  },
): OpportunityOffer[] {
  const role = derivePlayerRoles(player).primaryRole;
  const expires = addDaysISO(currentDate, 75);
  const offers: OpportunityOffer[] = [];
  const uid = `${currentDate}_${player.overall}`;

  if (level === 'LOCAL_YOUTH' || level === 'GRASSROOTS_CLUB' || level === 'HS_FRESHMAN_JV' || level === 'HS_VARSITY') {
    if (gender === 'W') {
      offers.push(
        {
          id: `offer_prep_w_${uid}`,
          playerId: player.id,
          category: 'PREP_TRANSFER',
          organizationId: 'prep_montverde_w',
          organizationName: 'Montverde Academy Girls',
          level: 'PREP_SCHOOL',
          competitionId: 'comp_prep_w',
          competitionName: 'National Girls Prep Circuit',
          rulesetId: 'HS_NFHS',
          contractStatus: 'Amateur',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 27,
          compensationLabel: 'National Prep Boarding Tuition Aid',
          lengthLabel: '1 Scholastic Year',
          coachingQuality: 91,
          developmentQuality: 93,
          competitionQuality: 84,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 76,
          locationLabel: 'Montverde, FL',
          advantages: ['National women’s scouting exposure', 'High-level daily practice'],
          risks: ['Fierce roster competition for shots'],
          eligibilityConsequence: 'Prep school year (preserves all 4 years of college eligibility).',
        },
        {
          id: `offer_juco_w_${uid}`,
          playerId: player.id,
          category: 'JUCO_OFFER',
          organizationId: 'juco_trinity_valley_w',
          organizationName: 'Trinity Valley CC Lady Cardinals',
          level: 'JUCO',
          competitionId: 'comp_juco_w',
          competitionName: 'NJCAA D1 Women',
          rulesetId: 'JUCO_NJCAA',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 30,
          compensationLabel: 'Full NJCAA D1 Athletic Scholarship',
          lengthLabel: '2-Year JUCO',
          coachingQuality: 86,
          developmentQuality: 80,
          competitionQuality: 76,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 72,
          locationLabel: 'Athens, TX',
          advantages: ['Immediate starter role', 'Historic pipeline to NCAAW D1 scholarships'],
          risks: ['Uses 1–2 years of collegiate clock'],
          eligibilityConsequence: 'Enters NJCAA Division I women’s competition.',
        },
        {
          id: `offer_ncaaw_d1_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'ncaaw_uconn_bridge',
          organizationName: 'NCAAW Division I Program',
          level: 'NCAA_W_D1',
          competitionId: 'comp_ncaaw_d1',
          competitionName: 'NCAA Division I Women (4×10m)',
          rulesetId: 'NCAA_W_D1',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: player.overall >= 74 ? 24 : 15,
          compensationLabel: 'Full NCAAW D1 Athletic Scholarship',
          lengthLabel: '4-Year Eligibility',
          coachingQuality: 92,
          developmentQuality: 91,
          competitionQuality: 88,
          rosterCompetitionRisk: 'High',
          promotionProbabilityPct: 68,
          locationLabel: 'National D1 Campus',
          advantages: ['Direct WNBA & EuroLeague Women scout visibility', 'Top-tier medical & strength staff'],
          risks: ['Tight freshman rotation'],
          eligibilityConsequence: 'Starts 4-year NCAAW Division I eligibility.',
        },
      );
    } else {
      offers.push(
        {
          id: `offer_prep_img_${uid}`,
          playerId: player.id,
          category: 'PREP_TRANSFER',
          organizationId: 'prep_img',
          organizationName: 'IMG Academy Ascenders',
          level: 'POSTGRAD_PREP',
          competitionId: 'comp_prep_national',
          competitionName: 'EYBL Scholastic & National Postgrad',
          rulesetId: 'HS_NFHS',
          contractStatus: 'Amateur',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 26,
          compensationLabel: 'Postgrad Prep Program (Non-Athletic Aid)',
          lengthLabel: '1 Postgrad Year',
          coachingQuality: 91,
          developmentQuality: 96,
          competitionQuality: 82,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 78,
          locationLabel: 'Bradenton, FL',
          advantages: ['Adds a development year without burning college eligibility', 'National D1 scout exposure'],
          risks: ['High-talent teammates share usage'],
          eligibilityConsequence: 'Uses postgraduate prep year; preserves all 4 college seasons.',
        },
        {
          id: `offer_juco_hutch_${uid}`,
          playerId: player.id,
          category: 'JUCO_OFFER',
          organizationId: 'juco_hutchinson',
          organizationName: 'Hutchinson CC Blue Dragons',
          level: 'JUCO',
          competitionId: 'comp_juco_njcaa',
          competitionName: 'KJCCC · NJCAA Division I',
          rulesetId: 'JUCO_NJCAA',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 30,
          compensationLabel: 'Full NJCAA D1 Athletic Scholarship',
          lengthLabel: '2-Year JUCO',
          coachingQuality: 86,
          developmentQuality: 82,
          competitionQuality: 76,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 74,
          locationLabel: 'Hutchinson, KS',
          advantages: ['Heavy starter minutes immediately', 'Proven springboard to NCAA D1 & D2 transfers'],
          risks: ['Intense 2-year transfer clock'],
          eligibilityConsequence: 'Starts NJCAA Division I eligibility.',
        },
        {
          id: `offer_d3_nyu_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'd3_nyu',
          organizationName: 'NYU Violets (NCAA Division III)',
          level: 'NCAA_D3',
          competitionId: 'comp_ncaa_d3',
          competitionName: 'UAA · NCAA Division III',
          rulesetId: 'NCAA_D3',
          contractStatus: 'WalkOn', // STRICT: NCAA D3 has ZERO athletic scholarships!
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 28,
          compensationLabel: 'No Athletic Aid (NCAA D3 Rule · Academic Merit/Need Only)',
          lengthLabel: '4-Year College',
          coachingQuality: 84,
          developmentQuality: 82,
          competitionQuality: 70,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 44,
          locationLabel: 'New York, NY',
          advantages: ['Immediate leadership & high-IQ system', 'Elite academics & urban network'],
          risks: ['Zero athletic scholarship permitted under NCAA D3 rules', 'Lower pro scout visibility'],
          eligibilityConsequence: 'Starts NCAA Division III eligibility (non-athletic aid).',
        },
        {
          id: `offer_d2_nw_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'd2_nw_missouri',
          organizationName: 'Northwest Missouri State Bearcats',
          level: 'NCAA_D2',
          competitionId: 'comp_ncaa_d2',
          competitionName: 'MIAA · NCAA Division II',
          rulesetId: 'NCAA_D2',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 25,
          compensationLabel: 'Partial/Full NCAA D2 Equivalency Scholarship',
          lengthLabel: '4-Year College',
          coachingQuality: 88,
          developmentQuality: 83,
          competitionQuality: 77,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 58,
          locationLabel: 'Maryville, MO',
          advantages: ['Championship D2 culture', 'Strong pathway to D1 transfer or overseas pro deals'],
          risks: ['Equivalency scholarship splits across roster'],
          eligibilityConsequence: 'Starts NCAA Division II eligibility.',
        },
      );
      if (player.overall >= 74) {
        offers.unshift({
          id: `offer_d1_mid_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'ncaa_d1_bridge',
          organizationName: 'NCAA Division I Mid-Major / High-Major Offer',
          level: 'NCAA_D1',
          competitionId: 'comp_ncaa_d1',
          competitionName: 'NCAA Division I',
          rulesetId: 'NCAA_D1',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: player.overall >= 77 ? 26 : 16,
          compensationLabel: 'Full NCAA Division I Athletic Scholarship',
          lengthLabel: '4-Year Eligibility',
          coachingQuality: 90,
          developmentQuality: 90,
          competitionQuality: 86,
          rosterCompetitionRisk: 'High',
          promotionProbabilityPct: 72,
          locationLabel: 'NCAA Division I Campus',
          advantages: ['Maximum NBA Draft & national TV visibility', 'Elite strength & film infrastructure'],
          risks: ['Older rotation players could limit freshman minutes'],
          eligibilityConsequence: 'Starts 4-year NCAA Division I eligibility.',
        });
      }
    }
  } else if (level === 'PREP_SCHOOL' || level === 'POSTGRAD_PREP' || level === 'JUCO') {
    if (gender === 'W') {
      offers.push(
        {
          id: `offer_juco_to_ncaaw_${uid}`,
          playerId: player.id,
          category: 'TRANSFER_PORTAL',
          organizationId: 'ncaaw_d1_transfer',
          organizationName: 'NCAAW Division I Program',
          level: 'NCAA_W_D1',
          competitionId: 'comp_ncaaw_d1',
          competitionName: 'NCAA Division I Women (4×10m)',
          rulesetId: 'NCAA_W_D1',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 26,
          compensationLabel: 'Full NCAAW Division I Athletic Scholarship',
          lengthLabel: '2–4 Years Remaining Eligibility',
          coachingQuality: 91,
          developmentQuality: 90,
          competitionQuality: 87,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 74,
          locationLabel: 'NCAAW D1 Campus',
          advantages: ['Step up to national women’s spotlight', 'Direct WNBA & overseas scouting'],
          risks: ['Faster physicality and defensive schemes'],
          eligibilityConsequence: 'Transfers into NCAAW Division I.',
        },
        {
          id: `offer_juco_to_d2w_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'd2_ashland_w',
          organizationName: 'Ashland Eagles (NCAA D2 Women)',
          level: 'NCAA_D2',
          competitionId: 'comp_ncaa_d2_w',
          competitionName: 'G-MAC · NCAA D2 Women',
          rulesetId: 'NCAA_D2',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 31,
          compensationLabel: 'Full NCAA D2 Women’s Scholarship',
          lengthLabel: '2–3 Years',
          coachingQuality: 89,
          developmentQuality: 83,
          competitionQuality: 78,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 62,
          locationLabel: 'Ashland, OH',
          advantages: ['Immediate featured offensive role', 'Annual D2 title contender'],
          risks: ['Lower WNBA draft exposure than D1'],
          eligibilityConsequence: 'Transfers into NCAA D2 Women.',
        },
      );
    } else {
      offers.push(
        {
          id: `offer_bridge_d1_${uid}`,
          playerId: player.id,
          category: 'TRANSFER_PORTAL',
          organizationId: 'ncaa_d1_bridge',
          organizationName: 'NCAA Division I Program',
          level: 'NCAA_D1',
          competitionId: 'comp_ncaa_d1',
          competitionName: 'NCAA Division I',
          rulesetId: 'NCAA_D1',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 25,
          compensationLabel: 'Full NCAA Division I Scholarship',
          lengthLabel: 'Remaining Eligibility (2–4 Yrs)',
          coachingQuality: 90,
          developmentQuality: 90,
          competitionQuality: 86,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 76,
          locationLabel: 'Four-Year D1 Campus',
          advantages: ['Major step up in visibility & pro scouting', 'Full scholarship'],
          risks: ['Must adapt quickly to D1 pace and length'],
          eligibilityConsequence: 'Advances to NCAA Division I.',
        },
        {
          id: `offer_bridge_d2_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'd2_nova_se',
          organizationName: 'Nova Southeastern Sharks (NCAA D2)',
          level: 'NCAA_D2',
          competitionId: 'comp_ncaa_d2',
          competitionName: 'Sunshine State · NCAA Division II',
          rulesetId: 'NCAA_D2',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 31,
          compensationLabel: 'NCAA D2 Athletic Scholarship',
          lengthLabel: '2–3 Years',
          coachingQuality: 89,
          developmentQuality: 84,
          competitionQuality: 78,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 64,
          locationLabel: 'Fort Lauderdale, FL',
          advantages: ['High-tempo featured role', 'Proven path to European pro & G League deals'],
          risks: ['Mid-tier media exposure'],
          eligibilityConsequence: 'Transfers to NCAA Division II.',
        },
        {
          id: `offer_bridge_naia_${uid}`,
          playerId: player.id,
          category: 'COLLEGE_OFFER',
          organizationId: 'naia_college_idaho',
          organizationName: 'College of Idaho Yotes (NAIA)',
          level: 'NAIA',
          competitionId: 'comp_naia',
          competitionName: 'Cascade Collegiate · NAIA',
          rulesetId: 'NAIA_COLLEGE',
          contractStatus: 'Scholarship',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 32,
          compensationLabel: 'NAIA Athletic Scholarship',
          lengthLabel: '2–3 Years',
          coachingQuality: 85,
          developmentQuality: 79,
          competitionQuality: 74,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 52,
          locationLabel: 'Caldwell, ID',
          advantages: ['Flexible NAIA transfer eligibility', 'Guaranteed centerpiece role'],
          risks: ['Requires strong showcase/pro tryout to break into G League'],
          eligibilityConsequence: 'Transfers to NAIA.',
        },
      );
    }
  } else if (level === 'NCAA_D3' || level === 'NAIA' || level === 'NCAA_D2' || level === 'NCAA_D1' || level === 'NCAA_W_D1') {
    if (gender === 'W') {
      offers.push(
        {
          id: `offer_wnba_camp_${uid}`,
          playerId: player.id,
          category: 'WNBA_CONTRACT',
          organizationId: 'wnba_ny_liberty_bridge',
          organizationName: 'WNBA Training Camp & Active Roster',
          level: 'WNBA',
          competitionId: 'comp_wnba_reg',
          competitionName: 'WNBA (4×10m · 12-Player Roster)',
          rulesetId: 'WNBA_PRO',
          contractStatus: 'WNBATrainingCamp',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 16,
          compensationLabel: 'WNBA Rookie Scale / Training Camp Contract',
          lengthLabel: '1–3 Seasons (Non-Guaranteed Camp)',
          coachingQuality: 93,
          developmentQuality: 92,
          competitionQuality: 96,
          rosterCompetitionRisk: 'High',
          promotionProbabilityPct: player.overall >= 76 ? 68 : 42,
          locationLabel: 'WNBA Franchise',
          advantages: ['Highest stage of women’s pro basketball', 'Elite tactical coaching'],
          risks: ['12-player WNBA roster crunch makes every camp rep critical'],
          eligibilityConsequence: 'Declares professional status for WNBA.',
          requiredMinAge: 20,
        },
        {
          id: `offer_euro_w_${uid}`,
          playerId: player.id,
          category: 'OVERSEAS_CONTRACT',
          organizationId: 'acad_bourges_w',
          organizationName: 'Tango Bourges Basket (EuroLeague Women)',
          level: 'INTL_CONTINENTAL_PRO',
          competitionId: 'comp_euroleague_w',
          competitionName: 'EuroLeague Women & LFB (FIBA 4×10m)',
          rulesetId: 'FIBA_WOMEN_PRO',
          contractStatus: 'OverseasPro',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 27,
          compensationLabel: '€135K–€240K Net Est. + Housing',
          lengthLabel: '1 Season Overseas Pro',
          coachingQuality: 90,
          developmentQuality: 89,
          competitionQuality: 89,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 71,
          locationLabel: 'Bourges, France',
          advantages: ['Guaranteed pro pay during WNBA offseason or full year', 'Top European women’s stage'],
          risks: ['FIBA ruleset & international travel adjustment'],
          eligibilityConsequence: 'Enters international women’s pro basketball.',
          requiredMinAge: 18,
        },
      );
    } else {
      const gTeam = stateRef.gLeagueTeams['gl_maine'] ?? Object.values(stateRef.gLeagueTeams)[0];
      offers.push(
        {
          id: `offer_col_sl_${uid}`,
          playerId: player.id,
          category: 'SUMMER_LEAGUE_INVITE',
          organizationId: gTeam.id,
          organizationName: `${gTeam.nbaAffiliateName} Summer Squad`,
          level: 'NBA_SUMMER_LEAGUE',
          competitionId: 'comp_nba_summer_league',
          competitionName: 'NBA Summer League (Las Vegas)',
          rulesetId: 'NBA_SUMMER_LEAGUE',
          contractStatus: 'TrainingCamp',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 24,
          compensationLabel: 'Summer League Invite + Pro Scout Showcase',
          lengthLabel: '5-Game Las Vegas Slate',
          coachingQuality: 90,
          developmentQuality: 89,
          competitionQuality: 88,
          rosterCompetitionRisk: 'High',
          promotionProbabilityPct: 58,
          locationLabel: 'Las Vegas, NV',
          advantages: ['All 30 NBA front offices in attendance', 'Direct gateway to Training Camp & Two-Way deals'],
          risks: ['Short 5-game evaluation window'],
          eligibilityConsequence: 'Enters pro Summer League evaluation (declares pro).',
          requiredMinAge: 19,
        },
        {
          id: `offer_col_gl_${uid}`,
          playerId: player.id,
          category: 'G_LEAGUE_OFFER',
          organizationId: 'gl_south_bay',
          organizationName: 'South Bay Lakers (NBA G League)',
          level: 'G_LEAGUE',
          competitionId: 'comp_gleague_2025',
          competitionName: 'NBA G League',
          rulesetId: 'G_LEAGUE_PRO',
          contractStatus: 'GLeague',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 29,
          compensationLabel: '$45K G League Standard Contract',
          lengthLabel: '1 Season',
          coachingQuality: 86,
          developmentQuality: 89,
          competitionQuality: 83,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 52,
          locationLabel: 'El Segundo, CA (Lakers Affiliate)',
          advantages: ['Daily NBA affiliate staff feedback', 'Direct Two-Way & 10-Day call-up visibility'],
          risks: ['Lower base salary than Europe'],
          eligibilityConsequence: 'Turns pro in NBA G League.',
          requiredMinAge: 18,
        },
        {
          id: `offer_col_overseas_${uid}`,
          playerId: player.id,
          category: 'OVERSEAS_CONTRACT',
          organizationId: 'acad_asvel_espoirs',
          organizationName: 'European Pro Domestic Club (FIBA)',
          level: 'INTL_DOMESTIC_PRO',
          competitionId: 'comp_euro_domestic_pro',
          competitionName: 'European Domestic Pro League',
          rulesetId: 'FIBA_PRO',
          contractStatus: 'OverseasPro',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 27,
          compensationLabel: '€175K–€280K Net Est. + Housing',
          lengthLabel: '1 Season Pro Contract',
          coachingQuality: 88,
          developmentQuality: 86,
          competitionQuality: 86,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 45,
          locationLabel: 'Europe (FIBA)',
          advantages: ['Immediate guaranteed pro income', 'Builds pro resume toward EuroLeague or NBA'],
          risks: ['Fewer nightly NBA front-office reps than G League'],
          eligibilityConsequence: 'Turns pro overseas.',
          requiredMinAge: 18,
        },
      );
    }
  } else if (level === 'INTL_ACADEMY' || level === 'INTL_RESERVE') {
    offers.push(
      {
        id: `offer_acad_senior_${uid}`,
        playerId: player.id,
        category: 'ACADEMY_PROMOTION',
        organizationId: gender === 'W' ? 'acad_bourges_w' : 'acad_real_madrid',
        organizationName: gender === 'W' ? 'Tango Bourges Senior (EuroLeague W)' : 'Real Madrid Baloncesto Senior (ACB / EuroLeague)',
        level: 'INTL_CONTINENTAL_PRO',
        competitionId: gender === 'W' ? 'comp_euroleague_w' : 'comp_euroleague_m',
        competitionName: gender === 'W' ? 'EuroLeague Women Senior' : 'ACB & EuroLeague Senior',
        rulesetId: gender === 'W' ? 'FIBA_WOMEN_PRO' : 'FIBA_PRO',
        contractStatus: 'OverseasPro',
        issuedDate: currentDate,
        expiresDate: expires,
        status: 'New',
        expectedRole: role,
        projectedMinutes: 22,
        compensationLabel: gender === 'W' ? '€140K Senior Promotion Deal' : '€350K Senior Club Promotion (NBA Out Clause)',
        lengthLabel: '2 Seasons Senior Club',
        coachingQuality: 94,
        developmentQuality: 93,
        competitionQuality: 92,
        rosterCompetitionRisk: 'High',
        promotionProbabilityPct: 74,
        locationLabel: gender === 'W' ? 'Bourges, France' : 'Madrid, Spain',
        advantages: ['Organic internal academy-to-senior promotion', 'Top-tier tactical pro basketball'],
        risks: ['Must earn minutes ahead of seasoned EuroLeague veterans'],
        eligibilityConsequence: 'Promotes from Youth Academy to Senior Pro Roster.',
      },
    );
    if (gender === 'M') {
      offers.push({
        id: `offer_acad_nba_sl_${uid}`,
        playerId: player.id,
        category: 'SUMMER_LEAGUE_INVITE',
        organizationId: 'gl_austin_spurs',
        organizationName: 'San Antonio Spurs Summer / Pro Bridge',
        level: 'NBA_SUMMER_LEAGUE',
        competitionId: 'comp_nba_summer_league',
        competitionName: 'NBA Summer League (Las Vegas)',
        rulesetId: 'NBA_SUMMER_LEAGUE',
        contractStatus: 'TrainingCamp',
        issuedDate: currentDate,
        expiresDate: expires,
        status: 'New',
        expectedRole: role,
        projectedMinutes: 23,
        compensationLabel: 'NBA Summer League & Draft Scout Bridge',
        lengthLabel: 'Las Vegas Summer Slate',
        coachingQuality: 92,
        developmentQuality: 92,
        competitionQuality: 89,
        rosterCompetitionRisk: 'Moderate',
        promotionProbabilityPct: 62,
        locationLabel: 'Las Vegas, NV / San Antonio, TX',
        advantages: ['Direct NBA evaluation on North American floor'],
        risks: ['Requires adjusting to NBA spacing and whistle'],
        eligibilityConsequence: 'Enters NBA Summer League bridge.',
        requiredMinAge: 19,
      });
    }
  } else {
    // Pro levels (INTL_DOMESTIC_PRO, INTL_CONTINENTAL_PRO, G_LEAGUE, NBA_SUMMER_LEAGUE, NBA_TRAINING_CAMP)
    if (gender === 'M') {
      offers.push(
        {
          id: `offer_pro_twoway_${uid}`,
          playerId: player.id,
          category: 'TWO_WAY_CONTRACT',
          organizationId: 'nba_bos',
          organizationName: 'Boston Celtics',
          level: 'NBA',
          competitionId: 'comp_nba_reg',
          competitionName: 'NBA Regular Season (Two-Way Bridge)',
          rulesetId: 'NBA_PRO',
          contractStatus: 'TwoWay',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 14,
          compensationLabel: `$578K Two-Way (Max ${PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames} NBA Active Games)`,
          lengthLabel: '1 Season Two-Way',
          coachingQuality: 93,
          developmentQuality: 93,
          competitionQuality: 97,
          rosterCompetitionRisk: 'High',
          promotionProbabilityPct: 66,
          locationLabel: 'Boston, MA / Maine Celtics Affiliate',
          advantages: ['NBA bench opportunity paired with Maine Celtics affiliate reps'],
          risks: ['50-game NBA active limit until standard conversion'],
          eligibilityConsequence: 'Signs NBA Two-Way bridge contract.',
          requiredMinAge: 19,
        },
        {
          id: `offer_pro_gl_${uid}`,
          playerId: player.id,
          category: 'G_LEAGUE_OFFER',
          organizationId: 'gl_okc_blue',
          organizationName: 'Oklahoma City Blue',
          level: 'G_LEAGUE',
          competitionId: 'comp_gleague_2025',
          competitionName: 'NBA G League',
          rulesetId: 'G_LEAGUE_PRO',
          contractStatus: 'GLeague',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 31,
          compensationLabel: '$45K G League Standard + Affiliate Development',
          lengthLabel: '1 Season',
          coachingQuality: 89,
          developmentQuality: 92,
          competitionQuality: 84,
          rosterCompetitionRisk: 'Low',
          promotionProbabilityPct: 58,
          locationLabel: 'Oklahoma City, OK (Thunder Affiliate)',
          advantages: ['Elite player development pipeline', 'High-volume live game reps'],
          risks: ['Non-guaranteed NBA recall'],
          eligibilityConsequence: 'Signs NBA G League contract.',
          requiredMinAge: 18,
        },
        {
          id: `offer_pro_euro_${uid}`,
          playerId: player.id,
          category: 'OVERSEAS_CONTRACT',
          organizationId: 'acad_real_madrid',
          organizationName: 'EuroLeague Contender Club',
          level: 'INTL_CONTINENTAL_PRO',
          competitionId: 'comp_euroleague_m',
          competitionName: 'EuroLeague & Domestic Pro (FIBA)',
          rulesetId: 'FIBA_PRO',
          contractStatus: 'OverseasPro',
          issuedDate: currentDate,
          expiresDate: expires,
          status: 'New',
          expectedRole: role,
          projectedMinutes: 25,
          compensationLabel: '€650K Net Est. + Performance Bonuses',
          lengthLabel: '2 Seasons (NBA Out Clause)',
          coachingQuality: 94,
          developmentQuality: 91,
          competitionQuality: 92,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: 60,
          locationLabel: 'Europe (EuroLeague)',
          advantages: ['Strong guaranteed financial package', 'High-stakes championship basketball'],
          risks: ['Less direct mid-season NBA 10-Day access'],
          eligibilityConsequence: 'Signs continental European pro contract.',
          requiredMinAge: 18,
        },
      );
    }
  }

  return offers;
}

/**
 * Initializes the complete Part 6 Player Pathways & Development Ecosystem
 * from any of the 16 Career Origin Presets or a Custom Origin Builder configuration.
 */
export function createPathwayEcosystem(
  originPresetId = 'origin_underrated_local',
  custom?: CustomOriginOptions,
  seed = 202606,
): PathwayEcosystemState {
  const preset: CareerOriginPreset =
    CAREER_ORIGIN_PRESETS.find((p) => p.id === originPresetId) ?? CAREER_ORIGIN_PRESETS[1];

  const gender = custom?.gender ?? preset.genderDefault;
  const startingLevel = custom?.startingLevel ?? preset.startingLevel;
  const startingAge = custom?.age ?? preset.startingAge;
  const startingOverall = custom?.startingOverall ?? preset.startingOverall;
  const mode = custom?.mode ?? preset.modeTag;
  const difficultyMode: PathwayDifficultyMode = custom?.difficultyMode ?? 'Standard';
  const unlimitedSandboxUpgrades =
    custom?.unlimitedSandboxUpgrades ?? (difficultyMode === 'Sandbox' || true);

  const { clubs: grassrootsClubs, players: clubPlayers } = buildGrassrootsClubsAndRosters();
  const { programs: collegePrograms, players: collegePlayers } = buildExpandedCollegeAndAcademies();
  const { teams: gLeagueTeams, players: gLeaguePlayers } = buildGLeagueEcosystem();
  const { aiPlayers, aiLifecycles } = buildInitialAIProspects(seed);

  const currentDate = '2025-10-15';
  const seasonLabel = '2025-26';
  const userPlayerId = 'user_pathway_player';
  const position: Position = custom?.position ?? (gender === 'W' ? 'SG' : 'PG');

  // Resolve starting organization
  const startingOrgObj =
    collegePrograms[preset.startingOrgId] ??
    gLeagueTeams[preset.startingOrgId] ??
    grassrootsClubs[preset.startingOrgId] ??
    Object.values(collegePrograms)[0];

  const userPlayer = createUniversePlayer({
    id: userPlayerId,
    firstName: custom?.firstName?.trim() || (gender === 'W' ? 'Maya' : 'Jordan'),
    lastName: custom?.lastName?.trim() || 'Mercer',
    position,
    age: startingAge,
    heightInches:
      gender === 'W'
        ? position === 'PG' ? 68 : position === 'SG' ? 71 : position === 'SF' ? 73 : position === 'PF' ? 75 : 77
        : position === 'PG' ? 74 : position === 'SG' ? 77 : position === 'SF' ? 79 : position === 'PF' ? 81 : 84,
    weightLbs: gender === 'W' ? 156 : 196,
    jerseyNumber: 7,
    teamId: startingOrgObj.id,
    league:
      isScholasticLevel(startingLevel) || startingLevel === 'GRASSROOTS_CLUB'
        ? 'HS'
        : isCollegeLevel(startingLevel)
        ? 'NCAA'
        : startingLevel.startsWith('INTL')
        ? 'INTL'
        : 'NBA',
    targetOvr: startingOverall,
    archetype: preset.shortSubtitle,
    gender,
    provenanceClass: 'user_created',
    universeRatingContext: gender === 'W' ? 'NCAAW_SIM_OVR' : 'CUSTOM_SIM_OVR',
    nationalityCode: startingLevel.startsWith('INTL') ? 'ES' : 'US',
    isUser: true,
  });

  const players: Record<string, UniversePlayer> = {
    ...clubPlayers,
    ...collegePlayers,
    ...gLeaguePlayers,
    ...aiPlayers,
    [userPlayerId]: userPlayer,
  };

  const userDev = createInitialDevelopmentProfile(
    userPlayer,
    preset.archetype,
    unlimitedSandboxUpgrades,
    currentDate,
    seasonLabel,
  );

  const development: PathwayEcosystemState['development'] = {
    [userPlayerId]: userDev,
  };
  for (const lc of Object.values(aiLifecycles)) {
    const p = players[lc.playerId];
    if (p) {
      development[lc.playerId] = createInitialDevelopmentProfile(
        p,
        lc.arcTag === 'Late Bloomer'
          ? 'LATE_DEVELOPER'
          : lc.arcTag === 'Stagnating Prospect'
          ? 'HIGH_FLOOR_LIMITED_CEILING'
          : 'VERSATILE_MULTI_POSITION',
        false,
        currentDate,
        seasonLabel,
      );
    }
  }

  const startingCompName =
    collegePrograms[preset.startingOrgId]?.conference ??
    gLeagueTeams[preset.startingOrgId]?.conference ??
    grassrootsClubs[preset.startingOrgId]?.circuit ??
    'NBA G League';
  const startingParentNba = gLeagueTeams[preset.startingOrgId]?.nbaAffiliateId ?? null;

  const primaryAff: PlayerAffiliation = {
    id: `aff_init_primary_${userPlayerId}`,
    playerId: userPlayerId,
    organizationId: startingOrgObj.id,
    organizationName: startingOrgObj.name,
    level: startingLevel,
    competitionId: `comp_${startingLevel.toLowerCase()}`,
    competitionName: startingCompName,
    rulesetId: getRulesetForPathwayLevel(startingLevel, gender),
    startDate: currentDate,
    endDate: null,
    jerseyNumber: userPlayer.jerseyNumber,
    role: userDev.primaryRole,
    contractStatus: preset.contractStatus,
    parentNbaTeamId: startingParentNba,
    status: 'Active',
  };

  const initialAffList: PlayerAffiliation[] = [primaryAff];
  if (
    preset.startingClubId &&
    preset.startingClubId !== startingOrgObj.id &&
    grassrootsClubs[preset.startingClubId] &&
    isScholasticLevel(startingLevel)
  ) {
    const club = grassrootsClubs[preset.startingClubId];
    initialAffList.push({
      id: `aff_init_club_${userPlayerId}`,
      playerId: userPlayerId,
      organizationId: club.id,
      organizationName: club.name,
      level: 'GRASSROOTS_CLUB',
      competitionId: `comp_club_${club.circuit.toLowerCase().replace(/\s+/g, '_')}`,
      competitionName: club.circuit,
      rulesetId: 'GRASSROOTS_CLUB',
      startDate: currentDate,
      endDate: null,
      isSecondaryConcurrent: true,
      jerseyNumber: userPlayer.jerseyNumber,
      role: userDev.primaryRole,
      contractStatus: 'Amateur',
      status: 'Active',
    });
  }

  const eligibility: Record<string, PlayerEligibilityRecord> = {
    [userPlayerId]: {
      playerId: userPlayerId,
      age: startingAge,
      gender,
      hsYearsUsed: isScholasticLevel(startingLevel) ? 3 : 4,
      prepPostgradUsed: startingLevel === 'POSTGRAD_PREP',
      jucoYearsUsed: startingLevel === 'JUCO' ? 1 : 0,
      collegeYearsUsed:
        startingLevel === 'NCAA_D2' || startingLevel === 'NCAA_D3' || startingLevel === 'NAIA'
          ? 2
          : isProPrimaryLevel(startingLevel)
          ? 4
          : 0,
      redshirtUsed: false,
      academicStanding: isProPrimaryLevel(startingLevel) ? 'ProDeclared' : 'Eligible',
      nbaDraftEligible: gender === 'M' && startingAge >= 19,
      wnbaDraftEligible: gender === 'W' && startingAge >= 20,
      twoWayDaysOrGamesUsed: 0,
      twoWayMaxGames: PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames,
      serviceYearsPro: isProPrimaryLevel(startingLevel) ? Math.max(0, startingAge - 21) : 0,
      eligibilityNotes: [
        `Origin: ${preset.title}`,
        gender === 'W'
          ? 'Women’s Pathway ruleset active (4×10m NCAAW / WNBA / EuroLeague W).'
          : 'Men’s Pathway ruleset active (Scholastic / JUCO / NCAA D3-D2-D1 / NAIA / G League / NBA / Intl).',
      ],
    },
  };

  const scouts = createDefaultScouts();
  const initialReports = [
    generateScoutReport(scouts[0], userPlayer, userDev, primaryAff.competitionName, 5, currentDate, seed + 11),
    generateScoutReport(scouts[2], userPlayer, userDev, primaryAff.competitionName, 5, currentDate, seed + 29),
    generateScoutReport(scouts[4], userPlayer, userDev, primaryAff.competitionName, 3, currentDate, seed + 47),
  ];

  const offers = buildContextualOffersForLevel(
    userPlayer,
    startingLevel,
    gender,
    currentDate,
    { collegePrograms, gLeagueTeams, grassrootsClubs },
  );

  const milestones = buildDefaultMilestones().map((m) => {
    if (m.id === 'ms_club_debut' && initialAffList.some((a) => a.level === 'GRASSROOTS_CLUB')) {
      return { ...m, achieved: true, achievedDate: currentDate };
    }
    if (m.id === 'ms_college_offer' && isCollegeLevel(startingLevel)) {
      return { ...m, achieved: true, achievedDate: currentDate };
    }
    if (m.id === 'ms_pro_contract' && isProPrimaryLevel(startingLevel)) {
      return { ...m, achieved: true, achievedDate: currentDate };
    }
    return m;
  });

  return {
    saveVersion: 5,
    slotId: `pathway_${originPresetId}`,
    name: `${userPlayer.firstName} ${userPlayer.lastName} · ${preset.title}`,
    mode,
    difficultyMode,
    gender,
    originPresetId: preset.id,
    currentDate,
    seasonLabel,
    seasonIndex: 1,
    userPlayerId,
    players,
    affiliations: {
      [userPlayerId]: initialAffList,
    },
    eligibility,
    seasonStats: {
      [userPlayerId]: [],
    },
    development,
    scouts,
    scoutAssignments: [
      {
        id: 'sa_init_1',
        scoutId: scouts[1].id,
        scoutName: scouts[1].name,
        targetType: 'JUCO',
        targetId: 'juco_hutchinson',
        targetLabel: 'NJCAA Region V & VI Sleeper Scan',
        region: 'US_MIDWEST',
        assignedDate: currentDate,
        status: 'Active',
        observationsCompleted: 4,
      },
      {
        id: 'sa_init_2',
        scoutId: scouts[4].id,
        scoutName: scouts[4].name,
        targetType: 'ACADEMY',
        targetId: 'acad_real_madrid',
        targetLabel: 'Western Europe U18 / Reserve Pipeline',
        region: 'EUROPE_WEST',
        assignedDate: currentDate,
        status: 'Active',
        observationsCompleted: 6,
      },
    ],
    scoutingReports: initialReports,
    watchlistPlayerIds: gender === 'W' ? ['ai_w_01', 'ai_w_02', 'ai_w_04'] : ['ai_p_02', 'ai_p_06', 'ai_p_10'],
    offers,
    timeline: [
      {
        id: `tl_origin_${userPlayerId}`,
        date: currentDate,
        seasonLabel,
        playerId: userPlayerId,
        type: 'ORIGIN',
        title: `Career Started: ${preset.title}`,
        detail: `${userPlayer.firstName} ${userPlayer.lastName} began at ${startingOrgObj.name} (${startingLevel}) with permanent ID ${userPlayerId}.`,
        organizationName: startingOrgObj.name,
        level: startingLevel,
      },
    ],
    milestones,
    pathwayHonors: [],
    grassrootsClubs,
    collegePrograms,
    gLeagueTeams,
    gLeagueAssignments: [],
    showcaseReports: [],
    lastSummerLeague: null,
    lastTrainingCamp: null,
    aiLifecycles,
    dataCoverageRegistry: PART6_DATA_COVERAGE_REGISTRY,
    recentBoxes: [],
    lastSavedAt: new Date().toISOString(),
  };
}

/**
 * Dynamically derives the interactive Player Pathway Graph (`PathwayNode[]` + `PathwayEdge[]`)
 * from real affiliations, stats, offers, milestones, and eligibility locks.
 */
export function buildPlayerPathwayGraph(
  state: PathwayEcosystemState,
  playerId: string = state.userPlayerId,
): { nodes: PathwayNode[]; edges: PathwayEdge[] } {
  const affs = state.affiliations[playerId] ?? [];
  const stats = state.seasonStats[playerId] ?? [];
  const elig = state.eligibility[playerId];
  const nodes: PathwayNode[] = [];
  const edges: PathwayEdge[] = [];

  let prevPrimaryNodeId: string | null = null;

  affs.forEach((aff) => {
    const matchingStats = stats.filter(
      (s) => s.organizationId === aff.organizationId && s.level === aff.level,
    );
    const statSummary =
      matchingStats.length > 0
        ? matchingStats
            .map((s) => `${s.seasonLabel}: ${s.ppg} PPG · ${s.rpg} RPG · ${s.apg} APG (${s.gamesPlayed} GP)`)
            .join(' | ')
        : 'Active roster — no completed season stats logged yet';

    const nodeId = `node_aff_${aff.id}`;
    nodes.push({
      id: nodeId,
      label: aff.organizationName,
      organizationId: aff.organizationId,
      organizationName: aff.organizationName,
      level: aff.level,
      competitionName: aff.competitionName,
      dateRange: `${aff.startDate} → ${aff.endDate ?? 'Present'}`,
      state: aff.status === 'Active' ? 'current' : 'completed',
      role: aff.role,
      contractStatus: aff.contractStatus,
      statSummary,
    });

    if (prevPrimaryNodeId) {
      edges.push({
        fromNodeId: prevPrimaryNodeId,
        toNodeId: nodeId,
        label: aff.isSecondaryConcurrent ? 'Concurrent Club' : aff.contractStatus,
        isActivePath: true,
      });
    }
    if (!aff.isSecondaryConcurrent) {
      prevPrimaryNodeId = nodeId;
    }
  });

  // Add offers as available / rejected / expired branch nodes
  const userOffers = state.offers.filter((o) => o.playerId === playerId).slice(0, 6);
  for (const offer of userOffers) {
    if (offer.status === 'Accepted') continue;
    const nodeState: PathwayNode['state'] =
      offer.status === 'Expired' || offer.expiresDate < state.currentDate
        ? 'expired'
        : offer.status === 'Rejected'
        ? 'rejected'
        : offer.status === 'Ineligible'
        ? 'locked'
        : 'available';

    const nodeId = `node_offer_${offer.id}`;
    nodes.push({
      id: nodeId,
      label: offer.organizationName,
      organizationId: offer.organizationId,
      organizationName: offer.organizationName,
      level: offer.level,
      competitionName: offer.competitionName,
      dateRange: `Expires ${offer.expiresDate}`,
      state: nodeState,
      role: offer.expectedRole,
      contractStatus: offer.contractStatus,
      reason:
        nodeState === 'expired'
          ? `Offer expired on ${offer.expiresDate}.`
          : nodeState === 'rejected'
          ? 'Declined by player.'
          : offer.ineligibleReason ?? `${offer.projectedMinutes} proj. MPG · ${offer.compensationLabel}`,
      offerId: offer.id,
    });

    if (prevPrimaryNodeId) {
      edges.push({
        fromNodeId: prevPrimaryNodeId,
        toNodeId: nodeId,
        label: nodeState === 'available' ? 'Open Offer' : nodeState,
        isActivePath: false,
      });
    }
  }

  // Add explicit locked future tier node so player sees why top-flight routes are locked
  if (elig) {
    const hasTopLeague = affs.some((a) => a.level === 'NBA' || a.level === 'WNBA');
    if (!hasTopLeague) {
      const targetLeague = elig.gender === 'W' ? 'WNBA' : 'NBA';
      const minAge = elig.gender === 'W' ? 20 : 19;
      const lockedReason =
        elig.age < minAge
          ? `Locked: ${targetLeague} entry requires minimum age ${minAge}+ (current age ${elig.age}) and pro/college readiness.`
          : `Locked: Earn a Summer League, Two-Way, 10-Day, Training Camp, or Draft pathway offer through live performance.`;

      const lockNodeId = `node_locked_${targetLeague}`;
      nodes.push({
        id: lockNodeId,
        label: `${targetLeague} Active Roster`,
        organizationId: targetLeague.toLowerCase(),
        organizationName: `${targetLeague} Top-Flight Stage`,
        level: targetLeague,
        competitionName: `${targetLeague} Regular Season`,
        dateRange: 'Future Tier',
        state: 'locked',
        reason: lockedReason,
      });
      if (prevPrimaryNodeId) {
        edges.push({
          fromNodeId: prevPrimaryNodeId,
          toNodeId: lockNodeId,
          label: 'Locked Tier',
          isActivePath: false,
        });
      }
    }
  }

  // Include achieved milestones as milestone nodes
  for (const ms of state.milestones.filter((m) => m.achieved).slice(0, 3)) {
    nodes.push({
      id: `node_ms_${ms.id}`,
      label: ms.title,
      organizationId: 'milestone',
      organizationName: ms.category,
      level: affs[affs.length - 1]?.level ?? 'GRASSROOTS_CLUB',
      competitionName: 'Career Milestone',
      dateRange: ms.achievedDate ?? state.currentDate,
      state: 'milestone',
      reason: ms.description,
    });
  }

  return { nodes, edges };
}

function buildGenericOpponentRoster(
  prefix: string,
  targetOvr: number,
  gender: 'M' | 'W',
  league: Player['league'],
): Player[] {
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF'];
  return positions.map((pos, idx) =>
    createUniversePlayer({
      id: `${prefix}_opp_${idx}`,
      firstName: gender === 'W' ? 'Jordan' : 'Chris',
      lastName: `Opponent${idx + 1}`,
      position: pos,
      age: 20 + (idx % 4),
      heightInches: gender === 'W' ? 71 : 78,
      weightLbs: gender === 'W' ? 156 : 202,
      jerseyNumber: 4 + idx * 3,
      teamId: prefix,
      league,
      targetOvr: targetOvr + (idx < 2 ? 2 : idx > 5 ? -3 : 0),
      archetype: 'Two-Way Starter',
      gender,
      provenanceClass: 'generated_simulation',
      universeRatingContext: gender === 'W' ? 'NCAAW_SIM_OVR' : 'CUSTOM_SIM_OVR',
      nationalityCode: 'US',
    }),
  );
}

/**
 * Simulates a complete season at the user's current active competition level (or a specific secondary
 * grassroots club season when `overrideAffId` is provided) via `simulateBasketballGame`.
 * Strictly separates stat lines per `(seasonLabel, competitionId, organizationId, level)`.
 */
export function simulateCurrentLevelSeason(
  state: PathwayEcosystemState,
  seed: number,
  overrideAffId?: string,
): {
  nextState: PathwayEcosystemState;
  statLine: CompetitionSeasonStatLine;
} {
  const user = state.players[state.userPlayerId];
  const elig = state.eligibility[state.userPlayerId];
  const userAffs = state.affiliations[state.userPlayerId] ?? [];
  const activeAff =
    (overrideAffId ? userAffs.find((a) => a.id === overrideAffId) : null) ??
    userAffs.find((a) => a.status === 'Active' && !a.isSecondaryConcurrent) ??
    userAffs.find((a) => a.status === 'Active') ??
    userAffs[userAffs.length - 1];

  const rulesetId = getRulesetForPathwayLevel(activeAff.level, elig.gender);
  const compType = getCompetitionTypeForLevel(activeAff.level);
  const leagueCode: Player['league'] =
    isScholasticLevel(activeAff.level) || activeAff.level === 'GRASSROOTS_CLUB'
      ? 'HS'
      : isCollegeLevel(activeAff.level)
      ? 'NCAA'
      : activeAff.level.startsWith('INTL')
      ? 'INTL'
      : 'NBA';

  const levelTargetOvr =
    activeAff.level === 'NBA' || activeAff.level === 'WNBA'
      ? 82
      : activeAff.level === 'INTL_CONTINENTAL_PRO'
      ? 79
      : activeAff.level === 'G_LEAGUE' || activeAff.level === 'INTL_DOMESTIC_PRO' || activeAff.level === 'NCAA_D1' || activeAff.level === 'NCAA_W_D1'
      ? 76
      : activeAff.level === 'JUCO' || activeAff.level === 'NCAA_D2' || activeAff.level === 'PREP_SCHOOL' || activeAff.level === 'POSTGRAD_PREP' || activeAff.level === 'INTL_ACADEMY' || activeAff.level === 'INTL_RESERVE'
      ? 73
      : 69;

  // Assemble user team roster (pulling from clubs / programs / gLeagueTeams if available)
  const prog = state.collegePrograms[activeAff.organizationId];
  const club = state.grassrootsClubs[activeAff.organizationId];
  const gTeam = state.gLeagueTeams[activeAff.organizationId];
  const rosterIds = prog?.rosterIds ?? club?.rosterIds ?? gTeam?.rosterIds ?? [];
  const teammates: Player[] = [user];
  for (const rid of rosterIds) {
    if (rid !== user.id && state.players[rid]) teammates.push(state.players[rid]);
  }
  while (teammates.length < 8) {
    teammates.push(...buildGenericOpponentRoster(`tm_${activeAff.organizationId}`, levelTargetOvr, elig.gender, leagueCode).slice(0, 8 - teammates.length));
  }

  const simSampleGames = 6;
  const fullSeasonGames =
    activeAff.level === 'GRASSROOTS_CLUB'
      ? 18
      : activeAff.level === 'NBA_SUMMER_LEAGUE'
      ? 5
      : activeAff.level === 'NBA'
      ? 62
      : activeAff.level === 'WNBA'
      ? 40
      : activeAff.level === 'G_LEAGUE'
      ? 34
      : 28;

  const boxes: GameBoxScore[] = [];
  let gPlayed = 0;
  let gStarted = 0;
  let sumMin = 0;
  let sumPts = 0;
  let sumReb = 0;
  let sumAst = 0;
  let sumStl = 0;
  let sumBlk = 0;
  let sumTov = 0;
  let sumFgm = 0;
  let sumFga = 0;
  let sum3pm = 0;
  let sum3pa = 0;
  let sumFtm = 0;
  let sumFta = 0;

  for (let i = 0; i < simSampleGames; i++) {
    const oppRoster = buildGenericOpponentRoster(`opp_${activeAff.level}_${i}`, levelTargetOvr, elig.gender, leagueCode);
    const box = simulateBasketballGame({
      gameId: `pw_${state.seasonLabel}_${activeAff.level}_g${i}_${seed}`,
      date: addDaysISO(state.currentDate, i * 18),
      seasonLabel: state.seasonLabel,
      league: leagueCode,
      competitionType: compType,
      rulesetId,
      competitionId: activeAff.competitionId,
      home: {
        id: activeAff.organizationId,
        name: activeAff.organizationName,
        abbr: activeAff.organizationName.slice(0, 3).toUpperCase(),
        pace: prog?.pace ?? gTeam?.pace ?? 73,
        coachingStyle: prog?.coachingStyle ?? gTeam?.coachingStyle ?? 'Balanced',
        roster: teammates.slice(0, 9),
        userRoleOverride: 'Starter',
      },
      away: {
        id: `opp_${activeAff.level}_${i}`,
        name: `${activeAff.competitionName} Rival ${i + 1}`,
        abbr: `R${i + 1}`,
        pace: 73,
        coachingStyle: 'Balanced',
        roster: oppRoster,
      },
      seed: seed + i * 313,
    });
    boxes.push(box);
    const uLine = box.home.players.find((p) => p.playerId === user.id);
    if (uLine) {
      gPlayed += 1;
      if (uLine.started) gStarted += 1;
      sumMin += uLine.minutes;
      sumPts += uLine.points;
      sumReb += uLine.rebounds;
      sumAst += uLine.assists;
      sumStl += uLine.steals;
      sumBlk += uLine.blocks;
      sumTov += uLine.turnovers;
      sumFgm += uLine.fgm;
      sumFga += uLine.fga;
      sum3pm += uLine.tpm;
      sum3pa += uLine.tpa;
      sumFtm += uLine.ftm;
      sumFta += uLine.fta;
    }
  }

  const denom = Math.max(1, gPlayed);
  const ppg = Number((sumPts / denom).toFixed(1));
  const rpg = Number((sumReb / denom).toFixed(1));
  const apg = Number((sumAst / denom).toFixed(1));
  const spg = Number((sumStl / denom).toFixed(1));
  const bpg = Number((sumBlk / denom).toFixed(1));
  const tov = Number((sumTov / denom).toFixed(1));
  const mpg = Number((sumMin / denom).toFixed(1));
  const fgPct = sumFga > 0 ? Number((sumFgm / sumFga).toFixed(3)) : 0.45;
  const threePct = sum3pa > 0 ? Number((sum3pm / sum3pa).toFixed(3)) : 0.35;
  const ftPct = sumFta > 0 ? Number((sumFtm / sumFta).toFixed(3)) : 0.78;

  const statLine: CompetitionSeasonStatLine = {
    id: `stat_${user.id}_${state.seasonLabel}_${activeAff.level}_${activeAff.organizationId}`,
    playerId: user.id,
    seasonLabel: state.seasonLabel,
    competitionId: activeAff.competitionId,
    competitionName: activeAff.competitionName,
    organizationId: activeAff.organizationId,
    organizationName: activeAff.organizationName,
    level: activeAff.level,
    rulesetId,
    gamesPlayed: fullSeasonGames,
    gamesStarted: Math.round((gStarted / denom) * fullSeasonGames),
    minutesPerGame: mpg,
    ppg,
    rpg,
    apg,
    spg,
    bpg,
    tov,
    fgPct,
    threePct,
    ftPct,
    totalPoints: Math.round(ppg * fullSeasonGames),
    totalRebounds: Math.round(rpg * fullSeasonGames),
    totalAssists: Math.round(apg * fullSeasonGames),
    isVerifiedReal: false,
  };

  // Apply realistic skill-specific development
  const envQuality = prog?.coachingRating ?? club?.coachingQuality ?? 85;
  const devRes = applyDevelopmentTick(
    user,
    state.development[user.id],
    envQuality,
    state.seasonLabel,
    state.currentDate,
    seed + 901,
    fullSeasonGames,
  );

  // Only advance full calendar year + age if this is a primary full season (not secondary summer club)
  const isSecondaryClub = activeAff.isSecondaryConcurrent || activeAff.level === 'GRASSROOTS_CLUB';
  const nextAge = isSecondaryClub ? devRes.updatedPlayer.age : devRes.updatedPlayer.age + 1;
  const agedUser: UniversePlayer = { ...devRes.updatedPlayer, age: nextAge };
  const nextSeasonIndex = isSecondaryClub ? state.seasonIndex : state.seasonIndex + 1;
  const nextYearStart = 2025 + nextSeasonIndex - 1;
  const nextSeasonLabel = `${nextYearStart}-${String((nextYearStart + 1) % 100).padStart(2, '0')}`;
  const nextDate = isSecondaryClub ? addDaysISO(state.currentDate, 45) : `${nextYearStart}-10-15`;

  const nextElig: PlayerEligibilityRecord = {
    ...elig,
    age: nextAge,
    hsYearsUsed: isScholasticLevel(activeAff.level) ? elig.hsYearsUsed + 1 : elig.hsYearsUsed,
    jucoYearsUsed: activeAff.level === 'JUCO' ? elig.jucoYearsUsed + 1 : elig.jucoYearsUsed,
    collegeYearsUsed:
      isCollegeLevel(activeAff.level) && activeAff.level !== 'JUCO'
        ? elig.collegeYearsUsed + 1
        : elig.collegeYearsUsed,
    serviceYearsPro: isProPrimaryLevel(activeAff.level) ? elig.serviceYearsPro + 1 : elig.serviceYearsPro,
    nbaDraftEligible: elig.gender === 'M' && nextAge >= 19,
    wnbaDraftEligible: elig.gender === 'W' && nextAge >= 20,
  };

  // Fresh offers for the new career phase
  const freshOffers = buildContextualOffersForLevel(agedUser, activeAff.level, elig.gender, nextDate, {
    collegePrograms: state.collegePrograms,
    gLeagueTeams: state.gLeagueTeams,
    grassrootsClubs: state.grassrootsClubs,
  });

  // Update Pathway Honors (explicitly game-created!)
  const nextHonors = [...state.pathwayHonors];
  if (ppg >= 15.5) {
    nextHonors.unshift({
      id: `honor_${state.seasonLabel}_${activeAff.level}_${user.id}`,
      seasonLabel: state.seasonLabel,
      awardTitle: `All-${activeAff.level.replace(/_/g, ' ')} First Team (Sim Award)`,
      playerId: user.id,
      playerName: `${agedUser.firstName} ${agedUser.lastName}`,
      organizationName: activeAff.organizationName,
      level: activeAff.level,
      summary: `Posted ${ppg} PPG, ${rpg} RPG, ${apg} APG (${(fgPct * 100).toFixed(1)}% FG) for ${activeAff.organizationName}.`,
      isGameCreatedAward: true,
    });
  }

  // Fresh multi-scout evaluations reflecting new live sample
  const freshScoutReports = [state.scouts[0], state.scouts[2], state.scouts[4]].map((sc, idx) =>
    generateScoutReport(
      sc,
      agedUser,
      devRes.updatedProfile,
      `${activeAff.organizationName} (${activeAff.level})`,
      fullSeasonGames,
      nextDate,
      seed + 1400 + idx * 53,
    ),
  );

  // Merge isolated stat line (overwrite only exact same season+comp+org+level key)
  const prevLines = state.seasonStats[user.id] ?? [];
  const nextLines = [...prevLines.filter((l) => l.id !== statLine.id), statLine];

  // Supersede older open offers for the same organization+level when refreshed offers arrive
  const freshOfferKeys = new Set(freshOffers.map((o) => `${o.organizationId}::${o.level}`));
  const retainedPreviousOffers = state.offers
    .filter((o) => {
      const isOpen = o.status === 'New' || o.status === 'Viewed' || o.status === 'Interested';
      if (isOpen && freshOfferKeys.has(`${o.organizationId}::${o.level}`)) {
        return false;
      }
      return true;
    })
    .map((o) =>
      o.status === 'New' || o.status === 'Viewed' || o.status === 'Interested'
        ? o.expiresDate < nextDate
          ? { ...o, status: 'Expired' as const }
          : o
        : o,
    );

  let nextState: PathwayEcosystemState = {
    ...state,
    currentDate: nextDate,
    seasonLabel: nextSeasonLabel,
    seasonIndex: nextSeasonIndex,
    players: { ...state.players, [user.id]: agedUser },
    eligibility: { ...state.eligibility, [user.id]: nextElig },
    development: { ...state.development, [user.id]: devRes.updatedProfile },
    seasonStats: { ...state.seasonStats, [user.id]: nextLines },
    offers: [...freshOffers, ...retainedPreviousOffers].slice(0, 30),
    scoutingReports: [...freshScoutReports, ...state.scoutingReports].slice(0, 60),
    pathwayHonors: nextHonors.slice(0, 30),
    recentBoxes: [...boxes, ...state.recentBoxes].slice(0, 24),
    milestones: state.milestones.map((m) =>
      m.id === 'ms_club_debut' && activeAff.level === 'GRASSROOTS_CLUB' && !m.achieved
        ? { ...m, achieved: true, achievedDate: state.currentDate }
        : m,
    ),
    timeline: [
      {
        id: `tl_season_${state.seasonLabel}_${activeAff.level}_${Date.now().toString(36)}`,
        date: state.currentDate,
        seasonLabel: state.seasonLabel,
        playerId: user.id,
        type: 'DEVELOPMENT',
        title: `Completed ${state.seasonLabel} at ${activeAff.organizationName} (${activeAff.level})`,
        detail: `${ppg} PPG · ${rpg} RPG · ${apg} APG in ${fullSeasonGames} GP (${rulesetId}). OVR: ${user.overall} → ${agedUser.overall}.`,
        organizationName: activeAff.organizationName,
        level: activeAff.level,
      },
      ...state.timeline,
    ],
  };

  if (!isSecondaryClub) {
    nextState = advanceAILifecycles(nextState, seed + 555);
  }

  return { nextState, statLine };
}

/**
 * Responds to an OpportunityOffer (`Accept`, `Negotiate`, or `Reject`),
 * enforcing `validateOfferAcceptance`, preserving permanent `playerId`,
 * and recording transition milestones & timeline events.
 */
export function respondToOpportunityOffer(
  state: PathwayEcosystemState,
  offerId: string,
  decision: 'Accept' | 'Reject' | 'Negotiate',
): {
  nextState: PathwayEcosystemState;
  accepted: boolean;
  error?: string;
} {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { nextState: state, accepted: false, error: 'Offer not found.' };
  }

  const user = state.players[state.userPlayerId];
  const elig = state.eligibility[state.userPlayerId];
  const existingAffs = state.affiliations[state.userPlayerId] ?? [];

  if (decision === 'Reject') {
    return {
      accepted: false,
      nextState: {
        ...state,
        offers: state.offers.map((o) => (o.id === offerId ? { ...o, status: 'Rejected' } : o)),
        timeline: [
          {
            id: `tl_rej_${offerId}`,
            date: state.currentDate,
            seasonLabel: state.seasonLabel,
            playerId: user.id,
            type: 'OFFER_REJECTED',
            title: `Declined Offer: ${offer.organizationName}`,
            detail: `Passed on ${offer.competitionName} (${offer.compensationLabel}).`,
            organizationName: offer.organizationName,
            level: offer.level,
          },
          ...state.timeline,
        ],
      },
    };
  }

  if (decision === 'Negotiate') {
    if (offer.expiresDate < state.currentDate || offer.status === 'Expired') {
      return { nextState: state, accepted: false, error: 'Cannot negotiate an expired offer.' };
    }
    return {
      accepted: false,
      nextState: {
        ...state,
        offers: state.offers.map((o) =>
          o.id === offerId
            ? {
                ...o,
                status: 'Negotiating',
                projectedMinutes: Math.min(34, o.projectedMinutes + 3),
                advantages: Array.from(new Set([...o.advantages, 'Negotiated clearer role commitment (+3 proj. MPG)'])),
              }
            : o,
        ),
      },
    };
  }

  // Decision === 'Accept'
  const check = validateOfferAcceptance(offer, elig, existingAffs, state.currentDate, true);
  if (check.hasConflict) {
    return { nextState: state, accepted: false, error: check.message };
  }

  const isSecondary =
    offer.level === 'GRASSROOTS_CLUB' || offer.level === 'NBA_SUMMER_LEAGUE';

  const updatedAffs: PlayerAffiliation[] = existingAffs.map((a) => {
    if (a.status !== 'Active') return a;
    // Preserve concurrent scholastic + grassroots club OR Two-Way NBA + G League
    if (isSecondary) return a;
    if (offer.contractStatus === 'TwoWay' && a.level === 'G_LEAGUE') return a;
    return {
      ...a,
      endDate: state.currentDate,
      status: isCollegeLevel(a.level) && isCollegeLevel(offer.level) ? 'Transferred' : 'Completed',
    };
  });

  const newAff: PlayerAffiliation = {
    id: `aff_acc_${offer.id}_${Date.now().toString(36)}`,
    playerId: user.id,
    organizationId: offer.organizationId,
    organizationName: offer.organizationName,
    level: offer.level,
    competitionId: offer.competitionId,
    competitionName: offer.competitionName,
    rulesetId: offer.rulesetId,
    startDate: state.currentDate,
    endDate: null,
    isSecondaryConcurrent: isSecondary,
    jerseyNumber: user.jerseyNumber,
    role: offer.expectedRole,
    contractStatus: offer.contractStatus,
    status: 'Active',
  };

  const nextElig: PlayerEligibilityRecord = {
    ...elig,
    academicStanding: isProPrimaryLevel(offer.level) ? 'ProDeclared' : elig.academicStanding,
  };

  const nextMilestones = state.milestones.map((m) => {
    if (m.achieved) return m;
    if (m.id === 'ms_college_offer' && isCollegeLevel(offer.level)) {
      return { ...m, achieved: true, achievedDate: state.currentDate };
    }
    if (
      m.id === 'ms_juco_or_transfer' &&
      existingAffs.some((a) => a.level === 'PREP_SCHOOL' || a.level === 'POSTGRAD_PREP' || a.level === 'JUCO' || a.level === 'NCAA_D2' || a.level === 'NAIA') &&
      (offer.level === 'NCAA_D1' || offer.level === 'NCAA_W_D1' || offer.level === 'NCAA_D2' || isProPrimaryLevel(offer.level))
    ) {
      return { ...m, achieved: true, achievedDate: state.currentDate };
    }
    if (m.id === 'ms_pro_contract' && isProPrimaryLevel(offer.level)) {
      return { ...m, achieved: true, achievedDate: state.currentDate };
    }
    if (m.id === 'ms_nba_wnba_debut' && (offer.level === 'NBA' || offer.level === 'WNBA')) {
      return { ...m, achieved: true, achievedDate: state.currentDate };
    }
    if (
      m.id === 'ms_intl_senior' &&
      existingAffs.some((a) => a.level === 'INTL_ACADEMY' || a.level === 'INTL_RESERVE') &&
      (offer.level === 'INTL_CONTINENTAL_PRO' || offer.level === 'INTL_DOMESTIC_PRO')
    ) {
      return { ...m, achieved: true, achievedDate: state.currentDate };
    }
    return m;
  });

  // Refresh contextual offers for the newly joined level
  const nextStageOffers = buildContextualOffersForLevel(
    user,
    offer.level,
    elig.gender,
    state.currentDate,
    {
      collegePrograms: state.collegePrograms,
      gLeagueTeams: state.gLeagueTeams,
      grassrootsClubs: state.grassrootsClubs,
    },
  );

  return {
    accepted: true,
    nextState: {
      ...state,
      players: {
        ...state.players,
        [user.id]: {
          ...user,
          teamId: offer.organizationId,
        },
      },
      affiliations: {
        ...state.affiliations,
        [user.id]: [...updatedAffs, newAff],
      },
      eligibility: {
        ...state.eligibility,
        [user.id]: nextElig,
      },
      milestones: nextMilestones,
      offers: [
        ...state.offers.map((o) => (o.id === offerId ? { ...o, status: 'Accepted' as const } : o)),
        ...nextStageOffers.filter((no) => !state.offers.some((ex) => ex.organizationId === no.organizationId && ex.level === no.level && ex.status === 'New')),
      ].slice(0, 30),
      timeline: [
        {
          id: `tl_acc_${offer.id}`,
          date: state.currentDate,
          seasonLabel: state.seasonLabel,
          playerId: user.id,
          type: 'OFFER_ACCEPTED',
          title: `Accepted Offer: ${offer.organizationName} (${offer.level})`,
          detail: `${offer.compensationLabel} · Projected ${offer.projectedMinutes} MPG as ${offer.expectedRole}.`,
          organizationName: offer.organizationName,
          level: offer.level,
        },
        ...state.timeline,
      ],
    },
  };
}

/**
 * Autonomously advances all 24+ AI players' careers across seasons without requiring user triggers:
 * aging, skill growth/stagnation/late blooms, JUCO transfers, academy promotions, G League call-ups,
 * overseas moves, and retirements into post-playing coaching/scouting/front-office roles.
 */
export function advanceAILifecycles(
  state: PathwayEcosystemState,
  seed: number,
): PathwayEcosystemState {
  const rng = createSeededRng(seed);
  const nextPlayers = { ...state.players };
  const nextLifecycles: Record<string, AIProspectLifecycle> = {};

  const staffRoles: NonNullable<AIProspectLifecycle['postPlayingRole']>[] = [
    'Assistant Coach',
    'Pro Scout',
    'Player Development Coach',
    'Front Office Analyst',
    'Broadcast Analyst',
  ];

  for (const lc of Object.values(state.aiLifecycles)) {
    const p = nextPlayers[lc.playerId];
    if (!p || lc.retired) {
      nextLifecycles[lc.playerId] = lc;
      continue;
    }

    const nextAge = lc.age + 1;
    let ovrDelta = 0;
    if (lc.arcTag === 'Late Bloomer' && nextAge <= 25) {
      ovrDelta = 2 + Math.round(rng() * 2);
    } else if (lc.arcTag === 'Stagnating Prospect') {
      ovrDelta = rng() < 0.45 ? -1 : 0;
    } else if (nextAge <= 23) {
      ovrDelta = 1 + Math.round(rng() * 1.5);
    } else if (nextAge >= 32) {
      ovrDelta = -2;
    } else {
      ovrDelta = rng() < 0.5 ? 1 : 0;
    }

    const nextOvr = Math.max(60, Math.min(93, lc.overall + ovrDelta));
    const moves = [...lc.careerMoves];
    let nextLevel = lc.currentLevel;
    let nextOrgName = lc.currentOrgName;
    let nextContract = lc.contractStatus;
    let nextVis = lc.visibilityScore;
    let retired = false;
    let postPlayingRole = lc.postPlayingRole ?? null;

    if (nextAge >= 35 || (nextAge >= 33 && nextOvr <= 72)) {
      retired = true;
      nextLevel = 'RETIRED';
      nextContract = 'Retired';
      postPlayingRole = staffRoles[Math.floor(rng() * staffRoles.length)];
      moves.push(`${state.seasonLabel}: Retired at age ${nextAge} → Named ${postPlayingRole} (Sim Staff)`);
    } else if (lc.currentLevel === 'JUCO' && nextAge >= 20) {
      nextLevel = lc.gender === 'W' ? 'NCAA_W_D1' : nextOvr >= 75 ? 'NCAA_D1' : 'NCAA_D2';
      nextOrgName = lc.gender === 'W' ? 'NCAAW D1 Transfer Program' : nextOvr >= 75 ? 'NCAA D1 Transfer Program' : 'NCAA D2 Contender';
      nextVis = Math.min(82, nextVis + 20);
      moves.push(`${state.seasonLabel}: Transferred from JUCO to ${nextOrgName}`);
    } else if ((lc.currentLevel === 'PREP_SCHOOL' || lc.currentLevel === 'POSTGRAD_PREP' || lc.currentLevel === 'GRASSROOTS_CLUB') && nextAge >= 19) {
      nextLevel = lc.gender === 'W' ? 'NCAA_W_D1' : nextOvr >= 75 ? 'NCAA_D1' : 'JUCO';
      nextOrgName = lc.gender === 'W' ? 'NCAAW D1 Freshman Roster' : nextOvr >= 75 ? 'NCAA D1 Program' : 'NJCAA D1 Program';
      nextContract = 'Scholarship';
      moves.push(`${state.seasonLabel}: Committed to ${nextOrgName}`);
    } else if (lc.currentLevel === 'INTL_ACADEMY' && nextAge >= 19) {
      nextLevel = 'INTL_CONTINENTAL_PRO';
      nextOrgName = lc.gender === 'W' ? 'EuroLeague Women Senior Club' : 'European Senior Pro Club';
      nextContract = 'OverseasPro';
      nextVis = Math.min(88, nextVis + 18);
      moves.push(`${state.seasonLabel}: Promoted from Youth Academy to ${nextOrgName}`);
    } else if ((lc.currentLevel === 'NCAA_D2' || lc.currentLevel === 'NCAA_D3' || lc.currentLevel === 'NAIA' || lc.currentLevel === 'NCAA_D1') && nextAge >= 22) {
      if (lc.gender === 'W') {
        nextLevel = nextOvr >= 77 ? 'WNBA' : 'INTL_CONTINENTAL_PRO';
        nextOrgName = nextOvr >= 77 ? 'WNBA Active Roster' : 'EuroLeague Women Club';
        nextContract = nextOvr >= 77 ? 'WNBAStandard' : 'OverseasPro';
      } else {
        nextLevel = nextOvr >= 78 ? 'G_LEAGUE' : 'INTL_DOMESTIC_PRO';
        nextOrgName = nextOvr >= 78 ? 'NBA G League Affiliate' : 'European Pro Club';
        nextContract = nextOvr >= 78 ? 'GLeague' : 'OverseasPro';
      }
      moves.push(`${state.seasonLabel}: Turned pro with ${nextOrgName}`);
    } else if (lc.currentLevel === 'G_LEAGUE' && nextOvr >= 78 && rng() < 0.55) {
      nextLevel = 'NBA';
      nextOrgName = 'NBA Affiliate Call-Up Roster';
      nextContract = 'TwoWay';
      nextVis = Math.min(92, nextVis + 16);
      moves.push(`${state.seasonLabel}: Earned NBA Two-Way / Call-Up from G League`);
    } else if (lc.currentLevel === 'INTL_RESERVE' && nextOvr >= 78) {
      nextLevel = 'INTL_CONTINENTAL_PRO';
      nextOrgName = 'EuroLeague Senior Contender';
      nextContract = 'OverseasPro';
      moves.push(`${state.seasonLabel}: Graduated from Reserve squad to EuroLeague Senior Club`);
    }

    nextPlayers[lc.playerId] = {
      ...p,
      age: nextAge,
      overall: nextOvr,
    };

    nextLifecycles[lc.playerId] = {
      ...lc,
      age: nextAge,
      overall: nextOvr,
      currentLevel: nextLevel,
      currentOrgName: nextOrgName,
      contractStatus: nextContract,
      visibilityScore: nextVis,
      careerMoves: moves.slice(-8),
      retired,
      postPlayingRole,
    };
  }

  return {
    ...state,
    players: nextPlayers,
    aiLifecycles: nextLifecycles,
  };
}

/**
 * Advances the living pathway world calendar (`DAY`, `WEEK`, `MONTH`, or `SEASON`),
 * automatically expiring past-deadline offers and advancing AI prospect lifecycles on full-season jumps.
 */
export function advanceWorldCalendar(
  state: PathwayEcosystemState,
  mode: 'DAY' | 'WEEK' | 'MONTH' | 'SEASON',
  seed: number,
): PathwayEcosystemState {
  const days = mode === 'DAY' ? 1 : mode === 'WEEK' ? 7 : mode === 'MONTH' ? 30 : 365;
  const nextDate = addDaysISO(state.currentDate, days);
  const nextSeasonIndex = mode === 'SEASON' ? state.seasonIndex + 1 : state.seasonIndex;
  const startYr = 2025 + nextSeasonIndex - 1;
  const nextSeasonLabel =
    mode === 'SEASON' ? `${startYr}-${String((startYr + 1) % 100).padStart(2, '0')}` : state.seasonLabel;

  let nextState: PathwayEcosystemState = {
    ...state,
    currentDate: nextDate,
    seasonIndex: nextSeasonIndex,
    seasonLabel: nextSeasonLabel,
    offers: state.offers.map((o) =>
      (o.status === 'New' || o.status === 'Viewed' || o.status === 'Interested' || o.status === 'Negotiating') &&
      o.expiresDate < nextDate
        ? { ...o, status: 'Expired' as const }
        : o,
    ),
  };

  if (mode === 'SEASON') {
    const user = nextState.players[nextState.userPlayerId];
    const elig = nextState.eligibility[nextState.userPlayerId];
    nextState = {
      ...nextState,
      players: {
        ...nextState.players,
        [user.id]: { ...user, age: user.age + 1 },
      },
      eligibility: {
        ...nextState.eligibility,
        [user.id]: {
          ...elig,
          age: elig.age + 1,
          nbaDraftEligible: elig.gender === 'M' && elig.age + 1 >= 19,
          wnbaDraftEligible: elig.gender === 'W' && elig.age + 1 >= 20,
        },
      },
    };
    nextState = advanceAILifecycles(nextState, seed);
  }

  return nextState;
}

/**
 * Updates the user's Individual Development Plan primary/secondary training focus.
 */
export function updateDevelopmentFocus(
  state: PathwayEcosystemState,
  primaryFocus: TrainingFocusTemplateId,
  secondaryFocus: TrainingFocusTemplateId,
): PathwayEcosystemState {
  const dev = state.development[state.userPlayerId];
  if (!dev) return state;
  return {
    ...state,
    development: {
      ...state.development,
      [state.userPlayerId]: {
        ...dev,
        plan: {
          ...dev.plan,
          primaryFocus,
          secondaryFocus,
          shortTermObjective: `Execute ${TRAINING_FOCUS_TEMPLATES[primaryFocus].label} paired with ${TRAINING_FOCUS_TEMPLATES[secondaryFocus].label}.`,
        },
      },
    },
  };
}

/**
 * Preserves unlimited sandbox attribute upgrades for MyPLAYER freedom when enabled!
 */
export function applySandboxAttributeUpgrade(
  state: PathwayEcosystemState,
  attrKey: AttributeKey,
  newValue: number,
): PathwayEcosystemState {
  const user = state.players[state.userPlayerId];
  const dev = state.development[state.userPlayerId];
  if (!user || !dev || !dev.unlimitedSandboxUpgrades) return state;

  const clamped = Math.max(25, Math.min(99, Math.round(newValue)));
  const nextAttrs = { ...user.attributes, [attrKey]: clamped };
  const nextOverall = calculateOverallRating(nextAttrs, user.position);
  const nextBadges = evaluateBadges(nextAttrs, user.position);
  const updatedUser: UniversePlayer = {
    ...user,
    attributes: nextAttrs,
    overall: nextOverall,
    badges: nextBadges,
  };
  const roles = derivePlayerRoles(updatedUser);

  return {
    ...state,
    players: { ...state.players, [user.id]: updatedUser },
    development: {
      ...state.development,
      [user.id]: {
        ...dev,
        primaryRole: roles.primaryRole,
        secondaryRole: roles.secondaryRole,
        defensiveMatchupRole: roles.defensiveMatchupRole,
        signaturePackages: deriveSignaturePackages(updatedUser),
        skillHistory: [
          ...dev.skillHistory,
          createSkillSnapshot(updatedUser, state.currentDate, state.seasonLabel, `Sandbox upgrade: ${attrKey} → ${clamped}`),
        ].slice(-12),
      },
    },
  };
}

export function toggleWatchlistPlayer(
  state: PathwayEcosystemState,
  playerId: string,
): PathwayEcosystemState {
  const exists = state.watchlistPlayerIds.includes(playerId);
  return {
    ...state,
    watchlistPlayerIds: exists
      ? state.watchlistPlayerIds.filter((id) => id !== playerId)
      : [playerId, ...state.watchlistPlayerIds],
  };
}

export function assignScoutToPlayer(
  state: PathwayEcosystemState,
  scoutId: string,
  playerId: string,
  seed: number,
): PathwayEcosystemState {
  const scout = state.scouts.find((s) => s.id === scoutId);
  const player = state.players[playerId];
  if (!scout || !player) return state;
  const lc = state.aiLifecycles[playerId];
  const compContext = lc
    ? `${lc.currentOrgName} (${lc.currentLevel})`
    : state.affiliations[playerId]?.find((a) => a.status === 'Active')?.organizationName ?? 'Scouting Assignment';

  const priorReports = state.scoutingReports.filter(
    (r) => r.playerId === playerId && r.scoutId === scoutId,
  );
  const sampleGames = Math.min(30, 6 + priorReports.length * 6);
  const report = generateScoutReport(
    scout,
    player,
    state.development[playerId],
    compContext,
    sampleGames,
    state.currentDate,
    seed,
    lc?.region,
  );

  return {
    ...state,
    scoutAssignments: [
      {
        id: `sa_${scout.id}_${playerId}_${Date.now().toString(36)}`,
        scoutId: scout.id,
        scoutName: scout.name,
        targetType: 'PLAYER' as const,
        targetId: playerId,
        targetLabel: `${player.firstName} ${player.lastName}`,
        region: lc?.region ?? scout.regionSpecialty,
        assignedDate: state.currentDate,
        status: 'Completed' as const,
        observationsCompleted: sampleGames,
      },
      ...state.scoutAssignments,
    ].slice(0, 30),
    scoutingReports: [report, ...state.scoutingReports].slice(0, 60),
  };
}
