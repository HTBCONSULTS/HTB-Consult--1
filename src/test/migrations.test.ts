import { describe, it, expect } from "vitest";
import { applyMigrations, migrations, type Migration } from "../../server/migrations/index";
import { parseCourseStatus, parseFaqs, parsePrice, toTextList } from "../../server/lib/courseFields";

function fakeDb(alreadyApplied: string[] = [], failOn?: string) {
  const log: string[] = [];
  const applied = new Set(alreadyApplied);
  return {
    log,
    applied,
    async query(sql: string, params?: unknown[]) {
      const s = sql.trim();
      if (s.startsWith("SELECT id FROM schema_migrations")) return { rows: [...applied].map((id) => ({ id })) };
      if (s.startsWith("INSERT INTO schema_migrations")) {
        applied.add(String(params![0]));
        log.push(`record ${params![0]}`);
        return { rows: [] };
      }
      if (failOn && s.includes(failOn)) throw new Error("boom");
      if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(s)) log.push(s);
      else if (s.startsWith("RUN")) log.push(s);
      return { rows: [] };
    },
  };
}

const list: Migration[] = [
  { id: "001_a", description: "a", sql: "RUN a" },
  { id: "002_b", description: "b", sql: "RUN b" },
];

describe("applyMigrations", () => {
  it("runs pending migrations in order, each in a transaction", async () => {
    const db = fakeDb();
    expect(await applyMigrations(db, list)).toEqual(["001_a", "002_b"]);
    expect(db.log).toEqual(["BEGIN", "RUN a", "record 001_a", "COMMIT", "BEGIN", "RUN b", "record 002_b", "COMMIT"]);
  });

  it("skips migrations that already ran", async () => {
    const db = fakeDb(["001_a"]);
    expect(await applyMigrations(db, list)).toEqual(["002_b"]);
  });

  it("rolls back and names the migration when one fails", async () => {
    const db = fakeDb([], "RUN b");
    await expect(applyMigrations(db, list)).rejects.toThrow("002_b failed: boom");
    expect(db.log).toContain("ROLLBACK");
    expect(db.applied.has("002_b")).toBe(false);
    expect(db.applied.has("001_a")).toBe(true);
  });

  it("rejects duplicate or out-of-order ids", async () => {
    await expect(applyMigrations(fakeDb(), [list[0], list[0]])).rejects.toThrow("Duplicate");
    await expect(applyMigrations(fakeDb(), [list[1], list[0]])).rejects.toThrow("id order");
  });

  it("ships migrations that are unique and in order", async () => {
    const ids = migrations.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(ids);
  });
});

describe("course field helpers", () => {
  it("validates publication status", () => {
    expect(parseCourseStatus("archived")).toBe("archived");
    expect(parseCourseStatus(undefined)).toBeUndefined();
    expect(parseCourseStatus("live")).toBeNull();
  });
  it("cleans lists and FAQs", () => {
    expect(toTextList(" a \n\n b ")).toEqual(["a", "b"]);
    expect(toTextList(["x", " ", "y"])).toEqual(["x", "y"]);
    expect(parseFaqs([{ question: " Q ", answer: "A" }, { question: "", answer: "x" }, "bad"])).toEqual([{ question: "Q", answer: "A" }]);
    expect(parseFaqs("nope")).toEqual([]);
  });
  it("reads prices: empty is unset, negative is invalid", () => {
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("150000")).toBe(150000);
    expect(parsePrice(-1)).toBeUndefined();
    expect(parsePrice("abc")).toBeUndefined();
  });
});
