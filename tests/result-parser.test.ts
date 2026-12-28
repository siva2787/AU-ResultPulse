import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ResultHTMLExtractor, ResultValidator } from "../packages/result-parser/src/index.js";

const fixturesDir = path.resolve(process.cwd(), "packages/result-parser/fixtures");

describe("ResultHTMLExtractor & ResultValidator", () => {
  const extractor = new ResultHTMLExtractor();
  const validator = new ResultValidator();

  it("extracts and validates a complete sanitized synthetic COE HTML fixture", () => {
    const html = fs.readFileSync(path.join(fixturesDir, "sanitized-coe-result.html"), "utf8");
    const outcome = extractor.extract(html, "https://coe.annauniv.edu/home/students_corner.php");

    expect(outcome.success).toBe(true);
    expect(outcome.data?.registrationNumber).toBe("312322104001");
    expect(outcome.data?.semester).toBe(4);
    expect(outcome.data?.subjects).toHaveLength(4);
    expect(outcome.data?.subjects[1]).toEqual({
      subjectCode: "CS3491",
      subjectName: "Artificial Intelligence and Machine Learning",
      grade: "O",
      resultStatus: "PASS",
    });

    const validated = validator.validate(outcome.data!, "312322104001");
    expect(validated.valid).toBe(true);
  });

  it("rejects mismatched registration numbers", () => {
    const html = fs.readFileSync(path.join(fixturesDir, "sanitized-coe-result.html"), "utf8");
    const outcome = extractor.extract(html, "https://coe.annauniv.edu/home/students_corner.php");
    const validated = validator.validate(outcome.data!, "312322104999");

    expect(validated.valid).toBe(false);
    expect(validated.reasons[0]).toContain("Registration number mismatch");
  });

  it("rejects incomplete HTML tables without inventing missing grades", () => {
    const html = fs.readFileSync(path.join(fixturesDir, "incomplete-result.html"), "utf8");
    const outcome = extractor.extract(html, "https://coe.annauniv.edu/home/students_corner.php");

    expect(outcome.success).toBe(false);
    expect(outcome.errors.some((e) => e.code === "INCOMPLETE_ROW")).toBe(true);
  });
});
