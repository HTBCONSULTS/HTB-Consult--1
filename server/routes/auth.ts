import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { pool } from "../db.js";
import { requireAuth, signToken, type AuthRequest } from "../middleware/auth.js";
import { appBaseUrl } from "../lib/appUrl.js";
import { maskEmail } from "../lib/redact.js";
import { sendEmail, buildResetEmailHtml, buildVerificationEmailHtml } from "../lib/email.js";
import { logger } from "../lib/logger.js";
import { queueEmail } from "../lib/notify.js";

const router = Router();

async function sendVerificationEmail(userId: string, email: string, fullName: string) {
  await pool.query("DELETE FROM email_verification_tokens WHERE user_id = $1", [userId]);

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await pool.query(
    "INSERT INTO email_verification_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)",
    [userId, rawToken, expiresAt]
  );

  const verifyUrl = `${appBaseUrl()}/verify-email?token=${rawToken}`;

  await sendEmail({
    to: email,
    subject: "Verify your HTB Consult Academy email address",
    html: buildVerificationEmailHtml(verifyUrl, fullName),
    text: `Hi ${fullName || "there"},\n\nWelcome to HTB Consult Academy! Please verify your email address by visiting the link below (expires in 24 hours):\n\n${verifyUrl}\n\nIf you didn't create an account, you can safely ignore this email.\n\nHTB Consult Academy`,
  });
}

router.post("/register", async (req, res) => {
  const { email, password, full_name, role: requestedRole } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

  const isMentorSignup = requestedRole === "mentor";
  logger.info("Register attempt", { email: maskEmail(email.toLowerCase()), role: isMentorSignup ? "mentor" : "student" });

  try {
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      logger.warn("Register failed: email already exists", { email: maskEmail(email.toLowerCase()) });
      return res.status(400).json({ error: "Email already registered" });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      "INSERT INTO users (email, password_hash, full_name, email_verified) VALUES ($1, $2, $3, false) RETURNING id, email, full_name",
      [email.toLowerCase(), password_hash, full_name || null]
    );
    const user = rows[0];

    const assignedRole = isMentorSignup ? "mentor" : "student";
    await pool.query(
      "INSERT INTO user_roles (user_id, role) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [user.id, assignedRole]
    );

    if (isMentorSignup) {
      const name = full_name || email.split("@")[0];
      await pool.query(
        `INSERT INTO mentors (user_id, name, title, bio, published) VALUES ($1, $2, '', '', false)`,
        [user.id, name]
      );
    }

    await sendVerificationEmail(user.id, user.email, user.full_name || "");

    logger.info("Register success — verification email sent", { email: maskEmail(user.email), role: assignedRole });
    return res.status(201).json({
      requiresVerification: true,
      message: "Account created. Please check your email and click the verification link to activate your account.",
    });
  } catch (err: any) {
    logger.error("Register error", { error: err.message });
    return res.status(500).json({ error: "Registration failed" });
  }
});

router.get("/verify-email", async (req, res) => {
  const { token } = req.query;
  if (!token || typeof token !== "string") {
    return res.status(400).json({ error: "Verification token is required" });
  }

  try {
    const { rows } = await pool.query(
      `SELECT t.id, t.user_id, t.expires_at, u.email, u.full_name, u.email_verified
       FROM email_verification_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token = $1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification link. Please request a new one." });
    }

    const record = rows[0];

    if (record.email_verified) {
      await pool.query("DELETE FROM email_verification_tokens WHERE user_id = $1", [record.user_id]);
      return res.json({ message: "Your email is already verified. You can log in." });
    }

    if (new Date(record.expires_at) < new Date()) {
      await pool.query("DELETE FROM email_verification_tokens WHERE id = $1", [record.id]);
      return res.status(400).json({ error: "This verification link has expired. Please request a new one." });
    }

    await pool.query("UPDATE users SET email_verified = true, updated_at = now() WHERE id = $1", [record.user_id]);
    await queueEmail(pool, { userId: record.user_id, template: "welcome", dedupe: `welcome:${record.user_id}`, link: `${appBaseUrl()}/courses` });
    await pool.query("DELETE FROM email_verification_tokens WHERE user_id = $1", [record.user_id]);

    const { rows: roleRows } = await pool.query(
      "SELECT role FROM user_roles WHERE user_id = $1 ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'instructor' THEN 1 WHEN 'mentor' THEN 2 ELSE 3 END LIMIT 1",
      [record.user_id]
    );
    const role = roleRows[0]?.role || "student";

    const authToken = signToken({ id: record.user_id, email: record.email, role });

    logger.info("Email verified", { email: maskEmail(record.email) });
    return res.json({
      message: "Email verified successfully! Welcome to HTB Consult Academy.",
      token: authToken,
      user: { id: record.user_id, email: record.email, full_name: record.full_name, role },
    });
  } catch (err: any) {
    logger.error("Verify email error", { error: err.message });
    return res.status(500).json({ error: "Failed to verify email" });
  }
});

router.post("/resend-verification", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email is required" });

  try {
    const { rows } = await pool.query(
      "SELECT id, email, full_name, email_verified FROM users WHERE email = $1",
      [email.toLowerCase()]
    );

    if (rows.length === 0) {
      return res.json({ message: "If that email is registered and unverified, a new link has been sent." });
    }

    const user = rows[0];

    if (user.email_verified) {
      return res.status(400).json({ error: "This account is already verified. Please log in." });
    }

    await sendVerificationEmail(user.id, user.email, user.full_name || "");

    logger.info("Resent verification email", { email: maskEmail(user.email) });
    return res.json({ message: "A new verification email has been sent. Please check your inbox." });
  } catch (err: any) {
    logger.error("Resend verification error", { error: err.message });
    return res.status(500).json({ error: "Failed to resend verification email" });
  }
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  logger.info("Login attempt", { email: maskEmail(email.toLowerCase()) });
  try {
    const { rows: userRows } = await pool.query("SELECT * FROM users WHERE email = $1", [email.toLowerCase()]);
    if (userRows.length === 0) {
      logger.warn("Login failed: user not found", { email: maskEmail(email.toLowerCase()) });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const user = userRows[0];

    // Account lockout check
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const minutesLeft = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
      logger.warn("Login blocked: account locked", { email: maskEmail(user.email), minutesLeft });
      return res.status(429).json({
        error: `Too many failed attempts. Account is locked for ${minutesLeft} more minute${minutesLeft !== 1 ? "s" : ""}. Please try again later.`,
      });
    }

    if (user.is_blocked) {
      logger.warn("Login blocked: account suspended", { email: maskEmail(email.toLowerCase()) });
      return res.status(403).json({ error: "Your account has been suspended. Please contact support." });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      const newAttempts = (user.failed_login_attempts || 0) + 1;
      const shouldLock = newAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null;

      await pool.query(
        "UPDATE users SET failed_login_attempts = $1, locked_until = $2 WHERE id = $3",
        [newAttempts, lockedUntil, user.id]
      );

      logger.warn("Login failed: wrong password", { email: maskEmail(user.email), attempts: newAttempts, locked: shouldLock });

      if (shouldLock) {
        return res.status(429).json({
          error: `Too many failed attempts. Your account has been locked for ${LOCKOUT_MINUTES} minutes.`,
        });
      }

      const remaining = MAX_FAILED_ATTEMPTS - newAttempts;
      return res.status(401).json({
        error: `Invalid email or password. ${remaining} attempt${remaining !== 1 ? "s" : ""} remaining before lockout.`,
      });
    }

    if (!user.email_verified) {
      logger.warn("Login blocked: email not verified", { email: maskEmail(email.toLowerCase()) });
      return res.status(403).json({
        error: "Please verify your email address before logging in. Check your inbox for the verification link.",
        requiresVerification: true,
        email: user.email,
      });
    }

    // Successful login — reset lockout counters
    await pool.query(
      "UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1",
      [user.id]
    );

    const { rows: roleRows } = await pool.query(
      "SELECT role FROM user_roles WHERE user_id = $1 ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'instructor' THEN 1 WHEN 'mentor' THEN 2 ELSE 3 END LIMIT 1",
      [user.id]
    );
    const role = roleRows[0]?.role || "student";

    logger.info("Login success", { email: maskEmail(user.email), role });
    const token = signToken({ id: user.id, email: user.email, role });
    return res.json({
      token,
      user: { id: user.id, email: user.email, full_name: user.full_name, bio: user.bio, avatar_url: user.avatar_url, role },
    });
  } catch (err: any) {
    logger.error("Login error", { error: err.message });
    return res.status(500).json({ error: "Login failed" });
  }
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query("SELECT id, email, full_name, bio, avatar_url, created_at FROM users WHERE id = $1", [req.user!.id]);
    if (rows.length === 0) return res.status(404).json({ error: "User not found" });
    return res.json({ ...rows[0], role: req.user!.role });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch user" });
  }
});

router.patch("/profile", requireAuth, async (req: AuthRequest, res) => {
  const { full_name, bio, avatar_url } = req.body;
  try {
    const { rows } = await pool.query(
      "UPDATE users SET full_name = $1, bio = $2, avatar_url = $3, updated_at = now() WHERE id = $4 RETURNING id, email, full_name, bio, avatar_url",
      [full_name || null, bio || null, avatar_url || null, req.user!.id]
    );
    return res.json({ ...rows[0], role: req.user!.role });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email is required" });

  try {
    const { rows } = await pool.query(
      "SELECT id, full_name, email FROM users WHERE email = $1",
      [email.toLowerCase()]
    );

    if (rows.length === 0) {
      return res.json({ message: "If that email is registered, a reset link has been sent." });
    }

    const user = rows[0];

    await pool.query(
      "DELETE FROM password_reset_tokens WHERE user_id = $1 AND used = false",
      [user.id]
    );

    const rawToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await pool.query(
      "INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)",
      [user.id, rawToken, expiresAt]
    );

    const frontendUrl = (
      process.env.FRONTEND_URL ||
      (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "")
    ).replace(/\/$/, "");
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;
    const cyberWelcomeEmails = new Set(
      (process.env.CYBER_WELCOME_EMAILS || "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    );
    const includeCyberWelcome = cyberWelcomeEmails.has(user.email.toLowerCase());
    const cyberWhatsAppEmails = new Set(
      (process.env.CYBER_WHATSAPP_EMAILS || "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    );
    const whatsappGroupUrl = cyberWhatsAppEmails.has(user.email.toLowerCase())
      ? (process.env.CYBER_WHATSAPP_GROUP_URL || "").trim()
      : "";
    const cyberReminderEmails = new Set(
      (process.env.CYBER_REMINDER_EMAILS || "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    );
    const zoomUrl = cyberReminderEmails.has(user.email.toLowerCase())
      ? (process.env.CYBER_ZOOM_URL || "").trim()
      : "";
    const welcomeText = includeCyberWelcome
      ? `Welcome to the HTB Consult Cybersecurity Programme. You have been selected to take part in our five-day cybersecurity programme, starting today at 9:00 AM. It is safe to reset your password using the link below to gain access.\n\n`
      : "";
    const whatsappText = whatsappGroupUrl
      ? `Join the Cybersecurity Bootcamp WhatsApp Group: ${whatsappGroupUrl}\n\n`
      : "";
    const zoomText = zoomUrl
      ? `Reminder: Join the Cybersecurity Bootcamp meeting on Zoom: ${zoomUrl}\n\n`
      : "";

    await sendEmail({
      to: user.email,
      subject: zoomUrl
        ? "Reminder: HTB Consult Cybersecurity Bootcamp"
        : includeCyberWelcome || whatsappGroupUrl
          ? "Welcome to HTB Consult Cybersecurity Programme — Set Your Password"
          : "Reset your HTB Consult Academy password",
      html: buildResetEmailHtml(resetUrl, user.full_name || "", includeCyberWelcome, whatsappGroupUrl, zoomUrl),
      text: `Hi ${user.full_name || ""},\n\n${welcomeText}${whatsappText}${zoomText}Click this link to reset your password (expires in 1 hour):\n\n${resetUrl}\n\nIf you didn't request this, ignore the email.\n\nHTB Consult Academy`,
    });

    return res.json({ message: "If that email is registered, a reset link has been sent." });
  } catch (err: any) {
    console.error("[forgot-password]", err);
    return res.status(500).json({ error: "Failed to process request" });
  }
});

router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) return res.status(400).json({ error: "Token and new password are required" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

  try {
    const { rows } = await pool.query(
      `SELECT t.id, t.user_id, t.expires_at, t.used, u.email
       FROM password_reset_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token = $1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired reset link" });
    }

    const record = rows[0];

    if (record.used) {
      return res.status(400).json({ error: "This reset link has already been used" });
    }

    if (new Date(record.expires_at) < new Date()) {
      await pool.query("DELETE FROM password_reset_tokens WHERE id = $1", [record.id]);
      return res.status(400).json({ error: "This reset link has expired. Please request a new one." });
    }

    const password_hash = await bcrypt.hash(password, 12);

    await pool.query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [
      password_hash,
      record.user_id,
    ]);

    await pool.query("UPDATE password_reset_tokens SET used = true WHERE id = $1", [record.id]);

    return res.json({ message: "Password updated successfully. You can now log in." });
  } catch (err: any) {
    console.error("[reset-password]", err);
    return res.status(500).json({ error: "Failed to reset password" });
  }
});

router.post("/change-password", requireAuth, async (req: AuthRequest, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ error: "current_password and new_password required" });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters" });
  }
  try {
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [req.user!.id]);
    if (rows.length === 0) return res.status(404).json({ error: "User not found" });
    const valid = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!valid) return res.status(400).json({ error: "Current password is incorrect" });
    const password_hash = await bcrypt.hash(new_password, 12);
    await pool.query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [password_hash, req.user!.id]);
    return res.json({ message: "Password changed successfully" });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Failed to change password" });
  }
});

export default router;
