import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';
import { advanceMotion,createMotion,cycleLength } from '../src/aurora-motion.js';

const runs=[];
for (const sprint of [0,1]) {
  const rig=createAuroraTraveller('#55eeff','pioneer');
  const joints=name=>{
    const found=[];
    rig.traverse(o=>{if(o.name===name)found.push(o)});
    return found;
  };
  const ankle=joints('Ankle'), knee=joints('Knee'), wrist=joints('Wrist');
  assert.equal(ankle.length,2);
  const point=o=>o.getWorldPosition(new THREE.Vector3());
  const p={x:0,z:0,yaw:0,pitch:0,jetpackHeight:0,jetpackVel:0};
  const motion=createMotion(),held=new Set(['KeyW']);
  if (sprint) held.add('ShiftLeft');
  const contact=[null,null], period=cycleLength(sprint), speed=sprint?10.6:6.4;
  let slip=0, peak=0, suspended=0,stance=0,opposition=0,shoulderArc=0;
  for(let i=0;i<120;i++){
    advanceMotion(p,motion,held,period/(speed*120),1,false,()=>0,[]);
    rig.position.set(p.x,0,p.z);
    rig.userData.animate({...motion,gait:1,dt:period/(speed*120)});
    rig.updateMatrixWorld();
    const feet=ankle.map(point),hands=wrist.map(point),knees=knee.map(point);
    const high=Math.max(...feet.map(v=>v.y));
    peak=Math.max(peak,high);
    if(feet.every(a=>a.y>.1)) suspended++;
    for(let j=0;j<2;j++){
      const foot=feet[j];
      assert([foot.x,foot.y,foot.z].every(Number.isFinite));
      if(Math.abs(foot.y-.08)<.0001){
        stance++;
        if(contact[j]!==null) slip=Math.max(slip,Math.abs(contact[j]-foot.z));
        contact[j]=foot.z;
      } else contact[j]=null;
    }
    if((knees[0].z-knees[1].z)*(hands[0].z-hands[1].z)<0)opposition++;
    shoulderArc=Math.max(shoulderArc,Math.abs(hands[0].z-hands[1].z));
  }
  runs.push({speed,slip,peak,suspended,stance,opposition,shoulderArc});
  console.log(JSON.stringify(runs.at(-1)));
  assert(stance>=34 && suspended>=30 && peak>.46 && slip<.001 && opposition>=76 && shoulderArc>.45);
}
console.log('GAIT_PASS');