import { describe, expect, it } from "vitest";
import { parsePayLinkInput } from "../../server/lib/payLink";

const ok = { name: "Ada Lovelace", email: "Ada@Example.com", amount: "150" };

describe("parsePayLinkInput", () => {
  it("accepts a valid payment and converts pounds to pence", () => {
    expect(parsePayLinkInput({ ...ok, amount: "£1,250.50", description: "  Workshop fee " })).toEqual({
      value: { name: "Ada Lovelace", email: "ada@example.com", description: "Workshop fee", amountPence: 125050 },
    });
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
