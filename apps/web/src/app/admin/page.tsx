"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Server } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";

interface AdminOverview {
  metrics: {
    total_students: number;
    active_monitoring: number;
    successful_retrievals: number;
    failed_retrievals: number;
  };
  publicationEvents: Array<{
    id: string;
    source: string;
    exam_session: string;
    verification_status: string;
    detected_at: string;
  }>;
  queues: Record<string, { waiting?: number; active?: number; failed?: number }>;
  workerHealth: { ok: boolean };
  recentLogs: Array<{
    id: string;
    job_type: string;
    status: string;
    message: string;
    timestamp: string;
  }>;
}

export default function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [triggerMsg, setTriggerMsg] = useState<string | null>(null);

  async function loadOverview() {
    const res = await apiFetch<AdminOverview>("/api/admin/overview");
    setData(res);
  }

  useEffect(() => {
    loadOverview().catch((err) =>
      setError(err instanceof Error ? err.message : "Administrator access required")
    );
  }, []);

  async function handleTriggerWatcher() {
    const res = await apiFetch<{ triggered: boolean; jobId: string }>("/api/admin/trigger-watcher", {
      method: "POST",
    });
    setTriggerMsg(`Publication watcher job queued (ID: ${res.jobId})`);
  }

  return (
    <DashboardShell
      title="Admin Operations"
      subtitle="System health, BullMQ queue depth, and publication watcher telemetry"
    >
      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-300">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-surface px-3.5 py-1.5 text-xs">
              <Server className={`h-4 w-4 ${data.workerHealth.ok ? "text-emerald" : "text-red-400"}`} />
              Worker Health: {data.workerHealth.ok ? "HEALTHY" : "UNREACHABLE"}
            </div>
            <button
              onClick={handleTriggerWatcher}
              className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold/90"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Trigger Publication Check
            </button>
          </div>

          {triggerMsg && (
            <div className="rounded-lg border border-emerald/40 bg-emerald/10 p-3 text-xs text-emerald">
              {triggerMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Students", val: data.metrics.total_students },
              { label: "Active Monitoring", val: data.metrics.active_monitoring },
              { label: "Successful Retrievals", val: data.metrics.successful_retrievals },
              { label: "Failed Retrievals", val: data.metrics.failed_retrievals },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-white/10 bg-surface p-5">
                <p className="text-xs text-ivory/60">{m.label}</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-ivory">{m.val}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-surface p-6">
              <h2 className="text-sm font-semibold text-ivory">BullMQ Queue Depths</h2>
              <div className="mt-4 space-y-2">
                {Object.entries(data.queues).map(([name, counts]) => (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-lg border border-white/5 bg-obsidian px-4 py-2.5 font-mono text-xs"
                  >
                    <span className="text-ivory/80">{name}</span>
                    <span className="text-gold">
                      W:{counts.waiting ?? 0} · A:{counts.active ?? 0} · F:{counts.failed ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-surface p-6">
              <h2 className="text-sm font-semibold text-ivory">Recent Publication Events</h2>
              <div className="mt-4 space-y-2">
                {data.publicationEvents.length === 0 ? (
                  <p className="text-xs text-ivory/50">No publication events recorded yet.</p>
                ) : (
                  data.publicationEvents.map((ev) => (
                    <div key={ev.id} className="rounded-lg border border-white/5 bg-obsidian p-3 text-xs">
                      <p className="font-semibold text-ivory">{ev.exam_session}</p>
                      <p className="mt-1 font-mono text-[11px] text-emerald">
                        {ev.verification_status} · {new Date(ev.detected_at).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-surface p-6">
            <h2 className="text-sm font-semibold text-ivory">Recent System Events (Redacted)</h2>
            <div className="mt-4 divide-y divide-white/5">
              {data.recentLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="text-ivory/85">{log.message}</span>
                  <span className="font-mono text-[11px] text-ivory/50">
                    {log.job_type} · {log.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
