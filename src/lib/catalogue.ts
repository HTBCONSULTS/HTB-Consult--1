/** Filtering, facets and sorting for the public course catalogue. Pure functions, so they can be tested. */

export const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

export type FormatFilter = "live" | "self-paced";
export type PriceFilter = "free" | "paid";
export type SortKey = "numeric" | "az" | "za" | "newest" | "price_low" | "price_high";

export interface CatalogueFilters {
  level: string | null;
  format: FormatFilter | null;
  price: PriceFilter | null;
}

export const EMPTY_FILTERS: CatalogueFilters = { level: null, format: null, price: null };

export interface CatalogueCourse {
  title: string;
  skill_level?: string | null;
  course_type?: string | null;
  price?: number | string | null;
  created_at?: string;
}

const priceOf = (c: CatalogueCourse) => Number(c.price) || 0;
const formatOf = (c: CatalogueCourse): FormatFilter => (c.course_type === "live" ? "live" : "self-paced");

export function hasActiveFilters(f: CatalogueFilters): boolean {
  return f.level !== null || f.format !== null || f.price !== null;
}

export function applyFilters<T extends CatalogueCourse>(courses: T[], f: CatalogueFilters): T[] {
  return courses.filter(
    (c) =>
      (!f.level || c.skill_level === f.level) &&
      (!f.format || formatOf(c) === f.format) &&
      (!f.price || (f.price === "free" ? priceOf(c) === 0 : priceOf(c) > 0))
  );
}

/** How many of the given courses each filter option would show, so empty options can be hidden. */
export function facetCounts(courses: CatalogueCourse[]) {
  const levels: Record<string, number> = {};
  for (const l of LEVELS) levels[l] = courses.filter((c) => c.skill_level === l).length;
  return {
    levels,
    live: courses.filter((c) => formatOf(c) === "live").length,
    selfPaced: courses.filter((c) => formatOf(c) === "self-paced").length,
    free: courses.filter((c) => priceOf(c) === 0).length,
    paid: courses.filter((c) => priceOf(c) > 0).length,
  };
}

function leadingNumber(title: string): number {
  const match = title.match(/\d+/);
  return match ? parseInt(match[0], 10) : Infinity;
}

export function sortCourses<T extends CatalogueCourse>(courses: T[], key: SortKey): T[] {
  const list = [...courses];
  switch (key) {
    case "az":
      return list.sort((a, b) => a.title.localeCompare(b.title));
    case "za":
      return list.sort((a, b) => b.title.localeCompare(a.title));
    case "newest":
      return list.sort((a, b) => Date.parse(b.created_at ?? "") - Date.parse(a.created_at ?? "") || 0);
    case "price_low":
      return list.sort((a, b) => priceOf(a) - priceOf(b) || a.title.localeCompare(b.title));
    case "price_high":
      return list.sort((a, b) => priceOf(b) - priceOf(a) || a.title.localeCompare(b.title));
    default:
      return list.sort((a, b) => leadingNumber(a.title) - leadingNumber(b.title));
  }
}
