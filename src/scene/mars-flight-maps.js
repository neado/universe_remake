import * as THREE from 'three';
import { decodeMarsElevation } from '../gallery/mars-dem.js';

// Both flight builds provide the same rasters. Other entry points
// (including the procedural preview tests) do not need a browser or assets.
const urls = typeof __MARS_FLIGHT__ === 'undefined' ? null : __MARS_FLIGHT__;
export const hasMarsFlightMaps = !!urls;
let active;

function releaseMaps(cache) {
  cache.controller.abort();
  for (const layer of cache.layers) {
    const texture = layer.map.value;
    if (!texture) continue;
    texture.dispose();
    texture.image?.close?.();
  }
  if (active === cache) active = null;
}

async function loadLayer(cache, layer, limit) {
  const { signal } = cache.controller;
  const name = layer.name;
  const response = await fetch(urls[name], { signal });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  let texture;
  if (name === 'elevation') {
    const bytes = new Uint8Array(await response.arrayBuffer());
    const raster = await decodeMarsElevation(bytes, limit);
    if (signal.aborted) return;
    texture = new THREE.DataTexture(raster.data, raster.width, raster.height, THREE.RGFormat);
    texture.flipY = true;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
  } else {
    const detail = name !== 'color';
    const bitmap = await createImageBitmap(await response.blob(), {
      colorSpaceConversion: 'none', imageOrientation: detail ? 'none' : 'flipY',
    });
    const valid = detail ? bitmap.width === 2880 && bitmap.height === 2880
      : bitmap.width === 4096 && bitmap.height === 2048;
    if (signal.aborted || !valid || bitmap.width > limit) {
      bitmap.close();
      if (!signal.aborted) throw new Error('unsupported raster size');
      return;
    }
    texture = new THREE.Texture(bitmap);
    texture.flipY = false;
    if (detail) texture.format = THREE.RedFormat;
    texture.anisotropy = 4;
  }
  texture.name = 'Mars flight ' + name;
  if (name !== 'detail') texture.wrapS = THREE.RepeatWrapping;
  texture.userData.shared = true;
  texture.needsUpdate = true;
  layer.map.value = texture;
  layer.start = performance.now();
}

function newCache() {
  const tiles = ['4-1', '5-1', '5-2', '6-2'];
  const layers = ['color', 'elevation', ...tiles].map(name => ({
    name, map: { value: null }, weight: { value: 0 },
  }));
  const [color, height] = layers;
  const coords = tiles.map(id => new THREE.Vector3(...id.split('-').map(Number), 0));
  const uniforms = {
    marsColor: color.map, marsColorMix: color.weight,
    marsDEM: height.map, marsDEMMix: height.weight, uTileCoords: { value: coords },
  };
  coords.forEach((coord, i) => {
    const layer = layers[i + 2];
    layer.coord = coord;
    uniforms['uTile' + i] = layer.map;
  });
  return {
    users: 0, layers, controller: new AbortController(), uniforms,
  };
}

// A route change destroys the orbit and builds a new surface scene. Hold
// one set of GPU textures and one fade clock across this short gap.
export function attachMarsMaps(dome, terrain) {
  const cache = active ??= newCache();
  clearTimeout(cache.timer);
  cache.users++;
  const material = dome.material;
  Object.assign(material.uniforms, cache.uniforms);
  function update(renderer) {
    if (!cache.started && urls) {
      cache.started = true;
      for (const layer of cache.layers) {
        loadLayer(cache, layer, renderer.capabilities.maxTextureSize).catch(error => {
          if (!cache.controller.signal.aborted) console.warn('Mars flight fallback', layer.name, error.message);
        });
      }
    }
    const now = performance.now();
    for (const layer of cache.layers) {
      if (layer.map.value) layer.weight.value = THREE.MathUtils.smoothstep(now - layer.start, 0, 720);
      if (layer.coord) layer.coord.z = layer.weight.value;
    }
  }
  dome.onBeforeRender = update;
  if (terrain) {
    const previous = terrain.onBeforeRender;
    terrain.onBeforeRender = function (...args) {
      update(args[0]);
      previous.apply(this, args);
    };
  }
  function release() {
    material.removeEventListener('dispose', release);
    if (--cache.users === 0) cache.timer = setTimeout(() => releaseMaps(cache), 6000);
  }
  material.addEventListener('dispose', release);
  return cache.uniforms;
}
