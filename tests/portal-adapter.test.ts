import { describe, expect, it } from "vitest";
import {
  AuthenticationStatusChecker,
  PortalSessionManager,
} from "../packages/portal-adapters/src/index.js";

describe("Portal Adapter Security & Session Handling", () => {
  it("detects CAPTCHA requirement when login_stu form is returned", () => {
    const checker = new AuthenticationStatusChecker();
    const status = checker.inspectResponse(
      "https://coe.annauniv.edu/home/",
      '<form name="login_stu"><img src="includes/captcha_student.php"><input name="security_code_student"></form>'
    );
    expect(status).toBe("CAPTCHA_REQUIRED");
  });

  it("detects authenticated students_corner.php page", () => {
    const checker = new AuthenticationStatusChecker();
    const status = checker.inspectResponse(
      "https://coe.annauniv.edu/home/students_corner.php",
      "<html><body><table><tr><th>Subject Code</th><th>Grade</th></tr></table></body></html>"
    );
    expect(status).toBe("AUTHENTICATED");
  });

  it("encrypts, decrypts, and checks expiry for portal session cookies", () => {
    process.env.ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const manager = new PortalSessionManager();
    const cookies = [{ name: "PHPSESSID", value: "abc123", domain: "coe.annauniv.edu", path: "/" }];

    const encrypted = manager.encryptSession(cookies);
    expect(encrypted).not.toContain("abc123");
    expect(manager.decryptSession(encrypted)).toEqual(cookies);
    expect(manager.isSessionExpired(new Date(Date.now() + 10 * 60_000))).toBe(false);
    expect(manager.isSessionExpired(new Date(Date.now() - 10_000))).toBe(true);
  });
});
