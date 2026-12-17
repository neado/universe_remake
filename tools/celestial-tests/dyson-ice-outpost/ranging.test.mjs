import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { R, dot, link, trace, station, sound, destination } from '../../../src/celestial-observers/dyson-ice-outpost/ranging.js';
import { camera, shots } from '../../../src/celestial-observers/dyson-ice-outpost/camera.js';

test('identity and only registered route', async ()=>{
  const book=JSON.parse(await readFile(new URL('../../../coordination/targets.json',import.meta.url)));
  const item=book.targets.find(x=>x.id===destination.id);
  assert.equal(destination.alias,'body:'+item.system+':'+item.id);
  assert.deepEqual(item.routes,[destination.entry]);
});
test('closed segment, not infinite ray; tangent and degenerate cases',()=>{
  assert.equal(link([1,1,0],[1,-1,0]).delayMs,null);
  assert.equal(link([0,0,-2],[0,0,2]).visible,false);
  assert.equal(link([2,0,0],[3,0,0]).clearanceKm,R);
  assert.equal(link([3,0,0],[2,0,0]).clearanceKm,R);
  assert.equal(link(station,station).delayMs,0);
  assert.throws(()=>sound(NaN), RangeError);
});
test('integer-phase radio horizon, independent central-angle calculation and round trip',()=>{
  const a=Math.hypot(.81,.85);
  for(let i=0;i<360;i++) {
    const v=sound(i), x=i*Math.PI/180;
    const angle=Math.acos(.85*Math.cos(x)/a);
    const expected=angle<Math.acos(1/a)+Math.acos(1/2.7);
    assert.equal(v.visible,expected);
    assert.equal(v.visible,i<=103 || i>=257);
    const km=19800*Math.sqrt(a*a+2.7**2-2*a*2.7*Math.cos(angle));
    assert(Math.abs(v.lengthKm-km)<1e-7);
    if(expected) assert(Math.abs(v.delayMs-2000*km/299792.458)<1e-9);
    else assert.equal(v.delayMs,null);
    assert(Math.abs(v.lengthKm-sound(i+360).lengthKm)<1e-7);
  }
  assert.equal(sound(103).delayMs.toFixed(2),'411.42');
  assert.equal(sound(104).delayMs,null);
});
test('orthographic viewing frames and relay tracking',()=>{
  for(const [,,az,lat,roll,size,target] of shots) {
    const {eye,right,up,cx,cy,radius}=camera({az,lat,roll,size,target},1366,840);
    for(const axis of [eye,right,up]) assert(Math.abs(dot(axis,axis)-1)<1e-10);
    for(const d of [dot(eye,right),dot(eye,up),dot(right,up)]) assert(Math.abs(d)<1e-10);
    assert(Math.abs(eye[1])>.001);
    if(target===station) {
      assert(Math.abs(cx+dot(station,right)*radius-683)<1e-8);
      assert(Math.abs(cy-dot(station,up)*radius-378)<1e-8);
    }
  }
});

test('overlay reaches the calibrated beacon or the first sphere hit',()=>{
  for(let i=0;i<360;i++) {
    const signal=sound(i), {reach,end,nearest}=trace(signal);
    assert(Math.abs((Math.hypot(...nearest)-1)*R-signal.clearanceKm)<1e-7);
    if(signal.visible) {
      assert.equal(reach,1);
      assert(end.every((v,k)=>Math.abs(v-signal.beacon[k])<1e-10));
    } else {
      assert(reach>0 && reach<1);
      assert(Math.abs(Math.hypot(...end)-1)<1e-10);
      assert(dot(end,signal.beacon.map((x,j)=>x-station[j]))<0);
    }
  }
});
