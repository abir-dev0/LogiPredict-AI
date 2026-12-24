import { useCallback, useEffect, useState } from "react";
import { CheckCheck } from "lucide-react";
import { api, ApiError } from "../api/client";
import { RiskBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { NotificationItem } from "../types/api";

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .listNotifications(unreadOnly)
      .then((res) => {
        setItems(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load alerts."))
      .finally(() => setLoading(false));
  }, [unreadOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id: number) => {
    try {
      await api.markNotificationRead(id);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update notification.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Operational Alerts &amp; Notifications
          </h1>
          <p className="text-sm text-slate-400">
            High-risk shipment alerts, pipeline failures, and model performance warnings.
          </p>
        </div>
        <label className="btn-secondary cursor-pointer gap-2 py-2 text-xs">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="rounded border-white/20 bg-[#081021] accent-blue-500"
          />
          Unread only
        </label>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <div className="card-surface p-12 text-center text-sm text-slate-400">
          No notifications matching your filter.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card-surface animate-fade-up flex flex-wrap items-start justify-between gap-4 p-5 ${
                n.is_read ? "" : "border-blue-500/40 bg-blue-500/[0.08]"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <RiskBadge risk={n.severity} />
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-300">
                    {n.event_type.replace(/_/g, " ")}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{n.title}</h3>
                <p className="text-sm text-slate-300">{n.message}</p>
                <p className="text-xs text-slate-500">{new Date(n.created_at).toLocaleString()}</p>
              </div>
              {!n.is_read && (
                <button onClick={() => handleMarkRead(n.id)} className="btn-secondary px-3.5 py-1.5 text-xs">
                  <CheckCheck className="h-4 w-4 text-emerald-400" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
