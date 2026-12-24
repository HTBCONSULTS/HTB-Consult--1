import { describe, it, expect } from "vitest";
import { EMPTY_FILTERS, applyFilters, facetCounts, hasActiveFilters, sortCourses } from "@/lib/catalogue";

const courses = [
  { title: "Day 2: Networks", skill_level: "Beginner", course_type: "live", price: 0, created_at: "2026-01-02" },
  { title: "Day 10: Incident response", skill_level: "Intermediate", course_type: "live", price: 150, created_at: "2026-01-03" },
  { title: "Day 1: Intro", skill_level: "Beginner", course_type: "video", price: 0, created_at: "2026-01-01" },
  { title: "Scrum essentials", skill_level: "Advanced", course_type: "video", price: "299", created_at: "2026-02-01" },
];

describe("catalogue filters", () => {
  it("returns everything when no filter is set", () => {
    expect(applyFilters(courses, EMPTY_FILTERS)).toHaveLength(4);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });
  it("combines level, format and price", () => {
    expect(applyFilters(courses, { level: "Beginner", format: null, price: null })).toHaveLength(2);
    expect(applyFilters(courses, { level: "Beginner", format: "live", price: null }).map((c) => c.title)).toEqual(["Day 2: Networks"]);
    expect(applyFilters(courses, { level: null, format: null, price: "paid" })).toHaveLength(2);
    expect(applyFilters(courses, { level: null, format: "self-paced", price: "free" }).map((c) => c.title)).toEqual(["Day 1: Intro"]);
  });
  it("counts what each option would show", () => {
    expect(facetCounts(courses)).toEqual({
      levels: { Beginner: 2, Intermediate: 1, Advanced: 1 },
      live: 2, selfPaced: 2, free: 2, paid: 2,
    });
  });
});

describe("catalogue sorting", () => {
  it("sorts by the number in the title, with unnumbered courses last", () => {
    expect(sortCourses(courses, "numeric").map((c) => c.title)).toEqual([
      "Day 1: Intro", "Day 2: Networks", "Day 10: Incident response", "Scrum essentials",
    ]);
  });
  it("sorts by price and by date without changing the input", () => {
    const before = courses.map((c) => c.title);
    expect(sortCourses(courses, "price_low")[0].price).toBe(0);
    expect(sortCourses(courses, "price_high")[0].title).toBe("Scrum essentials");
    expect(sortCourses(courses, "newest")[0].title).toBe("Scrum essentials");
    expect(courses.map((c) => c.title)).toEqual(before);
  });
  it("sorts alphabetically both ways", () => {
    expect(sortCourses(courses, "az")[0].title).toBe("Day 1: Intro");
    expect(sortCourses(courses, "za")[0].title).toBe("Scrum essentials");
  });
});
