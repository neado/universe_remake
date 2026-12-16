import { BASIN_CENTER } from './basin.mjs';
export function isTolimanIIIComposition(m) {
 return m?.id==='acen-iii' && m.systemId==='alpha-centauri' && m.parentId==='alpha-cen-ab' && m.route==='atlas-orbit:acen-iii' && m.isMoon===true && !m.procedural;
}
export function frameTolimanIIIOrbit(THREE, stage, identity, {originX, originZ, aspect}) {
 if(!isTolimanIIIComposition(identity)||stage.primary?.userData?.tolimanIIIRock!==true)return false;
 const primary=stage.primary, R=stage.scale.radius;
 const parent=stage.group.getObjectByName('grand-orbit-parent:alpha-cen-ab');
 if(!parent)return false;
 // Restore the physical framing after the normal arrival transfer. The smaller
 // parent remains a navigable scene object; these ranges are display staging.
 primary.position.set(originX+.23*R, -.17*R, originZ-2.28*R);
 const towardsBasin=new THREE.Vector3(-.22,.17,.96).normalize();
 primary.quaternion.setFromUnitVectors(new THREE.Vector3(...BASIN_CENTER),towardsBasin);
 const parentRange=R*19.45;
 stage.frameParent=ratio=>{
  const wide=THREE.MathUtils.smoothstep(ratio,.42,1.62);
  const bearing=.12+wide*.425, elevation=.22+wide*.037;
  const horizontal=parentRange*Math.cos(elevation);
  parent.position.set(originX-Math.sin(bearing)*horizontal,Math.sin(elevation)*parentRange,originZ-Math.cos(bearing)*horizontal);
 };
 stage.frameParent(aspect);
 stage.tolimanIIIComposition={mode:'wide'};
 return true;
}
export function tolimanIIIFov(stage,first,aspect) {
 if(!stage?.tolimanIIIComposition)return null;
 if(stage.tolimanIIIComposition.mode==='geology')return aspect<.7 ? 58 : (first?40:44);
 return aspect<.7 ? 83 : null;
}
