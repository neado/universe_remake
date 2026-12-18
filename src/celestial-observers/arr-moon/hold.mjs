// Unchanged, explicitly paused game view: leave the live renderer's last frame on
// its canvas. Mode/phase/resize/quality/focus changes redraw; a periodic redraw
// recovers the surface after compositor invalidation. Never render a cached image.
export function drawHeldArrMoonFrame(scene){
 const hold=scene.nativeObservationHold,d=scene.wonderDive;
 if(!hold||!d?.active||hold.dive!==d||!d.paused||d.bodyId!=='arr-moon'||d.systemId!=='arrakis-dune'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
 if(hold.arrMoonSettledPhase!==d.u){hold.arrMoonSettledPhase=d.u;hold.arrMoonStamp=null;return false;}
 const elapsed=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=elapsed;
 const globe=scene.wonderMeshes.find(x=>x.spec.id==='arr-moon')?.mesh?.userData?.planetBody,rev=globe?.userData?.arrMoonRevision;
 const canvas=scene.renderer.domElement,t=performance.now(),stamp=[rev?.change,canvas.width,canvas.height,scene.qualityMode,scene.camera.fov,canvas.ownerDocument?.visibilityState,canvas.ownerDocument?.hasFocus?.()].join(':');
 if(hold.arrMoonStamp!==stamp||t-(hold.arrMoonRedraw??0)>900){hold.arrMoonStamp=stamp;hold.arrMoonRedraw=t;return scene.renderSnapshotFrame();}
 return true;
}
