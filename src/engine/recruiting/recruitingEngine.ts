import {
  CollegeRole,
  CollegeTeam,
  Player,
  RecruitingOffer,
  RecruitingProfile,
} from '../../types/basketball';

export function determineCollegeRole(
  player: Player,
  teammates: Player[],
  coachTrust = 50,
  manualOverride?: string | null,
): CollegeRole {
  if (manualOverride) return manualOverride as CollegeRole;
  const samePos = teammates.filter(
    (t) => t.id !== player.id && (t.position === player.position || t.secondaryPosition === player.position),
  );
  const betterAtPos = samePos.filter((t) => t.overall > player.overall + 1).length;
  const rankOnTeam =
    teammates.filter((t) => t.id !== player.id && t.overall > player.overall).length + 1;

  const trustBonus = coachTrust >= 75 ? 1 : coachTrust < 35 ? -1 : 0;

  if (rankOnTeam === 1 && player.overall >= 82 && coachTrust >= 65) return 'Team Leader';
  if (rankOnTeam <= 2 && player.overall >= 79) return 'Star Player';
  if (betterAtPos === 0 || (rankOnTeam <= 5 && trustBonus >= 0)) return 'Starter';
  if (rankOnTeam === 6) return 'Sixth Man';
  if (rankOnTeam <= 8) return 'Rotation Player';
  if (rankOnTeam <= 10) return 'Deep Rotation';
  return 'Bench Player';
}

export function generateRecruitingProfile(
  player: Player,
  collegeTeams: Record<string, CollegeTeam>,
  players: Record<string, Player>,
): RecruitingProfile {
  const ovr = player.overall;
  const pot = player.potential;
  const composite = ovr * 0.72 + pot * 0.28;

  const stars: 2 | 3 | 4 | 5 =
    composite >= 84 ? 5 : composite >= 76 ? 4 : composite >= 68 ? 3 : 2;

  const nationalRank = Math.max(
    1,
    Math.min(
      450,
      Math.round(
        stars === 5
          ? Math.max(1, 32 - (composite - 84) * 2.1)
          : stars === 4
          ? 35 + (84 - composite) * 10
          : stars === 3
          ? 125 + (76 - composite) * 22
          : 310 + (68 - composite) * 14,
      ),
    ),
  );
  const positionRank = Math.max(1, Math.ceil(nationalRank / 5));
  const regionalRank = Math.max(1, Math.ceil(nationalRank / 4));

  const attrEntries = Object.entries(player.attributes) as [string, number][];
  const sortedDesc = [...attrEntries].sort((a, b) => b[1] - a[1]);
  const sortedAsc = [...attrEntries].sort((a, b) => a[1] - b[1]);

  const humanize = (k: string) =>
    k
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (c) => c.toUpperCase());

  const strengths = sortedDesc.slice(0, 4).map(([k, v]) => `${humanize(k)} (${v})`);
  const weaknesses = sortedAsc.slice(0, 3).map(([k, v]) => `${humanize(k)} (${v})`);

  const teamsList = Object.values(collegeTeams);
  const byTeam: Record<string, Player[]> = {};
  for (const p of Object.values(players)) {
    if (p.league !== 'NCAA') continue;
    if (!byTeam[p.teamId]) byTeam[p.teamId] = [];
    byTeam[p.teamId].push(p);
  }

  const pickTierSchools = (minP: number, maxP: number, count: number, tier: RecruitingOffer['tier']): RecruitingOffer[] => {
    const eligible = teamsList.filter((t) => t.prestige >= minP && t.prestige <= maxP);
    const scored = eligible.map((team) => {
      const roster = byTeam[team.id] ?? [];
      const posCompetition = roster.filter((r) => r.position === player.position);
      const topPosOvr = posCompetition.reduce((m, r) => Math.max(m, r.overall), 64);
      const needBonus = Math.max(-10, Math.min(20, (player.overall - topPosOvr) * 1.4));
      const tierFit = Math.max(0, 25 - Math.abs(team.prestige - (ovr + 6)) * 0.9);
      const interest = Math.max(35, Math.min(99, Math.round(58 + needBonus + tierFit)));
      const projectedRole = determineCollegeRole(player, roster, 52);
      const projectedMinutes =
        projectedRole === 'Star Player' || projectedRole === 'Team Leader'
          ? 33
          : projectedRole === 'Starter'
          ? 28
          : projectedRole === 'Sixth Man'
          ? 21
          : projectedRole === 'Rotation Player'
          ? 15
          : 9;

      return {
        schoolId: team.id,
        tier,
        interestScore: interest,
        projectedRole,
        projectedMinutes,
        scholarshipOffered: true,
        pitch: `${team.headCoach !== 'Program Head Coach' ? team.headCoach : `${team.commonName} staff`} sees you fitting their ${team.coachingStyle} system as a projected ${projectedRole}.`,
      };
    });

    return scored.sort((a, b) => b.interestScore - a.interestScore).slice(0, count);
  };

  const offers: RecruitingOffer[] = [];
  if (stars === 5) {
    offers.push(...pickTierSchools(90, 99, 6, 'Elite'));
    offers.push(...pickTierSchools(81, 89, 5, 'Major'));
    offers.push(...pickTierSchools(74, 80, 3, 'Mid-Major'));
  } else if (stars === 4) {
    offers.push(...pickTierSchools(88, 99, 3, 'Elite'));
    offers.push(...pickTierSchools(79, 87, 6, 'Major'));
    offers.push(...pickTierSchools(73, 78, 4, 'Mid-Major'));
    offers.push(...pickTierSchools(66, 72, 2, 'Small D1'));
  } else if (stars === 3) {
    offers.push(...pickTierSchools(79, 86, 3, 'Major'));
    offers.push(...pickTierSchools(73, 78, 6, 'Mid-Major'));
    offers.push(...pickTierSchools(66, 72, 5, 'Small D1'));
  } else {
    offers.push(...pickTierSchools(73, 78, 3, 'Mid-Major'));
    offers.push(...pickTierSchools(65, 72, 8, 'Small D1'));
  }

  const scoutingSummary =
    stars === 5
      ? `Consensus five-star ${player.archetype} who projects as an immediate high-major impact contributor with pro upside.`
      : stars === 4
      ? `High-major four-star ${player.archetype} drawing strong interest across power conferences and top multi-bid programs.`
      : stars === 3
      ? `Polished three-star ${player.archetype} capable of earning early minutes in competitive Division I rotations.`
      : `Under-the-radar Division I prospect with clear pathway to minutes and growth in mid-major and one-bid conferences.`;

  return {
    stars,
    nationalRank,
    positionRank,
    regionalRank,
    grade: Math.min(99, Math.round(composite)),
    potentialGrade: pot >= 92 ? 'A+' : pot >= 86 ? 'A' : pot >= 80 ? 'B+' : 'B',
    scoutingSummary,
    strengths,
    weaknesses,
    offers,
  };
}

export function generateTransferPortalOffers(
  player: Player,
  currentTeamId: string,
  collegeTeams: Record<string, CollegeTeam>,
  players: Record<string, Player>,
): RecruitingOffer[] {
  const profile = generateRecruitingProfile(player, collegeTeams, players);
  return profile.offers
    .filter((o) => o.schoolId !== currentTeamId)
    .slice(0, 12)
    .map((o) => ({
      ...o,
      pitch: `Transfer Portal interest — immediate ${o.projectedRole} opportunity (${o.projectedMinutes} MPG projected).`,
    }));
}
