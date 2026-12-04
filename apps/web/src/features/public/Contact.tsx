import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";

/** JQ-710 / B-02 / T-10: simplified public contact form (Name, Phone, Message + honeypot). */
export function Contact() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatus("");
    setError("");
    try {
      const res = await api<{ id: string; retentionExpiresAt: string; message: string }>("/public/contact", {
        method: "POST",
        body: { name, phone, message, website },
      });
      setName("");
      setPhone("");
      setMessage("");
      setStatus(
        `${res.message} Messages are reviewed by administrators and removed automatically after 90 days.`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 py-8">
      <h1 className="text-3xl font-bold">Contact us</h1>
      <p>
        Need a quick answer? Check our{" "}
        <Link className="underline" to="/faq">
          frequently asked questions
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
          <span className="font-semibold">Name</span>
          <input
            type="text"
            className="field"
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            required
          />
        </label>
        <label className="block">
          <span className="font-semibold">Phone</span>
          <input
            type="tel"
            className="field"
            minLength={7}
            maxLength={25}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+254 700 000 000"
            required
          />
        </label>
        <label className="block">
          <span className="font-semibold">Message</span>
          <textarea
            className="field min-h-28 py-2"
            rows={5}
            minLength={10}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can we help?"
            required
          />
        </label>
        <p className="text-sm">Do not include a child&apos;s name, school, health details, or any password.</p>
        <div>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Sending…" : "Send message"}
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
