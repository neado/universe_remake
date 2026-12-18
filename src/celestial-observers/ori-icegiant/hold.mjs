// The camera hold normally leaves ship particles ticking. On the one registered
// route, hold their simulation too while continuing to draw the actual scene.
export function drawHeldCloudFrame(scene) {
 const h=scene.nativeObservationHold,d=scene.wonderDive;
 if(!h||!d?.active||d!==h.dive||!d.paused||d.bodyId!=='ori-icegiant'||
 d.systemId!=='ancient-gate'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
 if(h.orionShearPhase!==d.u){h.orionShearPhase=d.u;return false;}
 const t=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=t;
 return scene.renderSnapshotFrame();
}
