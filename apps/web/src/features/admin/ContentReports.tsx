import { useState } from "react";
import { ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface Report {
  id: string;
  contentType: string;
  contentId: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: { id: string; displayName: string };
}

export function ContentReports() {
  const { data, error, reload } = useApi<{ reports: Report[] }>("/admin/content-reports");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  async function moderate(reportId: string, status: "RESOLVED" | "DISMISSED") {
    try {
      await api(`/admin/content-reports/${reportId}/moderate`, {
        method: "POST",
        body: { status, moderationNote: notes[reportId] ?? "" },
      });
      setMessage(`Report ${status.toLowerCase()}.`);
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Content reports</Title>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      {data.reports.length === 0 && <p className="card">There are no reports to review.</p>}
      {data.reports.map((report) => (
        <article className="card space-y-3" key={report.id}>
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-bold">
              {report.contentType} · {report.reason}
            </h2>
            <span className="rounded-full bg-glacier-soft px-3 py-1 text-sm">{report.status}</span>
          </div>
          <p className="text-sm">Content ID: {report.contentId}</p>
          <p className="text-sm">Reported by {report.reporter.displayName}</p>
          {report.details && <p className="rounded-lg bg-glacier-soft p-3">{report.details}</p>}
          <time className="block text-xs" dateTime={report.createdAt}>
            {new Date(report.createdAt).toLocaleString()}
          </time>
          {report.status === "OPEN" && (
            <>
              <label className="block space-y-1 font-semibold">
                <span>Moderation note (optional)</span>
                <textarea
                  className="field min-h-20"
                  maxLength={1000}
                  value={notes[report.id] ?? ""}
                  onChange={(event) => setNotes((current) => ({ ...current, [report.id]: event.target.value }))}
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button className="btn" onClick={() => void moderate(report.id, "RESOLVED")}>
                  Resolve report
                </button>
                <button
                  className="rounded-xl border border-glacier px-4 py-2 font-semibold"
                  onClick={() => void moderate(report.id, "DISMISSED")}
                >
                  Dismiss report
                </button>
              </div>
            </>
          )}
        </article>
      ))}
    </div>
  );
}
