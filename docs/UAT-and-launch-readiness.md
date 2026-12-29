# HTB Academy: UAT script and launch readiness

Status key: DONE = verified in code and tests. CHECK = needs a manual run on the live site. DATA = needs real content from HTB.

## Journey audit (process map v1.0)
| Step | Status | Evidence |
|---|---|---|
| Enrolment closed: interest only, no seat or access | DONE | `availability()` in cohortRules; Register Interest dialog is separate from enrolment |
| Account verified | DONE | Login refuses unverified accounts (`auth.ts`); resend-verification exists |
| Cohort full, not open, closed | DONE | `startOrder` rejects with clear reason; waitlist handled in cohort routes |
| Payment required vs free | DONE (fixed) | Free self-enrol endpoint now refuses paid, unpublished and locked courses (`selfEnrol.ts`, tests) |
| Failed or cancelled payment never unlocks | DONE | Access only comes from `grantAccess` after `confirmPayment` or a settled webhook |
| Never charge twice | DONE | Duplicate references ignored; one active or pending order per learner and course |
| Confirmation and receipt | DONE | `queueEmail` on enrolment and payment |
| Confirmed, awaiting access (release date) | GAP | No access-release date on enrolments yet; learners are active as soon as they pay. Needs a decision (see below) |
| Status changes logged | DONE | `audit_logs`, `status_changed_at` |

## UAT script
Learner: register, verify email, try login before verifying (must fail), browse programme, register interest on a closed one, enrol free, pay by card (Stripe test card), cancel at Stripe (no access, retry works), full cohort (waitlist), confirm receipt email, open lessons, update progress, download resource, message mentor, view certificate and public verify link.
Trainer: sign in, see only own cohorts and learners, give feedback, post resources.
Admin: create and publish course, set price, create cohort with dates and session link, approve or waive a payment, refund, lock a course, view audit log, check permissions (learner cannot open /admin or admin API).
Record pass or fail and a screenshot for each line.

## Needs HTB input (cannot be invented)
- DATA: final GBP and NGN prices per course, and which modules are free, paid or locked
- DATA: programme outlines and module titles, plus the four remaining programmes
- DATA: cohort dates, schedules and live session links
- Decision: should payment unlock access immediately, or only from the cohort start date? If the latter, add an `access_from` date on cohorts.
