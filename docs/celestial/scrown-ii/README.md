# Sanctum II · polar frost margin

**Fictional** catalog ice moon `scrown-ii`, parent `sanctum-crown` in Elysian
Sanctum. This is not Sanctum I, Echo I, or the real Triton experience.

A broad, uneven pearl-white polar apron sits on a colder slate ice floor.
Buried depressions and lobate plains remain recognisable under the selectable
frost coating. The camera can remain fixed while comparing wider and narrower
coverage or hiding the coating to inspect the very same substrate. Use the
rim lens and poleward lens for different geographic views, **V** for the
native chase camera, and **U** to clear the HUD. Real **G → system → G →
Sanctum II** enters the feature; **X** restores the correct moon and parent.

The in-game `霜缘覆盖实验` uses a north-polar contour, not an altitude or
spectrum map. Nominal latitude is an explicit parameter. Perturbing its
longitude with the same bounded periodic outline used by the globe yields a
hemispheric scalloped shape. Area equals the mean, over sampled longitudes,
of `(1 - sin(local margin latitude)) / 2`, counted on the **entire unit
sphere**. The soft optical boundary covers a finite transition; it is not
included in this contour area. Neither the area nor the visible bright
fraction is a mass, seasonal timescale, sublimation or transport prediction.

## Primary observations used as analogues

- [NASA/JPL, Voyager 2 · Triton's Southern Hemisphere](https://science.nasa.gov/photojournal/tritons-southern-hemisphere/):
  the polar projection resolved an irregular scalloped margin and a
  bright fringe on a **different, real** moon. The morphology motivates the
  authored frost apron, not its composition or history.
- [NASA/JPL, Voyager 2 · The Limb of Triton](https://science.nasa.gov/resource/the-limb-of-triton/):
  natural-colour imaging shows a contrasting coating against the darker crust;
  interpretation as a seasonal frost is explicitly separate from the image.

No visually similar patch implies confirmed nitrogen, methane, an
atmosphere, an active vent, or an ocean at Sanctum II. Terrain, texture and
staging are original procedural art; no source images are embedded.
The parent is retained as gameplay context, not a scale or orbit solution.

```sh
node --test tools/celestial-tests/scrown-ii/frost.test.mjs
```
