## Final source-review verdict

**No remaining concrete P1/P2 blockers found in the inspected normal-export path.** The earlier blockers are corrected in the current isolated source.

### Confirmed corrections
- `ui/src/JourneyRecorder.tsx:exportJourney()` now uses **Export canonical definition** and `workflow_definition.py`.
- `App.tsx` records the canonical revision on explicit acceptance or successful save. `backend.ts:exportStandaloneDAG()` requires that reviewed revision, rejects a refreshed-but-different revision, and sends the reviewed value in `If-Match`.
- `DAGInspector.tsx:standalone()` suppresses delayed downloads after workflow/selection identity changes, recording changes, unmount, or activation of recording preview.
- The inspected test additions cover equivalent-content revision changes and delayed export completion after workflow/recording changes.

### Normal export and failure-closed boundaries
- `dag_server.py:export_standalone()` remains read-only, uses the canonical DAG lock, checks revision before and after generation, and returns explicit rejection without an inert fallback.
- `standalone.py` embeds validated replay JSON into the standalone runtime. Arbitrary task implementation source is neither embedded as executable code nor executed during export.
- Unsupported control flow, custom implementations, unresolved actions, incomplete action metadata, URL discontinuities, and missing final assertions are rejected.
- The runtime retains explicit URL/control checks, private/form boundaries, single-window/top-frame checks, sandbox verification, runtime environment input references, bounded execution, and cleanup. Repair remains regeneration of a separate artifact.

### Remaining limitations
- **The normal HTTP route supports saved explicit `params.replay` data.** It does not supply recorded manifests to `recorded_steps()`; recording-only workflows fail explicitly. This remains a supported-input limitation, not a silent omission.
- New negative runtime tests exercise rejection handling for private boundaries, changed identity, frames/windows, and disabled sandbox. Their fake driver still does not validate the actual boundary JavaScript against browser DOM fixtures.
- The UI tests mock React hooks; they do not establish real React unmount/effect behavior.

**This verdict is source review only.** I inspected the corrected source and tests, made no modifications, and ran no build, tests, Selenium/Grid sessions, or Airflow checks. Execution evidence remains with the separate validation work.