# Part 4 — Known Limitations & Data Honesty Disclosures

Court Legacy strictly separates verified real-world data from simulation approximations and generated content:

1. **NBA Salary Cap & CBA Model (`2025–26 Approximated CBA Ruleset`)**:
   - Uses realistic 2025–26 cap thresholds ($154.6M salary cap, $187.9M luxury tax, $195.9M first apron, $207.8M second apron) and standard salary-matching trade bands (125% + $250k or strict 100% apron rule).
   - Individual player contracts without officially verified multi-year tables are explicitly marked `isEstimated: true` and calibrated to player overall, age, and experience. A toggleable **Relaxed / Sandbox Cap** mode is available alongside **Strict Cap Mode**.
2. **Staff, Scouts & Medical Personnel**:
   - Real NBA head coaches (from `nba/teams.ts`), NCAA head coaches (from `college/schools.ts`), and verified International/High School head coaches are preserved where sourced.
   - Assistant coaches, scouts, analytics directors, and medical/performance personnel are clearly labeled `GENERATED_SIMULATION` fictional staff unless sourced.
3. **Finances, Attendance, Sponsorships & Facilities**:
   - All financial figures (ticket revenue, sponsorships, merchandise, operating expenses, facility upgrade costs) are explicitly labeled as **Estimated Simulation Business Model** figures—never presented as audited real-world team accounting.
4. **College NIL & Roster Rules**:
   - College Program Manager uses a 2025–26 scholarship/roster-limit framework (up to 15 roster scholarships) and clearly labels all simulated NIL collective allocations and recruiting deals as fictional alternate-universe simulation data.
5. **International Club Rules & Promotion/Relegation**:
   - Domestic registration limits, foreign-player quotas, buyout clauses, and promotion/relegation flags reflect real league structures where verified (e.g., Liga ACB, LNB Pro A, BBL, Serie A LBA, EuroLeague, NBL) and are labeled `Simplified League Ruleset` where full federation bylaws are approximated.
6. **Historical Era Mode**:
   - Historical starts preserve the canonical 2025–26 database while applying authentic era ruleset presets (e.g., Pace/3PT era modifiers and simplified historical cap baseline) and clearly label generated future draft classes as simulated alternate history.
