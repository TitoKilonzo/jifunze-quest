import { useState } from "react";
import { Link } from "react-router-dom";
import type { GuardianChildSummary } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";
import { api } from "../../services/api";

export function ParentDashboard() {
  const { data, error, reload } = useApi<{ children: GuardianChildSummary[] }>("/parent/children");
  const [status, setStatus] = useState("");
  const [actionError, setActionError] = useState("");
  const [confirmErasureId, setConfirmErasureId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleConsent(learnerId: string, grant: boolean) {
    setBusyId(learnerId);
    setStatus("");
    setActionError("");
    try {
      await api(`/parent/children/${learnerId}/consent`, {
        method: "POST",
        body: { consentGranted: grant },
      });
      setStatus(grant ? "Guardian consent recorded." : "Guardian consent withdrawn.");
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
        {data.children.map((c) => (
          <li key={c.learner.id} className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{c.learner.displayName}</h2>
              <span className="rounded-full bg-glacier-soft px-3 py-1 text-xs font-semibold">
                {c.consentGranted ? "Consent granted" : "Consent withheld"}
              </span>
            </div>
            <p className="text-sm">
              Relationship: {c.relationship}
              {c.learner.schoolIssuedId ? ` · School ID: ${c.learner.schoolIssuedId}` : ""}
            </p>
            {c.consentRecordedAt && (
              <p className="text-xs">
                Consent updated {new Date(c.consentRecordedAt).toLocaleDateString()}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Link className="btn" to={`/parent/children/${c.learner.id}`}>
                View progress
              </Link>
              <button
                type="button"
                className="min-h-11 rounded-xl border border-glacier px-4 text-sm font-semibold"
                disabled={busyId === c.learner.id}
                onClick={() => void toggleConsent(c.learner.id, !c.consentGranted)}
              >
                {c.consentGranted ? "Withdraw consent" : "Grant consent"}
              </button>
              {confirmErasureId === c.learner.id ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="min-h-11 rounded-xl bg-crimson px-4 text-sm font-semibold text-white"
                    disabled={busyId === c.learner.id}
                    onClick={() => void requestErasure(c.learner.id)}
                  >
                    Confirm erasure request
                  </button>
                  <button
                    type="button"
                    className="min-h-11 rounded-xl border border-glacier px-3 text-sm font-semibold"
                    disabled={busyId === c.learner.id}
                    onClick={() => setConfirmErasureId(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="min-h-11 rounded-xl border border-glacier px-4 text-sm font-semibold"
                  disabled={busyId === c.learner.id}
                  onClick={() => setConfirmErasureId(c.learner.id)}
                >
                  Request data erasure
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
