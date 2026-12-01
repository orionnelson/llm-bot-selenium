# GitHub publishing smoke test — 2026-12-01

Explicitly requested by Orion to verify that a test pull request can be created.

This draft, documentation-only test exercises the existing scoped GitHub App publishing route against `blue-master`. It does not fix or claim acceptance for any Selenium issue and must not be merged automatically.

Acceptance: one-file diff, remote file byte/hash verification, draft PR targeting `blue-master`, live PR body/head verification, and unchanged `main`/`blue-master` refs. The publisher records actual results in its local receipt after PR creation.

No product code, CI workflows, runtime, permission policy, recordings, or saved data are changed. No UI is affected, so screenshots and product tests are not applicable. CI and independent review are not claimed.
