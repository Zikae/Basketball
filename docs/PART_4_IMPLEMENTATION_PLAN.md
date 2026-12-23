# Part 4 — Franchise, General Manager, Coaching & Basketball Operations Implementation Plan

## Phase 0: Repository Audit & Reuse Map

### Existing Verified Systems Reused Directly (Zero Duplication)
| Layer | Existing Module | Reused In Part 4 |
| --- | --- | --- |
| Canonical Entities & Types | `src/types/basketball.ts` | `Player`, `NBATeam`, `CollegeTeam`, `InternationalClub`, `HighSchoolTeam`, `ScheduledGame`, `GameBoxScore`, `PlayerAttributes`, `PlayerContract`, `TeamLineupOverride`, `SeasonAwardsSummary`, `NewsItem`, `TradeRecord`, `CompetitionRulesetId` |
| NBA Real Dataset | `src/data/nba/teams.ts`, `src/data/nba/rosters.ts`, `src/data/nba/nba2k26Ratings.ts` | All 30 real NBA franchises, 300 real 2025–26 players, official NBA 2K26 launch metadata |
| NCAA Division I Dataset | `src/data/college/schools.ts`, `src/data/college/rosters.ts` | All 365 D1 programs across 31 conferences, official logos, prestige & rosters |
| International Dataset | `src/data/international/countriesAndLeagues.ts`, `clubs.ts`, `rosters.ts` | 26 countries, 23 leagues, 61 canonical clubs (20 EuroLeague), 131 verified pros |
| High School Pipeline | `src/data/highSchool/stateAssociations.ts`, `schools.ts`, `rosters.ts` | 51 jurisdictions, 63 programs, 55 verified varsity prospects feeding college recruiting |
| Match Simulation Engine | `src/engine/simulation/matchEngine.ts` | Multi-ruleset possession engine (`HS_NFHS`, `NCAA_D1`, `FIBA_PRO`, `NBA_PRO`), extended with `TeamTacticalProfile` for Manager coaching impact |
| Ratings & Badges | `src/engine/ratings/overall.ts`, `src/engine/ratings/badges.ts` | Position-weighted OVR & badge derivation |
| Schedules & Postseason | `src/engine/scheduling/scheduleGenerator.ts`, `src/engine/global/globalSeasonEngine.ts`, `src/engine/tournaments/tournamentEngine.ts` | NBA 82-game / NCAA / FIBA dual-competition schedules, March Madness, NBA Playoffs, EuroLeague Final Four |
| Stats & Analytics | `src/engine/statistics/statsEngine.ts`, `src/engine/analytics/scoutingEngine.ts` | Box-score aggregation, averages, advanced efficiency, shot charts |
| Persistence | `src/services/saves/saveManager.ts` | IndexedDB `CourtLegacyBasketballDB` upgraded cleanly to v3 adding `franchise_saves` & `franchise_backups` stores without touching `career_saves` |

### New Part 4 Modules
- `src/types/franchise.ts` — Complete Franchise / Manager Mode types (`FranchiseState`, staff, contracts, cap, draft picks, trades, scouting, recruiting, club transfers, finances, facilities, culture, storylines, expansion/fantasy draft).
- `src/services/saves/franchiseSaveManager.ts` — Isolated multi-slot Franchise save manager with schema versioning, rolling backups, and strict JSON import/export validation.
- `src/engine/franchise/franchiseInitializer.ts` — Seeded world creation for NBA, College, International, Expansion, Fantasy Draft, Historical 2015-style era, and Multi-Team Sandbox starts.
- `src/engine/franchise/franchiseTacticsAndRoster.ts` — Roster operations, depth chart, situational lineups, roles/promises, multi-factor player valuation, offensive/defensive tactics, playbook builder, training camp, weekly practice, development plans & aging curves.
- `src/engine/franchise/franchiseTransactionsEngine.ts` — Season-aware NBA CBA cap engine, contract negotiations/extensions/waivers, multi-asset Trade Machine & AI trade evaluation/counteroffers, prospect generation, scouting assignments, combine/workouts, Draft Lottery & Draft Room, and Free Agency market.
- `src/engine/franchise/franchiseCollegeIntlEngine.ts` — College Program Manager (recruiting department, portal, scholarships, NIL strategy, prestige) and International Club Manager (league rules, transfers/buyouts, youth academy, promotion/relegation).
- `src/engine/franchise/franchiseBusinessSandboxEngine.ts` — Team finances P&L, ticket pricing & attendance model, sponsors, facilities/arena upgrades, owner objectives, fan sentiment, press conferences, Hall of Fame & retired jerseys, Expansion Draft, Relocation/Rebrand, Fantasy Draft & Mod/Scenario packages.
- `src/engine/franchise/franchiseSeasonEngine.ts` — Unified multi-season simulation engine with autonomous living-league AI (AI trades, signings, drafting, coaching carousel, aging/retirements, awards, storylines).
- `src/pages/Franchise/*` — Dedicated broadcast front-office command center UI wired cleanly into `App.tsx` and `MainMenuPage.tsx`.
