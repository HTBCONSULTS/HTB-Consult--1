import { describe, it, expect } from "vitest";
import { maskEmail } from "../../server/lib/redact";

describe("maskEmail", () => {
  it("hides most of the name but keeps the domain", () => {
    expect(maskEmail("jane.doe@example.com")).toMatch(/^ja\*+@example\.com$/);
    expect(maskEmail("jane.doe@example.com")).not.toContain("jane.doe");
  });
  it("handles odd input without throwing", () => {
    expect(() => maskEmail("")).not.toThrow();
    expect(() => maskEmail("nodomain")).not.toThrow();
  });
});
