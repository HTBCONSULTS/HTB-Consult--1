import type { Response, NextFunction } from "express";
import { pool } from "../db.js";
import { requireAuth, type AuthRequest } from "./auth.js";

/** Lets a request through when the signed-in user's role holds the named permission. */
export function requirePermission(permission: string) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, async () => {
      try {
        const { rows } = await pool.query(
          "SELECT 1 FROM role_permissions WHERE role = $1 AND permission_key = $2 LIMIT 1",
          [req.user!.role, permission]
        );
        if (rows.length === 0) return res.status(403).json({ error: "You do not have permission to do this" });
        next();
      } catch {
        return res.status(500).json({ error: "Could not check permissions" });
      }
    });
  };
}
