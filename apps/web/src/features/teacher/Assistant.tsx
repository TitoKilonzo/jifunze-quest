import { useState, type FormEvent } from "react";
import { Title } from "../../components/ui";
import { api } from "../../services/api";

/** JQ-608: planning help for teachers. Answers are not saved. */
export function TeacherAssistant() {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const request = String(new FormData(form).get("request"));
    setBusy(true);
    setReply("");
    try {
      const res = await api<{ reply: string }>("/teacher/assistant", { method: "POST", body: { request } });
      setReply(res.reply);
    } catch (err) {
      setReply((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Title>AI assistant</Title>
      <form onSubmit={ask} className="card space-y-3">
        <h2 className="card-head font-bold">Ask for lesson or activity ideas</h2>
        <p className="text-sm">
          Do not type the name, phone number or other details of any child. Names of learners in your classes are
          removed before the question is sent, but the safest way is not to type them.
        </p>
        <label className="block">
          <span>What do you need help with?</span>
          <textarea className="field" name="request" minLength={3} maxLength={500} required />
        </label>
        <button className="btn" disabled={busy}>
          {busy ? "Thinking..." : "Ask"}
        </button>
      </form>
      {reply && (
        <section className="card" aria-live="polite">
          <h2 className="card-head font-bold">Suggestion</h2>
          <p className="whitespace-pre-wrap">{reply}</p>
          <p className="mt-2 text-sm">Check this before you use it. It is not saved.</p>
        </section>
      )}
    </div>
  );
}
