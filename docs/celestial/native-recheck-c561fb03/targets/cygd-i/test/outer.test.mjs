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
test('Cygnus M1: twin lights operate on one mesh (lightweight CPU texture)',async()=>{
  const {createCygnusM1Globe}=await body('cygd-i/broken-ice.mjs');
  const g=createCygnusM1Globe(three,1,64,'compact'),mat=g.mesh.material,weights=mat.uniforms.iceWeights.value;
  assert.deepEqual(weights.toArray(),[1.1,.46]);assert.match(mat.fragmentShader,/iceWeights\.x/);assert.match(mat.fragmentShader,/iceWeights\.y/);
  g.selectLighting('warm');assert.deepEqual(weights.toArray(),[1,0]);g.selectLighting('cool');assert.deepEqual(weights.toArray(),[0,1]);
  assert.equal(g.mesh.material,mat);g.dispose();assert.equal(g.selectLighting('warm'),false);
});
