# QA Review Inputs

Feedback items raised during QA review of the current application, mapped to existing files and backlog tickets so the team can track and address them.

## 1. Performance & Media
1. **Pagination and lazy loading:** Add pagination (e.g., cursor/offset on list endpoints and UI lists) and lazy loading (route-level code splitting / deferred media & component loading).
2. **File compression to KB:** Compress uploaded/served files (images/audio in `apps/api/src/modules/media/` and `apps/web/src/features/admin/MediaLibrary.tsx`, plus public static assets) down to kilobyte-scale targets for low-bandwidth delivery (`JQ-803`, `JQ-305`).

## 2. Notifications
3. **Define notification source and delivery path:** Document and clarify where notifications originate (server events such as assignments, reviews, reports, or achievements in `apps/api/src/modules/notifications/`) and how they arrive at the user (in-app polling/inbox, preferences, or email; see `JQ-708`).

## 3. Public Navigation & Information Architecture
4. **Hamburger menu size:** Reduce the mobile hamburger menu drawer/panel (`apps/web/src/layouts/PublicLayout.tsx`) to three-quarters (3/4) width instead of full width.
5. **Simplify dropdown menus:** Remove unnecessary dropdown items ("four dropdown menus? No need") in `apps/web/src/layouts/PublicLayout.tsx` (currently `About` has 4 items and `Explore` has 3).
6. **Separate FAQ page:** Move FAQ (`#faq` currently inside `apps/web/src/features/public/About.tsx`) to its own dedicated page/route (e.g. `/faq`).
7. **Move "Who it is for" to About:** Move the audience guide (`<RoleGuide />` / `/home#roles`) from `Home` / `Explore` (`apps/web/src/features/public/Home.tsx`, `PublicLayout.tsx`) into the `About` page.

## 4. Contact Form & Inquiry Flow (`apps/web/src/features/public/Contact.tsx` / `JQ-710`)
8. **Fields: Name, Phone, Message (no select options):** Replace the current `I am a…` (`ROLES`) and `Topic` (`TOPICS`) dropdown options with plain `Name`, `Phone`, and `Message` inputs.
9. **Inquiry destination:** Clarify and implement where inquiry messages are routed/stored on the backend (`JQ-710`).
10. **Send button:** Provide a real **Send** action instead of relying on `mailto:` / `VITE_CONTACT_EMAIL`.
11. **Copy message button:** Remove the "Copy message" fallback flow once server-side inquiry submission (`JQ-710`) is live, so users do not have to copy their own message.

## 5. Authentication & Security (Backend)
12. **Password hashing (`bcrypt` vs `argon2`):** QA noted `"bcrypt store then hash passwords (backend)"`. Currently `apps/api/src/modules/auth/auth.service.ts` hashes passwords before storing in `users.password_hash` using `@node-rs/argon2` (`ADR-007`). Confirm with Lead/Backend (`M1`/`M3`) whether to keep Argon2id or switch to bcrypt (and confirm passwords are always hashed before storage, never stored in plaintext first).

## 6. Legal Pages
13. **Standalone Privacy Policy and Terms pages:** Create dedicated pages/routes for **Privacy Policy** and **Terms of Service** (instead of the disclaimer note inside `apps/web/src/features/public/About.tsx`).

## Implementation status

- **1 — Pagination and lazy loading:** Shared pagination is in place for the major list endpoints and screens; routes are lazy-loaded, and lesson media is deferred.
- **2 — File compression:** Admin images are optimized toward 300 KB in the browser. WAV uploads are gzip-compressed losslessly when smaller; MP3/Ogg are already compressed. Public static assets are already small. Targets are best-effort, not a reason to reject otherwise valid uploads.
- **3 — Notifications:** Event sources, preferences, inbox polling, and optional SMTP delivery are documented in [NOTIFICATIONS.md](../NOTIFICATIONS.md). The inbox refreshes every 30 seconds while visible and on tab focus.
- **4–7 — Public navigation:** The mobile menu is 75% width; dropdowns are removed; FAQ is a separate route; audience guidance is on About.
- **8–11 — Contact:** The form uses Name, Phone, and Message; submissions are stored in the admin inbox and optionally forwarded by SMTP. The mailto and copy-message fallbacks are removed.
- **12 — Password hashing:** Argon2id remains in place and passwords are hashed before storage. Do not switch to bcrypt without lead/backend approval.
- **13 — Legal pages:** Privacy Policy and Terms have dedicated routes. Both are explicitly marked as drafts pending DPO/legal review; they are not represented as approved legal advice.

Items that require external action remain open: lead/backend approval of the password-hashing decision, DPO/legal review, and production/staging deployment checks.
