# Community Plaza rebrand — Milestone 2 shared design system

December 19, 2026. The approved identity and layout structure from Milestone 1 are carried forward. The Explore map height, event detail cover cropping and other page-specific refinements remain planned for subsequent milestones.

## Design tokens

All shared semantic color, radius, shadow, spacing and font tokens live in `src/app/globals.css`. `src/app/product.css` uses those tokens and retains its responsive layout refinements.

| Role | Value |
| --- | --- |
| Primary / focus | `#06434A` |
| Secondary accent | `#389B91` |
| Surface | `#FFFFFF` |
| Selected and highlighted | `#E8F4F1` |
| Page background | `#F5F8F7` |
| Border / separator | `#DCE6E3` |
| Primary text | `#203536` |
| Muted text | `#496463` |
| Control boundary | `#738984` |
| Primary hover | `#04343A` |
| Accessible accent text | `#236D65` |
| Success / background | `#166746` / `#E9F7EF` |
| Warning / background | `#865406` / `#FFF4D9` |
| Error / background | `#9D283C` / `#FFF0F1` |

The system uses the existing system sans-serif font stack, 8px standard corners, 5px compact corners, shared 8/12/16px spacing values, and two subdued shadows for floating surfaces. Circular avatars and location markers retain their functional shapes. All seven category IDs, labels, icons and exact color values remain in `src/lib/categories.ts`; the CSS retains category-specific blue and purple shades for legacy category classes, the Google sign-in mark color, and neutral Mapbox attribution. The location-picker pin takes its primary color from the CSS token.

Shared controls, active navigation, search suggestions, tabs, forms, tags, overlays, headers and cards use the new palette. Selected controls have underlines, inset indicators, font weight or clear status labels as well as color. Existing semantic attributes and focus interactions are preserved. The event card and cover-review status tags now use warning/error colors appropriate to their displayed labels.

## Contrast verification

Ratios are calculated with WCAG relative luminance. Automated regression coverage is in `tests/ux-details.test.ts`.

| Foreground / background | Ratio |
| --- | ---: |
| Body text / white | 12.93:1 |
| Body text / page | 12.10:1 |
| Muted text / white | 6.39:1 |
| Muted text / selected | 5.67:1 |
| White / primary button | 11.00:1 |
| White / primary hover | 13.48:1 |
| Primary link / page | 10.29:1 |
| Primary focus / selected | 9.76:1 |
| Control border / white | 3.72:1 |
| Control border / page | 3.48:1 |
| Control border / selected | 3.31:1 |
| Accessible accent text / selected | 5.41:1 |
| Success / success background | 6.21:1 |
| Warning / warning background | 5.84:1 |
| Error / error background | 6.78:1 |

Secondary teal on white has 3.35:1 contrast and is used for accents. Normal-size button and link text uses primary or the darker accessible accent. The lighter separator is decorative; visible form field boundaries use the dedicated stronger control color. Category icons are accompanied by category text, and pins retain distinct category symbols. This is a scoped design-system contrast check.

## Scope and verification

The browser previews use the real shared components in a temporary local fixture with fictional events, simulated authentication and blocked external browser requests. The production Explore and event-detail views intentionally exercise the existing map fallback because no Mapbox token is used by the fixture; the Demo Mode map opt-in remains visible. Hosted map tiles and authentication were outside this local check.

Milestone 1's documented demo dependency-graph failure in `tests/demo.test.ts` remains unchanged, including the flagged event-cover URL helper. Investigation and resolution are required before final release. Database migrations, roles, RLS, user data, event management, image policy and brand assets remain unchanged by Milestone 2.

| Check | Final result |
| --- | --- |
| Image provenance | Passed |
| Database and security suite | Passed |
| Organizer database assertions | 70 passed |
| Recurrence and cover assertions | 102 passed |
| Application logic | 88 passed, 1 pre-existing failure |
| Shared token and contrast regression | Passed |
| TypeScript | Passed |
| Production build | Passed |
| Organizer browser fixture | 50 passed |
| Design system browser previews | 10 passed (five views at desktop and mobile widths) |

The browser fixture also verified the primary button's focused and hover styling, secondary hover styling, active tabs, interest selection, and Explore/Demo Mode category selection and reset.
