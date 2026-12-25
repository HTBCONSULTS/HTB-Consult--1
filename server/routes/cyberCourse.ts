import { Router } from "express";
import multer from "multer";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { sendEmail } from "../lib/email.js";
import { pool } from "../db.js";
import { requireAuth, requireAdmin, type AuthRequest } from "../middleware/auth.js";
import { ALLOWED_EXTENSIONS, CYBER_CATEGORY, CYBER_DAYS, MIME_BY_EXT, classifyMaterial } from "../lib/cyberCourse.js";
import { logger } from "../lib/logger.js";

// Cybersecurity bootcamp. Each day is a locked course in the normal catalogue; unlocking a day
// for a learner enrolls them in that day's course. Files live in the database (the code
// repository is public) and are only ever sent through the download route, after that check.
const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 60 } });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

// Startup migrations are not reliable here, so the route creates its own tables once per process.
let tablesReady: Promise<void> | null = null;
export function ensureTables() {
  tablesReady ??= (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cyber_materials (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        day         INT  NOT NULL CHECK (day BETWEEN 0 AND 5),
        audience    TEXT NOT NULL CHECK (audience IN ('learner','instructor')),
        kind        TEXT NOT NULL,
        title       TEXT NOT NULL,
        filename    TEXT NOT NULL,
        mime_type   TEXT NOT NULL,
        size_bytes  INT  NOT NULL,
        sort        INT  NOT NULL DEFAULT 0,
        data        BYTEA NOT NULL,
        uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS cyber_materials_filename_idx ON cyber_materials (filename);
      CREATE TABLE IF NOT EXISTS cyber_learners (
        user_id  UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        added_by UUID REFERENCES users(id) ON DELETE SET NULL,
        added_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS cyber_day_courses (
        day       INT  PRIMARY KEY CHECK (day BETWEEN 1 AND 5),
        course_id UUID NOT NULL UNIQUE REFERENCES courses(id) ON DELETE CASCADE
      );
    `);
    // One locked catalogue course per day, created once; admins can edit them under Courses afterwards.
    // The advisory lock stops two servers starting together from creating the days twice.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(7302611)");
      const { rows } = await client.query("SELECT day FROM cyber_day_courses");
      const have = new Set(rows.map(r => r.day));
      for (const d of CYBER_DAYS.filter(d => !have.has(d.day))) {
        const { rows: [course] } = await client.query(
          `INSERT INTO courses (title, description, category, skill_level, course_type, price, total_duration, tags, thumbnail_url, published, is_locked)
           VALUES ($1, $2, $3, 'Beginner', 'live', 0, '1 day', $4, $5, true, true) RETURNING id`,
          [`Day ${d.day}: ${d.title}`, d.description, CYBER_CATEGORY, ["Cybersecurity", d.weekday],
           `https://images.unsplash.com/${d.image}?w=1280&q=72&auto=format&fit=crop`]
        );
        await client.query("INSERT INTO cyber_day_courses (day, course_id) VALUES ($1, $2)", [d.day, course.id]);
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  })().catch(err => { tablesReady = null; throw err; });
  return tablesReady;
}

const META = "id, day, audience, kind, title, filename, mime_type, size_bytes, sort, created_at";
const fail = (res: any, err: any, what: string) => {
  logger.error(`CYBER COURSE ${what} failed`, { message: err?.message });
  return res.status(500).json({ error: `Could not ${what}. Please try again.` });
};

/**
 * Bootcamp files for a day course, shaped like course_resources rows so the course page's
 * Resources tab lists them. Callers have already checked enrollment (or admin).
 */
export async function cyberResourcesForCourse(courseId: string, isAdmin: boolean) {
  await ensureTables();
  const { rows } = await pool.query(
    `SELECT m.id, m.title, m.filename, m.size_bytes, m.audience, m.created_at
     FROM cyber_materials m JOIN cyber_day_courses d ON d.day = m.day
     WHERE d.course_id = $1 AND ($2::boolean OR m.audience = 'learner')
     ORDER BY m.sort, m.title`,
    [courseId, isAdmin]
  );
  return rows.map(m => ({
    id: m.id,
    title: m.audience === "instructor" ? `${m.title} (instructors only)` : m.title,
    file_url: `/api/cyber-course/materials/${m.id}/download`,
    file_type: String(m.filename).split(".").pop()?.toLowerCase(),
    file_size: m.size_bytes < 1024 * 1024 ? `${Math.round(m.size_bytes / 1024)} KB` : `${(m.size_bytes / 1024 / 1024).toFixed(1)} MB`,
    filename: m.filename,
    protected: true,
    created_at: m.created_at,
  }));
}

router.get("/materials/:id/download", requireAuth, async (req: AuthRequest, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
  try {
    await ensureTables();
    const { rows } = await pool.query("SELECT day, audience, filename, mime_type, data FROM cyber_materials WHERE id = $1", [req.params.id]);
    const m = rows[0];
    if (!m) return res.status(404).json({ error: "Not found" });
    if (req.user!.role !== "admin") {
      const allowed = m.audience === "learner" && m.day >= 1 && (await pool.query(
        `SELECT 1 FROM enrollments e JOIN cyber_day_courses d ON d.course_id = e.course_id
         WHERE e.user_id = $1 AND d.day = $2 AND e.status = 'active'`, [req.user!.id, m.day])).rows.length > 0;
      // Same answer as a missing file, so locked material cannot be probed.
      if (!allowed) return res.status(404).json({ error: "Not found" });
    }
    res.setHeader("Content-Type", m.mime_type);
    res.setHeader("Content-Disposition", `attachment; filename="${String(m.filename).replace(/[^\w.\- ]/g, "_")}"`);
    res.setHeader("Cache-Control", "private, no-store");
    return res.send(m.data);
  } catch (err) { return fail(res, err, "download this file"); }
});

// ── Admin ─────────────────────────────────────────────────────────────────────
router.get("/admin/overview", requireAdmin, async (_req, res) => {
  try {
    await ensureTables();
    const [{ rows: materials }, { rows: learners }, { rows: dayCourses }] = await Promise.all([
      pool.query(`SELECT ${META} FROM cyber_materials ORDER BY day, sort, title`),
      pool.query(`
        SELECT u.id, u.full_name, u.email, l.added_at,
               COALESCE(array_agg(d.day ORDER BY d.day) FILTER (WHERE d.day IS NOT NULL), '{}') AS unlocked_days
        FROM cyber_learners l
        JOIN users u ON u.id = l.user_id
        LEFT JOIN enrollments e ON e.user_id = l.user_id
        LEFT JOIN cyber_day_courses d ON d.course_id = e.course_id
        GROUP BY u.id, u.full_name, u.email, l.added_at
        ORDER BY u.full_name NULLS LAST, u.email`),
      pool.query(`SELECT d.day, d.course_id, c.live_class_url FROM cyber_day_courses d JOIN courses c ON c.id = d.course_id ORDER BY d.day`),
    ]);
    return res.json({
      days: CYBER_DAYS.map(d => ({ ...d, course_id: dayCourses.find(c => c.day === d.day)?.course_id ?? null })),
      zoom_url: dayCourses.find(c => c.live_class_url)?.live_class_url ?? "",
      materials,
      learners,
    });
  } catch (err) { return fail(res, err, "load the course overview"); }
});

// One live-class (Zoom) link shared by all five day courses; blank removes it.
router.put("/admin/zoom", requireAdmin, async (req, res) => {
  const url = String(req.body?.url ?? "").trim();
  if (url && !/^https:\/\/\S+$/i.test(url)) return res.status(400).json({ error: "Enter a full link starting with https://" });
  if (url.length > 500) return res.status(400).json({ error: "That link is too long." });
  try {
    await ensureTables();
    await pool.query(
      "UPDATE courses SET live_class_url = $1, updated_at = now() WHERE id IN (SELECT course_id FROM cyber_day_courses)",
      [url || null]
    );
    return res.json({ success: true });
  } catch (err) { return fail(res, err, "save the Zoom link"); }
});

// Accepts one or many files; each is sorted into its day by file name. Re-uploading a file replaces it.
router.post("/admin/materials", requireAdmin, upload.array("files"), async (req: AuthRequest, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length === 0) return res.status(400).json({ error: "Choose at least one file." });
  const bad = files.filter(f => !ALLOWED_EXTENSIONS.test(f.originalname)).map(f => f.originalname);
  if (bad.length) return res.status(400).json({ error: `Only PDF, Word, PowerPoint and Excel files are allowed: ${bad.join(", ")}` });
  try {
    await ensureTables();
    const saved = [];
    for (const f of files) {
      const c = classifyMaterial(f.originalname);
      const ext = f.originalname.split(".").pop()!.toLowerCase();
      const { rows } = await pool.query(
        `INSERT INTO cyber_materials (day, audience, kind, title, filename, mime_type, size_bytes, sort, data, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (filename) DO UPDATE SET day = EXCLUDED.day, audience = EXCLUDED.audience, kind = EXCLUDED.kind,
           title = EXCLUDED.title, mime_type = EXCLUDED.mime_type, size_bytes = EXCLUDED.size_bytes, sort = EXCLUDED.sort,
           data = EXCLUDED.data, uploaded_by = EXCLUDED.uploaded_by, created_at = now()
         RETURNING ${META}`,
        [c.day, c.audience, c.kind, c.title, f.originalname, MIME_BY_EXT[ext], f.size, c.sort, f.buffer, req.user!.id]
      );
      saved.push(rows[0]);
    }
    return res.status(201).json({ saved });
  } catch (err) { return fail(res, err, "save the files"); }
});

router.patch("/admin/materials/:id", requireAdmin, async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
  const { audience, day, title } = req.body || {};
  if (audience !== undefined && audience !== "learner" && audience !== "instructor") return res.status(400).json({ error: "Invalid audience" });
  if (day !== undefined && !(Number.isInteger(day) && day >= 0 && day <= 5)) return res.status(400).json({ error: "Invalid day" });
  if (title !== undefined && (typeof title !== "string" || !title.trim() || title.length > 200)) return res.status(400).json({ error: "Invalid title" });
  try {
    await ensureTables();
    const { rows } = await pool.query(
      `UPDATE cyber_materials SET audience = COALESCE($2, audience), day = COALESCE($3, day), title = COALESCE($4, title)
       WHERE id = $1 RETURNING ${META}`,
      [req.params.id, audience ?? null, day ?? null, title?.trim() ?? null]
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    return res.json(rows[0]);
  } catch (err) { return fail(res, err, "update this file"); }
});

router.delete("/admin/materials/:id", requireAdmin, async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
  try {
    await ensureTables();
    await pool.query("DELETE FROM cyber_materials WHERE id = $1", [req.params.id]);
    return res.json({ success: true });
  } catch (err) { return fail(res, err, "delete this file"); }
});

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function buildInviteEmailHtml(name: string, email: string, password: string, loginUrl: string) {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:rgba(255,255,255,0.55);font-size:13px">${label}</td><td style="padding:6px 0 6px 16px;color:#fff;font-size:14px;font-family:monospace">${escapeHtml(value)}</td></tr>`;
  return `<!DOCTYPE html><html lang="en"><body style="margin:0;background:#0e2a23;font-family:'Segoe UI',Arial,sans-serif">
<div style="padding:40px 20px"><div style="max-width:520px;margin:0 auto;background:#162f28;border-radius:12px;overflow:hidden">
<div style="background:linear-gradient(135deg,#e67000,#c85a00);padding:28px 40px;text-align:center"><h1 style="color:#fff;font-size:22px;margin:0">HTB Consult Academy</h1><p style="color:rgba(255,255,255,0.85);font-size:13px;margin:6px 0 0">Cybersecurity Bootcamp</p></div>
<div style="padding:32px 40px;color:rgba(255,255,255,0.78);font-size:14px;line-height:1.7">
<p>Hi ${escapeHtml(name || "there")},</p>
<p>We've created your HTB Academy account for the Cybersecurity Bootcamp. Sign in with these details:</p>
<table style="margin:0 0 20px">${row("Email", email)}${row("Password", password)}</table>
<p style="text-align:center"><a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#e67000,#c85a00);color:#fff;text-decoration:none;padding:13px 30px;border-radius:8px;font-weight:600">Sign in</a></p>
<p>After signing in, open <strong>Courses → Cybersecurity Bootcamp</strong>. Each day opens when your instructor unlocks it. Please change your password under <strong>Settings</strong> after your first sign-in.</p>
</div></div></div></body></html>`;
}

/**
 * Gives the account a fresh random password and emails it. The password is saved only if the
 * email goes out, so a failed send never locks anyone out of a password they already know.
 */
async function issueLogin(userId: string, email: string, name: string): Promise<boolean> {
  const password = randomBytes(9).toString("base64url"); // 12 random characters
  const loginUrl = `${(process.env.FRONTEND_URL || "https://academy.htbconsults.com").replace(/\/$/, "")}/auth`;
  try {
    const sent = await sendEmail({
      to: email,
      subject: "Your HTB Academy login for the Cybersecurity Bootcamp",
      html: buildInviteEmailHtml(name, email, password, loginUrl),
      text: `Your HTB Academy account is ready.\nEmail: ${email}\nPassword: ${password}\nSign in: ${loginUrl}\nPlease change your password under Settings after signing in.`,
    });
    if (sent) await pool.query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [await bcrypt.hash(password, 12), userId]);
    return sent;
  } catch (err: any) {
    logger.error("CYBER COURSE login email failed", { message: err?.message });
    return false;
  }
}

// Emails a learner a new password (resets their current one).
router.post("/admin/learners/:userId/resend-login", requireAdmin, async (req, res) => {
  if (!isId(req.params.userId)) return res.status(404).json({ error: "Not found" });
  try {
    await ensureTables();
    const { rows: [u] } = await pool.query(
      `SELECT u.id, u.email, u.full_name,
              EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'admin') AS is_admin
         FROM cyber_learners l JOIN users u ON u.id = l.user_id WHERE l.user_id = $1`, [req.params.userId]
    );
    if (!u) return res.status(404).json({ error: "Not a learner on this course." });
    if (u.is_admin) return res.status(400).json({ error: "Admin passwords are not reset from here." });
    if (!(await issueLogin(u.id, u.email, u.full_name ?? ""))) {
      return res.status(502).json({ error: "The email could not be sent, so the password was not changed. Check the email settings." });
    }
    return res.json({ success: true });
  } catch (err) { return fail(res, err, "resend the login"); }
});

// Adds a learner by email. With no Academy account yet, one is created and the login details are emailed.
router.post("/admin/learners", requireAdmin, async (req: AuthRequest, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ error: "Enter a valid email address." });
  try {
    await ensureTables();
    let { rows: [user] } = await pool.query("SELECT id FROM users WHERE lower(email) = $1", [email]);
    let created = false, emailed = false;
    if (!user) {
      const { rows: [reg] } = await pool.query(
        "SELECT full_name FROM cybersecurity_interest_submissions WHERE lower(email) = $1 ORDER BY created_at DESC LIMIT 1", [email]
      ).catch(() => ({ rows: [] as any[] }));
      ({ rows: [user] } = await pool.query(
        // Unknown random password until issueLogin emails a real one.
        "INSERT INTO users (email, password_hash, full_name, email_verified) VALUES ($1, $2, $3, true) RETURNING id",
        [email, await bcrypt.hash(randomBytes(24).toString("hex"), 12), reg?.full_name ?? null]
      ));
      created = true;
      emailed = await issueLogin(user.id, email, reg?.full_name ?? "");
    }
    await pool.query("INSERT INTO cyber_learners (user_id, added_by) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user.id, req.user!.id]);
    return res.status(201).json({ success: true, created, emailed });
  } catch (err) { return fail(res, err, "add this learner"); }
});

router.delete("/admin/learners/:userId", requireAdmin, async (req, res) => {
  if (!isId(req.params.userId)) return res.status(404).json({ error: "Not found" });
  try {
    await ensureTables();
    await pool.query("DELETE FROM enrollments WHERE user_id = $1 AND course_id IN (SELECT course_id FROM cyber_day_courses)", [req.params.userId]);
    await pool.query("DELETE FROM cyber_learners WHERE user_id = $1", [req.params.userId]);
    return res.json({ success: true });
  } catch (err) { return fail(res, err, "remove this learner"); }
});

// Lock or unlock one day for one learner, or (no user_id) for every learner on the course.
router.put("/admin/unlocks", requireAdmin, async (req: AuthRequest, res) => {
  const { user_id, day, unlocked } = req.body || {};
  if (!(Number.isInteger(day) && day >= 1 && day <= 5) || typeof unlocked !== "boolean") return res.status(400).json({ error: "day (1-5) and unlocked are required" });
  if (user_id !== undefined && !UUID_RE.test(String(user_id))) return res.status(400).json({ error: "Invalid learner" });
  try {
    await ensureTables();
    if (unlocked) {
      await pool.query(
        `INSERT INTO enrollments (user_id, course_id)
         SELECT l.user_id, d.course_id FROM cyber_learners l, cyber_day_courses d
         WHERE d.day = $1 AND ($2::uuid IS NULL OR l.user_id = $2::uuid)
         ON CONFLICT (user_id, course_id) DO NOTHING`,
        [day, user_id ?? null]
      );
    } else {
      await pool.query(
        `DELETE FROM enrollments WHERE course_id = (SELECT course_id FROM cyber_day_courses WHERE day = $1)
           AND ($2::uuid IS NULL OR user_id = $2::uuid)
           AND user_id IN (SELECT user_id FROM cyber_learners)`,
        [day, user_id ?? null]
      );
    }
    return res.json({ success: true });
  } catch (err) { return fail(res, err, "change access"); }
});

export default router;
