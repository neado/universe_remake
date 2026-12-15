import assert from 'node:assert/strict';
import { Group,Vector3,PerspectiveCamera } from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { skyFamily,createPass } from '../src/explore/sky-pass.js';
import { updateSkyLayer,passCue } from '../src/explore/sky-navigation.js';

const ids = new Set();
const kinds = new Set();
let points=0, manual=0, released=0;
for(const system of STAR_SYSTEMS) {
  let count=0;
  for(const spec of system.wonders) {
    const target=spec.planetType||spec.isStarAnchor||spec.isDysonAnchor||spec.isComet||spec.isPulsar;
    assert.equal(Boolean(skyFamily(spec)),Boolean(target),spec.id);
    if(!target) continue;
    const item={spec,mesh:new Group()};
    item.mesh.position.set(...spec.pos);
    if (spec.isStarAnchor&&system.opticalStar) item.mesh.userData.skyRadius=system.starRadius*.56;
    const p=createPass(item,system.starPos);
    assert(!ids.has(p.id));
    ids.add(p.id);
    kinds.add(p.kind);
    assert.equal(p.names.length,3);
    if(spec.planetType==='desert') assert.equal(p.kind,'desert');
    const ship=p.startedAt.clone();
    const camera=new PerspectiveCamera(46,16/9,.035,55000);
    camera.position.copy(ship).addScaledVector(p.aim,-1);
    camera.lookAt(p.at(0));
    camera.updateMatrixWorld();
    const scene={skyPass:p,shipPos:ship,shipForward:p.aim,camera,clock:{elapsedTime:0},wonderMeshes:[item]};
    const cue=passCue(scene);
    assert(!cue.offscreen && cue.angle===0 && Math.abs(cue.x)<1e-4 && Math.abs(cue.y)<1e-4);
    updateSkyLayer(scene,system.starPos,true);
    const layer=scene.skyLayer;
    assert.equal(layer.root.parent,item.mesh);
    assert(layer.root.children.length>0);
    assert.equal(layer.root.scale.x,p.radius);
    ship.addScaledVector(p.aim,ship.distanceTo(p.at(0)));
    assert(p.sample(ship,.016),spec.id);
    manual++;
    p.assist=true;
    const drift=new Vector3(.011,-.004,.005);
    for(let frame=0;frame<1600&&!p.done;frame++) {
      const dt=[.016,.028,.09,.04][frame%4];
      item.mesh.position.add(drift);
      ship.add(drift);
      const next=p.guide(ship,dt);
      assert(next.distanceTo(item.mesh.position)>p.radius*1.05,spec.id);
      ship.copy(next);
      p.sample(ship,dt);
    }
    assert(p.done&&!p.assist&&p.mask===7&&p.seen===7,spec.id);
    points+=p.names.length;
    assert.equal(passCue(scene),null);
    const restored=createPass(item,system.starPos,p.mask);
    assert.equal(restored.mask,7);
    assert.equal(restored.seen,0);
    assert.equal(restored.done,false);
    scene.skyPass=null;
    updateSkyLayer(scene,system.starPos,true);
    assert.equal(scene.skyLayer,layer);
    const expected=layer.root.children.length;
    let freed=0;
    layer.root.traverse(obj=>obj.geometry?.addEventListener('dispose',()=>freed++));
    updateSkyLayer(scene,system.starPos,false);
    assert.equal(freed,expected);
    assert.equal(item.mesh.children.length,0);
    released+=freed;
    count++;
  }
  assert(count>0,system.id);
}
assert.equal(ids.size,82);
assert.equal(STAR_SYSTEMS.length,11);
console.log(JSON.stringify({status:'PASS',systems:STAR_SYSTEMS.length,targets:ids.size,kinds:kinds.size,manual,points,released}));
