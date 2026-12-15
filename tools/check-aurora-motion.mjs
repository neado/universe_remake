import assert from 'node:assert/strict';
import { advanceMotion, createMotion, placePads, queueMove, surfaceGravity } from '../src/aurora-motion.js';
import { SOLAR_BODIES, terrainHeight } from '../src/world-data.js';

const flat = () => 0;
function runner(hz=60, ground=flat, pads=[], gravity=1) {
  const m=createMotion(), p={x:0,z:0,yaw:0,pitch:0,jetpackHeight:0,jetpackVel:0};
  const held=new Set();
  const step=(frames=1)=>{ for(let i=0;i<frames;i++) advanceMotion(p,m,held,1/hz,gravity,false,ground,pads); };
  const press=code=>queueMove(m,code);
  return {m,p,step,press,held};
}

const results = [];
for (const hz of [20,30,60,120,144]) {
  const {p,m,held,step,press}=runner(hz);
  held.add('KeyW'); held.add('ShiftRight');
  step();
  assert.equal(m.speed,10.6);
  step(hz-1);
  const distance = -p.z;
  assert(distance>10 && distance<10.65 && m.mode==='疾跑');
  held.clear();
  step();
  assert.equal(m.speed,0);
  step(Math.ceil(hz*.10)-1);
  assert(m.speed < .1,'stop in 100ms');
  const stop = -p.z - distance;
  assert(stop<.25);
  press('Space'); step();
  assert(p.jetpackHeight>0 && p.jetpackVel>6,'tap impulse');
  let apex=0;
  for(let j=0;j<hz;j++){step();apex=Math.max(apex,p.jetpackHeight)}
  assert(apex>1.55 && apex<1.68);
  assert(!m.airborne && p.jetpackHeight===0);
  press('KeyZ');step();assert(m.speed>12&&m.mode==='滑铲');
  press('Space');step();assert(p.jetpackVel>7&&m.momentum>0);
  step(Math.round(.23*hz));press('Space');step();assert(!m.canKick && p.jetpackVel>6.5);
  const previous=p.jetpackVel;
  press('Space');step();assert(p.jetpackVel<previous);
  held.add('KeyD');press('KeyR');step();assert(m.dashLeft>0 && m.vx>21);
  const first=p.x;
  step(Math.ceil(hz*.15));assert(p.x-first>1.95);
  held.clear();step(2*hz);
  assert.equal(p.jetpackHeight,0);
  assert(m.canKick);
  held.add('Space');press('Space');step(hz);
  assert(p.jetpackHeight>7 && p.jetpacking && m.energy<100);
  held.clear();step(4*hz);
  assert.equal(m.energy,100);
  // Re-trigger without releasing the directional input or waiting out a timer.
  held.add('KeyW');
  press('KeyR'); step();
  assert.equal(m.vz,-23.5);
  held.clear(); held.add('KeyA'); press('KeyR'); step();
  assert.equal(m.vx,-23.5);
  press('KeyZ'); step();
  assert(m.slideLeft > .48 && m.dashLeft === 0);
  held.clear(); held.add('KeyD'); press('KeyZ'); step();
  assert(m.slideLeft > .48 && m.vx > 12);
  press('Space'); step(); press('KeyR'); step();
  held.clear(); held.add('KeyA'); press('KeyR'); step();
  assert(m.airborne && m.vx < -22);
  results.push({hz,distance,stop,apex});
}
assert(Math.max(...results.map(x=>x.distance))-Math.min(...results.map(x=>x.distance))<.05);
const records=[];
for (const world of ['mars','earth','moon']) {
  const body = SOLAR_BODIES.find(b => b.id === world) ?? SOLAR_BODIES.flatMap(b => b.moons).find(b => b.id === world);
  const gravity = surfaceGravity(body, world === 'moon');
  const ground=(x,z)=>terrainHeight(x,z,'ATLAS-7:'+world);
  const pads=placePads(ground);
  const {p,m,step,press,held}=runner(120,ground,pads,gravity);
  p.x=-5;p.z=-.1;
  for (const pad of pads) {
    p.yaw=Math.atan2(p.x-pad.x,p.z-pad.z);
    held.add('ShiftLeft');held.add('KeyW');press('Space');
    let got=false;
    const second=Math.hypot(pad.x-p.x,pad.z-p.z)>5.5;
    for(let j=0;j<210;j++) {
      if (j===32 && second) press('Space');
      const dx=pad.x-p.x,dz=pad.z-p.z;
      if (dx*(-Math.sin(p.yaw))+dz*(-Math.cos(p.yaw))<(second ? 2.15 : 1.35)) held.clear();
      step();
      if (!m.airborne) {
        got=Math.abs(p.jetpackHeight+ground(p.x,p.z)-pad.y)<.001;
        break;
      }
    }
    assert(got,world+' pad '+JSON.stringify({pad,p}));
    held.clear();step(60);
    assert(!m.airborne && Math.hypot(p.x-pad.x,p.z-pad.z)<pad.r);
    records.push(world);
  }
}
console.log(JSON.stringify({status:'PASS',results,padLandings:records.length}));
