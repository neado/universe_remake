# Olympus Frost Moon · the bent terraces

`imperial-core / imp-gas / imp-gas-moon` is one authored fictional natural
satellite and has only an Explore deep-approach route. In Explore, open the
guide with **G**, select **奥林匹斯冰霜卫星**, and let the moving native approach
enter from outside the moon. The observation controls can pin a genuine
camera view or continue the native fly-through. **Esc** or **接管** returns
to chase flight; **G** reopens the guide.

The modeled broad angled terrace belts meet an older-looking cratered
substrate; material and true three-dimensional relief are separable. On a
pinned camera, use **自然光 → 仅地形明暗 → 仅反照率**. The first combines the
actual modeled scene star direction with the authored albedo. The second
sets a spatially constant reflectance colour while keeping the same relief
and light; the third displays unlit reflectance alone. Neither diagnostic
changes the moon geometry or maps a real world. A light stripe can come from
position relative to the light or a material difference, not necessarily
either one independently. Clear framing hides the controls and craft,
preserving the actual stage view; there is no second globe in a modal.

## Observational analogues and limits

- [NASA/JPL: Miranda “Chevron” Grooves, Voyager 2 PIA00038](https://science.nasa.gov/photojournal/miranda-chevron-grooves/).
  The image resolves angled bright/dark grooves among different terrains,
  with scarps and impact craters. The spacecraft observed Miranda, not this
  authored Olympus moon.
- [NASA/JPL: Miranda Banded Scarps, Voyager 2 PIA02218](https://science.nasa.gov/photojournal/miranda-2/).
  Close imaging shows scarps and a graben at a banded boundary. The contrast
  motivates layered relief and comparison of albedo; textures and geometry
  here are original procedural work, not scanned topography or images.

This experience does not imply detected active plumes, material
identifications, an internal ocean, absolute ages, or a uniquely inferred
formation mechanism. Remove the previous generic ice entry's unrelated
plume art and look description only for this exact moon. Its separate
manual sky guide retains real checkpoints as a terrain pass, with no generic
vent overlays; that pass is not claimed as a second accepted route. Nothing changes
the parent orbit/body or an unrelated ice body; the approach scales and
geographic orientation are staged for readability, not measured ephemerides.

```sh
node --test tools/celestial-tests/imp-gas-moon/olympus.test.mjs
npm run build:explore
```
