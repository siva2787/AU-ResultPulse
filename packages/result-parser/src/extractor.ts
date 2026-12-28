import * as cheerio from "cheerio";
import type { NormalizedResultPayload, NormalizedSubjectRecord } from "@resultpulse/shared";

export interface ExtractionError {
  code: string;
  message: string;
}

export interface ExtractionOutcome {
  success: boolean;
  data?: NormalizedResultPayload;
  errors: ExtractionError[];
}

function cleanText(raw: string | undefined): string {
  return (raw ?? "").replace(/\s+/g, " ").trim();
}

function parseSemester(raw: string): number | null {
  const match = raw.match(/\d+/);
  if (!match) return null;
  const num = Number.parseInt(match[0], 10);
  return num >= 1 && num <= 10 ? num : null;
}

export class ResultHTMLExtractor {
  extract(html: string, sourceUrl: string, retrievedAt = new Date().toISOString()): ExtractionOutcome {
    const errors: ExtractionError[] = [];
    if (!html || html.trim().length < 20) {
      return {
        success: false,
        errors: [{ code: "EMPTY_HTML", message: "Portal returned empty HTML document" }],
      };
    }

    const $ = cheerio.load(html);

    // Extract metadata from common COE student header tables or labeled blocks
    const metaMap = new Map<string, string>();
    $("table tr").each((_, row) => {
      const cells = $(row).find("th, td");
      if (cells.length >= 2) {
        const key = cleanText($(cells[0]).text()).toLowerCase().replace(/[:*]/g, "");
        const val = cleanText($(cells[1]).text());
        if (key && val) {
          metaMap.set(key, val);
        }
      }
    });

    const registrationNumber = (
      cleanText($("#reg_no, [data-field='registration_number']").text()) ||
      metaMap.get("register number") ||
      metaMap.get("reg no") ||
      metaMap.get("register no") ||
      ""
    ).toUpperCase();

    const studentName =
      cleanText($("#student_name, [data-field='student_name']").text()) ||
      metaMap.get("name") ||
      metaMap.get("student name") ||
      undefined;

    const department =
      cleanText($("#department, [data-field='department']").text()) ||
      metaMap.get("branch") ||
      metaMap.get("department") ||
      undefined;

    const regulation =
      cleanText($("#regulation, [data-field='regulation']").text()) ||
      metaMap.get("regulation") ||
      undefined;

    const examSession =
      cleanText($("#exam_session, [data-field='exam_session']").text()) ||
      metaMap.get("examination") ||
      metaMap.get("exam session") ||
      metaMap.get("session") ||
      "";

    const semesterRaw =
      cleanText($("#semester, [data-field='semester']").text()) ||
      metaMap.get("semester") ||
      "";

    if (!registrationNumber) {
      errors.push({ code: "MISSING_REG_NO", message: "Registration number not found in result HTML" });
    }
    if (!examSession) {
      errors.push({ code: "MISSING_EXAM_SESSION", message: "Examination session not found in result HTML" });
    }

    // Locate the subject results table by header inspection
    let subjectTable: cheerio.Cheerio<any> | null = null;
    let colIdx = { semester: -1, code: -1, name: -1, grade: -1, status: -1 };

    $("table").each((_, tbl) => {
      const headers = $(tbl)
        .find("tr")
        .first()
        .find("th, td")
        .map((__, el) => cleanText($(el).text()).toLowerCase())
        .get();

      const codeI = headers.findIndex((h) => h.includes("subject code") || h === "code" || h.includes("sub code"));
      const gradeI = headers.findIndex((h) => h === "grade" || h.includes("letter grade"));
      const statusI = headers.findIndex((h) => h.includes("result") || h === "status");

      if (codeI !== -1 && gradeI !== -1) {
        subjectTable = $(tbl);
        colIdx = {
          semester: headers.findIndex((h) => h.includes("sem")),
          code: codeI,
          name: headers.findIndex((h) => h.includes("subject name") || h.includes("title") || h.includes("course")),
          grade: gradeI,
          status: statusI,
        };
        return false;
      }
      return undefined;
    });

    if (!subjectTable) {
      errors.push({ code: "MISSING_RESULT_TABLE", message: "No structured subject result table found" });
      return { success: false, errors };
    }

    const subjects: NormalizedSubjectRecord[] = [];
    const seenCodes = new Set<string>();
    let inferredSemester = parseSemester(semesterRaw);

    $(subjectTable)
      .find("tr")
      .slice(1)
      .each((_, row) => {
        const cells = $(row).find("td");
        if (cells.length === 0) return;

        const subjectCode = cleanText($(cells[colIdx.code]).text()).toUpperCase();
        const subjectName = colIdx.name !== -1 ? cleanText($(cells[colIdx.name]).text()) : "";
        const grade = cleanText($(cells[colIdx.grade]).text()).toUpperCase();
        const resultStatus =
          colIdx.status !== -1 ? cleanText($(cells[colIdx.status]).text()).toUpperCase() : "";

        if (colIdx.semester !== -1 && !inferredSemester) {
          inferredSemester = parseSemester(cleanText($(cells[colIdx.semester]).text()));
        }

        if (!subjectCode || !grade) {
          errors.push({
            code: "INCOMPLETE_ROW",
            message: `Incomplete subject row encountered (code="${subjectCode}", grade="${grade}")`,
          });
          return;
        }

        if (seenCodes.has(subjectCode)) {
          return; // Deduplicate repeated subject rows
        }
        seenCodes.add(subjectCode);

        subjects.push({
          subjectCode,
          subjectName: subjectName || subjectCode,
          grade,
          resultStatus: resultStatus || (["U", "RA", "AB", "W", "WH"].includes(grade) ? "RA" : "PASS"),
        });
      });

    if (subjects.length === 0) {
      errors.push({ code: "NO_SUBJECTS", message: "Result table contained zero valid subject rows" });
    }

    if (!inferredSemester) {
      errors.push({ code: "MISSING_SEMESTER", message: "Semester number could not be determined" });
    }

    if (errors.length > 0 || !inferredSemester) {
      return { success: false, errors };
    }

    const hasFail = subjects.some((s) => ["RA", "FAIL", "ARREAR", "AB", "WH"].includes(s.resultStatus));
    const overallStatus = hasFail ? "RA" : "PASS";

    return {
      success: true,
      data: {
        registrationNumber,
        studentName,
        department,
        regulation,
        examSession,
        semester: inferredSemester,
        overallStatus,
        subjects,
        sourceUrl,
        retrievedAt,
      },
      errors: [],
    };
  }
}
