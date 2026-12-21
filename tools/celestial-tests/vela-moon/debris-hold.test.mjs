import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { createNativeSixFlight } from '../../../src/explore/native-six-flight.js';
import { updateSkyLayer } from '../../../src/explore/sky-navigation.js';

// Calls real production control listeners and real Three.js debris material
// in a CPU-only stand-in. This intentionally does not claim rendered evidence.
function docStandIn() {
  const doc = {};
  class E {
    constructor(tag) {
      Object.assign(this, {tagName:tag.toUpperCase(), children:[], style:{}, dataset:{}, attrs:{}, hidden:false, events:{}, isConnected:true});
    }
    append(...children) { this.children.push(...children); }
    setAttribute(k,v) { this.attrs[k]=v; }
    hasAttribute(k) { return k in this.attrs; }
    contains(e) { return e===this || this.children.some(x=>x instanceof E && x.contains(e)); }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    addEventListener(k,f) { this.events[k]=f; }
  }
  doc.createElement=tag=>new E(tag);
  doc.body=new E('body');
  doc.activeElement=doc.body;
  return doc;
}

const sys=STAR_SYSTEMS.find(x=>x.id==='vela-pulsar');
const star=sys.starPos;
function createItem(id,override={}) {
  const spec={...sys.wonders.find(w=>w.id===id), ...override};
  const mesh=new T.Group();
  const rock=new T.Mesh(new T.SphereGeometry(spec.radius,16,8),new T.MeshBasicMaterial());
  mesh.position.set(...spec.pos);
  mesh.add(rock);
  mesh.userData.planetBody=rock;
  return { spec, mesh, rock };
}
function makeScene(id='vela-moon', extra={}) {
  const items=['vela-moon','vela-lava','vela-toxic'].map(x=>createItem(x));
  if (extra.otherMoon) items.push(createItem('vela-moon',{id:'occlusion-control-moon',pos:[1,2,3]}));
  const activate = id => ({active:true,paused:false,systemId:'vela-pulsar',mode:'body:'+id,bodyId:id,u:0});
  const moon=items[0];
  const scene={
    currentSystemId:'vela-pulsar', warpState:'idle', wonderMeshes:items,
    clock:{elapsedTime:0},shipPos:new T.Vector3(),camera:{position:new T.Vector3(), quaternion:new T.Quaternion(),fov:46},
    stopWonderDive() { this.wonderDive.active=false; },
  };
  function drive(id) {
    const item=items.find(x=>x.spec.id===id);
    assert(item);
    scene.wonderDive=activate(id);
    scene.lockedWonderId=id;
    scene.camera.position.copy(item.mesh.position).add(new T.Vector3(0,0,1));
    scene.shipPos.copy(scene.camera.position);
  }
  drive(id);
  return {scene,items,moon,drive};
}
function readTime(scene) {
  const draw=scene.skyLayer.root.children.find(o=>o.material?.uniforms?.t);
  return draw.material.uniforms.t.value;
}

test('real controls freeze existing moon foreground at the real hold time and preserve brightness intent', () => {
  const {scene,moon}=makeScene();
  const originalG=moon.rock.geometry, originalM=moon.rock.material;
  const doc=docStandIn(),canvas=doc.createElement('canvas');canvas.focus();
  const host=createNativeSixFlight(doc,scene,canvas,()=>{});
  const hood=doc.body.children[0];
  const visitAll=x=>[x,...x.children.filter(e=>typeof e==='object').flatMap(visitAll)];
  const control=key=>visitAll(hood).find(e=>e.dataset.nativeFlightAction===key);
  const pressG=()=>host.handleKey({target:canvas,code:'KeyG',preventDefault(){}});
  const world = (time) => {
    scene.clock.elapsedTime=time;
    updateSkyLayer(scene,star,true);
    host.sync(0);
    return readTime(scene);
  };
  assert.equal(world(7.5),7.5);
  const layer=scene.skyLayer;
  const points=layer.root.children.find(x=>x.isPoints);
  assert.equal(points.geometry.getAttribute('position').count,8400);
  assert.equal(points.parent,layer.root);
  assert.equal(hood.dataset.route,'deep-approach:vela-moon');
  const read=()=>JSON.parse(hood.dataset.rendererState);
  const defaultMaterial=read();
  // Exact test fixture from the refined combined surface, not pixel brightness:
  // the vertex-weight sum is unnormalized and depends on tessellation density.
  // The independent scarp-projection test guards area-weighted emission coverage.
  assert.equal(defaultMaterial.excitation,1);
  assert.equal(defaultMaterial.peakEmissionWeight,.99954);
  assert.equal(defaultMaterial.emissiveVertexWeight,586.618);
  assert.equal(defaultMaterial.vertices,71467);
  assert.equal(defaultMaterial.deepestR,-.10375);
  assert.notEqual(moon.rock.geometry,originalG);
  assert.equal(control('compare').hidden,true);
  assert.equal(world(9),9); // Default/no G remains live.
  assert.equal(pressG(),true);assert.equal(doc.activeElement,control('compare'));
  assert.equal(scene.nativeObservationHold,undefined);assert.equal(world(10),10); // Open G alone is still live.
  control('scrub').value='47';control('scrub').events.input();
  assert.equal(scene.wonderDive.u,0.47);
  assert.equal(scene.nativeObservationHold.elapsed,10);
  assert.equal(scene.nativeObservationHold.dive,scene.wonderDive);
  assert.equal(scene.wonderDive.paused,true);
  assert.equal(world(10.25),10);assert.equal(world(45),10);
  const g=moon.rock.geometry,m=moon.rock.material;
  control('compare').events.click();
  assert.equal(read().excitation,0);assert.equal(read().emissiveVertexWeight,0);assert.equal(world(46),10);
  control('compare').events.click();
  assert.deepEqual(read(),defaultMaterial);assert.equal(world(47),10);
  assert.equal(moon.rock.geometry,g);assert.equal(moon.rock.material,m);
  assert.equal(scene.skyLayer,layer);assert.equal(scene.skyLayer.root.children.find(x=>x.isPoints),points);
  assert.equal(layer.root.visible,true);assert.equal(hood.hidden,false);
  control('hold').events.click();  // Player resumes, without closing the panel.
  assert.equal(scene.nativeObservationHold,null);assert.equal(scene.wonderDive.paused,false);
  assert.equal(world(48),10);assert.equal(world(48.5),10.5);
  control('hold').events.click(); // Explicit hold at a later displayed phase.
  assert.equal(scene.nativeObservationHold.elapsed,48.5);assert.equal(world(70),10.5);
  control('compare').events.click();assert.equal(read().excitation,0);
  assert.equal(pressG(),true);assert.equal(read().excitation,1);
  assert.equal(doc.activeElement,canvas);assert.equal(scene.nativeObservationHold,null);
  assert.equal(world(71),10.5);assert.equal(world(72),11.5);
  assert.equal(pressG(),true);control('hold').events.click();assert.equal(world(75),11.5);
  control('exit').events.click();assert.equal(scene.wonderDive.active,false);assert.equal(scene.nativeObservationHold,null);
  assert.equal(moon.rock.geometry,originalG);assert.equal(moon.rock.material,originalM);
  assert.equal(doc.activeElement,canvas);
  assert.equal(world(76),11.5);assert.equal(world(77),12.5); // Same nearby layer remains live after flight exit.
  assert.equal(scene.skyLayer,layer);
});

test('a stale hold never freezes; disposing and coming back mounts a fresh live layer', () => {
  const {scene,drive}=makeScene();
  const frame=(t)=>{scene.clock.elapsedTime=t;updateSkyLayer(scene,star,true);return readTime(scene);};
  assert.equal(frame(20),20);
  const first=scene.skyLayer;
  const stale={...scene.wonderDive};
  scene.nativeObservationHold={dive:stale,elapsed:20};
  assert.equal(frame(21),21);
  scene.nativeObservationHold={dive:scene.wonderDive,elapsed:21};
  assert.equal(frame(30),21);
  drive('vela-toxic'); // Same system, but actual target mesh changed.
  assert.equal(frame(31),31);assert.equal(scene.skyLayer.item.spec.id,'vela-toxic');
  assert.equal(first.root.parent,null);
  drive('vela-moon'); // Old hold is the wrong dive IDENTITY on reentry.
  assert.equal(frame(32),32);assert.equal(scene.skyLayer.item.spec.id,'vela-moon');
  assert.notEqual(scene.skyLayer,first);
  assert.equal(frame(33),33);
});

test('neighbour Vela lava/Toxic, other body family, and wrong Vela mode/system stay live', () => {
  const {scene,drive}=makeScene('vela-lava',{otherMoon:true});
  let now=30;
  function assertLive() {
    scene.nativeObservationHold={dive:scene.wonderDive,elapsed:1};
    scene.clock.elapsedTime=now++;
    updateSkyLayer(scene,star,true);
    assert.equal(readTime(scene),scene.clock.elapsedTime);
  }
  assertLive();
  assert.equal(scene.skyLayer.item.spec.id,'vela-lava');
  drive('vela-toxic');assertLive();assert.equal(scene.skyLayer.item.spec.id,'vela-toxic');
  drive('occlusion-control-moon');assertLive();assert.equal(scene.skyLayer.item.spec.id,'occlusion-control-moon');
  drive('vela-moon');scene.wonderDive.mode='wrong:vela-moon';assertLive();
  scene.wonderDive.mode='body:vela-moon';scene.currentSystemId='trappist-seven';assertLive();
  scene.currentSystemId='vela-pulsar';scene.warpState='leaving';assertLive();
});
