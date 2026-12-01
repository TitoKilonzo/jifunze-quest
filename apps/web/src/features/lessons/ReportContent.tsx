import { useState, type FormEvent } from "react";
import { api } from "../../services/api";

export function ReportContent({ contentId }: { contentId: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/reports", {
        method: "POST",
        body: {
          contentType: "LESSON",
          contentId,
          reason: form.get("reason"),
          details: form.get("details"),
        },
      });
      setOpen(false);
      setMessage("Thanks. Your report was sent to the moderation team.");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <section className="mt-4 border-t border-glacier pt-3">
      {message && (
        <p role="status" className="mb-3 text-sm">
          {message}
        </p>
      )}
      {!open ? (
        <button className="font-semibold underline" onClick={() => setOpen(true)}>
          Report this lesson
        </button>
      ) : (
        <form className="space-y-3" onSubmit={submit}>
          <label className="block space-y-1 font-semibold">
            <span>Reason</span>
            <select className="field" name="reason" required defaultValue="INCORRECT">
              <option value="INCORRECT">Incorrect information</option>
              <option value="INAPPROPRIATE">Inappropriate content</option>
              <option value="UNSAFE">Safety concern</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="block space-y-1 font-semibold">
            <span>Details (optional)</span>
            <textarea className="field min-h-24" name="details" maxLength={1000} />
          </label>
          <p className="text-xs">Do not include personal or sensitive information.</p>
          <div className="flex gap-3">
            <button className="btn" type="submit">
              Send report
            </button>
            <button className="font-semibold underline" type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
