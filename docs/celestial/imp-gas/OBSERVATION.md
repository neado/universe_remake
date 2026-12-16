# Olympus: tracking neighbouring jets

Exact fictional route: `imperial-core / imp-gas`, `deep-approach:imp-gas`.
Olympus is the authored **fictional natural ringed gas giant**. No model,
camera, ring, lighting or launcher changes are applied to the separate
`imp-gas-moon` route.

- **Observation:** [JunoCam / Tracking Clouds on Jupiter](https://science.nasa.gov/photojournal/tracking-clouds-on-jupiter/)
  tracks clouds between images to infer wind direction. [Cassini / Jupiter’s
  Jet Streams](https://science.nasa.gov/svs/jupiters-jet-streams/) compares
  moving features within a jet; [Hubble global Jupiter map](https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/)
  documents alternating bands and white oval vortices. These are actual
  observations of Jupiter, not observations of the fictional planet.
- **Model:** the whole oblate planet and its authored rings render in the
  game’s native scene. A reference meridian and two synthetic tracers sit
  directly on the cloud material at distinct fixed latitudes. Change the
  unitless phase: the sampled cloud field and markers follow a signed
  zonal offset by latitude. In the control case, both bands use one
  common angular shift. This illustrates an optical comparison, not an
  inversion of winds at different depths, turbulence evolution, chemical
  composition, a calibrated model angular rate, or a measured rotation.
- **Art:** cloud patterns, individual elongated vortices, tints, exposure
  and geometric scale are deliberately authored. No spacecraft photo is
  used as texture. The model angular offsets are enlarged for readability;
  the phase has no preset number of seconds. Stock native rings still
  provide context; the science is atmospheric shear, not a ring claim.

From Explore press G, choose Olympus, and let the native ship/camera move.
Pause at the same tracking view, turn the markers on and compare `基准`,
`推进`, then `整层同向`. Esc or the takeover control restores ordinary
chase navigation. Use G to re-enter and verify the exact planet's defaults.
Checks are in `tools/celestial-tests/imp-gas/olympus.test.mjs`. Screenshots
are the desktop software-rendered full viewport, not evidence of mobile FPS.
