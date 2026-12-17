// Ordinary native flight pass on the moon-facing flank of a survey craft.
// This computes actual ship + camera positions for the existing flight driver.
// It creates no viewport or mesh and never overrides a manual driving camera.
import * as T from 'three';
import {HERO} from './terrain.mjs';
const axis=new T.Vector3(...HERO), east=new T.Vector3(0,1,0).cross(axis).normalize(), north=axis.clone().cross(east).normalize();
export function basinPass(spec,uRaw,ctx){
 if(ctx?.systemId!=='ancient-gate'||spec?.id!=='ori-moon')return null;
 const moon=spec.mesh?.userData?.planetBody,r=spec.radius;
 if(!moon?.isMesh||!(r>0))return null;
 const u=Math.max(0,Math.min(1,uRaw)),ang=-.77+1.94*u,q=moon.getWorldQuaternion(new T.Quaternion()),c=moon.getWorldPosition(new T.Vector3());
 const radial=axis.clone().multiplyScalar(Math.cos(ang)).addScaledVector(east,Math.sin(ang)).addScaledVector(north,.19-.32*u).normalize().applyQuaternion(q);
 const tangent=east.clone().multiplyScalar(Math.cos(ang)).addScaledVector(axis,-Math.sin(ang)).applyQuaternion(q);
 const sky=north.clone().applyQuaternion(q),distance=(3.00+1.95*(1-Math.sin(Math.PI*u)**1.3))*r;
 const camWorld=c.clone().addScaledVector(radial,distance);
 // Camera is fixed to the side of the moving survey craft; hull stays out of this science viewport.
 const shipWorld=camWorld.clone().addScaledVector(radial,1.65*r).addScaledVector(tangent,-.4*r);
 return {shipWorld,camWorld,fwdWorld:tangent,lookWorld:c.clone().addScaledVector(sky,r*(.10+.06*Math.cos(2*Math.PI*u))),camUpWorld:sky,fov:44,bank:0,thrustBoost:.53,basinPass:true};
}
