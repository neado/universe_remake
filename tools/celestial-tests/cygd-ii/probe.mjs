import assert from 'node:assert/strict';
import {test} from 'node:test';
import {M2,isCygnusM2Orbit,sampleOccultation,sampleCurve,sightline,ELEVATIONS} from '../../../src/celestial-observers/cygd-ii/index.mjs';
const native={view:'orbit',systemId:'cygnus-binary',body:{id:'cygd-ii',parentId:'cygnus-d',isMoon:true}};
const approx=(a,b,epsilon=1e-10)=>assert.ok(Math.abs(a-b)<=epsilon,''+a+' ≠ '+b);
test('exact catalog object and sanctioned route',()=>{
 assert.equal(M2.name,'Cygnus M2');assert.equal(M2.route,'atlas-orbit:cygd-ii');assert.equal(M2.classification,'fictional-satellite');
 assert.equal(isCygnusM2Orbit(native),true);
 for(const body of [{...native.body,id:'cygd-i'},{...native.body,id:'cygc-i'},{...native.body,id:'cygnus-d'},
   {...native.body,id:'cygd-ii:alias'},{...native.body,parentId:'cygnus-c'},{...native.body,isMoon:false},null]){
   assert.equal(isCygnusM2Orbit({...native,body}),false);
 }
 assert.equal(isCygnusM2Orbit({...native,view:'solar'}),false);assert.equal(isCygnusM2Orbit({...native,systemId:'sol'}),false);
});
test('chord isolates ring, gap, planet and off-ring light instead of faking a measured profile',()=>{
 const baseline=sampleOccultation(5), veil=sampleOccultation(12), gap=sampleOccultation(19), dense=sampleOccultation(25), disk=sampleOccultation(50);
 assert.deepEqual([baseline.kind,veil.kind,gap.kind,dense.kind,disk.kind],['clear','ring','gap','ring','disk']);
 assert.ok(baseline.transmission>gap.transmission&&gap.transmission>veil.transmission&&veil.transmission>dense.transmission);
 assert.equal(disk.transmission,0);assert.equal(disk.vertical,null);assert.equal(baseline.vertical,0);
});
test('smaller elevation increases attenuation but never changes normal optical depth',()=>{
 const low=sampleOccultation(25,14),high=sampleOccultation(25,60);
 assert.equal(low.vertical,high.vertical);assert.ok(low.transmission<high.transmission);
 approx(low.transmission,Math.exp(-low.vertical/Math.sin(14*Math.PI/180)));
 assert.equal(sampleOccultation(50,14).vertical,null);
});
test('normalization, symmetry, clipping and samples are deterministic and bounded',()=>{
 for(let i=0;i<=100;i++){
  const a=sampleOccultation(i),b=sampleOccultation(100-i);
  approx(a.transmission,b.transmission);
  assert.ok(a.transmission>=0&&a.transmission<=1);assert.equal(a.kind,b.kind);
 }
 assert.equal(sampleOccultation(-100,2).position,0);assert.equal(sampleOccultation(101,106).elevation,80);
 assert.throws(()=>sampleOccultation(NaN),TypeError);assert.throws(()=>sampleCurve(45,1),RangeError);
 const curve=sampleCurve(34);
 assert.equal(curve.length,193);assert.equal(curve[0].position,0);assert.equal(curve.at(-1).position,100);
});

test('disk follows the projected chord; ring opacity uses its deprojected radius',()=>{
  assert.equal(sampleOccultation(33,14).kind,'disk');
  assert.equal(sampleOccultation(33,60).kind,'clear');
  for(const angle of ELEVATIONS)for(const wide of [true,false]){
    const a=sightline(0,angle,wide),b=sightline(100,angle,wide);
    const scale=Math.hypot(a.x-b.x,a.y-b.y)/5.6;
    const center=wide?[585,220]:[791,angle===60?383:355];
    for(let i=0;i<=400;i++){
      const {x,y,sample}=sightline(i/4,angle,wide);
      const dx=(x-center[0])/scale,dy=(y-center[1])/scale;
      const tilt=wide?-.246:-.31;
      const u=dx*Math.cos(tilt)+dy*Math.sin(tilt), v=dy*Math.cos(tilt)-dx*Math.sin(tilt);
      assert.equal(sample.kind==='disk',Math.hypot(dx,dy)<=1);
      approx(Math.hypot(u,v/Math.sin(angle*Math.PI/180)),sample.radius);
      assert.ok(x>0&&y>0&&x<(wide?1024:1440)&&y<(wide?430:768));
    }
  }
});

