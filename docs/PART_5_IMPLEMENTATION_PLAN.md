# Part 5 — Living Basketball Universe Implementation Plan

## Phase 0: Audit of Parts 1–4 Baseline

| Subsystem | Status | Canonical Location | Notes |
| --- | --- | --- | --- |
| Core Simulation Engine | Built | `src/engine/simulation/matchEngine.ts` | Possession-by-possession engine emitting `GameBoxScore`, `PlayByPlayEvent[]`, `ShotEvent[]`, `GameHighlight[]`. Extended in Part 5 to honor era ruleset parameters (`threePointEnabled`, `threePointVolumeMultiplier`, `foulRateMultiplier`, `paceMultiplier`, `scoringMultiplier`). |
| Competition Rulesets | Built | `src/engine/rulesets/competitionRulesets.ts` | Supports `HS_NFHS`, `HS_PREP`, `NCAA_D1`, `FIBA_PRO`, `NBA_PRO`. Extended in Part 5 with `NCAA_W_D1`, `WNBA_PRO`, `FIBA_WOMEN_PRO`, `FIBA_NATIONAL_TEAM`, and 6 Historical Era rulesets (`ERA_1970S_PRE3PT` through `ERA_2020S_MODERN`). |
| MyPLAYER Career (Part 1–2) | Built | `src/engine/season-management/careerManager.ts` | HS/NCAA/INTL/NBA career progression, recruiting, transfer portal, draft, NBA playoffs, career life, weekly calendar, Game Day coaching. Preserved untouched. |
| High School & Intl Men's (Part 3) | Built | `src/data/highSchool/*`, `src/data/international/*` | 51 state/DC associations, real schools/prep programs, EuroLeague & domestic clubs with honest provenance & data coverage dashboard. Preserved untouched. |
| Franchise / GM / Coaching (Part 4) | Built | `src/engine/franchise/*`, `src/pages/Franchise/*` | Full cap/CBA, multi-team trade machine, scouting/draft, free agency, tactics, rotation planner, staff, owner goals, awards, records. Preserved untouched. |
| Local Persistence | Built | `src/services/saves/saveManager.ts`, `franchiseSaveManager.ts` | IndexedDB `CourtLegacyBasketballDB` (upgraded from v3 to v4 in Part 5 to add `universe_saves`, `universe_backups`, `custom_studio_assets`, `installed_mods`, `challenge_history`). |

## Part 5 Architecture — Expanding Into One Unified Living Basketball Universe

1. **Unified Universe State & Multi-Universe Persistence (`src/types/universe.ts`, `src/services/saves/universeSaveManager.ts`)**
   - Supports independent Universe Slots (`MENS`, `WOMENS`, `NATIONAL_TEAM`, `HISTORICAL`, `ALTERNATE_HISTORY`, `CUSTOM_LEAGUE`, `CHALLENGE`, `COACHING_CAREER`).
   - Safe universe cloning & branching without mutating parent timelines.
   - Strict `DataProvenanceClass` tagging (`verified_real_world`, `historical_verified`, `estimated_reconstructed`, `generated_simulation`, `user_created`, `mod_provided`).

2. **Complete Women's Basketball Ecosystem (`src/data/womens/*`, `src/engine/womens/womensSeasonEngine.ts`, `src/pages/Universe/WomensBasketballPage.tsx`)**
   - Dynamic WNBA franchise roster architecture (13 active 2025 franchises including Golden State Valkyries, 4×10m quarters, 24s shot clock, 6 fouls, 44-game regular season, 8-team playoffs, Commissioner's Cup, WNBA-specific awards).
   - NCAA Division I Women's Basketball (verified flagship programs across SEC, Big Ten, ACC, Big 12, Big East, Pac-12/WCC/Ivy with explicit verified vs generated coverage disclosure, 4×10m quarters, 30s shot clock, March Madness bracket).
   - Women's International Clubs (EuroLeague Women & WNBL Australia) enabling realistic dual-season overseas offseason play.
   - Full Women's MyPLAYER Career & Women's Season Simulator with strictly separated women's leaderboards, awards, and records.

3. **National Teams, FIBA Competitions & Global Layer (`src/data/nationalTeams/*`, `src/engine/nationalTeams/nationalTeamEngine.ts`, `src/pages/Universe/NationalTeamsPage.tsx`)**
   - Separate Men's and Women's National Teams (USA, France, Serbia, Germany, Canada, Australia, Spain, Greece, Slovenia, Lithuania, Argentina, Brazil, Japan, China, Nigeria, Belgium, Puerto Rico, South Sudan).
   - Documented FIBA eligibility tracking (`CITIZEN_ELIGIBLE`, `NATURALIZED_SLOT`, `DUAL_ELIGIBLE`, `INELIGIBLE`), earned call-ups with plausible non-selection explanations, and non-conflicting international calendar windows.
   - Playable Olympics, FIBA World Cup (Men & Women), EuroBasket, AmeriCup, AsiaCup, AfroBasket, and U19 World Cup tournaments with group stage + knockout brackets, All-Tournament teams, MVP, and medal tables.

4. **Historical Eras, All-Time Legends & What-If Alternate Universes (`src/data/historical/*`, `src/engine/historical/historicalAndWhatIfEngine.ts`, `src/pages/Universe/HistoricalAndWhatIfPage.tsx`)**
   - Curated playable historical snapshots (1976–77 Pre-3PT, 1985–86 Golden Era, 1995–96 Physical Era, 2003–04 Deadball Era, 2015–16 Pace-and-Space) + All-Time Franchise Legend squads.
   - Season-appropriate historical ratings (rookie/prime/decline) and era-calibrated rules (1976–77 strictly forbids 3PT shots).
   - Independent Universe Branching, curated What-If scenarios (1984 Draft Re-Roll, 1996 Dynasty Extension, 2003 Lottery Flip, SuperSonics Stay in Seattle, 2016 KD Stays in OKC, Healthy Derrick Rose / Greg Oden), Timeline Editor, and Side-by-Side Divergence Comparison.

5. **Create-a-Basketball-World Studio & Safe Mod Manager (`src/engine/studio/creationStudioEngine.ts`, `src/engine/mods/modManagerEngine.ts`, `src/pages/Universe/CreationStudioPage.tsx`, `src/pages/Universe/ModManagerPage.tsx`)**
   - Interactive Team Creator, Vector SVG Logo Builder, Uniform Designer (front/back preview + real WCAG luminance contrast & number legibility validator), Interactive SVG Court & Arena Creator, Player/Bulk Roster Editor, and Custom League & Competition Builder with live simulated seasons.
   - Safe browser-native Content Pack Mod Manager: manifest validation, script/executable rejection, text sanitization, conflict detection & resolution, non-destructive toggle/uninstall restoring base data, and full JSON export/import roundtrip.

6. **Challenge Mode, Coaching Career, Analytics Lab, Calibration & Universal Search (`src/engine/challenges/challengeAndCoachingEngine.ts`, `src/pages/Universe/ChallengesAndCoachingPage.tsx`, `src/pages/Universe/AnalyticsLabAndSearchPage.tsx`)**
   - 8 curated challenges + custom challenge builder + multi-factor rubric grading + persistent Challenge History.
   - Full Coaching Career Mode across HS, College, WNBA, NBA, International, and National Teams with coaching trees, philosophy identity, and job mobility.
   - Analytics Lab with documented formulas (`USG%`, `TS%`, `eFG%`, `AST%`, `TOV%`, `REB%`, `ORtg`, `DRtg`, `NetRtg`), Four Factors, real-event SVG Shot Charts, Lineup Lab with sample-size warnings, Game Audit Trail, and Live Multi-League / Era Statistical Calibration Runner.
   - Universal Provenance Search & Achievements/Collections Archive across the entire basketball ecosystem.
