// Never cache pixels. For an unchanged parked game scene, keep the existing
// compositor surface and skip a duplicate GPU draw. Any mode/camera/resize
// or WebGL restoration invalidates the frame; ordinary flight stays live.
const contexts=new WeakMap();
export function drawHeldCometFrame(scene){
 const h=scene.nativeObservationHold,d=scene.wonderDive;
 if(!h||!d?.active||h.dive!==d||!d.paused||d.bodyId!=='bin-comet'||d.systemId!=='cygnus-binary'||scene.currentSystemId!==d.systemId||scene.warpState!=='idle')return false;
 if(h.binCometSettledPhase!==d.u){h.binCometSettledPhase=d.u;h.binKey=null;return false;}
 const t=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=t;
 const epoch=scene.wonderMeshes?.find(x=>x.spec?.id===d.bodyId)?.mesh?.userData?.binDustEpoch??0,el=scene.renderer?.domElement,c=scene.camera;
 let generation=0;if(el){if(!contexts.has(el)){contexts.set(el,0);el.addEventListener('webglcontextrestored',()=>contexts.set(el,contexts.get(el)+1));}generation=contexts.get(el);}
 const key=[epoch,generation,el?.width,el?.height,scene.qualityMode,c?.aspect,c?.fov,...(c?.position?.toArray()??[]),...(c?.quaternion?.toArray()??[])].join(',');
 if(h.binKey!==key){h.binKey=key;return scene.renderSnapshotFrame();}return true;
}
