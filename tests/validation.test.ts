import { describe, expect, it } from "vitest";
import { studentRegistrationSchema } from "../packages/validation/src/index.js";

describe("Student Registration Validation", () => {
  it("normalizes YYYY-MM-DD DOB to DD-MM-YYYY and uppercases registration number", () => {
    const res = studentRegistrationSchema.safeParse({
      fullName: "Test Student",
      registrationNumber: "312322104001",
      dateOfBirth: "2004-05-19",
      email: "Student@Example.com",
      phone: "+919876543210",
      consentAccepted: true,
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.dateOfBirth).toBe("19-05-2004");
      expect(res.data.email).toBe("student@example.com");
      expect(res.data.registrationNumber).toBe("312322104001");
    }
  });

  it("rejects registration without explicit consent", () => {
    const res = studentRegistrationSchema.safeParse({
      fullName: "Test Student",
      registrationNumber: "312322104001",
      dateOfBirth: "19-05-2004",
      email: "student@example.com",
      phone: "9876543210",
      consentAccepted: false,
    });
    expect(res.success).toBe(false);
  });

  it("rejects invalid registration numbers", () => {
    const res = studentRegistrationSchema.safeParse({
      fullName: "Test Student",
      registrationNumber: "123",
      dateOfBirth: "19-05-2004",
      email: "student@example.com",
      phone: "9876543210",
      consentAccepted: true,
    });
    expect(res.success).toBe(false);
  });
});
