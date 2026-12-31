import { describe, it, expect } from "vitest";
import { programmeKeyFor, summariseProgrammes, notYetEnrolled, toCsv, type ProgrammeFolder } from "@/lib/programmeStats";

const folders: ProgrammeFolder[] = [
  { key: "Agile, Product & Project Management", label: "Agile, Product & Project Management", aliases: ["Agile, Product & Project Delivery Management"] },
  { key: "Cybersecurity & Information Security", label: "Cybersecurity & Information Security", aliases: ["Cybersecurity Bootcamp"] },
];
const courses = [
  { id: "c1", title: "Scrum", category: "Agile, Product & Project Delivery Management", price: "120", price_ngn: null, published: true },
  { id: "c2", title: "Jira", category: "Agile, Product & Project Management", price: 0, price_ngn: null, published: false },
  { id: "c3", title: "Day 1", category: "Cybersecurity Bootcamp", price: 0, price_ngn: null, published: true, is_locked: true },
  { id: "c4", title: "Orphan", category: "Something else", price: 5, price_ngn: null, published: true },
];

describe("programme grouping", () => {
  it("matches names, aliases and punctuation", () => {
    expect(programmeKeyFor("agile product and project delivery management", folders)).toBe(folders[0].key);
    expect(programmeKeyFor("Cybersecurity Bootcamp", folders)).toBe(folders[1].key);
    expect(programmeKeyFor("Unknown", folders)).toBeNull();
  });
  it("counts courses, enrolments, registrations and unpriced courses", () => {
    const s = summariseProgrammes(folders, courses,
      [{ course_id: "c1", status: "active", email: "a@x.com" }, { course_id: "c1", status: "pending", email: "b@x.com" }, { course_id: "c3", status: "active", email: "c@x.com" }],
      [{ id: "i1", full_name: "A", email: "a@x.com", programme: "Agile, Product & Project Delivery Management", created_at: "" },
       { id: "i2", full_name: "D", email: "d@x.com", programme: "", created_at: "" }]);
    expect(s[0].courses).toHaveLength(2);
    expect(s[0].publishedCourses).toBe(1);
    expect(s[0].enrolledActive).toBe(1);
    expect(s[0].pending).toBe(1);
    expect(s[0].needsPrice).toBe(1);
    expect(s[1].needsPrice).toBe(0); // locked bootcamp days are not "missing a price"
    expect(s[1].registered.map((r) => r.id)).toEqual(["i2"]); // old rows with no programme belong to cybersecurity
    expect(notYetEnrolled(s[0]).length).toBe(0);
  });
  it("escapes CSV", () => {
    expect(toCsv([{ a: 'x,"y"', b: 1 }])).toBe('a,b\n"x,""y""",1');
  });
});
