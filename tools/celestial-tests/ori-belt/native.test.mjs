// Geometry / flight-rail regression checks, not native acceptance evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createNativeEffect } from '../../../src/celestial-observers/ori-belt/native.mjs';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { sampleBodyShowcase } from '../../../src/explore/cinematic-dives.js';

const system = STAR_SYSTEMS.find((system) => system.id === 'ancient-gate');
const spec = system.wonders.find((w) => w.id === 'ori-belt');
const args = { id: spec.id, route: 'deep-approach:ori-belt', systemId: system.id };
function makeBody() {
  const body = new T.Group();
  const stock = new T.InstancedMesh(new T.DodecahedronGeometry(1, 1), new T.MeshStandardMaterial(), spec.count);
  body.userData.rockInst = stock;
  body.add(stock);
  body.position.fromArray(spec.pos);
  body.rotation.set(...spec.tilt);
  return body;
}

test('target, system, route and stock geometry must match', () => {
  const body = makeBody();
  for (const neighbor of system.wonders.filter((w) => w.id !== spec.id)) {
    assert.equal(createNativeEffect({ ...args, body, id: neighbor.id }), null);
  }
  assert.equal(createNativeEffect({ ...args, body, route: 'deep-approach:ori-gate' }), null);
  assert.equal(createNativeEffect({ ...args, body, systemId: 'imperial-core' }), null);
  assert.equal(createNativeEffect({ ...args, body: new T.Group() }), null);
  assert.equal(body.children.length, 1);
});

test('the study changes the drawn materials and submitted instance groups; close/reopen resets', () => {
  const body = makeBody();
  const original = body.userData.rockInst, geometry = original.geometry, mat = original.material;
  const fx = createNativeEffect({ ...args, body });
  const fan = body.getObjectByName('ori-belt:inclined-trail');
  assert.equal(fan.parent, body);
  assert.ok(fan.getObjectByName('ori:fractured-keel'));
  const visibleCount = () => {
    let count = 0;
    fan.traverseVisible((object) => {
      if (object.name.startsWith('ori:outcrop-')) count++;
      if (object.name.startsWith('ori:shards-')) count += object.count;
      assert.ok(!object.isLight && !object.isCamera && !object.isScene);
    });
    return count;
  };
  const resources = new Set();
  fan.traverse((object) => {
    if (object.geometry) resources.add(object.geometry);
    if (object.material) resources.add(object.material);
    if (object.isInstancedMesh) resources.add(object);
    if (object.material?.uniforms?.grains) resources.add(object.material.uniforms.grains.value);
  });
  const disposed = new Map();
  for (const r of resources) r.addEventListener('dispose', () => disposed.set(r, 1 + (disposed.get(r) || 0)));
  assert.equal(visibleCount(), 3156);
  assert.equal(fx.getReadout().mode, 0);
  assert.equal(fx.getReadout().drawnMode, null, 'No renderer ran during a CPU unit test');
  assert.equal(fx.toggle().mode, 1);
  fan.traverse((object) => {
    if (!object.name.startsWith('ori:shards-') && !object.name.startsWith('ori:outcrop-')) return;
    assert.ok(object.material.isShaderMaterial);
    assert.equal(object.material.uniforms.band.value, 1);
    assert.equal(object.material.defines.FLIGHT_ICE, 1);
    assert.ok(object.geometry.hasAttribute('strata') && object.geometry.hasAttribute('visibility'));
  });
  assert.equal(visibleCount(), 3156);
  assert.equal(fx.toggle().mode, 2);
  assert.equal(visibleCount(), 336);
  assert.equal(fx.getReadout().fragments, visibleCount());
  assert.equal(fx.setMode(-1), null);
  assert.equal(fx.setMode(3), null);
  assert.equal(fx.setMode(1.5), null);
  assert.equal(fx.getReadout().mode, 2);
  fx.dispose(); fx.dispose();
  assert.deepEqual(body.children, [original]);
  assert.equal(original.geometry, geometry); assert.equal(original.material, mat);
  assert.equal(original.visible, true);
  assert.equal(disposed.size, resources.size);
  for (const times of disposed.values()) assert.equal(times, 1);
  assert.equal(fx.toggle(), null);
  assert.equal(fx.getReadout(), null);
  const reopened = createNativeEffect({ ...args, body });
  assert.equal(reopened.getReadout().mode, 0);
  assert.equal(reopened.getReadout().fragments, 3156);
  reopened.dispose();
});

test('native rail: fixed fan through belt rotation, visible silhouettes and clear 17 s passage', () => {
  const body = makeBody(), fx = createNativeEffect({ ...args, body });
  const fan = body.getObjectByName('ori-belt:inclined-trail');
  body.updateMatrixWorld(true);
  const start = fan.matrixWorld.clone();
  body.rotation.y += 1.78;
  fx.update(0.03);
  body.updateMatrixWorld(true);
  for (let i = 0; i < 16; i++) assert.ok(Math.abs(start.elements[i] - fan.matrixWorld.elements[i]) < 1e-9);
  const spheres = [], hero = [], matrix = new T.Matrix4();
  fan.traverse((obj) => {
    if (!obj.name.startsWith('ori:outcrop-') && !obj.name.startsWith('ori:shards-')) return;
    obj.geometry.computeBoundingSphere();
    const sphere = obj.geometry.boundingSphere;
    if (obj.isInstancedMesh) {
      for (let j = 0; j < obj.count; j++) {
        obj.getMatrixAt(j, matrix);
        spheres.push(sphere.clone().applyMatrix4(matrix.premultiply(obj.matrixWorld)));
      }
    } else {
      const bound = sphere.clone().applyMatrix4(obj.matrixWorld);
      spheres.push(bound);
      hero.push(bound);
    }
  });
  const aspect = 16 / 9;
  const ctx = { THREE: T, systemId: system.id, wonders: system.wonders, aspect, starPos: system.starPos };
  const view = new T.PerspectiveCamera(54, aspect, 0.35, 55000);
  const hull = new T.Box3().setFromObject(fan.getObjectByName('ori:fractured-keel'));
  let minClearance = Infinity;
  for (let i = 0; i <= 400; i++) {
    const pose = sampleBodyShowcase(spec, i / 400, ctx);
    assert.equal(pose.mode, 'body:ori-belt');
    view.fov = pose.fov; view.updateProjectionMatrix();
    view.position.copy(pose.camWorld); view.up.copy(pose.camUpWorld);
    view.lookAt(pose.lookWorld); view.updateMatrixWorld();
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse),
    );
    assert.ok(hero.some((sphere) => frustum.intersectsSphere(sphere)), 'Empty field at ' + i);
    if (!i) assert.ok(frustum.intersectsBox(hull), 'Keel outside the starting frustum');
    for (const position of [pose.camWorld, pose.shipWorld]) {
      minClearance = Math.min(minClearance, hull.distanceToPoint(position));
      for (const sphere of spheres) minClearance = Math.min(minClearance, sphere.distanceToPoint(position));
    }
  }
  assert.ok(minClearance > 8, 'Spherical and box bounds: ' + minClearance);
  fx.dispose();
});
