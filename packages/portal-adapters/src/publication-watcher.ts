import * as cheerio from "cheerio";
import { sha256Hex } from "@resultpulse/shared";
import type { PublicationSignal } from "./types.js";

export class PublicationSignalWatcher {
  constructor(
    private readonly announcementsUrl = process.env.PORTAL_ANNOUNCEMENTS_URL ?? "https://aucoe.annauniv.edu/",
    private readonly loginUrl = process.env.PORTAL_LOGIN_URL ?? "https://coe.annauniv.edu/home/",
    private readonly timeoutMs = Number(process.env.PORTAL_REQUEST_TIMEOUT_MS ?? 15000)
  ) {}

  async checkPortalAvailability(): Promise<{ reachable: boolean; statusCode?: number; latencyMs: number }> {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const res = await fetch(this.loginUrl, {
        method: "GET",
        signal: controller.signal,
        headers: { "User-Agent": "ResultPulse-Monitor/1.0" },
      });
      clearTimeout(timer);
      return {
        reachable: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - start,
      };
    } catch {
      return { reachable: false, latencyMs: Date.now() - start };
    }
  }

  async checkSignals(): Promise<PublicationSignal> {
    const detectedAt = new Date().toISOString();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const res = await fetch(this.announcementsUrl, {
        method: "GET",
        signal: controller.signal,
        headers: { "User-Agent": "ResultPulse-Monitor/1.0" },
      });
      clearTimeout(timer);

      if (!res.ok) {
        return {
          status: "SERVICE_UNAVAILABLE",
          source: this.announcementsUrl,
          examSession: "Unknown",
          title: `Announcements portal returned HTTP ${res.status}`,
          contentHash: sha256Hex(`unavailable:${res.status}`),
          portalReachable: false,
          detectedAt,
          evidenceMetadata: { httpStatus: res.status },
        };
      }

      const html = await res.text();
      const $ = cheerio.load(html);

      const candidates: string[] = [];
      $("a, li, p").each((_, el) => {
        const text = $(el).text().replace(/\s+/g, " ").trim();
        if (
          text.length > 15 &&
          text.length < 300 &&
          /result/i.test(text) &&
          /published|nov|dec|apr|may|exam|semester|affiliated/i.test(text)
        ) {
          candidates.push(text);
        }
      });

      const uniqueCandidates = Array.from(new Set(candidates)).slice(0, 10);
      const topHeadline = uniqueCandidates[0] ?? "No new affiliated-college result announcement detected";
      const contentHash = sha256Hex(uniqueCandidates.join("|") || "NO_RESULT_ANNOUNCEMENTS");

      const availability = await this.checkPortalAvailability();
      const sessionMatch = topHeadline.match(/(Nov\s*\/?\s*Dec\s*\d{4}|Apr(?:il)?\s*\/?\s*May\s*\d{4}|July\s*\/?\s*August\s*-?\s*\d{4})/i);
      const examSession = sessionMatch ? sessionMatch[1].replace(/\s+/g, " ") : "Latest COE Session";

      if (uniqueCandidates.length === 0) {
        return {
          status: "NO_NEW_PUBLICATION",
          source: this.announcementsUrl,
          examSession,
          title: topHeadline,
          contentHash,
          portalReachable: availability.reachable,
          detectedAt,
          evidenceMetadata: { portalStatus: availability.statusCode, candidateCount: 0 },
        };
      }

      return {
        status: availability.reachable ? "SERVICE_ACCESSIBLE" : "ANNOUNCED",
        source: this.announcementsUrl,
        examSession,
        title: topHeadline,
        contentHash,
        portalReachable: availability.reachable,
        detectedAt,
        evidenceMetadata: {
          portalStatus: availability.statusCode,
          latencyMs: availability.latencyMs,
          headlines: uniqueCandidates.slice(0, 5),
        },
      };
    } catch (err) {
      return {
        status: "SERVICE_UNAVAILABLE",
        source: this.announcementsUrl,
        examSession: "Unknown",
        title: err instanceof Error ? err.message : "Failed to reach announcements portal",
        contentHash: sha256Hex("fetch-error"),
        portalReachable: false,
        detectedAt,
        evidenceMetadata: { error: err instanceof Error ? err.message : "Unknown error" },
      };
    }
  }
}
