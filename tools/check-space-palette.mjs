import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ATLAS_SPACE_PALETTE } from '../src/scene/space-palette.js';
import { createFrostStarship } from '../src/scene/frost-starship.js';
import { createElysanthemSkiff } from '../src/scene/elysanthem-skiff.js';
import { createCosmicCruiser } from '../src/scene/cosmic-cruiser.js';

const custom = {
  ...ATLAS_SPACE_PALETTE,
  energy: '#4cf5ff',
  energyDeep: '#1b67ff',
  edge: '#ffd38a',
};

const frost = createFrostStarship();
frost.userData.setSpacePalette(custom);
const frostBand = frost.getObjectByName('Starship_Ribbon_0');
const frostMaterial = frostBand.material;
assert.equal(frostMaterial.uniforms.uTonesA.value.getHexString(), new THREE.Color(custom.energy).getHexString());
assert.equal(frostMaterial.uniforms.uTonesB.value.getHexString(), new THREE.Color(custom.edge).getHexString());

const skiff = createElysanthemSkiff('full');
for (const id of ['elysanthem', 'nightwing', 'solaris']) {
  assert.equal(skiff.userData.setVariant(id), id);
  assert.equal(skiff.userData.variant, id);
  assert.equal(skiff.userData.spacePalette, ATLAS_SPACE_PALETTE);
}
skiff.userData.setSpacePalette(custom);
assert.equal(skiff.userData.spacePalette, custom);
skiff.userData.setVariant('elysanthem');
skiff.userData.setFlightLoad(1, 0.4);
assert.equal(skiff.userData.channels[0].color.getHexString(), new THREE.Color(custom.energy).lerp(new THREE.Color(custom.energyHot), 0.53).multiplyScalar(0.72 + 1.28 * 0.53).getHexString());

const parent = new THREE.Group();
const cruiser = createCosmicCruiser(parent);
cruiser.setVariant('solaris');
assert.equal(parent.children.includes(cruiser.root), true);
cruiser.setSpacePalette(custom);
assert.equal(cruiser.root.userData.spacePalette, custom);
const trailColors = cruiser.trailLine.geometry.attributes.color.array;
assert.ok(trailColors[trailColors.length - 3] > trailColors[0]);

console.log(JSON.stringify({
  status: 'PASS',
  palette: Object.keys(ATLAS_SPACE_PALETTE).length,
  variants: ['elysanthem', 'nightwing', 'solaris'],
  checks: ['frost uniforms', 'skiff recolor', 'flight-load palette', 'variant cycling', 'cosmic cruiser trail palette'],
}));
