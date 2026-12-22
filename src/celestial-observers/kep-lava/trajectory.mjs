import {at,spine,U} from './terrain.mjs';
export function skylightTrack(T,group,r,u){
 const C=group.getWorldPosition(new T.Vector3()),t=Math.max(0,Math.min(1,u)),a=-.14+1.65*t;
 const altitude=2.50*(1-t)**4+.52+.72*t**4, near=a-.29;
 const surf=at(near,spine(near)+.30+.24*(1-t)),ground=at(a,spine(a));
 const camWorld=C.clone().addScaledVector(surf,r*(1+altitude));const lookWorld=C.clone().addScaledVector(ground,r*(1-Math.min(.83,Math.max(0,(altitude-.49)*.37))));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),up=U.clone().lerp(surf,.50).normalize(),side=fwdWorld.clone().cross(up).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,11.7).addScaledVector(side,-4.2).addScaledVector(camUpWorld,-2.65);
 const sr=shipWorld.clone().sub(C);if(sr.length()<r*1.08)shipWorld.copy(C).addScaledVector(sr.normalize(),r*1.08);
 return {skylightSurvey:true,camWorld,lookWorld,fwdWorld,camUpWorld,shipWorld,bank:.022*Math.sin(t*5.9),fov:49,thrustBoost:.10};
}

export const skylightMeta={id:'body:kep-lava',bodyId:'kep-lava',name:'灼壳超级水星 · 熔管天窗低空巡测',subtitle:'完整岩桥与塌陷窗 · 熔面退落露出岸阶',dur:16,fovRange:[48,66],isBodyShowcase:true};
