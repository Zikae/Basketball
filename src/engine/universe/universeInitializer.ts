import {
  AchievementRecord,
  UniverseCategory,
  UniverseSaveSlot,
} from '../../types/universe';
import { createInitialWomensUniverse } from '../womens/womensSeasonEngine';
import { buildNationalTeamsDataset } from '../../data/nationalTeams/federationsData';
import { createBaseHistoricalBranch } from '../historical/historicalAndWhatIfEngine';
import { createInitialCoachingCareer } from '../challenges/challengeAndCoachingEngine';

export function createInitialAchievements(): AchievementRecord[] {
  return [
    {
      id: 'ach_wnba_champ',
      title: 'WNBA Dynasty Architect',
      category: 'Womens',
      description: 'Complete a full 13-team WNBA season, Commissioner\'s Cup, and 8-team WNBA Playoffs.',
      unlocked: false,
    },
    {
      id: 'ach_ncaaw_banner',
      title: 'Women\'s March Madness Banner',
      category: 'Womens',
      description: 'Simulate a complete NCAA Division I Women\'s Tournament to crown a National Champion.',
      unlocked: false,
    },
    {
      id: 'ach_olympic_gold',
      title: 'Olympic Gold Medalist',
      category: 'National Team',
      description: 'Complete an Olympic or FIBA World Cup tournament and update the global medal table.',
      unlocked: false,
    },
    {
      id: 'ach_what_if_branch',
      title: 'Alternate Timeline Explorer',
      category: 'Historical',
      description: 'Branch an independent What-If universe and compare its divergence against canonical history.',
      unlocked: false,
    },
    {
      id: 'ach_studio_league',
      title: 'World Builder',
      category: 'Creation',
      description: 'Design a custom team or simulate a full Custom League season inside the Creation Studio.',
      unlocked: false,
    },
    {
      id: 'ach_challenge_grade_a',
      title: 'Challenge Master',
      category: 'Challenges',
      description: 'Complete any curated or custom Challenge scenario with a passing rubric score.',
      unlocked: false,
    },
    {
      id: 'ach_coaching_tree',
      title: 'Coaching Tree Legacy',
      category: 'Coaching',
      description: 'Advance a Coaching Career season and earn cross-league head coaching job offers.',
      unlocked: false,
    },
  ];
}

export function unlockAchievement(
  list: AchievementRecord[],
  achievementId: string,
): AchievementRecord[] {
  return list.map((a) =>
    a.id === achievementId && !a.unlocked
      ? { ...a, unlocked: true, unlockedAt: new Date().toISOString() }
      : a,
  );
}

export function createInitialUniverseSlot(
  slotId = 'universe_primary',
  name = 'Living Basketball Universe #1',
  category: UniverseCategory = 'WOMENS',
): UniverseSaveSlot {
  const now = new Date().toISOString();
  const womens = createInitialWomensUniverse('2025–26');
  const nt = buildNationalTeamsDataset();
  const branch96 = createBaseHistoricalBranch('1995_96_PHYSICAL');
  const branch77 = createBaseHistoricalBranch('1976_77_PRE3PT');
  const branch16 = createBaseHistoricalBranch('2015_16_PACE_SPACE');

  return {
    slotId,
    name,
    category,
    createdAt: now,
    lastSavedAt: now,
    seasonLabel: '2025–26',
    womens,
    nationalTeams: nt.teams,
    nationalTeamPlayers: nt.players,
    tournamentHistory: [],
    medalTable: nt.initialMedalTable,
    historicalBranches: [branch96, branch77, branch16],
    activeBranchId: branch96.id,
    challengeRuns: [],
    customChallenges: [],
    coachingCareer: createInitialCoachingCareer('Coach Jordan Vance', 'Motion Offense', 'NCAA_ASSISTANT'),
    achievements: createInitialAchievements(),
    auditBoxes: [],
    auditShots: [],
  };
}
