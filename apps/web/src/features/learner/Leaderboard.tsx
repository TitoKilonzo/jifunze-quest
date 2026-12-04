import { useEffect, useState, type FormEvent } from "react";
import type { LeaderboardView } from "@jq/shared-types";
import { BackButton, Button, ErrorNote, Field, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

/** JQ-509: opt-in, pseudonymous leaderboard. Never shows real names, emails, or assessment scores. */
export function LearnerLeaderboard() {
  const { data, error, reload } = useApi<LeaderboardView>("/learner/leaderboard");
  const [alias, setAlias] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (data?.alias) setAlias(data.alias);
  }, [data?.alias]);

  async function updatePreference(nextOptedIn: boolean, e?: FormEvent) {
    e?.preventDefault();
    setSaving(true);
    setStatus("");
    setSaveError("");
    try {
      const trimmed = alias.trim();
      await api("/learner/leaderboard/preference", {
        method: "PUT",
        body: {
          optedIn: nextOptedIn,
          ...(trimmed ? { alias: trimmed } : {}),
        },
      });
      setStatus(
        nextOptedIn
          ? "You joined the leaderboard using a nickname."
          : "You left the leaderboard. Your progress stays private.",
      );
      reload();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/learner/dashboard" />
      <Title>Leaderboard</Title>
      <section className="card space-y-3">
        <div className="card-head">
          <h2 className="text-lg font-bold">Privacy and participation ({data.scopeLabel})</h2>
        </div>
        <p className="text-sm">
          Joining is optional. When you opt in, only your nickname, rank, XP, and level appear—never your real name,
          email, school ID, or quiz scores.
        </p>
        {saveError && <ErrorNote message={saveError} />}
        {status && (
          <p role="status" className="rounded-xl bg-glacier-soft p-3 text-sm font-semibold">
            {status}
          </p>
        )}
        <form onSubmit={(e) => void updatePreference(true, e)} className="flex flex-wrap items-end gap-3">
          <label className="block min-w-56 flex-1 space-y-1 font-semibold">
            <span>Nickname (optional, 2–24 characters)</span>
            <Field
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              minLength={2}
              maxLength={24}
              pattern="[A-Za-z0-9 _-]+"
              placeholder="e.g. Nyota Explorer"
            />
          </label>
          <Button type="submit" disabled={saving}>
            {data.optedIn ? "Update nickname" : "Join leaderboard"}
          </Button>
          {data.optedIn && (
            <button
              type="button"
              className="min-h-12 rounded-xl border border-glacier px-4 font-semibold"
              disabled={saving}
              onClick={() => void updatePreference(false)}
            >
              Opt out
            </button>
          )}
        </form>
      </section>

      {data.optedIn ? (
        <section className="card overflow-x-auto">
          <div className="card-head">
            <h2 className="text-lg font-bold">Standings</h2>
          </div>
          {!data.entries.length ? (
            <p className="mt-2 text-sm">No opted-in learners in this group yet.</p>
          ) : (
            <table className="mt-2 w-full text-left">
              <thead>
                <tr>
                  <th className="py-2">Rank</th>
                  <th>Nickname</th>
                  <th>Level</th>
                  <th>Total XP</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((entry) => (
                  <tr key={`${entry.rank}-${entry.alias}`} className="border-t border-glacier">
                    <td className="py-2 font-bold">#{entry.rank}</td>
                    <td>
                      {entry.alias} {entry.isYou && <span className="font-semibold">(You)</span>}
                    </td>
                    <td>{entry.level ?? "Getting started"}</td>
                    <td>{entry.totalXp} XP</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : (
        <section className="card">
          <p className="text-sm">
            You are currently opted out. Choose a nickname and select <strong>Join leaderboard</strong> if you want to
            appear.
          </p>
        </section>
      )}
    </div>
  );
}
