# Court Legacy — Part 3 Known Limitations & Honest Scope Boundaries

Court Legacy prioritizes **verifiable accuracy and honest labeling** over false claims of complete global coverage.

1. **U.S. High School Coverage Scope**
   - There are over 18,000 U.S. high school boys' varsity basketball programs nationwide. Bundling all 18,000 schools and their live seasonal rosters offline in a browser SPA is neither practical nor verifiable without continuous automated licensing feeds.
   - Instead, Court Legacy provides a **verified national directory spanning all 50 U.S. states + Washington, D.C.** (including every state athletic association, flagship national prep/EYBL Scholastic programs, and real powerhouse public/private programs in every state), with **verified 2025–26 boys' varsity rosters** for flagship programs and explicit `ROSTER_UNAVAILABLE` / `GENERATED_SIMULATION` labeling for directory-listed schools whose full current varsity roster is not verified.
2. **International Professional Coverage Scope**
   - Court Legacy models major Tier A continental tournaments (all 20 clubs of the 2025–26 EuroLeague, plus EuroCup, BCL, and BAL representation) and Tier B flagship domestic leagues across Europe, Asia/Oceania, Africa, and the Americas.
   - Lower-division domestic leagues and non-flagship club rosters are either scoped out or explicitly marked `ROSTER_UNAVAILABLE` / `PARTIALLY_VERIFIED` with clearly labeled `GENERATED_SIMULATION` bench depth so games remain playable without fabricating real athletes.
3. **Player Attributes & Rating Contexts**
   - Official NBA 2K26 launch overalls exist **only** for NBA players in the verified Top-40 snapshot. High School, NCAA, and International player ratings use level-relative simulation contexts (`HS Sim OVR`, `College Sim OVR`, `International Sim OVR`) and are explicitly marked `ESTIMATED`.
   - Cross-league comparisons display contextual projection ranges rather than equating raw stats across different competition tiers.
4. **Logos & Visual Assets**
   - Official ESPN CDN marks are used for NBA and NCAA D1 teams with `object-fit: contain`. For U.S. high schools and international clubs where stable, non-hotlink-blocked official CDN logo URLs are unavailable offline, Court Legacy renders crisp neutral vector crests/monograms in each team's verified official school/club colors and marks `logoStatus: 'FALLBACK_MONOGRAM'`.
5. **Schedules & Postseason Brackets**
   - High school regular-season schedules, state championship brackets, and international domestic/continental fixture calendars are generated using authentic league structures and rulesets and are explicitly labeled `Simulated Schedule`.
