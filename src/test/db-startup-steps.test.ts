import { describe, it, expect, vi } from "vitest";

describe("legacy start-up migration steps", () => {
  it("actually run their SQL, and none of them is a repeating destructive rewrite", async () => {
    process.env.DATABASE_URL = "postgres://u:p@localhost:5432/test";
    const { pool, runMigrations } = await import("../../server/db");
    const sql: string[] = [];
    const client = { query: vi.fn(async (s: string) => (sql.push(s), { rows: [] })), release: vi.fn() };
    vi.spyOn(pool, "connect").mockResolvedValue(client as never);

    await runMigrations();

    const all = sql.join("\n");
    expect(sql.length).toBeGreaterThan(5);
    expect(all).toContain("failed_login_attempts");
    expect(all).toContain("cybersecurity_interest_submissions");
    // These would run on every restart and must stay out of start-up code.
    // Existing accounts are verified once, guarded by a marker table; never an unguarded repeat.
    const verifyStep = sql.find((q) => /UPDATE\s+users\s+SET\s+email_verified/i.test(q)) ?? "";
    expect(verifyStep).toContain("legacy_users_verified");
    expect(sql.filter((q) => /UPDATE\s+users\s+SET\s+email_verified/i.test(q))).toHaveLength(1);
    expect(all).not.toMatch(/DELETE\s+FROM\s+categories/i);
    expect(all).not.toMatch(/UPDATE\s+courses\s+SET\s+category/i);
    expect(client.release).toHaveBeenCalled();
  });
});
