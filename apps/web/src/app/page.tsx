import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Lock,
  Radio,
  Server,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

const STEPS = [
  {
    step: "01",
    title: "Register Once",
    desc: "Enter your Anna University registration number, date of birth, email, and mobile number with explicit monitoring consent.",
  },
  {
    step: "02",
    title: "Activate Automation",
    desc: "Press READY TO AUTOMATE to enroll your profile in ResultPulse's BullMQ background monitoring engine.",
  },
  {
    step: "03",
    title: "Continuous Signal Watch",
    desc: "Our central watcher monitors official Anna University COE announcements and verifies portal availability.",
  },
  {
    step: "04",
    title: "Authorized Extraction & Alert",
    desc: "Results are extracted from structured HTML, verified against your register number, stored securely, and delivered via Email & Push.",
  },
];

const FAQS = [
  {
    q: "Which Anna University students is ResultPulse built for?",
    a: "ResultPulse is engineered specifically for Anna University affiliated-college students (coe.annauniv.edu/home/ and aucoe.annauniv.edu).",
  },
  {
    q: "Does ResultPulse bypass Anna University CAPTCHAs?",
    a: "No. ResultPulse strictly respects portal security controls. When a fresh CAPTCHA verification is required by coe.annauniv.edu, ResultPulse notifies you for a guided verification handoff.",
  },
  {
    q: "How is my Date of Birth protected?",
    a: "Your Date of Birth is encrypted at rest using AES-256-GCM, protected by PostgreSQL Row Level Security, and never logged or exposed in API responses.",
  },
  {
    q: "Will I receive duplicate notifications?",
    a: "No. ResultPulse uses idempotent storage constraints and notification deduplication keys so you are alerted cleanly once per verified result.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      <header className="border-b border-white/10 bg-obsidian/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-ivory/80 transition-colors hover:text-ivory"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-obsidian transition-colors hover:bg-gold/90"
            >
              Register Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-surface px-3.5 py-1 text-xs font-medium tracking-wide text-gold">
              <Radio className="h-3.5 w-3.5" />
              ANNA UNIVERSITY AFFILIATED COLLEGES
            </div>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-ivory sm:text-6xl">
              Your Results. <span className="text-gold">Before the Crowd.</span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-ivory/75">
              Stop refreshing overloaded COE pages. Register once, press{" "}
              <span className="font-mono text-sm text-gold">READY TO AUTOMATE</span>, and let
              ResultPulse monitor official publication signals, acquire verified semester results,
              and notify you the moment they are ready.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3.5 text-sm font-semibold text-obsidian transition-colors hover:bg-gold/90"
              >
                Start Automated Monitoring
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="#architecture"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-surface px-6 py-3.5 text-sm font-medium text-ivory transition-colors hover:border-gold/40"
              >
                Inspect Architecture
              </Link>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-t border-white/10 bg-surface/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-ivory sm:text-3xl">
              How ResultPulse Works
            </h2>
            <p className="mt-2 text-sm text-ivory/65">
              End-to-end automated pipeline from publication detection to verified grade storage.
            </p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-white/10 bg-surface p-6 transition-colors hover:border-gold/30"
                >
                  <span className="font-mono text-xs font-semibold text-gold">{item.step}</span>
                  <h3 className="mt-3 text-lg font-medium text-ivory">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ivory/65">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features & Architecture */}
        <section id="architecture" className="border-t border-white/10 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-2">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-ivory sm:text-3xl">
                  Built for Reliability Under Peak Load
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ivory/70">
                  Instead of hammering Anna University servers from thousands of client browsers,
                  ResultPulse runs a single respectful central Publication Watcher backed by Redis
                  and BullMQ queues.
                </p>
                <div className="mt-8 space-y-4">
                  {[
                    {
                      icon: Cpu,
                      title: "Dedicated BullMQ Worker Pipeline",
                      desc: "Separate queues for publication monitoring, student acquisition, result validation, and notifications.",
                    },
                    {
                      icon: Server,
                      title: "Structured HTML Extraction",
                      desc: "Cheerio-based table parsing with Zod schema validation and registration-number verification.",
                    },
                    {
                      icon: BellRing,
                      title: "Multi-Channel Instant Alerts",
                      desc: "Idempotent Resend email, VAPID Web Push, and in-dashboard notifications.",
                    },
                  ].map((f) => {
                    const Icon = f.icon;
                    return (
                      <div key={f.title} className="flex gap-4 rounded-xl border border-white/10 bg-surface p-4">
                        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                        <div>
                          <h3 className="text-sm font-semibold text-ivory">{f.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-ivory/65">{f.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-surface p-8">
                <div className="flex items-center gap-2 text-emerald">
                  <ShieldCheck className="h-5 w-5" />
                  <span className="font-mono text-xs uppercase tracking-wider">
                    Security & Privacy First
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-semibold text-ivory">
                  Zero Plaintext Credentials. Strict Tenant Isolation.
                </h3>
                <ul className="mt-6 space-y-3 text-sm text-ivory/75">
                  {[
                    "AES-256-GCM encryption for Dates of Birth and portal sessions",
                    "PostgreSQL Row Level Security (RLS) isolating every student record",
                    "No CAPTCHA bypass — guided authorized student verification handoff",
                    "Redacted structured logging & full self-service account deletion",
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-8 flex items-center gap-2 rounded-lg border border-white/10 bg-obsidian px-4 py-3 text-xs text-ivory/65">
                  <Lock className="h-4 w-4 shrink-0 text-gold" />
                  <span>
                    Admin dashboards are strictly restricted from viewing student DOBs or session
                    secrets.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-white/10 bg-surface/40 py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-semibold tracking-tight text-ivory sm:text-3xl">
              Frequently Asked Questions
            </h2>
            <div className="mt-10 space-y-4">
              {FAQS.map((item) => (
                <div key={item.q} className="rounded-xl border border-white/10 bg-surface p-5">
                  <h3 className="text-sm font-semibold text-ivory">{item.q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ivory/65">{item.a}</p>
                </div>
              ))}
            </div>
            <div className="mt-12 text-center">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3 text-sm font-semibold text-obsidian transition-colors hover:bg-gold/90"
              >
                Create Your Monitoring Profile
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-ivory/55 sm:flex-row sm:px-6">
          <BrandLogo />
          <p>© {new Date().getFullYear()} StormForge Technologies. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
