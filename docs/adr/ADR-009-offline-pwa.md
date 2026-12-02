# ADR-009: Offline and PWA strategy

**Status:** Proposed (team sign-off pending; design & low-bandwidth plan complete for JQ-803)

## Context

Many primary-school learners and teachers connect over shared, slow, or intermittent mobile networks on low-cost devices. Pages must remain usable at 360 px width, keyboard-accessible, and fast to load without inflating initial JavaScript payloads or weakening assessment security.

## Decision

1. **No offline assessment caching or client-side grading in Release 1.**
   - All `/api/*` responses carry `Cache-Control: no-store`.
   - Never cache answer keys, other learners' progress, session tokens, or ungraded attempts in browser storage or a service worker.
   - Grading, XP awards, attempt limits, and retake grants remain strictly server-authoritative.

2. **Route-level code splitting & asset budgets for low bandwidth.**
   - Portal routes (`/learner/*`, `/teacher/*`, `/parent/*`, `/admin/*`) use `React.lazy` with `<Suspense>` so first-time visitors and sign-in screens do not download admin, teacher, or chart bundles up front.
   - Static `/assets/*` bundles carry immutable hashes with `maxAge: "1y"`, while `index.html` uses short-lived caching (`maxAge: "1h"`).
   - Media uploads are capped (`<= 5 MB` image, `<= 15 MB` audio) and require `altText` or `transcript` so learners on text-only or muted devices still understand every question.

3. **Future PWA scope (Release 2+).**
   - A service worker may pre-cache only the static application shell (`/`, `/assets/*`, icons, stylesheets) using a network-first strategy for HTML and cache-first for content-hashed assets.
   - Any future offline lesson reading cache must opt out of `/api/v1/auth/*`, `/api/v1/teacher/*`, `/api/v1/admin/*`, and assessment submission endpoints, and clear all caches on sign-out.

## Accessibility & Low-Bandwidth Verification (JQ-803)

- `e2e/accessibility-low-bandwidth.spec.ts` checks keyboard navigation (`Skip to content` skip link, focusable controls, zero keyboard traps), accessible form labels, 360 px mobile layout without horizontal overflow, and throttled slow-network rendering on public, sign-in, and learner assignment views.
- Shared UI primitives in `packages/ui` enforce semantic headings, `role="alert"` on errors, `role="status"` on loading/feedback states, minimum `44px` (`min-h-11`) touch targets, and `:focus-visible` outlines.
