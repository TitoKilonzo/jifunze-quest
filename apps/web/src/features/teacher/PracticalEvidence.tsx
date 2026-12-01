import { useState, type FormEvent } from "react";
import { ErrorNote, Loading } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface Outcome {
  id: string;
  code: string;
  description: string;
}

export function PracticalEvidence({ learnerId, onSaved }: { learnerId: string; onSaved: () => void }) {
  const { data, error } = useApi<{ outcomes: Outcome[] }>(`/teacher/learners/${learnerId}/outcomes`);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await api(`/teacher/learners/${learnerId}/evidence`, {
        method: "POST",
        body: {
          outcomeId: form.get("outcomeId"),
          score: Number(form.get("score")),
          observation: form.get("observation"),
        },
      });
      formElement.reset();
      setMessage("Evidence saved and included in mastery.");
      onSaved();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  return (
    <section className="card space-y-3">
      <h2 className="card-head font-bold">Record practical evidence</h2>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {!data.outcomes.length ? (
        <p>No published outcomes are available for this learner.</p>
      ) : (
        <form className="space-y-3" onSubmit={submit}>
          <label className="block space-y-1 font-semibold">
            <span>Learning outcome</span>
            <select className="field" name="outcomeId" required>
              {data.outcomes.map((outcome) => (
                <option key={outcome.id} value={outcome.id}>
                  {outcome.code} · {outcome.description}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 font-semibold">
            <span>Score (0-100)</span>
            <input className="field" name="score" type="number" min={0} max={100} required />
          </label>
          <label className="block space-y-1 font-semibold">
            <span>Observation</span>
            <textarea className="field min-h-24" name="observation" minLength={8} maxLength={1000} required />
          </label>
          <p className="text-xs">Record only relevant evidence; do not include sensitive personal information.</p>
          <button className="btn">Save evidence</button>
        </form>
      )}
    </section>
  );
}
