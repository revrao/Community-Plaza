# Community Plaza — Milestone 3, Step 3.1 public access hardening

December 19, 2026. The project owner approved Explore A (Compact split), Event Details B (Editorial overview), one Explore search, global search on supporting pages and a compact mobile global search trigger. This step is limited to public data access and regression fixtures. The visual layouts remain pending Steps 3.2–3.4 and separate approval.

## Implementation

- The existing Supabase preview view, discovery RPC, grants and RLS remain authoritative. `getEvents` uses the existing session client's verified `auth.getUser()` result. A missing/failed user verification uses a separate cookie-free client with the existing public key for discovery and cover version lookup. This avoids using a potentially stale authenticated JWT for an anonymous event response or cover lookup. The missing-RPC compatibility branch still uses the public preview view; permission and other RPC failures return no records.
- The public mapper reuses the existing public allowlist, validates and coarsens geographic coordinates to one decimal degree, derives the general place only from those coordinates, and constructs a typed public representation with empty private fields. The shared event structure is retained for existing consumers. Public covers remain resolved through the existing audience-checked RPC; no new public photo URLs are created.
- Discovery API results and global search responses include the verified viewer identity (null for anonymous). Results are accepted only for the matching verified browser identity and verification revision. A malformed anonymous event list is rejected, including full-shaped rows with exact coordinates. Public cards, map popup and fallback use an explicit display-area accessor; public distance calculation and marker fitting use coarsened coordinates. Private event fields cannot participate in a public search.
- The session provider increments the current access revision on authentication revalidation, invalidates pending browser results immediately and clears identity, profile and role on sign-out. Explicit sign-out begins invalidation before the SDK promise settles. SDK auth events, token expiry, page focus, visibility changes, history navigation and persisted page restoration trigger verification. A previous authenticated identity changing or being lost revalidates the entire document; explicit account and profile sign-outs use document navigation to clear client router state.
- Discovery and search abort outdated requests, check the verified access revision at response time and exclude old responses from rendering. Discovery retains its current date/filter inputs and map instance during ordinary filtering and same-viewer checks. A stale map is hidden/inert while its audience is unverified. The event-detail screen is tied to its server-verified viewer and hidden/inert during same-viewer verification to preserve the map instance; a different or missing verified identity unmounts the restricted screen and refreshes/redirects as appropriate. Existing server login gate and event permissions remain enabled.

## Verification method and limits

The database tests use isolated PGlite with all existing migrations. The browser fixture `scripts/test-event-access-ui.mjs` copies the actual app to a temporary directory, stubs only Supabase transports and removes the proxy in that isolated copy. It uses fictional records, a fabricated public and signed-in-only cover version, synthetic auth events/cookies, blocked non-local requests, and no production credentials or data. The real discovery APIs, SSR/RSC, SessionProvider, HeaderSearch, Explore, map fallback and event-detail routes/components are exercised. The fixture checks the normal and missing-RPC paths, fail-closed behavior, member data, malformed and wrong-audience responses, sign-out, expiry, stale requests, history and simulated persisted-page restoration. It is reproducible via `node scripts/test-event-access-ui.mjs /path/to/project-with-playwright` using an existing Playwright installation. Browser back/forward navigation is actual; the persisted `pagehide`/`pageshow` event pair simulates BFCache restore because Chromium automation may not cache the page.

Previously authorized data already received into a browser cannot be recalled from devtools, screenshots or earlier copies. During same-account revalidation, event detail stays mounted but hidden/inert to avoid repeatedly initializing Mapbox; on identity loss/mismatch it is removed and the document is revalidated. The public title policy and public-cover moderation continue to require care if organizers put private content into deliberately public fields. Hosting migration state, real Supabase refresh/cross-tab behavior, browser-specific BFCache behavior and deployed cache headers require an approved hosted/staging smoke test. No hosted services were accessed by this step.

The existing documented demo dependency-graph failure remains a release issue. Neither that test nor the flagged event-cover helper is changed.

## Approved design refinements deferred to Steps 3.2–3.4

- Explore A: heading becomes **Upcoming events**; entire row navigates with accessible controls; clearly present active category/date/distance selections; shorter default map retains expansion and appropriate sticky behavior; long titles and differing image aspect ratios are supported. Keep one Explore search, global search on supporting pages, and compact mobile global search trigger.
- Event Details B: title and key information lead; use clear event-registration labels distinct from account creation; provide an accessible image enlargement for authorized viewers via the same versioned and authorized cover delivery route; preserve attribution and remove unnecessary cover labels; capacity and verified attendance points are visually secondary. Keep the complete event cover without cropping and retain all event details, organizer/external listing/recurring/date selection and action behavior.

No database migrations or RLS/grant changes are proposed. Do not proceed with the layout steps until explicitly approved.

## Final local regression results

| Check | Result |
| --- | --- |
| `npm run check:images` | Passed |
| Database and security suite | Passed |
| Organizer database checks | 70 passed |
| Recurrence and cover checks | 102 passed |
| Application logic | 90 passed, 1 known pre-existing failure (91 total) |
| `npm run typecheck` | Passed |
| `npm run build` | Passed |
| `node scripts/test-event-access-ui.mjs ../NextStep` | 14 passed, including same-viewer stale-response rejection, explicit and cross-tab logout, expiry, actual back/forward and simulated persisted page restore |
| `git diff --check` | Passed |

The three pre-existing untracked paths `docs/photo-review/`, `scripts/test-cleanup.mjs` and `supabase/admin/test-data-cleanup/` were left untouched. No staging, commits, pushes, deployments or production configuration changes were performed.
