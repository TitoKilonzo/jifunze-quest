import { useState, type FormEvent } from "react";
import type { LearnerRetakeSummary } from "@jq/shared-types";
import { Button, Card, CardHead, EmptyNote, ErrorNote, Field, Loading, SelectField } from "@jq/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

/** JQ-409: teacher view of attempts used and extra tries granted without erasing attempt history. */
export function RetakeControl({ learnerId, onSaved }: { learnerId: string; onSaved?: () => void }) {
  const { data, error, reload } = useApi<{ retakes: LearnerRetakeSummary[] }>(`/teacher/learners/${learnerId}/retakes`);
  const [activityId, setActivityId] = useState("");
  const [extraTries, setExtraTries] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const selectedActivityId = activityId || data.retakes[0]?.activityId || "";

  async function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedActivityId) return;
    setBusy(true);
    setMessage("");
    try {
      await api(`/teacher/learners/${learnerId}/retakes`, {
        method: "POST",
        body: {
          activityId: selectedActivityId,
          extraTries,
          reason,
        },
      });
      setReason("");
      setExtraTries(1);
      setMessage("Extra tries granted. Existing attempt history was preserved.");
      reload();
      onSaved?.();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4">
      <CardHead>
        <h2 className="font-bold">Retake allowances</h2>
      </CardHead>

      {!data.retakes.length ? (
        <EmptyNote title="No published activities available">
          Published curriculum activities for this learner will appear here.
        </EmptyNote>
      ) : (
        <>
          <form className="space-y-3" onSubmit={grant}>
            <label className="block space-y-1 font-semibold">
              <span>Activity</span>
              <SelectField
                name="activityId"
                value={selectedActivityId}
                onChange={(e) => setActivityId(e.target.value)}
                required
              >
                {data.retakes.map((item) => (
                  <option key={item.activityId} value={item.activityId}>
                    {item.lessonTitle} · {item.activityTitle} ({item.attemptsUsed}/{item.effectiveMaxAttempts} used)
                  </option>
                ))}
              </SelectField>
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Extra tries to add (1 to 5)</span>
              <Field
                name="extraTries"
                type="number"
                min={1}
                max={5}
                value={extraTries}
                onChange={(e) => setExtraTries(Number(e.target.value) || 1)}
                required
              />
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Reason</span>
              <Field
                name="reason"
                minLength={3}
                maxLength={500}
                placeholder="e.g. Practised with teacher after class"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </label>
            <Button type="submit" disabled={busy}>
              Grant extra tries
            </Button>
            {message && (
              <p role="status" className="text-sm font-semibold">
                {message}
              </p>
            )}
          </form>

          <div className="space-y-2 border-t border-glacier-soft pt-3">
            <h3 className="font-bold">Attempt limits & grant history</h3>
            <ul className="space-y-2 text-sm">
              {data.retakes.map((item) => (
                <li key={item.activityId} className="rounded-xl border border-glacier-soft p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {item.lessonTitle} · {item.activityTitle}
                    </span>
                    <span>
                      {item.attemptsUsed} of {item.effectiveMaxAttempts} tries used
                      {item.extraTries > 0 ? ` (${item.baseMaxAttempts} base + ${item.extraTries} extra)` : ""}
                      {item.passed ? " · Passed" : ""}
                    </span>
                  </div>
                  {item.grants.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-glacier-soft pt-2 text-xs">
                      {item.grants.map((g) => (
                        <li key={g.id}>
                          +{g.extraTries} {g.extraTries === 1 ? "try" : "tries"} granted by {g.grantedByName} on{" "}
                          {new Date(g.createdAt).toLocaleDateString()} — {g.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}
