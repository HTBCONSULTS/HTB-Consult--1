import { Router } from "express";
import multer from "multer";
import { pool } from "../db.js";
import { requireAuth, requireAdmin, optionalAuth, type AuthRequest } from "../middleware/auth.js";
import { ALLOWED_EXTENSIONS, CYBER_DAYS, MIME_BY_EXT, classifyMaterial } from "../lib/cyberCourse.js";
import { logger } from "../lib/logger.js";

// Cybersecurity bootcamp: day-by-day materials that an admin unlocks per learner.
// Files live in the database (the code repository is public) and are only ever sent
// through the download route below, after the unlock check.
const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 60 } });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

// Startup migrations are not reliable here, so the route creates its own tables once per process.
let tablesReady: Promise<void> | null = null;
function ensureTables() {
  tablesReady ??= pool.query(`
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
    CREATE TABLE IF NOT EXISTS cyber_unlocks (
      user_id     UUID NOT NULL REFERENCES cyber_learners(user_id) ON DELETE CASCADE,
      day         INT  NOT NULL CHECK (day BETWEEN 1 AND 5),
      unlocked_by UUID REFERENCES users(id) ON DELETE SET NULL,
      unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, day)
    );
  `).then(() => undefined, err => { tablesReady = null; throw err; });
  return tablesReady;
}

const META = "id, day, audience, kind, title, filename, mime_type, size_bytes, sort, created_at";
const fail = (res: any, err: any, what: string) => {
  logger.error(`CYBER COURSE ${what} failed`, { message: err?.message });
  return res.status(500).json({ error: `Could not ${what}. Please try again.` });
};

// ── Learner view ──────────────────────────────────────────────────────────────
// Signed-out visitors (the public course catalogue) get the day list with everything locked.
router.get("/me", optionalAuth, async (req: AuthRequest, res) => {
  if (!req.user) {
    return res.json({ enrolled: false, preview: false, days: CYBER_DAYS.map(d => ({ ...d, unlocked: false, material_count: 0, materials: [] })) });
  }
  try {
    await ensureTables();
    const isAdmin = req.user!.role === "admin";
    const [{ rows: learner }, { rows: unlocks }, { rows: materials }] = await Promise.all([
      pool.query("SELECT 1 FROM cyber_learners WHERE user_id = $1", [req.user!.id]),
      pool.query("SELECT day FROM cyber_unlocks WHERE user_id = $1", [req.user!.id]),
      pool.query(`SELECT ${META} FROM cyber_materials WHERE audience = 'learner' AND day BETWEEN 1 AND 5 ORDER BY day, sort, title`),
    ]);
    const open = new Set<number>(isAdmin ? [1, 2, 3, 4, 5] : unlocks.map(u => u.day));
    return res.json({
      enrolled: isAdmin || learner.length > 0,
      preview: isAdmin,
      days: CYBER_DAYS.map(d => ({
        ...d,
        unlocked: open.has(d.day),
        material_count: materials.filter(m => m.day === d.day).length,
        materials: open.has(d.day) ? materials.filter(m => m.day === d.day) : [],
      })),
    });
  } catch (err) { return fail(res, err, "load the course"); }
});

router.get("/materials/:id/download", requireAuth, async (req: AuthRequest, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
  try {
    await ensureTables();
    const { rows } = await pool.query("SELECT day, audience, filename, mime_type, data FROM cyber_materials WHERE id = $1", [req.params.id]);
    const m = rows[0];
    if (!m) return res.status(404).json({ error: "Not found" });
    if (req.user!.role !== "admin") {
      const allowed = m.audience === "learner" && m.day >= 1 &&
        (await pool.query("SELECT 1 FROM cyber_unlocks WHERE user_id = $1 AND day = $2", [req.user!.id, m.day])).rows.length > 0;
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
    const [{ rows: materials }, { rows: learners }] = await Promise.all([
      pool.query(`SELECT ${META} FROM cyber_materials ORDER BY day, sort, title`),
      pool.query(`
        SELECT u.id, u.full_name, u.email, l.added_at,
               COALESCE(array_agg(c.day ORDER BY c.day) FILTER (WHERE c.day IS NOT NULL), '{}') AS unlocked_days
        FROM cyber_learners l
        JOIN users u ON u.id = l.user_id
        LEFT JOIN cyber_unlocks c ON c.user_id = l.user_id
        GROUP BY u.id, u.full_name, u.email, l.added_at
        ORDER BY u.full_name NULLS LAST, u.email`),
    ]);
    return res.json({ days: CYBER_DAYS, materials, learners });
  } catch (err) { return fail(res, err, "load the course overview"); }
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

router.post("/admin/learners", requireAdmin, async (req: AuthRequest, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!email) return res.status(400).json({ error: "Enter the learner's email." });
  try {
    await ensureTables();
    const { rows } = await pool.query("SELECT id FROM users WHERE lower(email) = $1", [email]);
    if (!rows[0]) return res.status(404).json({ error: "No Academy account uses that email. Ask the learner to sign up first." });
    await pool.query("INSERT INTO cyber_learners (user_id, added_by) VALUES ($1, $2) ON CONFLICT DO NOTHING", [rows[0].id, req.user!.id]);
    return res.status(201).json({ success: true });
  } catch (err) { return fail(res, err, "add this learner"); }
});

router.delete("/admin/learners/:userId", requireAdmin, async (req, res) => {
  if (!isId(req.params.userId)) return res.status(404).json({ error: "Not found" });
  try {
    await ensureTables();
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
        `INSERT INTO cyber_unlocks (user_id, day, unlocked_by)
         SELECT user_id, $1, $2 FROM cyber_learners WHERE ($3::uuid IS NULL OR user_id = $3::uuid)
         ON CONFLICT DO NOTHING`,
        [day, req.user!.id, user_id ?? null]
      );
    } else {
      await pool.query("DELETE FROM cyber_unlocks WHERE day = $1 AND ($2::uuid IS NULL OR user_id = $2::uuid)", [day, user_id ?? null]);
    }
    return res.json({ success: true });
  } catch (err) { return fail(res, err, "change access"); }
});

export default router;
