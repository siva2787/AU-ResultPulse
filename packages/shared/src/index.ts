export * from "./state-machine.js";
export * from "./crypto.js";
export * from "./logger.js";

export interface NormalizedSubjectRecord {
  subjectCode: string;
  subjectName: string;
  grade: string;
  resultStatus: string;
}

export interface NormalizedResultPayload {
  registrationNumber: string;
  studentName?: string;
  department?: string;
  regulation?: string;
  examSession: string;
  semester: number;
  overallStatus: string;
  subjects: NormalizedSubjectRecord[];
  publicationDate?: string;
  sourceUrl: string;
  retrievedAt: string;
}

export type PublicationSignalStatus =
  | "NO_NEW_PUBLICATION"
  | "ANNOUNCED"
  | "SERVICE_ACCESSIBLE"
  | "SERVICE_UNAVAILABLE"
  | "VERIFIED";
