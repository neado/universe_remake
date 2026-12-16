// CPU checks for two distinct model layers and exact native route bindings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VELA, isVelaOrbit, velaPulseAtPhase, projectVelaWind, createVelaObservation, syncVelaObservation } from '../src/vela-observatory.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';

const approx = (a,b,tolerance=.000001)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} ≉ ${b}`);
assert.equal(VELA.periodMs,89.3);
const near=velaPulseAtPhase(0), far=velaPulseAtPhase(.5), wrap=velaPulseAtPhase(1);
approx(near.offset,6.8);
assert.ok(near.intensity>.5 && far.intensity<.001);
assert.ok(far.offset>100);
approx(wrap.elapsedMs,89.3);
approx(near.intensity,wrap.intensity);
approx(far.elapsedMs,44.65);
approx(velaPulseAtPhase(-1).elapsedMs,0);
approx(velaPulseAtPhase(2).elapsedMs,89.3);

const face=projectVelaWind(0), observation=projectVelaWind(53.2), edge=projectVelaWind(90);
approx(face.minor,face.major);
approx(face.halfShift,0);
approx(edge.minor,0);
approx(observation.major,25.7);
approx(observation.major/observation.minor,1.67,.002);
approx(2*observation.halfShift,17.7);
assert.ok(projectVelaWind(20).minor>projectVelaWind(75).minor);
assert.ok(projectVelaWind(20).halfShift<projectVelaWind(75).halfShift);

assert.ok(isVelaOrbit('vela-pulsar','vela-pulsar-star'));
for (const [system,id] of [['vela-pulsar','vela-ns'],['vela-pulsar','vela-b'],['velA-pulsar','vela-pulsar-star'],[null,null]]) {
  assert.equal(isVelaOrbit(system,id),false);
}
const sol = getStarSystemPreset(VELA.systemId);
assert.equal(sol.star.phenomenon,'pulsar');
const explore = STAR_SYSTEMS.find(x=>x.id===VELA.systemId);
assert.equal(explore.wonders.find(x=>x.id===VELA.exploreId).isPulsar,true);
assert.equal(createVelaObservation('vela-lava', undefined, {}),null);

class Node {
  constructor(tag) { this.tag=tag; this.ownerDocument=doc; this.attrs={}; this.children=[]; }
  setAttribute(k,v) { this.attrs[k]=v; }
  appendChild(node) { node.parent=this; this.children.push(node); }
  remove() { this.parent.children=this.parent.children.filter(x=>x!==this); }
  addEventListener() {}
}
const doc={ createElement:tag=>new Node(tag) };
doc.head=new Node('head'); doc.getElementById=id=>doc.head.children.find(x=>x.attrs.id===id);
const app=new Node('main');
syncVelaObservation(app,VELA.systemId,VELA.atlasId);
const native=app.children[0];
assert.equal(native.attrs['data-vela-observation'],VELA.atlasId);
syncVelaObservation(app,VELA.systemId,VELA.atlasId);
assert.deepEqual(app.children,[native]);
syncVelaObservation(app,VELA.systemId,'vela-b');
assert.deepEqual(app.children,[]);
const guide=createVelaObservation(VELA.exploreId,undefined,doc);
assert.equal(guide.attrs['data-vela-observation'],VELA.exploreId);

if (!process.argv.includes('--model-only')) {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const guideCode = readFileSync(new URL('../src/explore/explore-app.js', import.meta.url), 'utf8');
  assert.ok(/syncVelaObservation\(app, observationPrimary \? state\.systemSpec\?\.id : null, observationPrimary \? state\.orbitBody\?\.id : null, resetNavigationInput\)/.test(main), 'Vela Atlas route not connected');
  assert.ok(/createVelaObservation\(item\.id, resetFlightInput\)/.test(guideCode), 'Vela Explore guide not connected');
}
console.log('PASS Vela: exact identities, 89.3 ms phase, Chandra double-arc projection, and dismount' + (process.argv.includes('--model-only') ? ' (model only)' : ' with native wiring'));
