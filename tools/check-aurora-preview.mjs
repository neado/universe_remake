import assert from 'node:assert/strict';
import { samplePose } from '../src/scene/aurora-preview.js';

const names = ['idle','jog','run','side','turn','jump','scan','sample','tune','call','brake','slide','chain'];
const clips = {};
for (const name of names) {
  const preview = { name, elapsed:0 };
  const sequence = [];
  for (let i = 0; i < 480; i++) {
    preview.elapsed = i / 120;
    const p = samplePose(preview,.25);
    assert.equal(p.motionKey,preview);
    if (name !== 'turn') assert.equal(p.yaw,.25);
    for (const [key,value] of Object.entries(p)) {
      if (typeof value === 'number') assert(Number.isFinite(value),name+' '+key);
    }
    for (const key of ['gait','sprint','slide','landing']) assert((p[key]??0)>=0 && (p[key]??0)<=1);
    assert(p.lift >= 0 && p.lift <= .46);
    sequence.push(p);
  }
  clips[name] = sequence;
}
for (const name of ['scan','sample','tune','call']) assert.equal(clips[name][50].gesture,name);
assert(clips.turn.some(p=>p.yaw>1.7) && clips.turn.some(p=>p.yaw<-1));
assert.equal(clips.jog[10].gait,1);
assert.equal(clips.run[10].sprint,1);
assert(clips.side.some(p=>p.strafe===1));
assert(clips.brake[100].forward===1 && !clips.brake[120].gait && clips.brake[185].forward===-1);
assert(clips.slide[115].slide>.98 && clips.slide[181].slide<.01 && clips.slide[181].gait===1);
for (const key of ['jump','chain']) {
  const frames = clips[key];
  const launch = frames.findIndex(p=>p.airborne);
  const land = frames.findIndex(p=>p.impactPeak>.7);
  assert(launch>0 && frames[launch].vertical>8 && land>launch && frames[land-1].vertical<-8);
  assert(!frames[land].airborne && !frames[land].lift);
  if (key==='chain') {
    assert(frames[launch-1].slide>.98 && frames[land+10].gait===1);
    assert.equal(frames[launch].stride,frames[land-1].stride);
  }
  console.log({key,launch,land});
}
const sample = {name:'chain',elapsed:1.23};
const expected = samplePose(sample,0);
samplePose({name:'chain',elapsed:2.1},-.7);
assert.deepEqual(samplePose(sample,0),expected);
console.log('PREVIEW_PASS',names.length);
