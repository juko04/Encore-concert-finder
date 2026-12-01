# AI Operational Handoff

Use this file **only** for the active operational handoff between contributors and AI agents.
Durable architecture records belong in [`docs/architecture/`](docs/architecture/), historical phases belong in [`docs/phases/completed/`](docs/phases/completed/), and active phase specifications live in [`docs/phases/active/`](docs/phases/active/).

---

## Current Status & Location

- **Current Milestone:** **Encore V2 UI Migration & Production Foundation (Homepage Discovery, Calendar View, Opener Search, Card Hardening)**.
- **Active Branch:** `feat/festival-groups-affinity-locations` (PR #22, stacked on `fix/ui-discover-auth-v2` / PR #21). Nothing merged.
- **Current Status:** Integrated and verified locally 2026-11-25 across unit, PostgreSQL integration, production build, Playwright E2E, and headless Chromium live UI checks. Ready for PR #22 CI verification and independent review.

### Latest (2026-12-01, branch `claude/brave-mccarthy-rckxia`, demo quick wins)

- **Demo/production URL is https://encore-concert-finder-xz6o.vercel.app only.** The duplicate Vercel project `encore-concert-finder` had no env vars (empty homepage) and is being deleted by the owner.
- Audit: `docs/project/demo-readiness-audit-2026-12-01.md` (status table at the end).
- Changes: per-request `cache()` on `getAuthenticatedUser`; match-score price explanations use `formatOwnPrice` ($55.30, not $55.3); light theme colour/manifest/body background; search box and custom date inputs labelled; nested `<main>` on /search replaced by a labelled section.
- Verified: format, lint, typecheck PASS; `npm test` 150 files / 1,744 tests PASS; build PASS; axe on locally built /search: only colour-contrast remains (A1, not in this batch). Not run: `test:e2e`, `test:integration` (no local Supabase in this environment).
- Group 3 (same branch, PR #31): colour contrast on light pages (A1), branded 404/error pages (U7), page titles + Open Graph (U6), guest match-score prompt and hidden empty age policy on concert pages (U4). Verified: format, lint, typecheck PASS; `npm test` 150 files / 1,748 tests PASS; build PASS; axe clean on locally built main pages; `/no-such-page` returns 404 with the branded page.
- PR #31 merged by owner request (b6064ac); production verified on https://encore-concert-finder-xz6o.vercel.app (no contrast violations on home, search, concert page).
- Follow-up (owner asked to fix and ship): concert tab title uses the same headliner rule as the page; "Timezone: …" line removed from the concert page; greyed-out guest buttons (`GuestGate`) get an accessible name.

### Latest (2026-12-01, PR #24 merged; PR #25 `feat/ux-polish` merged with `main`)

- PR #24 merged to `main` (8c3d4fc). PR #25 merged with current `main`: kept main's concert page redesign and ScoreTiles, ported #25's MatchScore ring, guest gates, ticket button text, heart and stretched-link cards; fixed city-only homes getting an empty "Near" row and the shared watchlist store ignoring storage written while nothing was mounted.
- **Hosted database:** the official_url backfill was applied to the hosted Supabase project via the connector on 2026-12-01 (343 of 1,416 shows filled, 343 evidence rows, none without evidence). Recorded as version `20261201175913`; the file was renamed to match. Local databases that ran it as `20261127010000` will run it again as a no-op.
- Local unit tests under Node 26 need `NODE_OPTIONS=--no-experimental-webstorage` (Node's own localStorage hides jsdom's); CI is unaffected.

### Latest (2026-11-26, branch `feat/ux-polish`, third pass, uncommitted)

- **Heart on every card** (`components/index/SaveHeartButton.tsx`): top-right on home cards (outside the card link), search grid and list rows; fills pink with a short pop on save; greyed out with sign-in pop-out for visitors. `useWatchlist` is now one shared store (`useSyncExternalStore` + localStorage + cross-tab `storage` event); before, each component kept its own copy and could overwrite other components' saves.
- **Distance scoring by travel band** (`lib/recommendation/factors/distance.ts`): inside radius 100 -> 80 with a step down at the edge, just outside 72 -> 40, day trip (150 mi) 40 -> 25, road trip (400 mi) 25 -> 10, flight 10 -> 5; favorites keep the same bands with higher scores. `tests/e2e/discover.spec.ts` (Nearby preset: a local show beats a favorite just past the radius) caught two earlier, too-generous curves. Card reason lines now name the band instead of calling any score >= 70 "Close to home". Explanations say "Just outside your radius", "Day trip", "Road trip", "likely a flight". Home rows other than "Picked for you" are still limited to the radius (decision 6), so day-trip shows rank higher only in Picked for you and Best match sorting.
- Verified: format, lint, typecheck PASS; `npm test` 140 files / 1,668 tests PASS; build PASS; `test:integration` 25 files / 170 tests PASS; `test:e2e` (PORT=3005) 16 passed / 1 skipped (Spotify). Browser (guest): hearts sit top-right on home cards, no console errors after a clean load. Signed-in heart click covered by unit tests, not clicked in the browser.

### Latest (2026-11-26, branch `feat/ux-polish`, second pass, uncommitted)

- **Ticket links go to the venue's own page, not Google.** `events.official_url` (was always null) now holds the show's page on the venue/promoter site: set on create and fill-if-empty on merge, with `event_field_evidence` (`lib/events/official-url.ts`, coordinator, `field-merge.ts` step 7b). Migration `20261201175913_backfill_event_official_urls.sql` (was `20261127010000`) (applied locally, no reset) filled 451 events with evidence rows; 0 upcoming shows now lack both a ticket link and an event page. Link order: ticket URL, event page, venue website, web search only as a last resort. Cards show "Venue page ↗" when only the event page exists. `venues.website` is still 0/256, so the venue-homepage fallback (e.g. z2ent.com/venues-we-book/fox-theatre) needs curated URLs.
- **Match score is one compact element** (`components/index/MatchScore.tsx`): a ring split by the points from artist/distance/price plus "72% match"; hover or click opens the per-factor points and a link to Preferences. Replaces the detail-page breakdown, its toggle and size measuring, and the badges on cards, list rows and home cards (home cards place it beside the card link, since a button cannot sit inside a link).
- **Dropdowns use a site-styled menu** (`components/ui/Select.tsx`, on `@base-ui/react@1.9.0`): same keyboard, type-ahead and screen-reader behaviour as native selects. Used in search filters and sort, the feed sort and the taste-profile level pickers. The legacy dark `/discover` page keeps native selects (dark theme, not yet ported).
- Skills installed to `.claude/skills/` (Emil Kowalski UI/motion skills, GSAP skills). Motion uses CSS only (150 ms strong ease-out, scale from 0.97, reduced-motion respected); GSAP not used.
- Verified: format, lint, typecheck PASS; `npm test` 138 files / 1,657 tests PASS; build PASS; `test:integration` 25 files / 170 tests PASS; `test:e2e` (PORT=3005) 16 passed / 1 skipped (Spotify). Browser: price dropdown and the Velvet Elk ticket link checked as a guest; the match popover was not checked signed in (covered by unit tests). e2e rewrote `docs/screenshots/*.png` again.
- Next action: owner review; then commit and open a PR. Do NOT merge autonomously.

### Latest (2026-11-26, branch `feat/ux-polish`, off `fix/detail-breakdown-venue-link`, uncommitted)

- UX pass from a guest walkthrough: home rows and `/search` default to the viewer's area (saved radius, else 60 mi for guests; "Anywhere" toggle), one card per show across home rows, lineup scraps cleaned (parsers + read-time cleanup; fixed a 4-act bill losing its headliner to the festival rule), past shows removed from "More upcoming at <venue>", visitor-only buttons greyed out with a sign-in pop-out (`GuestGate`), detail page cleanup (no timezone/coordinates rows, "Get tickets · $X", "Know before you go", Back returns to the previous page), search filters simplified (one price control, venues grouped by city, active-filter chips, phone bottom sheet), header shows the city on phones, genre badges name up to two genres instead of "Mixed", prices always show two decimals, "Free" label.
- Verified: format, lint, typecheck PASS; `npm test` 136 files / 1,647 tests PASS; `npm run build` PASS; `test:integration` 25 files / 170 tests PASS; `test:e2e` 15 passed / 1 skipped (Spotify) on a fresh server at PORT=3005 after fixing one smoke-test ambiguity. Note: a stale `next-server` from 2026-11-25 holds port 3000; e2e reuses it and fails if `.next` was rebuilt, so use another PORT or restart it.
- Follow-ups: `docs/project/non-blocking-debt.md` section 5 (junk lineup rows stay in the DB until re-ingest; venue-alias duplicates).
- Next action: owner review; then commit and open a PR. Do NOT merge autonomously.

### Latest (2026-11-30, branch `feat/festival-titles-and-saved-prices`, stacked on `feat/demo-speed-and-fixes` / PR #29)

- **Festival titles:** a festival with fewer than six artists was titled by its first artist. Festival kinds are now titled by name, with the lineup underneath (`lib/events/lineup.ts`).
- **Saved ticket prices:** "Enter ticket price" on shows with no listed price (home, search, calendar, saved, concert page) for signed-in users; see `docs/decisions/index.md`.
- **Migration NOT applied to the hosted database:** `supabase/migrations/20261130000000_create_user_event_prices.sql`. Until it is applied, price entry stays hidden (loading saved prices fails soft).
- **Known limits:** database price filters and sorting ignore saved prices; other cards' match scores update on the next page load; a price saved on a collapsed multi-day festival card belongs to its first day.
- **Verified locally:** `format:check`, `lint`, `typecheck`, `npm test`, `npm run build` PASS; price controls checked in headless Chrome with sample events (signed-out, so a real save was not exercised); `index-flow` and `smoke` Playwright specs PASS with placeholder Supabase settings. Integration tests (including the new access-rule test) run in CI only.
- **Next action:** independent review; merge PR #29 first; do NOT merge autonomously.

### Latest (2026-11-30, branch `feat/demo-speed-and-fixes`, from `main` after PR #28)

- **Demo fixes (owner-approved plan):** concert page related shows are upcoming only (venue-local today, no cancelled); calendar loads each month on demand (`/api/catalog/calendar`) and its heart/bell work; Saved loads saved ids directly (`/api/catalog/events`) instead of the first 300 shows; saved shows are no longer wiped by the development double-mount; "Picked for you" is the first home row; whole card/list row opens the show; score factors the viewer has not set up are left out (see `docs/decisions/index.md`), with "Set location" / "Set budget" actions; b2b billings split into two artists (`lib/events/back-to-back.ts`); the background Spotify refresh is registered with `after()` for serverless hosts.
- **Not applied to any database:** run `npx vite-node --config vitest.config.ts scripts/split-back-to-back-artists.ts` (preview), then add `--apply` (hosted databases also need `ENCORE_PROD_PROJECT_REF` and `--allow-production-write`). Existing combined artists keep any preferences saved on them.
- **Overlap:** PRs #24 and #25 touch some of the same concert page, card and score tile files; expect conflicts.
- **Navigation speed (no schema, scoring or dependency changes):** `loading.tsx` placeholders for `/` (in the `app/(home)` route group so other routes keep their HTTP redirect and 404 statuses), `/search`, `/calendar`, `/saved`, `/concerts/[id]`, `/profile`, `/preferences`; 30 s client page reuse (`staleTimes.dynamic`); event hydration batches and event-detail/concert-page lookups run concurrently; Spotify top artists are served from the stored snapshot while a shared sync refreshes in the background (only a first-ever sync blocks); middleware refreshes sessions with `getSession()` (pages still verify with `getUser()`); `npm run demo` builds and serves in production mode with the reviews demo on.
- **Behavior to review:** an unknown concert id now streams the not-found page with HTTP 200 (because of `loading.tsx`); a page revisited within 30 s can show data up to 30 s old.
- **Verified:** `format:check`, `lint`, `typecheck`, `npm test`, `npm run build` PASS; timings and click-through in headless Chrome against a synthetic Supabase stand-in with 25 ms per request. NOT run: integration tests, Playwright E2E, real database, real sign-in or Spotify.
- **Next action:** run on the real local database, independent review; do NOT merge autonomously.

### Latest (2026-11-30, branch `feature/reviews-demo`, from `main` after PR #27)

- **Reviews DEMO preview (sample data only, not a live feature):** `/reviews` hub (venues/artists tabs, option A) links to profile pages `/reviews/venues/[slug]` and `/reviews/artists/[slug]` (option C); `/reviews/journal` is the "My journal" tab (option B; entries added there live only in React state and are labeled "not saved"). A persistent amber DEMO banner sits on every `/reviews` page, and concert pages gain "Sample data" rating chips, "What attendees say", "Know the artist" and "Plan your night" sections when the headliner/venue name matches a fixture (otherwise an honest "No reviews yet" state).
- **Invariant 12:** all content comes from invented fixtures in `lib/reviews-demo/data.ts`; nothing reads or writes live tables. `lib/reviews-demo/guard.ts` gates it with `NEXT_PUBLIC_ENABLE_REVIEWS_DEMO`: on by default in `next dev`, off in production/test unless set to `true` (routes then `notFound()`, header link and concert sections are hidden). Firsthand-review product decisions (visibility model, post-demo backlog item 7) are unchanged and still open.
- **Fixture names:** venues The Church Nightclub, Ogden Theatre, Bluebird Theater, Fox Theatre (Boulder); artists Ely Oaks, Hania Rani, The Cure, Denver Jazz Collective. The concert-card review variant (chips/quote strip/three-part row) is not chosen or built yet.
- **Verified locally:** `format:check`, `lint`, `typecheck`, `npm test` (135 files, 1646 tests PASS), `npm run build` (with the flag on) PASS; visual check via static render in headless Chrome. Integration and Playwright E2E not run.
- **Next action:** independent review; do NOT merge autonomously. Remove or replace the demo layer before any real reviews feature ships.

### Latest (2026-11-29, branch `fix/detail-breakdown-venue-link`, PR #24, merged with `main`)

- Concert detail: the score tiles (from the redesign below) now show each factor's weight and points plus the sum that makes the match % (`ScoreTiles`, `factorPoints`). Ticket button falls back to venue website → public source event page → venue web search when no ticket URL exists (`lib/events/venue-link.ts`). `CanonicalEventDetail.venue.website` added. The PR's earlier measured inline breakdown + toggle was dropped in favor of the redesign's always-visible tiles.
- Limits: 0/256 local venues have `website`; `event_sources` is service-role only, so anon/user reads get no source URLs and most no-ticket shows fall to the search link. Proper fix: persist venue-scraped event pages as `events.official_url` at ingestion (not done). Duplicate seen: The Floozies 2026-12-04 at "Fox Theatre" (z2ent) vs "Fox Theatre & Cafe" (TM).

### Latest (2026-11-29, branch `feature/concert-page-redesign`, from `main`)

- **Concert detail page redesign (UI only, no data/scoring/DB changes):** date/venue/price now sit beside a short headliner name (below it, same fonts, for names over 14 chars); the "View Factor Breakdown" drawer is replaced by always-visible color-scored tiles (`components/index/ScoreTiles.tsx`, red 0 / orange 50 / green 100, verdict word, overall-match dot on the 0-100 bar) that fill the hero's remaining height down to the Venue & Logistics card; Venue & Logistics moved under the ticket/watchlist/alert buttons; Decision Guide and the Spotify player share one row and height; vertical divider in the guide removed; Lineup & Billing full width below. Spotify "Listen" heading and attribution line are now screen-reader-only so the player aligns with the guide.
- **Verified locally:** `format:check`, `lint`, `typecheck`, `build` PASS; unit tests 1630 pass / 4 fail. The same 4 fail on a clean `main` (`recommendation-service.test.ts` x3, `recommendation-factors.test.ts` Scenario 8). Visual check via static render in headless Chrome (live page needs local Supabase). Integration and Playwright E2E not run.
- **Next action:** independent review; do NOT merge autonomously.

### Latest (2026-11-25, branch `feat/festival-groups-affinity-locations`, PR #22)

- **Three completed workstreams (picked up from WIP on `fix/ui-discover-auth-v2` + cross-layer coordinator fixes):**
  1. **Venue Coordinates & Location Calculations:** Added `lib/sources/ticketmaster/venue-location.ts` (`parseVenueCoordinates`, `getCandidateVenueCoordinates`), wired fill-if-empty venue coordinate persistence into `lib/sources/ticketmaster/ingestion-pipeline.ts` + `parser.ts`, hardened `isPlausibleCoordinate` / `resolveEventCoordinates` / `eventDistanceDetails` in `lib/location/radius.ts` (rejecting `(0,0)`, dropped longitude minus signs, and foreign coords under US states), updated `lib/recommendation/engine.ts` to use `resolveEventCoordinates`, and updated `app/concerts/[id]/page.tsx` + `components/index/ConcertDetailClient.tsx` to use viewer `homeLocation` (with `approx.` city-centroid fallback instead of hardcoded Denver). Locally 234/256 venues have coordinates; the remaining 22 are rejected corrupt coords (3), TM fixtures without coords (8), or venue-scraped CO venues using city centroids (11).
  2. **Artist Affinity in "with…" Lineups:** Added `lib/recommendation/artist-affinity.ts` + `lib/recommendation/artist-affinity-server.ts` + `components/index/SupportActsLine.tsx` (matching by canonical/Spotify ID only, sorting highest affinity first, marking with `♥` + `sr-only` accessibility labels). Wired across `app/page.tsx` (`lib/discover/home-data.ts`), `app/search/page.tsx`, `app/api/catalog/search/route.ts`, `app/concerts/[id]/page.tsx` (including `relatedEvents` and joining `artist_external_ids` in `getEventById`), `app/saved/page.tsx`, and `app/calendar/page.tsx`.
  3. **Multi-Day Festival Grouping:** Added migration `supabase/migrations/20261126070000_festival_day_groups.sql` (`festival_group_id`, `festival_group_primary`, `festival_group_size`, `festival_group_end_date`, `public.refresh_festival_groups()`), TypeScript spec `lib/events/festival-groups.ts`, `collapseFestivalDays` filtering in `CatalogRepository` + `MemoryCatalogRepository` + `lib/recommendation/service.ts` + `lib/discover/home-data.ts` + `app/search/page.tsx` + `app/api/catalog/search/route.ts` + `scripts/sync-all-sources.ts`, festival date range display (`formatFestivalRange` / `formatIndexEventDate`), and `Festival days` pill selector with duplicate-date disambiguation on `ConcertDetailClient.tsx`. Locally `333` festival rows collapse into `100` groups.
- **Local verification after final edit:** `format:check` PASS, `lint` PASS, `typecheck` PASS, `npm test` **127/127 files (1,589/1,589 tests) PASS**, `npm run build` PASS, `npm run test:integration` **24/24 files (163/163 tests) PASS**, `npm run test:e2e` **16 passed / 1 skipped (missing live Spotify connection)**, live headless Chromium check against `127.0.0.1:3001` PASS.
- **Next action:** Verify PR #22 GitHub Actions CI passes green; do NOT merge autonomously.

### Earlier (2026-11-25, branch `fix/ui-discover-auth-v2`, PR #21)

- **Verified on the final tree (local Supabase with the real dev DB, no reset; backups in `Claude outputs/`, untracked):** `format:check` PASS, `lint` PASS, `typecheck` PASS, `npm test` 116 files / 1413 tests PASS, `build` PASS, `test:integration` 21 files / 155 tests ALL PASS with identical row counts before/after. Playwright not re-run locally on the final tree (CI).
- **This round:** fast radius scan (light id/city/coords scan + page hydration, no cap), no 12-month search cap, no hardcoded timezone (`encore_tz` cookie, home-city zone, UTC), several external ids per artist (migration 20261126010000), shared-id attractions collapse into one artist with evidence, artist-less genre shows, House Party Religious genre dropped (Ticketmaster data error on a generic attraction), idempotent null-id `event_sources` upsert (20261126030000, fixes Velvet Elk re-sync), Spotify "Listen" embed (`lib/spotify/embed.ts`, `components/index/SpotifyArtistEmbed.tsx`).
- **Non-events and images (latest):** `lib/sources/non-events.ts` + coordinator rejection (`not_a_public_event`) + migration 20261126040000; generated card placeholder (`EventPlaceholder`); venue-site image script (`npm run enrich:venue-images`, dry-run by default). Finding: the seven scraped venues' sites expose only logos/stickers as share images, so no venue photo was found; 352 upcoming shows have no real image and use the placeholder. Header right-hand buttons overflow slightly at ~920px viewport width (pre-existing, not fixed).
- **Genres and venues (latest):** events with no genre get one from an exact-name Ticketmaster attraction lookup or strict title words (`events.genres_source` = `ticketmaster_attraction` / `inferred_title`; badge dashed when inferred); genre-less upcoming shows 668 -> 323 locally. New venue sources: Mishawaka Amphitheatre, Bohemian Live Music (Washington's/The Armory), 10 Mile Music Hall (`lib/sources/venue/tribe-events/`, `mishawaka/`, `scripts/sync-new-venues.ts`); eTown/Dazzle/hi-dive skipped (JS-only calendars). Full sync passes. Verified: build PASS, `test:integration` 22 files / 159 tests PASS, unit 124 files / 1539 tests PASS, row counts identical before/after. DECIDED (owner, 2026-11-25): a unique same-name artist with no conflicting id is matched by name (`artist_matched_by_unique_name` evidence; `npm run reprocess:name-only`); upcoming shows now 1,604 locally. Known leftover: a cross-source duplicate pair (SunSquabi at 10 Mile, Z2 vs venue site).
- **Local sync result:** all sync jobs pass; upcoming shows 1,037 -> 1,472, priced 75 -> 265, 215 artist-less genre shows, 29 "Day Out With Thomas" shows (one artist, both TM ids).
- **Not run / limitations:** real Spotify OAuth connect/disconnect; browser QA of the invited-user flow and ticket images; no fresh-DB replay locally (CI). First-ever visit without the timezone cookie renders UTC dates once. No DB-level integration test for multi-Spotify-id preference saving. 5 stray non-US shows remain in the local dev DB.
- **Backlog:** `docs/project/non-blocking-debt.md` section 4 (all items addressed; genre coverage grows with each sync).
- **Next action:** independent review of PR #21; do NOT merge autonomously.

### Earlier (2026-11-24, branch `fix/ui-discover-auth-v2`)

- **Live Ticketmaster ingestion unblocked.** Prior local DB held only TM fixture rows. Fixed `lib/entity-resolution/field-merge.ts` so merges keep `is_multi_day` consistent with merged dates, reject end dates before start, and never downgrade an event with a known `starts_at` to `date_only` (these violated `check_events_multi_day_consistency` / `check_events_date_only_no_starts_at` and aborted whole sync jobs). Fixed `lib/sources/ticketmaster/adapter.ts` dropping `countryCode` (nationwide "US" festival query was returning worldwide events). Tests added; `typecheck`, `lint`, `format:check`, `npm test` (1207/1207) pass. Integration/e2e/build not re-run.
- Local DB now has 758 TM events (651 with images). Live sync of all three horizons persisted locally.
- **Open issue:** one TM listing whose two attractions share a Spotify ID ("Day Out With Thomas") trips the external-ID guard in `apply_canonicalization`, and the pipeline aborts the entire batch (long-term nationwide festivals not persisted). Needs a per-candidate `needs_review` route instead of a batch abort — identity-resolution change, needs review.
- Fixture-run sync checkpoints marked CO as fresh; use `--force` after fixture persists.

#### Preferences page, Spotify ranks, prices (2026-11-24, same branch, uncommitted)

- **`/preferences` is now a settings page** (radius, three ticket-price ceilings, ranking preset, optional artist-importance slider 20–80). The artist/Spotify manager stays at `/profile/taste`; the "Engineering Invariant 11" box was removed. New: migration `20261124020000_add_artist_weight_to_profiles.sql` (applied locally only), `lib/preferences/validate.ts`, `app/preferences/actions.ts`, `components/preferences/PreferencesForm.tsx`, `applyArtistWeight` in `lib/recommendation/presets.ts` (used by the service only when the preset comes from the profile; explicit `presetOverride` and non-`all` discovery modes keep pure weights).
- **Where preferences take effect:** "Picked for you" scoring (radius, three budgets, preset, artist weight); Search chips "Within N mi of <home>" (`?near=1`, city-centroid distances, unknown locations excluded) and "Listed price up to $X" (strict; unpriced shows excluded); home "Near <city>" row is radius-based for signed-in users. Search radius filter scans at most 500 shows (no geo query in the catalog).
- **Spotify history** now shows rank "#N of 50" plus 4 wk / 6 mo / 1 yr ranks and the Encore affinity (0–100) per artist (`getSpotifyTopArtistsAction` fetches all three windows; the other two are best-effort).
- **Price coverage finding (not fixed):** only ~75 of ~1,040 upcoming shows have a price. Ticketmaster Discovery returns `priceRanges` for ~12% of Colorado events (mostly non-Ticketmaster-ticketed listings); big Ticketmaster-ticketed shows have none. Of the ~98 priced Colorado listings, ~68 are club-night/promoter listings with no artist attached, which entity resolution routes to `needs_review: missing_artist_identity`, so they never appear. Also: `needs_review` resolutions are not being persisted (`candidate_resolutions` has only created/matched rows), so these are silently re-evaluated each sync. Both need an identity-policy decision.
- Verified in browser on local DB (saved radius 50, $40/$120/$25, artist weight 70; Search 1,042 → 385 within 50 mi → 69 listed ≤ $40 → 60 both). Integration, e2e and `npm run build` not re-run.

---

## Resolved Issue Register (Findings & Hardening)

1. **Finding 1 (Critical — Live Quota Lock Stealing Prevention & Recovery Race Resolution):**
   - Eliminated all time-based lock stealing. Locks store `{ pid, lockId, createdAt }`. A lock is **never** stolen while `process.kill(pid, 0)` indicates the process is alive.
   - Process death detection strictly requires `killErr.code === 'ESRCH'`.
   - Releasing processes verify `meta.lockId === currentLockId` before unlinking, preventing delayed workers from clobbering replacement locks.
   - **Multi-Worker Dead-Lock Reclamation Race Fixed:** Implemented kernel-guaranteed atomic reclamation token files (`${lockPath}.${deadLockId}.reclaim` opened with `O_CREAT | O_EXCL` / `'wx'`) and strict re-verification of `currentMeta.lockId === deadLockId` immediately before unlinking. This prevents Worker B from unlinking Worker A's fresh replacement lock based on an earlier stale dead-lock observation.
   - Persisted state validation marks corrupted files as `isCorrupted = true`, failing closed without resetting daily counters.
2. **Finding 2 (High — Enforce Actual Per-Run Request Budget):**
   - Created `RunRequestBudget` (`lib/sources/ticketmaster/run-budget.ts`) with atomic `reserveRequest()`.
   - Added typed `TicketmasterRunBudgetExceededError`.
   - Wired `runBudget` into `TicketmasterApiClient.fetchEvents()` to decrement before every request attempt, including HTTP 429/5xx retries.
   - Connected `runBudget` to `TicketmasterPartitionCoordinator` and `scripts/sync-all-sources.ts`, sharing a single budget across regional syncs, bisections, favorite-artist tours, and nationwide festivals.
3. **Finding 3 (High — Multi-Source Ingestion Exit Codes & Structured Logging):**
   - Standardized deterministic exit codes: `0` (full success), `2` (partial/budget limits without errors), `1` (fatal errors / invalid arguments).
   - Added `silent?: boolean` to `SyncOptions` to suppress all progress text when `--json` is enabled, emitting only pure, machine-readable JSON to stdout for clean `jq` piping.
   - Fixed direct CLI invocation guard (`isDirectExecution`) to execute properly under `vite-node` / `npm run sync:all` while ignoring Vitest test runs.
4. **Finding 4 (High — Dangerous Test Cleanup Protection):**
   - Enforced a strict double gate in `scripts/verify-live-ingestion.ts`: requires both `ENCORE_DISPOSABLE_TEST_DB === 'true'` AND `--confirm-disposable-cleanup`, failing closed otherwise.
   - Restricted cleanup to local development databases.
   - Scoped artist cleanup strictly to test source IDs (`'ticketmaster-discovery'`, `'z2-entertainment'`) with 0 remaining event references and 0 user preferences, preventing deletion of shared catalog artists.
5. **Finding 5 (High — True Event-to-UI End-to-End Tracing):**
   - Sampled 3 events strictly from `tmPass1.createdEventIds` (created in current run) and persisted to `docs/traced-live-events.json` with `createdInCurrentRun: true`.
   - Implemented Playwright test `tests/e2e/live-event-ui-trace.spec.ts` verifying all 3 events in the real Index UI (search filtering, event detail page, venue name, and direct official Ticketmaster ticket purchase links) and captured screenshot artifacts (`docs/screenshots/traced-event-{1,2,3}.png`).
6. **Finding 6 (Production Execution Model & GitHub Actions Queue Replacement Resilience):**
   - Documented single-runner serialized concurrency group (`ticketmaster-ingestion`) with `cancel-in-progress: false` in `.github/workflows/scheduled-sync.yml.example` and `docs/architecture/ingestion.md`.
   - Addressed GitHub Actions concurrency queue depth 1 cancellation semantics: intermediate queued runs are canceled if a newer run triggers. Resolved via durable horizon SLA checkpoints persisted to `raw_ingests` (`source_url: 'encore://sync-checkpoint/ticketmaster/<horizon>'`), explicit SLAs (`near-term` 24h, `mid-term` 96h, `long-term` 192h), `--horizon=auto` support, and automatic overdue horizon cascade recovery within the bounded `RunRequestBudget`.
   - Documented ephemeral runner quota calibration via provider response headers (`rate-limit`, `rate-limit-available`, `rate-limit-reset`) and bounded request ceilings.
7. **Finding 7 (Checkpoint False-Success & Multi-State Coverage Remediation):**
   - Resolved checkpoint false-success bug in `scripts/sync-all-sources.ts`. Horizon checkpoints now strictly record `status: 'success'` and `hasIncompleteCoverage: false` **only** when all target states succeeded completely without budget exhaustion, skips, or partition failures.
   - Added state-level checkpoints (`recordStateCheckpoint`, `getStateSyncHistory`). In recovery mode (`recoverMissed: true`), fresh states are skipped (`skippedFresh: true`) while overdue states are prioritized.
   - Full horizon syncs fan out state checkpoints to all three horizons (`near-term`, `mid-term`, `long-term`).
   - Fixed `statesCompleted` validation in `getHorizonSyncHistory` to reject checkpoints missing requested states even if `statesCompleted` is empty or omitted.
   - Added deduplication for `states` CLI arguments.
8. **Finding 8 (Checkpoint History Truncation by Event Ingestion Volume):**
   - Extended `IRawIngestRepository.listBySource(sourceId, limit, urlPrefix)` in both `SupabaseRawIngestRepository` and `MemoryRawIngestRepository`.
   - Checkpoint history queries filter by prefix `encore://sync-checkpoint/ticketmaster/` with limit 500, ordered descending by `fetched_at`. Large Ticketmaster event ingestion runs (150+ pages) will never push checkpoints outside the query window.
9. **Finding 9 (Calendar Date Hardcoding & Dynamic Boundary Compliance):**
   - Eliminated hardcoded calendar dates (e.g. `2026-11-20`) in `tests/integration/personalized-discover.test.ts`, dynamically computing future event dates (`now + 7d`) to guarantee test eligibility regardless of execution date.
10. **Finding 10 (Roadmap & Access Architecture Alignment):**
    - Updated `docs/project/roadmap.md` and `docs/product/context.md` with finalized core product requirements: Public Browsing, Invite-Only Personalization, Optional Spotify (100% recommendation engine parity), and Persistent Imported Spotify Artists after disconnection. Strictly distinguished existing PR #20 deliverables from future phases.
11. **Finding 11 (Conservative Synchronization Freshness & Timestamp Preservation):**
    - State-level checkpoints in `raw_ingests` serve as the immutable source of truth for synchronization history.
    - Preserved exact last-success timestamps on skipped refreshes: a skipped state refresh never refreshes its checkpoint or advances its timestamp.
    - In multi-state runs (including mixed refreshed and skipped states), derived horizon freshness is bounded conservatively by `Math.min(...timestamps)` of all required states. Existing concert data can never appear newer than its true observation time.
12. **Finding 12 (Independent Adversarial Reviewers):**
    - Concurrency Auditor (`f318a858-a338-41aa-86e7-cfb599943445`): Audited quota locking and run budget enforcement (100% PASS).
    - Safety Auditor (`2449dc23-bac8-416d-a4ff-99be8f6fb9fe`): Audited exit codes, structured output, cleanup safety, and UI tracing (100% PASS).
    - Lock Recovery Auditor (`bd63023f-dc10-4ed2-a263-3ac0812eb27c`): Audited dead-lock reclamation race conditions and atomic tokens (100% PASS).
    - Invariant Auditor (`dd9db6f0-73a0-4033-ac64-1b2b92161346`): Audited Invariants 3, 6, 10, 11, dynamic dates, and roadmap alignment (100% PASS, GO).
    - Ingestion Auditor (`21c07530-b9a2-4a31-9d38-522714ead935`): Audited false-success prevention, prefix filtering, and memory/Supabase parity (100% PASS, GO).

---

## Verification Suite Results (All Passed)

- `npm run format:check`: **PASS** (100% Prettier compliant)
- `npm run lint`: **PASS** (0 ESLint errors, 0 warnings)
- `npm run typecheck`: **PASS** (Strict TypeScript `tsc --noEmit`, 0 errors)
- `npm test`: **PASS** (**68/68 test files, 935/935 unit tests passed**)
- `npm run test:integration`: **PASS** (**14/14 test files, 108/108 database integration tests passed**)
- `npm run build`: **PASS** (Next.js 15.5.27 production build clean, 19/19 routes compiled)
- `npx playwright test`: **PASS** (**17/17 Playwright browser tests passed, including current-run UI trace**)
- `scripts/verify-live-ingestion.ts --clean --full-audit`: **PASS** (36 TM created, 2 Z2 created; Pass 2: 0 duplicates; 282 relations audited with 0 orphans)
- **GitHub Actions Remote CI:** **PASS** (Run `45100344391` on commit `ef153be` completed 100% green in 4m51s)

---

## Next Immediate Action

Submit final verification report and evidence manifest for user signoff. Do NOT autonomously merge into `main`.

#### Package listings, Spotify matching, genre taste (2026-11-24, same branch, uncommitted)

- **Ticket-package listings:** Ticketmaster "Club Level Seating: X" events/attractions are no longer artists or show titles (`lib/sources/ticketmaster/listing-filters.ts`; parser strips them; `overlayTicketmasterImages` drops stale ones on replay). Field merge upgrades a bare title to "Artist: Tour Name" (colon/dash only, never "w/ opener") and fills genres if empty. Migration `20261124030000_cleanup_ticket_package_listings.sql` cleans existing rows (applied locally only).
- **Ely Oaks "unfamiliar" root cause:** the concert detail page scored events without Spotify data. It now uses `scoreEventForUser` (`lib/recommendation/service.ts`), the same inputs as Discover/home (saved weights, Spotify, home city). The decision-guide artist reason threshold dropped 70 to 60 so Spotify top-10 artists are mentioned.
- **Genres:** Spotify no longer returns artist genres to this app (confirmed: top-artist objects have no `genres`/`popularity`), so the existing genre taste system was empty. Genres now come from Ticketmaster classifications (events + attractions, stored fill-if-empty with provenance `ticketmaster`) and, for Spotify top artists, from the catalog or an exact-name Ticketmaster attractions lookup (`lib/sources/spotify/genre-enrichment.ts`, `lib/sources/ticketmaster/attraction-genres.ts`; bounded, cached, time-boxed). Taste is derived per user in `buildGenreTasteProfile`/`summarizeGenreTaste`; nothing is hard-coded per genre.
- **Surfacing:** genre-driven fits explain the assumption ("Assumed taste for electronic / EDM, based on your listening to ..."); candidate retrieval has a genre-taste tier; home page shows "More <genre>" row only when the user's own data implies it.
- **Open:** 5 stray non-US events from the pre-fix worldwide festival run remain in the local DB (delete was not permitted in this session). Genres for events/artists only fill on sync; a prod sync is needed. Spotify artist matching to catalog still depends on verified ids (artists without a Spotify id in the catalog are matched by the Spotify matcher during sync, not by name alone).
