# Cygnus d · 双向环影对照

`cygnus-d` is an authored **fictional** gas giant. Its only acceptance route is
`atlas-orbit:cygnus-d`, in the Atlas `cygnus-binary` system. Explore's
`bin-icegiant` is a distinct authored body, not an alias. Neither that body,
the binary core nor the two `cygd-*` companions receives these controls.

The four in-orbit controls separate two effects the native scene already
draws. **行星投环** keeps the giant's obstruction of light reaching the ring
disk and nearby simulated particles; the cloud shading due to rings is
removed. **星环投云** keeps the projection of ring opacity onto the cloud tops
but bypasses the planet-to-ring shadow. **关闭投影** keeps both receiving
surfaces, the radial ring gaps and the night hemisphere while bypassing
both cross-shadows. **原景** restores both native passes exactly. The single
main-light direction and its existing procedural brightness, wind and ring
bands are model choices, not a measured two-star radiation field.

Real Saturn establishes the geometry only. Cassini's wide-angle observation
[Shadow and Ringshine (PIA12590)](https://science.nasa.gov/photojournal/shadow-and-ringshine/)
shows Saturn casting a shadow across its rings. Cassini's narrow-angle
[Rings and Shadows (PIA05394)](https://science.nasa.gov/photojournal/rings-and-shadows/)
shows ring shadows crossing Saturn's cloud tops. NASA/JPL/Space Science
Institute. Neither image measures or depicts fictional Cygnus d. The comparison
does not reproduce Cassini wavelengths, exposure, opacity, or ring composition.

No extra render pass, geometry, texture, or global lighting is created by the
instrument. Leaving near orbit clears the setting; entering again starts in
the original visual state. On a compact screen, collapse the flight mission
card to reveal the observations without overlapping it. Gas giant descent
remains unavailable.
