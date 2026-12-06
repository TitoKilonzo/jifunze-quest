import { useState, type FormEvent } from "react";
import { api } from "../../services/api";
import { ErrorNote } from "../../components/ui";

type Created = { learner: { displayName: string }; signIn: { identifier: string; password: string } };

const PURPOSES = [
  ["learning_progress", "Save my child's lesson progress and stars"],
  ["assessment_results", "Save quiz answers and scores"],
  ["teacher_feedback", "Let my child's teacher see progress"],
  ["ai_tutor", "Study hints (only if the school turns them on)"],
] as const;

/** Parent creates a child account. The sign-in details are shown once, here. */
export function AddChild({ first, onDone }: { first: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(first);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await api<Created>("/parent/children", {
        method: "POST",
        body: {
          displayName: String(form.get("displayName")),
          gradeLevel: Number(form.get("gradeLevel")),
          relationship: String(form.get("relationship")),
          purposeDecisions: Object.fromEntries(PURPOSES.map(([key]) => [key, form.get(key) === "on"])),
        },
      });
      setCreated(result);
      setOpen(false);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-3" aria-labelledby="add-child-title">
      <h2 id="add-child-title" className="text-xl font-bold">
        {first ? "Add your child to start learning" : "Add another child"}
      </h2>
      {created && (
        <div role="status" className="space-y-2 rounded-2xl bg-glacier-soft p-4">
          <p className="font-bold">{created.learner.displayName} is ready to play!</p>
          <p>Your child signs in with these details. Write them down now, the password is shown only once.</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-lg">
            <dt className="font-semibold">Sign-in ID</dt>
            <dd className="font-mono font-bold">{created.signIn.identifier}</dd>
            <dt className="font-semibold">Password</dt>
            <dd className="font-mono font-bold">{created.signIn.password}</dd>
          </dl>
          <button
            type="button"
            className="min-h-12 underline"
            onClick={() => void navigator.clipboard?.writeText(`${created.signIn.identifier} ${created.signIn.password}`)}
          >
            Copy details
          </button>
        </div>
      )}
      {!open ? (
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          {created ? "Add another child" : "Add a child"}
        </button>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          <label className="block space-y-1.5 font-semibold">
            <span>Child's first name or nickname</span>
            <input className="field" name="displayName" minLength={2} maxLength={60} autoComplete="off" required />
          </label>
          <label className="block space-y-1.5 font-semibold">
            <span>Grade</span>
            <select className="field" name="gradeLevel" defaultValue="1">
              {Array.from({ length: 9 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Grade {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 font-semibold">
            <span>You are their</span>
            <input className="field" name="relationship" defaultValue="Parent/guardian" minLength={2} maxLength={40} required />
          </label>
          <fieldset className="space-y-2">
            <legend className="font-semibold">I allow Jifunze Quest to:</legend>
            {PURPOSES.map(([key, label]) => (
              <label key={key} className="flex min-h-12 items-center gap-3">
                <input type="checkbox" name={key} className="h-6 w-6" />
                <span>{label}</span>
              </label>
            ))}
            <p className="text-sm">
              Your child needs the first three to learn and save stars. You can change these choices any time.
            </p>
          </fieldset>
          <button className="btn" disabled={busy}>
            {busy ? "Adding..." : "Add child"}
          </button>
        </form>
      )}
    </section>
  );
}
