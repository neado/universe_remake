import * as THREE from 'three';

// Shared art direction for the atlas flight line and the deep-space chart.
export const ATLAS_SPACE_PALETTE = Object.freeze({
  void: '#050916',
  nebula: '#718cff',
  nebulaWarm: '#dca5d1',
  star: '#dff7ff',
  starWarm: '#ffe2b0',
  hull: '#eaf5ff',
  hullShadow: '#162748',
  glass: '#1f73ad',
  edge: '#f4d08b',
  edgeShadow: '#965d3e',
  energy: '#69e9ff',
  energyHot: '#e9ffff',
  energyDeep: '#3387ff',
  warmLight: '#ffad68',
});

export function spacePaletteColors(palette = ATLAS_SPACE_PALETTE) {
  return Object.fromEntries(Object.entries(palette).map(([name, value]) => [name, new THREE.Color(value)]));
}
