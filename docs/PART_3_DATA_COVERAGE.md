# Part 3 — Global Data Coverage Report (2025–26 Cycle)

This report is generated from programmatic coverage validation (`src/data/globalDataValidation.ts` → `computeGlobalCoverageSummary`) and matches the live **Data Coverage Audit** dashboard in-app.

## Executive Coverage Matrix

| Basketball Ecosystem | Canonical Entities | Geographic / League Coverage | Verified Real Rosters | Verified Real Players | Unverified / `ROSTER_UNAVAILABLE` | Rating Context |
| --- | ---: | --- | ---: | ---: | ---: | --- |
| **U.S. High School & Prep** | **63** real schools | **51 / 51** U.S. jurisdictions (all 50 states + Washington, D.C., 51 state athletic associations) | **10** flagship programs (`ROSTER_VERIFIED_PARTIAL_FIELDS`) | **55** verified 2025–26 varsity athletes | **53** state directory schools (`ROSTER_UNAVAILABLE` — simulated depth clearly labeled `GENERATED_SIMULATION`) | `HS_SIM_OVR` (30–99 HS scale) |
| **NCAA Men's Division I** | **365** programs | **31** active D1 conferences | Calibrated college rosters | Generated/calibrated collegiate athletes | Clearly badged as simulation roster data | `COLLEGE_SIM_OVR` |
| **International Pro Clubs** | **61** canonical clubs (**29** competing in both domestic + continental competitions) | **26** countries across Europe, Asia-Pacific, Africa & Americas · **23** verified leagues | **20** flagship clubs (`COMPLETE_VERIFIED` / `ROSTER_VERIFIED_PARTIAL_FIELDS`) | **131** verified 2025–26 international pro players | **41** international clubs (`ROSTER_UNAVAILABLE` — simulated depth clearly labeled `GENERATED_SIMULATION`) | `INTL_SIM_OVR` (35–99 FIBA pro scale) |
| **NBA Franchises** | **30** franchises | Eastern & Western Conferences (6 divisions + NBA Cup) | **30** verified franchises | **300** real 2025–26 NBA players | Top-40 launch ratings `OFFICIAL_NBA_2K26`; remaining players calibrated estimates | `OFFICIAL_NBA_2K26` / `NBA_SIM_OVR` |

## High School State Association Coverage (51 / 51 Jurisdictions)

Every single U.S. state plus Washington, D.C. is represented by its real governing high school athletic association (e.g., CIF, FHSAA, UIL, IHSAA, NYSPHSAA, OHSAA, GHSA, PIAA, VHSL, NCHSAA, WIAA, MSHSL, AIA, UHSAA, DCSAA, etc.) and at least one verified real member school:

- **Flagship National / EYBL Scholastic / Prep Programs with Verified 2025–26 Varsity Players (10 programs, 55 real players)**:
  1. Sierra Canyon School (Chatsworth, CA)
  2. Montverde Academy (Montverde, FL)
  3. IMG Academy (Bradenton, FL)
  4. Paul VI Catholic High School (Chantilly, VA)
  5. Columbus High School (Miami, FL)
  6. Link Academy (Branson, MO)
  7. Oak Hill Academy (Mouth of Wilson, VA)
  8. Long Island Lutheran High School (Brookville, NY)
  9. Dynamic Prep (Irving, TX)
  10. Prolific Prep (Napa, CA)
- **All Remaining 53 State Directory Schools**:
  - Real high schools with verified cities, state codes, classifications, mascots, and governing associations across all 50 states + D.C.
  - Explicitly marked `ROSTER_UNAVAILABLE` so their playable varsity rosters are openly flagged as `GENERATED_SIMULATION` depth rather than fabricated real teenagers.

## International Professional Coverage (26 Countries · 23 Leagues · 61 Canonical Clubs)

- **Tier A Continental Competitions**:
  - **2025–26 Expanded EuroLeague**: All **20** real member clubs (Olympiacos, Real Madrid, Panathinaikos, Fenerbahçe Beko, AS Monaco, FC Barcelona, Anadolu Efes, Crvena Zvezda, Partizan Mozzart Bet, Žalgiris Kaunas, Maccabi Playtika Tel Aviv, Olimpia Milano, Virtus Segafredo Bologna, FC Bayern Munich, Baskonia, Paris Basketball, LDLC ASVEL, Valencia Basket, Hapoel Tel Aviv, Dubai Basketball).
  - **BKT EuroCup**, **FIBA Basketball Champions League (BCL)**, and **Basketball Africa League (BAL)**.
- **Tier B & Regional Domestic Leagues**:
  - Europe: Liga Endesa (ACB), Betclic ÉLITE (LNB Pro A), easyCredit BBL, Lega Basket Serie A (LBA), Basketbol Süper Ligi (BSL), Greek Basket League (GBL), ABA League, LKL Lithuania, Israeli Winner League.
  - Asia-Pacific: NBL Australia/New Zealand, B.League Japan, Chinese Basketball Association (CBA), Korean Basketball League (KBL), Philippine Basketball Association (PBA).
  - Americas: CEBL Canada, NBB Brazil, La Liga Nacional (LNB Argentina), LNBP Mexico, BSN Puerto Rico.
- **Canonical Multi-Competition Club Architecture**:
  - **29** clubs simultaneously carry a `domesticLeagueId` and one or more `continentalLeagueIds` under a single canonical club ID (e.g., `club_real_madrid_es` competes in both `acb_spain` and `euroleague`), maintaining separate `domesticRecord` and `continentalRecord` standings with zero duplicate club records.

## Competition Ruleset Coverage

| Ruleset ID | Competition | Format | Game Clock | Team Minutes (Reg) | Shot Clock | Foul-Out |
| --- | --- | --- | --- | ---: | ---: | ---: |
| `HS_NFHS` | U.S. High School & Prep | 4 Quarters × 8 min (4 min OT) | 32 min | 160 min (+20/OT) | 35s (state-variable) | 5 fouls |
| `NCAA_D1` | NCAA Men's Division I | 2 Halves × 20 min (5 min OT) | 40 min | 200 min (+25/OT) | 30s | 5 fouls |
| `FIBA_PRO` | International Pro / EuroLeague | 4 Quarters × 10 min (5 min OT) | 40 min | 200 min (+25/OT) | 24s | 5 fouls |
| `NBA_PRO` | NBA | 4 Quarters × 12 min (5 min OT) | 48 min | 240 min (+25/OT) | 24s | 6 fouls |
