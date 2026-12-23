export const COURSE_STATUSES = ["draft", "published", "unpublished", "archived"] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

/** undefined when nothing was sent; null when something invalid was sent. */
export function parseCourseStatus(value: unknown): CourseStatus | undefined | null {
  if (value === undefined || value === "") return undefined;
  return (COURSE_STATUSES as readonly string[]).includes(String(value)) ? (value as CourseStatus) : null;
}

/** Accepts an array or a newline/comma separated string and returns clean, non-empty strings. */
export function toTextList(value: unknown): string[] {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(/\r?\n/);
  return parts.map((p) => String(p).trim()).filter(Boolean);
}

export interface Faq {
  question: string;
  answer: string;
}

export function parseFaqs(value: unknown): Faq[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((f) => ({ question: String((f as Faq)?.question ?? "").trim(), answer: String((f as Faq)?.answer ?? "").trim() }))
    .filter((f) => f.question && f.answer);
}

/** A price in pounds or naira. Empty means "not set" (null); negative or non-numeric is invalid (undefined). */
export function parsePrice(value: unknown): number | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
