import { CollegeTeam } from '../../types/basketball';
import { createEmptyTeamRecord } from '../nba/teams';
import { MAJOR_COLLEGE_SCHOOLS, CollegeSchoolTuple } from './schoolsMajor';
import { getMidMajorCollegeSchools } from './schoolsMidMajor';

export function getAllCollegeSchoolTuples(): CollegeSchoolTuple[] {
  return [...MAJOR_COLLEGE_SCHOOLS, ...getMidMajorCollegeSchools()];
}

const CLASSIC_RIVALS: Record<string, string[]> = {
  ncaa_duke: ['ncaa_unc', 'ncaa_ncst', 'ncaa_uva'],
  ncaa_unc: ['ncaa_duke', 'ncaa_ncst', 'ncaa_ku'],
  ncaa_ku: ['ncaa_ksu', 'ncaa_mizz', 'ncaa_uk'],
  ncaa_uk: ['ncaa_lou', 'ncaa_tenn', 'ncaa_fla'],
  ncaa_lou: ['ncaa_uk', 'ncaa_syr'],
  ncaa_uconn: ['ncaa_stj', 'ncaa_nova', 'ncaa_syr'],
  ncaa_ucla: ['ncaa_usc', 'ncaa_ariz'],
  ncaa_mich: ['ncaa_msu', 'ncaa_osu'],
  ncaa_msu: ['ncaa_mich', 'ncaa_pur'],
  ncaa_pur: ['ncaa_iu', 'ncaa_ill'],
  ncaa_iu: ['ncaa_pur', 'ncaa_uk'],
  ncaa_gonz: ['ncaa_smc', 'ncaa_byu'],
  ncaa_aub: ['ncaa_ala', 'ncaa_fla'],
  ncaa_ala: ['ncaa_aub', 'ncaa_tenn'],
  ncaa_hou: ['ncaa_bay', 'ncaa_ttu'],
};

export function buildInitialCollegeTeams(): Record<string, CollegeTeam> {
  const teams: Record<string, CollegeTeam> = {};
  const all = getAllCollegeSchoolTuples();

  for (const t of all) {
    const [
      id,
      commonName,
      officialName,
      mascot,
      abbr,
      city,
      state,
      conferenceId,
      primaryColor,
      secondaryColor,
      espnId,
      arena,
      headCoach,
      coachVerified,
      coachingStyle,
      prestige,
      nationalChampionships,
    ] = t;

    const paceBase =
      coachingStyle === 'Fast Pace'
        ? 73
        : coachingStyle === 'Slow Pace'
        ? 63
        : coachingStyle === 'Perimeter Oriented'
        ? 70
        : 68;

    teams[id] = {
      id,
      officialName,
      commonName,
      mascot,
      abbr,
      city,
      state,
      conferenceId,
      primaryColor,
      secondaryColor,
      espnId,
      logoUrl: `https://a.espncdn.com/i/teamlogos/ncaa/500/${espnId}.png`,
      logoSourceUrl: 'https://www.ncaa.com / ESPN Public Athletics Mark CDN',
      arena,
      headCoach,
      coachVerified,
      coachingStyle,
      prestige,
      pace: paceBase,
      nationalChampionships,
      rivals: CLASSIC_RIVALS[id] ?? [],
      teamOverall: Math.round(58 + prestige * 0.3),
      offStrength: Math.round(58 + prestige * 0.3),
      defStrength: Math.round(58 + prestige * 0.3),
      record: createEmptyTeamRecord(),
    };
  }
  return teams;
}
