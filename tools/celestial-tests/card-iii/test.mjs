import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {createDestinations,searchDestinations} from '../../../src/atlas-destinations.js';
import {alias,observerId,routes,mountObserver} from '../../../src/celestial-observers/card-iii/index.mjs';
import {scenes,camera,lightAt} from '../../../src/celestial-observers/card-iii/model.mjs';
import {terrain} from '../../../src/celestial-observers/card-iii/terrain.mjs';

const evidence = 'docs/celestial/card-iii/evidence';
const read = async name => JSON.parse(await readFile(name,'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
test('catalog, search and route distinguish Argos III from the parent and siblings',async()=>{
  assert.equal(observerId,'card-iii');
  const task=(await read('coordination/targets.json')).targets.find(t=>t.id===observerId);
  assert.deepEqual(routes,task.routes);
  assert.deepEqual(routes,['atlas-orbit:card-iii']);
  const entries=createDestinations();
  const result=searchDestinations(entries,'card-iii').find(e=>e.key===alias);
  assert.deepEqual([result.name,result.scale,result.systemId,result.bodyId,result.moonId],
    ['Argos III',7,'carina','carina-d','card-iii']);
  assert.throws(()=>mountObserver(null),TypeError);
});
test('each preset uses a unit light vector at the marked local solar angle',()=>{
  assert.equal(new Set(scenes.map(s=>s.key)).size,8);
  for (const aspect of [1.6,390/844]) for (const s of scenes){
    const {radius,centerY,y,L}=camera(s,aspect);
    const ny=(y-centerY)/radius;
    assert.ok(Math.abs(ny)<1);
    assert.ok(Math.abs(Math.hypot(...L)-1)<1e-10);
    const incidence=L[1]*ny+L[2]*Math.sqrt(1-ny*ny);
    assert.ok(Math.abs(incidence-Math.sin(s.alpha*Math.PI/180))<1e-10);
  }
});
test('flat rod shadow falls with angle; no finite ratio at or below horizon',()=>{
  const ratio=d=>lightAt(1,0,d).shadow;
  assert.equal(ratio(-38),null); assert.equal(ratio(0),null);
  assert.ok(Math.abs(ratio(45)-1)<1e-10);
  assert.ok(ratio(7)>ratio(12)&&ratio(12)>ratio(64));
});
test('seeded terrain repeats exactly and accepts abort before upload',async()=>{
  const a=await terrain(256), b=await terrain(256);
  assert.deepEqual(a.data,b.data);
  assert.equal(a.data.length,256*128*2);
  const values=new Set(a.data.filter((v,i)=>i%2===0));
  assert.ok(values.size>100);
  const stop=new AbortController();stop.abort();
  await assert.rejects(terrain(256,stop.signal),{name:'AbortError'});
});
test('evidence: separate builds, 8 + 3 independent frames, no duplicates',async()=>{
  const a=await read(join(evidence,'component.json')), b=await read(join(evidence,'native.json'));
  for(const r of [a,b]){
    assert.equal(r.integrated,false);assert.equal(r.passed,true);
    assert.equal(r.route,routes[0]);assert.deepEqual(r.errors,[]);
  }
  assert.equal(a.frozenSHA256,sha(await readFile(join(evidence,'frozen.html'))));
  assert.equal(b.manifest,sha(await readFile(join(evidence,'native-build.sha256'))));
  assert.deepEqual(a.shots.map(x=>x.title),scenes.map(s=>s.title));
  assert.deepEqual(b.shots.map(x=>x.view),['orbit','orbit','solar']);
  assert.ok(b.shots.every(x=>x.moon===observerId&&x.planet==='carina-d'));
  assert.equal(b.reentry.view,'orbit'); assert.deepEqual(b.restored,b.selection);
  const shots=[...a.shots,...b.shots];
  assert.equal(new Set(shots.map(s=>s.sha256)).size,11);
  assert.equal((await readdir(evidence)).filter(n=>n.endsWith('.png')).length,shots.length);
  for(const s of shots){
    const data=await readFile(join(evidence,s.file));
    assert.equal(sha(data),s.sha256);
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[s.width,s.height]);
  }
});
