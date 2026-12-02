# JQ-808: User Acceptance Testing (UAT) & Demonstration Script

**Ticket:** JQ-808 — User acceptance testing and demonstration  
**Owner:** Lead (`M1`)  
**Prerequisites:** Seeded environment (`npm run db:bootstrap && npm run db:seed`), published Grade 1 curriculum, demo school & classroom enrolled.

---

## 1. Demonstration & UAT Walkthrough

Run this end-to-end script with teachers, parents, and school administrators on the running application:

| Step | Actor | Action in UI | Expected Outcome | Pass / Issue # |
|---|---|---|---|---|
| **1. Public exploration** | Visitor | Open `/home`, filter Grade `1` → `Environmental Activities`, answer practice question (`4 + 3 = 7`), open `/contact`, submit an inquiry. | Curriculum outline updates; instant feedback shown without signing in; contact form accepts submission and states 90-day retention. | |
| **2. First sign-in & password hygiene** | Admin / User | Create a new learner with a school-issued ID in `/admin/users`, search for them in the directory, sign in with temporary password. | Forced redirect to `/auth/change-password`; cannot access `/learner/*` until temporary password is changed. | |
| **3. Learning, media & assessment** | Learner | Open `/learner/dashboard`, launch published lesson, complete activity attempt (including matching/ordering/image/audio where present), submit answers. | Correct score, feedback, XP ledger reward, badge/quest progress updated; repeat submission does not award duplicate XP (`duplicate: true`). | |
| **4. Re-version stability (`JQ-211`)** | Admin + Learner | Import & publish a second curriculum version keeping the same `stableKey` activity; learner completes the same activity again. | Score is recorded for the new attempt, but XP and `MasteryEvidence` count do not inflate for unchanged work. | |
| **5. Mastery & teacher review (`JQ-507`)** | Teacher | Sign in at `/teacher/dashboard`, open learner report, inspect mastery explanation (`3+ evidence, <60 / 60-79 / 80%+`), record practical evidence, grant an extra retake try, create an assignment & challenge. | Mastery updates from evidence; assignment appears in `/learner/assignments`; extra try unlocks locked activity. | |
| **6. Opt-in leaderboard (`JQ-509`)** | Learner | Open `/learner/leaderboard`, verify default opt-out, choose a nickname and opt in, then opt back out. | Only nickname, rank, XP, and level appear—never real names, school IDs, or quiz scores. | |
| **7. Parent consent & erasure (`JQ-805`)** | Parent + Admin | Sign in as Parent at `/parent/dashboard`, toggle child consent, click **Request data erasure**; sign in as Admin at `/admin/users`, run **Erase PII** and **Run retention purge**. | Consent change audited; erasure request notifies admin; erased user loses login/PII while anonymous audit reference remains. | |
| **8. Moderation & contact inbox (`JQ-710`, `JQ-806`)** | Learner + Admin | Submit a content report from a lesson; as Admin open `/admin/reports`, resolve report and mark submitted contact message `REVIEWED`. | Report status updates to `RESOLVED`; contact message updates to `REVIEWED`. | |

---

## 2. Teacher & Stakeholder Sign-Off

| Participant | School / Role | Session Date | Overall Result | Follow-up Notes |
|---|---|---|---|---|
| Ogora Delmus | M1 Lead (Facilitator) | | Script ready | Conduct live walkthrough with partner school teachers |
| _Partner Teacher 1_ | Classroom Teacher | | Pending live session | |
| _Partner Teacher 2_ | Head Teacher / Admin | | Pending live session | |

---

## 3. UAT Issue Log

Record every defect, usability question, or requested wording improvement discovered during the walkthrough:

| Issue ID | Screen / Route | Description | Severity (P0/P1/P2) | Ticket / Owner | Status |
|---|---|---|---|---|---|
| _Example_ | `/learner/lessons/:id` | _Record real findings during live UAT session_ | — | — | — |
