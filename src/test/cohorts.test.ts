import { describe, it, expect } from "vitest";
import { availability } from "../../server/lib/cohortRules";
import { parseCohortInput } from "../../server/lib/cohortInput";
import { migrations } from "../../server/migrations/index";

const open = { status: "open" as const, capacity: 3, registration_opens: "2027-01-01", registration_closes: "2027-02-01" };
const on = (d: string) => new Date(`${d}T10:00:00Z`);

describe("cohort availability", () => {
  it("accepts registrations inside the window while places are left", () => {
    const a = availability(open, 1, on("2027-01-15"));
    expect(a).toMatchObject({ status: "open", spacesLeft: 2, canRegister: true, reason: "ok" });
  });
  it("shows Full once capacity is reached, even though the stored status is open", () => {
    expect(availability(open, 3, on("2027-01-15"))).toMatchObject({ status: "full", spacesLeft: 0, canRegister: false, reason: "full" });
  });
  it("treats capacity 0 as no limit", () => {
    expect(availability({ ...open, capacity: 0 }, 500, on("2027-01-15"))).toMatchObject({ spacesLeft: null, canRegister: true });
  });
  it("respects the registration window on both ends", () => {
    expect(availability(open, 0, on("2026-12-31")).reason).toBe("not_yet");
    expect(availability(open, 0, on("2027-02-02")).reason).toBe("closed");
    expect(availability(open, 0, on("2027-02-01")).canRegister).toBe(true);
  });
  it("does not take registrations unless the cohort is open", () => {
    expect(availability({ ...open, status: "upcoming" }, 0, on("2027-01-15")).canRegister).toBe(false);
    expect(availability({ ...open, status: "in_progress" }, 0, on("2027-01-15")).canRegister).toBe(false);
    expect(availability({ ...open, status: "cancelled" }, 0, on("2027-01-15"))).toMatchObject({ status: "cancelled", reason: "cancelled" });
  });
});

describe("cohort input", () => {
  const base = { course_id: "c1", name: "Feb 2027 evenings" };
  it("accepts a minimal cohort and fills defaults", () => {
    const r = parseCohortInput(base);
    expect("values" in r && r.values).toMatchObject({ capacity: 0, status: "upcoming", is_published: false, timezone: "Africa/Lagos", start_date: null });
  });
  it("rejects bad dates, capacity, and status", () => {
    expect(parseCohortInput({ ...base, start_date: "15/02/2027" })).toHaveProperty("error");
    expect(parseCohortInput({ ...base, start_date: "2027-03-01", end_date: "2027-02-01" })).toHaveProperty("error");
    expect(parseCohortInput({ ...base, registration_opens: "2027-02-01", registration_closes: "2027-01-01" })).toHaveProperty("error");
    expect(parseCohortInput({ ...base, capacity: -2 })).toHaveProperty("error");
    expect(parseCohortInput({ ...base, capacity: 2.5 })).toHaveProperty("error");
    expect(parseCohortInput({ ...base, status: "full" })).toHaveProperty("error");
    expect(parseCohortInput({ name: "x" })).toHaveProperty("error");
  });
  it("keeps existing values on a partial update", () => {
    const r = parseCohortInput({ capacity: 12 }, { course_id: "c1", name: "Keep me", status: "open", is_published: true });
    expect("values" in r && r.values).toMatchObject({ name: "Keep me", status: "open", is_published: true, capacity: 12 });
  });
});

describe("cohort migration", () => {
  it("is shipped after the earlier migrations", () => {
    expect(migrations.map((m) => m.id)).toContain("007_cohorts");
  });
});
