import { describe, it, expect } from "vitest";
import { FOLDERS } from "@/lib/pathways";
import { programmeRegisterHref, programmeSlug } from "@/lib/programmes";
import { migrations } from "../../server/migrations/index";

const CORE = [
  "Business Analysis & Digital Transformation",
  "Cybersecurity & Information Security",
  "Agile, Product & Project Management",
  "Artificial Intelligence & Emerging Technologies",
  "Leadership & Professional Development",
  "Process Improvement & Change Management",
];

describe("training pathways", () => {
  it("are exactly the six core categories", () => {
    expect(FOLDERS.map((f) => f.key)).toEqual(CORE);
    expect(FOLDERS.map((f) => f.label)).toEqual(CORE);
  });

  it("keep the old names as aliases so existing courses and links still match", () => {
    const aliases = FOLDERS.flatMap((f) => f.aliases);
    for (const old of [
      "Cybersecurity Bootcamp",
      "Business Process Improvement & Operational Excellence",
      "Change Management & Business Transformation",
      "Agile, Product & Project Delivery Management",
      "AI, Large Language Models & Prompt Engineering",
    ]) {
      expect(aliases).toContain(old);
    }
  });

  it("send cybersecurity registrations to the bootcamp page and the rest to their own form", () => {
    expect(programmeRegisterHref("Cybersecurity & Information Security")).toBe("/cybersecurity#register");
    expect(programmeRegisterHref("Leadership & Professional Development")).toBe(
      `/programmes/${programmeSlug("Leadership & Professional Development")}/register#register`
    );
  });

  it("have a database migration that renames the old course categories", () => {
    const m = migrations.find((x) => x.id === "005_rename_pathway_categories");
    expect(m?.sql).toContain("Process Improvement & Change Management");
    expect(m?.sql).toContain("Artificial Intelligence & Emerging Technologies");
  });

  it("have a migration that leaves only the six categories", () => {
    const m = migrations.find((x) => x.id === "006_six_categories_only");
    expect(m?.sql).toContain("DELETE FROM categories WHERE name NOT IN");
    for (const name of CORE) expect(m?.sql).toContain(name);
  });
});
