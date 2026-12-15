# Homeport first-use shader timing

These are isolated diagnostics at the game's high quality, not production
instrumentation and not full-route or native Windows FPS benchmarks.

At the original 16:9 route poses, Chrome/ANGLE drove the real ring, carrier and
shaders. The no-render scene update was sub-millisecond at most poses. At
3.2 s route time, 3,037.6 ms of a 3,291.6 ms first render was spent inside
50 calls to `getProgramInfoLog`. Texture calls took 127.3 ms and buffers
3.8 ms. At the shield/meso pose (14.5 s), 19 log queries occupied 2,295.1 ms
of that 2,359.0 ms frame. The longest of these queries belonged to ring
meso buildings, ring transit infrastructure and the bearing field. This is
time blocked inside WebGL calls, not direct GPU execution time.

A second round retained the same pose and toggled the shader *debug check*
only in the lab. Removing debug logs moved the blocking query to
`getProgramParameter(ACTIVE_UNIFORMS)`: the same 50 and 19 programs blocked
for 3,299.2 ms and 2,009.5 ms. The city pose got slower in that run. This
supports first-use program synchronization, not displaying the debug logs,
as the cause of the reproducible stall. Do not disable production checks.
The tested graphics context did not expose KHR_parallel_shader_compile,
so a resolved compileAsync promise is not proof that all linking is done.

## Run locally

1. Run `npm run build:explore`.
2. Run `node tools/prewarm-diagnostic/build.mjs query` to produce the
   same-viewport debug-check attribution comparison, or substitute
   `prepare` for the one-group prewarm experiment.
3. Serve `dist/prewarm-diagnostic` with its own `server.cjs` on loopback 4173
   and press the only diagnostic action. It writes raw `result.json` to
   that temporary directory. Do not publish the QA server.

The `prepare` lab compares the ordinary opening and guided route with
the same default cinematic quality, recording whole-case wait as well as
cold and warm render samples. Only its candidate requests Three's
compileAsync for the existing meso group after the outer pose. It does not
hold the route, change the scene, or create another material or texture.
The actual cloud Chromium A/B did not make the case for enabling it.
The diagnostic submitted 10 programs in 41.6 ms after the outer view. The
promise returned after 83.3 ms, but the first shield draw still had to query
the same 19 programs. Its shader submission counts dropped during that frame
(75 → 25 compile-related calls), but the query waits did not.

| Same camera, 896 × 504, high quality | Normal | Meso prewarm |
| --- | ---: | ---: |
| Ordinary first opening frame | 9.315 s | 9.096 s |
| First shield / meso frame | 4.778 s | 6.328 s |
| First district frame | 1.719 s | 1.313 s |
| First berth frame | 0.726 s | 1.067 s |
| Elapsed from harness entry (includes setup and callback waits) | 30.501 s | 31.925 s |

Wide samples retained identical route poses, calls and submitted triangles.
The harness advances between measured poses, so the elapsed value is not
time to fly the whole route and the single-pair variation does not establish
a universal slowdown. It does establish no reliable improvement in this
environment from this approach. Do not merge the prewarm. The game remains
unchanged, including debug checks. The three raw logs and tested prewarm
bundle manifest are preserved in `tools/prewarm-diagnostic/evidence`.
