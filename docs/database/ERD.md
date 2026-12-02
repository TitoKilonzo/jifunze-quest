# Database ERD

Generated from `prisma/schema.prisma` (54 tables). The schema is the source of truth.

- `erd.svg`: relationships (open in a browser and zoom).
- `erd.mmd`: full diagram with every column (Mermaid source).

## Changes to the blueprint's ERD

| Change | Reason |
|---|---|
| `classrooms.grade_level` replaces `grade_id` | A `grades` row belongs to one curriculum version. Publishing a new version would strand classrooms on the old one. |
| Added `sessions` | Needed for server-side sessions in HTTP-only cookies. |
| Added `audit_logs` | Section 9 requires audit logs for admin operations. |
| Added `mastery_evidence` | Mastery needs several separate pieces of evidence. |
| `xp_transactions` unique on (learner, source_type, source_id) | Stops the same reward being paid twice (and uses `activities.stable_key` across curriculum versions). |
| `questions.answer_key` | Server only. Never selected for learner responses. |
| Partial unique index: one open attempt per learner and activity | Stops parallel requests bypassing the retake limit. |
| Added `challenges`, `challenge_completions`, `assignments`, `retake_grants` | Classroom challenges (JQ-508), assignments (JQ-703), and retake allowances (JQ-409). |
| Added `users.leaderboard_opt_in`, `leaderboard_alias`, `erased_at`, `guardian_relationships.consent_*`, `contact_messages` | Opt-in pseudonymous leaderboard (JQ-509), parental consent & PII erasure (JQ-805), and 90-day retention public contact inbox (JQ-710). |

Added since the first version: `password_reset_tokens`, `notifications`, `notification_preferences`, `content_reports`, `practical_evidence`, `media_assets`, `challenges`, `challenge_completions`, `assignments`, `retake_grants`, `contact_messages`.

## Relationships

```mermaid
erDiagram
    users ||--o{ user_roles : "userId"
    roles ||--o{ user_roles : "roleId"
    users ||--o{ sessions : "userId"
    users ||--o{ school_memberships : "userId"
    schools ||--o{ school_memberships : "schoolId"
    schools ||--o{ classrooms : "schoolId"
    classrooms ||--o{ classroom_members : "classroomId"
    users ||--o{ classroom_members : "userId"
    users ||--o{ guardian_relationships : "guardianId"
    users ||--o{ guardian_relationships : "learnerId"
    curriculum_versions ||--o{ grades : "curriculumVersionId"
    grades ||--o{ learning_areas : "gradeId"
    learning_areas ||--o{ strands : "learningAreaId"
    strands ||--o{ sub_strands : "strandId"
    sub_strands ||--o{ learning_outcomes : "subStrandId"
    learning_outcomes ||--o{ outcome_competencies : "outcomeId"
    competencies ||--o{ outcome_competencies : "competencyId"
    learning_outcomes ||--o{ outcome_values : "outcomeId"
    values ||--o{ outcome_values : "valueId"
    learning_outcomes ||--o{ lessons : "outcomeId"
    lessons ||--o{ activities : "lessonId"
    activities ||--o{ questions : "activityId"
    questions ||--o{ question_options : "questionId"
    users ||--o{ assessment_attempts : "learnerId"
    activities ||--o{ assessment_attempts : "activityId"
    assessment_attempts ||--o{ learner_responses : "attemptId"
    questions ||--o{ learner_responses : "questionId"
    assessment_attempts ||--o| assessment_results : "attemptId"
    users ||--o{ lesson_progress : "learnerId"
    lessons ||--o{ lesson_progress : "lessonId"
    quests ||--o{ quest_assignments : "questId"
    users ||--o{ quest_assignments : "learnerId"
    users ||--o{ learner_badges : "learnerId"
    badges ||--o{ learner_badges : "badgeId"
    users ||--o{ xp_transactions : "learnerId"
    users ||--o{ mastery_evidence : "learnerId"
    learning_outcomes ||--o{ mastery_evidence : "outcomeId"
    users ||--o{ learner_mastery : "learnerId"
    learning_outcomes ||--o{ learner_mastery : "outcomeId"
    ai_providers ||--o{ ai_models : "providerId"
    users ||--o{ ai_interactions : "learnerId"
    ai_models ||--o{ ai_interactions : "modelId"
    ai_models ||--o{ ai_generations : "modelId"
    ai_generations ||--o{ ai_reviews : "generationId"
    users ||--o{ ai_reviews : "reviewerId"
    ai_models ||--o{ ai_usage_logs : "modelId"
    users ||--o{ audit_logs : "actorId"
    users ||--o{ password_reset_tokens : "userId"
    users ||--o{ notifications : "userId"
    users ||--o| notification_preferences : "userId"
    users ||--o{ content_reports : "reporterId"
    users ||--o{ content_reports : "moderatedById"
    users ||--o{ practical_evidence : "learnerId"
    users ||--o{ practical_evidence : "teacherId"
    learning_outcomes ||--o{ practical_evidence : "outcomeId"
    users ||--o{ media_assets : "uploadedById"
    media_assets ||--o{ questions : "mediaAssetId"
```
