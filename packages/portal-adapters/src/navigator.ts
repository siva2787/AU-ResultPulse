import { chromium } from "playwright";
import type { PortalCookie } from "./types.js";
import { AuthenticationStatusChecker } from "./auth-checker.js";

export class ResultPageNavigator {
  private readonly authChecker = new AuthenticationStatusChecker();

  async fetchAuthenticatedResultHtml(params: {
    targetUrl: string;
    cookies: PortalCookie[];
    timeoutMs?: number;
  }): Promise<{
    ok: boolean;
    authStatus: ReturnType<AuthenticationStatusChecker["inspectResponse"]>;
    html?: string;
    finalUrl?: string;
    error?: string;
  }> {
    const timeoutMs = params.timeoutMs ?? 15_000;
    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({
        userAgent: "ResultPulse/1.0 (+https://stormforgetech.example.com)",
      });
      await context.addCookies(params.cookies);
      const page = await context.newPage();

      const response = await page.goto(params.targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: timeoutMs,
      });

      if (!response || response.status() >= 500) {
        return {
          ok: false,
          authStatus: "UNKNOWN",
          error: `Portal returned HTTP ${response?.status() ?? "NO_RESPONSE"}`,
        };
      }

      const html = await page.content();
      const finalUrl = page.url();
      const authStatus = this.authChecker.inspectResponse(finalUrl, html);

      if (authStatus !== "AUTHENTICATED") {
        return { ok: false, authStatus, finalUrl };
      }

      return { ok: true, authStatus, html, finalUrl };
    } catch (err) {
      return {
        ok: false,
        authStatus: "UNKNOWN",
        error: err instanceof Error ? err.message : "Unknown navigation error",
      };
    } finally {
      await browser.close();
    }
  }
}
