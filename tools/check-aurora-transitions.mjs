import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createMotion, advanceMotion, queueMove } from '../src/aurora-motion.js';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';

const rig = createAuroraTraveller();
const node = name => rig.getObjectByName(name);
const feet = [], wrists = [];
rig.traverse(o=>{
  if(o.name==='Ankle') feet.push(o);
  if(o.name==='Wrist') wrists.push(o);
});
const flat = () => 0;
const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
const pelvis = node('Pelvis');
const probes = [...feet,...wrists,pelvis];
const point = o => o.getWorldPosition(new Vector3()).sub(rig.position);
const summaries = [];
for (const hz of [30,60,120]) {
  const p = {x:0,z:0,yaw:0,jetpackVel:0,jetpackHeight:0};
  const m = createMotion();
  const dt = 1/hz;
  const step = (keys=[],resume=false)=>{
    advanceMotion(p,m,new Set(keys),dt,1,false,flat,[]);
    rig.position.set(p.x,p.jetpackHeight,p.z);
    rig.userData.animate({...m,yaw:p.yaw,vertical:p.jetpackVel,dt,ground:flat,
      gait:Math.min(m.speed/5.5,1),motionKey:m,resume});
    rig.updateMatrixWorld();
    const cur = probes.map(point);
    for (const v of cur) assert(Number.isFinite(v.lengthSq()));
    return cur;
  };
  let prev = step(), beforeYaw = rig.rotation.y;
  const peaks = {};
  const frame = (label,keys)=>{
    const current = step(keys), distances = current.map((v,i)=>v.distanceTo(prev[i]));
    const deltas = [Math.abs(angle(rig.rotation.y-beforeYaw)), Math.max(...distances.slice(0,2)),
      Math.max(...distances.slice(2,4)), Math.abs(prev[4].y-current[4].y)];
    const record = peaks[label] ??= [0,0,0,0];
    for(let i=0;i<4;i++) record[i]=Math.max(record[i],+deltas[i].toFixed(4));
    beforeYaw = rig.rotation.y;
    prev = current;
    return current;
  };
  const play = (name,seconds,keys=[])=>{
    for(let j=0;j<Math.round(hz*seconds);j++) frame(name,keys);
  };
  const sprint=['KeyW','ShiftLeft'];
  p.yaw=Math.PI;
  play('pivot',.52);
  assert(Math.abs(angle(p.yaw-rig.rotation.y))<.015);
  play('start',.65,sprint);
  p.yaw=Math.PI/2;
  play('corner',.35,sprint);
  p.yaw=-Math.PI/2;
  play('flick',.36,sprint);
  play('brake',.08);
  const brace = pelvis.position.y;
  assert.equal(m.speed,0);
  play('recover',.36);
  assert(pelvis.position.y > brace + .025);
  play('restart',.48,sprint);
  play('reverse',.25,['KeyS']);
  assert(m.vx<0);
  play('stop',.45);
  play('run',.32,sprint);
  queueMove(m,'KeyZ');
  play('slide',.32,sprint);
  const slideY=pelvis.position.y;
  const split=Math.abs(prev[0].x-prev[1].x);
  queueMove(m,'Space');
  let minY=1, kneeUp=0, landed=false, entryFoot=1;
  for(let i=0;i<Math.ceil(hz*1.24);i++){
    const cur=frame(landed?'rebound':'air',sprint);
    if(m.airborne) kneeUp=Math.max(kneeUp,...cur.slice(0,2).map(v=>v.y));
    if(m.impactPeak>0) {
      landed=true;
      entryFoot=Math.min(cur[0].y,cur[1].y);
    }
    if(landed)minY=Math.min(minY,pelvis.position.y);
  }
  assert(landed && !m.airborne && m.speed===10.6);
  assert(kneeUp>.33 && minY<.74);
  queueMove(m,'KeyZ');
  play('stand',.88,sprint);
  assert(m.slide<.01 && pelvis.position.y>.69);
  // Re-enter after a hidden first-person turn. The new body must not replay
  // the old camera orientation, airborne state or a stale planted foot.
  p.yaw=.13;
  step([],true);
  const yawError=Math.abs(angle(rig.rotation.y-p.yaw));
  summaries.push({hz,peaks,slideY,split,entryFoot,minY,yawError});
}
for (const result of summaries) console.log(JSON.stringify(result));
for (const {hz,peaks,slideY,split,entryFoot,yawError} of summaries) {
  assert(slideY<.5 && split>.72 && entryFoot<.105);
  assert(yawError<1e-5);
  for (const [key,[yaw,feetDelta,wristDelta,hips]] of Object.entries(peaks)) {
    assert(yaw <= 17/hz+.001,key);
    assert(hips < 7/hz+.012,key+' pelvis '+hips);
    assert(feetDelta < 24/hz+.02,key+' feet '+feetDelta);
    assert(wristDelta < 24/hz+.02,key+' wrists '+wristDelta);
  }
}
console.log('TRANSITIONS_PASS');
