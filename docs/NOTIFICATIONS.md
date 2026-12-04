# Notifications

## Event sources

Notifications are created by backend services; the browser cannot create or alter notification records.

| Event                                                          | Recipient                          | Source                              |
| -------------------------------------------------------------- | ---------------------------------- | ----------------------------------- |
| A teacher creates a classroom assignment                       | Learners enrolled in the classroom | `schools/assignments.service.ts`    |
| A learner's activity is graded or a teacher grants extra tries | The learner                        | `assessments/assessment.service.ts` |
| An administrator enrolls a user in a classroom                 | The enrolled user                  | `schools/admin.service.ts`          |
| A guardian requests a child's data erasure                     | Platform administrators            | `schools/schools.service.ts`        |
| An administrator updates or completes an erasure request       | The guardian                       | `users/users.service.ts`            |

Quest, badge, and challenge completions appear immediately in the graded activity result. They do not currently create a separate inbox notification.

## Delivery

- **In-app inbox:** Events are stored as rows in `notifications` and read through the authenticated, paginated `GET /api/v1/notifications` endpoint. The web inbox fetches on entry, polls every 30 seconds while visible, and refreshes when the tab becomes visible. Users can mark individual messages as read.
- **Email:** Optional and disabled by default. If SMTP is configured and the user enables email, the backend attempts delivery for enabled event categories. Delivery is best-effort: failures are logged, and there is no queue or retry mechanism.
- **Not implemented:** Browser push, SMS, and a real-time WebSocket stream.

## Preferences and access

`POST /api/v1/notifications/preferences` updates global in-app/email switches and assignment, result, and erasure alert categories. With no saved preferences, in-app delivery and those three categories default to on; email defaults to off. The inbox and preferences require an authenticated account, and each user can only read or mark their own notifications.

The in-app list is ordered newest first, defaults to 20 items per request, and accepts the shared `page` and `pageSize` query parameters. The web page requests 15 items at a time.

## Operations

Set the SMTP variables documented in `docs/deployment/DEPLOYMENT.md` to enable email. Monitor API logs for `Notification email delivery failed`; a successful in-app write does not guarantee that an email was sent.
