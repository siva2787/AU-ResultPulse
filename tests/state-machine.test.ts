import { describe, expect, it } from "vitest";
import {
  assertValidTransition,
  canTransitionState,
  decryptSensitive,
  encryptSensitive,
} from "../packages/shared/src/index.js";

describe("Automation State Machine & Encryption", () => {
  it("allows valid lifecycle transitions", () => {
    expect(canTransitionState("REGISTERED", "CONSENT_CONFIRMED")).toBe(true);
    expect(canTransitionState("MONITORING_ACTIVE", "PUBLICATION_DETECTED")).toBe(true);
    expect(canTransitionState("RESULT_STORED", "NOTIFICATION_SENT")).toBe(true);
    expect(assertValidTransition("CAPTCHA_ACTION_REQUIRED", "ACQUISITION_QUEUED")).toBe(
      "ACQUISITION_QUEUED"
    );
  });

  it("rejects invalid state jumps", () => {
    expect(canTransitionState("NOT_REGISTERED", "NOTIFICATION_SENT")).toBe(false);
    expect(() => assertValidTransition("REGISTERED", "RESULT_STORED")).toThrow();
  });

  it("encrypts and decrypts sensitive DOB with AES-256-GCM", () => {
    const key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const cipher = encryptSensitive("19-05-2004", key);
    expect(cipher).not.toContain("19-05-2004");
    expect(decryptSensitive(cipher, key)).toBe("19-05-2004");
  });
});
