import { Player, PlayerAttributes, Position } from '../../types/basketball';
import {
  CustomPlayDiagram,
  DepthChartConfig,
  DevelopmentFocus,
  FranchiseState,
  PlayerDevelopmentPlan,
  PlayerOrgRole,
  PracticeFocus,
  StaffMember,
  TeamTacticalProfile,
} from '../../types/franchise';
import { calculateOverallRating } from '../ratings/overall';
import { evaluateBadges } from '../../data/badges';
import { buildDepthChartForTeam } from './franchiseInitializer';

export interface MultiFactorPlayerValue {
  playerId: string;
  onCourtImpact: number;
  longTermUpside: number;
  contractValue: number;
  tradeMarketValue: number;
  ageCurveScore: number;
  durabilityScore: number;
  summary: string;
  factors: string[];
}

export interface RosterNeedsReport {
  overallBalanceScore: number;
  needs: { severity: 'High' | 'Medium' | 'Low'; title: string; reason: string }[];
  positionCounts: Record<Position, number>;
  avgAge: number;
  spacingScore: number;
  defenseScore: number;
}

export function evaluateMultiFactorPlayerValue(player: Player): MultiFactorPlayerValue {
  const onCourtImpact = player.overall;
  const ageFactor =
    player.age <= 22 ? 96 :
    player.age <= 25 ? 90 :
    player.age <= 28 ? 82 :
    player.age <= 31 ? 68 :
    player.age <= 34 ? 50 : 34;

  const upsideGap = Math.max(0, player.potential - player.overall);
  const longTermUpside = Math.min(99, Math.round(player.potential * 0.72 + ageFactor * 0.28));
  const salary = player.contract?.annualSalaryM ?? 4;
  const expectedSalary = Math.max(2, (player.overall - 68) * 1.8);
  const contractDelta = expectedSalary - salary;
  const contractValue = Math.max(20, Math.min(99, Math.round(70 + contractDelta * 1.45)));
  const durabilityScore = player.attributes.durability;

  const tradeMarketValue = Math.max(
    15,
    Math.min(
      99,
      Math.round(
        onCourtImpact * 0.44 +
          longTermUpside * 0.26 +
          contractValue * 0.16 +
          ageFactor * 0.08 +
          durabilityScore * 0.06,
      ),
    ),
  );

  const factors: string[] = [
    `On-court impact ${onCourtImpact} OVR (${player.archetype})`,
    upsideGap >= 6 ? `High developmental runway (+${upsideGap} upside at age ${player.age})` : `Established prime/veteran profile (age ${player.age})`,
    player.contract
      ? contractDelta >= 4
        ? `Team-friendly $${salary.toFixed(1)}M contract surplus`
        : contractDelta <= -6
        ? `Heavy $${salary.toFixed(1)}M salary commitment dampens market value`
        : `Fair-market $${salary.toFixed(1)}M salary`
      : 'Non-NBA amateur/club status',
  ];

  const summary =
    tradeMarketValue >= 88
      ? 'Franchise Cornerstone Asset'
      : tradeMarketValue >= 76
      ? 'High-Value Core / All-Star Caliber'
      : tradeMarketValue >= 64
      ? 'Quality Starter / Positive Trade Chip'
      : tradeMarketValue >= 50
      ? 'Rotation Piece / Depth Asset'
      : 'Low-Value / Expiring Filler';

  return {
    playerId: player.id,
    onCourtImpact,
    longTermUpside,
    contractValue,
    tradeMarketValue,
    ageCurveScore: ageFactor,
    durabilityScore,
    summary,
    factors,
  };
}

export function analyzeRosterNeeds(roster: Player[]): RosterNeedsReport {
  const positionCounts: Record<Position, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
  roster.forEach((p) => { positionCounts[p.position]++; });

  const top8 = [...roster].sort((a, b) => b.overall - a.overall).slice(0, 8);
  const avgAge = roster.length ? Number((roster.reduce((s, p) => s + p.age, 0) / roster.length).toFixed(1)) : 25;
  const spacingScore = top8.length ? Math.round(top8.reduce((s, p) => s + p.attributes.threePointShot, 0) / top8.length) : 70;
  const defenseScore = top8.length
    ? Math.round(top8.reduce((s, p) => s + (p.attributes.perimeterDefense + p.attributes.interiorDefense) / 2, 0) / top8.length)
    : 70;

  const needs: RosterNeedsReport['needs'] = [];

  const rimProtectors = top8.filter((p) => p.attributes.interiorDefense >= 78 && p.attributes.block >= 74);
  if (rimProtectors.length === 0) {
    needs.push({ severity: 'High', title: 'No Reliable Rim Protector', reason: 'Top 8 rotation lacks an interior anchor (78+ Int Def & 74+ Block).' });
  }
  const shooters = top8.filter((p) => p.attributes.threePointShot >= 80);
  if (shooters.length < 3) {
    needs.push({ severity: 'High', title: 'Insufficient Floor Spacing', reason: `Only ${shooters.length} rotation players shoot 80+ from three; spacing will compress driving lanes.` });
  }
  const creators = top8.filter((p) => p.attributes.passVision >= 78 && p.attributes.ballHandle >= 78);
  if (creators.length < 2) {
    needs.push({ severity: 'Medium', title: 'Thin Secondary Playmaking', reason: 'Only one high-level ball-handler/creator in the core rotation.' });
  }
  const poaDef = top8.filter((p) => p.attributes.perimeterDefense >= 80);
  if (poaDef.length < 2) {
    needs.push({ severity: 'Medium', title: 'Point-of-Attack Defense Gap', reason: 'Limited perimeter stoppers against elite opposing guards.' });
  }
  const reb = top8.filter((p) => p.attributes.defensiveRebound >= 78);
  if (reb.length < 2) {
    needs.push({ severity: 'Medium', title: 'Defensive Rebounding Vulnerability', reason: 'Small/thin frontcourt risks giving up high second-chance points.' });
  }
  (['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).forEach((pos) => {
    if (positionCounts[pos] === 0) {
      needs.push({ severity: 'High', title: `Missing Natural ${pos}`, reason: `Zero primary ${pos} players currently on the roster.` });
    } else if (positionCounts[pos] >= 5) {
      needs.push({ severity: 'Low', title: `Logjam at ${pos} (${positionCounts[pos]} players)`, reason: 'Consider consolidating excess depth via trade for positional balance.' });
    }
  });
  if (avgAge > 29.5) {
    needs.push({ severity: 'Medium', title: 'Aging Roster Curve', reason: `Average roster age is ${avgAge} — prioritize draft capital or youth development.` });
  }

  const penalty = needs.reduce((s, n) => s + (n.severity === 'High' ? 12 : n.severity === 'Medium' ? 7 : 3), 0);
  return {
    overallBalanceScore: Math.max(35, Math.min(98, 96 - penalty)),
    needs,
    positionCounts,
    avgAge,
    spacingScore,
    defenseScore,
  };
}

export function syncLineupOverrideFromDepthChart(state: FranchiseState, teamId: string): void {
  const dc = state.depthCharts[teamId];
  if (!dc) return;
  const starterIds = (['PG', 'SG', 'SF', 'PF', 'C'] as Position[])
    .map((pos) => dc.starters[pos])
    .filter((id) => Boolean(id) && state.players[id]?.teamId === teamId && !dc.inactiveIds.includes(id) && !dc.affiliateIds.includes(id));

  state.lineupOverrides[teamId] = {
    starterIds,
    minutesTargets: { ...dc.minuteTargets },
  };
}

export function updateDepthChartAction(
  state: FranchiseState,
  teamId: string,
  updater: (dc: DepthChartConfig) => DepthChartConfig,
): FranchiseState {
  const next = structuredClone(state);
  const teamRoster = Object.values(next.players).filter((p) => p.teamId === teamId);
  const current = next.depthCharts[teamId] ?? buildDepthChartForTeam(teamRoster);
  next.depthCharts[teamId] = updater(current);
  syncLineupOverrideFromDepthChart(next, teamId);
  return next;
}

export function setPlayerRoleAndPromiseAction(
  state: FranchiseState,
  teamId: string,
  playerId: string,
  role: PlayerOrgRole,
  targetMinutes: number,
  makePromise: boolean,
): FranchiseState {
  return updateDepthChartAction(state, teamId, (dc) => {
    const nextDc = { ...dc, playerRoles: { ...dc.playerRoles, [playerId]: role }, minuteTargets: { ...dc.minuteTargets, [playerId]: Math.max(0, Math.min(42, targetMinutes)) }, rolePromises: { ...dc.rolePromises } };
    if (makePromise) {
      nextDc.rolePromises[playerId] = {
        promisedRole: role,
        promisedMinutes: targetMinutes,
        setOnDay: state.currentDay,
        fulfilled: true,
      };
    }
    return nextDc;
  });
}

export function toggleAffiliateAssignmentAction(
  state: FranchiseState,
  teamId: string,
  playerId: string,
): FranchiseState {
  return updateDepthChartAction(state, teamId, (dc) => {
    const exists = dc.affiliateIds.includes(playerId);
    const affiliateIds = exists
      ? dc.affiliateIds.filter((id) => id !== playerId)
      : [...dc.affiliateIds, playerId];
    return { ...dc, affiliateIds };
  });
}

export function toggleInactiveStatusAction(
  state: FranchiseState,
  teamId: string,
  playerId: string,
): FranchiseState {
  return updateDepthChartAction(state, teamId, (dc) => {
    const exists = dc.inactiveIds.includes(playerId);
    const inactiveIds = exists
      ? dc.inactiveIds.filter((id) => id !== playerId)
      : [...dc.inactiveIds, playerId];
    return { ...dc, inactiveIds };
  });
}

export function updateTeamTacticsAction(
  state: FranchiseState,
  teamId: string,
  patch: Partial<TeamTacticalProfile>,
): FranchiseState {
  const next = structuredClone(state);
  if (!next.tactics[teamId]) return next;
  next.tactics[teamId] = { ...next.tactics[teamId], ...patch };
  return next;
}

export function addCustomPlayAction(
  state: FranchiseState,
  teamId: string,
  play: Omit<CustomPlayDiagram, 'id' | 'isCustom'>,
): FranchiseState {
  const next = structuredClone(state);
  const tac = next.tactics[teamId];
  if (!tac) return next;
  tac.playbooks = [
    ...tac.playbooks,
    {
      ...play,
      id: `play_custom_${Date.now()}_${tac.playbooks.length}`,
      isCustom: true,
    },
  ];
  return next;
}

export function setPlayerDevelopmentPlanAction(
  state: FranchiseState,
  playerId: string,
  focus: DevelopmentFocus,
  intensity: PlayerDevelopmentPlan['intensity'],
  mentorPlayerId?: string | null,
): FranchiseState {
  const next = structuredClone(state);
  const prev = next.developmentPlans[playerId];
  next.developmentPlans[playerId] = {
    playerId,
    focus,
    intensity,
    mentorPlayerId: mentorPlayerId ?? prev?.mentorPlayerId ?? null,
    progressPoints: prev?.progressPoints ?? 0,
    lastReviewNote: `Assigned to ${focus} (${intensity} intensity).`,
  };
  return next;
}

export function runTrainingCampAction(
  state: FranchiseState,
  focus: PracticeFocus,
  intensity: 'Light' | 'Moderate' | 'Hard',
): FranchiseState {
  const next = structuredClone(state);
  const roster = Object.values(next.players).filter((p) => p.teamId === next.controlledTeamId);
  const devCoach = Object.values(next.staff).find((s) => s.teamId === next.controlledTeamId && (s.role === 'Player Development Coach' || s.role === 'Head Coach'));
  const facPractice = next.finances[next.controlledTeamId]?.facilities.find((f) => f.category === 'Practice')?.level ?? 2;
  const bonus = ((devCoach?.ratings.development ?? 75) - 70) * 0.05 + facPractice * 0.25 + (intensity === 'Hard' ? 1.2 : intensity === 'Moderate' ? 0.8 : 0.4);

  for (const p of roster) {
    if (focus === 'Shooting Drills') {
      p.attributes.threePointShot = Math.min(99, Math.round(p.attributes.threePointShot + Math.max(1, bonus)));
      p.attributes.freeThrow = Math.min(99, Math.round(p.attributes.freeThrow + 1));
    } else if (focus === 'Defensive Rotations') {
      p.attributes.perimeterDefense = Math.min(99, Math.round(p.attributes.perimeterDefense + Math.max(1, bonus)));
      p.attributes.defensiveIQ = Math.min(99, Math.round(p.attributes.defensiveIQ + 1));
    } else if (focus === 'Strength & Conditioning') {
      p.attributes.strength = Math.min(99, Math.round(p.attributes.strength + Math.max(1, bonus)));
      p.attributes.stamina = Math.min(99, Math.round(p.attributes.stamina + 1));
    } else {
      p.attributes.basketballIQ = Math.min(99, Math.round(p.attributes.basketballIQ + 1));
      p.attributes.offensiveIQ = Math.min(99, Math.round(p.attributes.offensiveIQ + 1));
    }
    p.fatigue = Math.min(35, p.fatigue + (intensity === 'Hard' ? 16 : intensity === 'Moderate' ? 8 : 2));
    p.overall = calculateOverallRating(p.attributes, p.position);
    p.badges = evaluateBadges(p.attributes, p.position);
  }

  next.weeklyPracticeFocus = focus;
  next.weeklyPracticeIntensity = intensity;
  next.trainingCampDone = true;
  if (next.stage === 'TRAINING_CAMP') next.stage = 'REGULAR_SEASON';
  next.culture.accountability = Math.min(99, next.culture.accountability + 2);
  next.culture.teamFirst = Math.min(99, next.culture.teamFirst + 2);
  return next;
}

export function runTeamChemistrySessionAction(
  state: FranchiseState,
  sessionType: 'Film Session' | 'Leadership Meeting' | 'Team Building' | 'Recovery Day',
): FranchiseState {
  const next = structuredClone(state);
  const roster = Object.values(next.players).filter((p) => p.teamId === next.controlledTeamId);
  if (sessionType === 'Recovery Day') {
    roster.forEach((p) => { p.fatigue = Math.max(0, p.fatigue - 22); });
    next.culture.stability = Math.min(99, next.culture.stability + 2);
  } else if (sessionType === 'Film Session') {
    next.culture.accountability = Math.min(99, next.culture.accountability + 3);
    next.culture.defenseFirst = Math.min(99, next.culture.defenseFirst + 2);
  } else if (sessionType === 'Leadership Meeting') {
    next.culture.veteranLeadership = Math.min(99, next.culture.veteranLeadership + 3);
    next.culture.lockerRoomTrust = Math.min(99, next.culture.lockerRoomTrust + 3);
  } else {
    next.culture.teamFirst = Math.min(99, next.culture.teamFirst + 4);
    next.culture.youthConfidence = Math.min(99, next.culture.youthConfidence + 2);
  }
  return next;
}

export function hireStaffMemberAction(
  state: FranchiseState,
  staffId: string,
): FranchiseState {
  const next = structuredClone(state);
  const candidate = next.staff[staffId];
  if (!candidate || candidate.teamId === next.controlledTeamId) return next;

  // Release existing staffer in same role if unique leadership slot
  const uniqueRoles = new Set(['Head Coach', 'Offensive Coordinator', 'Defensive Coordinator', 'Director of Scouting', 'Analytics Director', 'Medical / Performance Director', 'Assistant GM']);
  if (uniqueRoles.has(candidate.role)) {
    for (const s of Object.values(next.staff)) {
      if (s.teamId === next.controlledTeamId && s.role === candidate.role) {
        s.teamId = null;
        s.yearsRemaining = 0;
      }
    }
  }

  candidate.teamId = next.controlledTeamId;
  candidate.yearsRemaining = 3;

  // Sync Head Coach name onto canonical team record
  if (candidate.role === 'Head Coach') {
    if (next.activeLeague === 'NBA' && next.nbaTeams[next.controlledTeamId]) {
      next.nbaTeams[next.controlledTeamId].headCoach = candidate.name;
    } else if (next.activeLeague === 'NCAA' && next.collegeTeams[next.controlledTeamId]) {
      next.collegeTeams[next.controlledTeamId].headCoach = candidate.name;
    } else if (next.activeLeague === 'INTL' && next.intlClubs[next.controlledTeamId]) {
      next.intlClubs[next.controlledTeamId].headCoach = candidate.name;
    }
    next.timeline.unshift({
      id: `tl_hire_hc_${Date.now()}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Hire',
      title: `Hired Head Coach ${candidate.name}`,
      detail: `Signed ${candidate.name} (${candidate.style}) to a 3-year, $${candidate.salaryM.toFixed(1)}M/yr contract.`,
    });
  }

  // Recompute staff payroll
  const fin = next.finances[next.controlledTeamId];
  if (fin) {
    const totalStaffSal = Object.values(next.staff)
      .filter((s) => s.teamId === next.controlledTeamId)
      .reduce((sum, s) => sum + s.salaryM, 0);
    fin.staffPayrollM = Number(totalStaffSal.toFixed(2));
    fin.expenses.staffPayrollM = fin.staffPayrollM;
  }

  return next;
}

export function fireStaffMemberAction(state: FranchiseState, staffId: string): FranchiseState {
  const next = structuredClone(state);
  const member = next.staff[staffId];
  if (!member || member.teamId !== next.controlledTeamId) return next;
  member.teamId = null;
  member.yearsRemaining = 0;
  const fin = next.finances[next.controlledTeamId];
  if (fin) {
    const totalStaffSal = Object.values(next.staff)
      .filter((s) => s.teamId === next.controlledTeamId)
      .reduce((sum, s) => sum + s.salaryM, 0);
    fin.staffPayrollM = Number(totalStaffSal.toFixed(2));
    fin.expenses.staffPayrollM = fin.staffPayrollM;
  }
  return next;
}

/**
 * Position-aware offseason player development and aging curve.
 * Driven by age, potential, work ethic, coach quality, facilities, and assigned dev plan.
 */
export function applyOffseasonDevelopmentAndAging(
  player: Player,
  devPlan: PlayerDevelopmentPlan | undefined,
  coachDevRating: number,
  facilityLevel: number,
  rng: () => number,
): { retired: boolean; ovrDelta: number } {
  const prevOvr = player.overall;
  player.age += 1;
  player.nbaExperience += 1;
  player.fatigue = 0;
  player.injury = null;

  const workBonus = (player.attributes.workEthic - 72) * 0.04;
  const envBonus = (coachDevRating - 72) * 0.03 + (facilityLevel - 2) * 0.35;

  const focusMap: Record<DevelopmentFocus, (keyof PlayerAttributes)[]> = {
    Balanced: ['offensiveIQ', 'defensiveIQ', 'threePointShot', 'ballHandle'],
    'Shooting Mechanics': ['threePointShot', 'midRangeShot', 'freeThrow', 'catchAndShoot' in player.attributes ? 'threePointShot' : 'shotSelection'],
    'Catch-and-Shoot': ['threePointShot', 'shotSelection', 'freeThrow'],
    'Off-Dribble Shooting': ['offDribbleShooting', 'midRangeShot', 'threePointShot'],
    Finishing: ['drivingLayup', 'closeShot', 'drivingDunk', 'drawFoul'],
    'Strength & Conditioning': ['strength', 'stamina', 'durability'],
    'Ball Handling': ['ballHandle', 'speedWithBall', 'ballSecurity'],
    'Passing & Reads': ['passVision', 'passAccuracy', 'passingIQ'],
    'Perimeter Defense': ['perimeterDefense', 'lateralQuickness', 'steal'],
    'Rim Protection': ['interiorDefense', 'block', 'helpDefense'],
    Rebounding: ['defensiveRebound', 'offensiveRebound', 'boxout'],
    'Decision-Making': ['basketballIQ', 'offensiveIQ', 'defensiveIQ', 'discipline'],
    'Free Throws': ['freeThrow', 'clutch', 'consistency'],
    'Conditioning & Durability': ['stamina', 'durability', 'agility'],
  };

  if (player.age <= 25) {
    const gap = Math.max(0, player.potential - player.overall);
    // Not every young player reaches full ceiling; work ethic + randomness govern growth
    const growthRoll = rng();
    const growth = Math.max(0, Math.round((gap * 0.24 + workBonus + envBonus) * (0.45 + growthRoll * 0.9)));
    const targets = focusMap[devPlan?.focus ?? 'Balanced'];
    targets.forEach((key) => {
      player.attributes[key] = Math.min(99, Math.max(30, player.attributes[key] + Math.max(0, Math.round(growth * 0.9))));
    });
    if (growth > 0) {
      player.attributes.basketballIQ = Math.min(99, player.attributes.basketballIQ + 1);
      player.attributes.consistency = Math.min(99, player.attributes.consistency + 1);
    }
  } else if (player.age <= 30) {
    // Prime years: mental/shooting sharpen slightly, physical stable
    if (rng() < 0.55) {
      player.attributes.basketballIQ = Math.min(99, player.attributes.basketballIQ + 1);
      player.attributes.threePointShot = Math.min(99, player.attributes.threePointShot + (rng() < 0.5 ? 1 : 0));
    }
  } else {
    // Veteran aging curve: athleticism declines gradually while shooting & IQ remain sticky
    const ageOver = player.age - 30;
    const physDrop = Math.max(1, Math.round(ageOver * 0.65 + rng() * 1.5));
    player.attributes.speed = Math.max(40, player.attributes.speed - physDrop);
    player.attributes.acceleration = Math.max(40, player.attributes.acceleration - physDrop);
    player.attributes.vertical = Math.max(40, player.attributes.vertical - physDrop);
    player.attributes.agility = Math.max(42, player.attributes.agility - Math.max(1, physDrop - 1));
    player.attributes.stamina = Math.max(50, player.attributes.stamina - Math.round(physDrop * 0.7));
    if (ageOver >= 4) {
      player.attributes.drivingLayup = Math.max(45, player.attributes.drivingLayup - 1);
      player.attributes.perimeterDefense = Math.max(45, player.attributes.perimeterDefense - 1);
    }
    // Shooting & IQ hold steady or even tick up slightly until 36
    if (player.age <= 35 && rng() < 0.35) {
      player.attributes.basketballIQ = Math.min(99, player.attributes.basketballIQ + 1);
    }
  }

  player.overall = calculateOverallRating(player.attributes, player.position);
  player.badges = evaluateBadges(player.attributes, player.position);

  // Realistic staggered retirement probability (not everyone retires at same age)
  let retireProb = 0;
  if (player.age >= 40) retireProb = 0.85;
  else if (player.age >= 38) retireProb = 0.52;
  else if (player.age >= 36) retireProb = player.overall < 75 ? 0.42 : 0.18;
  else if (player.age >= 34 && player.overall < 72) retireProb = 0.25;

  const retired = player.league !== 'NCAA' && rng() < retireProb;
  return { retired, ovrDelta: player.overall - prevOvr };
}
