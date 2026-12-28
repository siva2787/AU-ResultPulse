import type { NextFunction, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { getPool } from "@resultpulse/database";

export interface AuthenticatedUser {
  id: string;
  email: string;
  emailVerified: boolean;
  role: "student" | "admin";
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing Bearer authorization token" });
      return;
    }

    const token = header.slice("Bearer ".length).trim();
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      res.status(503).json({ error: "Supabase authentication is not configured on the server" });
      return;
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: "Invalid or expired session token" });
      return;
    }

    const adminEmails = (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    let role: "student" | "admin" = adminEmails.includes((data.user.email ?? "").toLowerCase())
      ? "admin"
      : "student";

    try {
      const dbRes = await getPool().query<{ role: "student" | "admin" }>(
        `SELECT role FROM users WHERE id = $1`,
        [data.user.id]
      );
      if (dbRes.rows[0]?.role === "admin") {
        role = "admin";
      }
    } catch {
      // User row may not exist yet prior to profile registration
    }

    req.authUser = {
      id: data.user.id,
      email: data.user.email ?? "",
      emailVerified: Boolean(data.user.email_confirmed_at),
      role,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== "admin") {
    res.status(403).json({ error: "Administrator access required" });
    return;
  }
  next();
}
