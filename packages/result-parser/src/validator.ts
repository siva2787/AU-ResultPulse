import { normalizedResultSchema } from "@resultpulse/validation";
import type { NormalizedResultPayload } from "@resultpulse/shared";

export interface ValidationResult {
  valid: boolean;
  reasons: string[];
  data?: NormalizedResultPayload;
}

export class ResultValidator {
  validate(payload: NormalizedResultPayload, expectedRegistrationNumber: string): ValidationResult {
    const reasons: string[] = [];

    const parsed = normalizedResultSchema.safeParse(payload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        reasons.push(`${issue.path.join(".")}: ${issue.message}`);
      }
    }

    if (
      payload.registrationNumber.trim().toUpperCase() !==
      expectedRegistrationNumber.trim().toUpperCase()
    ) {
      reasons.push(
        `Registration number mismatch: expected ${expectedRegistrationNumber}, got ${payload.registrationNumber}`
      );
    }

    const codes = new Set<string>();
    for (const s of payload.subjects) {
      if (codes.has(s.subjectCode)) {
        reasons.push(`Duplicate subject code detected: ${s.subjectCode}`);
      }
      codes.add(s.subjectCode);
    }

    if (reasons.length > 0) {
      return { valid: false, reasons };
    }

    return { valid: true, reasons: [], data: parsed.success ? parsed.data : payload };
  }
}
