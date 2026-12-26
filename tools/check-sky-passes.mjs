import assert from 'node:assert/strict';
import { Group,Vector3,PerspectiveCamera } from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { skyFamily,createPass } from '../src/explore/sky-pass.js';
import { updateSkyLayer,passCue } from '../src/explore/sky-navigation.js';
import { readBearing } from '../src/explore/echo-bearing.js';

// The marker follows the camera, but steering instructions follow the hull.
// These can point in different directions while a pilot is looking around.
for (const [width,height] of [[1440,840],[390,844],[844,390]]) {
  const camera=new PerspectiveCamera(60,width/height,.035,55000);
  const target=new Vector3();
  const shipPos=new Vector3(), shipForward=new Vector3(0,0,-1);
  const skyPass={index:1,radius:1,at:i=>{assert.equal(i,1);return target.clone();}};
  const scene={camera,skyPass,shipPos,shipForward};
  const view={width,height,panel:{right:359,bottom:height<500?237:285},touch:width<900};
  for (const [x,y,z] of [[0,0,1],[1,0,1],[-1,0,1],[0,1,0],[0,-10,-1],[-1,1,-1]]) {
    target.set(x,y,z);
    const cue=passCue(scene,view);
    assert(cue.offscreen && Number.isFinite(cue.arrow));
    assert(Math.abs(cue.x)<1 && Math.abs(cue.y)<1);
    assert((cue.x+1)*width/2>view.panel.right || (1-cue.y)*height/2>view.panel.bottom);
    if (view.touch) assert((cue.x+1)*width/2>=145 || (1-cue.y)*height/2<=height-194);
    if (!y) assert.equal(Math.sign(cue.x),x<0?-1:1);
  }
  target.set(1,0,-1);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const reading=readBearing(skyPass,shipPos,shipForward);
  assert.equal(reading.direction,'向右');
  assert.equal(Math.round(reading.correction),45);
  assert(Math.abs(passCue(scene).x)<1e-5);
  shipForward.copy(target).normalize();
  assert(readBearing(skyPass,shipPos,shipForward).aligned);
}

const ids = new Set();
const kinds = new Set();
// These three routes follow landmarks on the native globes. Adding the
// generic plume would obscure the terrain and imply volcanic activity.
const terrainRoutes = new Map([
  ['imp-gas-moon','terraces'], ['car-ice-moon','wedge-terrain'], ['dys-lava','rift-lake'],
]);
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
    if (terrainRoutes.has(spec.id)) {
      assert.equal(p.kind,terrainRoutes.get(spec.id));
      assert.equal(layer.root.children.length,0,spec.id);
      terrainRoutes.delete(spec.id);
    } else {
      assert(layer.root.children.length>0,spec.id);
    }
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
assert.equal(terrainRoutes.size,0);
assert.equal(ids.size,82);
assert.equal(STAR_SYSTEMS.length,11);
console.log(JSON.stringify({status:'PASS',systems:STAR_SYSTEMS.length,targets:ids.size,kinds:kinds.size,manual,points,released}));
