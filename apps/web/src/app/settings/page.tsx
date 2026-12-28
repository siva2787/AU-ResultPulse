"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function SettingsPage() {
  const router = useRouter();
  const [monitoringEnabled, setMonitoringEnabled] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyPush, setNotifyPush] = useState(true);
  const [department, setDepartment] = useState("");
  const [regulation, setRegulation] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{
      profile: {
        monitoring_enabled: boolean;
        notify_email: boolean;
        notify_push: boolean;
        department: string | null;
        regulation: string | null;
      };
    }>("/api/students/me")
      .then((res) => {
        setMonitoringEnabled(res.profile.monitoring_enabled);
        setNotifyEmail(res.profile.notify_email);
        setNotifyPush(res.profile.notify_push);
        setDepartment(res.profile.department ?? "");
        setRegulation(res.profile.regulation ?? "");
      })
      .catch(() => {});
  }, []);

  async function toggleMonitoring() {
    const next = !monitoringEnabled;
    await apiFetch("/api/monitoring/toggle", {
      method: "POST",
      body: JSON.stringify({ enabled: next }),
    });
    setMonitoringEnabled(next);
    setStatusMessage(next ? "Monitoring resumed." : "Monitoring paused.");
  }

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/students/me", {
      method: "PATCH",
      body: JSON.stringify({
        department: department || undefined,
        regulation: regulation || undefined,
        notifyEmail,
        notifyPush,
      }),
    });
    setStatusMessage("Preferences saved.");
  }

  async function handleDeleteAccount() {
    if (!window.confirm("Permanently delete your ResultPulse profile and all stored results?")) {
      return;
    }
    await apiFetch("/api/students/me", { method: "DELETE" });
    await getSupabaseBrowserClient().auth.signOut();
    router.push("/");
  }

  return (
    <DashboardShell title="Settings" subtitle="Monitoring controls, preferences, and privacy">
      {statusMessage && (
        <div className="mb-6 rounded-lg border border-emerald/40 bg-emerald/10 p-3 text-xs text-emerald">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-surface p-6">
          <h2 className="text-base font-semibold text-ivory">Monitoring Controls</h2>
          <p className="mt-1 text-xs text-ivory/65">
            Pause or resume automated publication monitoring for your student profile.
          </p>
          <button
            onClick={toggleMonitoring}
            className={`mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold ${
              monitoringEnabled
                ? "border border-white/15 bg-obsidian text-ivory hover:border-gold/50"
                : "bg-emerald text-obsidian hover:bg-emerald/90"
            }`}
          >
            {monitoringEnabled ? (
              <>
                <Pause className="h-4 w-4" />
                Pause Monitoring
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Resume Monitoring
              </>
            )}
          </button>
        </div>

        <form onSubmit={savePreferences} className="rounded-xl border border-white/10 bg-surface p-6">
          <h2 className="text-base font-semibold text-ivory">Profile &amp; Notifications</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs text-ivory/70">Department</label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. B.E. CSE"
                className="mt-1 w-full rounded-lg border border-white/15 bg-obsidian px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ivory/70">Regulation</label>
              <input
                value={regulation}
                onChange={(e) => setRegulation(e.target.value)}
                placeholder="e.g. 2021"
                className="mt-1 w-full rounded-lg border border-white/15 bg-obsidian px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-ivory/80">
              <input
                type="checkbox"
                checked={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.checked)}
                className="accent-gold"
              />
              Email notifications (Resend)
            </label>
            <label className="flex items-center gap-2.5 text-sm text-ivory/80">
              <input
                type="checkbox"
                checked={notifyPush}
                onChange={(e) => setNotifyPush(e.target.checked)}
                className="accent-gold"
              />
              Browser Web Push notifications
            </label>
            <button
              type="submit"
              className="rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold/90"
            >
              Save Preferences
            </button>
          </div>
        </form>
      </div>

      <div className="mt-8 rounded-xl border border-red-500/30 bg-red-500/5 p-6">
        <h2 className="text-base font-semibold text-red-300">Danger Zone — Account Deletion</h2>
        <p className="mt-1 text-xs text-ivory/65">
          Permanently removes your user profile, encrypted Date of Birth, portal sessions, and
          stored results.
        </p>
        <button
          onClick={handleDeleteAccount}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-500/50 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete My Account
        </button>
      </div>
    </DashboardShell>
  );
}
