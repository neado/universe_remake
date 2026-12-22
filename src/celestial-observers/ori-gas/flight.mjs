import * as T from 'three';
// Reversible survey around the daylight interface. The same cloud boundary remains inside the viewport on approach.
export function frontPass(spec,u,ctx){
 if(ctx?.systemId!=='ancient-gate'||spec?.id!=='ori-gas')return null;
 const group=spec.mesh,globe=group?.userData?.planetBody,light=group?.userData?.sunDir;if(!globe?.parent||!light?.isVector3)return null;
 const q=globe.parent.getWorldQuaternion(new T.Quaternion()),north=new T.Vector3(0,1,0).applyQuaternion(q),sun=light.clone().addScaledVector(north,-north.dot(light)).normalize();
 const across=new T.Vector3().crossVectors(sun,north).normalize(),c=globe.getWorldPosition(new T.Vector3()),s=Math.sin(Math.PI*u),r=spec.radius;
 const a=-.65+.67*u,lat=.24+.13*s;const ray=sun.clone().multiplyScalar(Math.cos(a)*Math.cos(lat)).addScaledVector(across,Math.sin(a)*Math.cos(lat)).addScaledVector(north,Math.sin(lat));
 const front=sun.clone().multiplyScalar(.86).addScaledVector(across,-.29).addScaledVector(north,.29);
 const camWorld=c.clone().addScaledVector(ray,(4.85-2.98*s*s)*r);
 const lookWorld=c.clone().addScaledVector(front,r*(.19+.57*s*s));
 const forward=lookWorld.clone().sub(camWorld).normalize();return {camWorld,lookWorld,shipWorld:camWorld.clone().addScaledVector(forward,-1.45*r).addScaledVector(across,-.32*r),fwdWorld:forward,camUpWorld:north,fov:43,bank:0,thrustBoost:.45,oriGasFront:true};
}
// Fixed camera is a genuinely static render. Only dirty epochs, phase, display/camera changes redraw;
// no texture/material allocation on mode buttons. A normal moving frame always goes through the full renderer.
export function heldFront(scene){
 const h=scene.nativeObservationHold,d=scene.wonderDive;if(!h||h.dive!==d||!d?.active||!d.paused||d.bodyId!=='ori-gas'||d.systemId!=='ancient-gate'||d.systemId!==scene.currentSystemId||scene.warpState!=='idle')return false;
 if(h.oriGasPhase!==d.u){h.oriGasPhase=d.u;h.oriGasKey=null;return false;}
 const mat=scene.wonderMeshes.find(i=>i.spec.id===d.bodyId)?.mesh?.userData?.planetBody?.material;
 if(!mat?.uniforms?.deck)return false;
 const t=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=t;
 const pixels=scene.renderer.domElement,cam=scene.camera,k=[d.u,mat.uniforms.epoch.value,mat.uniforms.deck.value.version,pixels.width,pixels.height,cam.aspect,cam.zoom,cam.fov,scene.renderer.toneMappingExposure,scene.qualityMode].join('|');
 if(k!==h.oriGasKey){h.oriGasKey=k;return scene.renderSnapshotFrame()}return true;
}
