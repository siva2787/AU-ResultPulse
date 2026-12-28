"use client";

import { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  async function loadNotifications() {
    const res = await apiFetch<{ notifications: NotificationRow[] }>("/api/notifications");
    setItems(res.notifications);
  }

  useEffect(() => {
    loadNotifications().catch(() => {});
  }, []);

  async function markRead(id: string) {
    await apiFetch(`/api/notifications/${id}/read`, { method: "POST" });
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    );
  }

  async function enableWebPush() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushStatus("Web Push is not supported in this browser.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatus("Notification permission was denied.");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey || vapidKey.includes("your-vapid")) {
        setPushStatus("VAPID public key is not configured yet.");
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });
      const json = sub.toJSON();
      await apiFetch("/api/notifications/push-subscribe", {
        method: "POST",
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });
      setPushStatus("Web Push notifications enabled for this device.");
    } catch (err) {
      setPushStatus(err instanceof Error ? err.message : "Failed to enable Web Push");
    }
  }

  return (
    <DashboardShell title="Notifications" subtitle="Real-time publication & retrieval alerts">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-surface p-5">
        <div className="flex items-center gap-3">
          <Bell className="h-5 w-5 text-gold" />
          <div>
            <p className="text-sm font-medium text-ivory">Browser Push Notifications</p>
            <p className="text-xs text-ivory/60">
              Receive instant desktop or mobile alerts the moment results are verified.
            </p>
          </div>
        </div>
        <button
          onClick={enableWebPush}
          className="rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold/90"
        >
          Enable Web Push
        </button>
      </div>

      {pushStatus && (
        <div className="mb-6 rounded-lg border border-gold/40 bg-gold/10 p-3 text-xs text-gold">
          {pushStatus}
        </div>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-surface p-8 text-center text-sm text-ivory/60">
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 rounded-xl border p-5 ${
                n.read_at
                  ? "border-white/10 bg-surface/60"
                  : "border-gold/40 bg-surface"
              }`}
            >
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-gold">
                  {n.type.replaceAll("_", " ")}
                </span>
                <h3 className="mt-1 text-sm font-semibold text-ivory">{n.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ivory/70">{n.message}</p>
                <p className="mt-2 font-mono text-[11px] text-ivory/45">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
              {!n.read_at && (
                <button
                  onClick={() => markRead(n.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/15 px-3 py-1.5 text-xs text-ivory/80 hover:border-emerald/50 hover:text-emerald"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </DashboardShell>
  );
}
