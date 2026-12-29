/** Rule for the free self-enrolment endpoint. Paid places only ever come from a settled order (ledger.grantAccess). */
export interface CourseForSelfEnrol {
  published: boolean;
  is_locked: boolean;
  price: number | string | null;
  price_ngn?: number | string | null;
}

export type SelfEnrolDecision = { ok: true; status?: undefined; error?: undefined } | { ok: false; status: number; error: string };

export function canSelfEnrol(course: CourseForSelfEnrol | undefined | null): SelfEnrolDecision {
  if (!course || !course.published) return { ok: false, status: 404, error: "Course not found" };
  if (course.is_locked) return { ok: false, status: 403, error: "This course is locked. An admin will give you access." };
  if (Number(course.price) > 0 || Number(course.price_ngn) > 0) {
    return { ok: false, status: 402, error: "This course needs payment. Use checkout to enrol." };
  }
  return { ok: true };
}
