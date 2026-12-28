import Link from "next/link";
import { Activity } from "lucide-react";

export function BrandLogo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/40 bg-surface-elevated text-gold transition-colors group-hover:border-gold">
        <Activity className="h-5 w-5" />
      </span>
      <div className="flex flex-col leading-none">
        <span className="text-base font-semibold tracking-tight text-ivory">ResultPulse</span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-gold-muted">
          StormForge
        </span>
      </div>
    </Link>
  );
}
