// CPU-only contracts. Not a launch, not pixel evidence, not an acceptance receipt.
// Run with: node --test outer.test.mjs (cwd: pinned checkout with three installed)
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import scope from './scope.cjs';
const {targets,products,build}=scope;
const three=createRequire(resolve('package.json'))('three');
const source=p=>import(pathToFileURL(resolve('src',p)));
const body=p=>source('celestial-observers/'+p);
const {STAR_SYSTEMS_CATALOG}=await source('data/star-systems-catalog.js');
const {atlas6Orbit,atlas6Identity}=await body('_coordinatorAtlas6/identity.mjs');
const queue=JSON.parse(readFileSync('coordination/targets.json','utf8')).targets;
const ready=JSON.parse(readFileSync('coordination/READY.json','utf8'));
const find=(system,id)=>{
  for(const planet of system.planets){
    if(planet.id===id)return {...planet,systemId:system.id};
    const m=planet.moons?.find(m=>m.id===id);
    if(m)return {...m,isMoon:true,parentId:planet.id,systemId:system.id};
  } throw new Error('Unknown neighbor or target '+id);
};
test('v2 gate + frozen product hash pair is internally consistent (not byte verification)',()=>{
  assert.equal(ready.signal,'ATLAS-DOT-READY v2');assert.equal(ready.state,'OPEN');
  assert.equal(ready.branch,'atlas/development');
  assert.equal(createHash('sha256').update(Object.entries(products).map(([n,h])=>n+' '+h+'\n').join('')).digest('hex'),build);
});
for(const {id,system,parent,route,neighbor} of Object.values(targets))test(id+' exact registered route; reject sibling/other identity',()=>{
  const row=queue.filter(r=>r.id===id);assert.equal(row.length,1);assert.equal(row[0].system,system);assert.deepEqual(row[0].routes,[route]);
  const catalog=STAR_SYSTEMS_CATALOG.find(s=>s.id===system);
  const raw=find(catalog,id),other=find(catalog,neighbor);
  assert.equal(raw.parentId??null,parent);
  const s={systemSpec:catalog,orbitBody:raw,view:'orbit',selectedSystemId:system,selectedSystemPlanet:parent??id,selectedMoon:parent?id:null};
  const primary={isMesh:true,name:'grand-orbit-primary:'+id};
  assert.equal(atlas6Orbit(s,primary)?.route,route);
  assert.notEqual(atlas6Identity(catalog,other)?.id,id);
  const wrongHost=neighbor===parent?'dyson-relay-inner':neighbor;
  for(const change of [{orbitBody:other},{view:'surface'},{procedural:true},{selectedSystemId:'sol'},{selectedSystemPlanet:wrongHost},{selectedMoon:neighbor}]){
    assert.equal(atlas6Orbit({...s,...change},primary),null);
  }
  for(const change of [{systemId:'sol'},{parentId:wrongHost},{route:'deep-approach:'+id},{isMoon:!parent},{body:other},{isStar:true},{procedural:true}]){
    assert.equal(atlas6Identity(catalog,{...raw,...change}),null);
  }
  assert.equal(atlas6Orbit(s,{...primary,name:'grand-orbit-primary:'+neighbor}),null);
});
test('Remnant I: actual material and cleanup, including cycling back to default',async()=>{
  const {REMNANT_I}=await body('velad-i/model.mjs');
  const {createRemnantIObserver}=await body('velad-i/globe.mjs');
  const observer=createRemnantIObserver(three,{scope:{...REMNANT_I,isMoon:true},radius:1});
  const m=observer.mesh.material,band=m.uniforms.uBand;
  assert.equal(band.value,0);observer.cycleBand();assert.equal(band.value,1);
  observer.setBand('strata');assert.equal(band.value,2);assert.match(m.fragmentShader,/uBand,/);
  observer.cycleBand();assert.equal(band.value,0);
  observer.dispose();assert.equal(observer.setBand('relief'),false);
});
test('Cygnus M1: twin lights operate on one mesh (lightweight CPU texture)',async()=>{
  const {createCygnusM1Globe}=await body('cygd-i/broken-ice.mjs');
  const g=createCygnusM1Globe(three,1,64,'compact'),mat=g.mesh.material,weights=mat.uniforms.iceWeights.value;
  assert.deepEqual(weights.toArray(),[1.1,.46]);assert.match(mat.fragmentShader,/iceWeights\.x/);assert.match(mat.fragmentShader,/iceWeights\.y/);
  g.selectLighting('warm');assert.deepEqual(weights.toArray(),[1,0]);g.selectLighting('cool');assert.deepEqual(weights.toArray(),[0,1]);
  assert.equal(g.mesh.material,mat);g.dispose();assert.equal(g.selectLighting('warm'),false);
});
test('Aurelia-D: four distinct site/band samples, duplicate suppression, fresh reset',async()=>{
  const {createAureliaDObservation,DG_SITES}=await body('dgarden-i/observer.mjs');
  const a=createAureliaDObservation();
  for(const [i,m] of [[0,'natural'],[0,'relief'],[1,'relief'],[2,'ejecta']]){
    const site=DG_SITES[i];a.setMode(m);const hit=a.record(site.normal);assert.equal(hit.id,site.id);assert.equal(hit.mode,m);
    assert.equal(hit,a.record(site.normal));
  }
  assert.equal(a.snapshot().records.length,4);assert.equal(a.snapshot().complete,true);a.close();assert.throws(()=>a.setMode('relief'));
  const b=createAureliaDObservation().snapshot();assert.equal(b.mode,'natural');assert.equal(b.records.length,0);
});
test('M2: occultation model predictions, fixed 34° sweep and varying-angle controls',async()=>{
  const {sampleOccultation}=await body('cygd-ii/index.mjs');
  for(const [pos,elevation,expected] of [[25,34,'17.6'],[19,34,'98.1'],[5,34,'100.0'],[50,34,'0.0'],[25,14,'1.8'],[25,60,'32.6']]){
    const sample=sampleOccultation(pos,elevation);assert.equal((sample.transmission*100).toFixed(1),expected);
    if(sample.vertical!=null)assert.equal(sample.transmission,Math.exp(-sample.vertical/Math.sin(elevation*Math.PI/180)));
  }
});
test('Horizon II: lens-only comparison preserves framing; can restore',async()=>{
  const {createState,reduce,camera}=await body('ghalo-ii/model.mjs');
  const a=reduce(createState(),{type:'view',id:'lensing'}), b=reduce(a,{type:'lens'});
  assert.deepEqual(b,{...a,lensing:false});assert.deepEqual(camera(a.id,0),camera(b.id,0));
  assert.deepEqual(reduce(b,{type:'reset'}),a);assert.equal(createState().id,'alignment');
});
test('Relay: rejects garden, accepts transit instrument, relinquishes focus token once',async()=>{
  const {createDysonRelayObserver,resolveDysonRelayShot}=await body('dyson-relay-inner/index.js');
  const relay=createDysonRelayObserver(), route=targets['dyson-relay-inner'].route;
  assert.equal(relay.enter('atlas-orbit:dyson-garden',0),false);assert.equal(relay.enter(route,'launch'),true);
  assert.equal(relay.enter(route,'second'),false);assert.ok(resolveDysonRelayShot('transit').star);
  assert.equal(resolveDysonRelayShot('basalt').star,null);
  assert.equal(relay.exit().returnTo,'launch');assert.equal(relay.exit(),null);assert.equal(relay.isActive(),false);
});

const {createDestinations,searchDestinations}=await source('atlas-destinations.js');
test('Direct Atlas catalogue reverse replay resolves exactly one visible target match',()=>{
  const index=createDestinations();
  for(const id of ['cygd-ii','ghalo-ii','dyson-relay-inner']){
    const t=targets[id],matches=searchDestinations(index,id,{},48).filter(x=>x.name===t.name);
    assert.equal(matches.length,1);
    const d=matches[0];assert.equal(d.systemId,t.system);assert.equal(d.bodyId,t.parent??id);
    assert.equal(d.moonId??null,t.parent?id:null);
  }
});
test('Independent reversed settings match production model, without browser launch',async()=>{
  const {sampleOccultation}=await body('cygd-ii/index.mjs');
  const p=[19,25,19].map(x=>sampleOccultation(x,34));
  assert.deepEqual(p.map(x=>(x.transmission*100).toFixed(1)),['98.1','17.6','98.1']);
  assert.deepEqual(p.map(x=>x.vertical.toFixed(3)),['0.011','0.971','0.011']);
  const {createState,reduce,camera}=await body('ghalo-ii/model.mjs');
  const start=createState('lensing'),off=reduce(start,{type:'lens'});
  assert.equal(off.lensing,false);assert.deepEqual(reduce(off,{type:'lens'}),start);
  assert.deepEqual(camera(start.id,0),camera(off.id,0));
  let q=createState('fracture');for(let i=0;i<4;i++)q=reduce(q,{type:'pan',dx:.09,dy:0});
  assert.equal(q.yaw,.36);for(let i=0;i<4;i++)q=reduce(q,{type:'pan',dx:-.09,dy:0});
  assert(Math.abs(q.yaw)<1e-12);assert.deepEqual(camera(q.id,0),camera('fracture',0));
});
