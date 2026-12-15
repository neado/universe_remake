import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { COSMIC_WONDERS_CATALOG as catalog } from '../src/data/cosmic-wonders-catalog.js';
import { FLIGHT_SITES, FLYBYS, flybyFor, routeEntry } from '../src/atlas-flybys.js';
import { newFlight, advanceFlight, pilot, finished, steer, markId, zonePosition, MAX_SPEED, LIMIT } from '../src/wild-flight.js';
import { REMNANT } from '../src/remnant-flight.js';
import { ExpeditionLedger } from '../src/expedition-ledger.js';
import { createWonderExpedition } from '../src/wonder-expedition.js';

const targets=new Map();
for (const w of catalog) {
  const site=flybyFor(w.systemId,w.targetId);
  assert.ok(site, w.id);
  assert.ok(FLIGHT_SITES.includes(site)||site===REMNANT, w.id);
  const key=w.systemId+'/'+w.targetId;
  if(targets.has(key))assert.equal(site,targets.get(key));
  targets.set(key,site);
}
assert.equal(new Set(targets.values()).size,targets.size);
assert.equal(new Set(FLIGHT_SITES.map(s=>s.id)).size,FLIGHT_SITES.length);
assert.equal(flybyFor('other','earth'),undefined);
assert.equal(flybyFor('crab-nebula'),REMNANT);
const stored=new Map();
const storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
const ledger=new ExpeditionLedger({ storage });
const empty=new Set(), position=new Vector3(), center=new Vector3(0,0,-70);
const origin=new Vector3();
let tours=0;
for (const site of FLIGHT_SITES) {
  assert.equal(routeEntry('#'+site.id),site);
  assert.equal(site.zones.length,3);
  for(const start of [0,1,2]){
    const d=newFlight(site);
    d.target=start;
    const found=[];
    pilot(d);
    for(let i=0; i<800 && !finished(d); i++){
      const dt=[1/60,1/30,.16,.031][i%4];
      advanceFlight(d,dt,empty,[],idx=>{
        const z=site.zones[idx];
        assert.ok(zonePosition(d,idx,position).distanceTo(d.pos)<=z.radius);
        assert.ok(!found.includes(idx));
        found.push(idx);
        if(start===0)ledger.discover({id:markId(site,idx),name:z.name,kind:'自由飞行',context:{sector:site.id}});
      });
      assert.ok(d.pos.distanceTo(center)<=LIMIT && Number.isFinite(d.yaw+d.pitch+d.velocity.length()),site.id);
    }
    assert.ok(finished(d) && d.framing && d.event>0 && !d.pilot,site.id+' / '+start+' / '+found);
    assert.equal(found.length,3);
    for(let i=0;i<60;i++)advanceFlight(d,1/30,empty,[],assert.fail);
    assert.ok(d.pullback>.97);
    steer(d,.13,-.11);
    assert.equal(d.framing,false);
    d.paused=true;
    const held=d.pos.clone();
    advanceFlight(d,.15,new Set(['KeyW']),[],assert.fail);
    assert.deepEqual(d.pos,held);
    tours++;
  }
  const manual=newFlight(site);
  advanceFlight(manual,.2,new Set(['ShiftLeft']),[],assert.fail);
  assert.equal(manual.throttle,MAX_SPEED);
  assert.ok(manual.pos.distanceTo(origin)>0);
  advanceFlight(manual,.08,new Set(['KeyS']),[],assert.fail);
  assert.equal(manual.throttle,0);
  if(site.atlas) {
    const s=newFlight(site);
    s.pos.copy(site.bodies[0].center);
    advanceFlight(s,.05,empty,[],assert.fail);
    assert.ok(s.pos.distanceTo(site.bodies[0].center)>=site.bodies[0].radius+2);
  }
}
const restored=new ExpeditionLedger({storage});
const expedition=createWonderExpedition({ledger:restored});
for(const site of FLIGHT_SITES){
  assert.ok(finished(newFlight(site,id=>restored.state.discoveries.some(v=>v.id===id))),site.id);
  assert.equal(expedition.isDiscovered(site.wonder),false);
}
console.log(JSON.stringify({status:'PASS',entries:catalog.length,targets:targets.size,templates:FLYBYS.length,tours,discoveries:restored.state.discoveries.length}));
