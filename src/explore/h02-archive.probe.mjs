import assert from 'node:assert/strict';
import { createRainArchive } from './h02-archive.js';
import { createIceSample } from './h02-transfer.js';

const old=['atlas-drift-ledger-v2','atlas_drift_explore_archive_v1'];
const keys=new Map(old.map(k=>[k,'player-owned-bytes'])), history=[];
const storage={
  getItem(key){return keys.get(key)??null;},
  setItem(key,value){keys.set(key,value);history.push([key,value]);}
};
const lock={active:false,async request(_key,options,fn) {
  assert.deepEqual(options,{mode:'exclusive',ifAvailable:true});
  if (this.active)return fn(null);
  this.active=true;await Promise.resolve();
  try{return fn({});}finally{this.active=false;}
}};
const slot='isolated-slot', db=()=>createRainArchive(slot,storage,lock);
const feet={x:-.78,z:0}, step=()=>new Promise(resolve=>setImmediate(resolve));
const a=createIceSample(db()),b=createIceSample(db());
assert.ok(a.collect(true) && b.collect(true));
assert.equal(a.deliver(feet,false),false);
assert.ok(a.deliver(feet,true)&&b.deliver(feet,true));
await step();
assert.equal(history.length,1,'two tabs cannot write the same receipt from a stale read');
assert.equal(a.read(feet).phase,'delivered');
assert.match(b.read(feet).storageStatus,/另一标签/);
b.tick(2);assert.equal(b.read(feet).phase,'delivered');
assert.doesNotMatch(b.read(feet).storageStatus,/另一标签/,'fresh durable phase clears an obsolete notice');
assert.ok(a.divert(feet)&&b.divert(feet));
await step();assert.equal(history.length,2,'only first rain wins');
assert.equal(a.read(feet).rainElapsed,0);
assert.equal(b.read(feet).rainElapsed,Infinity);
b.tick(2);assert.equal(b.read(feet).phase,'recorded');
assert.doesNotMatch(b.read(feet).storageStatus,/另一标签/,'fresh durable phase clears an obsolete notice');
assert.equal(b.divert(feet),false);
const reload=createIceSample(db());
assert.ok(reload.read(feet).waterline);
assert.equal(reload.read(feet).rainElapsed,Infinity);
const other=createIceSample(createRainArchive('other-slot',storage,lock));
assert.equal(other.read(feet).phase,'waiting');
assert.deepEqual(old.map(k=>keys.get(k)),['player-owned-bytes','player-owned-bytes']);
const aborted=()=>{
  const sample=createIceSample(createRainArchive('abort-slot',storage,lock));
  assert.ok(sample.collect(true));
  assert.ok(sample.deliver(feet,true));
  sample.returnSample();
  sample.dispose();
};
aborted();await step();
assert.ok(!keys.has('atlas-drift/h02-rain-v1:abort-slot'));
keys.set('atlas-drift/h02-rain-v1:invalid','unrecognized-record');
const broken=createIceSample(createRainArchive('invalid',storage,lock));
assert.ok(broken.collect(true) && broken.deliver(feet,true));
await step();assert.equal(keys.get('atlas-drift/h02-rain-v1:invalid'),'unrecognized-record');
assert.equal(broken.read(feet).phase,'waiting');
assert.ok(broken.read(feet).inHand);
assert.match(broken.read(feet).storageStatus,/未能保存/);
const memory=createIceSample(createRainArchive('visit-only',storage,null));
assert.match(memory.read(feet).storageStatus,/仅本次访问/);
assert.ok(memory.collect(true)&&memory.deliver(feet,true)&&memory.divert(feet));
assert.ok(memory.read(feet).waterline);
assert.equal(history.length,2,'never touches other stores or resets a stale value');

// Policy denies Web Locks or storage. Do not claim a saved receipt, consume
// the sample, fire a transient effect, or block evacuation.
for(const fault of ['lock-denied','read-error','write-error']){
  let n=0;
  const badLock=fault==='lock-denied'?{request(){return Promise.reject(new Error('denied'));}}:lock;
  const badStore={
    getItem(){if(fault==='read-error')throw Error('read unavailable');return null;},
    setItem(){n++;if(fault==='write-error')throw Error('quota');}
  };
  const cargo=createIceSample(createRainArchive('fail-'+fault,badStore,badLock));
  assert.ok(cargo.collect(true));
  assert.ok(cargo.deliver(feet,true));
  await step();
  assert.equal(cargo.read(feet).phase,'waiting');
  assert.equal(cargo.read(feet).inHand,true);
  assert.equal(cargo.read(feet).rainElapsed,Infinity);
  assert.match(cargo.read(feet).storageStatus,/未能保存/);
  assert.equal(n,fault==='write-error'?1:0);
  cargo.returnSample();cargo.dispose();
  assert.equal(cargo.read(feet).inHand,false);
}
// A closed view must not commit after an outstanding lock eventually opens.
let finish;
const deferred={request(_k,_o,cb){return new Promise(resolve=>{finish=()=>resolve(cb({}));});}};
const stale=createIceSample(createRainArchive('stale',storage,deferred));
assert.ok(stale.collect(true));
assert.ok(stale.deliver(feet,true));
await step();
stale.returnSample();stale.dispose();
const reenter=createIceSample(createRainArchive('stale',storage,lock));
assert.ok(reenter.collect(true)&&reenter.deliver(feet,true));
await step();assert.equal(reenter.read(feet).phase,'delivered');
finish();
await step();
assert.equal(history.filter(([key])=>key.endsWith(':stale')).length,1);
assert.equal(createIceSample(createRainArchive('stale',storage,lock)).read(feet).phase,'delivered');
console.log('PASS · isolated same-slot two-tab no overwrite, rain once, reload, abort, malformed data is untouched, unavailable storage truthfully ephemeral');
