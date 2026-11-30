import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

const ROLES = ["Learner (with a parent or teacher)", "Teacher", "Parent", "School administrator", "Other"];
const TOPICS = [
  "General question",
  "Signing in",
  "Lessons and subjects",
  "Privacy and safety",
  "Report a problem",
  "School partnership",
];
const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL ?? "";

/** No messages are sent to our server: delivery from the site is ticket JQ-710. */
export function Contact() {
  const [params] = useSearchParams();
  const match = (list: string[], value: string | null) => list.find((x) => x === value) ?? "";
  const [role, setRole] = useState(match(ROLES, params.get("role")));
  const [topic, setTopic] = useState(match(TOPICS, params.get("topic")));
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");

  const subject = `Jifunze Quest: ${topic}`;
  const body = `I am: ${role}\n\n${message}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setStatus("Message copied. It has not been sent.");
    } catch {
      setStatus("Copying did not work. Select your message and copy it yourself.");
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!CONTACT_EMAIL) return void copy();
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus("Finish sending in your email app. If nothing opened, copy the message instead.");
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
      <form onSubmit={submit} className="card space-y-3">
        <div className="card-head">
          <h2 className="text-xl font-bold">Write a message</h2>
        </div>
        {!CONTACT_EMAIL && (
          <p className="rounded-xl bg-glacier-soft p-3">
            The team has not set a contact address yet, so this form cannot send. You can prepare and copy a message.
          </p>
        )}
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
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </label>
        <p className="text-sm">Do not include a child's name, school, health details or any password.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn">{CONTACT_EMAIL ? "Open in email app" : "Copy message"}</button>
          {CONTACT_EMAIL && (
            <button
              type="button"
              className="min-h-11 rounded-xl border-2 border-ink px-5 font-semibold"
              onClick={() => void copy()}
            >
              Copy message
            </button>
          )}
        </div>
        <p role="status">{status}</p>
      </form>
    </div>
  );
}
