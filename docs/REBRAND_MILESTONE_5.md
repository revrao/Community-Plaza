# Community Plaza — Milestone 5 final local regression

The approved Milestones 1–4 (including Profile C4) are the starting state. Milestone 5 is confined to local release verification and necessary fixes. No repository rename, deployment, external service changes or schema changes were performed.

## Resolved release defects

- Demo Mode dependency graph: the shared `EventPhoto` used to import the production event-cover URL helper, even when the demonstration only had local registry images. Split the production cover renderer into `src/components/event-cover-photo.tsx`. Shared `EventPhoto` and `EventCard` default to registry-approved local images; authorized production discovery, event detail and profile cards explicitly provide the cover presentation adapter. No route names, image decisions, caching rules, image URLs, thumbnail variants or permission logic changed. The unchanged recursive dependency test now passes. Isolated browser verification observed no production API or auth endpoint requests during Demo Explore/detail navigation. Update `docs/IMAGE_POLICY.md` to reflect the implementation split; existing image registry approvals and checksums remain valid.
- Rebrand audit: two historical DB registration messages contain the old display brand. Normalize that wording at the event/organizer UI boundary (`registrationErrorMessage` in `src/lib/auth.ts`), leaving migrations and technical identifiers intact. Match category label text to the approved body text `#203536`; all seven category accent colors stay exact. Existing legacy cookie/storage/registration identifiers, private schema, package/config names, stable calendar UIDs, historical graphic license descriptions and approved graphics remain for compatibility/history. User-generated data and archived prototypes are outside display-brand renaming. No other application-authored old display brand was found in served UI, metadata or current links. External account templates, URLs and historical hosted test data have not been inspected or modified.
- Accessibility: name the interactive map region and inert its controls while fallback is shown; include the visible avatar initials in the account-menu accessible name; label existing named control groups appropriately. Include weekday abbreviations alongside full weekday accessible names. Contain the visually hidden profile-upload input and eliminate horizontal overflow in editing; the existing accessible Change Profile Picture button continues to open the picker. No layout redesign or new workflow.

## Complete local verification

| Check | Result |
| --- | --- |
| `npm test` (image check, database/security, organizer, recurrence and logic) | Passed |
| Logic tests | 93/93 passed; zero failures, including untouched Demo dependency graph |
| Organizer isolated DB/security assertions | 70 passed |
| Recurrence, publication and cover/storage assertions | 102 passed |
| TypeScript and production build | Passed |
| Image provenance and checksum check | Passed |
| `git diff --check` | Passed |
| Isolated browser access fixture, `PLAZA_AXE=1 node scripts/test-event-access-ui.mjs ../NextStep` | 20 checks passed |

The browser fixture copies the app to a temporary directory and mocks external Supabase transport and cover-storage bytes. It checks actual delivery-route response headers/caching, public versus signed-in thumbnails, anonymous projection, direct detail and role gates, stale responses, sign-out/session expiry/history, disclosure and map controls, covers and keyboard enlargement, and absence of Demo Mode API requests. All eight scoped WCAG 2/2.1 A/AA axe scans passed in the final fixture (Explore desktop/mobile, event detail and cover dialog, Demo Explore mobile, guest login mobile, profile and leaderboard at 320px). The optional checker resolves from the existing local NextStep installation; no package dependency was added. An additional local populated-data mock fixture checked signup, profile editing, leaderboard with long names/large metrics, organizer list, recurring event editor, and admin image approvals at 1280px and 390px. Rechecks of the two affected editor states passed on both widths, with no document-wide horizontal overflow. Across those twelve populated-view scans there were no outstanding automated A/AA findings. Prior desktop/mobile visual captures and C4 browser tests were reused; no additional screenshots were generated. Automated checks are limited to the specified screens and states, not a comprehensive manual accessibility certification.

## Release gates and hosted verification

No known local regression blocker remains. Before final release, authorized hosted/staging verification is still required for deployed Supabase migrations/RLS and SQL functions, live sign-up/confirmation/password and Google OAuth flows (callbacks, email sender/templates and redirect URLs), cookie refresh/sign-out and history in real browsers, deployed proxy/CDN cache directives and public/signed-in/reviewer image access with actual private storage, Mapbox token/tiles and bounded usage, explicit Demo opt-in and location permission/geocoding, and representative organizer, attendance, recurring-event and administration workflows on controlled staging records. Confirm deployed brand metadata, favicon, external service labels/domains, and that no historical test data is unintentionally public. Existing user/Google avatars remain unverified user content per image policy, and approved stock photos retain their exact provenance records. No hosted services were accessed during Milestone 5. Hosted verification requires separate approval and suitable non-production data/configuration. Repository renaming, production/external configuration and deployment remain deferred to approved subsequent work.

The three pre-existing untracked paths (`docs/photo-review/`, `scripts/test-cleanup.mjs`, `supabase/admin/test-data-cleanup/`) were preserved. No staging, commits or pushes.
