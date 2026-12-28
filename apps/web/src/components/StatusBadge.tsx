import type { MonitoringState } from "@resultpulse/shared";

export function StatusBadge({ status }: { status: MonitoringState | string }) {
  const isSuccess =
    status === "MONITORING_ACTIVE" ||
    status === "RESULT_STORED" ||
    status === "NOTIFICATION_SENT" ||
    status === "RESULT_VERIFIED";
  const isWarning =
    status === "CAPTCHA_ACTION_REQUIRED" ||
    status === "AUTHENTICATION_REQUIRED" ||
    status === "PORTAL_UNAVAILABLE" ||
    status === "EXTRACTION_FAILED" ||
    status === "VALIDATION_FAILED";
  const isPaused = status === "MONITORING_PAUSED" || status === "NOT_REGISTERED";

  const colorClass = isSuccess
    ? "border-emerald/40 bg-emerald/10 text-emerald"
    : isWarning
      ? "border-gold/50 bg-gold/10 text-gold"
      : isPaused
        ? "border-neutral-700 bg-neutral-800/60 text-neutral-400"
        : "border-ivory/20 bg-surface-elevated text-ivory";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-wide ${colorClass}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isSuccess ? "bg-emerald" : isWarning ? "bg-gold" : isPaused ? "bg-neutral-500" : "bg-ivory"
        }`}
      />
      {status.replaceAll("_", " ")}
    </span>
  );
}
