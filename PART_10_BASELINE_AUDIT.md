# Court Legacy — Part 10 Baseline Audit Report

**Audit Date:** 2026-12-24  
**Pre-Part 10 Engine & Save Snapshot:**
- `SIM_ENGINE_VERSION`: `'2.1.0'`
- `CURRENT_SAVE_VERSION`: `3`
- IndexedDB: `CourtLegacyBasketballDB` v5 (10 object stores)
- Existing Tests: **60 / 60 passing** across 8 test suites (`tests/franchise`, `tests/highSchool`, `tests/part7`, `tests/pathways`, `tests/simulation`, `tests/universe`)
- Typecheck (`tsc --noEmit`): 0 errors
- Production Build (`vite build`): Passes (`dist/assets/index-*.js`)

---

## 1. Root Cause Analysis of Critical Pre-Part 10 Defects

### A. Cross-Year Draft Leakage & 2028 Combine Bug (`src/engine/drafting/draftEngine.ts` + `src/engine/season-management/careerManager.ts`)
1. **Unfiltered Global Prospect Sweep (`draftEngine.ts:114–119`)**:
   ```ts
   const ncaaPlayers = Object.values(state.players).filter(
     (p) =>
       p.league === 'NCAA' &&
       !p.isUser &&
       (p.classYear === 'SR' || p.overall >= 76 || p.dataProvenance === 'verified_real'),
   );
   ```
   Every time `initializeNBADraft()` ran, it pulled *every* `league === 'NCAA'` player with `dataProvenance === 'verified_real'` or `overall >= 76` regardless of draft year, birth cohort, eligibility, or prior draft history.
2. **No Annual Cohort Graduation for Earlier Draft Classes (`careerManager.ts:2080–2126`)**:
   When a user began in High School (`2025–26`) or played multiple college seasons before entering the 2028 Draft, `startNextSeason()` incremented `classYear` (`FR -> SO -> JR -> SR`) on verified 2025–26 stars (such as **AJ Dybantsa** at BYU, **Darryn Peterson** at Kansas, **Cameron Boozer** at Duke) without running the 2026/2027 NBA Draft cohorts. As a result, 2026 prospects stayed in `league === 'NCAA'` and leaked directly into the **2028 NBA Combine and Draft Pool**.
3. **No Canonical Annual Draft Class Registry**:
   There were zero structured historical draft classes (2021–2025), no separation between `HISTORICAL_FINAL`, `CURRENT_ACTIVE`, `FUTURE_PROJECTED`, and `SIMULATED_ALTERNATE` classes, and no eligibility metadata (`firstEligibleDraftYear`, `draftEligibilityStatus`, `declaredDraftYear`, `withdrawnDraftYears`, `draftedYear`).
4. **No International Prospect Integration in Draft Pool**:
   `initializeNBADraft()` only filtered `p.league === 'NCAA'`; international prospects were excluded unless the user declared via a separate helper.

### B. Guaranteed NBA Placement / Forced Undrafted Two-Way (`src/engine/drafting/draftEngine.ts:249–276`)
- Even when a declared MyPLAYER fell outside picks 1–60, `advanceNBADraftPicks()` immediately force-inserted them onto `draft.lotteryOrder[0]` with a guaranteed 2-year $1.8M NBA Two-Way contract (`user.league = 'NBA'`).
- There was no real undrafted status, no selective Combine invitation gate (every declared user got an automatic Combine button), no team-specific draft boards beyond a flat `+2.5` positional need bump, no strength-of-competition adjustment for small schools, no private workouts, and no post-draft G League / Summer League / Training Camp / International offer decision screen.

### C. Unrestricted Free Rating Editor & Missing Physical Build Ceilings (`MyPlayerPage.tsx`, `careerManager.ts`, `SettingsAndDataPage.tsx`)
- `upgradeMyPlayerAttribute()` and `setAllMyPlayerAttributes()` allowed any player in any career to set any of the 49 attributes to 99 (or 120 via Overdrive) at zero cost.
- `overdriveAttributes` could be toggled on at any time from Settings or MyPLAYER without a creation-time Standard vs Cheat/Sandbox lock.
- `overall.ts` computed `getPhysicalModifiers()` (height/wingspan/weight adjustments for rebounding/rim defense/agility), but imposed **zero physical build ceilings** on attributes (a 5'11" guard with average vertical could freely set 99 Driving Dunk in a normal career).

### D. Shallow Personality, Derived-Only Tendencies & Light Weekly Training
- **Personality**: `CareerLifeState` stored only a single `PersonalityArchetype` string (`'Competitor' | 'Showman' | 'Team-First' | 'Quiet Professional' | 'Leader'`) and 3 numeric meters (`confidence`, `morale`, `coachTrust`), not a multi-dimensional customizable profile with gameplay/training/role-conflict consequences.
- **Tendencies**: `playerIdentity.ts` already computed `SimPlayerTendencies` consumed by `matchEngine.ts`, but those tendencies were derived purely from attributes + role — users could not customize offensive/defensive/situational tendencies, and identical-attribute players behaved identically.
- **Development**: `careerLifeEngine.ts` offered 8 generic weekly activities (3 actions/week) with instant flat boosts rather than a workload-budgeted training calendar, multi-category drill library, drill telemetry, fatigue/recovery trade-offs, specialist coaching staff, skill plateaus, offseason blocks, or multi-season AI player development (`startNextSeason()` only bumped AI `overall` by a flat `+2 / 0 / -1 / -2` without updating attributes or tendencies).

---

## 2. Pre-Part 10 Inventory Snapshot
- **Verified 2025–26 College Stars (`VERIFIED_COLLEGE_STARS`)**: 36 real players (including `AJ Dybantsa`, `Cameron Boozer`, `Cayden Boozer`, `Darryn Peterson`, `Caleb Wilson`, `Nate Ament`, `Koa Peat`, `Mikel Brown Jr.`, `Darius Acuff Jr.`, `Braden Smith`, `JT Toppin`, etc.) — **0 of 36** previously carried explicit `firstEligibleDraftYear` or `draftEligibilityStatus` metadata.
- **Verified 2025–26 High School Players**: 282 real players across 35 programs (231 schools total across 51 jurisdictions).
- **Verified 2025–26 International Players**: 131 real players across 20 clubs (61 clubs total).
- **Verified 2025–26 NBA Players**: 300 real players across 30 franchises, with `HISTORICAL_2025_26_AVAILABILITY` tracking Lillard, Haliburton, and Irving.
- **Save Version**: `CURRENT_SAVE_VERSION = 3`; legacy saves lack `careerMode`, `personalityProfile`, `tendencyProfile`, `developmentProfile`, `draftClassRegistry`, and `athleticAnomaly`.
