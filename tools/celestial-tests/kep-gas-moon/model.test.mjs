import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, ROUTE, SYSTEM, STATIONS, camera, phaseGain, matches, sourceTrace, seam } from '../../../src/celestial-observers/kep-gas-moon/model.mjs';
import { curtain } from '../../../src/celestial-observers/kep-gas-moon/render.mjs';
import { fractureMap } from '../../../src/celestial-observers/kep-gas-moon/ice.mjs';
const near=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<e);
const dot=(v,w)=>v.reduce((a,x,i)=>a+x*w[i],0);

test('exact Kepler Oceanica deep approach only',()=>{
  assert.equal(matches('kepler-oceanica','kep-gas-moon','deep-approach:kep-gas-moon'),true);
  for(const args of [[SYSTEM,'kep-gas',ROUTE],['kepler-22',ID,ROUTE],[SYSTEM,ID,'atlas-orbit:'+ID],[SYSTEM,ID]]) {
    assert.equal(matches(...args),false);
  }
});
test('finite orthographic frames at every station, wide/narrow',()=>{
  assert.equal(STATIONS.length,8);
  for(const station of STATIONS)for(const aspect of [16/9,390/844]){
    const {right,up,eye,origin,planet,view}=camera(station,aspect);
    for(const v of [right,up,eye])near(dot(v,v),1);
    near(dot(eye,up),0);near(dot(right,eye),0);near(dot(right,up),0);
    assert.ok([...origin,...planet,view].every(Number.isFinite));
    assert.ok(view>0);
  }
});
test('single forward lobe, normalised at quadrature',()=>{
  near(phaseGain(90),1);
  assert.ok(phaseGain(0)<1);
  assert.ok(phaseGain(159)>phaseGain(100));
  near(phaseGain(159,0),1);
  for(let i=0;i<180;i++) assert.ok(phaseGain(i)<phaseGain(i+1));
});
test('every source grain lies on the same folded seam, deterministic',()=>{
  const data=curtain(2048);
  assert.deepEqual(data,curtain(2048));
  for(let i=0;i<data.length;i+=12){
    const [x,y,z]=data.subarray(i,i+3);
    near(z,seam(x));near(Math.hypot(x,y,z),.982);
    assert.ok(data[i+5]>0);
  }
});
test('projection conserved, independent of light, sensitive to direction',()=>{
  for(const s of STATIONS){
    const v=sourceTrace(s);
    near(v.reduce((a,b)=>a+b),1);
    assert.deepEqual(v,sourceTrace({...s,phase:90}));
    assert.notDeepEqual(v,sourceTrace({...s,yaw:s.yaw+27}));
  }
});
test('ice texture seeded and nonflat in all four channels',()=>{
  const m=fractureMap(128);
  assert.equal(m.length,128*128*4);
  assert.deepEqual(m,fractureMap(128));
  for(let k=0;k<4;k++)assert.ok(new Set(m.filter((_,i)=>i%4===k)).size>40);
});
