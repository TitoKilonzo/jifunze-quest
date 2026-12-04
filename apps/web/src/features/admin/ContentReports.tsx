import { useState, type FormEvent } from "react";
import type { ContactMessageRecord, PaginationMeta } from "@jq/shared-types";
import { Button, ErrorNote, Field, Loading, Pagination, Title } from "../../components/ui";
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

function ContactMessagesInbox() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (searchQuery) params.set("q", searchQuery);

  const { data, error, reload } = useApi<{ messages: ContactMessageRecord[]; pagination?: PaginationMeta }>(
    `/admin/contact-messages?${params.toString()}`,
  );
  const [notice, setNotice] = useState("");

  function applySearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  async function updateStatus(id: string, status: "REVIEWED" | "ARCHIVED") {
    try {
      await api(`/admin/contact-messages/${id}`, { method: "PATCH", body: { status } });
      setNotice(`Contact message marked ${status.toLowerCase()}.`);
      reload();
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  return (
    <section className="space-y-4 pt-4">
      <h2 className="text-2xl font-bold">Site contact messages</h2>
      <form onSubmit={applySearch} className="card flex flex-wrap items-end gap-3">
        <label className="block min-w-52 flex-1 space-y-1 text-sm font-semibold">
          <span>Search contact messages by name, phone, or message</span>
          <Field
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search messages…"
            maxLength={100}
          />
        </label>
        <Button type="submit">Search</Button>
      </form>
      {notice && (
        <p role="status" className="card">
          {notice}
        </p>
      )}
      {error && <ErrorNote message={error} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && data.messages.length === 0 && <p className="card">There are no active contact messages.</p>}
      {data?.messages.map((item) => (
        <article className="card space-y-2" key={item.id}>
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="font-bold">
              {item.name} · {item.phone}
            </h3>
            <span className="rounded-lg bg-glacier-soft px-3 py-1 text-sm">{item.status}</span>
          </div>
          <p className="rounded-lg bg-glacier-soft p-3 text-sm">{item.message}</p>
          <p className="text-xs">
            Received {new Date(item.createdAt).toLocaleString()} · Expires{" "}
            {new Date(item.retentionExpiresAt).toLocaleDateString()}
          </p>
          {item.status !== "ARCHIVED" && (
            <div className="flex flex-wrap gap-3 pt-1">
              {item.status === "OPEN" && (
                <button className="btn" onClick={() => void updateStatus(item.id, "REVIEWED")}>
                  Mark reviewed
                </button>
              )}
              <button
                className="min-h-12 rounded-xl border border-glacier px-4 font-semibold"
                onClick={() => void updateStatus(item.id, "ARCHIVED")}
              >
                Archive
              </button>
            </div>
          )}
        </article>
      ))}
      {data?.pagination && (
        <Pagination
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          total={data.pagination.total}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}

export function ContentReports() {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<{ reports: Report[]; pagination?: PaginationMeta }>(
    `/admin/content-reports?page=${page}&pageSize=10`,
  );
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
            <span className="rounded-lg bg-glacier-soft px-3 py-1 text-sm">{report.status}</span>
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
                  className="min-h-12 rounded-xl border border-glacier px-4 font-semibold"
                  onClick={() => void moderate(report.id, "DISMISSED")}
                >
                  Dismiss report
                </button>
              </div>
            </>
          )}
        </article>
      ))}
      {data.pagination && (
        <Pagination
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          total={data.pagination.total}
          onPageChange={setPage}
        />
      )}
      <ContactMessagesInbox />
    </div>
  );
}
