import { pool } from "../db.js";
import { logger } from "./logger.js";

/** Saves a form submission so the team can read it in the admin, even if the email never arrives. Returns the row id, or null if saving failed. */
export async function saveSubmission(input: { formType: string; name: string; email: string; summary: string; payload: Record<string, unknown> }): Promise<string | null> {
  try {
    const { rows } = await pool.query(
      "INSERT INTO form_submissions (form_type, name, email, summary, payload) VALUES ($1,$2,$3,$4,$5::jsonb) RETURNING id",
      [input.formType, input.name, input.email, input.summary.slice(0, 300), JSON.stringify(input.payload)]
    );
    return String(rows[0].id);
  } catch (err: any) {
    logger.error("Could not save form submission", { message: err?.message });
    return null;
  }
}

export async function markEmailed(id: string | null) {
  if (!id) return;
  try { await pool.query("UPDATE form_submissions SET emailed = true WHERE id = $1", [id]); } catch { /* best effort */ }
}
