import { describe, it, expect } from "vitest";
import { migrations as MIGRATIONS } from "../../server/migrations/index";
import { failed } from "../../server/lib/enrolmentOps";

describe("enrolment operations", () => {
  it("ships migration 008 with updated_at, enrol type and waitlist fields", () => {
    const m = MIGRATIONS.find((x) => x.id === "008_enrolment_operations");
    expect(m).toBeTruthy();
    for (const col of ["updated_at", "enrol_type", "sponsor_name", "waitlisted_at"]) expect(m!.sql).toContain(col);
  });
  it("failed() narrows only unsuccessful results", () => {
    expect(failed({ ok: false })).toBe(true);
    expect(failed({ ok: true })).toBe(false);
  });
});
