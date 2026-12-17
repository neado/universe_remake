import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { createNativeEffect } from '../../../src/celestial-observers/bet-carbon/native.mjs';

// CPU integration contracts, *not* browser acceptance or a native frame.
const system = STAR_SYSTEMS.find(s => s.id === 'betelgeuse-supergiant');
const spec = system.wonders.find(w => w.id === 'bet-carbon');
const route = 'deep-approach:bet-carbon';
function planet() {
  const body = new Group();
  const uLight = { value: new Vector3(...system.starPos).sub(new Vector3(...spec.pos)).normalize() };
  const material = new ShaderMaterial({ uniforms: { uLight } });
  const geometry = new SphereGeometry(spec.radius,80,52);
  const mesh = new Mesh(geometry, material);
  body.add(mesh);
  body.userData.planetBody = mesh;
  body.position.fromArray(spec.pos);
  return { mesh, material, geometry, uLight, args: {
    body, radius: spec.radius, systemId: system.id, id: spec.id, route,
  }};
}

test('catalog + queue agree on the unique route; all same-system neighbours refused', () => {
  const { targets } = JSON.parse(readFileSync(new URL('../../../coordination/targets.json',import.meta.url)));
  const target = targets.find(t => t.id === spec.id);
  assert.equal(target.system,system.id);
  assert.deepEqual(target.routes,[route]);
  assert.equal(spec.planetType,'obsidian');
  const { mesh, args, material } = planet();
  for (const w of system.wonders.filter(w => w.id !== spec.id)) {
    assert.equal(createNativeEffect({...args, id:w.id}),null);
    assert.equal(createNativeEffect({...args, route:'deep-approach:'+w.id}),null);
  }
  for (const patch of [{ systemId:'cygnus-binary' },{ body:null },{ radius:NaN },{ radius:0 }]) {
    assert.equal(createNativeEffect({...args,...patch}),null);
  }
  assert.equal(mesh.material,material);
});

test('mode selects a live uniform on the actual rotating mesh, not a second sphere', () => {
  const { args, mesh, material, geometry, uLight } = planet();
  const api = createNativeEffect(args);
  const surface = mesh.material;
  assert.notEqual(surface,material);
  assert.equal(surface.isShaderMaterial,true);
  assert.equal(mesh.geometry,geometry);
  assert.deepEqual(args.body.children,[mesh]);
  assert.equal(mesh.children.length,0);
  assert.equal(surface.uniforms.uLight,uLight);
  const sun = new Vector3(1,.2,.3).normalize();
  uLight.value.copy(sun);
  api.update(.03);
  assert.deepEqual(surface.uniforms.uLight.value,sun);
  assert.equal(createNativeEffect({...args,body:mesh}),null);
  assert.equal(api.getReadout().mode,0);
  assert.equal(api.getReadout().lastDrawnMode,null);
  api.toggle();
  assert.equal(surface.uniforms.uAnalyzer.value,1);
  assert.equal(api.getReadout().mode,1);
  assert.equal(api.getReadout().lastDrawnMode,null,'selecting does not count as drawing');
  assert.equal(api.getReadout().draws,0);
  api.setMode(-1);
  assert.equal(surface.uniforms.uAnalyzer.value,1);
  api.setMode(0);
  assert.equal(surface.uniforms.uAnalyzer.value,0);
  assert.equal(api.getReadout().channel,'main-renderer');
  args.body.visible=false;
  assert.equal(api.getReadout().visible,false);
  api.dispose();
});

test('disposal is idempotent, restores the prior callback, and releases only owned GPU assets', () => {
  const { args, mesh, material, geometry } = planet();
  const hook=()=>{};
  mesh.onAfterRender=hook;
  const api=createNativeEffect(args);
  let own=0, shared=0;
  for (const o of [mesh.material,mesh.material.uniforms.uField.value]) {
    o.addEventListener('dispose',()=>own++);
  }
  for (const o of [geometry,material]) o.addEventListener('dispose',()=>shared++);
  api.toggle();
  api.dispose();
  api.dispose();
  assert.equal(own,2);
  assert.equal(shared,0);
  assert.equal(mesh.material,material);
  assert.equal(mesh.onAfterRender,hook);
  assert.equal(api.getReadout().visible,false);
  const reopened=createNativeEffect(args);
  api.toggle();
  assert.equal(reopened.getReadout().mode,0);
  assert.equal(reopened.getReadout().lastDrawnMode,null);
  reopened.dispose();
});

test('later handoffs keep their material and callback, even on stale cleanup', () => {
  const { mesh,args } = planet();
  const api=createNativeEffect({...args,body:mesh});
  const next=new ShaderMaterial();
  const laterHook=()=>{};
  mesh.material=next;
  mesh.onAfterRender=laterHook;
  api.toggle();
  api.dispose();
  assert.equal(mesh.material,next);
  assert.equal(mesh.onAfterRender,laterHook);
});
