# Community Plaza rebrand — Milestone 1 verification

Completed locally on December 19, 2026. The project owner approved the supplied artwork's vector rendition and circular favicon before integration.

## Brand assets and compatibility

- `public/images/brand/logo.svg` and `public/images/brand/favicon.svg` are verbatim copies of the approved SVG previews. Their only authored fills are `#06434A`, `#389B91` and `#FFFFFF`. Their provenance and SHA-256 checksums are recorded in `src/lib/image-registry.ts`.
- Both application headers use `src/components/brand.tsx`, and root metadata declares the SVG favicon and Community Plaza application name. Only the two new public branding asset paths are excluded from the auth proxy. Brand graphics are excluded from event-photo selection.
- Authentication cookie names, calendar event UIDs, storage identifiers, database registration values, SQL migrations, existing event photography and user avatars retain compatibility. User and Google avatars remain unverified user content under the existing image policy.
- App-controlled wording, browser titles, registration labels and calendar product/download branding use Community Plaza. Existing internal and historical references retain their original names.

## Validation

| Check | Baseline | Final |
| --- | --- | --- |
| Image provenance | Passed | Passed |
| Database suite | Passed | Passed |
| Organizer database checks | 70 passed | 70 passed |
| Recurrence and cover checks | 102 passed | 102 passed |
| Application logic | 87 passed, 1 failed | 87 passed, 1 failed |
| TypeScript | Passed | Passed |
| Production build | Passed | Passed |
| Offline organizer browser fixture | — | 50 passed |

Production and Demo Mode headers were tested in an isolated browser fixture at widths of 320, 390, 768, 901 and 1440 pixels. All ten views showed the approved logo within the header without overlap or header overflow, with the correct destination and favicon metadata. The fixture used local fictional data and simulated admin access exclusively in the temporary copy. Hosted authentication was outside this local verification. The SVG favicon was rasterized for inspection at 16×16 and 32×32 pixels. The 16px version retains the circular two-tone composition with reduced fine detail; individual architectural and people details are more discernible at 32px. No changes to the approved favicon were made.

The production build's compiled proxy matcher was checked against both exact new static asset paths and existing protected page and API paths. Both brand files are excluded; protected routes continue to match.

## Open issue before final release: demo dependency-graph test

`tests/demo.test.ts` contains the failing test `demo dependency graph contains no production write clients or endpoints`. It fails on the pre-rebrand baseline and the final Milestone 1 run with the assertion that `src/lib/event-covers.ts must stay a pure demo/presentation module`.

The test recursively inspects imported modules and rejects source containing patterns including `/api/`. The existing event-cover helper contains application URL construction and validation for `/api/event-covers/`. Investigate whether the dependency allows production requests from the demonstration or whether the source-pattern check is overbroad. Confirm demo isolation and resolve the underlying test failure before final release. The failing test and the existing event-cover helper remain untouched by this milestone.

## Deferred work

Milestone 2 requires separate approval. The subsequent Milestone 3 scope includes Explore map height and event detail cover cropping refinements. Repository renaming, website URL and external service branding changes, and deployment are deferred to their approved milestones.
