# Demo Readiness Audit (2026-12-01)

Scope: quick wins for a live demo in the next few days, covering speed, UI/UX, accessibility and
polish. Minor security items and anything a demo audience would not notice are left out.
Audited against `main` at `673668e` (PR #30) and the live Vercel deployments of that commit.

## How this was checked

- Code read of `app/`, `components/`, `lib/` on `main`.
- Production HTML for `/`, `/concerts/[id]` and `/search?q=rock` fetched from
  `encore-concert-finder-xz6o.vercel.app`, rendered with the production stylesheet in headless
  Chromium at 1366px and 390px, and scanned with axe-core 4.10 (WCAG 2 A/AA + best practice).
  External images were blocked in that render, so the image boxes in the screenshots are empty.
- Vercel runtime logs (last hour only on Hobby), project env var names (values not read),
  Supabase row counts and performance advisors.
- Not measured: real server response times. The audit sandbox could not reach `*.vercel.app` or
  Supabase directly, so no TTFB/Lighthouse numbers are claimed.

Already done on `main` (PR `bc2858a`, `354612f`): loading skeletons on every main route,
parallel queries on the home and concert pages, month-by-month calendar loading. No horizontal
overflow at phone width on any page checked.

---

## P0: do before the demo

### 1. Demo URL: https://encore-concert-finder-xz6o.vercel.app

**Decision (owner, 2026-12-01):** `encore-concert-finder-xz6o.vercel.app` is the only demo and
production URL; all integrations (Supabase, Spotify, reviews demo flag) are configured there.
Reference only this URL in docs, updates and demos.

At audit time a second Vercel project (`encore-concert-finder`) deployed the same repo with no
environment variables, so its homepage showed "No upcoming concerts". It is being deleted by the
owner in the Vercel dashboard (deletion requires the owner's confirmation in Vercel).

### 2. Warm it up before presenting

Vercel Hobby functions cold-start after idle time, so the first page load can be slow. Open the
home, a concert page, search and calendar a few minutes before the demo. Supabase free projects
pause after about 7 days without activity; the database is healthy now (1,365 upcoming events,
last ingest 2026-11-29).

---

## Speed (small, safe changes)

| # | Change | Where | Effort |
|---|---|---|---|
| S1 | Wrap `getAuthenticatedUser` in React `cache()` so one request verifies the session once. Today the page, `getHomeLocation` and `near-context` can each make their own Supabase Auth call for a signed-in user. | `lib/auth/session.ts` | 10 min |
| S2 | Load the first 3–4 card images of the first home row eagerly (`priority`). All 37 home images are `loading="lazy"`, including the ones on screen at load, which delays the largest paint. | `components/discover-home/EventRow.tsx` → `DiscoverEventCard` → `EventImage` | 20 min |
| S3 | Skip the middleware `auth.getUser()` refresh for router prefetch requests (`next-router-prefetch` header). Each hovered or visible link currently costs an extra Supabase Auth round trip for signed-in users. | `middleware.ts` | 20 min, needs a test |

The Supabase advisors (unindexed foreign keys, RLS `auth.uid()` initplan) do not matter at this
data size and can wait.

---

## UI/UX (visible in a demo)

| # | Issue seen | Fix | Effort |
|---|---|---|---|
| U1 | **Prices print unformatted**: `$55.3`, `$24.02`, `$14.13`; ranges as `$24.02–$89.5`; free shows as `Free ($0)`. 249 upcoming shows have prices with cents. | In `formatIndexPrice` (`components/index/formatters.ts`) format amounts with `Intl.NumberFormat` (whole dollars when the amount is whole, otherwise 2 decimals, or round to whole dollars for cards). Show `Free`. | 30 min + tests |
| U2 | **"Mixed" is the most common genre badge** on the homepage (18 cards). Causes: artist sub-genres become a second label (Oliver Hazard: `Folk` + `Alternative Folk`; Soccer Mommy: `Alternative` + `Indie Pop`) and Ticketmaster's placeholder `Rock` + `Pop` on unclassified artists (Pig Destroyer, Black Breath). | In `lib/genres/catalog-genres.ts`, for small bills use the event genre, then the headliner's first genre, before falling back to "Mixed". Treat the exact `Rock`+`Pop` pair as unknown. | 1 hr + tests |
| U3 | City picker in the header is an **empty pill** until JavaScript loads (label is `' '` before mount). | Render "Set your city" as the pre-mount label, then switch to `Near: …` after mount. | 10 min |
| U4 | Done: coordinates and timezone rows removed in PR #25; signed-out visitors now see a "Sign in to see your match" panel instead of empty space, and "Age policy: Not listed" is hidden; the "Timezone: …" line was removed in the follow-up PR |
| U6 | Done: title template (`%s · Encore`), titles on search, calendar, saved, preferences, taste and sign-in; concert tabs read "Headliner · Venue · Fri, Dec 4"; Open Graph site defaults and per-concert preview text/image. Follow-up: unbilled shows are titled by their first act, the same as the page |
| U7 | Done: branded `app/not-found.tsx` (unknown routes return HTTP 404) and `app/error.tsx` with retry. A missing concert still returns HTTP 200 because its loading screen streams first (unchanged from `main`) |
| A1 | Done on light pages: text-sized `text-zinc-400` → `text-zinc-500` (`zinc-600` on grey chips), including calendar out-of-month days; icons and dark `/discover` and `/hub` unchanged. axe shows no violations on locally built `/`, `/search`, `/calendar`, `/saved`, `/login`, `/preferences` and the 404 page (without catalog data) |
| U5 | Search results grid: each card is very tall (16:9 image across half the content width), so only 2 results show above the fold at 1366px. "Check ticket prices" is in a monospace font. | 3 columns at `xl`, or a shorter image (`aspect-[2/1]`); use the normal font for the price line. | 20 min |
| U6 | Every tab is titled "Encore — Concert Finder". No Open Graph tags, so a shared demo link shows a bare preview. | `generateMetadata` on `/concerts/[id]` (headliner · venue · date) and titles on search/calendar/saved; `openGraph` in the root layout. | 30 min |
| U7 | No `not-found.tsx` / `error.tsx`, so a bad link shows Next's default black-and-white 404. | Add branded `app/not-found.tsx` and `app/error.tsx` using the header and a "Back to concerts" link. | 20 min |
| U8 | Mobile browser bar and overscroll are dark navy (`themeColor: #090d16`, `body bg-slate-950`) while every page is light (`#fafaf9`). | Set `themeColor` and the body background to `#fafaf9` in `app/layout.tsx` / `globals.css`. | 5 min |
| U9 | Dates never say "Tonight" or "Tomorrow" (today's show reads "Tue, Dec 1"). | Relative label in the date formatter, computed in the venue timezone. | 30 min |
| U10 | Raw ticket titles still appear as headliners, e.g. "Decibel - Metal & Beer Festival: Day 1 Pass (12-04)". | Data clean-up or a title rule after PR #30's festival titling. | Check first |

---

## Accessibility (axe-core results)

| # | Finding | Fix | Effort |
|---|---|---|---|
| A1 | **Colour contrast**: 2 failures on home, 18 on a concert page, 118 on search. Main cause is `text-zinc-400` (#a1a1aa, 2.56:1 on white), used in 166 places: the header's "// INDEX" and "CURATED LIVE MUSIC", card subtitles and secondary text. | Use `text-zinc-500` (4.8:1 on white) for text. Keep `zinc-400` only for icons and borders. | 45 min |
| A2 | **Search filters have no programmatic labels**: 5 `<select>`s and the "Include shows outside budget" checkbox (critical in axe). The visible headings are not linked to the controls. | Add `id` + `<label htmlFor>` (or `aria-label`) in `components/index/SearchClient.tsx`. | 20 min |
| A3 | Search page has two `<main>` landmarks, one nested (`SearchClient.tsx:1095` inside `app/search/page.tsx:164`). | Change the inner one to `<section aria-label="Results">`. | 5 min |

---

## Status (updated 2026-12-01, after PR #25 `feat/ux-polish` merged)

| Item | Status |
|---|---|
| P0 #1 | Done: demo URL is `-xz6o`; the duplicate Vercel project was deleted by the owner |
| U1 | Card prices fixed in PR #25; match-score explanations ("Tickets from $55.3") fixed on `claude/brave-mccarthy-rckxia` |
| U2 | Fixed in PR #25 (badges name up to two genres instead of "Mixed") |
| U3 | Fixed in PR #25 (server-resolved label before mount) |
| U4 | Coordinates and timezone rows removed in PR #25; signed-out empty area not rechecked |
| U8 | Fixed on `claude/brave-mccarthy-rckxia` (theme colour, manifest and body background are `#fafaf9`) |
| A2 | Dropdown labels fixed in PR #25; search box and custom date inputs labelled on `claude/brave-mccarthy-rckxia` |
| A3 | Fixed on `claude/brave-mccarthy-rckxia` (results column is a labelled `<section>`) |
| S1 | Fixed on `claude/brave-mccarthy-rckxia` (`getAuthenticatedUser` wrapped in React `cache()`; the root layout and page now share one auth check) |

Found on production after PR #31 and fixed in the follow-up: greyed-out guest-only buttons
(`GuestGate`, from PR #25) had no accessible name (axe `aria-command-name`); they now take the
control's text or `aria-label`, falling back to the sign-in message.

## Suggested order

1. P0 #1 and #2 (configuration only, no code).
2. U1, U3, U8, A2, A3, S1: about 1.5 hours together, low risk.
3. U2, U4, A1, U6, U7: about 3 hours.
4. S2, S3, U5, U9, U10 if time allows.
