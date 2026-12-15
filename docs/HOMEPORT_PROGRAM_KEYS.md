# Actual program-key audit: one repeated polar curtain found

This diagnostic recorded real linked program sources during the ordinary
opening and the marked wide, high-quality homeport camera poses. It
compares full vertex/fragment source equality. It ignores only the
debug-only `SHADER_NAME` definition where that token has no other reference
in the shader. Uniform differences or feature macros are not assumed
interchangeable. Source text itself is not saved in the trace.

At `6b8d77a212aed550f7e127bca7e52787e93baa7cdfa143a6c53bbfc4984330cd`,
the browser created 120 programs and used 78. There was exactly one
byte-identical source pair among used programs. A curtain for the
`imp-ecum` world was first drawn at opening, released out of range,
and another program with exactly the same source was linked at the shield.
Of the 19 first-use programs at the shield, the other 18 had no safe
deduplication by source equality in this audit.

Candidate branch `atlas/work/homeport-aurora-reuse` at
`00aa7bf6883799ba9829b9b92018a330ba2a39df54125d6f0d8d711501422287`
keeps just that already-existing curtain hidden during the guided
approach, without changing the range or visibility rules. The verified
browser trace resumes the original object and material, with no second
plane, no disposal during the hide/reentry, and no program pair to
deduplicate. It records 119 programs and 77 first uses in total,
with 18 at the shield. Cold shield submission was 1.898 s in the
baseline trace and 1.959 s in the candidate trace; it is **not** a
multi-second hitch fix or a frame-rate claim.

Artifacts are stored in `tools/homeport-program-audit/evidence` only on
the diagnostics branch. Do not merge them into the production branch.
The two entry files are opt-in QA tools: bundle them relative to the
target checkout's `src/explore/explore-scene.js` through esbuild in ESM
mode; serve `pages` with the loopback diagnostics server and the real
Explore inline assets from the production build (extract the
`atlas-inline-assets` JSON script into `assets.json`). The candidate
entry adds lifecycle assertions and requires the candidate checkout.
`node tools/homeport-program-audit/variants.probe.mjs` separately
checks that true feature macro differences remain distinct.
