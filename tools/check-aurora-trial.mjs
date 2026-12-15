import assert from 'node:assert/strict';
import { advanceMotion, createMotion, padBelow, queueMove, surfaceGravity } from '../src/aurora-motion.js';
import { aimAtPad, courseReadout, createCourse, finishCourse, recallCourse } from '../src/aurora-trial.js';
import { SOLAR_BODIES, terrainHeight } from '../src/world-data.js';

const data = new Map();
const storage = { getItem:k => data.get(k), setItem:(k,v) => data.set(k,v) };
Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:storage });
const flat = () => 0;
const spawn = () => ({ x:0, z:0, yaw:0, pitch:0, jetpackVel:0, jetpackHeight:0 });
function run(world, gravity, hz) {
  const seed = 'ATLAS-7:' + world;
  const ground = (x,z) => terrainHeight(x,z,seed);
  const p = spawn(), m = createMotion(), held = new Set();
  const c = createCourse(ground,seed, { ...p });
  const step = seconds => {
    for (let remaining=seconds; remaining>1e-8; remaining-=1/hz) {
      advanceMotion(p, m, held, Math.min(remaining,1/hz), gravity, false, ground, c.pads, false, c.step, null, { id:world, isMoon:world==='moon' });
    }
  };
  recallCourse(c,p,ground);
  step(.5);
  assert.equal(c.time,0);
  assert(!c.running);
  const inputs = [];
  for (const [i,pad] of c.pads.entries()) {
    aimAtPad(p,pad);
    const distance = Math.hypot(pad.x-p.x,pad.z-p.z);
    const drive = Math.round((distance - 1.92) / 10.6 * 120) / 120;
    inputs.push(+drive.toFixed(5));
    held.add('ShiftLeft');
    held.add('KeyW');
    step(.05);
    queueMove(m,'Space');
    step(.25);
    queueMove(m,'Space');
    step(drive - .30);
    held.clear();
    step(1.0);
    assert(!m.airborne && Math.abs(p.jetpackHeight+ground(p.x,p.z)-pad.y)<1e-6, world+' @ '+hz+' pad '+i);
    assert.equal(c.index,i+1);
    assert.equal(c.splits.length,c.index);
  }
  const finish = c.time;
  assert.equal(finish, c.splits.at(-1));
  step(1);
  assert.equal(c.time,finish);
  finishCourse(c);
  assert(c.best.saved);
  assert.equal(createCourse(ground,seed,{}).best.times.at(-1),c.best.times.at(-1));
  return { world, hz, finish:+finish.toFixed(4), inputs };
}
const results=[];
for (const world of ['mars','earth','moon']) {
  const body = SOLAR_BODIES.find(b => b.id === world) ?? SOLAR_BODIES.flatMap(b => b.moons).find(b => b.id === world);
  const gravity = surfaceGravity(body, world === 'moon');
  assert.equal(gravity, { mars:.38, earth:1, moon:.165 }[world]);
  for (const hz of [4,10,20,60,144]) results.push(run(world,gravity,hz));
}
assert.equal(data.size,3);
assert.equal(surfaceGravity({ id:'mars', gravityEarth:1.2 }),1.2);
assert.equal(surfaceGravity({ id:'generated', gravityG:.76 }),.76);
assert.equal(surfaceGravity({ id:'satellite' },true),.28);
assert.equal(surfaceGravity({ id:'moon',procedural:true },true),.28);
assert.equal(surfaceGravity({ id:'moon',systemId:'elsewhere' },true),.28);
assert.equal(surfaceGravity({ id:'other' }),.92);
assert.equal(createCourse(flat,'unvisited',{}).best,null);

// At maximum frame length, land near the far edge, then run off in one call.
const c = createCourse(flat, 'edge', {});
const pad = c.pads[0];
const p = { ...spawn(), x:pad.x, z:pad.z-pad.r+.42, jetpackHeight:pad.y+.018, jetpackVel:-4 };
const m = Object.assign(createMotion(), { airborne:true, vz:-10.6 });
const held = new Set(['ShiftLeft','KeyW']);
advanceMotion(p,m,held,.32,1,false,flat,c.pads,false,c.step);
assert(m.airborne && p.z < pad.z-pad.r);
assert.equal(c.index,1);
assert(c.splits[0] < .02);
assert(Math.abs(c.time - .25) < 1e-8);
assert.equal(padBelow(pad.x,pad.z,pad.y-.1,0,c.pads),null);
assert.equal(padBelow(pad.x,pad.z,pad.y+2,0,c.pads),pad);
assert.equal(padBelow(pad.x,pad.z,pad.y+2,pad.y+1,c.pads),null);
const stopped = spawn();
recallCourse(c,stopped,flat);
assert.equal(stopped.jetpackHeight,pad.y);
assert.equal(stopped.x,pad.x);
assert.match(courseReadout(c,stopped,createMotion(),flat).title,/正前方/);
const when = c.time;
advanceMotion(stopped,createMotion(),new Set(),.2,1,false,flat,c.pads,false,c.step);
assert.equal(c.index,1);
assert(c.time>when);
c.step(.01,c.pads[4],true);
assert.equal(c.index,1);
const behind = { ...stopped, yaw:stopped.yaw + 60 * Math.PI/180 };
assert.match(courseReadout(c,behind,createMotion(),flat).title,/右转 60°/);

// Ignore corrupt and out-of-order scores. Do not overwrite a faster run.
data.set(c.key,'[1,2,3,0,1,2]');
assert.equal(createCourse(flat,'edge',{}).best,null);
const post = (world,dt) => {
  const run = createCourse(flat,world,{});
  for (const top of run.pads) run.step(dt,top,true);
  finishCourse(run);
  return run;
};
assert(post('edge',1).newBest);
assert(!post('edge',2).newBest);
assert.equal(post('edge',.5).best.times.at(-1),3);
Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('blocked'); } });
const blocked = post('blocked',1);
assert(!blocked.best.saved && blocked.newBest);
assert.equal(createCourse(flat,'blocked',{}).best.times.at(-1),6);
assert.match(courseReadout(blocked,p,m,flat).hint,/未写入/);
console.log(JSON.stringify({status:'PASS',landings:results.length*6,edgeSplit:c.splits[0],results}));
