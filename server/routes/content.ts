import { Router } from "express";
import { pool } from "../db.js";
import { type AuthRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { recordAudit } from "../lib/audit.js";

type FieldType = "text" | "bool" | "int" | "date";
interface Field { name: string; type: FieldType; required?: boolean; max?: number }
interface Collection { table: string; fields: Field[]; order: string; publicWhere: string; publicColumns: string }

const COLLECTIONS: Record<string, Collection> = {
  banners: {
    table: "site_banners", order: "created_at DESC",
    fields: [{ name: "title", type: "text", required: true, max: 140 }, { name: "body", type: "text", max: 400 }, { name: "cta_label", type: "text", max: 40 }, { name: "cta_link", type: "text", max: 300 }, { name: "starts_on", type: "date" }, { name: "ends_on", type: "date" }, { name: "published", type: "bool" }],
    publicWhere: "published = true AND (starts_on IS NULL OR starts_on <= CURRENT_DATE) AND (ends_on IS NULL OR ends_on >= CURRENT_DATE)",
    publicColumns: "id, title, body, cta_label, cta_link",
  },
  faqs: {
    table: "site_faqs", order: "sort_order, created_at",
    fields: [{ name: "question", type: "text", required: true, max: 300 }, { name: "answer", type: "text", required: true, max: 3000 }, { name: "sort_order", type: "int" }, { name: "published", type: "bool" }],
    publicWhere: "published = true", publicColumns: "id, question, answer",
  },
  announcements: {
    table: "site_announcements", order: "created_at DESC",
    fields: [{ name: "title", type: "text", required: true, max: 160 }, { name: "body", type: "text", max: 2000 }, { name: "link", type: "text", max: 300 }, { name: "published", type: "bool" }],
    publicWhere: "published = true", publicColumns: "id, title, body, link, created_at",
  },
  testimonials: {
    table: "site_testimonials", order: "sort_order, created_at DESC",
    fields: [{ name: "quote", type: "text", required: true, max: 800 }, { name: "author", type: "text", required: true, max: 120 }, { name: "role", type: "text", max: 160 }, { name: "verified", type: "bool" }, { name: "sort_order", type: "int" }, { name: "published", type: "bool" }],
    // Only testimonials a person has verified are ever shown publicly.
    publicWhere: "published = true AND verified = true", publicColumns: "id, quote, author, role",
  },
};

export const SETTING_KEYS = ["contact_email", "contact_phone", "contact_whatsapp", "contact_address", "academy_about", "corporate_info", "refund_policy", "privacy_url", "terms_url"] as const;

function parse(c: Collection, body: any, partial: boolean): { error: string } | { values: Record<string, unknown> } {
  const values: Record<string, unknown> = {};
  for (const f of c.fields) {
    const raw = body?.[f.name];
    if (raw === undefined) { if (!partial && f.required) return { error: `${f.name.replace("_", " ")} is required.` }; continue; }
    if (f.type === "bool") values[f.name] = raw === true;
    else if (f.type === "int") { const n = Number(raw); if (!Number.isInteger(n) || n < 0 || n > 100000) return { error: `${f.name.replace("_", " ")} must be a whole number.` }; values[f.name] = n; }
    else if (f.type === "date") { if (raw === null || raw === "") values[f.name] = null; else if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw)) values[f.name] = raw; else return { error: `${f.name.replace("_", " ")} must be a date.` }; }
    else {
      if (typeof raw !== "string") return { error: `${f.name.replace("_", " ")} must be text.` };
      const t = raw.trim();
      if (f.required && !t) return { error: `${f.name.replace("_", " ")} is required.` };
      if (t.length > (f.max ?? 500)) return { error: `${f.name.replace("_", " ")} is too long.` };
      // Links on the site must be on-site paths or https, never script URLs.
      if ((f.name === "cta_link" || f.name === "link") && t && !/^(\/|https:\/\/)/.test(t)) return { error: "Links must start with / or https://." };
      values[f.name] = t;
    }
  }
  return { values };
}

export const publicRouter = Router();
for (const [name, c] of Object.entries(COLLECTIONS)) {
  publicRouter.get(`/${name}`, async (_req, res) => {
    try {
      res.set("Cache-Control", "public, max-age=60");
      return res.json((await pool.query(`SELECT ${c.publicColumns} FROM ${c.table} WHERE ${c.publicWhere} ORDER BY ${c.order}`)).rows);
    } catch {
      return res.status(500).json({ error: "Failed to load content" });
    }
  });
}
publicRouter.get("/settings", async (_req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60");
    const { rows } = await pool.query(`SELECT key, value FROM site_settings`);
    return res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  } catch {
    return res.status(500).json({ error: "Failed to load settings" });
  }
});

export const adminRouter = Router();
const manage = requirePermission("content.manage");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

adminRouter.get("/settings", manage, async (_req, res) => {
  const { rows } = await pool.query(`SELECT key, value FROM site_settings`);
  const out: Record<string, string> = Object.fromEntries(SETTING_KEYS.map((k) => [k, ""]));
  for (const r of rows) out[r.key] = r.value;
  return res.json(out);
});

adminRouter.put("/settings", manage, async (req: AuthRequest, res) => {
  const body = req.body ?? {};
  try {
    for (const k of SETTING_KEYS) {
      if (typeof body[k] !== "string") continue;
      if (body[k].length > 5000) return res.status(400).json({ error: `${k.replace("_", " ")} is too long.` });
      await pool.query(`INSERT INTO site_settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [k, body[k].trim()]);
    }
    await recordAudit(pool, { actor: req.user, action: "content.settings", entityType: "site_settings" });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: "Could not save settings" });
  }
});

for (const [name, c] of Object.entries(COLLECTIONS)) {
  adminRouter.get(`/${name}`, manage, async (_req, res) => {
    try { return res.json((await pool.query(`SELECT * FROM ${c.table} ORDER BY ${c.order}`)).rows); }
    catch { return res.status(500).json({ error: "Failed to fetch content" }); }
  });
  adminRouter.post(`/${name}`, manage, async (req: AuthRequest, res) => {
    const p = parse(c, req.body, false);
    if ("error" in p) return res.status(400).json({ error: p.error });
    const cols = Object.keys(p.values);
    if (!cols.length) return res.status(400).json({ error: "Nothing to save." });
    try {
      const { rows } = await pool.query(`INSERT INTO ${c.table} (${cols.join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`, cols.map((k) => p.values[k]));
      await recordAudit(pool, { actor: req.user, action: `content.${name}.create`, entityType: name, entityId: rows[0].id });
      return res.status(201).json(rows[0]);
    } catch { return res.status(500).json({ error: "Could not save" }); }
  });
  adminRouter.patch(`/${name}/:id`, manage, async (req: AuthRequest, res) => {
    const id = String(req.params.id);
    if (!UUID.test(id)) return res.status(404).json({ error: "Not found" });
    const p = parse(c, req.body, true);
    if ("error" in p) return res.status(400).json({ error: p.error });
    const cols = Object.keys(p.values);
    if (!cols.length) return res.status(400).json({ error: "Nothing to save." });
    try {
      const { rows } = await pool.query(`UPDATE ${c.table} SET ${cols.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1 RETURNING *`, [id, ...cols.map((k) => p.values[k])]);
      if (!rows[0]) return res.status(404).json({ error: "Not found" });
      await recordAudit(pool, { actor: req.user, action: `content.${name}.update`, entityType: name, entityId: id });
      return res.json(rows[0]);
    } catch { return res.status(500).json({ error: "Could not save" }); }
  });
  adminRouter.delete(`/${name}/:id`, manage, async (req: AuthRequest, res) => {
    const id = String(req.params.id);
    if (!UUID.test(id)) return res.status(404).json({ error: "Not found" });
    try {
      await pool.query(`DELETE FROM ${c.table} WHERE id = $1`, [id]);
      await recordAudit(pool, { actor: req.user, action: `content.${name}.delete`, entityType: name, entityId: id });
      return res.json({ success: true });
    } catch { return res.status(500).json({ error: "Could not delete" }); }
  });
}
