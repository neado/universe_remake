# Echo I · ice-ridge traverse

Echo I (`smirror-i`) is a fictional natural satellite of Sanctum Mirror
in the Elysian Sanctum catalog, not the parent world or its ocean/glint
experiment. Enter the system with **G**, then **G → Echo I** in the main Atlas.
The controls act on the native moon and camera optics, not a second globe.
**U** hides gameplay overlays for a clean view, **V** uses the native pilot/chase
camera, and **X** preserves the selected moon and correct parent on return.

- **Wide** keeps Echo I foremost and its parent separate in the distance.
- **A** follows two sinuous crests and their shaded central trough. **B**
  inspects younger crests that interrupt older transverse ice lineae. The
  same surface drives the vertex heights, lighting normals, and sampled chart.
- **East / west** put an explicit comparison light 9° above the *model
  reference section*, from opposite azimuths. It is not the current stellar
  ephemeris. This reverses geometric shadows without moving the model or
  swapping the terrain. **Albedo** decouples source brightness from relief.
- **Ice-ridge profile** opens the labeled in-game chart; optional albedo
  overlay uses its own scale. Axes are model fractions (relative elevation /
  model radius and local horizontal sampling coordinate). Neither the plot nor
  the exaggerated relief supplies a measured height, absolute age, material
  identification, or evidence of an underground ocean. Echo I has no measured data.

## Observation analogues

- [NASA/JPL/Arizona State University, Galileo SSI: 3D View of Double Ridges
  on Europa](https://science.nasa.gov/science-research/3d-view-of-double-ridges-on-europa/):
  the reported ridge pair with an intervening trough crosses older plains and
  a darker wedge. It motivates the cross-cutting *morphology* and relative
  sequence, not a claim that Echo I formed like Europa or shares its chemistry.
- [NASA/JPL-Caltech/Space Science Institute, Cassini: Frozen
  Fractures](https://science.nasa.gov/photojournal/frozen-fractures/):
  Cassini's flyby shows parallel ridges and furrows in Enceladus' Samarkand
  Sulci, a second guide to contrasting sculpted crust with smoother plains.

All textures and staging are generated locally. Parent spacing and apparent
sizes serve the gameplay camera, not an orbit solution. No NASA imagery is
reused in the rendering. A plain Node run exercises identity negatives,
both relief cross-sections, exact mirrored lighting, view framing, and cleanup:

```sh
node --test tools/celestial-tests/smirror-i/echo.test.mjs
```
