# Standalone DAG export: actual evidence and open acceptance gates

This is a real code correction, not PR74 publishing smoke. Source is frozen by the SHA256 manifest. Final owner281 frontend tests and build pass. Narrow repository port221 frontend,275 Python total(270pass/5opt-inbrowser skips), and build pass. The two independent reviews are separate from implementation and do not certify browser execution.

**Fresh post-change affected UI gate BLOCKED:** isolated preview normal-control capture timed out with a blank page. No feature screenshot or successful normal UI download is substituted. Standalone artifact-only Selenium and real Airflow replay trial remain separate; initial publication does not claim either passed. Actual Airflow dependency diagnostic completed and found Selenium absent in the worker; diagnostic restored paused. No dependency/security change was made.

The owner app is newer/different from the repository. Shared export backend/runtime/backend.ts are ported narrowly; older App accepts/saves reviewed revision, and its recording preview predicate conservatively blocks any selected journey. No whole older-app deployment. Prompt-only recordings are not executable; explicit reviewed serial synthetic replay only. No silent omission, model healing or hidden app imports. Read docs/STANDALONE_EXPORT.md.

See source-identity.json, independent-source-review.md, independent-port-review.md and final test logs. Actual failed/blocked attempts are not recast as pass. This PR remains draft/unmerged pending required execution/UI gates, regardless of green CI. main human-controlled.
