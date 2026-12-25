import { ExternalRankingEntry } from '../../types/basketball';

export interface VerifiedSeasonRecordEntry {
  wins: number;
  losses: number;
  season: string;
  sourceName: string;
  sourceUrl: string;
  retrievedAt: string;
}

const MAXPREPS_URL = 'https://www.maxpreps.com/basketball/rankings/1/';
const ON3_URL = 'https://www.on3.com/high-school/rankings/basketball/';
const EYBL_URL = 'https://nikeeyblscholastic.com/';
const ESPN_SC_URL = 'https://www.espn.com/high-school/basketball/';
const VERIFIED_DATE = '2026-04-15';

/**
 * Verifiable 2025–26 external rankings separated strictly from internal estimated game ratings.
 * Every entry carries provider, ranking type, season, rank, as-of date, and source URL.
 */
export const HIGH_SCHOOL_EXTERNAL_RANKINGS: Record<string, ExternalRankingEntry[]> = {
  hs_paul_vi_va: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 1, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'Final 2025–26 MaxPreps National Top 25 (VISAA D1 & WCAC Champions)' },
    { provider: 'On3 / Rivals Composite', rankingType: 'National', season: '2025–26', rank: 2, asOfDate: VERIFIED_DATE, sourceUrl: ON3_URL },
    { provider: 'ESPN SC Next', rankingType: 'National', season: '2025–26', rank: 2, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
  hs_calvary_christian_fl: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 2, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_sierra_canyon_ca: [
    { provider: 'On3 / Rivals Composite', rankingType: 'National', season: '2025–26', rank: 1, asOfDate: VERIFIED_DATE, sourceUrl: ON3_URL, methodologyNote: 'CIF Open Division State Champions (30–1)' },
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 3, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_principia_mo: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 4, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_sunnyslope_az: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 5, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_archbishop_stepinac_ny: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 6, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
    { provider: 'ESPN SC Next', rankingType: 'National', season: '2025–26', rank: 8, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
  hs_bartlett_tn: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 7, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_wisconsin_lutheran_wi: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 8, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'Undefeated 30–0 Wisconsin State Champions' },
  ],
  hs_greensboro_day_nc: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 9, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_wheeler_ga: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 10, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'GHSA Class 6A State Champions' },
  ],
  hs_north_crowley_tx: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 11, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'UIL Class 6A State Champions (35–3)' },
  ],
  hs_rainier_beach_wa: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 12, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_frisco_heritage_tx: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 13, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_little_elm_tx: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 14, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_st_thomas_aquinas_fl: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 15, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_columbus_fl: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 16, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_logan_rogersville_mo: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 17, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_mt_vernon_in: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 18, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'IHSAA Class 4A State Champions' },
  ],
  hs_millennium_az: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 19, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_richland_wa: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 20, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'Undefeated 28–0 season' },
  ],
  hs_alexander_ga: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 21, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL, methodologyNote: 'GHSA Class 5A State Champions' },
  ],
  hs_bearden_tn: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 22, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_st_marys_az: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 23, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_southern_durham_nc: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 24, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  hs_harvard_westlake_ca: [
    { provider: 'MaxPreps Top 25', rankingType: 'National', season: '2025–26', rank: 25, asOfDate: VERIFIED_DATE, sourceUrl: MAXPREPS_URL },
  ],
  // National Prep / EYBL Scholastic / Chipotle Nationals Tier
  hs_montverde_fl: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 1, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'East Division 1st Place (9–0 conference)' },
    { provider: 'ESPN SC Next', rankingType: 'National Prep', season: '2025–26', rank: 3, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
  hs_az_compass_az: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 1, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'West Division 1st Place (9–0 conference, 15–2 overall)' },
    { provider: 'ESPN SC Next', rankingType: 'National Prep', season: '2025–26', rank: 1, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
  hs_spire_academy_oh: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 2, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'East Division 2nd Place (7–2 conference, 13–4 overall)' },
    { provider: 'ESPN SC Next', rankingType: 'National Prep', season: '2025–26', rank: 5, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
  hs_link_academy_mo: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 2, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'West Division 2nd Place (7–2 conference, 11–4 overall)' },
  ],
  hs_la_lumiere_in: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 3, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'East Division 3rd Place (7–2 conference, 10–5 overall)' },
  ],
  hs_cia_bella_vista_az: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 3, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'West Division 3rd Place (6–3 conference, 15–3 overall)' },
  ],
  hs_wasatch_academy_ut: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 4, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'West Division (13–4 overall)' },
  ],
  hs_brewster_nh: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 4, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'East Division 4th Place (6–3 conference, 9–6 overall)' },
  ],
  hs_luhi_ny: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 5, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'East Division 5th Place (6–3 conference)' },
  ],
  hs_oak_hill_va: [
    { provider: 'Nike EYBL Scholastic', rankingType: 'National Prep', season: '2025–26', rank: 6, asOfDate: VERIFIED_DATE, sourceUrl: EYBL_URL, methodologyNote: 'East Division 6th Place (4–5 conference, 7–7 overall)' },
  ],
  hs_dynamic_prep_tx: [
    { provider: 'ESPN SC Next', rankingType: 'National Prep', season: '2025–26', rank: 4, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL, methodologyNote: 'Chipotle Nationals / National Prep contender' },
    { provider: 'On3 / Rivals Composite', rankingType: 'National', season: '2025–26', rank: 7, asOfDate: VERIFIED_DATE, sourceUrl: ON3_URL },
  ],
  hs_prolific_prep_ca: [
    { provider: 'ESPN SC Next', rankingType: 'National Prep', season: '2025–26', rank: 6, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
  hs_img_academy_fl: [
    { provider: 'ESPN SC Next', rankingType: 'National Prep', season: '2025–26', rank: 9, asOfDate: VERIFIED_DATE, sourceUrl: ESPN_SC_URL },
  ],
};

/**
 * Verifiable 2025–26 real-world season records from MaxPreps & Nike EYBL Scholastic.
 */
export const HIGH_SCHOOL_VERIFIED_RECORDS: Record<string, VerifiedSeasonRecordEntry> = {
  hs_paul_vi_va: { wins: 33, losses: 3, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_calvary_christian_fl: { wins: 24, losses: 1, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_sierra_canyon_ca: { wins: 30, losses: 1, season: '2025–26', sourceName: 'MaxPreps / On3', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_principia_mo: { wins: 29, losses: 2, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_sunnyslope_az: { wins: 28, losses: 2, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_archbishop_stepinac_ny: { wins: 26, losses: 5, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_bartlett_tn: { wins: 35, losses: 4, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_wisconsin_lutheran_wi: { wins: 30, losses: 0, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_greensboro_day_nc: { wins: 36, losses: 2, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_wheeler_ga: { wins: 27, losses: 6, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_north_crowley_tx: { wins: 35, losses: 3, season: '2025–26', sourceName: 'MaxPreps / UIL Texas', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_rainier_beach_wa: { wins: 29, losses: 1, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_frisco_heritage_tx: { wins: 34, losses: 2, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_little_elm_tx: { wins: 37, losses: 2, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_st_thomas_aquinas_fl: { wins: 28, losses: 4, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_columbus_fl: { wins: 26, losses: 6, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_logan_rogersville_mo: { wins: 29, losses: 3, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_mt_vernon_in: { wins: 28, losses: 3, season: '2025–26', sourceName: 'MaxPreps / IHSAA', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_millennium_az: { wins: 24, losses: 4, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_richland_wa: { wins: 28, losses: 0, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_alexander_ga: { wins: 30, losses: 2, season: '2025–26', sourceName: 'MaxPreps / GHSA', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_bearden_tn: { wins: 37, losses: 2, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_st_marys_az: { wins: 23, losses: 7, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_southern_durham_nc: { wins: 28, losses: 3, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_harvard_westlake_ca: { wins: 27, losses: 7, season: '2025–26', sourceName: 'MaxPreps Final Top 25', sourceUrl: MAXPREPS_URL, retrievedAt: VERIFIED_DATE },
  hs_montverde_fl: { wins: 11, losses: 4, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_az_compass_az: { wins: 15, losses: 2, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_spire_academy_oh: { wins: 13, losses: 4, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_link_academy_mo: { wins: 11, losses: 4, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_la_lumiere_in: { wins: 10, losses: 5, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_cia_bella_vista_az: { wins: 15, losses: 3, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_wasatch_academy_ut: { wins: 13, losses: 4, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_brewster_nh: { wins: 9, losses: 6, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_luhi_ny: { wins: 6, losses: 9, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
  hs_oak_hill_va: { wins: 7, losses: 7, season: '2025–26', sourceName: 'Nike EYBL Scholastic', sourceUrl: EYBL_URL, retrievedAt: VERIFIED_DATE },
};

/**
 * Verified canonical local/regional rivalries linking canonical school IDs.
 */
export const HIGH_SCHOOL_RIVALS: Record<string, string[]> = {
  hs_sierra_canyon_ca: ['hs_harvard_westlake_ca', 'hs_notre_dame_so_ca', 'hs_st_john_bosco_ca'],
  hs_harvard_westlake_ca: ['hs_sierra_canyon_ca', 'hs_notre_dame_so_ca', 'hs_loyola_ca'],
  hs_mater_dei_ca: ['hs_st_john_bosco_ca', 'hs_santa_margarita_ca', 'hs_jserra_ca'],
  hs_st_john_bosco_ca: ['hs_mater_dei_ca', 'hs_santa_margarita_ca', 'hs_sierra_canyon_ca'],
  hs_duncanville_tx: ['hs_desoto_tx', 'hs_cedar_hill_tx', 'hs_waxahachie_tx', 'hs_lancaster_tx'],
  hs_desoto_tx: ['hs_duncanville_tx', 'hs_cedar_hill_tx', 'hs_lancaster_tx'],
  hs_paul_vi_va: ['hs_dematha_md', 'hs_gonzaga_dc', 'hs_bishop_oconnell_va'],
  hs_dematha_md: ['hs_paul_vi_va', 'hs_gonzaga_dc', 'hs_bishop_mcnamara_md'],
  hs_gonzaga_dc: ['hs_dematha_md', 'hs_paul_vi_va', 'hs_st_johns_dc'],
  hs_montverde_fl: ['hs_img_academy_fl', 'hs_oak_hill_va', 'hs_spire_academy_oh'],
  hs_calvary_christian_fl: ['hs_st_thomas_aquinas_fl', 'hs_columbus_fl', 'hs_westminster_academy_fl'],
  hs_east_anchorage_ak: ['hs_west_anchorage_ak', 'hs_dimond_ak', 'hs_service_ak'],
  hs_punahou_hi: ['hs_saint_louis_hi', 'hs_iolani_hi', 'hs_kamehameha_hi'],
  hs_springs_valley_in: ['hs_paoli_in', 'hs_orleans_in', 'hs_west_washington_in'],
  hs_archbishop_stepinac_ny: ['hs_christ_the_king_ny', 'hs_cardinal_hayes_ny', 'hs_iona_prep_ny'],
  hs_wheeler_ga: ['hs_pebblebrook_ga', 'hs_grayson_ga', 'hs_alexander_ga'],
  hs_rainier_beach_wa: ['hs_garfield_wa', 'hs_odea_wa', 'hs_eastside_catholic_wa'],
  hs_imhotep_pa: ['hs_father_judge_pa', 'hs_neumann_goretti_pa', 'hs_roman_catholic_pa'],
};
