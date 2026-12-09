**No concrete P1/P2 blocker identified in the supplied owner-to-port adjustments.** This verdict is limited to the shown port differences and relevant App lines, assuming the export backend/runtime and `backend.ts` are identical to the reviewed owner source.

- **Inline `recordingPreviewActive()`:** The replacement is conservative: every journey shown in Grid view blocks standalone export. It also retains the delayed-completion check through `useGrid.getState()`. It may reject export while an editable draft is displayed alongside a selected journey, but that is a restrictive UI limitation, not an unsafe export bypass.
- **Reviewed revision tracking:** Calling `rememberDAGRevision()` after canonical acceptance and successful commit preserves the reviewed-revision check. If newer local edits remain after an asynchronous save, the workflow-equality check still rejects exporting those unsaved edits.
- **Journey export:** Correcting both the label to **Export canonical definition** and filename to `workflow_definition.py` preserves the distinction from standalone export.

### Boundary limitations
- The older App’s recording/draft selection and save behavior are outside this narrow port verdict; these snippets do not establish whole-app parity with the owner.
- The inline preview predicate intentionally lacks the owner’s “editing a recording-derived draft” distinction. Confirm the stricter blocking behavior is acceptable.
- The earlier explicit-replay-only HTTP export limitation and browser-boundary verification limitations remain.
- The reported **221 frontend / 275 Python / build PASS** results are parent-provided evidence. I did not independently inspect the port checkout, run those checks, or certify Grid/Airflow execution.