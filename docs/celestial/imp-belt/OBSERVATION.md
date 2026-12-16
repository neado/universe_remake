# 核心外缘小行星带 / Imperial Outer Belt

**One existing fictional natural target:** `deep-approach:imp-belt`,
`imperial-core`, Explore only. The authored annulus, its tilt, stock
instances and other scopes are retained. No Atlas route or extra catalog body.

The old generic flight generated path points in the world's horizontal plane
even though the rendered Imperial belt is tilted, rotates and has a very thin
occupied layer. On the old actual guide flight, nine native camera samples
read through the rendered belt transform were above its entire rock layer,
with no rock center projected inside the viewport within 120 game units;
the forward ray never intersected the occupied annulus in an 800-game-unit
test. This does not mean the old flight never showed any distant fragments.
The repair transforms local survey waypoints through the live belt matrix,
aims at the occupied annulus, and deliberately stays above the entire rock
envelope rather than colliding with it. The survey sector is away from the
foreground city-world occlusion in the rejection build; diagnostics check
signed clearance from both belt meshes and nearby authored body spheres.
The same procedural fragment group
shows perspective layering at a low angle and more separation from overhead.

G opens the real catalog; choose the existing target. The wide, edge, overhead
and close presets follow the same rendered rock scene. The lower size filter
keeps all shown coarse rocks in exactly the same positions while simply not
drawing a class of small fragments. This is a conceptual comparison of
projection and detectability, **not** tomography, actual count, AU spacing,
physical size, orbital reconstruction, or a measured size distribution.
The nearby cluster/scale are fictional. Quiet framing hides auxiliary HUD
and the ship and has a real restore control. Escape/explicit take-over return
to normal chase (the retained normal guide may already be open).

**Observed analogues, not texture sources or claims of reproduction:**
- [NASA/JPL Dawn mission FAQ about main-belt spacing and
  distributions](https://science.nasa.gov/mission/dawn/faq/): real main-belt
  objects are not closely packed or uniformly placed; there are large separations.
- [NASA Dawn science at Vesta](https://science.nasa.gov/mission/dawn/science/vesta/)
  and [Dawn close-range Vesta imaging](https://science.nasa.gov/resource/dawn-mission-to-vesta-10th-anniversary/):
  fractured terrain, ancient impact basins and debris are actual analogues
  motivating textured irregular bodies. None of the authored rocks depicts
  Vesta by name or exact morphology. No external bitmap or audio imported.

All geometry is generated at runtime from fixed small arrays and native instancing.
The diagnostic returns actual current browser camera/rock projections in synthetic
game coordinates for QA; nothing calls it to change camera or world state.
