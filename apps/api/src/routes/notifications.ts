import express from "express";
import { getPool } from "@resultpulse/database";
import { pushSubscriptionSchema } from "@resultpulse/validation";
import { requireAuth } from "../middleware/auth.js";

export const notificationsRouter = express.Router();

notificationsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    const { rows } = await getPool().query(
      `SELECT id, type, title, message, read_at, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [authUser.id]
    );
    res.json({ notifications: rows });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/:id/read", requireAuth, async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    await getPool().query(
      `UPDATE notifications SET read_at = NOW() WHERE id = $1 AND user_id = $2`,
      [req.params.id, authUser.id]
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/push-subscribe", requireAuth, async (req, res, next) => {
  try {
    const parsed = pushSubscriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid push subscription payload" });
      return;
    }

    const authUser = req.authUser!;
    await getPool().query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         p256dh = EXCLUDED.p256dh,
         auth = EXCLUDED.auth`,
      [authUser.id, parsed.data.endpoint, parsed.data.keys.p256dh, parsed.data.keys.auth]
    );
    res.status(201).json({ subscribed: true });
  } catch (err) {
    next(err);
  }
});
