import { decryptSensitive, encryptSensitive } from "@resultpulse/shared";
import type { PortalCookie } from "./types.js";

export class PortalSessionManager {
  encryptSession(cookies: PortalCookie[]): string {
    return encryptSensitive(JSON.stringify(cookies));
  }

  decryptSession(encryptedCookies: string): PortalCookie[] {
    const raw = decryptSensitive(encryptedCookies);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("Invalid decrypted session cookie payload");
    }
    return parsed as PortalCookie[];
  }

  isSessionExpired(expiresAt?: Date | string | null): boolean {
    if (!expiresAt) return true;
    const expiryTime = typeof expiresAt === "string" ? Date.parse(expiresAt) : expiresAt.getTime();
    if (Number.isNaN(expiryTime)) return true;
    // Treat sessions expiring within 60 seconds as expired
    return expiryTime - Date.now() < 60_000;
  }
}
