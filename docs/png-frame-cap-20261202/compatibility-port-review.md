**No concrete P1/P2 blocker in the bounded compatibility delta as described.** Restoring the owner’s aggregate guard alongside removing the per-PNG cap addresses the legacy branch’s missing active recording byte limit.

- The exact owner `write_frame()` retains the 96-frame limit and caps frame writes against **128 MiB minus 16 MiB reserved for manifests**, counting existing folder contents.
- The added constants, `StorageFull(OSError)`, and `folder_bytes()` supply that writer’s dependencies without requiring a broader backend port.
- Type/header/minimum-length/dimension checks and exclusive private writes with flush/fsync remain intact. The previously discussed unchanged 10 MiB HTTP asset limit accommodates normal viewport PNGs.

**Verification status:** This conclusion relies on your stated delta and asserted writer AST match; I did not independently inspect or execute the latest port. The **272-test feature suite is pending**. The earlier **266-test run is baseline-only**, not feature coverage. Keep the **two owner-related baseline failures** reported separately; neither resolution nor attribution to this port is established here.