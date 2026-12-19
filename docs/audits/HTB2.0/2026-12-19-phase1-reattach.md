# HTB 2.0 Phase 1 audit: repository reattachment

**Audit ID:** HTB20-2026-12-19-002  
**Date:** 2026-12-19  
**Status:** Continue  
**Previous audit:** `2026-12-19-baseline.md`  
**Authoritative repository:** `https://github.com/HTBCONSULTS/HTB-Consult--1.git`  
**Branch:** `main`  
**Verified HEAD:** `4c2bf472c165d619138fd2fa2266838e7af9a193`

## Work completed

The authoritative Academy repository was recloned after the sandbox reset removed the previous `.git` metadata. The preserved baseline audits were copied into the authoritative working tree under `docs/audits/HTB2.0/`.

The restored sandbox copy remains at `/home/ubuntu/HTB-Consult-Academy-restored-20261219` for comparison. It has not been treated as authoritative and will not be used for implementation.

## Source drift recorded

The current GitHub source contains work that was not present in the restored sandbox copy. The authoritative source includes:

- Programme-specific registration support through `src/pages/ProgrammeRegister.tsx` and `src/lib/programmes.ts`.
- Cybersecurity course administration through `src/pages/admin/AdminCyberCourse.tsx` and `server/routes/cyberCourse.ts`.
- An admin cybersecurity course route at `/admin/cybersecurity-course`.
- Programme-aware cybersecurity interest records with `programme` and `user_id` fields.
- Delete support and counts for cybersecurity interest submissions.
- Additional cybersecurity email, WhatsApp-group, and Zoom-link behavior.
- Tests under `src/test/`, including cybersecurity-course, next-path, pay-link, and SEO coverage.
- A current six-pathway source containing Cybersecurity Bootcamp and AI, Large Language Models & Prompt Engineering.

These differences show why future sessions must start from the recloned repository and read the latest audit before making changes.

## Phase 0/1 decisions and open approval

The existing public labels should remain unchanged until the owner approves a category migration. The requirements brief uses a different business taxonomy from the current Academy UI.

| Current public pathway | Requirements taxonomy candidate | Decision |
|---|---|---|
| Business Analysis & Digital Transformation | Business Analysis & Digital Transformation | Preserve current label |
| Business Process Improvement & Operational Excellence | Process Improvement & Change Management | Mapping requires approval |
| Change Management & Business Transformation | Process Improvement & Change Management | Mapping requires approval |
| Agile, Product & Project Delivery Management | Agile, Product & Project Management | Mapping requires approval |
| Cybersecurity Bootcamp | Cybersecurity & Information Security | Mapping requires approval |
| AI, Large Language Models & Prompt Engineering | Artificial Intelligence & Emerging Technologies | Mapping requires approval |
| No current public pathway | Leadership & Professional Development | Confirm whether to add or defer |

The handover says the six prototype areas are proposed training areas and not six verified scheduled courses. The current source already exposes six pathways, but it does not prove that the requirements taxonomy and the public labels are approved equivalents.

## Implementation gate

No category rename, destructive migration, new cohort schema, payment change, or public navigation replacement was made in this checkpoint. The next implementation unit requires approval of the category map and the first Phase 1 slice.

The safest first product slice after approval is:

1. Add a versioned migration convention without changing existing records.
2. Introduce first-class `cohorts` and `sessions` records behind admin-only APIs.
3. Connect one existing course to one test cohort in a non-production environment.
4. Add published-only public cohort/calendar reads.
5. Add tests for permissions, capacity, registration windows, and duplicate handling.

This slice addresses the largest operational gap without disturbing existing payments or learner records.

## Validation

- GitHub authentication verified before clone.
- Authoritative repository cloned successfully.
- Branch and HEAD recorded above.
- Baseline audit files copied into the repository.
- Source drift inspected with a recursive comparison.
- Current package scripts and test files inventoried.
- No application behavior changed in this checkpoint.

## Risks

The current repository has no dedicated versioned migration directory; schema setup is split across `server/schema.ts` and runtime migrations in `server/db.ts`. Introducing cohort data without a migration/rollback convention could make environments diverge.

The repository remote is owned by `HTBCONSULTS`, while the GitHub access account is `Phantom2006-dot`. Both access and ownership should remain documented for future handoffs.

## Next continuation step

Obtain approval for the category map and first Phase 1 slice. Then create the migration convention and cohort/session design audit before writing schema or route code.
