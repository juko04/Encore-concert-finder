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

### 1. `encore-concert-finder.vercel.app` shows an empty site

There are two Vercel projects deploying the same repo:

| Project | URL | Env vars | Result |
|---|---|---|---|
| `encore-concert-finder` | encore-concert-finder.vercel.app | **none** | Homepage says "No upcoming concerts to show right now" |
| `encore-concert-finder-xz6o` | encore-concert-finder-xz6o.vercel.app | Supabase, Spotify, app URL, reviews flag | Works (1,211 upcoming shows) |

The production log for the first one says:
`Invalid public environment configuration: NEXT_PUBLIC_SUPABASE_URL ... is required`.

Fix (5 min): either demo only from `-xz6o`, or copy the env vars into the other project in the
Vercel dashboard and redeploy. Spotify login only works on the domain that `SPOTIFY_REDIRECT_URI`
and `NEXT_PUBLIC_APP_URL` point to, so check those match the URL you present.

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
| U4 | Concert page shows developer-style details: `Timezone: America/Denver`, `Coordinates: 39.7533, -104.9925`, `Age policy: Not listed`. Signed out, the left column has a large empty area under the title. | Hide coordinates, the timezone line (or show only when it differs from the viewer's), and "Not listed" age policy. Show a short "Sign in to see your match score" panel in the empty area. | 30 min |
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

## Suggested order

1. P0 #1 and #2 (configuration only, no code).
2. U1, U3, U8, A2, A3, S1: about 1.5 hours together, low risk.
3. U2, U4, A1, U6, U7: about 3 hours.
4. S2, S3, U5, U9, U10 if time allows.
