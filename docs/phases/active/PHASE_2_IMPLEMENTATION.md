# Phase 2 Implementation Specification: Live Ingestion & Personalization

Authoritative implementation plan and operational architecture for Phase 2 of the Encore Concert Finder.

---

## 1. Phase Objective & Intended Outcomes

### 1.1 Objective
Phase 1 established the canonical inventory, provenance, and atomic database persistence architecture using deterministic fixtures. The objective of Phase 2 is to transform Encore into a functional, data-driven live-music discovery system by connecting its first production inventory source (**Ticketmaster Discovery API v2**), proving the entity-resolution and evidence pipeline under real-world event data, and introducing explainable personalized recommendation scoring driven by Spotify music taste and explicit user preferences.

### 1.2 Intended Outcomes
1. **Real-World Live Ingestion:** A hardened, production-ready source adapter for Ticketmaster Discovery API v2 ingesting concerts, festivals, artists, venues, and ticket links into immutable raw observations and parsed candidates.
2. **Proven Canonicalization Pipeline:** Real external data passes safely through entity resolution (artist matching, venue matching, event deduplication, field-level merging, and provenance evidence tracking) into canonical PostgreSQL tables via the existing atomic `apply_canonicalization` stored procedure.
3. **Operational Robustness & Idempotency:** Repeat execution against identical provider responses produces zero duplicate canonical events or orphaned records. Rate-limiting, backoff/retries, and source health tracking prevent API throttling or system failures.
4. **Spotify Taste Ingestion:** A secure server-side OAuth flow and ingest mechanism connecting Spotify listening affinity (`user-top-read`, `user-library-read`) without leaking tokens to the client.
5. **Transparent, Multi-Factor Recommendation Scoring:** An explainable recommendation engine combining distinct affinity signals (artist taste, price tolerance, distance/travel, and timing) to answer: *"Why is this concert worth attending for me?"*
6. **Enhanced Discover UI:** User-facing discovery modes ("This Weekend", "Cheap & Nearby", "Worth Planning For") with visible source provenance attribution and transparent match explanations.

---

## 2. Existing Infrastructure Inventory

An audit of the Phase 1 codebase reveals a robust architectural foundation ready for extension:

| Subsystem | What Exists in Phase 1 | What is Tested | What is Missing for Phase 2 | Phase 2 Action |
|---|---|---|---|---|
| **Source Adapters** | `EventSourceAdapter` contract (`id`, `fetch`, `parse`, `crawl`) in `lib/domain/source.ts`; `FakeVenueSourceAdapter` in `tests/fixtures/`. | Unit tests for crawling & hashing; integration tests for fake JSON pipeline. | Live HTTP client; API key authentication; rate limiting; pagination; Ticketmaster Discovery v2 payload parsing. | Implement `TicketmasterDiscoveryAdapter` in `lib/sources/ticketmaster/` with Zod-validated response schemas. |
| **Raw Ingest Persistence** | `SupabaseRawIngestRepository` & `MemoryRawIngestRepository`; `raw_ingests` Postgres table with SHA-256 hash. | Raw ingest persistence and lookup by content hash. | Replay runner; duplicate ingestion skipping; payload pruning policy. | Add deduplication check `getBySourceUrlAndContentHash()` before persisting new raw ingest rows. |
| **Candidate Creation** | `SupabaseEventCandidateRepository` & `MemoryEventCandidateRepository`; composite foreign key enforcement. | Creation of candidates linked to raw ingests; retrieval by `source_event_id`. | Ticketmaster payload mapping to `EventCandidate` (dates, timezones, prices, multiple acts). | Implement `parseTicketmasterEvent()` mapping TM Discovery schema to standard `EventCandidate` domain models. |
| **Entity Resolution & Matching** | `ArtistResolver`, `VenueResolver`, `EventMatcher`, `FieldMerge` in `lib/entity-resolution/`. | 21 unit tests; 18 matcher tests; golden path integration test covering rescheduling & cancellations. | External ID handling for Ticketmaster attraction IDs; atomic enrichment of existing matched artists (Tech Debt 1.2). | Support `ticketmaster` provider in external IDs; implement non-conflicting external ID enrichment for canonical artists. |
| **Atomic Persistence** | `CanonicalizationCoordinator` & `apply_canonicalization` Postgres stored procedure (SECURITY DEFINER). | Full 21-step integration suite verifying single-transaction atomic creation and field evidence emission. | Verified operation against high-variance real API inputs (missing cities, non-standard dates, multi-acts). | Route non-compliant candidates (e.g. missing venue city) to `needs_review`; verify atomic persistence under real data. |
| **Catalog Repository & UI** | `SupabaseCatalogRepository` (`listEvents`, `getEventById`); `app/discover/page.tsx`; `EventCard.tsx`. | Basic listing, currency formatting, status badges; Playwright smoke tests. | Source attribution badges (Tech Debt 1.3); unknown venue fallback (Tech Debt 1.4); recommendation scoring; filter controls. | Surface source badges and match explanations on `EventCard`; add discovery mode filters ("This Weekend", "Cheap & Nearby"). |
| **Database Migrations** | 4 migrations covering profiles, catalog, ingest provenance, and RLS security. | Catalog RLS (9 tests); Profiles RLS (7 tests); Golden path pipeline (21 tests). | Dedicated user Spotify connection / artist taste table if relational queries warrant (or `profiles.preferences` JSONB). | Maintain zero migration changes for initial TM ingestion; evaluate separate taste table for Workstream C. |

---

## 3. Architecture & Dependency Analysis

```
                              ┌───────────────────────────────────┐
                              │ Ticketmaster Discovery API (v2)   │
                              └─────────────────┬─────────────────┘
                                                │ (API Key via serverEnv)
                                                ▼
                              ┌───────────────────────────────────┐
                              │ TicketmasterDiscoveryAdapter      │
                              │ (Rate Limit: 5 req/s, Pagination) │
                              └─────────┬───────────────────┬─────┘
                                        │                   │
                 Raw JSON Snapshot      ▼                   ▼  Parsed EventCandidates
                         ┌───────────────────────┐ ┌───────────────────────┐
                         │   raw_ingests table   │ │ event_candidates table│
                         │ (Immutable Audit Log) │ │ (Immutable Observation│
                         └───────────────────────┘ └───────────┬───────────┘
                                                               │
                                                               ▼
                                                  ┌─────────────────────────┐
                                                  │ Entity Resolution:      │
                                                  │ - ArtistResolver        │
                                                  │ - VenueResolver         │
                                                  │ - EventMatcher          │
                                                  │ - FieldMerge            │
                                                  └────────────┬────────────┘
                                                               │
                                                               ▼
                                                  ┌─────────────────────────┐
                                                  │ apply_canonicalization  │
                                                  │ (Atomic PostgreSQL RPC) │
                                                  └────────────┬────────────┘
                                                               │
                         ┌─────────────────────────────────────┴─────────────────────────────────────┐
                         ▼                                                                           ▼
            ┌─────────────────────────┐                                                 ┌─────────────────────────┐
            │ Canonical Catalog       │                                                 │ Provenance & Audit      │
            │ (events, artists,       │                                                 │ (event_sources,         │
            │  venues, ticket_links)  │                                                 │  event_field_evidence,  │
            └────────────┬────────────┘                                                 │  candidate_resolutions) │
                         │                                                              └─────────────────────────┘
                         ▼
        ┌──────────────────────────────────┐        ┌──────────────────────────────────┐
        │ Recommendation Engine            │◄───────┤ Spotify Taste Ingestion          │
        │ (lib/recommendation/):           │        │ (User Top Artists & Library,     │
        │ - Artist Affinity Factor         │        │  Server-side OAuth & RLS)        │
        │ - Price Sensitivity Factor       │        └──────────────────────────────────┘
        │ - Distance / Travel Factor       │
        │ - Event Timing Factor            │
        └────────────────┬─────────────────┘
                         │
                         ▼
        ┌──────────────────────────────────┐
        │ Discover UI (/discover)          │
        │ - Ranked feeds ("This Weekend")  │
        │ - Transparent match explanations │
        │ - Source attribution badges      │
        └──────────────────────────────────┘
```

---

## 4. Scope & Explicit Exclusions

### 4.1 In Scope for Phase 2
- **Ticketmaster Discovery API v2 Ingestion:** Read-only event search by geographic scope (initially configurable state/market, e.g. `CO` / Denver market for testing, with no hardcoded fallback constants).
- **Candidate Normalization:** Full mapping of Ticketmaster attractions, venues, dates, start times, price ranges, classifications, and URLs to `EventCandidate`.
- **Entity Resolution Hardening:** Handling Ticketmaster IDs in `artist_external_ids`, venue locality safeguards, and duplicate show protection.
- **Accepted Tech Debt Closeouts:**
  - Item 1.2: Atomic enrichment of trusted external IDs on already-matched canonical artists.
  - Item 1.3: Discover catalog source attribution badges.
  - Item 1.4: Unknown-venue display behavior ("Venue TBA" badge).
- **Controlled Ingestion Execution:** CLI command / administrative service runner (`npm run ingest:ticketmaster`) with dry-run support, pagination caps, and rate limits.
- **Spotify Web API Integration:** OAuth authorization code flow, secure token persistence with RLS, and extraction of top artists and saved library.
- **Transparent Recommendation Scoring:** Pure, testable scoring factors for artist affinity, price tolerance, travel distance, and timing.
- **Explainable Ranking UI:** Ranked feeds on `/discover` with human-readable rationale (e.g., *"Top 5 artist on your Spotify, within your $40 budget"*).

### 4.2 Explicit Exclusions (Out of Scope for Phase 2)
- **Direct Web Scraping / Crawling:** No Cheerio or Playwright scrapers for venue calendars (deferred to Phase 3).
- **Uncontrolled Production Cron Jobs:** No automated unmonitored background jobs polling Ticketmaster in production; ingestion remains controlled and measurable.
- **Attendance & Review Logging:** Past concert entry, reviews, and post-event learning remain deferred to Phase 4 (per `docs/product/attended-concerts-and-reviews.md`).
- **Festivals Lineup Breakdown:** Multi-day festival stage schedules and day-pass breakdowns remain deferred to Phase 5.
- **Watchlists & Push Alerts:** Push notifications, SMS, or email alerts remain deferred to Phase 6.
- **Newsletter / Email Parsing:** Deferred to Phase 6/9 per `docs/product/future-features.md`.
- **Learning Hub Overhaul:** The Project Hub at `/hub` remains strictly read-only and will not be redesigned; only read-only telemetry metrics will be exposed.

---

## 5. Workstream Breakdown

### Workstream A: Live Ticketmaster Ingestion
1. **API Client:** Implement `TicketmasterApiClient` utilizing `fetch` with exponential backoff, status code handling (429 Too Many Requests, 5xx server errors), query string credential redaction, and authentication via `TICKETMASTER_API_KEY`.
2. **Rate Limiting & Safety:**
   - **Rate Limit Inconsistency & Default:** Ticketmaster Discovery API documentation states 5 requests/second, while developer FAQs state 2 requests/second. The client will default conservatively to **2 requests/second** (500ms minimum spacing between consecutive calls), with the limit remaining configurable via client options or environment variables.
   - **Throttling & Backoff:** Explicitly respect HTTP 429 and `Retry-After` response headers using exponential backoff with jitter.
   - **Deep Pagination Boundary:** Guard against Ticketmaster's 1,000-event ceiling (`page * size < 1000`).
3. **Adapter Implementation:** Implement `TicketmasterDiscoveryAdapter` conforming to `EventSourceAdapter` contract.
4. **Data Normalization:**
   - Map `dates.start.localDate` and `dates.start.localTime` respecting `dates.start.timeTBA` and `dates.start.dateTBD`.
   - Preserve IANA timezones (`dates.timezone`).
   - Extract price ranges (`min`, `max`, `currency`).
   - Extract primary ticketing URLs, stripping tracking parameters (`utm_*`, `gclid`).
   - Map attractions into `CandidateArtist` entries with `billingPosition` (first attraction = `headliner`, secondary = `support`).
   - Attach external IDs: `provider: 'ticketmaster'`, `externalId: attraction.id`.
5. **Deterministic Fixtures:** Build comprehensive, sanitized response fixtures (`tests/fixtures/ticketmaster-events-response.json`) covering standard concerts, multi-act bills, date-only events, cancelled events, and missing venue metadata.

### Workstream B: Data Quality & Entity Resolution
1. **Pipeline Execution:** Ensure candidates generated from real Ticketmaster payloads flow through `CanonicalizationCoordinator` without constraint failures.
2. **External ID Enrichment (Debt 1.2):** Update canonicalization logic to register newly discovered `ticketmaster` or `spotify` external IDs onto already-matched canonical artists when no conflict exists.
3. **Deduplication Verification:** Verify that re-ingesting the same Ticketmaster events across consecutive runs produces 0 duplicate canonical entities and correctly updates `event_sources.last_seen_at`.
4. **Edge Case Handling:**
   - Missing venue city: route candidate to `needs_review` with reason `missing_venue_locality`.
   - Cancelled / postponed shows: update canonical `status` via `FieldMerge` without deleting records.
   - Rescheduled dates: update `local_start_date` and emit field evidence.

### Workstream C: Spotify & Music Preferences
1. **OAuth Architecture:** Authorization Code Flow with PKCE via server-side API routes (`/api/auth/spotify/login`, `/api/auth/spotify/callback`). Deferred to PR 4; do not implement now.
2. **Spotify Development Mode Limitations & Product Risk:**
   - Spotify developer apps in Development Mode are restricted to a maximum of 25 pre-registered user accounts requiring manual allowlisting via the Spotify Developer Dashboard.
   - Quota limits and extended review friction for production extensions represent a significant product risk.
   - **Mitigation:** Encore will preserve manual user artist preference selection (explicit favorite artists, genres, and manual taste profile) as a first-class, fully supported alternative that operates completely independently of Spotify OAuth.
3. **Token Security:** Store refresh and access tokens in a private user table protected by Row Level Security (`auth.uid() = user_id`) and service-role-only access. Never pass access tokens to the browser.
4. **Taste Ingestion:** Fetch user top artists across time ranges (`short_term`, `medium_term`, `long_term`) and saved library artists.
5. **Identity Linking:** Match Spotify artist IDs (`spotify:artist:<id>`) against `artist_external_ids` in the canonical catalog.
6. **Preference Separation:** Maintain separate signals for recorded listening affinity, explicit user favorites, venue preferences, price sensitivity, and travel willingness.

### Workstream D: Transparent Recommendation Scoring Foundation (PR #11)
1. **Scoring Philosophy & Determinism:**
   - Pure, deterministic, typed scoring module with zero black-box ML or uncalibrated statistical claims.
   - Individual factor scores and composite scores are strictly normalized to $[0, 100]$.
   - Scores answer: *"Why is this concert worth attending for me?"* without claiming to predict guaranteed attendance or enjoyment.

2. **Fixed Priority Presets:**
   Users choose one of four intuitive presets rather than fine-tuning raw decimal weights directly:
   | Preset | Artist Interest | Distance/Travel | Ticket Price | Timing |
   |---|---:|---:|---:|---:|
   | `balanced` (Default) | 50% | 20% | 20% | 10% |
   | `artist_first` | 65% | 15% | 10% | 10% |
   | `nearby` | 40% | 35% | 15% | 10% |
   | `value` | 40% | 15% | 35% | 10% |

3. **Factor Scoring Rules:**
   - **Explicit Artist Interest ($S_{\text{artist}} \in [0, 100]$):**
     - Favorite: 100
     - Like: 75
     - Interested: 55
     - Unmarked: 40 (exploratory baseline for discovery)
     - Dislike / Not Interested: 0 (and suppresses the event from standard recommendations)
     - Multi-artist bill policy: Highest matched affinity determines the score to prevent double-counting. Lineup policy follows deterministic rules:
       - A disliked headliner always suppresses the event (`score: 0`, `isSuppressed: true`) regardless of openers.
       - A disliked support act generally suppresses the event under a non-favorite headliner.
       - An explicitly Favorite headliner overrides disliked support acts (the event scores 100 based on the favorite headliner and is not suppressed).
       - Changing scoring presets cannot independently override these suppression rules.
     - Artist resolution: Matches strictly via verified canonical artist ID and trusted external ID (`artist_external_ids`); never matches by name alone. Same-name artists remain distinct.
     - Recency: Recent explicit changes take precedence; Spotify listening data is not automatically factored into production scoring pending policy assessment.
   - **Distance and Travel Practicality ($S_{\text{distance}} \in [0, 100]$):**
     - Computes great-circle (Haversine) distance between user's approximate coordinates (`home_lat_approx`, `home_lng_approx`) and event/venue coordinates.
     - Scored by travel band from the user's preferred radius (`default_radius_miles`), owner-approved 2026-11-26: within radius 100 -> 80, then a step down at the edge; just outside (up to 2x radius, at least radius + 30 mi) 72 -> 40; day trip (up to 150 mi) 40 -> 25; road trip (up to 400 mi) 25 -> 10; flight (1,000 mi+) 10 -> 5. Bands are generic mileages, never tied to a region, and later bands move out when the radius is large. A drivable show just past the radius therefore ranks far above one that needs a flight (e.g. Boulder home, 15 mi radius: Red Rocks 62, Colorado Springs 34, Miami 5; previously 31, 5, 5). Reason lines name the band ("Just outside your radius", "Day trip", "Road trip").
     - Favorite artists use the same bands but each scores higher (85 at the radius edge, then 74 -> 44 just outside, 32 day trip, 16 road trip, 7 flight), so under the Nearby preset a local show still outranks a favorite past the radius (fixture in `tests/e2e/discover.spec.ts`: 77.6 vs 76.5 at a 50 mi radius).
     - Missing coordinates: Documented neutral score (50) with reduced explanation certainty.
     - Coordinate validation: Rejects NaN, infinite, or out-of-range degrees (-90 to 90 lat, -180 to 180 lng) with neutral score (50).
   - **Ticket Price Affordability ($S_{\text{price}} \in [0, 100]$):**
     - Compares verified minimum known price (`minPrice`) against user profile thresholds (`max_normal_ticket_price`, `max_favorite_artist_price`, `max_spontaneous_price`).
     - Favorite artists unlock higher willingness-to-pay ceiling (`max_favorite_artist_price`) only when explicitly configured in profile.
     - Verified free shows: Consistent free shows (`eventKind === 'free_event'` with no contradictory price or zero price) receive 100. Contradictory pricing evidence (`eventKind === 'free_event'` with positive ticket price) receives neutral affordability (50) and displays as contradictory pricing rather than advertising free admission.
     - Unverified zero-price shows: A numeric price of 0 without verified free classification (`eventKind !== 'free_event'`) receives neutral affordability (50) and displays with currency-aware indicators ("Unverified $0 USD (Status TBA)", "Unverified CAD 0 (Status TBA)", "Unverified 0 (currency unknown, Status TBA)") without suggesting USD for non-USD or unknown currencies.
     - Missing prices: Documented neutral score (50) labeled "Price TBA / unverified"; NEVER treated as zero-cost.
     - Currency compatibility: User budgets are denominated in USD. Non-USD currencies (CAD, EUR, GBP) or unknown currencies yield neutral affordability (50) rather than numerical comparison without live exchange rates.
     - Budget thresholds and price validation: Rejects non-finite (Infinity, NaN) or negative prices with neutral score (50).
   - **Timing Suitability ($S_{\text{timing}} \in [0, 100]$):**
     - Local calendar dates are strictly computed in the venue's validated IANA timezone (no naive UTC string slicing).
     - Date-only events (`startTimePrecision === 'date_only'`) remain eligible throughout their local calendar date in the venue's timezone.
     - Instant precision events (`startTimePrecision === 'instant'`) compare the confirmed start instant directly against the reference instant (`startsAt < referenceInstant`).
     - Supports deterministic `referenceInstant` parameter for clock-independent testing.
     - Without custom timing preferences, applies documented neutral score (50).
     - Excludes past events completely from recommendation eligibility.

4. **Data Quality, Ineligibility & Suppression:**
   - Suppressed events: Concerts with disliked artists or cancelled/postponed status receive `score: 0`, `isSuppressed: true`, and are partitioned into `suppressed` for transparent inspection.
   - Ineligible / past events: Concerts whose local start has already passed are excluded from recommendations and tallied in `ineligibleCount`.
   - Guaranteed finite bounds: All factor scores, weighted contributions, and composite scores are strictly finite and bounded to $[0, 100]$.
   - Deduplication: Duplicate canonical event IDs are filtered out before scoring.
   - Stable deterministic sorting: `score` desc -> `artistInterest` desc -> `localStartDate` asc -> `eventId` asc.

5. **Explainability & Separation:**
   - Structured explanations with factor values, weights, missing fields, and human-readable reasons.
   - Developer diagnostics kept distinct from end-user explanations.
   - Unmarked artists are surfaced in a distinct exploratory/discovery section.

6. **Database Schema & Profile Extension:**
   - Minimal migration adds `recommendation_preset text not null default 'balanced'` with check constraint to `public.profiles`.
   - Access strictly protected by RLS (`auth.uid() = id`).

---

## 6. Relevant Code Modules & Database Tables

### 6.1 Code Modules
```
lib/
├── domain/                         # Phase 1 domain types (source, candidate, catalog)
├── sources/
│   └── ticketmaster/
│       ├── types.ts                # Ticketmaster API response types (Zod schemas)
│       ├── client.ts               # HTTP client with rate limiting & backoffs
│       ├── adapter.ts              # TicketmasterDiscoveryAdapter implementing EventSourceAdapter
│       └── parser.ts               # Payload-to-EventCandidate mapper
├── spotify/
│   ├── types.ts                # Spotify API types
│   ├── client.ts               # Server-side Spotify Web API client
│   └── taste-ingest.ts         # User taste extraction and catalog ID mapping
├── recommendation/
│   ├── types.ts                # Recommendation features, weights, and explanation types
│   ├── factors/
│   │   ├── artist-affinity.ts  # Artist taste scoring
│   │   ├── price-value.ts      # Price elasticity scoring
│   │   ├── distance.ts         # Distance decay scoring
│   │   └── timing.ts           # Date/day-of-week scoring
│   ├── engine.ts               # Composite scoring coordinator
│   └── explainer.ts            # Human-readable rationale generation
├── entity-resolution/              # Phase 1 resolvers & coordinator
├── repositories/                   # Phase 1 repository interfaces & implementations
└── scripts/
    └── ingest-ticketmaster.ts      # Controlled CLI ingestion runner
```

### 6.2 Database Tables
- **Existing Tables Utilized:**
  - `sources` (Source record for Ticketmaster with slug `'ticketmaster-discovery'`)
  - `raw_ingests` (Immutable JSON payloads)
  - `event_candidates` (Parsed observation records)
  - `events`, `artists`, `venues`, `promoters` (Canonical entities)
  - `artist_external_ids` (Maps `provider = 'ticketmaster'` and `'spotify'`)
  - `event_artists`, `event_ticket_links`, `event_sources`, `event_field_evidence`
  - `candidate_resolutions` (`created`, `matched`, `needs_review`)
  - `profiles` (User profile & preferences)
- **New Tables Introduced in Phase 2:**
  - `user_artist_preferences` (PR 4A): Stores explicit manual user preferences (`user_id`, `artist_id` references `artists(id) on delete set null`, `artist_name`, `normalized_artist_name`, `preference_level`, `created_at`, `updated_at`). Catalog independent via `ON DELETE SET NULL`. RLS strictly enforced (`auth.uid() = user_id`).
  - `user_spotify_connections` (PR 4B): Secure storage for Spotify OAuth tokens (`user_id`, `access_token`, `refresh_token`, `token_expires_at`, `scopes`, `created_at`, `updated_at`) with strict RLS (`auth.uid() = user_id`) and server-only handling.
  - `user_artist_affinities` (PR 4B): Ingested listening taste profile linking `user_id`, `artist_id` (nullable canonical reference), `spotify_artist_id`, `time_range`, `rank`, `imported_at`. Kept strictly separate from explicit manual live-attendance preferences.

---

## 7. External API Requirements

### 7.1 Ticketmaster Discovery API v2
- **Base URL:** `https://app.ticketmaster.com/discovery/v2/`
- **Primary Endpoint:** `/discovery/v2/events.json`
- **Authentication:** Query parameter `apikey={TICKETMASTER_API_KEY}`.
- **Rate Limit Specifications & Discrepancy:**
  - Ticketmaster Discovery API documentation states a limit of 5 requests/second, whereas developer FAQs state 2 requests/second.
  - To prevent intermittent 429 throttling, Encore defaults conservatively to **2 requests/second** (500ms spacing between calls).
  - Rate limit is configurable via client constructor options (`requestsPerSecond`) or environment variables.
  - Client monitors HTTP 429 and `Retry-After` response headers, backing off with jitter.
  - Quota: 5,000 calls per day on default developer tier.
- **Pagination Rules:** `size` parameter (default 20, max 100), `page` parameter (0-indexed). Maximum `page * size < 1000`.
- **Classification Filtering:** Filter by `classificationName=Music` to exclude sports, theater, and family events.

### 7.2 Spotify Web API
- **Base URL:** `https://api.spotify.com/v1/`
- **Endpoints:**
  - `/v1/me/top/artists` (time_range: `short_term`, `medium_term`, `long_term`, limit: 50)
  - `/v1/me/following?type=artist` (limit: 50)
- **Scopes Required:** `user-top-read`, `user-follow-read`.
- **Development Mode Risk:** As of 2026, Spotify developer apps in Development Mode are restricted to up to five (5) authorized user accounts (the limit of 25 applies to developer client IDs per account). Manual artist preference entry is a first-class, permanent requirement and does not depend on Spotify.
- **Token Exchange:** OAuth 2.0 Authorization Code Flow via `https://accounts.spotify.com/api/token` using standard loopback redirect (`http://127.0.0.1:3000/...`).

---

## 8. Security & Secrets

1. **Secret Isolation:**
   - `TICKETMASTER_API_KEY`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` reside exclusively in server environment variables validated via `getServerEnv()`.
   - Never expose API keys or credentials in client bundles or public endpoints.
2. **Credential Redaction in Logs & Errors:**
   - Query strings and URLs containing API keys (e.g. `apikey=...`) must be strictly sanitized and redacted prior to logging, emitting error messages, or recording audit events.
   - Example sanitized representation: `https://app.ticketmaster.com/discovery/v2/events.json?apikey=[REDACTED]&classificationName=Music`.
3. **Token Protection:**
   - Spotify access and refresh tokens are stored in `user_spotify_connections`.
   - Table protected with Row Level Security: users can never read raw tokens directly via Supabase client; server-only mutations execute via `service_role`.
4. **No Unsanitized HTML/Input:**
   - External event descriptions, URLs, and artist names must be sanitized before rendering to prevent XSS.

---

## 9. Data Integrity Requirements

1. **Immutability:** Every Ticketmaster API fetch produces a discrete `raw_ingests` record with its SHA-256 hash. Never overwrite raw ingest rows.
2. **Provenance:** Populate `event_field_evidence` for every canonical attribute derived from Ticketmaster.
3. **Conservative Deduplication:** If a Ticketmaster event lacks a venue city or has conflicting artist metadata, route to `needs_review` rather than guessing.
4. **Temporal Invariants:**
   - Date-only events must have `starts_at = null` and `startTimePrecision = 'date_only'`.
   - Instant events must have valid UTC `starts_at` and preserved IANA `timezone`.
   - Never fabricate midnight local times.

---

## 10. Proposed Schema & Migration Changes

### For Ingestion (PR 1 – PR 3):
- **Zero Schema Migrations Required:** The Phase 1 schema (`events`, `artists`, `venues`, `sources`, `raw_ingests`, `event_candidates`, `artist_external_ids`, `event_sources`, `event_field_evidence`, `candidate_resolutions`) was intentionally designed to support multi-provider ingestion generically.
- Ticketmaster attraction IDs map directly into `artist_external_ids(provider='ticketmaster')`.

### For Personalization (PR 4):
- **Migration `20261015000000_create_spotify_and_taste_tables.sql`:**
  ```sql
  create table public.user_spotify_connections (
    user_id uuid primary key references auth.users(id) on delete cascade,
    access_token text not null,
    refresh_token text not null,
    token_expires_at timestamptz not null,
    scopes text[] not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  alter table public.user_spotify_connections enable row level security;
  -- Restrict all direct access; manipulated strictly by service_role via backend

  create table public.user_artist_affinities (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    canonical_artist_id uuid references public.artists(id) on delete set null,
    spotify_artist_id text not null,
    artist_name text not null,
    affinity_score double precision not null,
    affinity_tier text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint uq_user_spotify_artist unique (user_id, spotify_artist_id)
  );
  alter table public.user_artist_affinities enable row level security;
  create policy "Users can read own artist affinities"
    on public.user_artist_affinities for select using (auth.uid() = user_id);
  ```

---

## 11. Testing & Verification Requirements

Every PR must satisfy the full repository verification suite:
```bash
npm run format:check     # Prettier formatting
npm run lint             # ESLint (0 errors, 0 warnings)
npm run typecheck        # tsc --noEmit
npm test                 # Unit tests (must maintain 100% pass rate)
npm run build            # Next.js production build
npm run test:e2e         # Playwright smoke tests
```
When Docker/Supabase is available:
```bash
npm run test:integration # PostgreSQL-backed integration suite
```

### Completed Planning Verification vs. Runtime Test Verification
- **Verified During Planning Task:** Prettier formatting (`format:check`), ESLint (`lint` — 0 errors, 0 warnings), strict TypeScript checking (`tsc --noEmit`), and in-memory unit tests (103/103 tests passing across 10 test suites).
- **Not Re-Executed During Planning:** Next.js production build and PostgreSQL-backed integration tests (`test:integration`) were not re-executed during the pure-documentation planning pass. They must be executed on active implementation branches prior to merge.

### Test Fixture Discipline:
- Live external API calls are strictly forbidden in unit tests or standard CI.
- All adapter, parser, and resolver tests must execute against static, deterministic JSON fixtures (`tests/fixtures/ticketmaster-events-response.json`).

---

## 12. CI Implications

- GitHub Actions (`.github/workflows/ci.yml`) runs on `ubuntu-24.04` with Node 24.
- Ingestion tests will execute against local fixtures and in-memory repositories.
- Integration tests will exercise PostgreSQL when Supabase test services are provisioned.
- CI duration must remain under 3 minutes.

---

## 13. Implementation Order & Dependencies (PR Breakdown)

Phase 2 will be delivered in 6 focused, independently reviewable PRs:

### PR 1 — Live Ticketmaster Ingestion Foundation
- **Goal:** Official Ticketmaster API client, response schema validation, adapter implementation, deterministic fixtures, and controlled CLI ingestion script with dry-run support.
- **Success Definition for PR 1:** Reliable provider fetching, response parsing, Zod schema validation, credential redaction in logs/errors, and safe dry-run CLI execution. **PR 1 explicitly does NOT perform end-to-end canonical database persistence**; canonicalization integration belongs strictly to PR 2.
- **Files:** `lib/sources/ticketmaster/`, `lib/env/server.ts`, `tests/fixtures/ticketmaster-events-response.json`, `tests/unit/ticketmaster-adapter.test.ts`, `scripts/ingest-ticketmaster.ts`.
- **Boundary:** Produces `RawIngest` and `EventCandidate` objects without running canonicalization.
- **Verification:** Unit tests for parsing, rate-limiting, error handling; Next.js build.

### PR 2 — Canonicalization Integration & Real-Data Verification
- **Goal:** Feed real Ticketmaster candidates through `CanonicalizationCoordinator` and the atomic PostgreSQL procedure.
- **Status:** Complete (Implemented on `feature/phase-2-ticketmaster-canonicalization`).
- **Files:** `lib/sources/ticketmaster/ingestion-pipeline.ts`, `lib/sources/ticketmaster/source-registry.ts`, `lib/entity-resolution/artist-resolver.ts`, `lib/entity-resolution/canonicalization-coordinator.ts`, `lib/repositories/memory-repositories.ts`, `supabase/migrations/20261012120000_enrich_matched_artist_external_ids.sql`, `scripts/ingest-ticketmaster.ts`, `tests/unit/ticketmaster-canonicalization.test.ts`, `tests/integration/ticketmaster-canonicalization.test.ts`.
- **Debt Resolution:** Closed Tech Debt 1.2 (enriching existing canonical artists with newly discovered external IDs atomically without collisions).
- **Verification:** 20/20 unit tests, 23/23 integration tests (skipping gracefully when local DB is offline), full repo verification suite passed.

### PR 3 — Ingestion Reliability, Operational Safeguards & UI Polish
- **Goal:** Content-hash duplicate skipping, source health tracking, and Discover page visual provenance.
- **Status:** Complete (Implemented on `feature/phase-2-ingestion-reliability`).
- **Files:** `lib/sources/ticketmaster/errors.ts`, `lib/sources/ticketmaster/client.ts`, `lib/sources/ticketmaster/ingestion-pipeline.ts`, `components/catalog/EventCard.tsx`, `lib/domain/catalog.ts`, `lib/repositories/catalog-repository.ts`, `lib/repositories/memory-repositories.ts`, `scripts/ingest-ticketmaster.ts`, `tests/unit/ingestion-reliability.test.ts`, `tests/unit/components.test.tsx`.
- **Debt Resolution:** Closed Tech Debt 1.3 (source attribution badges), Tech Debt 1.4 (unknown-venue display behavior), and Phase 1 Deferral 2.1 (N+1 catalog query batching).
- **Verification:** 181/181 unit tests passing, Next.js build clean, 3/3 Playwright smoke tests, full repository test suite verified.

### PR 4 — Spotify Authentication & Taste Ingestion
- **Goal:** Secure Spotify OAuth flow, encrypted token storage with RLS, and extraction of top artists into `user_artist_affinities`.
- **Files:** `lib/spotify/`, `app/api/auth/spotify/`, database migration for Spotify connections/affinities.
- **Verification:** Unit tests with mock Spotify responses; RLS tests for user taste data.

### PR 5 — Recommendation Feature Foundation
- **Goal:** Pure, deterministic scoring factor modules for artist affinity, price elasticity, travel distance, and timing.
- **Files:** `lib/recommendation/factors/`, `tests/unit/recommendation-factors.test.ts`.
- **Verification:** Comprehensive unit tests covering normal values, edge cases, missing data, and boundary conditions.

### PR 6 (PR #12) — Personalized Discover Experience
- **Goal:** Production-ready Discover page connecting PR #11's recommendation engine to real user preferences and catalog events.
- **Status:** Complete, Remediated, and Verified Green (Pull Request #12 open for final approval and merge).
- **Architecture & Implementation:**
  - **Two-Tier Candidate Retrieval (`lib/recommendation/service.ts` & `lib/repositories/catalog-repository.ts`):**
    - **Tier 1 (Explicit User-Preferred Artists):** Executes a targeted database-side inner-join query (`events.select('*, venues(*), event_artists!inner(artist_id)')`) in chunked batches (50 artist IDs) ordered chronologically database-side (`local_start_date ASC`), retrieving up to 100 upcoming events featuring artists the user marked as `favorite`, `like`, or `interested`. This guarantees favorite shows occurring months in advance are never omitted due to single-page chronological truncation or PostgREST 1,000-row limits.
    - **Tier 2 (General Catalog Ingestion):** Queries upcoming shows across the general catalog (up to 150 events).
    - Candidates are merged and deduplicated by canonical `event.id` before being ranked by `rankEvents()`.
  - **Authoritative External ID Resolution:** Unresolved preferences containing `spotifyArtistId` are batch-resolved to canonical artist IDs via `catalogRepo.findArtistIdsByExternalIds('spotify', ...)`.
  - **Event-Local Timezone Boundaries:** Applies a 24-hour conservative candidate lookback (`calculateCandidateRetrievalLowerBound`) so `calculateTimingFactor` enforces timezone-aware eligibility without prematurely dropping same-evening shows or leaking genuinely past concerts.
  - **Dynamic Cache Isolation:** `export const dynamic = 'force-dynamic'` on `/discover` ensures personalized recommendations are strictly request-scoped and never stored in shared CDN or Next.js ISR caches.
  - **Authenticated Server Actions (`app/discover/actions.ts`):**
    - `updateRecommendationPresetAction`: Validates presets with `isValidScoringPreset()` and persists `artist_first` for the Artists preset.
    - `updateTravelRadiusAction`: Validates integer within [5, 500] miles and updates profile.
    - `updateTypicalBudgetAction`: Validates budget <= $1,000 (or null), updating strictly `maxNormalTicketPrice` while isolating `maxFavoriteArtistPrice` and `maxSpontaneousPrice`.
    - `getPersonalizedRecommendationsAction` & `getPublicDiscoverAction`: Provides server-side candidate re-ranking.
    - Controlled error boundaries sanitize all client-facing exception messages without leaking SQL details or stack traces, logging diagnostics securely server-side.
  - **Client State Integrity & Candidate-Aware Empty States (`components/discover/PersonalizedDiscoverContainer.tsx`):**
    - Candidate collection integrity is preserved in client state across search and city filter adjustments without re-querying the database or corrupting candidate pools.
    - Result metadata tracks `totalCandidateCount`, `suppressedCount`, and `ineligibleCount` across all refetches.
    - Differentiates three distinct empty states:
      1. *Genuinely Empty Catalog:* `totalCandidateCount === 0` renders `<div data-testid="empty-catalog-banner">`.
      2. *Candidate Pool Ineligible/Suppressed:* `totalCandidateCount > 0 && totalDisplayableCount === 0` renders `<div data-testid="no-eligible-recommendations-banner">` with guidance linking to `/profile/taste` without leaking disliked artist names.
      3. *Client-Side Filter Emptiness:* `totalFilteredCount === 0` renders `<div data-testid="empty-filtered-banner">` with clear-filters action.
    - Decoupled `isStale` state from `errorMessage`: dismissing transient error alerts preserves the persistent `<div data-testid="stale-recommendations-banner">` with its dedicated retry button until a refresh succeeds.
  - **Interactive UI Components (`components/discover/`):**
    - `PersonalizedEventCard`: Localized date/time, price via `formatEventPriceDisplay`, match score formatted strictly as `Match: ${score}/100` (strictly NOT a percentage), concise explanation, valid ticket button (with URL validation, suppressed if cancelled), and expandable "Why this show?" drawer disclosing 4 factor scores, weights, contributions, and truthful missing coordinate messaging.
    - `PersonalizedDiscoverErrorState` & `GuestDiscoverErrorState`: Standalone error boundaries with actionable retry paths, ensuring authenticated failures never masquerade as guest sign-in prompts and public failures never masquerade as empty catalogs.
    - `GuestDiscoverContainer`: Public event listing for signed-out guests with "Make These Recommendations Yours" banner linking to `/login` and `/profile/taste`.
    - **Discovery Mode Lenses (`lib/recommendation/modes.ts`):** Restored the three original user discovery modes ("This Weekend", "Cheap & Nearby", "Worth Planning For") alongside "All Recommendations". Discovery modes act as situational lenses with distinct eligibility criteria and factor weighting overrides:
      - *This Weekend:* Filters concerts occurring between Friday 17:00 and Sunday 23:59:59.999 in event-local timezone for the upcoming weekend. Overrides weights to `{ artist: 0.35, price: 0.15, distance: 0.20, timing: 0.30 }`.
      - *Cheap & Nearby:* Filters concerts within user preferred radius (or 35 mi) with ticket price at or below typical budget (or $35). Overrides weights to `{ artist: 0.20, price: 0.40, distance: 0.30, timing: 0.10 }`.
      - *Worth Planning For:* Filters concerts at least 14 days in advance featuring high-affinity artists (Favorite or Like, score >= 75) or major events (price >= $60 or distance > 50 mi). Overrides weights to `{ artist: 0.60, price: 0.15, distance: 0.10, timing: 0.15 }`.
      - Rendered with interactive mode switcher tabs (`data-testid="mode-tab-${mode.id}"`) in both personalized and guest views.
    - **Anti-Starvation Multi-Tier Quotas (`lib/recommendation/service.ts`):** Partitioned preferred-artist candidate queries into distinct tier quotas: Favorite (up to 100 candidates), Like (up to 75 candidates), and Interested (up to 50 candidates), plus General Catalog (up to 150 candidates). This prevents lower-affinity artists from crowding out must-see favorite acts scheduled further out.
    - **Full Server-Backed Search & City Filtering:** Replaced partial client-side array filtering with server-backed database queries across the full scheduled catalog (`searchQuery`, `city`), backed by `listCities()` on `ICatalogRepository`. Truthfully preserves `isEmptyCatalog` diagnostics.
    - **Accessible Settings Groups:** Semantic `<fieldset>` and `<legend>` markup with `role="group"` and `aria-labelledby` for Travel Radius and Typical Budget button groups.
    - **Separated Spotify Connection & Preference State:** Evaluates `isSpotifyConnected` independently of explicit taste preference count, tailoring onboarding banners for users who linked Spotify vs manual-only users.
    - **Decoupled Utilities:** Extracted `formatEventPriceDisplay` into `lib/utils/price-formatting.ts`, eliminating circular component dependencies on `ScoringInspector`.
- **Review Remediation History:**
  - *Remediation Round 1:* Distinct authenticated vs guest error states, sanitized server action error returns, restored fail-closed integration tests (`throw new Error` when DB offline), authoritative Spotify external ID batch mapping, candidate pool integrity across client filters, conservative candidate retrieval lower bound, mandatory Playwright E2E assertions for seeded events, factor breakdown drawer, `aria-pressed` states, settings persistence across reload, filter clearing, and ticket URL validation.
  - *Remediation Round 2:* Candidate-aware empty states in `PersonalizedDiscoverContainer.tsx`, database-side inner join query completeness for preferred artists (`catalog-repository.ts`) with >1,000 row PostgreSQL integration test (`catalog-rls.test.ts`), decoupled stale-score warning from transient error banners, and E2E mathematical preset ranking inversion proof in `discover.spec.ts`.
  - *Remediation Round 3:* Reliable high-volume fixture cleanup with batched reverse-dependency deletion and deliberate failure resilience in `tests/integration/catalog-rls.test.ts`; bounded multi-page candidate lookback past past/ineligible shows without candidate pool truncation in `lib/recommendation/service.ts`; and corrected chunked artist pagination in `lib/repositories/catalog-repository.ts` with dedicated unit test suite in `tests/unit/catalog-repository.test.ts`.
  - *Remediation Round 4:* Prevented cancelled/postponed events from consuming eligible candidate slots in `lib/recommendation/service.ts` while preserving truthful diagnostic counts; enforced strictly fail-closed PostgreSQL fixture cleanup across all 1,020 seeded IDs in `tests/integration/catalog-rls.test.ts`; corrected guest empty-state messaging in `components/discover/GuestDiscoverContainer.tsx` to distinguish past-only catalogs from active filter exclusions; and added clear status treatment for cancelled/postponed shows in `components/catalog/EventCard.tsx`.
  - *Remediation Round 5:* Filtered cancelled and postponed events out of public Discover browsing in `lib/recommendation/service.ts` (`ev.status === 'scheduled'`), capped public results at requested limits (`events.slice(0, limit)`), preserved accurate empty-catalog metadata, broke the circular component dependency between `EventCard.tsx` and `PersonalizedEventCard.tsx` by moving `isValidHttpUrl` into `lib/utils/url.ts`, and added 9 regression tests in `tests/unit/recommendation-service.test.ts` and `tests/unit/url-utils.test.ts`.
  - *Remediation Round 6 (Architectural & Product Review):* Restored 3 Discovery Modes (*This Weekend, Cheap & Nearby, Worth Planning For*) with factor weighting overrides (`lib/recommendation/modes.ts`); implemented server-backed full-catalog search and city filtering (`listCities()`); partitioned candidate retrieval with dedicated anti-starvation quotas per preference tier (100 favorite, 75 like, 50 interested, 150 general); eliminated scan-limit false negatives by querying scheduled events; fixed E2E radius mutation and reload persistence test; added accessible fieldset/legend semantics to button groups; decoupled Spotify connection status from manual preference count; and extracted price formatting to `lib/utils/price-formatting.ts`.
  - *Remediation Round 7 (Cumulative Review Remediation):* Timezone-aware IANA weekend calculations with Friday 17:00 cutoff and Sunday-night stability in `lib/recommendation/modes.ts`; strict Cheap & Nearby rules (unknown price / distance fail closed, $35 price ceiling, 35-mile radius, guest city matching); Worth Planning For 14-day minimum advance planning horizon with guest major-concert ($60+) / festival discovery; database-level search & status filtering across all candidate retrieval queries; complete paginated city retrieval in `listCities()` across >1,000 catalog rows; and fair candidate allocation across multiple favorite artists.
  - *Remediation Round 8 (Final Targeted Corrections):*
    1. *Discovery-Mode Retrieval Completeness:* Applied mode eligibility filtering during bounded pagination in `retrieveCandidatesWithLookback`, preventing 100+ nonqualifying shows from hiding mode-eligible events.
    2. *Bounded Fair Favorite-Artist Quotas:* Unified favorite-artist candidate queries into a single bounded retrieval query (`FAVORITE_ARTIST_CANDIDATE_LIMIT = 100`) with deterministic fair round-robin quota allocation (`applyFairArtistAllocation`), guaranteeing aggregate bounds $\le 100$ and eliminating excessive per-artist database queries for 3, 20, or 100 favorites.
    3. *Conservative Cheap & Nearby Accuracy:* Enforced PR #11 pricing invariants rejecting contradictory `free_event` markers when positive pricing evidence exists (`minPrice > 0`); rejected claims of "nearby" when unanchored users/guests lack both home coordinates and city filters.
    4. *Complete Database Search:* Paginated `venues`, `artists`, and `event_artists` queries in batches of 1,000 using `.range()` in `SupabaseCatalogRepository.listEvents()`, chunked ID disjunctions in 200-item slices, and double-quoted PostgREST `.or()` parameters to safely support artist and venue names with punctuation (commas, parentheses, quotes).
    5. *Timezone Resilience for Date-Only Windows:* Corrected calendar weekday calculation in `calculateWeekendWindow` to evaluate calendar dates deterministically across all global IANA timezones (e.g. `Asia/Tokyo` on Friday, October 30, 2026).
    6. *Truthful Mode-Empty States:* Separated mode-empty states from genuine catalog-empty states so that a weekend with zero concerts renders the mode-specific empty state rather than claiming the entire catalog is empty.
- **Files Modified/Added:** `lib/utils/url.ts`, `lib/utils/price-formatting.ts`, `lib/recommendation/modes.ts`, `lib/recommendation/service.ts`, `lib/recommendation/engine.ts`, `lib/recommendation/types.ts`, `lib/repositories/catalog-repository.ts`, `lib/repositories/interfaces.ts`, `lib/repositories/memory-repositories.ts`, `app/discover/actions.ts`, `app/discover/page.tsx`, `components/discover/PersonalizedEventCard.tsx`, `components/discover/PersonalizedDiscoverContainer.tsx`, `components/discover/PersonalizedDiscoverErrorState.tsx`, `components/discover/GuestDiscoverContainer.tsx`, `components/discover/GuestDiscoverErrorState.tsx`, `components/catalog/EventCard.tsx`, `components/recommendation/ScoringInspector.tsx`, `tests/unit/url-utils.test.ts`, `tests/unit/price-formatting.test.ts`, `tests/unit/discovery-modes.test.ts`, `tests/unit/recommendation-service.test.ts`, `tests/unit/catalog-repository.test.ts`, `tests/unit/discover-actions.test.ts`, `tests/unit/discover-components.test.tsx`, `tests/integration/personalized-discover.test.ts`, `tests/integration/catalog-rls.test.ts`, `tests/integration/recommendation-scoring.test.ts`, `tests/e2e/discover.spec.ts`, `tests/e2e/taste-auth.spec.ts`, `tests/e2e/smoke.spec.ts`.
- **Verification Summary:**
  - Prettier Formatting: 100% compliant (`npm run format:check`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Strict TypeScript: `tsc --noEmit` clean across entire codebase (`npm run typecheck`).
  - Unit Tests: 510/510 passed across 38 test suites (`npm test`).
  - PostgreSQL Integration Suite: 59/59 passed across 8 suites.
  - Next.js Production Build: Compiled cleanly, 14 routes, `/discover` confirmed dynamic (`npm run build`).
  - Playwright Browser E2E Tests: 11/11 tests passed (`npm run test:e2e`).
  - Full Interactive Browser QA: 20 passed, 1 confirmed expected guard, 0 visual overflows.

---

## 14. Risks & Mitigation Strategies

| Risk | Impact | Mitigation Strategy |
|---|---|---|
| **Ticketmaster API Rate Limits (429) & Doc Inconsistency** | Pipeline failure / blocked key | Discovery API states 5 req/s; FAQ states 2 req/s. Default conservatively to **2 requests/second** (500ms spacing), make limit configurable, and handle HTTP 429 / `Retry-After` with exponential backoff and jitter. |
| **Spotify Development Mode Limitations** | 25-user cap, manual dashboard allowlist, extension review friction | Treat manual user artist preferences (favorite artists, genres) as a first-class supported alternative that functions independently of Spotify OAuth. Do not implement Spotify until PR 4. |
| **Credential Leakage in Logs / Errors** | Exposed API keys or secrets | Query strings containing API keys (e.g. `apikey=...`) must be strictly redacted in logged URLs, errors, and traces (`apikey=[REDACTED]`). |
| **Missing / Incomplete Venue Data** | Malformed canonical venues | Enforce locality requirement: if venue lacks `city`, route candidate to `needs_review` with `missing_venue_locality`. |
| **Dirty External Artist Names** | False merges or duplicates | Precedence to Ticketmaster attraction IDs; normalized matching flags ambiguous names for review. |
| **Missing Price Ranges** | Distorted ranking scores | Explicit missing-data rule: missing price is treated as neutral (0.5 factor) with "Price TBA" explanation, never free (\$0). |
| **Client-Side Secret Leakage** | Compromised credentials | `getServerEnv()` strictly throws if evaluated in browser; zero API keys or service-role keys in public configs. |

---

## 15. Accepted Design Decisions (Repository Owner Approved)

1. **Initial Search Geographic Scope:** Colorado is approved as the initial testing region for manual CLI ingestion runs. Geographic selection remains runtime-configurable; zero Colorado-specific assumptions or fallbacks are embedded in schemas or domain logic.
2. **Controlled Ingestion Trigger:** Manually triggered CLI execution runner (`npm run ingest:ticketmaster`) is approved for PR 1. Automated production background scheduling is deferred to future operational phases.
3. **PR 1 Scope Boundary:** Approved: implement the Ticketmaster API client, adapter, parsing, validation, fixtures, and dry-run behavior. Canonicalization database persistence belongs in PR 2.
4. **Planning PR Branch Precedence:** The planning specification (`docs/phase-2-specification`) must be merged into `main` before creating the first implementation branch (`feature/phase-2-ticketmaster-ingestion`), ensuring the implementation branch inherits the authoritative Phase 2 spec.
5. **Cheap & Nearby Scope Alignment:** Cheap & Nearby is defined as spontaneous local discovery over a default 14-day lookahead horizon with $35 affordability and 35-mile proximity defaults. Candidate retrieval applies the 14-day date restriction in the database query (`toDate: today + 14d`) and geographically constrains before application-side eligibility filtering where practical.

6. **Discovery stays in the viewer's area (owner-approved 2026-11-26, branch `feat/ux-polish`).** When a home location is known (signed-in profile or the city picker cookie), every home-page row and `/search` default to that area: the saved radius for a signed-in user, otherwise `GUEST_REGION_RADIUS_MILES` (60 mi, `lib/location/near-context-constants.ts`). `/search?near=0` ("Anywhere") lifts it; an explicit `city`/`venue` in the URL also lifts it unless `near=1` is set. No location known: catalog-wide, never guessed.
7. **One card per show on the home page.** Date and city rows claim the shows they display; later rows skip them. Price rows (Free, Under $30) may repeat a show. Within a row, listings with the same local date, normalized title and city collapse to one card (display-only; never used for entity resolution).
8. **Visitor-only controls are shown greyed out, not hidden.** Save, ticket alerts and lineup Favorite/Like/Ignore render inert for guests with a pop-out ("Sign in to save your choice") and a sign-in button that returns to the same page (`components/auth/GuestGate.tsx`). "Best match" sorting is disabled for guests.
9. **No-ticket shows link to the show's page on the venue site (owner-approved 2026-11-26).** `events.official_url` stores the venue/promoter page for the show (from venue/promoter sources only; API URLs rejected), fill-if-empty with `event_field_evidence`. Ticket button order: ticket URL, that page, venue website, web search last. Existing rows backfilled by migration `20261201175913` (applied to the hosted database 2026-12-01: 343 of 1,416 shows).
10. **Match score is shown as one compact element.** A ring split by each factor's points plus the rounded match %; hover or click shows each factor's points and a short reason (`components/index/MatchScore.tsx`). Same element on cards, list rows, home cards and the concert page. Never shown for guests or invented.
11. **Dropdowns are site-styled but behave like native selects** (`components/ui/Select.tsx`, Base UI). Motion is CSS-only and respects reduced motion.
12. **Hearts save shows from any card.** Every card (home rows, search grid and list, related shows) has a heart in its top-right corner that saves the show to Saved and stays filled pink. Saved shows and alerts live in one shared store (`components/index/useWatchlist.ts`, persisted in localStorage), so all cards and pages agree and cannot overwrite each other's saves. Visitors see the heart greyed out with the sign-in pop-out.

---

## 16. Acceptance Criteria

Phase 2 will be accepted when:
1. Ticketmaster Discovery API v2 adapter fetches, validates, and parses real live event data into immutable raw ingests and candidates.
2. Canonicalization coordinator atomically persists real Ticketmaster events into Postgres with complete field-level evidence.
3. Repeated ingestion runs are 100% idempotent (zero duplicate events, zero unhandled errors).
4. Spotify taste ingestion securely links user music affinity to canonical artists without leaking tokens.
5. Recommendation scoring generates explainable, multi-factor ranking scores for upcoming concerts.
6. Discover UI displays curated feeds ("This Weekend", "Cheap & Nearby", "Worth Planning For") with visible source provenance and human-readable match explanations.
7. All verification checks pass cleanly with 100% green CI.

---

## 17. Definition of Done

- [ ] All 6 PRs reviewed and merged into `main` with green CI.
- [ ] 0 TypeScript errors (`tsc --noEmit`).
- [ ] 0 ESLint warnings or errors.
- [ ] Prettier formatting verified.
- [ ] Comprehensive unit tests and integration tests passing.
- [ ] `AI_HANDOFF.md` updated after each milestone.
- [ ] `docs/phases/active/PHASE_2_IMPLEMENTATION.md` archived to `docs/phases/completed/` upon phase completion.

---

## 18. Known Technical Debt & Deferred Enhancements

1. **High-Volume Crawl Scheduler:** Automated distributed scheduling for high-frequency promoter/venue crawlers is deferred to Phase 3/8.
2. **Large-Payload Object Storage:** Storing raw HTML/API payloads $>500$ KB in S3/R2 is deferred until payload volume warrants.
3. **Manual Resolution Operator UI:** Human-in-the-loop admin UI for reviewing `needs_review` candidates remains deferred.
4. **Attendance Logging & Multi-Dimensional Experience Signals:** Past concert logging deferred to Phase 4 per `docs/product/attended-concerts-and-reviews.md`.
5. **Save & Dismiss Event Actions:** Saving concerts to personal bookmarks or dismissing unwanted recommendations (scheduled for Phase 2 post-PR #12 / Phase 3).
6. **Recommendation Feedback Loops:** Negative recommendation feedback ("Too expensive", "Not my vibe") to refine scoring weights and preferences (scheduled for Phase 3).
7. **Multi-Day Festival Itinerary Planning:** Day-by-day festival lineups, conflict detection, and schedule curation (scheduled for Phase 3).
8. **Price Drop & Tour Announcement Change Alerts:** Background notifications and watchlist alerting for ticket price changes or new tour announcements (scheduled for Phase 4).
9. **Favorite-Artist Fairness Scaling:** Single bounded 100-event query and fair allocation (`applyFairArtistAllocation`) satisfies the initial launch catalog; multi-query windowed pagination across hundreds of favorite artists is deferred as future scaling debt.
10. **Full-Text Search Migration:** Client-side disjunction query string is chunked in 200-item slices to avoid PostgREST parser limits without an artificial aggregate cap; at Colorado launch scale (~100–300 events), queries operate well within standard 8 KB HTTP buffer limits. Migrating multi-field search to a dedicated PostgreSQL full-text search index (`tsvector`) or RPC is scheduled for Phase 3 national scaling.

