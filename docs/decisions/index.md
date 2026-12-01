# 12 — Decisions and Open Questions

## Decided

### Product
- Personalized "worth going to" recommender, not generic calendar.
- Must support cheap spontaneous local discovery and favorite-artist planning.
- Festivals and multi-day events are first-class.
- Recommendations must be explainable.
- Price tolerance depends on affinity; there is not one universal ticket-price ceiling.
- Venue preference/history is a meaningful signal.
- Missing data in the match score (owner decision, 2026-11-30): when the viewer has not set a home
  location, or has no ticket budget at all, that factor is left out and the other weights are
  scaled to 100 (this includes free shows when no budget is set). Data missing for one show (no
  price, unknown venue location) still counts as the neutral 50 and is labeled "counted as
  average" rather than shown as a rating.
- "Picked for you" is the first Discover row whenever the viewer has picks.
- Festivals (owner request, 2026-11-30): events of kind `festival` / `multi_day_festival` are
  titled by the festival's name whatever the size of the bill. The lineup is listed underneath as
  "Featuring …": the viewer's rated artists first (ties by Spotify listening rank), then
  source-labelled headliners, then source order. No popularity ranking is invented.
- Viewer-entered ticket prices (owner request, 2026-11-30): a signed-in user may save a USD price
  for a show that has no listed price. It is private to that user (`user_event_prices`, RLS,
  deleted with the account), labelled "your price", used in that user's own price score, never
  written to the shared catalog, and replaced by a source price as soon as one exists. It does not
  count toward "free" or "under $X" rows or database price filters.

### Data
- Multi-source ingestion is core architecture.
- APIs plus official public websites.
- Social is primarily a discovery/verification signal at first.
- Preserve raw ingestion evidence.
- Store small raw API/HTML payloads in Postgres with hashes and metadata; include
  an optional external storage reference for future large-payload object storage.
- Normalize and deduplicate into canonical events.
- Track source confidence/provenance.
- Store candidate-resolution status, confidence, matcher provenance, and reasons;
  defer manual resolution UI to a later operational/admin phase.
- Normalize URLs conservatively: normalize casing/default ports/trailing slashes,
  remove fragments and `utm_*`/`gclid`/`fbclid`, and preserve unknown query
  parameters.

- Artist identity (owner decision, 2026-11-25): external ids and canonical ids always take
  precedence over names. A name-only match is accepted when exactly ONE existing artist has that
  normalized name and no incoming external id conflicts with that artist's ids (this lets venue
  calendars, which publish no ids, attach to artists known from another source). Several
  same-name artists, or a conflicting id, remain ambiguous / distinct. Every accepted name-only
  match is recorded as `event_field_evidence` (`artist_matched_by_unique_name`). An artist may
  hold several external ids per provider; attractions of one listing that share an id collapse
  into one artist (`shared_external_id_in_candidate_collapsed`).
- Back-to-back billing (owner decision, 2026-11-30): only "b2b" / "b3b" splits a name into
  separate performers (both keep its billing position); "&", "x" and "and" never do. The title
  keeps "A b2b B". Shows saved earlier are fixed by `scripts/split-back-to-back-artists.ts`
  (preview by default).
- Shows with no artist are created when the source supplies at least one genre; genres that are
  not source-supplied are inferred only from explicit title words or an exact-name Ticketmaster
  lookup and are marked in `events.genres_source`.

### Technology
- Real web app, not single static HTML file.
- Next.js + TypeScript.
- Tailwind.
- PostgreSQL/Supabase.
- Supabase Auth owns identity. Product profile data lives in a separate table keyed to
  `auth.users`, and user-private tables require row-level security from the first migration.
- PWA before native apps.
- TypeScript/Node source adapters/workers.
- Cheerio/HTTP before Playwright.
- Store event instants as `timestamptz` and preserve an IANA time zone for event-local
  date/time interpretation; validate identifiers in application code and support
  date-only events whose exact local time is unknown.
- Use repository abstractions for persistence/catalog reads; UI components do not
  own database queries. General business services may be added in later phases.
- Colorado is the initial coverage/testing geography, but is not hard-coded into
  the data model or architecture.

### Initial external integrations
- Spotify for taste profile.
- Ticketmaster Discovery is the first real inventory source in Phase 2, proving
  the fixture-proven Phase 1 ingestion model.
- direct official venue/promoter/festival pages to improve depth/freshness.

### Deferred
- Email/newsletter ingestion is deferred but should be revisited during alerts/presales/source-coverage work.

## Open questions

- Final product name.
- Exact deployment/runtime for heavier crawlers.
- Geographic expansion sequence after the initial Colorado coverage/testing area.
- Whether users manually enter old concerts, import them, or both.
- Preferred map provider.
- Notification provider/channel for first production release.
- Which 3–5 direct source adapters should be implemented immediately after Ticketmaster.
- Exact user controls for price willingness and travel radius.
- How aggressively related artists/genre similarity should influence unknown-artist discovery.
- Whether resale prices should be displayed and, if so, from which authorized sources.
- How long raw source snapshots should be retained.
