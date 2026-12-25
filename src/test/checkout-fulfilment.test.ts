import { describe, it, expect } from "vitest";
import { fulfilCheckoutSession, type Db } from "../../server/lib/checkoutFulfilment";

/** Tiny in-memory stand-in for the four tables the fulfilment touches. */
function fakeDb(opts: { payment?: Record<string, unknown> | null; price?: number } = {}) {
  const state = {
    payment: opts.payment === undefined
      ? { id: "p1", user_id: "u1", course_id: "c1", amount: 100, currency: "GBP", status: "pending" }
      : opts.payment,
    enrollments: new Set<string>(),
    notifications: 0,
    insertedPayments: 0,
  };
  const db: Db = {
    async query(text: string, params: unknown[] = []) {
      const t = text.replace(/\s+/g, " ");
      if (t.includes("FROM course_payments WHERE gateway_transaction_id")) return { rows: state.payment ? [state.payment] : [] };
      if (t.includes("SELECT price FROM courses")) return { rows: [{ price: opts.price ?? 100 }] };
      if (t.startsWith("UPDATE course_payments")) {
        if (state.payment && state.payment.status !== "successful") state.payment.status = "successful";
        return { rows: [] };
      }
      // The ledger mirror is covered by the real-SQL payment tests; here it is treated as already recorded.
      if (t.includes("FROM payment_transactions")) return { rows: [{ "?column?": 1 }] };
      if (t.startsWith("WITH claimed")) return { rows: [] };
      if (t.startsWith("INSERT INTO course_payments")) { state.insertedPayments++; return { rows: [] }; }
      if (t.startsWith("INSERT INTO enrollments")) {
        const key = `${params[0]}:${params[1]}`;
        if (state.enrollments.has(key)) return { rows: [] };
        state.enrollments.add(key);
        return { rows: [{ id: "e1" }] };
      }
      if (t.startsWith("SELECT title FROM courses")) return { rows: [{ title: "Agile Basics" }] };
      if (t.startsWith("INSERT INTO user_notifications")) { state.notifications++; return { rows: [] }; }
      throw new Error("unexpected query: " + t);
    },
  };
  return { db, state };
}

const paid = (over: Record<string, unknown> = {}) => ({
  id: "cs_1",
  payment_status: "paid",
  amount_total: 10000,
  currency: "gbp",
  metadata: { course_id: "c1", user_id: "u1", reference: "HTB-1" },
  ...over,
}) as any;

describe("fulfilCheckoutSession", () => {
  it("enrols a paid learner and sends one notice", async () => {
    const { db, state } = fakeDb();
    const r = await fulfilCheckoutSession(db, paid());
    expect(r.outcome).toBe("enrolled");
    expect(state.payment!.status).toBe("successful");
    expect(state.enrollments.size).toBe(1);
    expect(state.notifications).toBe(1);
  });

  it("is safe when the webhook is delivered twice or the browser also verifies", async () => {
    const { db, state } = fakeDb();
    await fulfilCheckoutSession(db, paid());
    const again = await fulfilCheckoutSession(db, paid());
    expect(again.outcome).toBe("already_enrolled");
    expect(state.enrollments.size).toBe(1);
    expect(state.notifications).toBe(1);
  });

  it("does nothing for an unpaid session", async () => {
    const { db, state } = fakeDb();
    const r = await fulfilCheckoutSession(db, paid({ payment_status: "unpaid" }));
    expect(r.outcome).toBe("not_paid");
    expect(state.enrollments.size).toBe(0);
  });

  it("ignores sessions with no course or user, such as the public pay link", async () => {
    const { db, state } = fakeDb();
    const r = await fulfilCheckoutSession(db, paid({ metadata: {} }));
    expect(r.outcome).toBe("ignored");
    expect(state.enrollments.size).toBe(0);
  });

  it("refuses when the amount paid differs from the expected price", async () => {
    const { db, state } = fakeDb();
    const r = await fulfilCheckoutSession(db, paid({ amount_total: 100 }));
    expect(r.outcome).toBe("mismatch");
    expect(state.enrollments.size).toBe(0);
  });

  it("refuses when the currency differs", async () => {
    const { db } = fakeDb();
    const r = await fulfilCheckoutSession(db, paid({ currency: "usd" }));
    expect(r.outcome).toBe("mismatch");
  });

  it("refuses when the payment row belongs to someone else", async () => {
    const { db } = fakeDb({ payment: { id: "p1", user_id: "other", course_id: "c1", amount: 100, currency: "GBP", status: "pending" } });
    const r = await fulfilCheckoutSession(db, paid());
    expect(r.outcome).toBe("mismatch");
  });

  it("recovers a paid session whose pending row is missing, using the course price", async () => {
    const { db, state } = fakeDb({ payment: null, price: 100 });
    const r = await fulfilCheckoutSession(db, paid());
    expect(r.outcome).toBe("enrolled");
    expect(state.insertedPayments).toBe(1);
  });
});
