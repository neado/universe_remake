// Freeze autonomous flight/rotation during paired exposures, not the renderer.
export function renderHeldVela(scene){
 const d=scene.wonderDive,h=scene.nativeObservationHold;
 if(!h||h.dive!==d||!d?.active||!d.paused||d.bodyId!=='vela-belt'||d.systemId!=='vela-pulsar'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
 if(h.velaBeltPhase!==d.u){h.velaBeltPhase=d.u;return false;}
 const t=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=t;return scene.renderSnapshotFrame();
}
