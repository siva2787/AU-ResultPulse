export type AuthCheckStatus = "AUTHENTICATED" | "CAPTCHA_REQUIRED" | "SESSION_EXPIRED" | "UNKNOWN";

export class AuthenticationStatusChecker {
  inspectResponse(url: string, html: string): AuthCheckStatus {
    const lowerUrl = url.toLowerCase();
    const lowerHtml = html.toLowerCase();

    if (
      lowerHtml.includes("name=\"login_stu\"") ||
      lowerHtml.includes("security_code_student") ||
      lowerHtml.includes("includes/captcha_student.php")
    ) {
      return "CAPTCHA_REQUIRED";
    }

    if (lowerUrl.includes("students_corner.php") && !lowerHtml.includes("login_stu")) {
      return "AUTHENTICATED";
    }

    if (lowerHtml.includes("session expired") || lowerHtml.includes("please login")) {
      return "SESSION_EXPIRED";
    }

    return "UNKNOWN";
  }
}
