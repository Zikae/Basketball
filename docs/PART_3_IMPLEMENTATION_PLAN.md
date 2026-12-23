# Court Legacy — Part 3 Implementation Plan

## Phase 0 Repository Audit (Completed 2026-12-22)

### Preserved Part 1 & Part 2 Architecture
- **Core Stack**: React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide React + Recharts.
- **Part 1 Verified Baseline**: 362 NCAA Division I men's basketball schools across 31 conferences, 30 NBA franchises, 300 real 2025–26 NBA players with NBA 2K26 launch rating metadata, March Madness 68-team bracket, NBA Cup, All-Star Weekend, Play-In, NBA Playoffs, Awards, Hall of Fame, and `∞ ATTRIBUTE POINTS`.
- **Part 2 Verified Baseline**: Deterministic possession-based match engine (`src/engine/simulation/matchEngine.ts`), Pregame Hub, Live Game Center, Postgame Film Room, `HalfCourtShotChart`, Career Life Hub (`src/engine/career/careerLifeEngine.ts`), Analytics & Sandbox Studio (`src/engine/analytics/scoutingEngine.ts`), IndexedDB Save v2 with rolling backup snapshots (`src/services/saves/saveManager.ts`), and 7 passing unit tests (`tests/simulation/engine.test.ts`).

### Part 3 Extension Map
1. **Global Schema, Provenance & Rulesets (`src/types/basketball.ts`, `src/engine/rulesets/competitionRulesets.ts`, `src/services/saves/saveManager.ts`)**
   - Expand `LeagueType` to `'HS' | 'NCAA' | 'INTL' | 'NBA'`.
   - Add explicit `DataStatus`, `RosterCompleteness`, `RatingContext`, `TeamEntityType`, `SourceRecord`, `LogoAssetMeta`, `CompetitionRuleset`, `HighSchoolTeam`, `InternationalClub`, `InternationalLeague`, `CountryProfile`, `PlayerTeamMembership`, and `DataReviewQueueItem`.
   - Upgrade Save Schema to `version: 3` with zero-loss migration from v1 and v2 saves.
2. **Real U.S. High-School Directory & Verified Rosters (`src/data/highSchool/`)**
   - State Athletic Associations for all 50 U.S. states + Washington, D.C.
   - Real high schools, prep schools, and basketball academies spanning all 50 states + D.C. with verified identities, classifications, cities, colors, and explicit `DataStatus` / `RosterCompleteness`.
   - Verified 2025–26 boys' varsity players for flagship national programs, cleanly separated from `GENERATED_SIMULATION` game-depth players when rosters are unavailable or incomplete.
3. **Real International Professional Clubs & Multi-Competition Structure (`src/data/international/`)**
   - Real countries, continental tournaments (EuroLeague 20-team 2025–26 lineup, EuroCup, BCL, BAL), and major domestic leagues across Europe, Asia/Oceania, Africa, and the Americas.
   - Single canonical club identities shared across domestic + continental competitions via `competitionMemberships[]`.
   - Verified 2025–26 first-team stars and rotation players for flagship clubs with explicit provenance and `ESTIMATED` simulation attributes (never fake NBA 2K ratings).
4. **Shared Multi-Ruleset Simulation & Global Career Pathways (`src/engine/simulation/matchEngine.ts`, `src/engine/global/globalSeasonEngine.ts`, `src/engine/season-management/careerManager.ts`)**
   - Extend `simulateBasketballGame` with NFHS High School (4×8 min, 5 fouls) and FIBA Pro (4×10 min, 24s shot clock, 5 fouls) profiles.
   - Enable starting a career in U.S. High School (FR/SO/JR/SR), U.S. Prep School, International Youth Academy, Overseas Pro Development, Direct NCAA Recruiting, or NBA Sandbox.
   - Full HS regular season -> State Playoffs -> NCAA recruiting offers / HS transfer / overseas pathways, plus International multi-competition seasons -> Continental/Domestic Playoffs -> Overseas transfers / NBA Draft eligibility / International Hall of Fame legacies.
5. **High School, International, Global Search & Data Coverage UI (`src/pages/HighSchool/`, `src/pages/International/`, `src/pages/DataCoverage/`)**
   - Dedicated High School Hub (All 50 states + D.C. browser, national rankings, school profiles, verified rosters, state playoff brackets).
   - Dedicated International Pro Hub (country/league browser, EuroLeague/ACB/NBL/B.League/CBA/BAL standings, club profiles, transfer market, continental & domestic brackets).
   - Live programmatic Data Coverage & Quality Dashboard (coverage counts, source registry, verification review queue, competition ruleset inspector, custom global world package import/export).
   - Global Search & Cross-League Comparison with level-specific rating contexts (`HS Sim OVR`, `College Sim OVR`, `International Sim OVR`, `NBA Sim OVR`, `Official NBA 2K26 OVR`).
6. **Verification, Documentation & Tests**
   - Expanded `tests/simulation/engine.test.ts` validating global dataset integrity, 100 HS sims, 100 FIBA sims, full HS-to-NCAA and International career lifecycles, and Save v2 -> v3 migration.
   - Full `tsc --noEmit`, `vite build`, and headless Chromium end-to-end visual verification.
