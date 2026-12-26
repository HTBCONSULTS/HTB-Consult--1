import { describe, it, expect } from "vitest";
import { applyDiscount, balance, deriveStatus, ymd, type DiscountCode } from "../../server/lib/paymentRules";

const code = (over: Partial<DiscountCode> = {}): DiscountCode => ({
  discount_type: "percent", value: 25, currency: null, course_id: null, max_uses: 0, used_count: 0, valid_from: null, valid_until: null, active: true, ...over,
});
const ctx = { price: 200, currency: "GBP", courseId: "c1", now: new Date("2026-06-15T10:00:00Z") };

describe("deriveStatus", () => {
  it("covers the six payment statuses", () => {
    expect(deriveStatus({ due: 100, paid: 0, refunded: 0 })).toBe("pending");
    expect(deriveStatus({ due: 100, paid: 40, refunded: 0 })).toBe("partially_paid");
    expect(deriveStatus({ due: 100, paid: 100, refunded: 0 })).toBe("paid");
    expect(deriveStatus({ due: 100, paid: 100, refunded: 30 })).toBe("paid");
    expect(deriveStatus({ due: 100, paid: 100, refunded: 100 })).toBe("refunded");
    expect(deriveStatus({ due: 100, paid: 0, refunded: 0, failed: true })).toBe("failed");
    expect(deriveStatus({ due: 100, paid: 0, refunded: 0, waived: true })).toBe("waived");
  });
  it("never reports a negative balance", () => {
    expect(balance(100, 130)).toBe(0);
    expect(balance(100, 40)).toBe(60);
  });
});

describe("applyDiscount", () => {
  it("applies percentages and fixed amounts", () => {
    expect(applyDiscount(code(), ctx)).toEqual({ ok: true, discount: 50, final: 150 });
    expect(applyDiscount(code({ discount_type: "fixed", value: 30, currency: "GBP" }), ctx)).toEqual({ ok: true, discount: 30, final: 170 });
  });
  it("never discounts below zero", () => {
    expect(applyDiscount(code({ discount_type: "fixed", value: 999, currency: "GBP" }), ctx)).toEqual({ ok: true, discount: 200, final: 0 });
  });
  it("rejects inactive, early, expired, used-up, wrong-course and wrong-currency codes", () => {
    const reason = (c: DiscountCode, x = ctx) => { const r = applyDiscount(c, x); return r.ok ? "ok" : (r as { reason: string }).reason; };
    expect(reason(code({ active: false }))).toBe("inactive");
    expect(reason(code({ valid_from: "2026-07-01" }))).toBe("not_started");
    expect(reason(code({ valid_until: "2026-06-01" }))).toBe("expired");
    expect(reason(code({ max_uses: 3, used_count: 3 }))).toBe("used_up");
    expect(reason(code({ course_id: "other" }))).toBe("wrong_course");
    expect(reason(code({ discount_type: "fixed", value: 10, currency: "NGN" }))).toBe("wrong_currency");
  });
  it("reads database dates as plain days", () => {
    expect(ymd(new Date(2026, 5, 1))).toBe("2026-06-01");
    expect(applyDiscount(code({ valid_until: new Date(2026, 5, 1) }), ctx).ok).toBe(false);
  });
});
