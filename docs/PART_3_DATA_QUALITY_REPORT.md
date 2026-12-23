# Part 3 — Data Quality & Verification Audit Report

This document summarizes the automated validation, provenance enforcement, and simulation integrity checks performed for Part 3 of **Court Legacy**.

## 1. Automated Integrity Validation (`src/data/globalDataValidation.ts`)

Running `computeGlobalCoverageSummary(null)` against the production Part 3 datasets yields:

- **Duplicate Canonical IDs Found**: `0` (verified across all 63 High Schools, 365 NCAA D1 programs, 61 International clubs, and 30 NBA franchises).
- **Jurisdiction Completeness**: `51 / 51` U.S. jurisdictions (50 states + D.C.) have both a verified state athletic association record and at least one verified member high school.
- **EuroLeague Expansion Completeness**: `20 / 20` active 2025–26 EuroLeague clubs present under canonical IDs with zero duplicates against domestic leagues.
- **Automated Review Queue (`105` transparent items)**:
  - **53** state directory high schools flagged `ROSTER_UNAVAILABLE` (awaiting verified varsity roster ingestion; simulated depth explicitly labeled).
  - **41** international domestic/regional clubs flagged `ROSTER_UNAVAILABLE` (awaiting verified full-club roster ingestion; simulated depth explicitly labeled).
  - **10** flagship high schools flagged `ROSTER_VERIFIED_PARTIAL_FIELDS` (verified 2025–26 athletes with optional unverified height/weight fields displaying `"Not Listed"` instead of guessed measurements).
  - **1** head coach record (`PARTIALLY_VERIFIED`) surfaced transparently for periodic coaching-change review.

## 2. Anti-Fabrication & Honesty Safeguards

1. **Zero Fabricated NBA 2K Ratings**:
   - Every High School athlete uses `ratingContext: 'HS_SIM_OVR'` with `nba2kMeta: undefined`.
   - Every International pro uses `ratingContext: 'INTL_SIM_OVR'` with `nba2kMeta: undefined`.
   - Every NCAA athlete uses `ratingContext: 'COLLEGE_SIM_OVR'` with `nba2kMeta: undefined`.
   - Only verified NBA players carry `OFFICIAL_NBA_2K26` launch metadata, and cross-league comparisons in the Analytics Hub display calibrated translation guidance alongside each league's native scale.
2. **Zero Fake Real-World Rosters**:
   - Real athletes are strictly stored in `VERIFIED_HS_PLAYERS` (55 athletes) and `VERIFIED_INTL_PLAYERS` (131 athletes) with `dataProvenance: 'verified_real'`.
   - Playable bench depth and `ROSTER_UNAVAILABLE` rosters are generated deterministically with `dataProvenance: 'generated_fictional'` and `dataStatus: 'GENERATED_SIMULATION'` and rendered with explicit badges in every roster table and player profile modal.
3. **Honest Physical Bio Handling**:
   - Where a real high school or international athlete's official height was not published in the verified source snapshot, `heightDisplayOverride: 'Not Listed'` is displayed in UI modals rather than presenting an invented measurement as fact.
4. **Honest Emblem & Logo Fallback**:
   - Every school and international club carries structured `TeamLogoMetadata` (`VERIFIED_OFFICIAL_LOGO`, `GENERATED_MONOCREST`, or `UNAVAILABLE_FALLBACK`) so official school/club branding is never faked with mismatched images; authentic team-colored geometric monocrests render cleanly wherever an official CDN asset is unavailable.

## 3. Automated Simulation & Save-Migration Verification (`tests/simulation/engine.test.ts`)

All **11** automated Node test suites verify:
- Part 1 & Part 2 regression checks (attribute formulas, badge derivation, 100 NCAA games, 100 NBA games, NBA 2K26 rating bounds, recruiting → March Madness → NBA Draft → NBA Finals career loop, Save v1 → v3 lossless migration).
- Part 3 High School dataset integrity (51 jurisdictions, 63 schools, 55 verified players, strict `HS_SIM_OVR` provenance).
- Part 3 International dataset integrity (26 countries, 23 leagues, 61 clubs, 20 EuroLeague clubs, canonical dual-competition Real Madrid check, 131 verified pros, strict `INTL_SIM_OVR` provenance).
- **100 NFHS High School games** (`4×8 min = 160 team minutes + 20/OT`) and **100 FIBA Pro games** (`4×10 min = 200 team minutes + 25/OT`) passing exact point/field-goal/minute conservation and realistic PPG bounds.
- Connected end-to-end pathways:
  - **Path A**: U.S. Prep/High School Senior → State Playoffs → Offseason Offers → NCAA Recruiting.
  - **Path B**: International Pro (Real Madrid in ACB + EuroLeague) → EuroLeague Playoffs → NBA Draft Declaration.
  - **Save v2 → v3 Migration**: Hydrating legacy saves seamlessly with the full High School + International world without corrupting existing career state.
