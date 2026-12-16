// Vela teaser: hold the last braking composition, not the flight simulation.
// Only a user-initiated warp from the motherport can arm this camera cue.
// The existing system-intro object owns it; no timers or input listeners.
export function velaExitCue(origin, destination, elapsed, host = globalThis) {
  if (origin !== 'imperial-core' || destination !== 'vela-pulsar') return null;
  const takes = new URLSearchParams(host.location?.search).getAll('take');
  if (takes.length !== 1 || takes[0] !== 'vela') return null;
  const motion = host.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (motion?.matches) return null;
  return { until: elapsed + 2, motion };
}

// Read the same monotonic frame clock for FOV and pullback. The native
// overview keeps its full duration. Dragging, switching cameras or resuming
// manual flight cancels sysIntro, so a stale cue cannot seize the camera.
export function holdingVelaExit(intro, elapsed) {
  const cue = intro.velaExit;
  return Boolean(cue && intro.active && intro.t === 0 &&
    elapsed < cue.until && !cue.motion?.matches);
}

