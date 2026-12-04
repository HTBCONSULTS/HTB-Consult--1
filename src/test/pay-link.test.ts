import { describe, expect, it } from "vitest";
import { parsePayLinkInput } from "../../server/lib/payLink";

const ok = { name: "Ada Lovelace", email: "Ada@Example.com", amount: "150" };

describe("parsePayLinkInput", () => {
  it("accepts a valid payment and converts to the minor unit, defaulting to GBP", () => {
    expect(parsePayLinkInput({ ...ok, amount: "£1,250.50", description: "  Workshop fee " })).toEqual({
      value: { name: "Ada Lovelace", email: "ada@example.com", description: "Workshop fee", currency: "GBP", amountMinor: 125050 },
    });
  });

  it("accepts other supported currencies with their own limits", () => {
    expect(parsePayLinkInput({ ...ok, currency: "usd", amount: "$99.99" }).value).toMatchObject({ currency: "USD", amountMinor: 9999 });
    expect(parsePayLinkInput({ ...ok, currency: "NGN", amount: "₦50,000" }).value).toMatchObject({ currency: "NGN", amountMinor: 5000000 });
    expect(parsePayLinkInput({ ...ok, currency: "NGN", amount: "500" }).error).toMatch(/₦1,000/);
    expect(parsePayLinkInput({ ...ok, currency: "JPY" }).error).toMatch(/currency/);
  });

  it("rejects missing name, bad email and out-of-range or fractional-penny amounts", () => {
    expect(parsePayLinkInput({ ...ok, name: " " }).error).toMatch(/name/);
    expect(parsePayLinkInput({ ...ok, email: "nope" }).error).toMatch(/email/);
    for (const amount of ["0.5", "10001", "abc", "", "-5"]) {
      expect(parsePayLinkInput({ ...ok, amount }).error).toMatch(/amount/);
    }
    expect(parsePayLinkInput({ ...ok, amount: "10.555" }).error).toMatch(/decimal/);
    expect(parsePayLinkInput(undefined).error).toBeTruthy();
  });
});
