import { describe, it, expect } from "vitest";
import { bodyToHtml, DEFAULT_TEMPLATES, fillTemplate, templateSeedSql } from "../../server/lib/templates";

describe("email templates", () => {
  it("fills known placeholders and blanks unknown ones", () => {
    expect(fillTemplate("Hi {{name}}, {{nope}}.", { name: "Amaka" })).toBe("Hi Amaka, .");
  });
  it("escapes HTML and links https addresses", () => {
    const html = bodyToHtml("<b>x</b>\nhttps://a.b/c");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain('href="https://a.b/c"');
  });
  it("covers every automatic notification the requirements list", () => {
    const keys = DEFAULT_TEMPLATES.map((t) => t.key);
    for (const k of ["welcome", "enrolment_confirmation", "payment_confirmation", "payment_reminder", "training_welcome", "class_reminder", "assignment_deadline", "schedule_change", "assessment_feedback", "course_completion", "certificate_available"]) expect(keys).toContain(k);
  });
  it("only uses placeholders it declares", () => {
    for (const t of DEFAULT_TEMPLATES) {
      const used = [...(t.subject + t.body).matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
      for (const u of used) expect(t.variables, `${t.key} uses {{${u}}}`).toContain(u);
    }
  });
  it("seeds with dollar quoting", () => expect(templateSeedSql()).toContain("ON CONFLICT (key) DO NOTHING"));
});
