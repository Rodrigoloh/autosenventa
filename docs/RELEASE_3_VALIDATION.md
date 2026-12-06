# Release 3 validation

Validated on 2026-12-05 (America/Mexico_City). Candidate:
`8971dd8c9f2e2902d0d50ffad9ed622a9ea35183`, based on main
`60f0cccdaee9587fefc036c9e9a31c6cea26c698`.

Includes BR-24 seller access and weekly queue, BR-25 public profiles and
confirmed email changes, and BR-27 staff operations and review queues.

- Full Playwright suite: 39 tests, final status `passed`, no failed tests.
  Ran the existing production build in this worktree against isolated local
  Supabase `drvn-release1` (API 57421, database 57422, Mailpit 57424), app 3217.
  Includes profile image moderation/replacement, confirmation at both email
  addresses, invitation redemption, weekly quota and staff permission checks.
- SQL: 563 assertions across 21 files, PASS, using this branch's test files.
- Unit tests: 70/70 passed.
- ESLint and TypeScript: passed. `git diff --check`: passed.
- The production build previously completed for this candidate; it was reused
  for this full E2E run.

Local evidence is ignored by Git: `test-results/integration-release-3/.last-run.json`,
`playwright-report/integration-release-3.log` and `test-results/release3-final-db.log`
in the primary checkout. PowerShell treated Node's NO_COLOR/FORCE_COLOR warning
as a native stderr error after Playwright completed, so the wrapper exited 1
and did not preserve the final console summary. Playwright's final result file
reports `status: passed` and an empty `failedTests` array; the run announced
39 tests. This wrapper error is separate from the test result.

No staging migrations were executed. They require the owner's explicit OK.
CC can integrate `design/panel-staff` on this branch using the adaptation notes
in [STAFF_OPERATIONS_API.md](STAFF_OPERATIONS_API.md).
