import { useEffect, useState } from "react";
import { ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

interface NotificationData {
  notifications: NotificationItem[];
  unreadCount: number;
  inAppEnabled: boolean;
}

export function Notifications() {
  const { data, error, reload } = useApi<NotificationData>("/notifications");
  const [inAppEnabled, setInAppEnabled] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");

  const serverInAppEnabled = data?.inAppEnabled;

  useEffect(() => {
    if (serverInAppEnabled !== undefined) setInAppEnabled(serverInAppEnabled);
  }, [serverInAppEnabled]);

  async function savePreference() {
    if (inAppEnabled === null) return;
    try {
      await api("/notifications/preferences", { method: "POST", body: { inAppEnabled } });
      setMessage("Notification preference saved.");
    } catch (e) {
      setMessage((e as Error).message);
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

  if (error) return <ErrorNote message={error} />;
  if (!data || inAppEnabled === null) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Notifications</Title>
      <section className="card space-y-3">
        <h2 className="card-head font-bold">Preferences</h2>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={inAppEnabled}
            onChange={(event) => setInAppEnabled(event.target.checked)}
          />
          <span>Receive in-app notifications</span>
        </label>
        <button className="btn" onClick={() => void savePreference()}>
          Save preferences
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
                <button className="font-semibold underline" onClick={() => void markRead(notification.id)}>
                  Mark as read
                </button>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
