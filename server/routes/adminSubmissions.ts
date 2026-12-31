import { Router } from "express";
import { pool } from "../db.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
const STATUSES = ["new", "handled"];

router.get("/", requireAdmin, async (req, res) => {
  const type = typeof req.query.type === "string" && req.query.type ? req.query.type : null;
  const status = typeof req.query.status === "string" && STATUSES.includes(req.query.status) ? req.query.status : null;
  try {
    const { rows } = await pool.query(
      `SELECT id, form_type, name, email, summary, payload, status, emailed, created_at FROM form_submissions
       WHERE ($1::text IS NULL OR form_type = $1) AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC LIMIT 1000`,
      [type, status]
    );
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Could not load submissions" });
  }
});

router.patch("/:id", requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: "Status must be new or handled" });
  try {
    const { rowCount } = await pool.query("UPDATE form_submissions SET status = $1 WHERE id = $2", [status, req.params.id]);
    if (!rowCount) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: "Could not update" });
  }
});

export default router;
