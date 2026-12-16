# Outer-ring Shepherd: a gap is not a shadow

Exact identity: `dyson-horizon / dyson-shepherd`, native
`atlas-orbit:dyson-shepherd`. An authored **fictional natural gas giant**
within the modeled Dyson Horizon setting, not a collector, beacon,
spacecraft, ring shepherd satellite, or measured world. Its moons
`dshep-i` and `dshep-ii` keep their own separate native stages.

- Cassini's [Seeing the Difference](https://science.nasa.gov/photojournal/seeing-the-difference/)
  resolves bands where a changing background is visible through the rings.
  [Light and Dark Tricks](https://science.nasa.gov/photojournal/light-and-dark-tricks/)
  shows a planet shadow cutting across ring material on the unlit side.
  [Colwell et al., Cassini UVIS stellar occultations](https://doi.org/10.1088/0004-6256/140/6/1569)
  describes optical-depth inference and why background/instrument corrections
  matter. These are primary observations of Saturn, not the fictional giant.
- Pick the native division close view and change modeled solar azimuth. Light
  travels towards the Sun from each ring element; an intersection with the
  oblate planet removes direct light. The radial optical-depth field never
  changes under this control. A similar radial optical-depth contribution
  dims where the planet's clouds lie under the rings' transmitted light.
  Low optical depth can contain particles; a shadow is not evidence of a gap.
- Cyan-to-gold is **false color of the model optical depth** (not calibrated
  reflectance, physical thickness or a unique particle density). The
  simplified display gives normal-ray transmission `exp(-tau)`, with no
  particle-size retrieval, multiple scattering, vertical structures,
  modeled moons' shadow, or real irradiation measurement. The visible
  clouds and orbit staging are authored; they are not repainted Saturn data.

The desktop wide view, near ring arc, oblique, high-latitude, and edge-on
camera all use the real Atlas scene. The detector can collapse the controls
without swapping to a second renderer or chart. Escape restores the initial
framing, model illumination and focus. X returns to the authored catalog
planet. Simulated narrow viewport is not a physical phone or FPS measurement.

Run: `node --test tools/celestial-tests/dyson-shepherd/native.test.mjs`.
