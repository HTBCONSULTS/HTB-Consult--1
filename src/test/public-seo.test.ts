import { describe, expect, it } from "vitest";
import { SEO_PAGES, makePageTitle } from "../../shared/seo-content.js";

describe("public page metadata", () => {
  it("gives the training calendar and corporate pages their own titles", () => {
    expect(SEO_PAGES["/training-calendar"].title).toContain("Training Calendar");
    expect(SEO_PAGES["/corporate-training"].title).toContain("Corporate");
  });

  it("does not position the Academy as Business Analysis only", () => {
    for (const [path, page] of Object.entries(SEO_PAGES) as [string, { title: string; description: string }][]) {
      expect(page.title, path).not.toMatch(/Business Analysis (Courses|Blog)/);
      expect(page.title, path).not.toContain("Consult Academy");
      expect(page.title.length, path).toBeLessThanOrEqual(62);
      expect(page.description.length, path).toBeLessThanOrEqual(175);
    }
  });

  it("uses HTB Academy as the title suffix", () => {
    expect(makePageTitle("Courses")).toBe("Courses | HTB Academy");
  });
});
