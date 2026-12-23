# Court Legacy — Part 3 Data Sources & Provenance Registry

All real-world datasets in Court Legacy follow a strict provenance hierarchy and carry explicit status tags so verified facts, derived simulation attributes, and generated simulation depth are never conflated.

## Source Hierarchy
1. **Official League / Association / School / Club Sources (`VERIFIED_OFFICIAL`, `VERIFIED_LEAGUE_SOURCE`)**
   - NBA Franchises & Rosters: `https://www.nba.com/teams`
   - NCAA Division I Directory & Conferences: `https://www.ncaa.com/sports/basketball-men/d1`
   - EuroLeague (2025–26 20-Club Roster & Competition Structure): `https://www.euroleaguebasketball.net/euroleague/teams/`
   - Nike EYBL Scholastic / Chipotle Nationals: `https://nikeeyblscholastic.com/`
   - Australian NBL Official League Directory: `https://nbl.com.au/`
   - Japan B.League Official Portal: `https://www.bleague.jp/`
   - Basketball Africa League (BAL): `https://bal.nba.com/`
   - Liga Endesa (ACB Spain): `https://www.acb.com/`
   - Basketball Bundesliga (BBL Germany): `https://www.easycredit-bbl.de/`
   - Lega Basket Serie A (LBA Italy): `https://www.legabasket.it/`
   - LNB Betclic ÉLITE (France): `https://www.lnb.fr/`
   - CEBL (Canada): `https://www.cebl.ca/`
   - NBB (Brazil): `https://lnb.com.br/`
   - NFHS State High School Associations Directory (50 States + D.C.): `https://www.nfhs.org/state-associations/`
2. **Reputable Sports Databases (`VERIFIED_REPUTABLE_SOURCE`)**
   - RealGM International & Basketball Databases: `https://basketball.realgm.com/`
   - Eurobasket / Asia-Basket / Latinbasket: `https://www.eurobasket.com/`
   - MaxPreps Boys Basketball National & State Directories: `https://www.maxpreps.com/`
   - On3 / Sports Illustrated High School Rankings: `https://www.on3.com/` / `https://www.si.com/high-school`
   - BasketNews & Eurohoops: `https://basketnews.com/` / `https://www.eurohoops.net/`
3. **Simulation & Internal Models (`ESTIMATED`, `GENERATED_SIMULATION`, `UNAVAILABLE`)**
   - **48-Attribute Simulation Profiles**: Calibrated internal simulation estimates (`ESTIMATED`), never represented as official NBA 2K ratings for High School, NCAA, or International players.
   - **Supporting Bench Depth & Future Classes**: Deterministically generated simulation players (`GENERATED_SIMULATION`) clearly badged whenever a team's full real-world roster is partial or unavailable.
   - **Simulated Schedules, Box Scores, Standings & Career Awards**: Generated dynamically by the Court Legacy multi-ruleset simulation engine (`SIMULATED`).

## Verification Snapshot
- Part 1 NBA/NCAA Baseline Snapshot: `2025-10-20`
- Part 3 U.S. High School & International Pro Verification Snapshot: `2026-12-22` (2025–26 season cycle)
