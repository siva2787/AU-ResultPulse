import { z } from "zod";

export const registrationNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{8,15}$/, "Registration number must be 8-15 alphanumeric characters (e.g. 12-digit AU Register No.)");

export const dobSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^\d{2}-\d{2}-\d{4}$/.test(val) || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Date of birth must be in DD-MM-YYYY or YYYY-MM-DD format"
  )
  .transform((val) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const [y, m, d] = val.split("-");
      return `${d}-${m}-${y}`;
    }
    return val;
  });

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, "Enter a valid 10-15 digit mobile number");

export const studentRegistrationSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  registrationNumber: registrationNumberSchema,
  dateOfBirth: dobSchema,
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  phone: phoneSchema,
  institution: z.string().trim().max(160).optional(),
  department: z.string().trim().max(120).optional(),
  regulation: z.string().trim().max(32).optional(),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Explicit monitoring consent is required" }),
  }),
});

export type StudentRegistrationInput = z.infer<typeof studentRegistrationSchema>;

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: phoneSchema.optional(),
  institution: z.string().trim().max(160).optional(),
  department: z.string().trim().max(120).optional(),
  regulation: z.string().trim().max(32).optional(),
  notifyEmail: z.boolean().optional(),
  notifyPush: z.boolean().optional(),
});

export const monitoringToggleSchema = z.object({
  enabled: z.boolean(),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export const portalHandoffSchema = z.object({
  cookies: z
    .array(
      z.object({
        name: z.string().min(1),
        value: z.string(),
        domain: z.string().min(1),
        path: z.string().default("/"),
        expires: z.number().optional(),
        httpOnly: z.boolean().optional(),
        secure: z.boolean().optional(),
        sameSite: z.enum(["Strict", "Lax", "None"]).optional(),
      })
    )
    .min(1),
  expiresAt: z.string().datetime().optional(),
});

export const normalizedSubjectSchema = z.object({
  subjectCode: z.string().trim().min(3).max(20),
  subjectName: z.string().trim().min(2).max(200),
  grade: z.string().trim().min(1).max(10),
  resultStatus: z.string().trim().min(1).max(32),
});

export const normalizedResultSchema = z.object({
  registrationNumber: registrationNumberSchema,
  studentName: z.string().trim().optional(),
  department: z.string().trim().optional(),
  regulation: z.string().trim().optional(),
  examSession: z.string().trim().min(3).max(120),
  semester: z.number().int().min(1).max(10),
  overallStatus: z.string().trim().min(1).max(32),
  subjects: z.array(normalizedSubjectSchema).min(1),
  publicationDate: z.string().optional(),
  sourceUrl: z.string().url(),
  retrievedAt: z.string().datetime(),
});
