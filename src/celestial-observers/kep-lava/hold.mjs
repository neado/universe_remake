// The stock exposure hold parks the camera but does not park ship/particle
// animation. On this route only, render unchanged scene state while holding
// a particular phase. A slider change renders one new ordinary simulation
// frame first. No stored image or substitute renderer is used.
export function drawHeldLavaFrame(scene) {
  const hold=scene.nativeObservationHold,d=scene.wonderDive;
  if(!hold||!d?.active||hold.dive!==d||!d.paused||d.bodyId!=='kep-lava'||
     d.systemId!=='kepler-oceanica'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
  if(hold.lavaSettledPhase!==d.u){hold.lavaSettledPhase=d.u;return false;}
  const elapsed=scene.clock.elapsedTime;
  scene.clock.getDelta();
  scene.clock.elapsedTime=elapsed; // discard paused wall time; avoid a step on resume
  return scene.renderSnapshotFrame();
}
