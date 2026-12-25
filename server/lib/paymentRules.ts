/** Pure payment rules: no database, so they are easy to test. Money is rounded to 2 decimal places. */

export type PaymentStatus = "pending" | "partially_paid" | "paid" | "failed" | "refunded" | "waived";
export const PAYMENT_STATUSES: PaymentStatus[] = ["pending", "partially_paid", "paid", "failed", "refunded", "waived"];

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function deriveStatus(a: { due: number; paid: number; refunded: number; waived?: boolean; failed?: boolean }): PaymentStatus {
  if (a.waived) return "waived";
  if (a.paid > 0 && a.refunded >= a.paid - 0.005) return "refunded";
  if (a.paid > 0 && a.paid >= a.due - 0.005) return "paid";
  if (a.paid > 0) return "partially_paid";
  if (a.failed) return "failed";
  return "pending";
}

/** What the learner still owes. Refunds never create a debt. */
export const balance = (due: number, paid: number) => Math.max(0, round2(due - paid));

export interface DiscountCode {
  discount_type: "percent" | "fixed";
  value: number | string;
  currency: string | null;
  course_id: string | null;
  max_uses: number;
  used_count: number;
  valid_from: string | Date | null;
  valid_until: string | Date | null;
  active: boolean;
}

export type DiscountResult =
  | { ok: true; discount: number; final: number }
  | { ok: false; reason: "inactive" | "not_started" | "expired" | "used_up" | "wrong_course" | "wrong_currency"; message: string };

const MESSAGES = {
  inactive: "This code is not active.",
  not_started: "This code is not valid yet.",
  expired: "This code has expired.",
  used_up: "This code has reached its usage limit.",
  wrong_course: "This code does not apply to this course.",
  wrong_currency: "This code does not apply to the chosen currency.",
} as const;

/** The database driver returns DATE columns as local-time Date objects; compare them as plain YYYY-MM-DD text. */
export function ymd(v: string | Date): string {
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
  return String(v).slice(0, 10);
}

export function applyDiscount(code: DiscountCode, ctx: { price: number; currency: string; courseId: string; now?: Date }): DiscountResult {
  const fail = (reason: keyof typeof MESSAGES): DiscountResult => ({ ok: false, reason, message: MESSAGES[reason] });
  const today = (ctx.now ?? new Date()).toISOString().slice(0, 10);
  if (!code.active) return fail("inactive");
  if (code.valid_from && today < ymd(code.valid_from)) return fail("not_started");
  if (code.valid_until && today > ymd(code.valid_until)) return fail("expired");
  if (code.max_uses > 0 && code.used_count >= code.max_uses) return fail("used_up");
  if (code.course_id && code.course_id !== ctx.courseId) return fail("wrong_course");
  const value = Number(code.value);
  let discount: number;
  if (code.discount_type === "percent") {
    discount = round2((ctx.price * Math.min(value, 100)) / 100);
  } else {
    if (code.currency && code.currency.toUpperCase() !== ctx.currency.toUpperCase()) return fail("wrong_currency");
    discount = round2(value);
  }
  discount = Math.min(discount, ctx.price);
  return { ok: true, discount, final: round2(ctx.price - discount) };
}
