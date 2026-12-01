# Team task allocation

Replace M1 to M6 with names. Every module has one directly responsible person, and a different person reviews it.

## Role areas

| Role | Owns |
|---|---|
| Lead | Architecture, schema and migration reviews, security and release standards, PR review. Modules: shared, middleware. |
| Frontend | `apps/web`: design system, learner experience, sign-in screens, responsive and accessible UI. |
| Backend | `auth`, `users`, `schools`, `notifications`, curriculum API support, storage. |
| Curriculum | `curriculum`, `learning`, `assessments`, content files, lesson player and question types. |
| AI & Gamification | `ai`, `ai-providers`, `gamification`, `progress`. |
| QA & DevOps | Tests, `.github`, deployment, monitoring, `analytics`, integration. |

## Team of 4

| Member | Name | Roles | P0 pts | Total pts | Tickets | Default reviewer |
|---|---|---|---|---|---|---|
| M1 | | Lead + Backend | 26 | 50 | JQ-106, JQ-108, JQ-211, JQ-409, JQ-612, JQ-701, JQ-708, JQ-805, JQ-806, JQ-808, JQ-809 | M2 |
| M2 | | Frontend | 28 | 64 | JQ-105, JQ-109, JQ-111, JQ-112, JQ-305, JQ-408, JQ-702, JQ-703, JQ-704, JQ-710, JQ-802, JQ-803 | M3 |
| M3 | | Curriculum + QA & DevOps | 32 | 64 | JQ-107, JQ-110, JQ-206, JQ-208, JQ-209, JQ-210, JQ-304, JQ-309, JQ-310, JQ-705, JQ-707, JQ-801, JQ-804, JQ-807 | M4 |
| M4 | | AI & Gamification | 8 | 58 | JQ-505, JQ-506, JQ-507, JQ-508, JQ-509, JQ-605, JQ-607, JQ-608, JQ-609, JQ-610, JQ-611 | M1 |

## Team of 5

| Member | Name | Roles | P0 pts | Total pts | Tickets | Default reviewer |
|---|---|---|---|---|---|---|
| M1 | Delmus Ogora | Lead | 28 | 40 | JQ-107, JQ-110, JQ-211, JQ-507, JQ-509, JQ-612, JQ-710, JQ-801, JQ-805, JQ-808, JQ-809 | M3 |
| M2 | Solomon Mutie | Frontend | 22 | 50 | JQ-109, JQ-111, JQ-112, JQ-409, JQ-702, JQ-703, JQ-704, JQ-705, JQ-802, JQ-803, JQ-807 | M1 |
| M3 | Tito Kinyambu | Backend | 12 | 52 | JQ-105, JQ-106, JQ-108, JQ-304, JQ-305, JQ-408, JQ-701, JQ-708, JQ-806 | M1 |
| M4 | Eugine Wema | Curriculum + QA & DevOps | 24 | 42 | JQ-206, JQ-208, JQ-209, JQ-210, JQ-309, JQ-310, JQ-707, JQ-804 | M3 |
| M5 | Wanjiku Kamande | AI & Gamification | 8 | 52 | JQ-505, JQ-506, JQ-508, JQ-605, JQ-607, JQ-608, JQ-609, JQ-610, JQ-611 | M3 |

Delmus Ogora (M1) and Tito Kinyambu (M3) review pull requests and confirm the code works. Delmus pairs with Tito on JQ-105, with Eugine on JQ-209 and JQ-211, and with Wanjiku on JQ-610 and JQ-612. Anything touching Prisma migrations, authentication or children's data needs review from both.

Changes from the generic Team of 5 split: JQ-710 and JQ-801 moved to M1, and JQ-106 moved to M3.

## Team of 6

| Member | Name | Roles | P0 pts | Total pts | Tickets | Default reviewer |
|---|---|---|---|---|---|---|
| M1 | | Lead | 18 | 28 | JQ-107, JQ-211, JQ-509, JQ-607, JQ-612, JQ-805, JQ-809 | M2 |
| M2 | | Frontend | 18 | 38 | JQ-109, JQ-702, JQ-703, JQ-704, JQ-705, JQ-802, JQ-803, JQ-807 | M3 |
| M3 | | Backend | 12 | 48 | JQ-105, JQ-106, JQ-108, JQ-408, JQ-409, JQ-701, JQ-708, JQ-710, JQ-806 | M4 |
| M4 | | Curriculum | 16 | 38 | JQ-206, JQ-208, JQ-209, JQ-210, JQ-304, JQ-309, JQ-310 | M5 |
| M5 | | AI & Gamification | 8 | 42 | JQ-505, JQ-506, JQ-507, JQ-508, JQ-605, JQ-609, JQ-610 | M6 |
| M6 | | QA & DevOps | 22 | 42 | JQ-110, JQ-111, JQ-112, JQ-305, JQ-608, JQ-611, JQ-707, JQ-801, JQ-804, JQ-808 | M1 |

## How the load was balanced

The blueprint's role pairings alone gave very uneven work. Tickets stay with their area owner unless moving one to a related role evened things out. The lead carries less because of review duty. A few tickets therefore sit with someone outside the area: the **Roles** column is their home area, and the ticket list is what they build. Where a ticket moved, the area owner reviews it.

## Rules

- The technical lead also reviews every database migration, security-sensitive change and API contract.
- At least one independent reviewer per pull request.
- 30-minute architecture and integration meeting every week.
- Nobody should be the only person who understands a subsystem: document and test it.