// Optical camera on a moving virtual survey craft. A frame hook, never a
// secondary canvas: the normal Explore renderer draws the existing scene.
import * as T from 'three';
import {HERO} from './terrain.mjs';
const principal=new T.Vector3(...HERO),up=new T.Vector3(0,1,0),east=new T.Vector3().crossVectors(up,principal).normalize();
const north=new T.Vector3().crossVectors(principal,east).normalize();
export function surveyOptics(host,moon,radius){
 let last=null;
 if(!host?.camera?.isPerspectiveCamera||host.nativeFlightView)return {read:()=>null,dispose(){}};
 function frame(){
  const d=host.wonderDive,c=host.camera;
  if(host.nativeObservationHold?.dive!==d||!d?.paused){last=null;return null;}
  if(!d?.active||d.bodyId!=='ori-moon'||d.systemId!=='ancient-gate'||host.currentSystemId!=='ancient-gate')return null;
  const phase=Math.max(0,Math.min(1,d.u)),q=moon.getWorldQuaternion(new T.Quaternion()),center=moon.getWorldPosition(new T.Vector3());
  const angle=-1.15+2.66*phase;
  const radial=principal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(east,Math.sin(angle)).addScaledVector(north,.18*Math.cos(3.7*phase)).normalize().applyQuaternion(q);
  const distance=2.96+2.8*(1-Math.sin(Math.PI*phase)**1.65); // in units of moon radius
  const aim=center.clone().addScaledVector(north.clone().applyQuaternion(q),.065*radius*Math.sin(2*Math.PI*phase));
  const pos=c.position.clone(),rot=c.quaternion.clone(),U=c.up.clone(),fov=c.fov,ship=host.shipGroup,shipVis=ship?.visible;
  c.position.copy(center).addScaledVector(radial,radius*distance);c.up.copy(north).applyQuaternion(q);c.lookAt(aim);c.fov=39;c.updateProjectionMatrix();c.updateMatrixWorld();
  // The external survey camera remains a first-person optical head during its exposure.
  if(ship)ship.visible=false;
  last={phase:+phase.toFixed(5),rangeR:+distance.toFixed(4),center:center.toArray().map(v=>+v.toFixed(5)),pose:[...c.position.toArray(),...c.quaternion.toArray(),c.fov].map(v=>+v.toFixed(6))};
  return ()=>{c.position.copy(pos);c.quaternion.copy(rot);c.up.copy(U);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld();if(ship)ship.visible=shipVis};
 }
 host.nativeFlightView=frame;
 return {read:()=>last,dispose(){if(host.nativeFlightView===frame)delete host.nativeFlightView}};
}
