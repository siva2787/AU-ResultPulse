import { Resend } from "resend";
import webpush from "web-push";
import { createIdempotentNotification, getPool } from "@resultpulse/database";
import { createLogger } from "@resultpulse/shared";

const logger = createLogger("worker:notifications");

let vapidConfigured = false;
function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subj = process.env.VAPID_SUBJECT ?? "mailto:support@stormforgetech.example.com";
  if (pub && priv && !pub.includes("your-vapid")) {
    webpush.setVapidDetails(subj, pub, priv);
    vapidConfigured = true;
    return true;
  }
  return false;
}

export interface NotificationJobData {
  userId: string;
  studentProfileId: string;
  type:
    | "RESULT_DETECTED"
    | "RESULT_AVAILABLE"
    | "AUTHENTICATION_REQUIRED"
    | "MONITORING_PAUSED"
    | "PORTAL_UNAVAILABLE";
  title: string;
  message: string;
  examSession?: string;
  idempotencyKey: string;
}

export async function deliverNotifications(data: NotificationJobData): Promise<void> {
  const created = await createIdempotentNotification({
    userId: data.userId,
    type: data.type,
    title: data.title,
    message: data.message,
    idempotencyKey: data.idempotencyKey,
  });

  if (!created.created) {
    logger.info("Duplicate notification skipped", { idempotencyKey: data.idempotencyKey });
    return;
  }

  const pool = getPool();
  const userRes = await pool.query<{
    full_name: string;
    email: string;
    notify_email: boolean;
    notify_push: boolean;
  }>(
    `SELECT u.full_name, u.email, sp.notify_email, sp.notify_push
     FROM users u
     JOIN student_profiles sp ON sp.user_id = u.id
     WHERE u.id = $1`,
    [data.userId]
  );

  const user = userRes.rows[0];
  if (!user) return;

  // 1. Email via Resend
  const resendKey = process.env.RESEND_API_KEY;
  if (user.notify_email && resendKey && !resendKey.startsWith("re_placeholder")) {
    try {
      const resend = new Resend(resendKey);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const subject =
        data.type === "RESULT_AVAILABLE"
          ? "Your Anna University Results Are Available"
          : data.title;
      const bodyText =
        data.type === "RESULT_AVAILABLE"
          ? `Hello ${user.full_name},\n\nYour examination results have been retrieved and verified by ResultPulse.\n\nExamination Session: ${data.examSession ?? "Latest Session"}\n\nYour results are now available in your secure ResultPulse dashboard:\n${appUrl}/results\n\n— ResultPulse by StormForge Technologies`
          : `Hello ${user.full_name},\n\n${data.message}\n\nOpen Dashboard: ${appUrl}/dashboard\n\n— ResultPulse by StormForge Technologies`;

      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL ?? "ResultPulse <notifications@resultpulse.example.com>",
        to: user.email,
        subject,
        text: bodyText,
      });
      logger.info("Email notification sent", { userId: data.userId, type: data.type });
    } catch (err) {
      logger.error("Failed to send Resend email", {
        userId: data.userId,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  // 2. Web Push
  if (user.notify_push && ensureVapid()) {
    const subs = await pool.query<{ id: string; endpoint: string; p256dh: string; auth: string }>(
      `SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = $1`,
      [data.userId]
    );

    const payload = JSON.stringify({
      title: data.title,
      body: data.message,
      url: data.type === "RESULT_AVAILABLE" ? "/results" : "/dashboard",
    });

    for (const sub of subs.rows) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode: number }).statusCode
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          await pool.query(`DELETE FROM push_subscriptions WHERE id = $1`, [sub.id]);
          logger.info("Removed expired push subscription", { subscriptionId: sub.id });
        } else {
          logger.error("Web push delivery error", { subscriptionId: sub.id, statusCode });
        }
      }
    }
  }
}
