# Homeport sector batching: renderer A/B

**Do not merge the 15° change as a performance improvement based on this test.**
The full WebGL city panorama does submit fewer triangles, but the berth's
warm submission time worsened in both viewports. The large first renders
also persist where none of the city geometry changed.

## Reproduce

On the `atlas/work/homeport-hitch` candidate checkout, save the untouched
`orbital-port-city.js` at commit `9c0107c002c54f2197598c7d5185bbbc66f9039fe1e41ee38a0830b5ef87371e`
to a separate file. Run `npm run build:explore` followed by
`node tools/homeport-ab/build.mjs PATH_TO_UNTOUCHED_CITY_FILE`. The builder
pins both city blob hashes; the two independent bundles use identical real
ring and carrier assets. Serve the generated `homeport-ab` folder using
`node homeport-ab/server.cjs` on local loopback port 4173. Open it in Chrome and
select “开始四组配对”. The harness never connects to the live site and uses
an in-memory ledger. Run `node tools/homeport-ab/report.mjs` for the saved result.

Cloud Chrome ANGLE/AMD, `high`, DPR 1. Viewports 896×504 and 504×896:
equal pixel counts. Wide runs before→after and narrow after→before, each
in a separate WebGL context. A sample freezes the original production
approach at the same pose (including FOV). The “cold” value is the first
render of that pose in its case, not a cleared driver cache. Each pose
has four repeat renders after that. The “warm” value below is their
median submission + `gl.finish` response, **not** GPU frame duration.
A GPU timer was advertised but provided no trustworthy result.
The browser frame callback intervals fluctuated, so not hardware FPS.

| View · phase | Whole-scene triangles before → after | Draws before → after | Cold ms | Warm median ms |
| --- | ---: | ---: | ---: | ---: |
| Wide · district | 3,138,496 → 2,398,646 | 240 → 262 | 281.2 → 500.7 | 8.6 → 10.6 |
| Wide · berth | 3,047,394 → 2,336,268 | 157 → 195 | 8.5 → 11.8 | 5.15 → 7.2 |
| Narrow · district | 3,138,528 → 2,420,918 | 241 → 267 | 331.0 → 341.4 | 22.8 → 11.6 |
| Narrow · berth | 3,044,714 → 2,362,116 | 154 → 200 | 7.6 → 16.5 | 5.9 → 10.9 |

At the outer and shield positions, calls and triangles stayed identical
within each A/B pair, while first renders ranged from ~2.1 to ~3.8 s.
No-render update medians were 0.2–1.2 ms. Those points are evidence to
measure loading, shader/program readiness, and frame presentation separately;
they do not identify which one caused every stall. These samples do not
establish a Windows/mobile-device result, full route time or p95.

Raw and summarized data plus the build manifest are in
`tools/homeport-ab/evidence/`.
