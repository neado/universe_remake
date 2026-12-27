import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGalleryVistas } from '../src/scene/gallery-vistas.js';

const { root, setView, update } = createGalleryVistas();
assert.ok(root instanceof THREE.Group);
assert.equal(root.visible, false, 'original valley view starts selected and hidden');
assert.equal(setView('valley'), true);
assert.equal(root.visible, false);
for (const id of ['crab', 'aurora', 'lagoon']) {
  assert.equal(setView(id), true, `${id} view is selectable`);
  assert.equal(root.visible, true);
  assert.deepEqual(root.children.filter(node => node.visible).map(node => node.name), [id]);
  update(3.25, false);
  update(4.5, true);
  root.traverse(node => assert.equal(node.layers.mask, 1 << 7, 'vista stays on HABITAT_LAYER'));
}
assert.equal(setView('unknown'), false, 'unknown ids do not corrupt the current view');
assert.equal(root.visible, true);
setView('valley');
assert.equal(root.visible, false);
update(Number.NaN, true);
console.log(JSON.stringify({ ok: true, views: ['valley', 'crab', 'aurora', 'lagoon'], habitatLayer: 7, activeMaterials: 3 }));
