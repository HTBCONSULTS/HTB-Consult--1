import { describe, it, expect } from "vitest";
import { canSelfEnrol } from "../../server/lib/selfEnrol";

const free = { published: true, is_locked: false, price: 0, price_ngn: null };
describe("self enrolment rule", () => {
  it("allows a free published course", () => expect(canSelfEnrol(free).ok).toBe(true));
  it("treats string zero prices from Postgres as free", () => expect(canSelfEnrol({ ...free, price: "0.00" }).ok).toBe(true));
  it("blocks a paid course (GBP)", () => expect(canSelfEnrol({ ...free, price: "49.00" })).toMatchObject({ ok: false, status: 402 }));
  it("blocks a course priced only in Naira", () => expect(canSelfEnrol({ ...free, price_ngn: 20000 })).toMatchObject({ ok: false, status: 402 }));
  it("blocks unpublished or missing courses", () => {
    expect(canSelfEnrol({ ...free, published: false })).toMatchObject({ ok: false, status: 404 });
    expect(canSelfEnrol(undefined)).toMatchObject({ ok: false, status: 404 });
  });
  it("blocks locked courses", () => expect(canSelfEnrol({ ...free, is_locked: true })).toMatchObject({ ok: false, status: 403 }));
});
