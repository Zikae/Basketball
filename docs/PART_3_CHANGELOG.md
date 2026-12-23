# Court Legacy — Part 3 Changelog

## v3.0.0 — Global Basketball Expansion (Part 3)

### Added
- **Global Provenance & Multi-Context Schema**: Added `DataStatus`, `RosterCompleteness`, `RatingContext`, `TeamEntityType`, `SourceRecord`, `LogoAssetMeta`, `CompetitionRuleset`, `PlayerTeamMembership`, and Save Schema `v3` with lossless migration from v1 and v2 saves.
- **Competition Rulesets Engine**: Added NFHS High School (`4×8m`, 5 fouls), National Prep (`4×8m`, 35s clock), NCAA Division I (`2×20m`, 30s clock), FIBA International Pro (`4×10m`, 24s clock, 5 fouls), and NBA (`4×12m`, 24s clock, 6 fouls) ruleset profiles plus cross-league rating translation helpers.
- **Real U.S. High School Database**: Added all 50 U.S. state athletic associations + Washington, D.C. (`DCSAA`), real high school and prep programs across all 50 states + D.C., and verified 2025–26 boys' varsity players for flagship national programs.
- **Real International Professional Database**: Added multi-region global countries, continental tournaments (2025–26 20-team EuroLeague, EuroCup, BCL, BAL), major domestic leagues (ACB, Betclic ÉLITE, BBL, LBA, BSL, GBL, LKL, ABA, Australia NBL, Japan B.League, China CBA, Korea KBL, Philippines PBA, Canada CEBL, Brazil NBB, Argentina LNB, Mexico LNBP, Puerto Rico BSN), single canonical club IDs across competitions, and verified 2025–26 club rosters.
- **Global Career Pathways**: Enabled starting careers in U.S. High School (FR/SO/JR/SR), U.S. Prep School, International Youth/Pro Development, Direct NCAA Recruiting, or NBA Sandbox, with HS regular seasons, State Playoffs, NCAA recruiting progression, HS transfers, International league + continental seasons, overseas club contract offers, NBA Draft eligibility, and International Hall of Fame retirements.
- **New UI Hubs**: Added `HighSchoolHubPage`, `InternationalHubPage`, `DataCoveragePage` (with live counts, Source Registry, Review Queue, Ruleset Explorer, and Global Mod Package import/export), plus Global Search & Cross-League Comparison.
- **Persistent Part 3 Documentation & Automated Tests**: Added `/docs/PART_3_*.md` suite and expanded `tests/simulation/engine.test.ts` with Part 3 global dataset, multi-ruleset simulation, global career pathway, and save migration tests.

### Preserved
- 100% of Part 1 (362 NCAA D1 schools, 31 conferences, 30 NBA teams, 300 real 2025–26 NBA players, March Madness, NBA Cup, Play-In, Playoffs, Awards, Records, `∞ ATTRIBUTE POINTS`) and Part 2 (Live Game Center, Film Room, Shot Charts, Career Life Hub, Analytics & Sandbox Studio, Save backups).
