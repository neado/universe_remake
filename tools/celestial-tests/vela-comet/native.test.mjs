// These scene-graph checks do not replace the independent native game run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNativeEffect } from '../../../src/celestial-observers/vela-comet/native.mjs';
import { exhaust, wind } from '../../../src/celestial-observers/vela-comet/nucleus.mjs';

function fixture() {
  const body = new THREE.Group();
  body.position.set(1640, 260, 1520);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2), new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(-1, .28, -.8).normalize() } },
  }));
  const coma = new THREE.Mesh(new THREE.PlaneGeometry());
  coma.visible = false;
  body.add(core, coma, ...[1, 2].map(() => new THREE.Mesh(new THREE.CylinderGeometry())));
  return { body, id: 'vela-comet', radius: 5.6, systemId: 'vela-pulsar', route: 'deep-approach:vela-comet' };
}

test('wrong system, body, route, and malformed mount leave the game graph alone', () => {
  const config = fixture();
  for (const change of [
    { id: 'vela-ice' }, { systemId: 'imperial-core' }, { route: 'deep-approach:imp-comet' },
    { radius: 0 }, { radius: Infinity }, { radius: NaN }, { body: null },
  ]) assert.equal(createNativeEffect({ ...config, ...change }), null);
  assert.deepEqual(config.body.children.map(m => m.visible), [true, false, true, true]);
});

test('one actual native group, indexed nucleus, depth-tested tails, registered vent roots and dust', () => {
  const config = fixture(), { body } = config;
  const effect = createNativeEffect(config);
  assert.equal(createNativeEffect(config), effect);
  assert.equal(body.children.length, 5);
  const group = body.children.at(-1);
  const [core, ion, dust, vents, grains] = group.children;
  assert.equal(group.parent, body);
  assert.ok(Math.abs(group.scale.x - .64 * 5.6) < 1e-6);
  assert.equal(core.material.depthWrite, true);
  for (const mesh of group.children) {
    assert.equal(mesh.material.depthTest, true);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    if (mesh !== core) assert.equal(mesh.material.depthWrite, false);
  }
  for (const mesh of [core, ion, dust, vents]) {
    const pos = mesh.geometry.getAttribute('position');
    assert.ok(mesh.geometry.index.count > 2000);
    assert.ok(mesh.geometry.index.array.every(n => n >= 0 && n < pos.count));
  }
  const roots = vents.geometry.attributes.position;
  for (let j = 0; j < exhaust.length; ++j) {
    const origin = new THREE.Vector3().fromBufferAttribute(roots, j * roots.count / exhaust.length);
    assert.ok(origin.distanceTo(new THREE.Vector3(...exhaust[j].point)) < 1e-6);
  }
  assert.equal(grains.isPoints, true);
  assert.equal(grains.geometry.attributes.position.count, 7600);
  assert.equal(effect.getReadout().nucleusTriangles, core.geometry.index.count / 3);
  effect.dispose();
});

test('native compare changes the actual draw list, pass gains and nucleus material; reset is reversible', () => {
  const config = fixture();
  const effect = createNativeEffect(config);
  const [core, ion, dust, vents, grains] = config.body.children.at(-1).children;
  const initial = effect.getReadout();
  assert.equal(initial.mode, 0);
  assert.deepEqual([ion, dust, grains].map(m => m.visible), [true, true, true]);
  assert.equal(effect.toggle().mode, 1);
  assert.equal(ion.material.uniforms.gain.value, 2.65);
  assert.equal(vents.material.uniforms.gain.value, 1.65);
  assert.equal(core.material.uniforms.channel.value, 1);
  assert.deepEqual([ion, dust, grains].map(m => m.visible), [true, false, false]);
  assert.equal(effect.getReadout().filamentTriangles, (ion.geometry.index.count + vents.geometry.index.count) / 3);
  assert.equal(effect.toggle().mode, 2);
  assert.deepEqual([ion, dust, grains].map(m => m.visible), [false, true, true]);
  assert.equal(core.material.uniforms.channel.value, 2);
  assert.equal(dust.material.uniforms.gain.value, 2.45);
  assert.equal(grains.material.uniforms.gain.value, 2.5);
  assert.equal(effect.getReadout().grains, grains.geometry.attributes.position.count);
  for (const invalid of [-1, .5, 3, '0', null]) assert.equal(effect.setMode(invalid), null);
  assert.equal(effect.getReadout().mode, 2);
  assert.deepEqual(effect.toggle(), initial);
  effect.setMode(1);
  assert.deepEqual(effect.setMode(0), initial);
  effect.dispose();
});

test('wind axis follows the moving body’s live light; a paused frame does not advect the grains', () => {
  const config = fixture();
  const effect = createNativeEffect(config);
  const group = config.body.children.at(-1);
  const clock = group.children[1].material.uniforms.age;
  const light = config.body.children[0].material.uniforms.uLight.value;
  for (const v of [[.8, -.6, 0], [0, -1, 0], [-.6, 0, .8]]) {
    light.set(...v);
    effect.update(.04);
    const axis = new THREE.Vector3(...wind).applyQuaternion(group.quaternion);
    assert.ok(axis.dot(light) < -.999999);
    assert.deepEqual(light.toArray(), v);
    assert.equal(clock, group.children.at(-1).material.uniforms.age);
  }
  assert.ok(Math.abs(clock.value - .12) < 1e-9);
  effect.update(0);
  effect.update(NaN);
  assert.ok(Math.abs(clock.value - .12) < 1e-9);
  effect.dispose();
});

test('exit restores the previous exact visibility and resources once; reopening is clean', () => {
  const config = fixture();
  const extra = new THREE.Group();
  config.body.add(extra);
  const initialChildren = [...config.body.children];
  const effect = createNativeEffect(config);
  const group = config.body.children.at(-1);
  const owned = group.children.flatMap(x => [x.geometry, x.material]);
  owned.push(group.children[0].material.uniforms.mist.value);
  let freed = 0;
  owned.forEach(o => o.addEventListener('dispose', () => ++freed));
  assert.deepEqual(initialChildren.map(m => m.visible), [false, false, false, false, true]);
  effect.toggle();
  effect.dispose();
  effect.dispose();
  assert.equal(freed, owned.length);
  assert.deepEqual(config.body.children, initialChildren);
  assert.deepEqual(config.body.children.map(m => m.visible), [true, false, true, true, true]);
  assert.equal(effect.getReadout(), null);
  assert.equal(effect.toggle(), null);
  assert.equal(group.parent, null);
  const reopened = createNativeEffect(config);
  assert.notEqual(reopened, effect);
  assert.equal(reopened.getReadout().mode, 0);
  assert.equal(config.body.children.at(-1).children[1].material.uniforms.age.value, 0);
  reopened.dispose();
});

test('unknown sibling shapes are not hidden or disposed; fallback director tracks orbital changes', () => {
  const config = fixture();
  config.body.clear();
  const unrelated = new THREE.Group();
  config.body.add(unrelated);
  const effect = createNativeEffect(config);
  assert.ok(unrelated.visible);
  config.body.position.set(64, 16, -260);
  effect.update(.05);
  const axis = new THREE.Vector3(...wind).applyQuaternion(config.body.children.at(-1).quaternion);
  assert.ok(axis.x > .99999);
  effect.dispose();
  assert.deepEqual(config.body.children, [unrelated]);
});
