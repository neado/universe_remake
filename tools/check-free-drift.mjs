import assert from 'node:assert/strict';
import { Group,Vector3 } from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { advancePass, endPass, planPass, passCue, togglePassGuide } from '../src/explore/sky-navigation.js';
import { driftStatus,leaveCourse,updateDrift } from '../src/explore/free-drift.js';
import { skyFamily } from '../src/explore/sky-pass.js';
import { canLand,members,sectorSystem } from '../src/explore/session-catalog.js';
import { getExpeditionBiome } from '../src/scene/surface-expedition.js';
import { discoveryForDisplay } from '../src/expedition-ledger.js';

let flightBodies=0, landable=0, nonLandable=0;
for (const sector of STAR_SYSTEMS) {
  const atlas=members(sectorSystem(sector));
  for (const spec of sector.wonders.filter(w=>w.planetType)) {
    const body=atlas.find(({body})=>body.id===spec.id)?.body;
    assert(body && skyFamily(spec),spec.id);
    assert.equal(canLand(body),!['gas','iceGiant'].includes(spec.planetType),spec.id);
    if(canLand(body)) landable++; else nonLandable++;
  }
  for(const spec of sector.wonders.filter(skyFamily)) {
    const mesh=new Group();
    mesh.position.set(...spec.pos);
    const p=planPass({mesh,spec},sector.starPos);
    const records=[];
    const scene={skyPass:p,shipPos:p.at(0),flightVelocity:new Vector3(),
      flightRenderOffset:new Vector3(),shipGroup:new Group(),shipScale:1,systemGroup:new Group(),
      currentSystemId:sector.id,archiveStore:{ledger:{discover(note){records.push(note);return true;}}}};
    p.assist=true;
    assert(leaveCourse(scene));
    assert.equal(passCue(scene),null);
    togglePassGuide(scene);
    assert(!p.assist);
    advancePass(scene,.02,scene.shipPos.clone());
    assert.equal(p.seen,0);
    updateDrift(scene,.016,true);
    assert.equal(driftStatus(scene).id,spec.id);
    assert.equal(scene.systemGroup.children.length,0);
    assert(!('wildlife' in driftStatus(scene)));
    scene.shipPos.copy(mesh.position).addScalar(p.radius);
    const count=records.length;
    updateDrift(scene,0,true);
    updateDrift(scene,.05,false);
    assert.equal(records.length,count);
    updateDrift(scene,.05,true);
    updateDrift(scene,.05,true);
    assert.deepEqual(records.map(n=>n.id),['drift:'+spec.id]);
    assert.equal(records[0].kind,'飞越');
    assert(records.every(n=>n.context.driftBody===spec.id && n.context.driftSystem===sector.id));
    scene.shipPos.copy(mesh.position).addScalar(.05*p.radius);
    advancePass(scene,.016,scene.shipPos.clone());
    assert(scene.shipPos.distanceTo(mesh.position)>p.radius);
    endPass(scene);
    assert.equal(scene.systemGroup.children.length,0);
    assert.equal(driftStatus(scene),null);
    flightBodies++;
  }
}
const old=Object.freeze({id:'encounter:sky-ray:imp-gas',kind:'相遇',name:'旧记录',
  context:{world:'奥林匹斯带环巨星',driftBody:'imp-gas',driftSystem:'imperial-core'}});
assert.deepEqual(discoveryForDisplay(old),{...old,kind:'观测',name:old.context.world});
assert.equal(discoveryForDisplay({...old,id:'landing:imp-gas-moon'}).name,'旧记录');
const moon=members(sectorSystem(STAR_SYSTEMS.find(s=>s.id==='imperial-core'))).find(x=>x.body.id==='imp-gas-moon');
const site=getExpeditionBiome('ATLAS-7:imp-gas-moon',false,moon.body.expeditionSite);
assert.equal(site.name,'cryo-basalt');
assert(!site.lavaVeins && !site.hideSkyRing);
assert.equal(site.parentColor,moon.parent.color);
assert.equal(getExpeditionBiome('ATLAS-7:mars',true,moon.body.expeditionSite).martianAtmosphere,true);
assert.equal(getExpeditionBiome('ATLAS-7:ori-ice',false,moon.body.expeditionSite).name,getExpeditionBiome('ATLAS-7:ori-ice',false).name);
console.log(JSON.stringify({result:'PASS',flightBodies,landable,nonLandable}));
