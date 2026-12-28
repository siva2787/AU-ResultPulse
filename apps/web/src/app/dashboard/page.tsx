"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Bell, Clock, FileCheck2, Radio } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";

interface MeResponse {
  user: { full_name: string; email: string; email_verified: boolean };
  profile: {
    registration_number: string;
    monitoring_enabled: boolean;
    monitoring_status: string;
  };
  monitoringJob: {
    last_checked_at: string | null;
    next_check_at: string | null;
    failure_reason: string | null;
  } | null;
  summary: {
    semesterCount: number;
    subjectCount: number;
    latestResultStatus: string | null;
    unreadNotifications: number;
    latestPublication: {
      exam_session: string;
      verification_status: string;
      detected_at: string;
    } | null;
  };
  recentActivity: Array<{
    id: string;
    job_type: string;
    status: string;
    message: string;
    timestamp: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<MeResponse>("/api/students/me")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"));
  }, []);

  if (error) {
    return (
      <DashboardShell title="Student Dashboard" subtitle="Monitoring & result overview">
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-200">
          {error}
          <div className="mt-4">
            <Link href="/login" className="text-gold underline">
              Sign in again
            </Link>
          </div>
        </div>
      </DashboardShell>
    );
  }

  if (!data) {
    return (
      <DashboardShell title="Student Dashboard" subtitle="Loading your monitoring profile...">
        <div className="h-40 animate-pulse rounded-xl border border-white/10 bg-surface" />
      </DashboardShell>
    );
  }

  const needsVerification =
    data.profile.monitoring_status === "CAPTCHA_ACTION_REQUIRED" ||
    data.profile.monitoring_status === "AUTHENTICATION_REQUIRED";

  return (
    <DashboardShell
      title={`Welcome back, ${data.user.full_name}`}
      subtitle={`Register No: ${data.profile.registration_number}`}
    >
      {needsVerification && (
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-gold/50 bg-gold/10 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
            <div>
              <h2 className="text-sm font-semibold text-gold">
                Portal Verification Attention Required
              </h2>
              <p className="mt-1 text-xs text-ivory/80">
                Anna University COE requires an active CAPTCHA-verified session to retrieve your
                results. ResultPulse never bypasses CAPTCHA controls.
              </p>
            </div>
          </div>
          <a
            href="https://coe.annauniv.edu/home/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold/90"
          >
            Open Official COE Portal
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Top Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ivory/60">
            <span>Monitoring Status</span>
            <Radio className="h-4 w-4 text-gold" />
          </div>
          <div className="mt-3">
            <StatusBadge status={data.profile.monitoring_status} />
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ivory/60">
            <span>Latest Exam Session</span>
            <Clock className="h-4 w-4 text-gold" />
          </div>
          <p className="mt-3 text-lg font-semibold text-ivory">
            {data.summary.latestPublication?.exam_session ?? "Awaiting Signal"}
          </p>
          <p className="mt-1 font-mono text-[11px] text-ivory/50">
            Next Check:{" "}
            {data.monitoringJob?.next_check_at
              ? new Date(data.monitoringJob.next_check_at).toLocaleTimeString()
              : "Scheduled"}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ivory/60">
            <span>Stored Records</span>
            <FileCheck2 className="h-4 w-4 text-emerald" />
          </div>
          <p className="mt-3 text-lg font-semibold text-ivory">
            {data.summary.semesterCount} Semesters · {data.summary.subjectCount} Subjects
          </p>
          <p className="mt-1 font-mono text-[11px] text-emerald">
            Latest Status: {data.summary.latestResultStatus ?? "None yet"}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ivory/60">
            <span>Notifications</span>
            <Bell className="h-4 w-4 text-gold" />
          </div>
          <p className="mt-3 text-lg font-semibold text-ivory">
            {data.summary.unreadNotifications} Unread
          </p>
          <Link href="/notifications" className="mt-1 inline-block text-xs text-gold hover:underline">
            View notification center →
          </Link>
        </div>
      </div>

      {/* Actions & Recent Activity */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-surface p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ivory">Recent Automation Activity</h2>
            <span className="font-mono text-xs text-ivory/50">
              Last checked:{" "}
              {data.monitoringJob?.last_checked_at
                ? new Date(data.monitoringJob.last_checked_at).toLocaleString()
                : "Pending"}
            </span>
          </div>

          {data.recentActivity.length === 0 ? (
            <p className="mt-6 text-sm text-ivory/55">
              No automation events recorded yet. Activate monitoring to begin.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/5">
              {data.recentActivity.map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm text-ivory">{log.message}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-ivory/50">
                      {log.job_type} · {log.status}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-ivory/45">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-surface p-6">
          <h2 className="text-base font-semibold text-ivory">Quick Actions</h2>
          <div className="mt-4 space-y-3">
            <Link
              href="/results"
              className="flex w-full items-center justify-between rounded-lg bg-gold px-4 py-3 text-sm font-semibold text-obsidian hover:bg-gold/90"
            >
              View My Results
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/activate"
              className="flex w-full items-center justify-between rounded-lg border border-white/15 bg-obsidian px-4 py-3 text-sm text-ivory hover:border-gold/40"
            >
              Activation Controls
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/settings"
              className="flex w-full items-center justify-between rounded-lg border border-white/15 bg-obsidian px-4 py-3 text-sm text-ivory hover:border-gold/40"
            >
              Preferences &amp; Privacy
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
