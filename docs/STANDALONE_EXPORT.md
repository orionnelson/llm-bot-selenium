# Standalone Selenium export

In the editable DAG inspector, **Export Python DAG** now downloads one runnable
`workflow_dag.py`, not the inert canonical definition. Save and review the exact
canonical DAG first. No executor, model or browser session is started by export.
The canonical definition, layout and JSON bundle remain separately exportable.

The read-only `/api/dag/export` route requires the saved revision (`If-Match`),
uses the operator's existing `SRE_BROWSER_URLS` allowlist, and embeds the existing
`triage/standalone_runtime.py` as source. The resulting file does **not** import
`triage` or contact Studio. An unavailable backend or unsupported workflow produces
a visible error, never a misleading inert Python fallback. A recording preview or
unsaved draft cannot silently export an unrelated saved workflow.

## Portable dependencies and invocation

- Python 3.10+ and Selenium 4 (`python -m pip install selenium`).
- A separately configured, consented Edge or Chrome Selenium Grid/browser.
- Network access from that browser to the exact approved synthetic fixture URLs.
- Only the exported file is needed, including when run from a clean directory:

```sh
python -I workflow_dag.py --check
SELENIUM_GRID_URL=http://your-grid:4444 python -I workflow_dag.py --browser edge
```

The runtime verifies a fresh session, browser identity, browser sandbox by default,
explicit URL transitions and unique annotated controls. Container isolation is an
existing explicit operator configuration (`SELENIUM_ISOLATION_MODE=container`),
not automatically enabled by export. Time/action/task bounds and SIGINT/SIGTERM
cancellation are retained. Only the created session is closed in `finally`.

## Supported contract and fail-closed boundaries

Saved serial `application` tasks need explicit reviewed
`params.replay = {version: "sre-replay-task/v1", synthetic: true, steps: [...]}`.
Each step includes `op`, `pre_url`, `post_url` and the explicit
`wait: {kind: "ready_region", timeout: 10}`. Supported operations are navigation,
clicks with exact annotated ID/tag/href, non-sensitive synthetic input by named
environment reference, visible waits and exact visible-text assertions. The
runtime uses real `data-sre-action` / `data-sre-result` locators in a unique
`data-sre-observe` region. Click/input controls must be annotated safe. Inputs
must be synthetic text controls, not private fields or form submission.

No recorded action, locator, wait or dependency is inferred from prompt text or
partial Python snippets. Branches, loops, parallelism, semantic shortcuts,
frame/window transitions, snippets, retries and arbitrary custom source are not
supported by this existing runtime and are explicitly rejected. Top-level,
single-window context is checked throughout replay. Prompt-only/public recording
evidence is not a complete deterministic replay trace. Existing separately
reviewed capture-to-artifact APIs retain their original validation; the normal
DAG export route accepts only explicit saved replay data.

Inputs such as `SRE_REPLAY_INPUT_SAMPLE` are resolved only at execution. Exported
source includes the reference name, never its value. Credential entry, cookies,
private recordings and raw credential literals are unsupported; do not place
them into replay data. Grid configuration is supplied at runtime, without
embedded credentials.

Missing, ambiguous, changed or unapproved elements fail visibly with task/step
diagnostics and a nonzero exit. There is no model callback or self-healing.
Recovery is a separate human-reviewed canonical edit and **new export**. Keep
the original artifact immutable; never patch it silently during replay.
