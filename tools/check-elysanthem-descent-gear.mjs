import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createElysanthemSkiff } from '../src/scene/elysanthem-skiff.js';
import { createAuroraDock } from '../src/scene/aurora-dock.js';

const EPS = 1e-6;
const box = (object) => new THREE.Box3().setFromObject(object);
test('three preserved contact points sit on the original dock plane', () => {
  const skiff = createElysanthemSkiff();
  const { root } = createAuroraDock(skiff);
  root.updateMatrixWorld(true);
  const gear = skiff.getObjectByName('LandingGear');
  const pads = gear.children.filter(n => n.name === 'LandingContactPad');
  assert.deepEqual(pads.map(n => [n.position.x,n.position.z]),[[-.98,1.35],[.98,1.35],[0,-2.38]]);
  assert.equal(gear.children.filter(n => n.name === 'LandingSupportRibbon').length, 3);
  for (const pad of pads) {
    assert.ok(Math.abs(box(pad).min.y - .14) < EPS, 'existing apron contact');
    assert.ok(box(pad).getSize(new THREE.Vector3()).z < .64, 'skiff pad, not a ground extension');
  }
});

test('flight mode hides the entire support assembly, no new animator or light', () => {
  const skiff = createElysanthemSkiff('flight');
  assert.equal(skiff.getObjectByName('LandingGear').visible, false);
  assert.equal(skiff.userData.engines.length, 0);
  skiff.userData.animate(1, .75, true);
  skiff.userData.setDetail('full');
  assert.equal(skiff.getObjectByName('LandingGear').visible, true);
  skiff.userData.setDetail('flight');
  assert.equal(skiff.getObjectByName('LandingGear').visible, false);
});

test('support mesh is finite, low, and clear of both rear drive exhausts', () => {
  const skiff = createElysanthemSkiff();
  const gear = skiff.getObjectByName('LandingGear');
  const bounds = box(gear);
  assert.ok(bounds.max.y < 0.01);
  assert.ok(bounds.max.z < 1.69);
  assert.ok(bounds.max.x < 1.30 && bounds.min.x > -1.30);
  for (const m of gear.children) {
    const verts = m.geometry.getAttribute('position').array;
    assert.ok(verts.every(Number.isFinite));
    assert.ok(m.geometry.getAttribute('normal').array.every(Number.isFinite));
  }
});
