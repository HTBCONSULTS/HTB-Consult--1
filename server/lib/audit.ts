import type { Queryable } from "../migrations/index.js";
import { logger } from "./logger.js";

export interface AuditEntry {
  actor?: { id: string; role: string } | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}

/** Records who did what. It never throws: a failed audit write must not break the action itself. */
export async function recordAudit(db: Queryable, entry: AuditEntry): Promise<void> {
  try {
    await db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        entry.actor?.id ?? null,
        entry.actor?.role ?? null,
        entry.action,
        entry.entityType,
        entry.entityId ?? null,
        JSON.stringify(entry.details ?? {}),
      ]
    );
  } catch (err) {
    logger.error("Audit log write failed", { action: entry.action, error: (err as Error).message });
  }
}
