import {spine} from './terrain.mjs';
// A driver can scrub this fixed survey or fly it end-to-end. Both mechanical
// modes use the identical world path. No crop, screen texture or orbiting HUD.
export function fractureTrack(T,group,r,u){
 const F=new T.Vector3(-1920,26,-880).normalize(),R=F.clone().cross(new T.Vector3(0,1,0)).normalize(),U=R.clone().cross(F).normalize(),C=group.getWorldPosition(new T.Vector3());
 const vec=(lon,lat)=>F.clone().multiplyScalar(Math.cos(lon)*Math.cos(lat)).addScaledVector(R,Math.sin(lon)*Math.cos(lat)).addScaledVector(U,Math.sin(lat));
 const t=clamp(u), arc=.37+1.03*t, cameraArc=arc-.25;
 const height=3.68*(1-t)**5+.147+.95*t**4;
 const shelf=spine(cameraArc)+.11+.23*(1-t);
 const surf=vec(cameraArc,shelf), camWorld=C.clone().addScaledVector(surf,r*(1+height));
 const ground=vec(arc,spine(arc)+.012);
 const far=Math.min(.74,Math.max(0,(height-.52)*.33));
 const lookWorld=C.clone().addScaledVector(ground,r*(1-far));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const up=U.clone().lerp(surf,.68).normalize(),side=fwdWorld.clone().cross(up).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,Math.min(29,height*r*.42+9)).addScaledVector(side,-4.8).addScaledVector(camUpWorld,-2.8);
 const sr=shipWorld.clone().sub(C);if(sr.length()<r*1.05)shipWorld.copy(C).addScaledVector(sr.normalize(),r*1.05);
 return {packLead:true,camWorld,lookWorld,fwdWorld,camUpWorld,shipWorld,bank:.018*Math.sin(u*6.28),fov:44,thrustBoost:.12};
}
const clamp=x=>Math.min(1,Math.max(0,x));
