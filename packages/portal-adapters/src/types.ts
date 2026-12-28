import type { NormalizedResultPayload, PublicationSignalStatus } from "@resultpulse/shared";

export interface PortalCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
}

export interface PublicationSignal {
  status: PublicationSignalStatus;
  source: string;
  examSession: string;
  title: string;
  contentHash: string;
  portalReachable: boolean;
  detectedAt: string;
  evidenceMetadata: Record<string, unknown>;
}

export type AcquisitionStatus =
  | "SUCCESS"
  | "CAPTCHA_ACTION_REQUIRED"
  | "AUTHENTICATION_REQUIRED"
  | "PORTAL_UNAVAILABLE"
  | "EXTRACTION_FAILED";

export interface AcquisitionOutcome {
  status: AcquisitionStatus;
  result?: NormalizedResultPayload;
  reason?: string;
}

export interface PortalAdapter {
  readonly portalId: string;
  checkPublicationSignals(): Promise<PublicationSignal>;
  checkPortalAvailability(): Promise<{ reachable: boolean; statusCode?: number; latencyMs: number }>;
  acquireStudentResult(params: {
    registrationNumber: string;
    encryptedCookies?: string | null;
    cookiesExpiresAt?: Date | null;
  }): Promise<AcquisitionOutcome>;
}
