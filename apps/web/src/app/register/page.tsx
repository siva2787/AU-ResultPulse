"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Lock } from "lucide-react";
import { studentRegistrationSchema } from "@resultpulse/validation";
import { BrandLogo } from "@/components/BrandLogo";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

const registerFormSchema = studentRegistrationSchema.extend({
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    setVerificationNotice(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: { full_name: values.fullName },
        },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (!data.session) {
        setVerificationNotice(
          "Account created! Please check your email to verify your address, then sign in to activate ResultPulse."
        );
        return;
      }

      await apiFetch("/api/students/register-profile", {
        method: "POST",
        body: JSON.stringify({
          fullName: values.fullName,
          registrationNumber: values.registrationNumber,
          dateOfBirth: values.dateOfBirth,
          email: values.email,
          phone: values.phone,
          institution: values.institution,
          department: values.department,
          regulation: values.regulation,
          consentAccepted: values.consentAccepted,
        }),
      });

      router.push("/activate");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Registration failed");
    }
  }

  return (
    <div className="min-h-screen bg-obsidian px-4 py-10 text-ivory">
      <div className="mx-auto max-w-xl">
        <div className="mb-8 flex items-center justify-between">
          <BrandLogo />
          <Link href="/login" className="text-sm text-ivory/70 hover:text-gold">
            Already registered? Sign In
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-ivory">
            Student Registration
          </h1>
          <p className="mt-1.5 text-sm text-ivory/65">
            Register your Anna University affiliated-college profile to enable automated result
            monitoring.
          </p>

          {serverError && (
            <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
              {serverError}
            </div>
          )}

          {verificationNotice && (
            <div className="mt-5 rounded-lg border border-emerald/40 bg-emerald/10 p-4 text-sm text-emerald">
              {verificationNotice}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-ivory/75">
                Full Name
              </label>
              <input
                {...register("fullName")}
                placeholder="e.g. Karthik Sundaram"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-400">{errors.fullName.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-ivory/75">
                  AU Registration Number
                </label>
                <input
                  {...register("registrationNumber")}
                  placeholder="12-digit Register No."
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-obsidian px-3.5 py-2.5 font-mono text-sm uppercase text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none"
                />
                {errors.registrationNumber && (
                  <p className="mt-1 text-xs text-red-400">{errors.registrationNumber.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-ivory/75">
                  Date of Birth (DD-MM-YYYY)
                </label>
                <input
                  {...register("dateOfBirth")}
                  placeholder="DD-MM-YYYY"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-obsidian px-3.5 py-2.5 font-mono text-sm text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none"
                />
                {errors.dateOfBirth && (
                  <p className="mt-1 text-xs text-red-400">{errors.dateOfBirth.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-ivory/75">
                  Email Address
                </label>
                <input
                  type="email"
                  {...register("email")}
                  placeholder="student@college.edu"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-ivory/75">
                  Mobile Number
                </label>
                <input
                  {...register("phone")}
                  placeholder="+919876543210"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-obsidian px-3.5 py-2.5 font-mono text-sm text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-red-400">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-ivory/75">
                Account Password
              </label>
              <input
                type="password"
                {...register("password")}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-ivory/35 focus:border-gold focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-obsidian p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  {...register("consentAccepted")}
                  className="mt-1 h-4 w-4 rounded border-white/30 bg-surface accent-gold"
                />
                <span className="text-xs leading-relaxed text-ivory/75">
                  I explicitly authorize ResultPulse (StormForge Technologies) to monitor official
                  Anna University result publication signals, process my encrypted profile for
                  authorized result acquisition, and send me email/push notifications.
                </span>
              </label>
              {errors.consentAccepted && (
                <p className="mt-2 text-xs text-red-400">{errors.consentAccepted.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gold px-5 py-3 text-sm font-semibold text-obsidian transition-colors hover:bg-gold/90 disabled:opacity-50"
            >
              {isSubmitting ? "Creating Secure Profile..." : "Continue to Activation"}
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="flex items-center justify-center gap-1.5 pt-2 text-xs text-ivory/50">
              <Lock className="h-3.5 w-3.5 text-gold" />
              <span>Date of Birth is encrypted with AES-256-GCM before storage</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
