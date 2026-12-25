import {
  CareerState,
  DraftClassRecord,
  DraftClassStatus,
  DraftEligibilityEvaluation,
  DraftEligibilityStatus,
  DraftProspect,
  DraftProspectProvenance,
  HistoricalDraftPickEntry,
  Player,
  Position,
} from '../../types/basketball';
import { applyArchetype, ARCHETYPES_BY_POSITION, classifyDynamicArchetype } from '../../data/archetypes';
import { evaluateBadges } from '../../data/badges';
import { createEmptyStats } from '../../data/nba/rosters';
import { calculateOverallRating } from '../ratings/overall';
import { computePlayerAverages } from '../statistics/statsEngine';

export const DRAFT_CLASS_REGISTRY_VERSION = '10.1.0';

export interface SeasonDraftEligibilityRuleset {
  seasonYear: number;
  rulesetVersion: string;
  minAgeCalendarYear: number; // NBA CBA: turns 19 during calendar year of draft
  yearsPostHsGraduation: number; // NBA CBA: at least 1 NBA season elapsed since HS graduation
  intlAutoEligibleAge: number; // 22 for international players
  allowsEarlyEntryWithdraw: boolean;
  maxCollegeSeasons: number;
  sourceName: string;
  sourceUrl: string;
}

export function getDraftEligibilityRuleset(draftYear: number): SeasonDraftEligibilityRuleset {
  return {
    seasonYear: draftYear,
    rulesetVersion: `NBA-CBA-2023-v${draftYear}`,
    minAgeCalendarYear: 19,
    yearsPostHsGraduation: 1,
    intlAutoEligibleAge: 22,
    allowsEarlyEntryWithdraw: true,
    maxCollegeSeasons: 4,
    sourceName: 'NBA Collective Bargaining Agreement Article X (Draft Eligibility) & NCAA Early Entry Rules',
    sourceUrl: 'https://nbpa.com/cba',
  };
}

/**
 * Curated, verifiable historical NBA Draft top picks (2021–2025).
 * Explicitly records honest completenessPct and source metadata; zero fabricated picks.
 */
export const HISTORICAL_DRAFT_CLASSES: Record<
  number,
  {
    completenessPct: number;
    snapshotNote: string;
    sourceUrl: string;
    retrievedAt: string;
    picks: HistoricalDraftPickEntry[];
  }
> = {
  2021: {
    completenessPct: 23,
    snapshotNote: 'Verified 2021 NBA Draft Lottery (Picks 1–14). Remaining picks omitted rather than fabricated.',
    sourceUrl: 'https://www.nba.com/stats/draft/history?Season=2021',
    retrievedAt: '2026-04-15',
    picks: [
      { round: 1, pick: 1, playerId: 'hist_2021_1', playerName: 'Cade Cunningham', position: 'PG', teamAbbr: 'DET', originSchoolOrClub: 'Oklahoma State', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 2, playerId: 'hist_2021_2', playerName: 'Jalen Green', position: 'SG', teamAbbr: 'HOU', originSchoolOrClub: 'G League Ignite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 3, playerId: 'hist_2021_3', playerName: 'Evan Mobley', position: 'PF', teamAbbr: 'CLE', originSchoolOrClub: 'USC', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 4, playerId: 'hist_2021_4', playerName: 'Scottie Barnes', position: 'SF', teamAbbr: 'TOR', originSchoolOrClub: 'Florida State', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 5, playerId: 'hist_2021_5', playerName: 'Jalen Suggs', position: 'PG', teamAbbr: 'ORL', originSchoolOrClub: 'Gonzaga', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 6, playerId: 'hist_2021_6', playerName: 'Josh Giddey', position: 'PG', teamAbbr: 'OKC', originSchoolOrClub: 'Adelaide 36ers (NBL)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 7, playerId: 'hist_2021_7', playerName: 'Jonathan Kuminga', position: 'PF', teamAbbr: 'GSW', originSchoolOrClub: 'G League Ignite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 8, playerId: 'hist_2021_8', playerName: 'Franz Wagner', position: 'SF', teamAbbr: 'ORL', originSchoolOrClub: 'Michigan', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 9, playerId: 'hist_2021_9', playerName: 'Davion Mitchell', position: 'PG', teamAbbr: 'SAC', originSchoolOrClub: 'Baylor', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 10, playerId: 'hist_2021_10', playerName: 'Ziaire Williams', position: 'SF', teamAbbr: 'NOP', originSchoolOrClub: 'Stanford', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 11, playerId: 'hist_2021_11', playerName: 'James Bouknight', position: 'SG', teamAbbr: 'CHA', originSchoolOrClub: 'UConn', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 12, playerId: 'hist_2021_12', playerName: 'Joshua Primo', position: 'SG', teamAbbr: 'SAS', originSchoolOrClub: 'Alabama', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 13, playerId: 'hist_2021_13', playerName: 'Chris Duarte', position: 'SG', teamAbbr: 'IND', originSchoolOrClub: 'Oregon', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 14, playerId: 'hist_2021_14', playerName: 'Moses Moody', position: 'SG', teamAbbr: 'GSW', originSchoolOrClub: 'Arkansas', provenance: 'HISTORICAL_VERIFIED' },
    ],
  },
  2022: {
    completenessPct: 23,
    snapshotNote: 'Verified 2022 NBA Draft Lottery (Picks 1–14). Remaining picks omitted rather than fabricated.',
    sourceUrl: 'https://www.nba.com/stats/draft/history?Season=2022',
    retrievedAt: '2026-04-15',
    picks: [
      { round: 1, pick: 1, playerId: 'hist_2022_1', playerName: 'Paolo Banchero', position: 'PF', teamAbbr: 'ORL', originSchoolOrClub: 'Duke', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 2, playerId: 'hist_2022_2', playerName: 'Chet Holmgren', position: 'C', teamAbbr: 'OKC', originSchoolOrClub: 'Gonzaga', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 3, playerId: 'hist_2022_3', playerName: 'Jabari Smith Jr.', position: 'PF', teamAbbr: 'HOU', originSchoolOrClub: 'Auburn', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 4, playerId: 'hist_2022_4', playerName: 'Keegan Murray', position: 'PF', teamAbbr: 'SAC', originSchoolOrClub: 'Iowa', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 5, playerId: 'hist_2022_5', playerName: 'Jaden Ivey', position: 'SG', teamAbbr: 'DET', originSchoolOrClub: 'Purdue', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 6, playerId: 'hist_2022_6', playerName: 'Bennedict Mathurin', position: 'SG', teamAbbr: 'IND', originSchoolOrClub: 'Arizona', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 7, playerId: 'hist_2022_7', playerName: 'Shaedon Sharpe', position: 'SG', teamAbbr: 'POR', originSchoolOrClub: 'Kentucky', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 8, playerId: 'hist_2022_8', playerName: 'Dyson Daniels', position: 'SG', teamAbbr: 'NOP', originSchoolOrClub: 'G League Ignite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 9, playerId: 'hist_2022_9', playerName: 'Jeremy Sochan', position: 'PF', teamAbbr: 'SAS', originSchoolOrClub: 'Baylor', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 10, playerId: 'hist_2022_10', playerName: 'Johnny Davis', position: 'SG', teamAbbr: 'WAS', originSchoolOrClub: 'Wisconsin', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 11, playerId: 'hist_2022_11', playerName: 'Ousmane Dieng', position: 'SF', teamAbbr: 'NYK', originSchoolOrClub: 'New Zealand Breakers (NBL)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 12, playerId: 'hist_2022_12', playerName: 'Jalen Williams', position: 'SF', teamAbbr: 'OKC', originSchoolOrClub: 'Santa Clara', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 13, playerId: 'hist_2022_13', playerName: 'Jalen Duren', position: 'C', teamAbbr: 'CHA', originSchoolOrClub: 'Memphis', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 14, playerId: 'hist_2022_14', playerName: 'Ochai Agbaji', position: 'SG', teamAbbr: 'CLE', originSchoolOrClub: 'Kansas', provenance: 'HISTORICAL_VERIFIED' },
    ],
  },
  2023: {
    completenessPct: 23,
    snapshotNote: 'Verified 2023 NBA Draft Lottery (Picks 1–14). Remaining picks omitted rather than fabricated.',
    sourceUrl: 'https://www.nba.com/stats/draft/history?Season=2023',
    retrievedAt: '2026-04-15',
    picks: [
      { round: 1, pick: 1, playerId: 'hist_2023_1', playerName: 'Victor Wembanyama', position: 'C', teamAbbr: 'SAS', originSchoolOrClub: 'Metropolitans 92 (France)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 2, playerId: 'hist_2023_2', playerName: 'Brandon Miller', position: 'SF', teamAbbr: 'CHA', originSchoolOrClub: 'Alabama', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 3, playerId: 'hist_2023_3', playerName: 'Scoot Henderson', position: 'PG', teamAbbr: 'POR', originSchoolOrClub: 'G League Ignite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 4, playerId: 'hist_2023_4', playerName: 'Amen Thompson', position: 'PG', teamAbbr: 'HOU', originSchoolOrClub: 'Overtime Elite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 5, playerId: 'hist_2023_5', playerName: 'Ausar Thompson', position: 'SF', teamAbbr: 'DET', originSchoolOrClub: 'Overtime Elite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 6, playerId: 'hist_2023_6', playerName: 'Anthony Black', position: 'PG', teamAbbr: 'ORL', originSchoolOrClub: 'Arkansas', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 7, playerId: 'hist_2023_7', playerName: 'Bilal Coulibaly', position: 'SF', teamAbbr: 'IND', originSchoolOrClub: 'Metropolitans 92 (France)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 8, playerId: 'hist_2023_8', playerName: 'Jarace Walker', position: 'PF', teamAbbr: 'WAS', originSchoolOrClub: 'Houston', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 9, playerId: 'hist_2023_9', playerName: 'Taylor Hendricks', position: 'PF', teamAbbr: 'UTA', originSchoolOrClub: 'UCF', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 10, playerId: 'hist_2023_10', playerName: 'Cason Wallace', position: 'PG', teamAbbr: 'DAL', originSchoolOrClub: 'Kentucky', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 11, playerId: 'hist_2023_11', playerName: 'Jett Howard', position: 'SF', teamAbbr: 'ORL', originSchoolOrClub: 'Michigan', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 12, playerId: 'hist_2023_12', playerName: 'Dereck Lively II', position: 'C', teamAbbr: 'OKC', originSchoolOrClub: 'Duke', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 13, playerId: 'hist_2023_13', playerName: 'Gradey Dick', position: 'SG', teamAbbr: 'TOR', originSchoolOrClub: 'Kansas', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 14, playerId: 'hist_2023_14', playerName: 'Jordan Hawkins', position: 'SG', teamAbbr: 'NOP', originSchoolOrClub: 'UConn', provenance: 'HISTORICAL_VERIFIED' },
    ],
  },
  2024: {
    completenessPct: 24,
    snapshotNote: 'Verified 2024 NBA Draft Lottery (Picks 1–14). Remaining picks omitted rather than fabricated.',
    sourceUrl: 'https://www.nba.com/stats/draft/history?Season=2024',
    retrievedAt: '2026-04-15',
    picks: [
      { round: 1, pick: 1, playerId: 'hist_2024_1', playerName: 'Zaccharie Risacher', position: 'SF', teamAbbr: 'ATL', originSchoolOrClub: 'JL Bourg (France)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 2, playerId: 'hist_2024_2', playerName: 'Alex Sarr', position: 'C', teamAbbr: 'WAS', originSchoolOrClub: 'Perth Wildcats (NBL)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 3, playerId: 'hist_2024_3', playerName: 'Reed Sheppard', position: 'SG', teamAbbr: 'HOU', originSchoolOrClub: 'Kentucky', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 4, playerId: 'hist_2024_4', playerName: 'Stephon Castle', position: 'PG', teamAbbr: 'SAS', originSchoolOrClub: 'UConn', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 5, playerId: 'hist_2024_5', playerName: 'Ron Holland II', position: 'SF', teamAbbr: 'DET', originSchoolOrClub: 'G League Ignite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 6, playerId: 'hist_2024_6', playerName: 'Tidjane Salaun', position: 'PF', teamAbbr: 'CHA', originSchoolOrClub: 'Cholet Basket (France)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 7, playerId: 'hist_2024_7', playerName: 'Donovan Clingan', position: 'C', teamAbbr: 'POR', originSchoolOrClub: 'UConn', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 8, playerId: 'hist_2024_8', playerName: 'Rob Dillingham', position: 'PG', teamAbbr: 'SAS', originSchoolOrClub: 'Kentucky', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 9, playerId: 'hist_2024_9', playerName: 'Zach Edey', position: 'C', teamAbbr: 'MEM', originSchoolOrClub: 'Purdue', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 10, playerId: 'hist_2024_10', playerName: 'Cody Williams', position: 'SF', teamAbbr: 'UTA', originSchoolOrClub: 'Colorado', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 11, playerId: 'hist_2024_11', playerName: 'Matas Buzelis', position: 'PF', teamAbbr: 'CHI', originSchoolOrClub: 'G League Ignite', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 12, playerId: 'hist_2024_12', playerName: 'Nikola Topic', position: 'PG', teamAbbr: 'OKC', originSchoolOrClub: 'Crvena Zvezda (Serbia)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 13, playerId: 'hist_2024_13', playerName: 'Devin Carter', position: 'SG', teamAbbr: 'SAC', originSchoolOrClub: 'Providence', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 14, playerId: 'hist_2024_14', playerName: 'Bub Carrington', position: 'PG', teamAbbr: 'POR', originSchoolOrClub: 'Pittsburgh', provenance: 'HISTORICAL_VERIFIED' },
    ],
  },
  2025: {
    completenessPct: 23,
    snapshotNote: 'Verified 2025 NBA Draft Lottery (Picks 1–14, Cooper Flagg #1 to Dallas). Remaining picks omitted rather than fabricated.',
    sourceUrl: 'https://www.nba.com/draft/2025',
    retrievedAt: '2026-04-15',
    picks: [
      { round: 1, pick: 1, playerId: 'hist_2025_1', playerName: 'Cooper Flagg', position: 'PF', teamAbbr: 'DAL', originSchoolOrClub: 'Duke', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 2, playerId: 'hist_2025_2', playerName: 'Dylan Harper', position: 'PG', teamAbbr: 'SAS', originSchoolOrClub: 'Rutgers', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 3, playerId: 'hist_2025_3', playerName: 'VJ Edgecombe', position: 'SG', teamAbbr: 'PHI', originSchoolOrClub: 'Baylor', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 4, playerId: 'hist_2025_4', playerName: 'Kon Knueppel', position: 'SF', teamAbbr: 'CHA', originSchoolOrClub: 'Duke', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 5, playerId: 'hist_2025_5', playerName: 'Ace Bailey', position: 'SF', teamAbbr: 'UTA', originSchoolOrClub: 'Rutgers', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 6, playerId: 'hist_2025_6', playerName: 'Tre Johnson', position: 'SG', teamAbbr: 'WAS', originSchoolOrClub: 'Texas', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 7, playerId: 'hist_2025_7', playerName: 'Jeremiah Fears', position: 'PG', teamAbbr: 'NOP', originSchoolOrClub: 'Oklahoma', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 8, playerId: 'hist_2025_8', playerName: 'Egor Demin', position: 'PG', teamAbbr: 'BKN', originSchoolOrClub: 'BYU', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 9, playerId: 'hist_2025_9', playerName: 'Collin Murray-Boyles', position: 'PF', teamAbbr: 'TOR', originSchoolOrClub: 'South Carolina', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 10, playerId: 'hist_2025_10', playerName: 'Khaman Maluach', position: 'C', teamAbbr: 'HOU', originSchoolOrClub: 'Duke', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 11, playerId: 'hist_2025_11', playerName: 'Cedric Coward', position: 'SF', teamAbbr: 'POR', originSchoolOrClub: 'Washington State', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 12, playerId: 'hist_2025_12', playerName: 'Noa Essengue', position: 'PF', teamAbbr: 'CHI', originSchoolOrClub: 'Ratiopharm Ulm (Germany)', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 13, playerId: 'hist_2025_13', playerName: 'Derik Queen', position: 'C', teamAbbr: 'ATL', originSchoolOrClub: 'Maryland', provenance: 'HISTORICAL_VERIFIED' },
      { round: 1, pick: 14, playerId: 'hist_2025_14', playerName: 'Carter Bryant', position: 'SF', teamAbbr: 'SAS', originSchoolOrClub: 'Arizona', provenance: 'HISTORICAL_VERIFIED' },
    ],
  },
};

/**
 * Explicit canonical cohort assignment for verified 2025–26 college prospects (2026 Draft Cohort).
 * Prevents AJ Dybantsa, Darryn Peterson, Cameron Boozer, etc. from ever leaking into 2028+.
 */
export const VERIFIED_2026_PROSPECT_NAMES = new Set<string>([
  'AJ Dybantsa',
  'Cameron Boozer',
  'Cayden Boozer',
  'Isaiah Evans',
  'Darryn Peterson',
  'Flory Bidunga',
  'Caleb Wilson',
  'Seth Trimble',
  'Braden Smith',
  'Trey Kaufman-Renn',
  'JT Toppin',
  'Yaxel Lendeborg',
  'Alex Karaban',
  'Solo Ball',
  'Tarris Reed Jr.',
  'Milos Uzan',
  'Emanuel Sharp',
  'Chris Cenac Jr.',
  'Boogie Fland',
  'Alex Condon',
  'Thomas Haugh',
  'Labaron Philon',
  'Nate Ament',
  'Darius Acuff Jr.',
  'Koa Peat',
  'Brayden Burries',
  'Mikel Brown Jr.',
  'Donovan Dent',
  'Zuby Ejiofor',
  'Otega Oweh',
  'Tamin Lipsey',
  'Joshua Jefferson',
  'Graham Ike',
  'Braden Huff',
  'Bennett Stirtz',
  'Tahaad Pettiford',
]);

/**
 * Hydrates missing canonical draft-cohort metadata onto every player in the world safely and non-destructively.
 */
export function ensurePlayerCohortMetadata(
  players: Record<string, Player>,
  currentSeasonYear: number,
): void {
  for (const p of Object.values(players)) {
    const fullName = `${p.firstName} ${p.lastName}`.trim();

    if (p.league === 'NBA') {
      if (!p.draftEligibilityStatus) p.draftEligibilityStatus = 'SIGNED_PROFESSIONAL_CONTRACT';
      if (!p.professionalContractStatus) p.professionalContractStatus = 'NBA_STANDARD';
      continue;
    }

    if (p.league === 'HS') {
      const gradYear =
        p.highSchoolClassYear ??
        p.graduationYear ??
        (p.classYear === 'SR'
          ? currentSeasonYear
          : p.classYear === 'JR'
          ? currentSeasonYear + 1
          : p.classYear === 'SO'
          ? currentSeasonYear + 2
          : currentSeasonYear + 3);
      if (!p.graduationYear) p.graduationYear = gradYear;
      if (!p.firstEligibleDraftYear) p.firstEligibleDraftYear = gradYear + 1;
      if (!p.draftEligibilityStatus) p.draftEligibilityStatus = 'NOT_ELIGIBLE';
      if (!p.professionalContractStatus) p.professionalContractStatus = 'AMATEUR';
      continue;
    }

    if (p.league === 'NCAA') {
      if (VERIFIED_2026_PROSPECT_NAMES.has(fullName) && !p.firstEligibleDraftYear) {
        p.firstEligibleDraftYear = 2026;
        p.graduationYear = p.classYear === 'FR' ? 2025 : p.classYear === 'SO' ? 2024 : p.classYear === 'JR' ? 2023 : 2022;
      } else if (!p.firstEligibleDraftYear) {
        const yearsSinceGrad =
          p.classYear === 'SR' ? 4 : p.classYear === 'JR' ? 3 : p.classYear === 'SO' ? 2 : 1;
        const gradYear = currentSeasonYear - yearsSinceGrad;
        p.graduationYear = p.graduationYear ?? gradYear;
        p.firstEligibleDraftYear = gradYear + 1;
      }
      if (!p.draftEligibilityStatus) {
        p.draftEligibilityStatus =
          p.draftedYear != null
            ? 'DRAFTED'
            : (p.firstEligibleDraftYear ?? currentSeasonYear) <= currentSeasonYear
            ? 'ELIGIBLE_NOT_DECLARED'
            : 'NOT_ELIGIBLE';
      }
      if (!p.professionalContractStatus) p.professionalContractStatus = 'AMATEUR';
      continue;
    }

    if (p.league === 'INTL') {
      if (!p.firstEligibleDraftYear) {
        p.firstEligibleDraftYear = currentSeasonYear + Math.max(0, 19 - p.age);
      }
      if (!p.draftEligibilityStatus) {
        p.draftEligibilityStatus =
          p.draftedYear != null
            ? 'DRAFTED'
            : p.age >= 19 && p.age <= 22
            ? 'ELIGIBLE_NOT_DECLARED'
            : p.age > 22
            ? 'SIGNED_PROFESSIONAL_CONTRACT'
            : 'NOT_ELIGIBLE';
      }
      if (!p.professionalContractStatus) p.professionalContractStatus = 'INTERNATIONAL_PRO';
    }
  }
}

/**
 * Season-aware NBA Draft eligibility evaluator.
 * Strictly checks age, graduation cohort, prior draft result, pro status, and withdrawal rules.
 */
export function evaluateDraftEligibility(
  player: Player,
  draftYear: number,
  collegeYearsCompleted = 0,
): DraftEligibilityEvaluation {
  const rules = getDraftEligibilityRuleset(draftYear);
  const reasons: string[] = [];

  if (player.draftedYear != null) {
    return {
      eligible: false,
      status: 'DRAFTED',
      draftYear,
      rulesetVersion: rules.rulesetVersion,
      reasons: [`Already selected in the ${player.draftedYear} NBA Draft (Pick #${player.draftPickNumber ?? '?'}).`],
      canDeclare: false,
      canWithdraw: false,
      canReturnToSchool: false,
      canTransfer: false,
      canPursueInternational: true,
      canPursueGLeague: true,
    };
  }

  if (player.league === 'NBA' || player.professionalContractStatus === 'NBA_STANDARD') {
    return {
      eligible: false,
      status: 'SIGNED_PROFESSIONAL_CONTRACT',
      draftYear,
      rulesetVersion: rules.rulesetVersion,
      reasons: ['Already under an NBA contract and no longer draft-eligible.'],
      canDeclare: false,
      canWithdraw: false,
      canReturnToSchool: false,
      canTransfer: false,
      canPursueInternational: false,
      canPursueGLeague: false,
    };
  }

  if (player.draftEligibilityStatus === 'UNDRAFTED' && (player.declaredDraftYear ?? 0) < draftYear) {
    return {
      eligible: false,
      status: 'UNDRAFTED',
      draftYear,
      rulesetVersion: rules.rulesetVersion,
      reasons: [`Already went undrafted in the ${player.declaredDraftYear ?? draftYear - 1} NBA Draft; now an unrestricted free agent eligible for NBA/G League/International contracts.`],
      canDeclare: false,
      canWithdraw: false,
      canReturnToSchool: false,
      canTransfer: false,
      canPursueInternational: true,
      canPursueGLeague: true,
    };
  }

  if (player.league === 'HS') {
    reasons.push(`Currently in High School (must be at least ${rules.yearsPostHsGraduation} year removed from HS graduation and age ${rules.minAgeCalendarYear}).`);
    return {
      eligible: false,
      status: 'NOT_ELIGIBLE',
      draftYear,
      rulesetVersion: rules.rulesetVersion,
      reasons,
      canDeclare: false,
      canWithdraw: false,
      canReturnToSchool: true,
      canTransfer: false,
      canPursueInternational: player.age >= 17,
      canPursueGLeague: false,
    };
  }

  const isIntl = player.league === 'INTL';
  const meetsAge = player.age >= rules.minAgeCalendarYear;
  const gradYear = player.graduationYear ?? draftYear - 1;
  const meetsPostHs = isIntl ? meetsAge : draftYear - gradYear >= rules.yearsPostHsGraduation;

  if (!meetsAge) {
    reasons.push(`Player age (${player.age}) is below the ${draftYear} NBA Draft minimum age (${rules.minAgeCalendarYear}).`);
  }
  if (!meetsPostHs) {
    reasons.push(`Must be at least ${rules.yearsPostHsGraduation} season removed from high-school graduation (${gradYear}).`);
  }
  if (isIntl && player.age > rules.intlAutoEligibleAge) {
    reasons.push(`International players over age ${rules.intlAutoEligibleAge} are automatically draft-exempt free agents (may sign directly with NBA clubs).`);
    return {
      eligible: false,
      status: 'SIGNED_PROFESSIONAL_CONTRACT',
      draftYear,
      rulesetVersion: rules.rulesetVersion,
      reasons,
      canDeclare: false,
      canWithdraw: false,
      canReturnToSchool: false,
      canTransfer: false,
      canPursueInternational: true,
      canPursueGLeague: true,
    };
  }

  const eligible = meetsAge && meetsPostHs;
  const canReturnToSchool =
    player.league === 'NCAA' &&
    player.classYear !== 'SR' &&
    collegeYearsCompleted < rules.maxCollegeSeasons;

  const status: DraftEligibilityStatus = !eligible
    ? 'NOT_ELIGIBLE'
    : player.declaredDraftYear === draftYear
    ? 'DECLARED'
    : (player.withdrawnDraftYears ?? []).includes(draftYear)
    ? 'WITHDRAWN'
    : 'ELIGIBLE_NOT_DECLARED';

  if (eligible) {
    reasons.push(
      isIntl
        ? `Eligible for the ${draftYear} NBA Draft as an international prospect (age ${player.age}, ruleset ${rules.rulesetVersion}).`
        : `Eligible for the ${draftYear} NBA Draft (${player.classYear ?? 'College'}, age ${player.age}, HS grad ${gradYear}).`,
    );
  }

  return {
    eligible,
    status,
    draftYear,
    rulesetVersion: rules.rulesetVersion,
    reasons,
    canDeclare: eligible && status !== 'DECLARED',
    canWithdraw: eligible && rules.allowsEarlyEntryWithdraw && canReturnToSchool,
    canReturnToSchool,
    canTransfer: canReturnToSchool,
    canPursueInternational: true,
    canPursueGLeague: player.age >= 18,
  };
}

/**
 * Resolves a past/ended draft year cohort for non-user players so earlier classes (e.g., 2026 AJ Dybantsa,
 * Darryn Peterson, Cameron Boozer) enter the NBA or exit amateur eligibility in THEIR year and NEVER
 * leak into the 2028 Combine!
 */
export function resolveHistoricalOrPastDraftCohort(
  state: CareerState,
  endedDraftYear: number,
): DraftClassRecord {
  ensurePlayerCohortMetadata(state.players, endedDraftYear);
  const existing = state.draftClassHistory?.[endedDraftYear];
  if (existing && (existing.actualDraftResults?.length ?? 0) > 0) {
    return existing;
  }

  const nbaTeamIds = Object.keys(state.nbaTeams);
  const eligibleNonUser = Object.values(state.players)
    .filter((p) => {
      if (p.isUser) return false;
      if (p.draftedYear != null) return false;
      if (p.league === 'NBA' || p.league === 'HS') return false;
      const evalRes = evaluateDraftEligibility(p, endedDraftYear);
      if (!evalRes.eligible) return false;

      // Real 2026 cohort stars enter the 2026 draft (unless explicitly kept in a custom alternate branch)
      const fullName = `${p.firstName} ${p.lastName}`.trim();
      if (endedDraftYear === 2026 && VERIFIED_2026_PROSPECT_NAMES.has(fullName)) {
        return true;
      }
      if (p.league === 'NCAA') {
        return p.classYear === 'SR' || (p.firstEligibleDraftYear === endedDraftYear && p.overall >= 80);
      }
      if (p.league === 'INTL') {
        return p.age >= 19 && p.age <= 22 && p.overall >= 79;
      }
      return false;
    })
    .sort((a, b) => b.overall * 0.65 + b.potential * 0.35 - (a.overall * 0.65 + a.potential * 0.35));

  const selected = eligibleNonUser.slice(0, 60);
  const picks: HistoricalDraftPickEntry[] = [];
  const prospects: DraftProspect[] = [];

  selected.forEach((p, idx) => {
    const teamId = nbaTeamIds[idx % nbaTeamIds.length];
    const team = state.nbaTeams[teamId];
    const round: 1 | 2 = idx < 30 ? 1 : 2;
    const pick = idx + 1;
    const origin =
      p.league === 'INTL'
        ? state.intlClubs?.[p.teamId]?.shortName ?? 'International Pro'
        : state.collegeTeams[p.teamId]?.commonName ?? p.college ?? 'NCAA';

    const origLeague = p.league;
    p.draftedYear = endedDraftYear;
    p.draftedTeamId = teamId;
    p.draftPickNumber = pick;
    p.declaredDraftYear = endedDraftYear;
    p.draftEligibilityStatus = 'DRAFTED';
    p.professionalContractStatus = 'NBA_STANDARD';
    p.league = 'NBA';
    p.teamId = teamId;
    p.nbaExperience = 0;

    const prov: DraftProspectProvenance =
      p.dataProvenance === 'verified_real' ? 'REAL_VERIFIED' : 'GENERATED_SIMULATION';

    picks.push({
      round,
      pick,
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      position: p.position,
      teamAbbr: team?.abbr ?? 'NBA',
      originSchoolOrClub: origin,
      provenance: prov,
    });

    const avg = computePlayerAverages(p.seasonStats);
    prospects.push({
      playerId: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.position,
      age: p.age,
      collegeName: origin,
      originLeague: origLeague === 'INTL' ? 'INTL' : 'NCAA',
      draftYear: endedDraftYear,
      provenance: prov,
      eligibilityStatus: 'DRAFTED',
      combineInviteStatus: idx < 48 ? 'PARTICIPATED' : 'NOT_INVITED',
      overall: p.overall,
      potential: p.potential,
      archetype: p.archetype,
      projectedRange: round === 1 ? `Round 1 (#${pick})` : `Round 2 (#${pick})`,
      tier: idx < 14 ? 'Lottery' : idx < 30 ? 'First Round' : 'Second Round',
      collegePpg: avg.ppg,
      collegeRpg: avg.rpg,
      collegeApg: avg.apg,
      scoutingReport: `Selected #${pick} overall in the ${endedDraftYear} NBA Draft by ${team?.fullName ?? teamId}.`,
    });
  });

  // Remaining eligible seniors who went unselected become UNDRAFTED for that year (never leaking into later drafts)
  const undraftedIds: string[] = [];
  for (const p of eligibleNonUser.slice(60)) {
    p.declaredDraftYear = endedDraftYear;
    p.draftEligibilityStatus = 'UNDRAFTED';
    p.draftPickNumber = null;
    undraftedIds.push(p.id);
  }

  const record: DraftClassRecord = {
    draftYear: endedDraftYear,
    classId: `draft_class_${endedDraftYear}_${state.worldTimelineId ?? 'main'}`,
    worldTimelineId: state.worldTimelineId ?? 'main_timeline',
    classStatus: endedDraftYear < state.seasonYear ? 'HISTORICAL_FINAL' : 'SIMULATED_ALTERNATE',
    competitionSnapshot: `${endedDraftYear - 1}–${String(endedDraftYear).slice(-2)} Season`,
    completenessPct: Math.min(100, Math.round((picks.length / 60) * 100)),
    prospects,
    actualDraftResults: picks,
    undraftedPlayerIds: undraftedIds,
    combineEventId: `combine_${endedDraftYear}`,
    combineParticipantIds: prospects.slice(0, 48).map((x) => x.playerId),
    sourceMetadata: [
      {
        sourceName: 'Court Legacy World Simulation Cohort Resolution',
        sourceUrl: 'local://draft-class-registry',
        retrievedAt: state.currentDate,
        note: `Resolved ${picks.length} draft selections and ${undraftedIds.length} undrafted exits for ${endedDraftYear}.`,
      },
    ],
    lastValidatedAt: state.currentDate,
    validationStatus: 'VALID',
    validationWarnings: [],
  };

  if (!state.draftClassHistory) state.draftClassHistory = {};
  state.draftClassHistory[endedDraftYear] = record;
  return record;
}

const GEN_FIRST = ['Jalen', 'Kobe', 'Trey', 'Malik', 'Devon', 'Caleb', 'Isaiah', 'Luka', 'Matteo', 'Nolan', 'Darius', 'Soren', 'Bryce', 'Andre', 'Xavier', 'Milo', 'Tariq', 'Kieran'];
const GEN_LAST = ['Mercer', 'Vance', 'Holloway', 'Petrov', 'Diallo', 'Caldwell', 'Okafor', 'Serrano', 'Kowalski', 'Bennett', 'Sterling', 'Borges', 'Whitaker', 'Reyes', 'Frazier', 'Ndiaye'];
const GEN_ORIGINS = ['Duke', 'Kansas', 'UConn', 'Kentucky', 'Arizona', 'Houston', 'North Carolina', 'Gonzaga', 'BYU', 'Alabama', 'ASVEL Espoirs (France)', 'Mega Basket (Serbia)', 'NBL Next Stars (Australia)', 'G League Ignite Dev'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically creates clearly labeled GENERATED_SIMULATION future draft cohort players
 * when a simulated future class (e.g. 2028+) needs a full 68-prospect eligible pool.
 */
export function generateSimulatedCohortProspects(
  draftYear: number,
  neededCount: number,
  existingIds: Set<string>,
  collegeTeamIds: string[],
  collegeTeams: CareerState['collegeTeams'],
): Player[] {
  const created: Player[] = [];
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

  for (let i = 0; i < neededCount; i++) {
    const id = `sim_prospect_${draftYear}_${i + 1}`;
    if (existingIds.has(id)) continue;

    const seed = hashStr(id);
    const position = positions[seed % positions.length];
    const archList = ARCHETYPES_BY_POSITION[position];
    const arch = archList[(seed >> 3) % archList.length];
    // Top 14 prospects have lottery-grade ratings; deeper picks scale realistically down
    const tierBoost = i < 5 ? 84 : i < 14 ? 80 : i < 30 ? 77 : i < 50 ? 74 : 71;
    const baseLevel = Math.max(60, tierBoost - 5 + ((seed % 5) - 2));
    const attrs = applyArchetype(position, arch.id, baseLevel);
    const ovr = calculateOverallRating(attrs, position, false);
    const age = 19 + (seed % 4);
    const collegeId = collegeTeamIds.length > 0 ? collegeTeamIds[seed % collegeTeamIds.length] : 'ncaa_duke';
    const originName = collegeTeams[collegeId]?.commonName ?? GEN_ORIGINS[seed % GEN_ORIGINS.length];

    const baseH = position === 'PG' ? 74 : position === 'SG' ? 77 : position === 'SF' ? 80 : position === 'PF' ? 82 : 84;
    const heightInches = baseH + ((seed % 3) - 1);
    const weightLbs = position === 'PG' ? 186 : position === 'SG' ? 200 : position === 'SF' ? 214 : position === 'PF' ? 228 : 244;

    const stats = createEmptyStats();
    stats.gamesPlayed = 31;
    stats.gamesStarted = i < 45 ? 30 : 18;
    stats.minutes = stats.gamesPlayed * (i < 14 ? 33 : i < 35 ? 29 : 24);
    stats.points = Math.round(stats.gamesPlayed * (tierBoost - 62 + (seed % 5)));
    stats.rebounds = Math.round(stats.gamesPlayed * (position === 'C' || position === 'PF' ? 8.2 : 4.4));
    stats.assists = Math.round(stats.gamesPlayed * (position === 'PG' ? 6.1 : 2.6));
    stats.fga = Math.round(stats.points * 0.85);
    stats.fgm = Math.round(stats.fga * 0.465);
    stats.tpa = Math.round(stats.fga * 0.34);
    stats.tpm = Math.round(stats.tpa * 0.36);
    stats.fta = Math.round(stats.points * 0.28);
    stats.ftm = Math.round(stats.fta * 0.77);

    created.push({
      id,
      firstName: GEN_FIRST[seed % GEN_FIRST.length],
      lastName: GEN_LAST[(seed >> 4) % GEN_LAST.length],
      position,
      secondaryPosition: null,
      jerseyNumber: (seed % 44) + 1,
      age,
      heightInches,
      weightLbs,
      wingspanInches: heightInches + 4,
      standingReachInches: Math.round(heightInches * 1.31),
      bodyFrame: weightLbs >= 230 ? 'Solid' : 'Athletic',
      preferredHand: seed % 7 === 0 ? 'Left' : 'Right',
      nationality: seed % 5 === 0 ? 'France' : 'USA',
      college: originName,
      classYear: age <= 19 ? 'FR' : age === 20 ? 'SO' : age === 21 ? 'JR' : 'SR',
      graduationYear: draftYear - (age - 18),
      firstEligibleDraftYear: draftYear,
      draftEligibilityStatus: 'DECLARED',
      declaredDraftYear: draftYear,
      draftedYear: null,
      draftedTeamId: null,
      draftPickNumber: null,
      professionalContractStatus: 'AMATEUR',
      nbaExperience: 0,
      teamId: collegeId,
      league: 'NCAA',
      overall: ovr,
      potential: Math.min(96, ovr + (age <= 20 ? 10 : 6)),
      archetype: classifyDynamicArchetype(attrs, position),
      attributes: attrs,
      badges: evaluateBadges(attrs, position),
      dataProvenance: 'generated_fictional',
      attributesProvenance: 'generated_fictional',
      dataStatus: 'GENERATED_SIMULATION',
      fatigue: 0,
      recentForm: 0,
      injury: null,
      seasonStats: stats,
      careerStats: { ...stats },
    });
  }

  return created;
}

/**
 * Returns the canonical DraftClassRecord for any historical, current, or simulated future year (2021–2035).
 * Strictly enforces cohort separation and zero cross-year leakage.
 */
export function getCanonicalDraftClass(
  state: CareerState,
  draftYear: number,
): DraftClassRecord {
  ensurePlayerCohortMetadata(state.players, state.seasonYear);
  const timelineId = state.worldTimelineId ?? 'main_timeline';

  // 1. Historical verified years (2021–2025)
  if (HISTORICAL_DRAFT_CLASSES[draftYear]) {
    const hist = HISTORICAL_DRAFT_CLASSES[draftYear];
    const prospects: DraftProspect[] = hist.picks.map((pk) => ({
      playerId: pk.playerId,
      name: pk.playerName,
      position: pk.position,
      age: 20,
      collegeName: pk.originSchoolOrClub,
      draftYear,
      provenance: 'HISTORICAL_VERIFIED',
      eligibilityStatus: 'DRAFTED',
      combineInviteStatus: 'PARTICIPATED',
      overall: Math.max(76, 86 - Math.floor(pk.pick / 2)),
      potential: Math.max(82, 95 - Math.floor(pk.pick / 2)),
      archetype: 'Historical Draftee',
      projectedRange: `Actual Pick #${pk.pick} (R${pk.round} · ${pk.teamAbbr})`,
      tier: pk.pick <= 14 ? 'Lottery' : pk.pick <= 30 ? 'First Round' : 'Second Round',
      collegePpg: 0,
      collegeRpg: 0,
      collegeApg: 0,
      scoutingReport: `Verified historical selection: #${pk.pick} overall by ${pk.teamAbbr} from ${pk.originSchoolOrClub}.`,
    }));

    return {
      draftYear,
      classId: `draft_class_${draftYear}_historical`,
      worldTimelineId: timelineId,
      classStatus: 'HISTORICAL_FINAL',
      competitionSnapshot: `${draftYear - 1}–${String(draftYear).slice(-2)} Historical Snapshot`,
      completenessPct: hist.completenessPct,
      prospects,
      actualDraftResults: hist.picks,
      combineEventId: `combine_${draftYear}`,
      combineParticipantIds: prospects.map((p) => p.playerId),
      sourceMetadata: [
        {
          sourceName: 'NBA.com Draft History',
          sourceUrl: hist.sourceUrl,
          retrievedAt: hist.retrievedAt,
          note: hist.snapshotNote,
        },
      ],
      lastValidatedAt: hist.retrievedAt,
      validationStatus: 'VALID',
      validationWarnings: [],
    };
  }

  // 2. Previously finalized simulated year stored in career history
  if (state.draftClassHistory?.[draftYear]) {
    return validateDraftClassRecord(state.draftClassHistory[draftYear], state);
  }

  // 3. Active current draft in progress
  if (state.nbaDraft && state.nbaDraft.year === draftYear) {
    const rec: DraftClassRecord = {
      draftYear,
      classId: state.nbaDraft.classId ?? `draft_class_${draftYear}_${timelineId}`,
      worldTimelineId: timelineId,
      classStatus: 'CURRENT_ACTIVE',
      competitionSnapshot: state.seasonLabel,
      completenessPct: 100,
      prospects: state.nbaDraft.prospects,
      combineEventId: `combine_${draftYear}`,
      combineParticipantIds: state.nbaDraft.combineParticipantIds ?? state.nbaDraft.prospects.slice(0, 48).map((p) => p.playerId),
      sourceMetadata: [
        {
          sourceName: 'Court Legacy Active Draft Engine',
          sourceUrl: 'local://active-draft',
          retrievedAt: state.currentDate,
          note: `Active ${draftYear} class (${state.nbaDraft.prospects.length} eligible prospects).`,
        },
      ],
      lastValidatedAt: state.currentDate,
      validationStatus: 'VALID',
      validationWarnings: [],
    };
    return validateDraftClassRecord(rec, state);
  }

  // 4. Preview / Projected cohort for current or future year (2026, 2027, 2028+)
  const eligiblePlayers = getEligibleCohortForYear(state, draftYear, false);
  const status: DraftClassStatus =
    draftYear === state.seasonYear
      ? 'CURRENT_ACTIVE'
      : draftYear <= 2027
      ? 'FUTURE_PROJECTED'
      : 'SIMULATED_ALTERNATE';

  const prospects: DraftProspect[] = eligiblePlayers.slice(0, 68).map((p, idx) => {
    const avg = computePlayerAverages(p.seasonStats);
    const origin =
      p.league === 'INTL'
        ? state.intlClubs?.[p.teamId]?.shortName ?? 'International Pro'
        : p.league === 'HS'
        ? state.highSchoolTeams?.[p.teamId]?.commonName ?? 'High School'
        : state.collegeTeams[p.teamId]?.commonName ?? p.college ?? 'NCAA';
    const prov: DraftProspectProvenance = p.isUser
      ? 'USER_CREATED'
      : p.dataProvenance === 'verified_real'
      ? draftYear > 2026
        ? 'FUTURE_PROJECTION'
        : 'REAL_VERIFIED'
      : 'GENERATED_SIMULATION';

    const displayOverall =
      p.league === 'HS'
        ? Math.min(84, Math.max(66, Math.round(64 + (p.overall - 68) * 0.62)))
        : p.overall;
    const displayPotential =
      p.league === 'HS'
        ? Math.min(95, Math.max(displayOverall + 6, Math.round(74 + (p.potential - 72) * 0.72)))
        : p.potential;

    return {
      playerId: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.position,
      age: p.age + Math.max(0, draftYear - state.seasonYear),
      collegeName: origin,
      originLeague: p.league === 'INTL' ? 'INTL' : p.league === 'HS' ? 'HS_PREP' : 'NCAA',
      draftYear,
      provenance: prov,
      eligibilityStatus: draftYear > state.seasonYear ? 'ELIGIBLE_NOT_DECLARED' : p.draftEligibilityStatus ?? 'ELIGIBLE_NOT_DECLARED',
      combineInviteStatus: draftYear > state.seasonYear ? 'NOT_INVITED' : idx < 48 ? 'INVITED' : 'NOT_INVITED',
      overall: displayOverall,
      potential: displayPotential,
      archetype: p.archetype,
      projectedRange:
        idx < 14 ? `Projected Lottery (#${idx + 1})` : idx < 30 ? `Projected 1st Rd (#${idx + 1})` : `Projected 2nd Rd (#${idx + 1})`,
      tier: idx < 14 ? 'Lottery' : idx < 30 ? 'First Round' : idx < 60 ? 'Second Round' : 'Undrafted',
      collegePpg: avg.ppg,
      collegeRpg: avg.rpg,
      collegeApg: avg.apg,
      scoutingReport:
        prov === 'FUTURE_PROJECTION'
          ? `Projected ${draftYear} cohort prospect (unconfirmed future declaration).`
          : prov === 'GENERATED_SIMULATION'
          ? `Simulated ${draftYear} draft cohort prospect (${p.archetype}).`
          : `Verified ${draftYear} cohort prospect from ${origin}.`,
      isUser: p.isUser,
    };
  });

  const rec: DraftClassRecord = {
    draftYear,
    classId: `draft_class_${draftYear}_${timelineId}`,
    worldTimelineId: timelineId,
    classStatus: status,
    competitionSnapshot: `${draftYear - 1}–${String(draftYear).slice(-2)} Cohort`,
    completenessPct: Math.min(100, Math.round((prospects.length / 60) * 100)),
    prospects,
    combineEventId: `combine_${draftYear}`,
    combineParticipantIds: status === 'CURRENT_ACTIVE' ? prospects.slice(0, 48).map((p) => p.playerId) : [],
    sourceMetadata: [
      {
        sourceName: draftYear === 2026 ? 'Court Legacy 2025–26 Verified NCAA/Intl Cohorts' : 'Court Legacy Simulated Future Cohort Generator',
        sourceUrl: 'local://draft-class-registry',
        retrievedAt: state.currentDate,
        note:
          draftYear > 2026
            ? 'Future draft class projection/simulation; real athletes are never falsely marked as confirmed participants.'
            : 'Active draft-eligible cohort strictly filtered by eligibility year and prior draft history.',
      },
    ],
    lastValidatedAt: state.currentDate,
    validationStatus: 'VALID',
    validationWarnings: [],
  };

  return validateDraftClassRecord(rec, state);
}

/**
 * STRICT COHORT FILTER: returns ONLY players genuinely eligible for `draftYear` in `state`.
 * Key regression guard: players assigned to 2026 (like AJ Dybantsa) NEVER appear in 2028+ unless
 * they have an explicit recorded withdrawal AND valid remaining eligibility for `draftYear`.
 */
export function getEligibleCohortForYear(
  state: CareerState,
  draftYear: number,
  includeUserIfDeclared = false,
): Player[] {
  ensurePlayerCohortMetadata(state.players, state.seasonYear);
  const previouslyDraftedIds = new Set<string>();

  if (state.draftClassHistory) {
    for (const [yrStr, cls] of Object.entries(state.draftClassHistory)) {
      const yr = Number(yrStr);
      if (yr < draftYear) {
        for (const pk of cls.actualDraftResults ?? []) previouslyDraftedIds.add(pk.playerId);
        for (const uid of cls.undraftedPlayerIds ?? []) previouslyDraftedIds.add(uid);
      }
    }
  }

  const eligible: Player[] = [];
  const seenIds = new Set<string>();

  for (const p of Object.values(state.players)) {
    if (seenIds.has(p.id)) continue;
    if (p.isUser) {
      if (includeUserIfDeclared) {
        const uEval = evaluateDraftEligibility(p, draftYear, state.myPlayer.collegeYearsCompleted);
        if (uEval.eligible) {
          eligible.push(p);
          seenIds.add(p.id);
        }
      }
      continue;
    }

    // Never allow already-drafted, NBA, or already-undrafted players back into a later class
    if (p.draftedYear != null && p.draftedYear < draftYear) continue;
    if (previouslyDraftedIds.has(p.id)) continue;
    if (p.league === 'NBA') continue;
    if (p.draftEligibilityStatus === 'UNDRAFTED' && (p.declaredDraftYear ?? 0) < draftYear) continue;

    // Explicit guard against earlier verified cohort leaking into later years (e.g., 2026 AJ Dybantsa in 2028)
    const fullName = `${p.firstName} ${p.lastName}`.trim();
    const firstElig = p.firstEligibleDraftYear ?? draftYear;
    const withdrewEarlier = (p.withdrawnDraftYears ?? []).includes(firstElig);

    if (VERIFIED_2026_PROSPECT_NAMES.has(fullName) && draftYear >= 2027) {
      // Only permitted in 2027 if explicitly withdrawn from 2026; NEVER permitted in 2028 for 2026 one-and-done stars
      if (draftYear >= 2028 || !withdrewEarlier) continue;
    }

    if (p.league === 'HS') {
      // High schoolers only belong to future classes matching their firstEligibleDraftYear (gradYear + 1)
      if (draftYear > state.seasonYear && p.firstEligibleDraftYear === draftYear) {
        eligible.push(p);
        seenIds.add(p.id);
      }
      continue;
    }

    if (p.league === 'NCAA') {
      // Prevent old NCAA cohorts from hanging around into 2+ years past their eligibility window
      const maxCohortYear = (p.graduationYear ?? draftYear - 1) + 4;
      if (draftYear > maxCohortYear) continue;
      if (firstElig > draftYear) continue;

      if (draftYear === state.seasonYear) {
        const evalRes = evaluateDraftEligibility(p, draftYear);
        if (!evalRes.eligible) continue;
        if (
          p.classYear === 'SR' ||
          p.overall >= 76 ||
          (p.dataProvenance === 'verified_real' && firstElig === draftYear)
        ) {
          eligible.push(p);
          seenIds.add(p.id);
        }
      } else {
        // Future preview: assign each NCAA prospect to a single non-overlapping projected draft year
        const alreadyInCurrentClass =
          firstElig <= state.seasonYear &&
          (p.classYear === 'SR' ||
            p.overall >= 76 ||
            (p.dataProvenance === 'verified_real' && firstElig === state.seasonYear));
        if (alreadyInCurrentClass) continue;
        const projectedFutureYear =
          firstElig > state.seasonYear
            ? firstElig
            : state.seasonYear + (p.classYear === 'JR' ? 1 : p.classYear === 'SO' ? 2 : 3);
        if (draftYear === projectedFutureYear && draftYear <= maxCohortYear) {
          eligible.push(p);
          seenIds.add(p.id);
        }
      }
      continue;
    }

    if (p.league === 'INTL') {
      const projectedAge = p.age + Math.max(0, draftYear - state.seasonYear);
      if (draftYear === state.seasonYear) {
        if (projectedAge >= 19 && projectedAge <= 22 && p.overall >= 76 && firstElig <= draftYear) {
          eligible.push(p);
          seenIds.add(p.id);
        }
      } else {
        // Future preview: only include INTL prospects whose first eligible year matches draftYear (never leak earlier cohorts)
        if (firstElig === draftYear && projectedAge >= 19 && projectedAge <= 22 && p.overall >= 76) {
          eligible.push(p);
          seenIds.add(p.id);
        }
      }
    }
  }

  // Sort eligible pool cleanly by NBA-translated talent/upside
  const draftSortScore = (p: Player): number => {
    const ovr =
      p.league === 'HS'
        ? Math.min(84, Math.max(66, Math.round(64 + (p.overall - 68) * 0.62)))
        : p.overall;
    const pot =
      p.league === 'HS'
        ? Math.min(95, Math.max(ovr + 6, Math.round(74 + (p.potential - 72) * 0.72)))
        : p.potential;
    return ovr * 0.62 + pot * 0.38;
  };
  eligible.sort((a, b) => draftSortScore(b) - draftSortScore(a));

  // If simulated future year (e.g., 2028+) has fewer than 68 eligible prospects, supplement with labeled GENERATED_SIMULATION cohort
  if (eligible.length < 68) {
    const generated = generateSimulatedCohortProspects(
      draftYear,
      68 - eligible.length,
      seenIds,
      Object.keys(state.collegeTeams),
      state.collegeTeams,
    );
    for (const gp of generated) {
      if (!seenIds.has(gp.id)) {
        eligible.push(gp);
        seenIds.add(gp.id);
      }
    }
  }

  return eligible;
}

/**
 * Validates a single DraftClassRecord for duplicate IDs, wrong-year leaks, and provenance integrity.
 */
export function validateDraftClassRecord(
  record: DraftClassRecord,
  state?: CareerState,
): DraftClassRecord {
  const warnings: string[] = [];
  const seen = new Set<string>();
  let hasErrors = false;

  for (const p of record.prospects) {
    if (seen.has(p.playerId)) {
      warnings.push(`Duplicate playerId ${p.playerId} (${p.name}) detected in ${record.draftYear} class.`);
      hasErrors = true;
    }
    seen.add(p.playerId);

    if (p.draftYear != null && p.draftYear !== record.draftYear) {
      warnings.push(`Cross-year mismatch: ${p.name} tagged for ${p.draftYear} inside ${record.draftYear} class.`);
      hasErrors = true;
    }

    if (record.draftYear >= 2028 && VERIFIED_2026_PROSPECT_NAMES.has(p.name)) {
      warnings.push(`Cross-year leak: 2026 prospect ${p.name} appeared in ${record.draftYear} draft class.`);
      hasErrors = true;
    }

    if (state) {
      const livePlayer = state.players[p.playerId];
      if (livePlayer && livePlayer.draftedYear != null && livePlayer.draftedYear < record.draftYear) {
        warnings.push(`Already drafted: ${p.name} was drafted in ${livePlayer.draftedYear} and cannot enter ${record.draftYear}.`);
        hasErrors = true;
      }
    }
  }

  // Validate Combine participants are strict subset of draft class
  for (const cid of record.combineParticipantIds ?? []) {
    if (!seen.has(cid)) {
      warnings.push(`Combine participant ${cid} is not a member of the ${record.draftYear} draft class.`);
      hasErrors = true;
    }
  }

  return {
    ...record,
    validationWarnings: warnings,
    validationStatus: hasErrors ? 'ERRORS' : warnings.length > 0 ? 'WARNINGS' : 'VALID',
  };
}

/**
 * Validates cross-year integrity across all classes in a timeline: zero player IDs duplicated across
 * active/resolved classes and zero 2026 players leaking into 2028+.
 */
export function validateCrossYearDraftIntegrity(
  classes: DraftClassRecord[],
): { isValid: boolean; duplicateCrossYearPlayerIds: string[]; errors: string[] } {
  const seenDraftedOrActive = new Map<string, number>();
  const duplicateCrossYearPlayerIds: string[] = [];
  const errors: string[] = [];

  const sorted = [...classes].sort((a, b) => a.draftYear - b.draftYear);
  for (const cls of sorted) {
    if (cls.validationStatus === 'ERRORS') {
      errors.push(...cls.validationWarnings);
    }
    for (const p of cls.prospects) {
      const prevYear = seenDraftedOrActive.get(p.playerId);
      if (prevYear != null && prevYear !== cls.draftYear) {
        duplicateCrossYearPlayerIds.push(p.playerId);
        errors.push(`Player ${p.name} (${p.playerId}) appears in both ${prevYear} and ${cls.draftYear} classes.`);
      }
      if (cls.classStatus === 'HISTORICAL_FINAL' || cls.classStatus === 'CURRENT_ACTIVE' || p.eligibilityStatus === 'DRAFTED') {
        seenDraftedOrActive.set(p.playerId, cls.draftYear);
      }
    }
  }

  return {
    isValid: errors.length === 0 && duplicateCrossYearPlayerIds.length === 0,
    duplicateCrossYearPlayerIds,
    errors,
  };
}

export function getSupportedDraftYears(currentSeasonYear: number): number[] {
  const years: number[] = [2021, 2022, 2023, 2024, 2025];
  const end = Math.max(currentSeasonYear + 3, 2029);
  for (let y = 2026; y <= end; y++) {
    years.push(y);
  }
  return years;
}
