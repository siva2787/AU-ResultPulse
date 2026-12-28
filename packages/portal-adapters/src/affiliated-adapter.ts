import { ResultHTMLExtractor, ResultValidator } from "@resultpulse/result-parser";
import { PortalSessionManager } from "./session-manager.js";
import { ResultPageNavigator } from "./navigator.js";
import { PublicationSignalWatcher } from "./publication-watcher.js";
import type { AcquisitionOutcome, PortalAdapter, PublicationSignal } from "./types.js";

export class AffiliatedCollegePortalAdapter implements PortalAdapter {
  readonly portalId = "anna-univ-affiliated-coe";
  private readonly sessionManager = new PortalSessionManager();
  private readonly navigator = new ResultPageNavigator();
  private readonly extractor = new ResultHTMLExtractor();
  private readonly validator = new ResultValidator();
  private readonly watcher = new PublicationSignalWatcher();

  private readonly studentsCornerUrl =
    process.env.PORTAL_RESULTS_URL ?? "https://coe.annauniv.edu/home/students_corner.php";

  async checkPublicationSignals(): Promise<PublicationSignal> {
    return this.watcher.checkSignals();
  }

  async checkPortalAvailability() {
    return this.watcher.checkPortalAvailability();
  }

  async acquireStudentResult(params: {
    registrationNumber: string;
    encryptedCookies?: string | null;
    cookiesExpiresAt?: Date | null;
  }): Promise<AcquisitionOutcome> {
    const availability = await this.checkPortalAvailability();
    if (!availability.reachable) {
      return {
        status: "PORTAL_UNAVAILABLE",
        reason: `COE portal unreachable (status: ${availability.statusCode ?? "timeout"})`,
      };
    }

    if (!params.encryptedCookies || this.sessionManager.isSessionExpired(params.cookiesExpiresAt)) {
      return {
        status: "CAPTCHA_ACTION_REQUIRED",
        reason:
          "Anna University COE requires an active CAPTCHA-verified student session. Complete Verification Handoff in ResultPulse.",
      };
    }

    const cookies = this.sessionManager.decryptSession(params.encryptedCookies);
    const navResult = await this.navigator.fetchAuthenticatedResultHtml({
      targetUrl: this.studentsCornerUrl,
      cookies,
    });

    if (!navResult.ok) {
      if (navResult.authStatus === "CAPTCHA_REQUIRED") {
        return {
          status: "CAPTCHA_ACTION_REQUIRED",
          reason: "Portal requested fresh CAPTCHA verification on login_stu.",
        };
      }
      if (navResult.authStatus === "SESSION_EXPIRED") {
        return {
          status: "AUTHENTICATION_REQUIRED",
          reason: "Portal PHP session expired.",
        };
      }
      return {
        status: "PORTAL_UNAVAILABLE",
        reason: navResult.error ?? "Unable to load student result page.",
      };
    }

    const extracted = this.extractor.extract(
      navResult.html ?? "",
      navResult.finalUrl ?? this.studentsCornerUrl
    );
    if (!extracted.success || !extracted.data) {
      return {
        status: "EXTRACTION_FAILED",
        reason: extracted.errors.map((e) => e.message).join("; "),
      };
    }

    const validated = this.validator.validate(extracted.data, params.registrationNumber);
    if (!validated.valid || !validated.data) {
      return {
        status: "EXTRACTION_FAILED",
        reason: validated.reasons.join("; "),
      };
    }

    return {
      status: "SUCCESS",
      result: validated.data,
    };
  }
}
