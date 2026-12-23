# Court Legacy — Part 6 Implementation Plan & Phase 0 Audit

## 1. Phase 0 Repository Audit Summary
Inspection of Parts 1–5 confirmed a clean, modular React 19 + TypeScript + Vite 6 + Tailwind CSS v4 architecture with zero existing compilation, lint, or test failures (24/24 tests passing across `tests/simulation/engine.test.ts`, `tests/franchise/franchise.test.ts`, and `tests/universe/part5.test.ts`).

| Existing Module (Parts 1–5) | Role in Existing Codebase | Part 6 Reuse & Extension Strategy |
|---|---|---|
| `src/types/basketball.ts` | Canonical `Player`, `PlayerAttributes`, `GameBoxScore`, `CompetitionRulesetId`, `TeamRecord` | **Extend** `CompetitionRulesetId` with `GRASSROOTS_CLUB`, `NCAA_D2`, `NCAA_D3`, `JUCO_NJCAA`, `NAIA_COLLEGE`, `G_LEAGUE_PRO`, `NBA_SUMMER_LEAGUE`, `INTL_ACADEMY`. Zero breaking changes to existing types. |
| `src/engine/rulesets/competitionRulesets.ts` | Single ruleset registry (`COMPETITION_RULESETS`) | **Extend** with all 8 Part 6 rulesets using authentic period lengths, shot clocks, foul limits (incl. 10-foul Summer League), and pace/scoring baselines. |
| `src/engine/simulation/matchEngine.ts` | Single canonical possession-based game simulator (`simulateBasketballGame`) | **Reuse directly** for every Grassroots, Prep, JUCO, D2/D3/NAIA, G League, Summer League, Academy, and Women's Pathway matchup. |
| `src/engine/ratings/overallCalculator.ts` | Canonical `calculateOverallRating` & `evaluateBadges` | **Reuse directly** for all player development updates, origin presets, and generated prospects. |
| `src/engine/universe/playerFactory.ts` | Canonical `UniversePlayer` factory (`createUniversePlayer`) | **Reuse directly** so every Part 6 player obeys the exact same `Player` + `UniversePlayer` schema with one permanent `id`. |
| `src/services/saves/*.ts` | IndexedDB `CourtLegacyBasketballDB` (`DB_VERSION = 4`) + localStorage fallback | **Upgrade safely** to `DB_VERSION = 5`, preserving all existing v1–v4 object stores (`career_saves`, `franchise_saves`, `universe_saves`, etc.) and adding `pathway_saves` + `pathway_backups`. |
| `src/pages/Universe/UniverseHubPage.tsx` & `src/App.tsx` | Living Universe workspace shell & main entry routing | **Extend** with the `Pathways & Development` workspace (`?pathways=1` or sidebar nav + Main Menu direct access) preserving every Part 1–5 flow and unlimited sandbox MyPLAYER upgrades. |

## 2. Core Part 6 Invariants
1. **Single Authoritative Player Identity**: Every player keeps one permanent `playerId` across grassroots clubs, high school, prep, JUCO, college divisions, international academies, G League, Summer League, NBA, WNBA, and retirement.
2. **Strict Statistical Separation**: `CompetitionSeasonStatLine` entries are keyed by `(seasonLabel, competitionId, organizationId, level)`. School stats never mix with club stats; G League and Summer League stats never mix with NBA regular-season stats; combined summaries strictly avoid double counting.
3. **Contract vs. Role Separation**: `ContractStatus` (`TwoWay`, `GLeague`, `TenDay`, `StandardNBA`, `OverseasPro`, `Amateur`, `Waived`, etc.) is tracked separately from tactical `PlayerRoleTag` (`Primary Creator`, `3-and-D Wing`, `Rim Protector`, etc.).
4. **Honest Provenance & Coverage**: Every real organization, club circuit, G League franchise, college program, and generated/fictional entity carries an explicit `DataProvenanceClass` and is inventoried in the Part 6 Data Coverage Registry.
5. **Autonomous Living World**: AI players carry individual goals, transfer/move with explainable weighted reasons, develop along individualized trajectories (early bloomers, late bloomers, specialists, busts), and retire into post-playing staff roles without requiring manual user triggers.
