import { pool } from "../db.js";
import { logger } from "../lib/logger.js";
import { applyMigrations } from "./index.js";

/** Applies pending versioned migrations on a single connection. A failure stops start-up loudly. */
export async function runVersionedMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    const applied = await applyMigrations(client);
    if (applied.length) logger.info("Database: versioned migrations applied", { applied });
  } finally {
    client.release();
  }
}
