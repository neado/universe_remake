// Render the very same 3-D scene again at the held player pose, not a cached image.
// Align with Explore/kep-icegiant's exact-pose semantics for this route alone.
export function drawHeldVela(scene){
 const d=scene.wonderDive,h=scene.nativeObservationHold;
 if(!d?.active||!d.paused||d.bodyId!=='vela-lava'||d.systemId!=='vela-pulsar'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle'||h?.dive!==d)return false;
 if(h.velaLavaPhase!==d.u){h.velaLavaPhase=d.u;return false;}
 const elapsed=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=elapsed;
 return scene.renderSnapshotFrame();
}
