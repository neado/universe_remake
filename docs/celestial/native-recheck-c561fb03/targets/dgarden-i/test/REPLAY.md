# Replay support (not a release receipt)

Use a separate copy of this evidence directory. Keep the originals intact. The replay owner must provide a local Chromium executable with ANGLE/SwiftShader, Node 24, the pinned npm test dependencies (see adjacent lockfile), and the authorized exclusive renderer window. The harness intentionally refuses to run if source/spec/build identity does not match. An independent manual run on the same pair also satisfies the replay procedure when properly recorded. If testing on hardware rather than this Linux software renderer, reproduce gameplay and comparisons without assuming bit-identical pixels.

From the root of the exact source checkout, set the following environment variables:
- `ATLAS_PRODUCTS`: absolute path to this disposable evidence copy (directory holding both products).
- `ATLAS_SOURCE_RECEIPT`: absolute path to its `test/source-receipt.json`; verify it against the pinned checkout.
- `ATLAS_SOURCE_COMMIT`: source SHA-256 in `test/freeze.json`.
- `ATLAS_BROWSER`: absolute path to the authorized Chromium executable.
- `ATLAS_TEST_PACKAGE`: absolute path to this copy's `test/package.json` with its dependencies installed alongside.
- After acquiring the exclusive window, `ATLAS_OUTER_EXCLUSIVE=cloud-sampled:<build>` and `ATLAS_NATIVE_GPU=exclusive:<build>` (replace `<build>` with the build in `test/freeze.json`).

Run `node <evidence-copy>/test/capture.cjs coordinator-replay dgarden-i` (fresh nonexistent name). Report output goes into `test/coordinator-replay/`. Once the run has closed, `node <evidence-copy>/test/pack.cjs coordinator-replay` checks measurements and writes its separate manifest and sheet. The official checker is also available in the source checkout and in this evidence package. Keep the new independent runtime report separate from this first-pass package.
