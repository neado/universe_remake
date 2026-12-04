import * as THREE from 'three';

/**
 * Procedural PBR & IBL Toolkit for ATLAS DRIFT:
 * Generates crisp multi-channel canvas textures (albedo, bump, roughness) and
 * equirectangular PMREM environment maps so metallic armor, visors, canopies,
 * and composite hulls have realistic depth, edge highlights, and specular sheen.
 */

function seeded(s) {
  let state = (s >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Create a cached-per-preset PMREM environment texture for scene.environment.
 */
export function createProceduralEnvMap(renderer, preset = 'mars') {
  if (!renderer) return null;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (preset === 'orbit') {
    grad.addColorStop(0.0, '#040712');
    grad.addColorStop(0.45, '#0b1428');
    grad.addColorStop(0.55, '#1b263c');
    grad.addColorStop(0.75, '#4b2b1e');
    grad.addColorStop(1.0, '#180d09');
  } else {
    grad.addColorStop(0.0, '#14122b');
    grad.addColorStop(0.32, '#4a283f');
    grad.addColorStop(0.48, '#e87c3a');
    grad.addColorStop(0.54, '#a64d2b');
    grad.addColorStop(0.75, '#59291a');
    grad.addColorStop(1.0, '#2a1610');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Cool blue-white solar key highlight
  const keyX = preset === 'orbit' ? w * 0.62 : w * 0.34;
  const keyY = preset === 'orbit' ? h * 0.24 : h * 0.30;
  const keyGrad = ctx.createRadialGradient(keyX, keyY, 2, keyX, keyY, preset === 'orbit' ? 58 : 48);
  keyGrad.addColorStop(0.0, 'rgba(235, 250, 255, 1.0)');
  keyGrad.addColorStop(0.25, 'rgba(150, 224, 255, 0.72)');
  keyGrad.addColorStop(1.0, 'rgba(150, 224, 255, 0.0)');
  ctx.fillStyle = keyGrad;
  ctx.fillRect(0, 0, w, h);

  // Secondary warm horizon bounce glow for rim reflections
  const rimGrad = ctx.createRadialGradient(w * 0.78, h * 0.48, 4, w * 0.78, h * 0.48, 88);
  rimGrad.addColorStop(0.0, preset === 'orbit' ? 'rgba(235, 148, 86, 0.45)' : 'rgba(255, 166, 92, 0.65)');
  rimGrad.addColorStop(1.0, 'rgba(255, 166, 92, 0.0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, w, h);

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return envTarget;
}

/**
 * Paired albedo + bump + roughness maps for paneled composite spacecraft hulls & armored suits.
 */
export function createCompositeArmorMaps({
  baseHex = '#e6dfd1',
  seamHex = '#464a52',
  accentHex = null,
  wear = 0.25,
  seed = 1,
} = {}) {
  const size = 512;
  const rng = seeded(seed);

  const albedoC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  albedoC.width = bumpC.width = roughC.width = size;
  albedoC.height = bumpC.height = roughC.height = size;

  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  aCtx.fillStyle = baseHex;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  // Subtle tonal panel variation
  const panels = [
    [0, 0, 256, 256], [256, 0, 256, 170], [256, 170, 256, 342],
    [0, 256, 160, 256], [160, 256, 96, 256], [160, 256, 352, 128],
  ];
  for (let i = 0; i < panels.length; i++) {
    const [x, y, pw, ph] = panels[i];
    const shade = (rng() - 0.5) * 18;
    aCtx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
    aCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
    const rShade = Math.floor(124 + (rng() - 0.5) * 34);
    rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    rCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
  }

  // Crisp beveled panel seams
  const drawSeam = (x1, y1, x2, y2) => {
    aCtx.strokeStyle = seamHex;
    aCtx.globalAlpha = 0.34;
    aCtx.lineWidth = 2.5;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();
    aCtx.globalAlpha = 1.0;

    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    bCtx.strokeStyle = '#c8c8c8';
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x1 + 2, y1 + 2);
    bCtx.lineTo(x2 + 2, y2 + 2);
    bCtx.stroke();
  };

  for (let g = 64; g < size; g += 128) {
    drawSeam(g, 0, g, size);
    drawSeam(0, g, size, g);
  }
  drawSeam(0, 170, size, 170);

  if (accentHex) {
    aCtx.fillStyle = accentHex;
    aCtx.globalAlpha = 0.85;
    aCtx.fillRect(0, 448, size, 18);
    aCtx.globalAlpha = 1.0;
  }

  // Rivets & recessed latches
  for (let gx = 16; gx < size; gx += 64) {
    for (let gy = 16; gy < size; gy += 64) {
      aCtx.fillStyle = 'rgba(40,42,48,0.22)';
      aCtx.beginPath();
      aCtx.arc(gx, gy, 2.0, 0, Math.PI * 2);
      aCtx.fill();
      bCtx.fillStyle = '#dcdcdc';
      bCtx.beginPath();
      bCtx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Weathering dust & edge scratches
  const scratchCount = Math.floor(260 * wear + 60);
  for (let i = 0; i < scratchCount; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const len = 4 + rng() * 18;
    const ang = rng() * Math.PI;
    aCtx.strokeStyle = i % 3 === 0 ? 'rgba(255,248,236,0.16)' : 'rgba(62,48,38,0.14)';
    aCtx.lineWidth = 1 + rng();
    aCtx.beginPath();
    aCtx.moveTo(sx, sy);
    aCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    aCtx.stroke();

    rCtx.strokeStyle = i % 2 === 0 ? '#5c5c5c' : '#b2b2b2';
    rCtx.lineWidth = 1.5;
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

/**
 * Paired albedo & bump maps for dark ribbed tactical undersuit fabric.
 */
export function createUndersuitFabricMaps() {
  const size = 256;
  const albedoC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  albedoC.width = bumpC.width = size;
  albedoC.height = bumpC.height = size;
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  aCtx.fillStyle = '#26292e';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 6) {
    aCtx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
    aCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = y % 12 === 0 ? '#a8a8a8' : '#404040';
    bCtx.fillRect(0, y, size, 3);
  }
  for (let x = 0; x < size; x += 8) {
    aCtx.fillStyle = 'rgba(0,0,0,0.08)';
    aCtx.fillRect(x, 0, 2, size);
  }

  const map = new THREE.CanvasTexture(albedoC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, bumpMap };
}

/**
 * Paired albedo, bump, and roughness maps for passive metallic radiator louver bays.
 */
export function createRadiatorLouverMaps() {
  const size = 512;
  const albedoC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  albedoC.width = bumpC.width = roughC.width = size;
  albedoC.height = bumpC.height = roughC.height = size;
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  aCtx.fillStyle = '#22262e';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 10) {
    aCtx.fillStyle = '#12151a';
    aCtx.fillRect(0, y, size, 4);
    aCtx.fillStyle = '#3d4450';
    aCtx.fillRect(0, y + 4, size, 2);

    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(0, y + 4, size, 4);

    rCtx.fillStyle = '#484848';
    rCtx.fillRect(0, y + 4, size, 4);
  }

  // Structural radiator bay divider ribs
  for (let x = 0; x < size; x += 128) {
    aCtx.fillStyle = '#363b44';
    aCtx.fillRect(x, 0, 12, size);
    bCtx.fillStyle = '#ececec';
    bCtx.fillRect(x, 0, 12, size);
  }

  const map = new THREE.CanvasTexture(albedoC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

/**
 * Paired detail albedo & bump maps for Martian wind-rippled sand & rock grain.
 */
export function createTerrainStrataMaps() {
  const size = 512;
  const rng = seeded(4049);
  const albedoC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  albedoC.width = bumpC.width = size;
  albedoC.height = bumpC.height = size;
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  aCtx.fillStyle = '#d8cec4';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Wind-rippled dune bands
  for (let y = 0; y < size; y += 2) {
    const ripple = Math.sin((y / size) * Math.PI * 36) * 0.5 + 0.5;
    const tone = Math.floor(204 + ripple * 36);
    aCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.94)}, ${Math.floor(tone * 0.89)})`;
    aCtx.fillRect(0, y, size, 2);

    const bTone = Math.floor(104 + ripple * 56);
    bCtx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
    bCtx.fillRect(0, y, size, 2);
  }

  // Fine mineral scree grain
  for (let i = 0; i < 4200; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const r = 0.8 + rng() * 2.2;
    const dark = rng() < 0.55;
    aCtx.fillStyle = dark ? 'rgba(58,36,28,0.16)' : 'rgba(255,232,208,0.14)';
    aCtx.fillRect(px, py, r, r);
    bCtx.fillStyle = dark ? 'rgba(30,30,30,0.22)' : 'rgba(235,235,235,0.20)';
    bCtx.fillRect(px, py, r, r);
  }

  const map = new THREE.CanvasTexture(albedoC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(28, 28);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(28, 28);

  return { map, bumpMap };
}
