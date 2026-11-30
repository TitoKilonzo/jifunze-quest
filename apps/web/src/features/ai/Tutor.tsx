import { useState, type FormEvent } from "react";
import { api } from "../../services/api";

export function Tutor({ lessonId }: { lessonId: string }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const question = String(new FormData(e.currentTarget).get("question"));
    setBusy(true);
    try {
      setReply(
        (await api<{ reply: string }>(`/learner/lessons/${lessonId}/tutor`, { method: "POST", body: { question } }))
          .reply,
      );
    } catch (err) {
      setReply((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={ask} className="card space-y-3">
      <h2 className="card-head font-bold">Ask the lesson helper</h2>
      <p className="text-sm">Do not type your name, phone number or address.</p>
      <label className="block">
        <span className="sr-only">Your question</span>
        <input className="field" name="question" minLength={2} maxLength={300} required />
      </label>
      <button className="btn" disabled={busy}>
        Ask
      </button>
      {reply && (
        <p role="status" className="rounded-xl bg-glacier-soft p-3">
          {reply}
        </p>
      )}
    </form>
  );
}
