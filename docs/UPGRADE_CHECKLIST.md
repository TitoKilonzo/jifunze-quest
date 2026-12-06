# Upgrade checklist (branch `upgrade/full-platform`)

A box is ticked only where a check was run on this branch. "Partly" items stay unticked.

## Decisions
- First content: Grade 1 Environmental Activities
- AI tutor: off, behind `AI_TUTOR_ENABLED`
- Accent: Ocean Blue #1565A8 (Polar White 60%, Glacier Blue 30%)
- Hosting: Render

## Rules
- PowerShell; one small commit per task; never commit to main; no push unless asked
- Failing test first; never delete or weaken a test to pass
- New migrations only; keep `assessment_attempts_one_open`
- No secrets in git; no seed or destructive commands on production
- Scoring, XP and unlocks stay on the server; the browser never gets answer keys
- AI stays multi-provider; touch targets at least 48px
- Ask before anything that costs money or cannot be undone

## 1. Consent
- [x] Server policy for the four purposes, with policy unit tests (already on main)
- [ ] Allow and deny test for every purpose on every read and write path
- [ ] DECIDE: existing consent with no per-purpose records (today: blocked until re-consent)
- [ ] DECIDE: learners with no guardian (today: everything denied)
- [ ] DECIDE: guardians who disagree (today: all must grant)
- [ ] Legal review under the Kenya Data Protection Act

## 2. Security
- [x] CSP always sent, framing limited to own origin (tested)
- [x] Duplicate registration gives the same reply (tested)
- [x] Unapproved lessons cannot be published; school listing hides internal ids (tested)
- [x] Production refuses to start without a database (run in a clean copy)
- [ ] Leaderboard ranked in the database per classroom (read in code; no dedicated ranking test)

## 3. Broken features and tests
- [x] Tutor off by default (flag tested)
- [x] `.env.example` added; SMTP and S3 settings present in `render.yaml`
- [x] API and browser tests pass
- [ ] Forgot-password and media upload checked with real SMTP and S3

## 4. 3D learning world
- [x] No 3D switch or 3D wording on screen; it shows automatically and falls back to the list on data-saver or no-WebGL devices
- [x] DEMO notices removed from public, learner, admin and FAQ/Terms screens (the data still says DEMO; lessons are still unverified)
- [x] Island per subject, lesson stops, mascot, quiz reward, hygiene practice game
- [x] Plain list and buttons when 3D is off or WebGL is missing (browser tests)
- [x] Reduced motion handled in code; 3D off switch; no sound
- [ ] Locked stops (the server has no lesson unlock rule yet)
- [ ] Chest, spinning badge, level-up moment
- [ ] Avatar picker (unlocks must come from the server)
- [ ] Mini-game stored with lesson data (today tied to one demo lesson title)
- [ ] Redesign of sign-in, teacher, parent and admin screens (they only get the new shapes)
- [ ] Tested on a low-cost Android phone

## 5. Icons
- [x] favicon.svg, favicon.ico, 180px, 192px, 512px, maskable, logo mark, theme colour
- [ ] Your approval of the design

## 6. Speed
- [x] Compression (auth excluded), public curriculum cache, foreign key indexes (tested)
- [ ] N+1 review, lighter dashboard, pagination review, job queue, image compression
- [ ] Error tracking, rate limit review, load test, restore drill

## 7. Content and gameplay
- [x] Parent adds a child (grade, consent per purpose), child signs in with an issued ID, parent can reset the password (tested; migration adds home_grade_level)
- [ ] Child account creation at registration time (not possible without revealing whether an email exists, so it is the first step after sign-in)
- [ ] Not started, apart from the one practice game (UNVERIFIED content)

## 8. Launch
- [x] Web app manifest and icons
- [ ] Service worker and offline lessons
- [ ] Accessibility and low-bandwidth pass on the new screens
- [ ] Staging smoke test, teacher acceptance, content approval
