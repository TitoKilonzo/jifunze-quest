import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";

const ROLES = ["Learner (with a parent or teacher)", "Teacher", "Parent", "School administrator", "Other"];
const TOPICS = [
  "General question",
  "Signing in",
  "Lessons and subjects",
  "Privacy and safety",
  "Report a problem",
  "School partnership",
];

/** JQ-710: public contact delivery with rate limit, honeypot spam trap, and 90-day retention. */
export function Contact() {
  const [params] = useSearchParams();
  const match = (list: string[], value: string | null) => list.find((x) => x === value) ?? "";
  const [role, setRole] = useState(match(ROLES, params.get("role")));
  const [topic, setTopic] = useState(match(TOPICS, params.get("topic")));
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const subject = `Jifunze Quest: ${topic}`;
  const body = `I am: ${role}\n\n${message}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setStatus("Message copied.");
    } catch {
      setStatus("Copying did not work. Select your message and copy it yourself.");
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatus("");
    setError("");
    try {
      const res = await api<{ id: string; retentionExpiresAt: string; message: string }>("/public/contact", {
        method: "POST",
        body: { senderRole: role, topic, message, website },
      });
      setMessage("");
      setStatus(
        `${res.message} Messages are reviewed by administrators and deleted automatically after 90 days.`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-3xl font-bold">Contact us</h1>
      <p>
        You may find your answer in the{" "}
        <Link className="underline" to="/about#faq">
          common questions
        </Link>
        .
      </p>
      <form onSubmit={(e) => void submit(e)} className="card space-y-3">
        <div className="card-head">
          <h2 className="text-xl font-bold">Write a message</h2>
        </div>
        <div className="sr-only" aria-hidden="true">
          <label>
            Leave this field blank
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
        </div>
        <label className="block">
          <span className="font-semibold">I am a…</span>
          <select className="field" value={role} onChange={(e) => setRole(e.target.value)} required>
            <option value="">Choose one…</option>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold">Topic</span>
          <select className="field" value={topic} onChange={(e) => setTopic(e.target.value)} required>
            <option value="">Choose a topic…</option>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold">Message</span>
          <textarea
            className="field py-2"
            rows={5}
            minLength={10}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </label>
        <p className="text-sm">Do not include a child's name, school, health details or any password.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Sending…" : "Send message"}
          </button>
          <button
            type="button"
            className="min-h-11 rounded-xl border-2 border-ink px-5 font-semibold"
            onClick={() => void copy()}
          >
            Copy message
          </button>
        </div>
        {error && (
          <p role="alert" className="rounded-xl border border-crimson p-3 text-sm font-semibold text-crimson">
            {error}
          </p>
        )}
        <p role="status">{status}</p>
      </form>
    </div>
  );
}
