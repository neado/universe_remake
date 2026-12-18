// Retained WebGL canvas during a deliberately parked exposure. No image is
// captured or substituted. Every changed mode/pose/viewport is redrawn by
// the game's real renderer; normal flight never takes this branch.
export function drawHeldWakeFrame(scene) {
 const h=scene.nativeObservationHold,d=scene.wonderDive;
 if(!h||!d?.active||h.dive!==d||!d.paused||d.bodyId!=='bet-hotjup'||d.systemId!=='betelgeuse-supergiant'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
 if(h.wakeSettledPhase!==d.u){h.wakeSettledPhase=d.u;h.wakeKey=null;return false;}
 const elapsed=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=elapsed;
 const body=h.wakeBody??=scene.wonderMeshes.find(x=>x.spec.id===d.bodyId)?.mesh,canvas=scene.renderer.domElement;
 const key=[body?.userData?.escapeWakeDrawRevision||0,canvas.width,canvas.height,scene.qualityMode,scene.camera.fov,scene.camera.aspect,globalThis.document?.visibilityState].join('/');
 const now=performance.now();
 // Allow full redraw after context restoration/resize or browser compositing
 // changes even if there was no player input. Do not keep a renderer timer.
 if(h.wakeKey!==key||!(now-h.wakeLastPaint<1800)){
  const drawn=scene.renderSnapshotFrame();if(drawn){h.wakeKey=key;h.wakeLastPaint=performance.now();}return drawn;
 }
 return true;
}
