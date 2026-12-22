# Court Legacy — NCAA Division I & NBA MyPLAYER Basketball Career Simulator

A complete, browser-based basketball career simulation engine spanning **all 362 active NCAA Division I men's basketball schools (31 conferences)** and **all 30 NBA franchises (300 real 2025–26 players with NBA 2K26 launch rating provenance)**—from high school recruiting through March Madness, the NBA Draft, NBA Cup, All-Star Weekend, Best-of-7 Playoffs, Free Agency, and the Hall of Fame.

## Features

- **MyPlayer Creator & Infinite Attribute Upgrades (`∞ ATTRIBUTE POINTS`)**: Customize 48 attributes across 7 categories with zero cost deduction, optional Overdrive cap (>99 up to 120), 30 position archetypes, 38 dynamic skill badges, instant position-weighted OVR recalculation, and live active NBA player comparisons.
- **Complete NCAA Division I Ecosystem (2025–26)**: All 362 active D1 programs across all 31 active D1 conferences, 4-tier scholarship recruiting + Sandbox direct school picker, Transfer Portal, all 31 Conference Tournaments, and a full 68-team March Madness bracket (First Four, 4 regions, Final Four, National Championship).
- **Complete NBA Ecosystem (2025–26)**: All 30 NBA franchises in exact divisional alignment, 82-game schedule, NBA Cup group play + knockout bracket, All-Star Weekend (All-Star Game, 3-Point Contest, Dunk Contest), Play-In Tournament, 16-team Best-of-7 Playoffs & Finals, AI + user trade requests, Free Agency, Records Book, and Hall of Fame Legacy Score.
- **Possession-Based Simulation Engine**: Decoupled NCAA (40-minute, 5-foul) and NBA (48-minute, 6-foul) match engine verifying exact box-score arithmetic invariants on every game.
- **Transparent Data Provenance**: Dedicated in-game **Data Sources & Provenance** screen clearly separating verified real-world data, calibrated simulation estimates, procedurally generated college teammates, and dynamically simulated statistics.
- **100% Local Persistence**: Multi-slot IndexedDB saves (with automatic localStorage fallback) plus JSON save export/import—no external backend required.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Scripts

- `npm run dev` — Start Vite development server on port 3000
- `npm run build` — Production static build (`dist/`)
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
- `npx tsx --test tests/simulation/engine.test.ts` — Run unit & end-to-end simulation engine tests