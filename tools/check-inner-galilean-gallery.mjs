// Exercise the real gallery adapters with a centre ray in model space.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SHOWCASE_WORLDS } from '../src/gallery/solar-worlds.js';
import { IO_PELE, IO_PILLAN, ioDirection } from '../src/scene/io-natural-surface.js';
import { europaGalleryPatches } from '../src/scene/planet-surfaces.js';
import { disposeResource } from '../src/scene/dispose-utils.js';

// Look for ruler-straight cuts before the shader warps the ice. A straight
// run crosses all 33 scanlines within one texel of its endpoint chord.
// Scan both ways so a horizontal edge is measured as well as a vertical one.
function checkFractureEdges({ data, width, height }, patch) {
  const lo = Math.floor(height / 8), hi = height - lo, span = 32;
  let tested = 0, straight = 0;
  for (const transpose of [false, true]) {
    const rows = [];
    for (let v = lo; v < hi; v++) {
      const row = [];
      const at = u => data[4 * ((transpose ? u : v) * width + patch * height + (transpose ? v : u))];
      for (let u = lo; u < hi - 1; u++) {
        const a = at(u), b = at(u + 1);
        if ((a >= 160) !== (b >= 160)) row.push({ x: u + (160 - a) / (b - a), rising: b > a });
      }
      rows.push(row);
    }
    for (let y = 0; y + span < rows.length; y++) {
      for (const edge of rows[y]) {
        tested++;
        const matches = rows[y + span].some(end => {
          const slope = (end.x - edge.x) / span;
          if (edge.rising !== end.rising || Math.abs(slope) > 1) return false;
          for (let i = 1; i < span; i++) {
            const x = edge.x + slope * i;
            if (!rows[y + i].some(p => p.rising === edge.rising && Math.abs(p.x - x) <= 1)) return false;
          }
          return true;
        });
        if (matches) straight++;
      }
    }
  }
  // The previous straight cuts matched 9–11% of starts on every patch.
  assert(tested > 0 && straight / tested < .02, 'Too many straight ice edges in patch ' + patch);
}

// Scan the visible centre of each ice field. There must be short fragments
// as well as continuous slabs, with a different layout at every camera.
function checkIceFields(map) {
  assert(map.isDataTexture && map.generateMipmaps);
  assert.equal(map.minFilter, THREE.LinearMipmapLinearFilter);
  const { data, width, height } = map.image;
  assert.equal(width, 3 * height);
  const samples = new Set();
  for (let patch = 0; patch < 3; patch++) {
    checkFractureEdges(map.image, patch);
    const spans = [];
    const lo = Math.floor(height * .3125), hi = height - lo;
    for (let y = lo; y < hi; y += 5) {
      let run = 0;
      for (let x = lo; x < hi; x++) {
        const k = 4 * (width * y + patch * height + x);
        const coverage = data[k];
        assert(Math.max(data[k + 1], data[k + 2], data[k + 3]) <= coverage);
        if (coverage > 205) run++;
        else if (run) { spans.push(run); run = 0; }
      }
    }
    assert(spans.filter(n => n <= height / 64).length > 10);
    assert(spans.filter(n => n >= height / 16).length > 10);
    samples.add(spans.join(','));
  }
  assert.equal(samples.size, 3);
}

const targets = {
  'sol-io': [ioDirection(IO_PELE), ioDirection(IO_PILLAN)],
  'sol-europa': [europaGalleryPatches.west, europaGalleryPatches.east, europaGalleryPatches.farSide],
};
const camera = new THREE.PerspectiveCamera(6, 1.6, .01, 100);
camera.position.z = 50;
camera.updateMatrixWorld();
const ray = new THREE.Raycaster();
ray.setFromCamera(new THREE.Vector2(), camera);
const checked = {};
for (const [id, vectors] of Object.entries(targets)) {
  const entries = SHOWCASE_WORLDS.filter(entry => entry.id === id);
  assert.equal(entries.length, 1);
  const open = () => entries[0].load(THREE, 2.8);
  const mesh = await open();
  const { galleryView: view, galleryModes: modes } = mesh.userData;
  assert.equal(mesh.material.defines.IO_GALLERY_DETAIL, id === 'sol-io' ? 1 : undefined);
  assert.equal(view.sites.length, 4);
  assert.equal(view.readout(camera), '程序地貌 · 全球');
  assert.equal(view.zoomForAspect(), 1);
  for (let i = 1; i < view.sites.length; i++) {
    view.focus(i);
    mesh.updateMatrixWorld(true);
    const [hit] = ray.intersectObject(mesh);
    const p = mesh.worldToLocal(hit.point).normalize();
    if (i <= vectors.length) {
      const expected = new THREE.Vector3(...vectors[i - 1]).normalize();
      assert(p.distanceTo(expected) < 1e-6, view.sites[i]);
    } else assert(p.z < -.99);
    assert.equal(view.readout(camera), '程序地貌 · ' + view.sites[i]);
    assert(view.zoomForAspect() > 1);
  }
  const second = await open();
  const { uLight, uIceMode } = mesh.material.uniforms;
  const sun = uLight.value.clone();
  for (const [i, name] of ['natural', 'left', 'right', 'albedo'].entries()) {
    modes.set(name);
    assert.equal(modes.current, name);
    assert.equal(uIceMode.value, i);
    assert(sun.equals(uLight.value));
    assert.equal(second.material.uniforms.uIceMode.value, 0);
  }
  modes.set('unknown');
  assert.equal(modes.current, 'albedo');
  view.focus(0);
  assert.equal(view.readout(camera), '程序地貌 · 全球');
  const disposed = [];
  const disposedBearings = [];
  if (id === 'sol-europa') {
    const maps = [mesh, second].map(m => m.material.uniforms.uEuropaRafts.value);
    assert(maps[0] !== maps[1] && maps[0].image.data === maps[1].image.data);
    checkIceFields(maps[0]);
    maps.forEach((map, i) => map.addEventListener('dispose', () => disposed.push(i)));
    const directions = [mesh, second].map(m => m.material.uniforms.uEuropaBearing.value);
    const [bearing, other] = directions;
    assert(bearing !== other && bearing.image.data === other.image.data);
    assert.equal(bearing.format, THREE.RGFormat);
    assert.equal(bearing.generateMipmaps, false);
    assert.equal(bearing.magFilter, THREE.LinearFilter);
    const { width, height, data } = bearing.image;
    assert.equal(width, maps[0].image.width);
    assert.equal(height, maps[0].image.height);
    assert.equal(data.length, width * height * 2);
    const angles = new Set();
    for (let i = 0; i < data.length; i += 2) {
      if (!data[i + 1]) continue;
      assert(maps[0].image.data[2*i] >= 140);
      angles.add(data[i]);
      for (const row of [-width, 0, width]) {
        for (const col of [-1, 0, 1]) assert.equal(data[i + 2 * (row + col)], data[i]);
      }
    }
    assert(angles.size > 64);
    directions.forEach((map, i) => map.addEventListener('dispose', () => disposedBearings.push(i)));
  } else {
    assert.equal(mesh.material.uniforms.uEuropaRafts, undefined);
    assert.equal(mesh.material.uniforms.uEuropaBearing, undefined);
  }
  disposeResource(mesh);
  if (id === 'sol-europa') assert.deepEqual(disposed, [0]);
  assert.deepEqual(disposedBearings, disposed);
  disposeResource(second);
  if (id === 'sol-europa') assert.deepEqual(disposed, [0, 1]);
  assert.deepEqual(disposedBearings, disposed);
  modes.set('natural');
  assert.equal(uIceMode.value, 3);
  checked[id] = { cameras: view.sites.length, positions: vectors.length, modes: modes.options.length };
}
console.log(JSON.stringify({ pass: true, checked }));
