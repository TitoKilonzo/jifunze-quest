import { useState } from "react";
import { Link } from "react-router-dom";
import type { GuardianChildSummary } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";
import { api } from "../../services/api";

const POLICY_VERSION = "1.1";

const CONSENT_PURPOSES = [
  {
    key: "learning_progress",
    label: "Learning progress tracking",
    description: "Store lesson progress, mastery evidence, and XP earned.",
  },
  {
    key: "assessment_results",
    label: "Quizzes and scores",
    description: "Record quiz attempts and teacher feedback for report cards.",
  },
  {
    key: "teacher_feedback",
    label: "Teacher classroom visibility",
    description: "Allow assigned teachers to review progress and set retakes.",
  },
  {
    key: "ai_tutor",
    label: "Guided study hints (optional)",
    description: "Allow moderated study hints when enabled by the school.",
  },
] as const;

const ERASURE_LABELS: Record<NonNullable<GuardianChildSummary["latestErasureRequest"]>["status"], string> = {
  PENDING: "Erasure request pending review",
  APPROVED: "Erasure request approved (scheduled)",
  REJECTED: "Erasure request declined",
  COMPLETED: "Personal data erased",
};

export function ParentDashboard() {
  const { data, error, reload } = useApi<{ children: GuardianChildSummary[] }>("/parent/children");
  const [status, setStatus] = useState("");
  const [actionError, setActionError] = useState("");
  const [selectedPurposes, setSelectedPurposes] = useState<Record<string, string[]>>({});
  const [confirmConsent, setConfirmConsent] = useState<{ learnerId: string; grant: boolean } | null>(null);
  const [confirmErasureId, setConfirmErasureId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function purposesFor(learnerId: string) {
    return selectedPurposes[learnerId] ?? ["learning_progress", "assessment_results", "teacher_feedback"];
  }

  function togglePurpose(learnerId: string, purposeKey: string) {
    setSelectedPurposes((prev) => {
      const current = prev[learnerId] ?? ["learning_progress", "assessment_results", "teacher_feedback"];
      const next = current.includes(purposeKey)
        ? current.filter((p) => p !== purposeKey)
        : [...current, purposeKey];
      return { ...prev, [learnerId]: next.length ? next : [purposeKey] };
    });
  }

  async function submitConsent(learnerId: string, grant: boolean) {
    setBusyId(learnerId);
    setStatus("");
    setActionError("");
    try {
      await api(`/parent/children/${learnerId}/consent`, {
        method: "POST",
        body: {
          consentGranted: grant,
          purposes: purposesFor(learnerId),
          policyVersion: POLICY_VERSION,
        },
      });
      setConfirmConsent(null);
      setStatus(
        grant
          ? `Guardian consent recorded under policy v${POLICY_VERSION}.`
          : `Guardian consent withdrawn under policy v${POLICY_VERSION}.`,
      );
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function requestErasure(learnerId: string) {
    setBusyId(learnerId);
    setStatus("");
    setActionError("");
    try {
      const res = await api<{ message: string }>(`/parent/children/${learnerId}/erasure-request`, {
        method: "POST",
      });
      setConfirmErasureId(null);
      setStatus(res.message);
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>My children</Title>
      <p className="card text-sm">
        Review learning progress, manage consent preferences under{" "}
        <Link className="font-semibold underline" to="/privacy">
          Privacy Notice (v{POLICY_VERSION})
        </Link>{" "}
        and{" "}
        <Link className="font-semibold underline" to="/terms">
          Terms of Use
        </Link>
        , or request personal data erasure.
      </p>
      {actionError && <ErrorNote message={actionError} />}
      {status && (
        <p role="status" className="card">
          {status}
        </p>
      )}
      {!data.children.length && (
        <EmptyNote title="No children are linked to your account yet">
          The school links a child to your account. Ask the school office if you expected to see one here.
        </EmptyNote>
      )}
      <ul className="grid gap-4 md:grid-cols-2" aria-label="Linked children">
        {data.children.map((c) => {
          const activePurposes = purposesFor(c.learner.id);
          const erasureBlocked =
            c.latestErasureRequest?.status === "PENDING" || c.latestErasureRequest?.status === "APPROVED";

          return (
            <li key={c.learner.id} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{c.learner.displayName}</h2>
                <span
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    c.consentGranted ? "bg-leaf/15 text-leaf" : "bg-sun/25 text-ink"
                  }`}
                >
                  {c.consentGranted ? "Consent granted" : "Consent withheld"}
                </span>
              </div>
              <p className="text-sm">
                Relationship: {c.relationship}
                {c.learner.schoolIssuedId ? ` · School ID: ${c.learner.schoolIssuedId}` : ""}
              </p>
              {c.consentRecordedAt && (
                <p className="text-xs">
                  Consent updated {new Date(c.consentRecordedAt).toLocaleDateString()} · Policy v
                  {c.policyVersion ?? POLICY_VERSION}
                </p>
              )}

              <fieldset className="space-y-2 rounded-xl border border-glacier bg-glacier-soft p-3">
                <legend className="px-1 text-xs font-bold uppercase tracking-wide text-ink">
                  Consent scope (Policy v{POLICY_VERSION})
                </legend>
                {CONSENT_PURPOSES.map((p) => (
                  <label key={p.key} className="flex min-h-12 items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={activePurposes.includes(p.key)}
                      onChange={() => togglePurpose(c.learner.id, p.key)}
                    />
                    <span>
                      <strong className="block">{p.label}</strong>
                      <span className="text-xs text-ink-soft">{p.description}</span>
                    </span>
                  </label>
                ))}
                <p className="text-xs text-ink-soft">
                  Withdrawing consent keeps previous school records intact while pausing optional tracking until consent
                  is granted again.
                </p>
              </fieldset>

              {c.latestErasureRequest && (
                <div className="rounded-xl border border-glacier bg-surface p-3 text-xs">
                  <p className="font-bold">{ERASURE_LABELS[c.latestErasureRequest.status]}</p>
                  <p>
                    Submitted {new Date(c.latestErasureRequest.createdAt).toLocaleDateString()}
                    {c.latestErasureRequest.reason ? ` · Note: ${c.latestErasureRequest.reason}` : ""}
                  </p>
                </div>
              )}

              {c.consentHistory && c.consentHistory.length > 0 && (
                <details className="rounded-xl border border-glacier p-3 text-xs">
                  <summary className="cursor-pointer font-semibold">
                    Consent history ({c.consentHistory.length} recent record{c.consentHistory.length === 1 ? "" : "s"})
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {c.consentHistory.slice(0, 5).map((entry) => (
                      <li key={entry.id}>
                        {new Date(entry.recordedAt).toLocaleDateString()} ·{" "}
                        <strong>{entry.granted ? "Granted" : "Withdrawn"}</strong> · {entry.purpose} (v
                        {entry.policyVersion})
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <Link className="btn" to={`/parent/children/${c.learner.id}`}>
                  View progress
                </Link>
                {confirmConsent?.learnerId === c.learner.id ? (
                  <div className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-ink bg-glacier-soft p-3">
                    <p className="w-full text-xs font-semibold">
                      {confirmConsent.grant
                        ? `Confirm granting consent for ${activePurposes.length} selected purpose(s) under Policy v${POLICY_VERSION}?`
                        : `Confirm withdrawing guardian consent for ${c.learner.displayName}?`}
                    </p>
                    <button
                      type="button"
                      className="min-h-12 rounded-xl bg-racing px-4 text-sm font-semibold text-white"
                      disabled={busyId === c.learner.id}
                      onClick={() => void submitConsent(c.learner.id, confirmConsent.grant)}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      className="min-h-12 rounded-xl border border-glacier bg-surface px-4 text-sm font-semibold"
                      disabled={busyId === c.learner.id}
                      onClick={() => setConfirmConsent(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
                    disabled={busyId === c.learner.id}
                    onClick={() => setConfirmConsent({ learnerId: c.learner.id, grant: !c.consentGranted })}
                  >
                    {c.consentGranted ? "Withdraw consent" : "Grant consent"}
                  </button>
                )}

                {confirmErasureId === c.learner.id ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="min-h-12 rounded-xl bg-crimson px-4 text-sm font-semibold text-white"
                      disabled={busyId === c.learner.id}
                      onClick={() => void requestErasure(c.learner.id)}
                    >
                      Confirm erasure request
                    </button>
                    <button
                      type="button"
                      className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
                      disabled={busyId === c.learner.id}
                      onClick={() => setConfirmErasureId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold disabled:opacity-50"
                    disabled={busyId === c.learner.id || erasureBlocked}
                    onClick={() => setConfirmErasureId(c.learner.id)}
                  >
                    {erasureBlocked ? "Erasure pending" : "Request data erasure"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
