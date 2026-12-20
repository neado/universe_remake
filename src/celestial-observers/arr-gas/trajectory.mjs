import * as T from 'three';
// Geographic meridian fixed to the nominal Arrakis star-facing hemisphere,
// not re-aimed toward an individual camera or a new sun at each exposure.
export function axes(group){
 const pole=new T.Vector3(0,1,0),eq=group.userData?.planetBody?.parent;
 if(eq){eq.updateWorldMatrix(true,false);pole.transformDirection(eq.matrixWorld);}
 const ref=new T.Vector3(-2280,-26,1420).normalize(),front=ref.clone().addScaledVector(pole,-pole.dot(ref)).normalize();
 return {pole,front,east:pole.clone().cross(front).normalize()};
}
export function stormSurvey(group,r,u){
 const {pole,front,east}=axes(group),C=group.getWorldPosition(new T.Vector3());
 const t=Math.max(0,Math.min(1,u)),h=4*(1-t)**3+.48+.52*t**5;
 const norm=(lon,lat)=>front.clone().multiplyScalar(Math.cos(lon)*Math.cos(lat)).addScaledVector(east,Math.sin(lon)*Math.cos(lat)).addScaledVector(pole,Math.sin(lat)).normalize();
 const surface=norm(-.26+.55*t,.46+.21*(1-t)+.08*Math.cos(3*t));
 const aim=norm(.31+.19*t,.275+.023*Math.sin(t*3.14));
 const camWorld=C.clone().addScaledVector(surface,r*(1+h)),lookWorld=C.clone().addScaledVector(aim,r*(.74+.26*Math.min(1,1.8*t)));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),side=fwdWorld.clone().cross(pole).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,Math.min(19,h*r*.35)).addScaledVector(side,-3.2).addScaledVector(camUpWorld,-1.65);
 return {arrGasSurvey:true,camWorld,lookWorld,fwdWorld,camUpWorld,shipWorld,thrustBoost:.10,bank:.015*Math.sin(3*t),fov:43};
}
