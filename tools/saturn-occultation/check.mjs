import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DISCLOSURE,SOURCES,RINGS,ENCKE,ANGLES,SWEEP,regionAt,radiusAt,phaseAt,depthAt,transmission,sample,SAMPLE_RADII } from './model.js';
import { createSaturnOccultationInstrument } from './instrument.js';

assert.match(DISCLOSURE,/不是卡西尼逐次实测/);
assert(Object.values(SOURCES).every(s=>s.startsWith('https://')));
assert.equal(RINGS[1].outerKm,117500);
assert.equal(RINGS[3].innerKm,122050);
assert.deepEqual([ENCKE.innerKm,ENCKE.outerKm],[133423,133745]);
assert.equal(radiusAt(0),SWEEP.start);assert.equal(radiusAt(1),SWEEP.end);
assert(Math.abs(transmission(.4,30)-Math.exp(-.8))<1e-12);
for(const [d,a] of [[.4,0],[.4,91],[-1,60],[.4,NaN]]) assert.equal(transmission(d,a),null);
assert.equal(sample(100,60).transmission,null);
const sampleR=[143000,140224,137800,135000,133584,128000,119700,107050,84000,72500];
assert.deepEqual(sampleR.map(r=>regionAt(r).id),['outside','f','roche','a','encke','a','cassini','b','c','outside']);
for(let i=0;i<=1500;i++){
  const r=radiusAt(i/1500),tau=depthAt(r),hi=transmission(tau,60),lo=transmission(tau,22);
  assert(Math.abs(phaseAt(r)-i/1500)<1e-11);
  assert(tau>=0&&hi>=lo&&lo>=0&&hi<=1);
}
assert(transmission(depthAt(133584),60)>.99);
assert(transmission(depthAt(119700),60)>.90);
assert(transmission(depthAt(107050),60)<.035);
assert(transmission(depthAt(128000),60)-transmission(depthAt(128000),22)>.24);
assert(SAMPLE_RADII.includes(133584));

const g=createSaturnOccultationInstrument();
const host=new THREE.Scene();host.add(g.root);
const o=name=>g.root.getObjectByName(name);
const fan=o('teaching-ring-sector');
const out=o('transmitted-starlight'),incident=o('incident-starlight'),mark=o('ring-plane-intersection'),
  chart=o('stellar-transmission-curve'),ref=o('high-angle-reference'),readout=o('transmission-reading'),
  lamp=o('photometer-flux-lamp'),sensor=o('robotic-photometer');
assert(fan.isMesh&&chart.isLine&&out.isLine&&fan.geometry.index.count/3===8400);
assert(Object.values(fan.geometry.attributes).every(a=>a.array.every(Number.isFinite)));
const good=out.material.opacity;g.setPhase(phaseAt(133584));assert(out.material.opacity>good*.98);
g.setPhase(phaseAt(107050));const hi=g.readout,l=lamp.scale.x,y=readout.position.y;
assert(out.material.opacity<good*.2);
assert(!ref.visible);
assert.equal(g.setAngle('other'),null);
const lo=g.setAngle('grazing');
assert.equal(hi.radiusKm,lo.radiusKm);assert.equal(hi.depthNormal,lo.depthNormal);
assert(lo.transmission<hi.transmission&&lamp.scale.x<l&&readout.position.y<y&&ref.visible);
assert(!chart.geometry.attributes.position.array.every((v,i)=>v===ref.geometry.attributes.position.array[i]));
g.setAngle('high');assert.deepEqual(hi,g.readout);
const xyz=(m,i=0)=>new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position,i);
for(const aspect of [.35,390/844,.8,1280/800,2.1]){
  const camera=new THREE.PerspectiveCamera(58,aspect,.05,180);g.frameCamera(camera);
  for(const r of sampleR){
    g.setPhase(phaseAt(r));
    const c=xyz(out);assert(c.distanceTo(xyz(incident,1))<.000002);
    assert(Math.abs(c.y)<1e-8&&Math.abs(c.x-mark.position.x)<1e-6&&Math.abs(c.x-readout.position.x)<1e-6);
    assert(sensor.position.distanceTo(xyz(out,1))<.000002);
    for(const v of [sensor.position,readout.position,mark.position,xyz(incident),xyz(fan),xyz(fan,fan.geometry.attributes.position.count-1)]){
      const p=v.clone().project(camera);assert(Math.abs(p.x)<1&&Math.abs(p.y)<1);
    }
  }
}
let done=0;fan.geometry.addEventListener('dispose',()=>done++);
g.dispose();g.dispose();assert.equal(done,1);assert(!g.root.parent);assert.equal(g.setPhase(.2),null);
assert.equal(g.setAngle('high'),null);
console.log(JSON.stringify({status:'PASS',fixtures:1501,curveSamples:SAMPLE_RADII.length,sectorTriangles:8400,viewAspects:5,
  simulatedBFlux60:hi.transmission,simulatedBFlux22:lo.transmission,webglPixels:false}));
