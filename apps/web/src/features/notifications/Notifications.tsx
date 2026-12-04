import { useEffect, useState } from "react";
import type { PaginationMeta } from "@jq/shared-types";
import { ErrorNote, Loading, Pagination, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

interface NotificationPrefs {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  assignmentAlerts: boolean;
  resultAlerts: boolean;
  erasureAlerts: boolean;
}

interface NotificationData extends NotificationPrefs {
  notifications: NotificationItem[];
  unreadCount: number;
  smtpConfigured: boolean;
  pagination: PaginationMeta;
}

export function Notifications() {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<NotificationData>(`/notifications?page=${page}&pageSize=15`);
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    const timer = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [reload]);
  const [draft, setDraft] = useState<NotificationPrefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const currentPrefs: NotificationPrefs | null = data
    ? (draft ?? {
        inAppEnabled: data.inAppEnabled,
        emailEnabled: data.emailEnabled,
        assignmentAlerts: data.assignmentAlerts,
        resultAlerts: data.resultAlerts,
        erasureAlerts: data.erasureAlerts,
      })
    : null;

  function updatePref<K extends keyof NotificationPrefs>(key: K, value: boolean) {
    if (!currentPrefs) return;
    setDraft({ ...currentPrefs, [key]: value });
  }

  async function savePreference() {
    if (!currentPrefs) return;
    setSaving(true);
    setMessage("");
    try {
      await api("/notifications/preferences", { method: "POST", body: currentPrefs });
      setDraft(null);
      setMessage("Notification preferences saved.");
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function markRead(id: string) {
    try {
      await api(`/notifications/${id}/read`, { method: "POST" });
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data || !currentPrefs) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Notifications</Title>
      <section className="card space-y-3">
        <h2 className="card-head font-bold">Channels and alerts</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              checked={currentPrefs.inAppEnabled}
              onChange={(event) => updatePref("inAppEnabled", event.target.checked)}
            />
            <span>Receive in-app notifications</span>
          </label>
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              checked={currentPrefs.emailEnabled}
              onChange={(event) => updatePref("emailEnabled", event.target.checked)}
            />
            <span>
              Receive email notifications
              {!data.smtpConfigured && " (email delivery not configured on this server)"}
            </span>
          </label>
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              checked={currentPrefs.assignmentAlerts}
              onChange={(event) => updatePref("assignmentAlerts", event.target.checked)}
            />
            <span>Classroom assignment alerts</span>
          </label>
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              checked={currentPrefs.resultAlerts}
              onChange={(event) => updatePref("resultAlerts", event.target.checked)}
            />
            <span>Assessment result updates</span>
          </label>
          <label className="flex min-h-12 items-center gap-3 sm:col-span-2">
            <input
              type="checkbox"
              checked={currentPrefs.erasureAlerts}
              onChange={(event) => updatePref("erasureAlerts", event.target.checked)}
            />
            <span>Data protection &amp; erasure updates</span>
          </label>
        </div>
        <button type="button" className="btn" disabled={saving} onClick={() => void savePreference()}>
          {saving ? "Saving…" : "Save preferences"}
        </button>
      </section>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      <section className="space-y-3" aria-label="Recent notifications">
        <h2 className="font-bold">Recent · {data.unreadCount} unread</h2>
        {data.notifications.length === 0 && <p className="card">You have no notifications yet.</p>}
        {data.notifications.map((notification) => (
          <article key={notification.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">{notification.title}</h3>
                <p className="mt-1 text-sm">{notification.body}</p>
                <time className="mt-2 block text-xs" dateTime={notification.createdAt}>
                  {new Date(notification.createdAt).toLocaleString()}
                </time>
              </div>
              {!notification.readAt && (
                <button
                  type="button"
                  className="inline-flex min-h-12 items-center rounded-xl border border-glacier px-4 font-semibold underline"
                  onClick={() => void markRead(notification.id)}
                >
                  Mark as read
                </button>
              )}
            </div>
          </article>
        ))}
        <Pagination
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          total={data.pagination.total}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
