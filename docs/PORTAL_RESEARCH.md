# Anna University COE Portal Research

> **Research Date:** 2026-12-28  
> **Conducted By:** StormForge Technologies — ResultPulse Engineering  
> **Scope:** Live HTTP & HTML inspection of official Anna University examination portals for affiliated-college result automation.

---

## 1. Sources Investigated

| URL | HTTP Status | Purpose / Ownership | Target Audience |
| --- | --- | --- | --- |
| `https://coe.annauniv.edu/` | `200 OK` (78 bytes) | Entry redirector (`window.location = "https://coe.annauniv.edu/home"`) | Affiliated Colleges & Distance Education |
| `https://coe.annauniv.edu/home/` | `200 OK` (24,982 bytes) | **Primary active COE Student & Institution Portal** (`Anna University - COE, Chennai`) | **Affiliated Colleges** & Distance Education |
| `https://coe1.annauniv.edu/home/` | `200 OK` (23,693 bytes) | Legacy COE portal; Student Login box displays `"We're redirecting you to our new site..."` and posts to `https://coe.annauniv.edu/home/` | Legacy Affiliated Colleges |
| `https://aucoe.annauniv.edu/` | `200 OK` (34,813 bytes) | Official O/o Controller of Examinations informational & announcements portal (`Controller of Examinations - Anna University`) | All Affiliated Colleges (Announcements, Timetables, Result Notices) |
| `https://acoe.annauniv.edu/acoe_ud/pub_res.php` | `200 OK` (15,291 bytes) | Additional Controller of Examinations — University Departments (`CEG, MIT, ACT and SAP Campuses`), links to SEMS (`https://acoe.annauniv.edu/sems`) | **University Departments ONLY** (Not Affiliated Colleges) |

---

## 2. Correct Affiliated-College Portal Identification

- **Primary Student Result Portal:** `https://coe.annauniv.edu/home/`
- **Primary Publication Announcements Portal:** `https://aucoe.annauniv.edu/` (and the announcements marquee / `exp_msg_home.php` on `https://coe.annauniv.edu/home/`)
- **Excluded Portal:** `acoe.annauniv.edu` / SEMS is strictly for University Departments (CEG, MIT, ACT, SAP) and must **not** be targeted for affiliated-college students.
- **Legacy Portal:** `coe1.annauniv.edu/home/` redirects students to `coe.annauniv.edu/home/`.

---

## 3. Observed Page Structure & Actual Login Fields

On `https://coe.annauniv.edu/home/`, two `<form>` elements are present:

1. **Institution / Staff Login** (`name="login"`, `action="index_support.php"`): Uses `username` (`maxlength="8"`), `password`, `security_code`, `salt`, and `pagetoken`. Not used for students.
2. **Student Login** (`name="login_stu"`, `id="login_stu"`, `method="POST"`, `action="students_corner.php"`, `onsubmit="return stu_result();"`, `autocomplete="off"`):
   - **Dynamic Hidden Token:** `<input type="hidden" name="<20-char-alphanumeric>" id="<20-char-alphanumeric>" value="<20-char-alphanumeric>">` (regenerated per page load).
   - **Register Number:** `<input name="register_no" id="register_no" type="text" maxlength="15" size="12" class="login_input" />` (alphanumeric validation via `alphaandno(event)`).
   - **Date of Birth:** `<input name="dob" id="dob" type="text" maxlength="10" size="10" class="login_input" />` labeled `Date of Birth [DD-MM-YYYY]` (numeric + hyphen validation via `numberandhypen(event)`).
   - **CAPTCHA Input:** `<input name="security_code_student" id="security_code_student" type="text" class="login_input" />`.
   - **Submit Button:** `<input type="submit" name="gos" id="gos" value="Login" class="buttonSubmit" />`.

---

## 4. Observed CAPTCHA Workflow

- The student login form embeds an image CAPTCHA:
  - Image source: `includes/captcha_student.php` (`id="capt"`).
  - Audio alternative: `includes/audio/string_audio_second_login.php?aud=<numeric_id>` (`<audio id="captchademo2">`).
- The CAPTCHA is bound to the server-side PHP session (`PHPSESSID`).
- **No official CAPTCHA-exempt API or OAuth/SSO integration exists** on `coe.annauniv.edu`.
- **Policy & Security Constraint:** ResultPulse must **never** attempt to bypass, OCR-crack, or defeat the CAPTCHA. Instead, ResultPulse implements a **secure human-in-the-loop Verification Handoff** (`CAPTCHA_ACTION_REQUIRED`) where the authenticated student completes the CAPTCHA challenge when an active session is needed.

---

## 5. Result-Page Navigation & HTML Extraction Feasibility

- Post-login, `students_corner.php` serves the student's portal view containing navigation for examination results / grade sheets / internal marks.
- Because `students_corner.php` requires an active authenticated `PHPSESSID` + valid CAPTCHA submission, unauthenticated HTTP requests cannot inspect the post-login result table HTML directly.
- Based on standard Anna University COE HTML output (`students_corner.php`), results are rendered as structured server-side HTML `<table>` elements (student metadata header + subject rows with Subject Code, Subject Name, Grade, and Result Status).
- **Extraction Strategy:** `ResultHTMLExtractor` uses **Cheerio** with a versioned adapter pattern (`AffiliatedCollegePortalAdapter`) and schema validation (`Zod`) so multiple table layouts and examination sessions are supported cleanly without fragile regexes or screenshot OCR. Sanitized HTML fixtures are used to test parser accuracy, missing cells, duplicate rows, and registration-number matching.

---

## 6. Available Publication Signals

1. **`https://aucoe.annauniv.edu/`**: Publicly accessible (`200 OK`, no `robots.txt` block — `robots.txt` returns `404`). Contains timestamped/ordered announcement items in the news/notifications section (e.g., `"Distance Education: July/August - 2026 Online Examinations - ... Results Published"` and `"Affiliated Colleges : - Nov / Dec 2026 Examinations..."`), plus direct links to `https://coe.annauniv.edu`.
2. **`https://coe.annauniv.edu/home/`**: Contains the `"Attention! All Institutions"` scrolling marquee and `exp_msg_home.php` (`[ View All ]`), plus serves as the availability target to confirm whether the student login service is actually reachable (`200 OK` vs `503`/timeout) before triggering student notifications.

---

## 7. Session Persistence & `robots.txt` Findings

- **Session Cookies Observed:**
  - `coe.annauniv.edu/`: `PHPSESSID` (`path=/; secure; HttpOnly; SameSite=Lax`) and `cookiesession1` (`Expires=+1 year; Path=/; HttpOnly`).
  - `coe1.annauniv.edu/home/`: `PHPSESSID` and `cookiesession1`.
- **Session Expiry:** `PHPSESSID` is a session-scoped PHP cookie; server-side idle timeout is not publicly documented and must be treated as short-lived. `AuthenticationStatusChecker` must probe session validity and transition to `AUTHENTICATION_REQUIRED` upon expiry/redirect to login.
- **`robots.txt` on `coe.annauniv.edu`:**
  ```text
  User-agent: *
  Disallow: /
  ```
  This explicitly disallows automated crawling of `coe.annauniv.edu`.

---

## 8. Technical Limitations & Recommended Integration Strategy

1. **No Public Result API:** Anna University COE does not provide a public REST/GraphQL API or webhook for student results.
2. **Mandatory CAPTCHA & `robots.txt` Disallow:** Unattended scraping/login against `coe.annauniv.edu/home/` without user interaction is blocked by CAPTCHA and `robots.txt`.
3. **Recommended Architecture:**
   - **Central Publication Watcher:** Polls `aucoe.annauniv.edu` (at respectful configurable intervals, e.g., 5–15 minutes, with exponential backoff and ETag/content-hash deduplication) to detect new Affiliated College result publication announcements. Checks `coe.annauniv.edu/home/` availability only when a publication signal is detected or at low-frequency health intervals.
   - **State Machine & Verification Handoff:** Transitions subscribed students from `MONITORING_ACTIVE` -> `PUBLICATION_DETECTED` -> `RESULT_AVAILABILITY_CONFIRMED` -> `ACQUISITION_QUEUED`. If a valid encrypted session exists, `AffiliatedCollegePortalAdapter` attempts authorized retrieval; otherwise, it transitions cleanly to `CAPTCHA_ACTION_REQUIRED` / `AUTHENTICATION_REQUIRED` and notifies the student immediately via Email, Web Push, and In-App notification to complete the authorized verification handoff in ResultPulse.
   - **Encrypted Session Reuse:** When a student completes authorized verification, `PortalSessionManager` encrypts session cookies with AES-256-GCM at rest, monitors expiry, and never logs credentials, DOB, or CAPTCHA data.
