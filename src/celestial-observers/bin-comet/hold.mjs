// The stock exposure hold parks the camera but does not park ship/particle
// animation. On this route only, render unchanged scene state while holding
// a particular phase. A slider change renders one new ordinary simulation
// frame first. No stored image or substitute renderer is used.
export function drawHeldCometFrame(scene) {
  const hold=scene.nativeObservationHold,d=scene.wonderDive;
  if(!hold||!d?.active||hold.dive!==d||!d.paused||d.bodyId!=='bin-comet'||
     d.systemId!=='cygnus-binary'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
  if(hold.binCometSettledPhase!==d.u){hold.binCometSettledPhase=d.u;return false;}
  const elapsed=scene.clock.elapsedTime;
  scene.clock.getDelta();
  scene.clock.elapsedTime=elapsed; // discard paused wall time; avoid a step on resume
  return scene.renderSnapshotFrame();
}
