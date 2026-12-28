const SENSITIVE_KEYS = new Set([
  "dob",
  "dateofbirth",
  "date_of_birth",
  "date_of_birth_encrypted",
  "password",
  "cookies",
  "encrypted_cookies",
  "captcha",
  "security_code_student",
  "authorization",
  "token",
  "service_role_key",
]);

function redactObject(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactObject);
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactObject(v);
      }
    }
    return out;
  }
  return value;
}

export type LogLevel = "info" | "warn" | "error" | "debug";

export function createLogger(service: string) {
  const emit = (level: LogLevel, message: string, meta?: Record<string, unknown>) => {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      service,
      message,
      ...(meta ? { meta: redactObject(meta) } : {}),
    };
    const line = JSON.stringify(entry);
    if (level === "error") {
      console.error(line);
    } else if (level === "warn") {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  return {
    info: (msg: string, meta?: Record<string, unknown>) => emit("info", msg, meta),
    warn: (msg: string, meta?: Record<string, unknown>) => emit("warn", msg, meta),
    error: (msg: string, meta?: Record<string, unknown>) => emit("error", msg, meta),
    debug: (msg: string, meta?: Record<string, unknown>) => emit("debug", msg, meta),
  };
}
