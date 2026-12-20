# HTB 2.0 major-modification audit: public-site consistency and homepage information architecture

**Audit ID:** HTB20-2026-12-20-008  
**Date:** 2026-12-20  
**Actor/session:** Manus sandbox session `sandbox:root:memtiQ2DQSh3rzyv566RUq`  
**Status:** Complete for this frontend work unit; continue with environment-backed browser verification  
**Previous audit:** `2026-12-20-page-navigation-fix.md`  
**Repository:** `https://github.com/HTBCONSULTS/HTB-Consult--1.git`  
**Starting commit:** `796ddf6ea5348183e0910d7fe0209c9e4a47e1f5`  
**Branch:** `main`

## Approved scope

Implement the requested MAJOR MODIFICATION to make the public HTB Academy site professionally consistent with the supplied HTB 2.0 reference: reduce the homepage to a concise overview, move detail to real navbar pages, make pathway names consistent between homepage and Courses, standardize typography, and align the public landing-page styling. Preserve authentication, admin, learner, payment, registration, course, session, database, and backend behavior.

## Research basis

The implementation was informed by the following fetched sources:

- [U.S. Web Design System typography guidance](https://designsystem.digital.gov/components/typography/): clear and consistent headings, legible body text, comfortable reading size, readable line measure, appropriate line height, and intentional whitespace.
- [Arizona State University information-architecture guidance](https://brandguide.asu.edu/elements-guidelines/web/content/information-architecture): organize around user needs, keep URL structure aligned with navigation hierarchy, make top-level navigation represent main pages/sections, and use overview pages for primary topics.
- [Higher-ed landing-page principles](https://gmb.com/insights/6-principles-to-help-you-design-the-perfect-higher-ed-landing-page/): focus each page, structure information hierarchy, maintain visual consistency, highlight benefits, use clear calls to action, and keep pages mobile-friendly.

## Work completed

1. Added `src/lib/pathways.ts` as the authoritative source for the six existing pathway records, including names, descriptions, audiences, aliases, icons, tags, and programme detail.
2. Updated `src/pages/Courses.tsx` to consume the shared source while preserving its `FOLDERS` named export for existing registration-page imports.
3. Reworked `src/pages/Index.tsx` into a concise overview containing the hero, benefits, six shared pathway cards, a short learning-pathway overview, a short Why HTB Academy overview, and focused contact/calendar CTAs.
4. Removed the duplicated homepage pathway metadata and removed the homepage’s long calendar, corporate-training, FAQ, and extended explanatory blocks. Their primary destinations remain the real `/training-calendar`, `/contact`, `/services`, and `/about` routes.
5. Standardized the public landing-page font stack to the HTB 2.0 visual language: system sans body text, Georgia serif display headings, consistent line height, readable paragraph measure, navy/gold/cream surfaces, and shared focus treatment. This applies through `LandingV2.css` to Courses, Learning Pathways, and Why HTB Academy without changing authenticated/admin layouts.
6. No backend, database schema, API contract, permissions, authentication, payment, enrollment, registration, or session code was changed.

## Files changed

- Added `src/lib/pathways.ts`.
- Modified `src/pages/Index.tsx`.
- Modified `src/pages/Courses.tsx`.
- Modified `src/pages/LandingV2.css`.
- Added this audit file.
- No backend files or migrations changed.

## Validation

- `npm run build`: passed, including Vite production build and server TypeScript compilation.
- `npm test -- --run`: passed, 5 test files and 15 tests.
- `git diff --check`: passed.
- Built-entry route smoke check confirmed the application entry is present for `/`, `/courses`, `/services`, `/training-calendar`, `/about`, `/contact`, `/auth`, `/dashboard`, and `/admin`.
- `npm run lint`: failed on 299 existing repository-wide issues, primarily `no-explicit-any` in existing admin and learner code plus an existing Tailwind `require()` rule. The lint output did not indicate that backend behavior was changed; a future cleanup should be isolated from this design unit.
- Browser visual review was not available because the current sandbox has browser access disabled.
- Live database-backed API verification remains blocked because this sandbox has no `DATABASE_URL`; prior server logs show the existing backend exits with `DATABASE_URL is required`. This is an environment limitation, not a frontend/API change in this work unit.

## Database, API, permissions, deployment, and rollback

No database or data changes. No API or permission changes. No backend behavior changes. The change is frontend-only and can be rolled back with a Git revert. It is ready to commit/push after the final repository check. Deployment was not performed in this work unit.

## Open risks and decisions

- The six pathway records remain static presentation metadata, while course counts and published course records remain backend-driven when the existing API/database is available.
- Visual QA should be repeated in a configured environment with `DATABASE_URL`, preferably on desktop and mobile, before production release.
- Repository-wide lint debt predates this work and should not be conflated with the public-site redesign.

## Exact next step

Commit and push this frontend-only work with the required `Co-authored-by: Manus <dev-agent@manus.ai>` trailer. Then verify live course data, authentication, learner dashboard, registration, payment, and admin routes in an environment with the existing database configuration and credentials.
