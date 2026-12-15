import assert from 'node:assert/strict';
import { advanceMotion, createMotion, queueMove, cancelMove } from '../src/aurora-motion.js';

const flat = () => 0;
for (const hz of [30,60,120]) {
  const p = { x:0,z:0,yaw:0,jetpackHeight:0,jetpackVel:0 };
  const m = createMotion();
  const step = (seconds,...keys)=>advanceMotion(p,m,new Set(keys),seconds,1,false,flat,[]);
  const slide = ()=>{queueMove(m,'KeyZ');step(1/hz,'KeyW')};
  for (const [key,sign] of [['KeyA',-1],['KeyD',1]]) {
    slide();
    const speed = m.speed;
    step(.15,key);
    assert(m.vx * sign > 4 && m.vz < -8);
    assert(Math.abs(m.speed - speed * Math.exp(-1.48 * .15))<1e-8);
    const heading = Math.atan2(m.vx,-m.vz);
    step(.05);
    assert(Math.abs(Math.atan2(m.vx,-m.vz)-heading)<1e-8);
    step(1/hz,'KeyS');
    assert(m.vz>5 && !m.slideLeft && m.mode==='移动');
    slide();
    queueMove(m,'Space');
    step(.06,key);
    assert(m.momentum>0 && m.airborne && m.vz < -10 && m.vx*sign>1.8);
    for(let i=0;i<hz;i++) step(1/hz);
    assert(!m.airborne);
  }
  // A slide queued in the air starts on the first grounded substep.
  Object.assign(p,{jetpackHeight:.18,jetpackVel:-6});
  Object.assign(m,{airborne:true,canKick:false,grace:0});
  queueMove(m,'KeyZ');step(.07,'KeyW');
  assert(m.slideLeft>.48 && m.impactPeak>.5 && m.speed>13);
  cancelMove(m);
  Object.assign(p,{jetpackHeight:.22,jetpackVel:-6});
  Object.assign(m,{airborne:true,canKick:false,grace:0});
  queueMove(m,'Space');step(.07,'KeyW');
  assert(m.airborne && p.jetpackVel>7 && m.jumpQueue===0 && m.impactPeak>.5);
  cancelMove(m);
  for(let i=0;i<hz;i++) step(1/hz);
  assert(!m.airborne && !m.slideLeft && !m.jumpQueue);
  step(1/hz,'KeyW','ShiftLeft');assert.equal(m.speed,10.6);
  step(1/hz,'KeyS');assert.equal(m.vz,6.4*.86);
  step(1/hz);assert.equal(m.speed,0);
  console.log({hz,steer:true,reverse:true,slideJump:true,buffer:true});
}
console.log('CONTROL_PASS');
