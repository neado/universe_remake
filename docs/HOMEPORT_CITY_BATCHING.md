# Homeport city frustum batches

The scripted approach retains its 31 game-seconds, poses and default render
quality. Some of the largest static opaque micro-LOD city meshes previously
grouped instances around the ring into one draw, so one visible building could
submit the group's out-of-frame geometry. Each qualifying part now batches by
15° of azimuth. Three culls it using the union of its actual transformed bounds.
Matrices, colors, transparent passes, close architecture and traffic are unchanged.

## Reproducible check

Run `node src/explore/port-city-frustum.probe.mjs`. It builds the real city
mesh graph and uses the real route camera at a fixed 5:3 aspect plus a swept
narrow and wide camera check. It counts the city subtree's candidates for
submission after Three's mesh frustum test, not full-frame GPU time or FPS.

| Game time | Before triangles / draws | After triangles / draws |
| --- | ---: | ---: |
| 3.2 s, outer | 0 / 0 | 0 / 0 |
| 14.5 s, shield approach | 448,988 / 46 | 448,988 / 46 |
| 19–23.5 s, district samples | 2,887,380 / 70 | 2,147,530 / 92 |
| 26 s, final turn | 2,886,708 / 68 | 2,229,030 / 110 |
| 31 s, berth | 2,884,020 / 60 | 2,172,894 / 98 |

Before is the city source at `9c0107c002c54f2197598c7d5185bbbc66f9039fe1e41ee38a0830b5ef87371e`.
The optional `ATLAS_CITY_BASELINE` check imports that unmodified module placed
beside the candidate to resolve the same dependencies. It checks that all 6,976
static city mesh instance records retain their geometry, matrices and tints.

A 10° alternative dropped another ~182k triangles in the district but needed 117
draws by the berth, compared with 98. A 20° alternative needed 86 at the berth
but submitted ~161k more triangles in the district than 15°, with the same 92
district draws. Fewer triangles do not establish a faster frame; measure the
same normal-quality journey on the renderer (including narrow screens) before
merging or claiming an end-to-end improvement.
