import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ID,ROUTE,NAME,SIGHTS,camera,section} from '../../../src/celestial-observers/car-comet/model.js';
import {mountCarComet} from '../../../src/celestial-observers/car-comet/index.js';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';

const read=path=>readFileSync(new URL('../../../'+path,import.meta.url));
const item=STAR_SYSTEMS.find(s=>s.id==='carina-pillars').wonders.find(w=>w.id===ID);
assert.equal(item.name,NAME);
assert.equal(item.isComet,true);
assert.equal(new Set(SIGHTS.map(s=>s[0])).size,6);
assert.equal(ROUTE,'deep-approach:car-comet');
assert.throws(()=>mountCarComet(null,{route:'atlas-orbit:car-comet'}),/Wrong route/);
assert.throws(()=>mountCarComet(null,{id:'car-lava'}),/Wrong route/);
assert.throws(()=>section(100,50),RangeError);
assert.throws(()=>section(70,-1),RangeError);
assert.throws(()=>section(10,NaN),RangeError);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
for(const station of [20,50,64,78]) {
  near(section(0,station).opening,0);
  near(section(90,station).offset,.57*(station/100)**2);
  for(const inclination of [-90,-43,0,14,72,90]) {
    const {cut,point,lengthPx}=camera(1440,864,{sight:0,station,inclination});
    near(cut.offset,-section(-inclination,station).offset);
    const o=point(0,0),a=point(cut.u,0),b=point(cut.u,cut.offset);
    const A=[a[0]-o[0],a[1]-o[1]],B=[b[0]-o[0],b[1]-o[1]];
    near(Math.hypot(a[0]-b[0],a[1]-b[1]),lengthPx*Math.abs(cut.offset));
    near(Math.atan2(A[0]*B[1]-A[1]*B[0],A[0]*B[0]+A[1]*B[1])*180/Math.PI,cut.opening);
  }
}
if(process.argv.includes('--evidence')) {
  const file=name=>read('docs/celestial/car-comet/evidence/'+name);
  const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
  const index=file('README.md').toString(), seen=new Set();
  const component=JSON.parse(file('component.json'));
  assert.deepEqual(component.errors,[]);
  assert.equal(component.sha256,sha(file('car-comet.html')));
  const baseline=JSON.parse(file('baseline.json'));
  assert.deepEqual(baseline.errors,[]);
  assert.equal(baseline.checks.find(x=>x.label===ROUTE).approaching,ID);
  assert.deepEqual(baseline.checks.filter(x=>x.pass).map(x=>x.pass.seen),[1,3,7]);
  assert.equal(baseline.checks.at(-1).pass,null);
  for(const [name,digest] of Object.entries({...component.shots,...baseline.shots})) {
    if(name==='guide') continue; // Entry UI check only, not an observation.
    const image=file(name+'.png');
    assert.equal(image.toString('ascii',1,4),'PNG');
    assert.equal(sha(image),digest);
    assert.ok(!seen.has(digest));
    assert.ok(index.includes(name+'.png'));
    seen.add(digest);
  }
  assert.equal(seen.size,13);
}
console.log('car-comet PASS: identity, route rejection, projected cuts and angles'+(process.argv.includes('--evidence')?', 13 original frames and frozen build':''));
