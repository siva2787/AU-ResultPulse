"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Cpu, Loader2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { apiFetch } from "@/lib/api";

interface ActivationResponse {
  activated: boolean;
  monitoringStatus: string;
  nextCheckAt: string;
}

export default function ActivatePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ActivationResponse | null>(null);

  async function handleActivate() {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<ActivationResponse>("/api/monitoring/activate", {
        method: "POST",
      });
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to activate monitoring");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-obsidian px-4 text-ivory">
      <div className="w-full max-w-lg rounded-2xl border border-gold/30 bg-surface p-8 text-center">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold/40 bg-obsidian text-gold">
          <Cpu className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ivory">
          Your ResultPulse automation is ready.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-ivory/70">
          Activating your profile validates your consent, initializes your background monitoring
          schedule in PostgreSQL, and enrolls you in the official COE publication watcher.
        </p>

        {error && (
          <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-left text-xs text-red-300">
            {error}
          </div>
        )}

        {result ? (
          <div className="mt-6 rounded-xl border border-emerald/40 bg-emerald/10 p-5 text-left">
            <div className="flex items-center gap-2 text-emerald">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-semibold">Automation Active</span>
            </div>
            <p className="mt-2 font-mono text-xs text-ivory/80">
              Status: {result.monitoringStatus}
            </p>
            <p className="mt-1 font-mono text-xs text-ivory/65">
              Next Scheduled Check: {new Date(result.nextCheckAt).toLocaleString()}
            </p>
            <button
              onClick={() => router.push("/dashboard")}
              className="mt-4 w-full rounded-lg bg-emerald px-4 py-2.5 text-sm font-semibold text-obsidian hover:bg-emerald/90"
            >
              Open Student Dashboard
            </button>
          </div>
        ) : (
          <button
            onClick={handleActivate}
            disabled={loading}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gold px-6 py-4 text-sm font-bold tracking-wider text-obsidian transition-colors hover:bg-gold/90 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                ACTIVATING BACKEND PIPELINE...
              </>
            ) : (
              "READY TO AUTOMATE"
            )}
          </button>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-ivory/50">
          <ShieldCheck className="h-4 w-4 text-emerald" />
          <span>Backed by real BullMQ queues &amp; PostgreSQL persistence</span>
        </div>
      </div>
    </div>
  );
}
