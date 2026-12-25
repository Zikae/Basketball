# COURT LEGACY — PART 11: UNIFIED BASKETBALL UNIVERSE ARCHITECTURE

This document describes the architecture, data models, cross-mode synchronization contracts, global calendar, 3-tier simulation coordinator, non-destructive save migration, and verification guarantees of **Court Legacy Part 11: The Unified Basketball Universe**.

---

## 1. High-Level System Architecture

Part 11 connects Court Legacy's four previously independent save ecosystems—**MyPLAYER Career** (`CareerState`), **Franchise / GM / Coaching** (`FranchiseState`), **Living Basketball Universe** (`UniverseSaveSlot`), and **Player Pathways** (`PathwayEcosystemState`)—via a thin, explicit **Court Legacy World Kernel** (`src/engine/world/worldKernel.ts`). Existing mode simulation engines (`SIM_ENGINE_VERSION = '2.1.0'`), datasets, and standalone save slots remain intact and fully functional.

```mermaid
flowchart TB
  subgraph UI["Unified User Surfaces"]
    Menu["Main Menu + Unified Universe Setup Wizard"]
    Bar["Connected World Top Bar"]
    Inbox["Unified Inbox & Activity Drawer"]
    Studio["World Integrity & Synchronization Studio"]
  end

  subgraph Kernel["Court Legacy World Kernel (src/engine/world/worldKernel.ts)"]
    ID["Canonical Entity Registry & Resolution"]
    Aff["Dated Affiliations & Global Injuries"]
    Tx["Unified Transaction Service (Atomic Trades)"]
    Ledger["Append-Only Event Ledger & Event Bus"]
    Cal["Global Basketball Calendar"]
    Sim["3-Tier Simulation Coordinator (A / B / C)"]
    Branch["Universe Branching & Snapshot Isolation"]
    Valid["5-Domain World Integrity Validator"]
  end

  subgraph Modes["Attached Mode Ecosystems (Adapters)"]
    Career["MyPLAYER Career (CareerState)"]
    Franchise["Franchise / GM / Coaching (FranchiseState)"]
    Pathway["Player Pathways (PathwayEcosystemState)"]
    Living["Living Universe / FIBA / Women's (UniverseSaveSlot)"]
  end

  subgraph Storage["IndexedDB v6 (CourtLegacyBasketballDB) + JSON Packages"]
    LegacyStores["10 Existing Legacy Stores (Untouched)"]
    WorldStores["4 World Stores: universes, backups, branch_snapshots, migrations"]
  end

  UI --> Kernel
  Kernel <--> Modes
  Kernel --> Storage
```

---

## 2. Canonical Identity & Provenance System

- **Module**: `src/engine/identity/entityRegistry.ts`, `src/engine/identity/identityResolution.ts`, `src/types/world.ts`.
- **Stable Canonical IDs**: Every `PLAYER`, `TEAM`, `COACH`, `AGENT`, `COMPETITION`, `SEASON`, `VENUE`, `DRAFT_CLASS`, `AWARD`, and `RIVALRY` receives a permanent canonical ID (`CanonicalEntityRecord`).
- **Unicode & Diacritic Safety**: Display names strictly preserve diacritics (`Nikola Jokić`, `Luka Dončić`, `Bogdan Bogdanović`), while search and matching use NFC-normalized, diacritic-stripped keys (`normalizeUnicodeName`).
- **Deterministic Generated IDs**: Generated players, coaches, and youth prospects receive repeatable hash-based IDs (`deterministicGeneratedEntityId`) so re-runs and replays stay deterministic.
- **Strict Provenance**: Every entity carries one of `VERIFIED_REAL`, `ESTIMATED_SIMULATION`, `GENERATED_SIMULATION`, `HISTORICAL_RECONSTRUCTED`, `CUSTOM_USER_CREATED`, or `MOD_IMPORTED`. Real-world verification provenance is never inflated or fabricated.
- **Multi-Signal Identity Resolution**: `resolveIncomingEntity` auto-links only on exact external ID match or exact normalized name + birth year + nationality. Ambiguous name collisions are routed to `identityReviewQueue` rather than silently merged. `detectDuplicateEntities` performs non-destructive duplicate auditing.

---

## 3. Entity & Dated Affiliation Model

```mermaid
erDiagram
  CANONICAL_ENTITY ||--o{ DATED_AFFILIATION : holds
  CANONICAL_ENTITY ||--o{ CANONICAL_INJURY : incurs
  CANONICAL_ENTITY ||--o{ WORLD_TRANSACTION : participates_in
  WORLD_BRANCH ||--o{ WORLD_EVENT : appends
  WORLD_BRANCH ||--o{ CALENDAR_EVENT : schedules
  CALENDAR_EVENT ||--o| SIMULATED_GAME_RECORD : executes_once
```

- **Module**: `src/engine/identity/affiliationService.ts`.
- **Multi-Affiliation Support**: A single canonical player can simultaneously hold:
  - `PRIMARY_CLUB` (e.g., NBA team)
  - `NATIONAL_TEAM` (e.g., FIBA Senior National Team)
  - `TWO_WAY_AFFILIATE` / `G_LEAGUE_ASSIGNMENT`
  - `LOAN` / `COACH` / `STAFF`
- **Historical Preservation**: Transfers, trades, call-ups, waivers, and retirements close prior `PRIMARY_CLUB` records by setting `endDate` and `endReason` instead of overwriting or deleting history.

---

## 4. Event Ledger, Event Bus, News, Documentary & Rivalries

```mermaid
sequenceDiagram
  participant Mode as Attached Mode / GM / Player
  participant Tx as WorldTransactionService
  participant Aff as AffiliationService
  participant Ledger as Append-Only EventLedger
  participant Bus as WorldEventBus
  participant Views as News / Inbox / Documentary / Modes

  Mode->>Tx: commitWorldTransaction / commitAtomicTrade
  Tx->>Tx: Validate Authority & Idempotency Key
  Tx->>Aff: Mutate Dated Affiliations (Atomic Rollback on Error)
  Tx->>Ledger: appendWorldEvent(idempotencyKey)
  Ledger->>Bus: Emit Canonical WorldEvent
  Bus->>Views: Update Inbox, News Feed, Rivalry Memory, Attached Modes
```

- **Module**: `src/engine/world/worldEventLedger.ts`.
- Every canonical state change emits a `WorldEvent` with a deterministic `idempotencyKey` preventing duplicate news items, duplicate inbox alerts, or double-processed transactions.
- **Derived Projections**:
  - `buildWorldNewsFeed`: unified headlines across all leagues and modes.
  - `buildCareerDocumentaryChapters`: automatically assembles longitudinal documentary chapters for any player from canonical milestones.
  - `recordRivalryInteraction`: updates shared player-to-player and team-to-team rivalry intensity across Career, Franchise, and International play.

---

## 5. Unified Transaction System & Authority Boundaries

- **Module**: `src/engine/world/worldTransactionService.ts`.
- Supports all 28 canonical movement types (HS enrollment, college commitment/transfer, draft declaration/withdrawal/selection, undrafted signing, G League signing/assignment/call-up, two-way signing/conversion, NBA free agent signing, contract extension, trade, waiver, release, international signing, loan start/end, national team call-up/release, coaching hire/fire/promotion, retirement, Hall of Fame induction).
- **Atomic Multi-Leg Trades**: `commitAtomicTrade` validates every leg before mutating and restores pre-trade snapshots if any leg fails validation.
- **Authority Boundaries**: `validateAuthorityBoundary` enforces mode roles—e.g., a MyPLAYER (`USER_PLAYER`) cannot execute a front-office `TRADE` or `COACH_HIRED`, while `USER_GM` / `USER_COMMISSIONER` / `AI_GM` can.

---

## 6. Global Injury Propagation & Availability Derivation

- **Module**: `src/engine/identity/affiliationService.ts`.
- `recordCanonicalInjury` records one authoritative injury record and syncs it into attached Career, Franchise, and Pathway states.
- `derivePlayerAvailability(world, playerId, competitionId, date)` evaluates injury windows (including `blocksNationalTeam`) so a player injured in a featured NBA game is automatically unavailable for Franchise rotations and FIBA National Team fixtures.
- `processInjuryRecoveries` clears recovered injuries **exactly once** on or after `estimatedRecoveryDate`, removes stale injury objects from attached modes, and emits a single idempotent `PLAYER_RETURNED` event.

---

## 7. Global Calendar & 3-Tier Simulation Coordinator

```mermaid
flowchart LR
  Clock["Global WorldClock (YYYY-MM-DD)"] --> Cal["Global Calendar (Venue Timezones + Conflict Check)"]
  Cal --> TierA["Level A: Featured User Games"]
  Cal --> TierB["Level B: Standard League Games"]
  Cal --> TierC["Level C: Background Global Competitions"]
  TierA --> Reconcile["Score Reconciliation & Competition-Scoped Stat Buckets"]
  TierB --> Reconcile
  TierC --> Reconcile
  Reconcile --> Recovery["Single-Pass Injury Recovery & Event Ledger"]
```

- **Modules**: `src/engine/calendar/globalCalendar.ts`, `src/engine/world/worldSimulationCoordinator.ts`.
- **Canonical Dates**: Strictly `YYYY-MM-DD` strings formatted via UTC-safe `formatCanonicalDateLabel` with venue-aware IANA timezones (`America/New_York`, `America/Los_Angeles`, `Europe/Madrid`, etc.).
- **No Double Execution**: Completed `CalendarEvent` entries are marked `status = 'COMPLETED'` and indexed by `eventId`; re-invoking simulation returns `{ alreadyCompleted: true }` without double-incrementing stats.
- **Competition-Scoped Stats**: Player stats are keyed by `world.competitionStats[playerId][competitionId]`, ensuring NBA regular season, NBA playoffs, NCAA D1, G League, International club, and FIBA National Team stats are never mixed.
- **Batching**: `advanceWorldDaysWithCheckpoints` supports resumable chunked multi-day advancement with deterministic game seeds (`buildDeterministicGameSeed`).

---

## 8. Cross-Mode Integration Matrix

| Mode Pair | Player ID | Team ID | Roster State | Calendar | Transactions | Injuries |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| MyPLAYER <-> Franchise / GM | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE |
| Franchise <-> Coaching | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE |
| Career <-> Pathways (HS/NCAA/G League) | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE |
| Career / Franchise <-> FIBA National Teams | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE | COMPLETE |
| Unified World <-> Living Universe / Women's | COMPLETE | COMPLETE | PARTIAL | COMPLETE | COMPLETE | COMPLETE |

---

## 9. Universe Branching & Snapshot Isolation

```mermaid
gitGraph
  commit id: "2025-10-15 Snapshot v11.0"
  branch what-if-seattle
  checkout what-if-seattle
  commit id: "Trade + Rebrand SEA"
  commit id: "Advance +10d"
  checkout main
  commit id: "Main Timeline Unchanged"
```

- **Module**: `src/engine/world/worldBranchService.ts`.
- Every world pins an immutable `PinnedDataSnapshotManifest` (`simEngineVersion: '2.1.0'`).
- `forkWorldBranch` deep-clones state with explicit `parentBranchId`, `forkDate`, and `rootUniverseId`. Trades, team rebrands (`applyBranchTeamRebrand`), draft picks, and calendar advancement in branch B never mutate branch A. `compareWorldBranches` computes exact date, team membership, and brand diffs.

---

## 10. Non-Destructive Save Migration & IndexedDB v6

```mermaid
flowchart LR
  Legacy["Legacy Save (Career / Franchise / Universe / Pathway)"] --> Backup["Snapshot JSON Backup"]
  Backup --> Validate["Schema & Conflict Inspection"]
  Validate -->|Valid| Attach["Non-Destructive World Attachment"]
  Validate -->|Invalid| Rollback["Clean Rollback (Source Untouched)"]
  Attach --> Ledger["Record WorldMigrationRecord (Idempotent)"]
```

- **Modules**: `src/services/saves/dbSchema.ts`, `src/services/saves/worldSaveManager.ts`, `src/engine/integration/legacySaveMigration.ts`.
- **IndexedDB Schema Upgrade**: Centralized `CourtLegacyBasketballDB` upgraded safely from v5 to v6, preserving all 10 existing legacy object stores and adding 4 new stores (`world_universes`, `world_backups`, `world_branch_snapshots`, `world_migrations`). All 4 legacy save managers share `openCourtLegacyDB()` to prevent `VersionError`.
- **Migration Safety**: Originals are backed up before attachment; repeat migration of the same `sourceType + sourceSlotId` is strictly idempotent; invalid payloads roll back cleanly. Full portable JSON export/import uses `exportFormat: 'court_legacy_unified_world_v1'`.

---

## 11. World Integrity & Synchronization Studio

- **Modules**: `src/engine/world/worldIntegrityValidator.ts`, `src/pages/World/WorldIntegrityStudioPage.tsx`.
- Audits 5 domains: **Identity** (dangling affiliations, duplicate external IDs), **Roster & Affiliations** (multiple active primary clubs), **Calendar & Simulation** (same-day player/team conflicts, score reconciliation), **Transactions & Ledger** (duplicate idempotency keys, double-drafting in a branch), and **Persistence & Provenance** (schema version, pinned snapshot, provenance presence).
- **Safe Repair** (`runSafeWorldRepair`) rebuilds derived indexes, deduplicates idempotency keys, and clears expired injuries without fabricating or overwriting canonical history.

---

## 12. User-Facing Surfaces & Entry Points

- **Main Menu**: `Launch Unified Universe` hero CTA + `Unified Connected Basketball Universes` section (`src/pages/MainMenu/MainMenuPage.tsx`).
- **Universe Setup & Save Attachment Wizard**: 2-step modal supporting all 5 universe profiles (`CONNECTED_UNIVERSE`, `CAREER_FOCUSED`, `FRANCHISE_UNIVERSE`, `HISTORICAL_WHAT_IF`, `CUSTOM_SANDBOX`), optional legacy save attachment as safe copies, and cross-save roster conflict policy (`src/pages/World/UnifiedUniverseSetupModal.tsx`).
- **Connected World Top Bar**: Always displays Universe Name, Active Branch, Canonical World Date, Connection Status, Save Status, instant perspective switchers (`MyPLAYER`, `Franchise / GM`, `Global Hub`, `World Integrity`), `+1 World Day`, and `Inbox` (`src/components/world/ConnectedWorldBar.tsx`).
- **Unified Inbox & Activity Drawer**: Deduplicated decision inbox + canonical world activity feed with category filters (`src/components/world/WorldInboxDrawer.tsx`).
- **World Integrity Studio**: Direct access via the Connected World Bar or `?world_integrity=1` URL query parameter.
