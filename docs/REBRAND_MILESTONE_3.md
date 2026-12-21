# Community Plaza — Milestone 3, Steps 3.2–3.4

The owner approved Explore A (Compact split), Event Details B (Editorial overview), one Explore search field, global search on supporting pages and a compact mobile global search trigger. Step 3.1 public-access hardening remains in effect.

## Changes

- `src/components/explore.tsx`, `src/app/product.css`: compact search and category/date/distance controls, multi-category selection, removable category filters, active-value controls and reset, Upcoming events heading and full-row event links. The desktop split uses a bounded 340–460px default map, with expansion up to 720px and sticky behavior on sufficiently tall desktop screens. Mobile retains its map/list switch. Map selection highlights the associated row and opens the map preview.
- `src/components/shell.tsx`, `src/components/header-search.tsx`, `src/components/ui.tsx`: remove redundant site search from Explore; supporting pages retain the audience-checked global search with a compact mobile trigger.
- `src/components/event-detail.tsx`, `src/components/event-photo.tsx`, `src/components/demo/app.tsx`, `src/app/product.css`: prioritize title, event facts and registration, with a secondary capacity/attendance-points presentation and an editorial cover, venue and organizer column. Uploaded covers use contain rendering, and an authorized viewer can open the full existing versioned detail variant in a labelled native dialog with a close button and Escape support. Existing state-dependent actions and Demo Mode's simulation remain in place.
- `scripts/test-event-access-ui.mjs`: extend the isolated fictional-data browser regression and optional screenshot capture. Cover examples use geometric, non-photographic test artwork served through intercepted existing detail URLs. The fixture blocks requests outside localhost and excludes production credentials.

## Verification

- Targeted logic checks passed for discovery, access, map runtime, UX, cover handling, event actions and calendar behavior.
- `npm run typecheck`, `npm run build`, `npm run check:images` and `git diff --check` passed.
- Isolated database/security tests passed, including 70 organizer assertions and 102 recurrence, cover access and storage assertions.
- Local browser regression: 17 checks passed, including the fictional-administrator Demo Mode smoke check.
- Application logic: 90 passed, 1 pre-existing failure, 91 total. The full `npm test` command reports failure due to this existing test.
- The known failing test is `demo dependency graph contains no production write clients or endpoints` in `tests/demo.test.ts`. Its graph encounters the existing `/api/event-covers/` URL helper in `src/lib/event-covers.ts`. Investigation and resolution remain mandatory before the final release. The test and helper were left unchanged.

The localhost fixture exercises selection using the map fallback, map expansion, mobile list/map switching, active filters and reset, the three cover dimensions, mobile global search, and Step 3.1 anonymous/member contracts and auth transitions. Real Mapbox rendering, geolocation permission behavior, hosted Supabase identity, deployed caching and browser-specific history restoration require a later authorized staging smoke test. Full-page mobile detail captures move the fixed bottom navigation to the end of the captured page to show the complete layout; the actual navigation remains fixed.

No migrations, changes to RLS or grants, external services, staged files, commits, pushes or deployments. The pre-existing untracked paths `docs/photo-review/`, `scripts/test-cleanup.mjs` and `supabase/admin/test-data-cleanup/` were preserved.

## Approved visual refinement

The Explore map panel now has a compact heading with the desktop expansion control. Category, date and distance controls share borders, typography and selected-state treatments. The discovery container is centered at a maximum width of 1360px. A separate, scrollable map body keeps the location list, reference-coordinate disclosure, retry control and collapsed diagnostics reachable; the category legend has its own expandable footer. Public approximate-location wording remains clear in both list and map views, with duplicate per-row warnings removed. The event details layout tightens the space above the description, uses sentence-case section headings, retains the capacity and availability data, and explicitly identifies the full-width cover enlargement button as a dialog trigger. The Demo Mode disclosure is consolidated into its existing toolbar, retaining the presenter controls, exit and opt-in map control.

The browser regression now also checks the large-screen width limit, manual coordinate validation and submission, scrollable controls, diagnostics and legend, visible event capacity, keyboard opening/focus return for the cover, and the existing Demo Controls and exit link. No additional backend or image changes were required.
