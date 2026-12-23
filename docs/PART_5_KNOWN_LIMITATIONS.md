# Part 5 — Data Provenance & Known Limitations

Court Legacy strictly separates verified real-world/historical data from reconstructed estimates, generated simulation entities, user creations, and third-party mods.

## Provenance Classification Tags

Every entity in the Living Basketball Universe carries one of six explicit provenance classes:
1. **`verified_real_world`** — Real current teams, leagues, conferences, arenas, federations, and verified star roster anchors sourced from official league directories (WNBA.com, NCAA.com, FIBA.basketball, EuroLeagueWomen.basketball).
2. **`historical_verified`** — Real historical franchises, era rulesets (e.g., pre-1979 no 3-point line), real historical season records/awards, and iconic players calibrated to their specific season age/role.
3. **`estimated_reconstructed`** — Simulation ratings (`WNBA_SIM_OVR`, `NCAAW_SIM_OVR`, `FIBA_NT_SIM_OVR`, `HISTORICAL_SIM_OVR`), player tendencies, estimated coaching tendencies, and reconstructed role-player depth where complete official box-level attributes do not exist.
4. **`generated_simulation`** — Procedurally generated bench/depth players, fictional future draft prospects, and generated regional/tournament filler squads clearly marked as simulation entities.
5. **`user_created`** — Custom teams, SVG logos, uniforms, courts, custom players, custom leagues, and custom challenge scenarios authored inside the Creation Studio.
6. **`mod_provided`** — Entities or overrides supplied by an installed JSON Content Pack via the Mod Manager.

## Explicit Limitations & Boundaries

- **Simulation Ratings Are Not Official 2K Ratings**: WNBA, NCAA Women's, FIBA National Team, EuroLeague Women, and Historical Era overall ratings are internal Court Legacy simulation ratings (`WNBA_SIM_OVR`, `NCAAW_SIM_OVR`, `FIBA_NT_SIM_OVR`, `HISTORICAL_SIM_OVR`) calibrated to each league's ruleset and peer pool—never presented as official NBA 2K ratings.
- **NCAA Women's D1 Breadth vs Depth**: Flagship programs include curated real roster anchors plus generated depth players to reach full 12-player playable rotations; the Coverage summary transparently reports exact verified vs generated counts rather than claiming 360+ complete verified real rosters.
- **Historical Era Depth**: Curated eras (1976–77, 1985–86, 1995–96, 2003–04, 2015–16) include iconic real franchises and season-calibrated star rotations supplemented by era-authentic reconstructed depth players so full seasons and What-If branches simulate smoothly client-side.
- **FIBA Eligibility Simplification**: National team eligibility enforces single-naturalized-player roster rules (`NATURALIZED_SLOT`), citizenship eligibility, and non-overlapping club/national-team calendar windows; edge-case FIBA Secretary General special exemptions are modeled via documented eligibility flags rather than legal arbitration.
- **Client-Side Persistence Only**: All multi-universe saves, Creation Studio designs, Content Pack mods, Challenge runs, and Coaching Careers are stored locally in browser IndexedDB (`CourtLegacyBasketballDB` v4) with JSON export/import backups and no external server dependency.
