# HTB 2.0 follow-up audit: pathway colors and course-panel readability

**Audit ID:** HTB20-2026-12-20-009  
**Date:** 2026-12-20  
**Actor/session:** Manus sandbox session `sandbox:root:memtiQ2DQSh3rzyv566RUq`  
**Status:** Complete for this work unit; continue with configured-environment visual verification  
**Previous audit:** `2026-12-20-major-public-site-consistency.md`  
**Starting commit:** `332ff7309d88f844f4e029b2150b42357b9999c1`

## Requested scope

Restore the distinct pathway colors that had been visible on the HTB 2.0 homepage, use the same colors and design language on Courses, improve the expanded programme area shown before registration, prevent low-contrast text/callouts, and audit the public landing-page experience before the next push.

## Landing-page audit findings and fixes

The audit covered the homepage, Courses, Learning Pathways, Why HTB Academy, Training Calendar, Contact, shared navbar styling, shared landing stylesheet, and the existing real route structure.

The main inconsistency was that the homepage tone classes had been removed while the stylesheet still contained the original orange, green, purple, blue, teal, and indigo top-panel mappings. The six shared pathway records now carry stable tone keys, the homepage applies them again, and Courses applies the same keys to folder cards and individual course cards.

The main readability issue was in the expanded programme panel. Its accent background was derived by string manipulation on Tailwind text utility names, which produced fragile combinations and could result in poor contrast. The panel now uses the authoritative HSL accent from the pathway record with standards-based `color-mix()` surfaces, explicit accent borders, readable slate text, a cream header, a white panel surface, and mobile padding rules. The cohort callout is no longer a dark or visually overpowering block with unreadable copy.

The audit also confirmed that the homepage remains concise, detail remains on dedicated routes, the navbar uses real routes rather than hash-only navigation, the six course/pathway names remain sourced from one shared metadata module, and no backend or authenticated application surfaces were changed.

## Files changed

- Modified `src/lib/pathways.ts` to add stable tone keys: `orange`, `green`, `purple`, `blue`, `teal`, and `indigo`.
- Modified `src/pages/Index.tsx` to apply the shared tone class to each homepage pathway card.
- Modified `src/pages/Courses.tsx` to apply shared pathway tone classes to folder/course cards and to refactor programme-panel accents and contrast.
- Modified `src/pages/LandingV2.css` to define the shared six-tone palette and responsive programme-panel rules.
- Added this audit file.
- No backend, database, API, authentication, payment, registration, learner, session, or admin files changed.

## Validation

`npm run build` passed after the color and panel changes. `npm test -- --run` passed with 5 test files and 15 tests. `git diff --check` passed. The standards-based `color-mix()` construction was corrected before final validation to avoid invalid concatenated HSL strings.

The repository-wide lint command remains known to fail on pre-existing issues documented in the preceding audit. Browser review is unavailable in this sandbox, and live `/api/courses` data remains unavailable because `DATABASE_URL` is not configured here. Those limitations do not affect the static color and layout implementation but must be checked in the configured deployment environment.

## Database, API, permissions, deployment, and rollback

No database schema, data, API, authentication, permission, payment, registration, enrollment, session, or admin changes were made. Rollback is a Git revert. This work is ready to commit and push after the final build/test check.

## Exact next step

Commit and push with `Co-authored-by: Manus <dev-agent@manus.ai>`. Then, in the configured environment, verify the homepage six-tone cards, each Courses pathway, the expanded programme panel at mobile width, course registration links, and the existing authenticated/admin routes.
