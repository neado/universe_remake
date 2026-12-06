/**
 * 28,000 x 700 km (Width:Diameter = 1:40, D:L = 40:1) Rotating Habitat Ring inner-wall city,
 * sculptural ELYSANTHEM architecture, megastructure transit spines, and multi-modal traffic orchestrator.
 * World scale: 1 unit = 10 km (R_IN = 1390, L = 70 -> -35..+35 along ringRoot local Y).
 * Strictly follows golden-ratio (phi ~ 1.618) axial skyline spacing across 700 km width:
 *   86.3 km (-26.37), 139.5 km (-21.05), 225.9 km (-12.41),
 *   366.8 km (+1.68), 511.9 km (+16.19), 596.9 km (+24.69), 653.3 km (+30.33).
 */

import {
  buildRingArchitectureArchetypes,
  buildRingTransitInfrastructure,
  createRingArchitectureMaterials,
} from './ring-architecture.js';
import { createRingTrafficSystem } from './ring-traffic.js';

function createSeededRng(seedStart = 7919) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function createSciFiFacadeAtlas(THREE) {
  const size = 1024;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cEmi = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = cEmi.width = size;
  cMap.height = cRough.height = cBump.height = cEmi.height = size;

  const mCtx = cMap.getContext('2d');
  const rCtx = cRough.getContext('2d');
  const bCtx = cBump.getContext('2d');
  const eCtx = cEmi.getContext('2d');
  const rnd = createSeededRng(13371);

  mCtx.fillStyle = '#f2ece1';
  mCtx.fillRect(0, 0, 512, size);
  rCtx.fillStyle = '#424242';
  rCtx.fillRect(0, 0, 512, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = '#112a44';
  mCtx.fillRect(512, 0, 512, size);
  rCtx.fillStyle = '#191919';
  rCtx.fillRect(512, 0, 512, size);
  bCtx.fillStyle = '#686868';
  bCtx.fillRect(512, 0, 512, size);

  for (let y = 0; y < size; y += 64) {
    mCtx.fillStyle = '#d7c39f';
    mCtx.fillRect(0, y, 512, 7);
    rCtx.fillStyle = '#363636';
    rCtx.fillRect(0, y, 512, 7);
    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(0, y, 512, 7);

    mCtx.fillStyle = '#152b42';
    mCtx.fillRect(0, y + 9, 512, 14);
    for (let x = 8; x < 504; x += 24) {
      if (rnd() < 0.30) continue;
      eCtx.fillStyle = rnd() < 0.86 ? '#ffd890' : '#a8e4ff';
      eCtx.fillRect(x, y + 13, 14, 5);
    }
  }

  for (let y = 0; y < size; y += 32) {
    mCtx.fillStyle = '#b4becb';
    mCtx.fillRect(512, y, 512, 3);
    for (let x = 520; x < 1016; x += 16) {
      if (rnd() < 0.34) continue;
      eCtx.fillStyle = rnd() < 0.84 ? '#ffd78c' : '#9be8ff';
      eCtx.fillRect(x + 2, y + 8, 9, 10);
    }
  }

  const wrap = (canvas, isSRGB) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: wrap(cMap, true),
    roughnessMap: wrap(cRough, false),
    bumpMap: wrap(cBump, false),
    emissiveMap: wrap(cEmi, true),
  };
}

export function createOrbitalSpaceEnv(THREE, renderer) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#040814');
  grad.addColorStop(0.45, '#0b182e');
  grad.addColorStop(0.55, '#1b4b7a');
  grad.addColorStop(0.75, '#2b6cb0');
  grad.addColorStop(1.0, '#133154');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sunGrad = ctx.createRadialGradient(w * 0.25, h * 0.28, 2, w * 0.25, h * 0.28, 68);
  sunGrad.addColorStop(0.0, 'rgba(255, 246, 224, 1.0)');
  sunGrad.addColorStop(0.22, 'rgba(255, 224, 175, 0.72)');
  sunGrad.addColorStop(1.0, 'rgba(255, 210, 150, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  pmrem.dispose();
  return target.texture;
}

export function createFresnelGlazingMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.78, 0.48, 0.41).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndv = abs(dot(N, V));
        float fresnel = pow(1.0 - ndv, 3.0);
        vec3 H = normalize(V + uSunDir);
        float spec = pow(max(dot(N, H), 0.0), 72.0) * 0.42;
        vec3 col = mix(vec3(0.45, 0.72, 0.90), vec3(0.84, 0.94, 1.0), fresnel) + vec3(1.0, 0.95, 0.86) * spec;
        float alpha = clamp(0.03 + fresnel * 0.28 + spec * 0.45, 0.02, 0.42);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLandmarkSilkMaterial(THREE) {
  const cBase = document.createElement('canvas');
  cBase.width = 1024;
  cBase.height = 256;
  const gb = cBase.getContext('2d');
  const cEmi = document.createElement('canvas');
  cEmi.width = 1024;
  cEmi.height = 256;
  const ge = cEmi.getContext('2d');

  const bgGrad = gb.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0.0, '#fbf6ec');
  bgGrad.addColorStop(0.5, '#f2e9da');
  bgGrad.addColorStop(1.0, '#fbf6ec');
  gb.fillStyle = bgGrad;
  gb.fillRect(0, 0, 1024, 256);

  ge.fillStyle = '#241f18';
  ge.fillRect(0, 0, 1024, 256);

  for (let pass = 0; pass < 2; pass += 1) {
    const step = pass === 0 ? 22 : 11;
    const alpha = pass === 0 ? 0.76 : 0.36;
    const lw = pass === 0 ? 1.15 : 0.62;
    ge.lineWidth = lw;
    gb.lineWidth = lw;
    for (let i = -14; i < 110; i += 1) {
      const x = i * step;
      const uNorm = Math.max(0, Math.min(1, (x + 56) / 1024));
      const du = Math.min(uNorm, 1.0 - uNorm);
      const crestEnv = Math.exp(-((du / 0.165) ** 2));
      if (crestEnv < 0.04) continue;
      ge.strokeStyle = `rgba(255, 218, 134, ${(alpha * crestEnv).toFixed(3)})`;
      gb.strokeStyle = `rgba(232, 190, 108, ${(alpha * 0.48 * crestEnv).toFixed(3)})`;
      ge.beginPath(); ge.moveTo(x, 16); ge.lineTo(x + 128, 240); ge.stroke();
      ge.beginPath(); ge.moveTo(x + 128, 16); ge.lineTo(x, 240); ge.stroke();
      gb.beginPath(); gb.moveTo(x, 16); gb.lineTo(x + 128, 240); gb.stroke();
      gb.beginPath(); gb.moveTo(x + 128, 16); gb.lineTo(x, 240); gb.stroke();
    }
  }
  for (let x = 0; x <= 1024; x += 22) {
    const uNorm = x / 1024;
    const du = Math.min(uNorm, 1.0 - uNorm);
    const env = Math.exp(-((du / 0.145) ** 2));
    if (env < 0.05) continue;
    const rGrad = ge.createRadialGradient(x, 128, 0.4, x, 128, 6.5 * env + 1);
    rGrad.addColorStop(0, `rgba(255, 248, 218, ${(0.96 * env).toFixed(3)})`);
    rGrad.addColorStop(1, 'rgba(255, 204, 102, 0)');
    ge.fillStyle = rGrad;
    ge.beginPath(); ge.arc(x, 128, 7.5, 0, Math.PI * 2); ge.fill();
  }
  ge.fillStyle = 'rgba(255, 228, 158, 0.62)';
  ge.fillRect(0, 0, 1024, 4);
  ge.fillRect(0, 252, 1024, 4);

  const tBase = new THREE.CanvasTexture(cBase);
  tBase.colorSpace = THREE.SRGBColorSpace;
  tBase.wrapS = THREE.RepeatWrapping;
  tBase.wrapT = THREE.RepeatWrapping;
  tBase.anisotropy = 16;
  const tEmi = new THREE.CanvasTexture(cEmi);
  tEmi.colorSpace = THREE.SRGBColorSpace;
  tEmi.wrapS = THREE.RepeatWrapping;
  tEmi.wrapT = THREE.RepeatWrapping;
  tEmi.anisotropy = 16;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xfaf5ec,
    map: tBase,
    emissive: new THREE.Color(0xffd885),
    emissiveMap: tEmi,
    emissiveIntensity: 1.24,
    metalness: 0.18,
    roughness: 0.21,
    envMapIntensity: 1.55,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `vec3 jadeN = normalize(vNormal);
      vec3 jadeV = normalize(vViewPosition);
      float jadeRim = pow(1.0 - clamp(abs(dot(jadeN, jadeV)), 0.0, 1.0), 2.1);
      gl_FragColor.rgb += vec3(1.0, 0.92, 0.72) * jadeRim * 0.42;
      #include <dithering_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => 'Landmark_PearlJade_Rim_v3';
  return mat;
}

function createStarflareTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 86);
  grad.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
  grad.addColorStop(0.16, 'rgba(255, 232, 165, 0.86)');
  grad.addColorStop(0.45, 'rgba(255, 190, 90, 0.22)');
  grad.addColorStop(0.78, 'rgba(255, 160, 50, 0.03)');
  grad.addColorStop(1.0, 'rgba(255, 160, 50, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.save();
  ctx.translate(128, 128);
  for (let k = 0; k < 4; k += 1) {
    ctx.rotate(Math.PI / 4);
    const rg = ctx.createLinearGradient(-102, 0, 102, 0);
    rg.addColorStop(0.0, 'rgba(255,220,140,0)');
    rg.addColorStop(0.46, 'rgba(255,240,190,0.62)');
    rg.addColorStop(0.5, 'rgba(255,255,250,0.96)');
    rg.addColorStop(0.54, 'rgba(255,240,190,0.62)');
    rg.addColorStop(1.0, 'rgba(255,220,140,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-102, k % 2 === 0 ? -2.0 : -1.0, 204, k % 2 === 0 ? 4.0 : 2.0);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGoldenPlazaMandala(THREE, R_IN, kmToAx) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256;
  const cy = 256;
  const phi = 1.61803398875;

  const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 232);
  rg.addColorStop(0.0, 'rgba(255, 228, 155, 0.34)');
  rg.addColorStop(0.32, 'rgba(255, 196, 98, 0.14)');
  rg.addColorStop(0.75, 'rgba(130, 185, 240, 0.04)');
  rg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 512, 512);

  const radii = [224, 224 / phi, 224 / (phi * phi), 224 / (phi * phi * phi)];
  radii.forEach((r, idx) => {
    ctx.strokeStyle = idx === 0 ? 'rgba(255, 212, 128, 0.48)' : 'rgba(255, 224, 150, 0.78)';
    ctx.lineWidth = idx === 1 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2;
    ctx.strokeStyle = k % 3 === 0 ? 'rgba(255, 226, 152, 0.68)' : 'rgba(255, 206, 118, 0.30)';
    ctx.lineWidth = k % 3 === 0 ? 1.6 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * radii[3], cy + Math.sin(a) * radii[3]);
    ctx.lineTo(cx + Math.cos(a) * radii[0], cy + Math.sin(a) * radii[0]);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(26.5, 26.5);
  geo.rotateY(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(R_IN - 0.14, kmToAx(225.9), 0.0);
  return mesh;
}

export function populateOrbitalPortCity({
  THREE,
  ringRoot,
  model,
  animatedObjects,
}) {
  const R_IN = 1390.0;
  const kmToAx = (km) => (km - 350.0) / 10.0; // 0..700 km -> -35..+35

  // Extract acclaimed Hero Central Landmark (Mod_1_CentralLandmark) from GLB if present,
  // and cleanly retire the legacy Port_CityPrototypes container.
  const protoGroup = model?.getObjectByName('Port_CityPrototypes');
  let glbCentralLandmarkParts = null;
  if (protoGroup) {
    const centralObj = protoGroup.getObjectByName('Mod_1_CentralLandmark');
    if (centralObj) {
      const parts = [];
      centralObj.traverse((sub) => {
        if (sub.isMesh && sub.geometry) {
          const g = sub.geometry.clone();
          g.computeBoundingBox();
          const mName = sub.material?.name || '';
          const kind = (mName.includes('HangarWarm') || mName.includes('Gold')) ? 'gold' : 'landmarkSilk';
          parts.push({ geometry: g, kind });
        }
      });
      if (parts.length > 0) glbCentralLandmarkParts = parts;
    }
    protoGroup.visible = false;
    if (protoGroup.parent) protoGroup.parent.remove(protoGroup);
  }

  // Unified ELYSANTHEM PBR Materials (strictly aligned with Ring_PearlShell & Starship_PearlSilk)
  const archMaterials = createRingArchitectureMaterials(THREE);
  const landmarkSilkMat = createLandmarkSilkMaterial(THREE);
  const materialLookup = {
    ...archMaterials,
    landmarkSilk: landmarkSilkMat,
  };

  // Build the 8 redesigned sculptural hyper-future architectural archetypes
  const archetypes = buildRingArchitectureArchetypes(THREE);

  // Golden-ratio circumferential transit spine bands & axial cross-ring viaduct sectors
  const spineBandsKm = [
    { km: 24.0, isRim: true },
    { km: 86.3, isRim: false },
    { km: 139.5, isRim: false },
    { km: 225.9, isRim: false },
    { km: 366.8, isRim: false },
    { km: 511.9, isRim: false },
    { km: 596.9, isRim: false },
    { km: 676.0, isRim: true },
  ];

  // 24 Axial cross-ring translucent vacuum viaducts (extra framing near theta = 0)
  const axialViaductAngles = [];
  for (let i = 0; i < 20; i += 1) {
    // Offset slightly from theta = 0 so Central Sanctum & Main Starport sightlines stay clear
    axialViaductAngles.push(((i + 0.5) / 20) * Math.PI * 2);
  }
  // 4 Hero framing viaducts flanking the main dive corridor
  for (const heroA of [-0.032, -0.015, 0.015, 0.032]) {
    axialViaductAngles.push((heroA + Math.PI * 2) % (Math.PI * 2));
  }

  // 1. Build Ring-Scale Megastructure Transit Infrastructure (spines, pylons, axial viaducts, Central Dais)
  const infraStats = buildRingTransitInfrastructure({
    THREE,
    ringRoot,
    materials: archMaterials,
    R_IN,
    kmToAx,
    spineBandsKm,
    axialViaductAngles,
  });

  // 2. Central Sanctum Plaza Mandala + Radiant Quasicrystal Starflare Resonance
  ringRoot.add(createGoldenPlazaMandala(THREE, R_IN, kmToAx));

  const starflareTex = createStarflareTexture(THREE);
  const landmarkCoreCenter = new THREE.Vector3(R_IN - 2.45, kmToAx(225.9), 0.0);
  const landmarkFlare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starflareTex,
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  landmarkFlare.position.copy(landmarkCoreCenter);
  landmarkFlare.scale.set(8.6, 8.6, 1);
  ringRoot.add(landmarkFlare);

  const landmarkVertexFlares = [];
  const goldenRatio = (1.0 + Math.sqrt(5.0)) * 0.5;
  for (let v = 0; v < 10; v += 1) {
    const phi = Math.acos(1.0 - (2.0 * (v + 0.5)) / 10.0);
    const theta = (Math.PI * 2 * v) / goldenRatio;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starflareTex,
      color: v % 2 === 0 ? 0xffe4a8 : 0xfff3d4,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const rad = 1.65;
    sp.position.set(
      landmarkCoreCenter.x + Math.sin(phi) * Math.cos(theta) * rad * 0.55,
      landmarkCoreCenter.y + Math.cos(phi) * rad,
      landmarkCoreCenter.z + Math.sin(phi) * Math.sin(theta) * rad,
    );
    sp.scale.set(1.35, 1.35, 1);
    ringRoot.add(sp);
    landmarkVertexFlares.push({ sprite: sp, phase: v * 0.63, baseScale: 1.25 + (v % 3) * 0.28 });
  }

  const landmarkLight = new THREE.PointLight(0xffd078, 40, 38, 1.45);
  landmarkLight.position.set(R_IN - 2.6, kmToAx(225.9), 0.0);
  ringRoot.add(landmarkLight);

  // 3. Deterministic Surface-Frame Matrix Placement Helper
  // Local +X = axial (along 700 km width), +Y = inward radial, +Z = circumferential tangent
  const buckets = {
    Hero_CentralLandmark: [],
    Arch_TrefoilSanctum: [],
    Arch_CrescentSpire: [],
    Arch_TwinBladeTower: [],
    Arch_TerracedPavilion: [],
    Arch_SkyArchConcourse: [],
    Arch_StarportTerminal: [],
    Arch_HarmonicVault: [],
    Arch_ReflectingSanctuary: [],
  };

  const rnd = createSeededRng(20261206);
  const basisX = new THREE.Vector3();
  const basisY = new THREE.Vector3();
  const basisZ = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();
  const posVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scaleVec = new THREE.Vector3();

  const pushArch = (name, axKm, angle, sx = 1, sy = 1, sz = 1, yawSpin = 0, radialLift = 0.0) => {
    const axY = kmToAx(axKm);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    posVec.set(ca * (R_IN - radialLift), axY, sa * (R_IN - radialLift));

    basisX.set(0, 1, 0);          // local +X -> axial
    basisY.set(-ca, 0, -sa);      // local +Y -> radially inward
    basisZ.set(-sa, 0, ca);       // local +Z -> circumferential tangent
    basisMat.makeBasis(basisX, basisY, basisZ);

    if (yawSpin !== 0) {
      rotMat.makeRotationY(yawSpin);
      basisMat.multiply(rotMat);
    }

    quat.setFromRotationMatrix(basisMat);
    scaleVec.set(sx, sy, sz);
    const m = new THREE.Matrix4().compose(posVec, quat, scaleVec);
    buckets[name].push(m);
  };

  // A. Global Central Civic-Energy Landmark at 225.9 km, theta = 0.0 (elevated cleanly on Ceremonial Dais)
  if (glbCentralLandmarkParts) {
    pushArch('Hero_CentralLandmark', 225.9, 0.0, 1.38, 1.38, 1.38, 0.0, 0.24);
  } else {
    pushArch('Arch_TrefoilSanctum', 225.9, 0.0, 2.35, 2.35, 2.35, 0.0, 0.24);
  }

  // Track active Starport Terminals so Orbital Dropships land directly on real landing aprons!
  const starports = [];
  const registerStarport = (axKm, angle, sc = 1.25, yaw = 0) => {
    pushArch('Arch_StarportTerminal', axKm, angle, sc, sc, sc, yaw);
    starports.push({ axKm, ang: angle });
  };

  // Primary Hero Starport at 139.5 km, theta = 0 (player docking berth!)
  registerStarport(139.5, 0.0, 1.38, 0.0);

  // B. Golden-Ratio Civic Centers, Starports, Harmonic Energy Vaults & Sky-Arch Concourses around 48 sectors
  const sectors = 48;
  for (let s = 0; s < sectors; s += 1) {
    const ang = (s / sectors) * Math.PI * 2;
    const isMainSector = s === 0;

    // 86.3 km: Secondary Civic Center Alpha (Trefoil Quasicrystal Sanctum)
    pushArch('Arch_TrefoilSanctum', 86.3, ang, 1.35, 1.45, 1.35, ang);

    // 139.5 km: Orbital Starport Terminals around the ring
    if (!isMainSector) {
      registerStarport(139.5, ang, 1.22, Math.PI * 0.5);
    }

    // 225.9 km: Alternating Harmonic Fusion Vaults & Starport Aprons along Main Belt
    if (!isMainSector) {
      if (s % 2 === 0) {
        pushArch('Arch_HarmonicVault', 225.9, ang, 1.30, 1.32, 1.30, ang);
      } else {
        registerStarport(225.9, ang, 1.18, 0.0);
      }
    }

    // 366.8 km: Mid-Ring Transit Concourse & Interlocking Sky-Arches spanning across main spine
    pushArch('Arch_SkyArchConcourse', 366.8, ang, 1.55, 1.45, 1.40, 0.0);
    pushArch('Arch_TerracedPavilion', 366.8 + 18.0, ang, 1.30, 1.15, 1.30, ang * 2);

    // 511.9 km: Secondary Civic Center Beta (Monumental Trefoil Sanctum + Flanking Harmonic Vault)
    pushArch('Arch_TrefoilSanctum', 511.9, ang, 1.48, 1.62, 1.48, ang + 0.5);
    if (s % 3 === 0) {
      registerStarport(511.9, ang + 0.012, 1.15, Math.PI * 0.5);
    }

    // 596.9 km: Logistics & Energy Distribution Vaults + Sky-Arch Concourses
    pushArch('Arch_HarmonicVault', 596.9, ang, 1.18, 1.15, 1.18, 0);
    if (s % 2 === 0) {
      pushArch('Arch_SkyArchConcourse', 596.9, ang + 0.008, 1.35, 1.30, 1.25, Math.PI * 0.5);
    }

    // 648.0 km: Secondary Civic Center Gamma
    pushArch('Arch_TrefoilSanctum', 648.0, ang, 1.15, 1.22, 1.15, ang + 1.0);
  }

  // Hero Ceremonial Sky-Arch Boulevard Gateways flanking the dive corridor near theta = 0
  for (const gateKm of [108.0, 174.0, 286.0, 366.8, 448.0, 558.0]) {
    for (const dAng of [-0.018, -0.009, 0.009, 0.018]) {
      const wrapped = (dAng + Math.PI * 2) % (Math.PI * 2);
      pushArch('Arch_SkyArchConcourse', gateKm, wrapped, 1.45, 1.38, 1.30, 0.0);
    }
  }

  // C. 6 Golden-Symmetric Architectural Reflecting Sanctuaries flanking Central Sanctum (225.9 km, theta=0)
  // Matches the exact beacon anchor (`azure-oasis` at 307.9 km, theta = -0.0052)!
  const heroSanctuaryOffsets = [
    { dAx: -82, dAng: -0.0052, sc: 2.85 },
    { dAx: 82,  dAng: -0.0052, sc: 2.85 },
    { dAx: -82, dAng: 0.0052,  sc: 2.75 },
    { dAx: 82,  dAng: 0.0052,  sc: 2.75 },
    { dAx: 0,   dAng: -0.0096, sc: 3.05 },
    { dAx: 0,   dAng: 0.0096,  sc: 3.05 },
  ];
  for (const h of heroSanctuaryOffsets) {
    const wrapped = (h.dAng + Math.PI * 2) % (Math.PI * 2);
    pushArch('Arch_ReflectingSanctuary', 225.9 + h.dAx, wrapped, h.sc, 1.0, h.sc, rnd() * Math.PI * 2);
  }

  // Remaining 134 golden-angle Architectural Reflecting Sanctuaries distributed harmoniously across 360 deg
  const goldenAngle = Math.PI * (3.0 - Math.sqrt(5.0));
  for (let e = 0; e < 134; e += 1) {
    const u = (e + 0.5) / 134;
    const axKm = 68.0 + ((e * 0.61803398875 + rnd() * 0.12) % 1.0) * 564.0;
    const ang = (u * Math.PI * 2 + e * goldenAngle * 0.13 + (rnd() - 0.5) * 0.06 + Math.PI * 2) % (Math.PI * 2);
    // Preserve clean breathing room around Central Sanctum, Starport & transit spines
    if (Math.abs(axKm - 225.9) < 16.0) continue;
    if (Math.abs(axKm - 225.9) < 74.0 && (ang < 0.013 || ang > Math.PI * 2 - 0.013)) continue;
    if (Math.abs(axKm - 139.5) < 38.0 && (ang < 0.007 || ang > Math.PI * 2 - 0.007)) continue;
    const sc = 1.25 + Math.pow(rnd(), 1.3) * 1.85;
    pushArch('Arch_ReflectingSanctuary', axKm, ang, sc, 1.0, sc, rnd() * Math.PI * 2);
  }

  // D. Cohesive Hyper-Future Skyline Fabric (~3,800 sculptural towers, twin-sail spires, terraced pavilions & sky-arches)
  // Organized in golden-ratio skyline clusters with clean avenue corridors and mathematical negative space!
  const skylineCenters = [
    { km: 86.3, w: 32.0, hScale: 1.55 },
    { km: 225.9, w: 48.0, hScale: 2.15 },
    { km: 511.9, w: 42.0, hScale: 1.80 },
    { km: 644.0, w: 28.0, hScale: 1.30 },
  ];

  // Helper to ensure buildings respect the elevated maglev spines & grand plazas
  const isClearOfSpinesAndPlazas = (axKm, wrappedAng) => {
    // Keep narrow clean corridors directly under the elevated circumferential maglev spines
    for (const band of spineBandsKm) {
      if (Math.abs(axKm - band.km) < 6.8) return false;
    }
    // Grand ceremonial plaza around Central Sanctum (225.9 km, theta = 0)
    if (Math.abs(axKm - 225.9) < 88.0 && (wrappedAng < 0.0125 || wrappedAng > Math.PI * 2 - 0.0125)) return false;
    // Main Starport arrival apron & approach corridor (139.5 km, theta = 0)
    if (Math.abs(axKm - 139.5) < 42.0 && (wrappedAng < 0.0068 || wrappedAng > Math.PI * 2 - 0.0068)) return false;
    return true;
  };

  for (let i = 0; i < 3800; i += 1) {
    let axKm;
    let ang;
    if (i < 900) {
      // Fibonacci quasiperiodic phyllotaxis halo radiating outward from Central Sanctum
      const rKm = 64.0 + Math.sqrt((i + 1) / 900) * 320.0;
      const phiA = i * goldenAngle;
      axKm = 225.9 + Math.cos(phiA) * rKm * 0.90;
      ang = (Math.sin(phiA) * rKm) / (R_IN * 10.0);
      if (axKm < 48.0 || axKm > 652.0) continue;
    } else if (i < 2000) {
      // High-craft density throughout the hero dive & overview hemisphere (-0.36..+0.42 rad)
      axKm = 48.0 + rnd() * 604.0;
      ang = -0.36 + rnd() * 0.78;
    } else {
      // Full 360-degree continuous golden metropolis
      axKm = 48.0 + rnd() * 604.0;
      ang = rnd() * Math.PI * 2;
    }
    const wrappedAng = (ang + Math.PI * 2) % (Math.PI * 2);
    if (!isClearOfSpinesAndPlazas(axKm, wrappedAng)) continue;

    let envH = 0.58 + rnd() * 0.42;
    for (const c of skylineCenters) {
      const d = (axKm - c.km) / c.w;
      envH += c.hScale * 0.52 * Math.exp(-d * d);
    }

    const rPick = rnd();
    // Clean orthogonal/45-deg mathematical orientation harmony (not chaotic random scatter!)
    const snapYaw = Math.floor(rnd() * 8) * (Math.PI / 4);
    if (envH > 1.25 && rPick < 0.42) {
      // Sculptural Aerodynamic Swept-Blade Mega-Spire
      const scXZ = 0.92 + rnd() * 0.65;
      pushArch('Arch_CrescentSpire', axKm, wrappedAng, scXZ, Math.min(1.58, envH * 0.72), scXZ, snapYaw);
    } else if (envH > 1.05 && rPick < 0.68) {
      // Dual Golden-Ratio Sail Towers bridged by sky-decks
      const scXZ = 0.88 + rnd() * 0.55;
      pushArch('Arch_TwinBladeTower', axKm, wrappedAng, scXZ, Math.min(1.42, envH * 0.68), scXZ, snapYaw);
    } else if (rPick < 0.92) {
      // Stepped-Facet Luxury Pearl Civic Pavilion
      const scXZ = 0.90 + rnd() * 0.80;
      pushArch('Arch_TerracedPavilion', axKm, wrappedAng, scXZ, 0.85 + rnd() * 0.55, scXZ, snapYaw);
    } else {
      // Interlocking Pearl Sky-Arch Concourse linking neighboring blocks
      const scXZ = 0.85 + rnd() * 0.55;
      pushArch('Arch_SkyArchConcourse', axKm, wrappedAng, scXZ, 0.90 + rnd() * 0.40, scXZ, (i % 2) * (Math.PI / 2));
    }
  }

  // 4. Instantiate All Architectural Archetypes with Subtle Pearl-Platinum Zonal Tinting
  const pearlZoneTints = {
    warmIvory: new THREE.Color(0xfdf5e6),
    pearlSilk: new THREE.Color(0xf6f3ec),
    platinumMist: new THREE.Color(0xe6edf6),
  };

  let totalBuildings = 0;
  const archetypeEntries = [
    ...(glbCentralLandmarkParts ? [['Hero_CentralLandmark', glbCentralLandmarkParts]] : []),
    ...Object.entries(archetypes),
  ];

  for (const [name, parts] of archetypeEntries) {
    const matrices = buckets[name];
    if (!matrices || !matrices.length) continue;
    totalBuildings += matrices.length;

    const isUrbanFabric = (
      name === 'Arch_CrescentSpire'
      || name === 'Arch_TwinBladeTower'
      || name === 'Arch_TerracedPavilion'
    );
    const useSilkForPearl = name === 'Arch_TrefoilSanctum';

    for (const part of parts) {
      const mat = (useSilkForPearl && part.kind === 'pearl')
        ? landmarkSilkMat
        : (materialLookup[part.kind] || archMaterials.pearl);

      const inst = new THREE.InstancedMesh(part.geometry, mat, matrices.length);
      for (let i = 0; i < matrices.length; i += 1) {
        inst.setMatrixAt(i, matrices[i]);
        if (isUrbanFabric && part.kind === 'pearl') {
          const axY = matrices[i].elements[13];
          const axDist = Math.abs(axY);
          const pick = (i * 7 + Math.floor((axY + 35) * 3)) % 5;
          let col = pearlZoneTints.pearlSilk;
          if (axDist < 14.0) {
            col = pick < 3 ? pearlZoneTints.warmIvory : pearlZoneTints.pearlSilk;
          } else if (axDist > 23.0) {
            col = pick < 2 ? pearlZoneTints.platinumMist : pearlZoneTints.pearlSilk;
          } else {
            col = pick === 0 ? pearlZoneTints.warmIvory : (pick === 4 ? pearlZoneTints.platinumMist : pearlZoneTints.pearlSilk);
          }
          inst.setColorAt(i, col);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      ringRoot.add(inst);
    }
  }

  // Restrained warm/cool architectural fill lights near Central Sanctum & hero corridor
  const warmSectorFill = new THREE.PointLight(0xffd79a, 2.4, 210, 1.4);
  warmSectorFill.position.set(R_IN - 22.0, kmToAx(225.9), 0.0);
  ringRoot.add(warmSectorFill);

  const coolSectorFill = new THREE.PointLight(0x7cc4fa, 1.5, 220, 1.4);
  coolSectorFill.position.set(R_IN - 35.0, kmToAx(420.0), 32.0);
  ringRoot.add(coolSectorFill);

  // 5. Multi-Modal Hyper-Futuristic Traffic System (Ring-Hugging + Aerial + Ground)
  const trafficSystem = createRingTrafficSystem({
    THREE,
    ringRoot,
    materials: archMaterials,
    R_IN,
    kmToAx,
    spineBandsKm,
    axialViaductAngles,
    starports,
  });

  let animElapsed = 0;
  if (Array.isArray(animatedObjects)) {
    animatedObjects.push({
      update(dt) {
        animElapsed += dt;
        // Quasicrystal starflare breathing on Central Sanctum
        for (let v = 0; v < landmarkVertexFlares.length; v += 1) {
          const vf = landmarkVertexFlares[v];
          const pulse = 0.72 + 0.36 * Math.sin(animElapsed * 2.1 + vf.phase);
          vf.sprite.material.opacity = 0.48 + 0.40 * Math.sin(animElapsed * 2.1 + vf.phase);
          const sc = vf.baseScale * pulse;
          vf.sprite.scale.set(sc, sc, 1);
        }
        // Tick all ring-hugging trains, axial capsules, aerial shuttles, orbital dropships & ground traffic
        trafficSystem.update(dt);
      },
    });
  }

  return {
    buildings: totalBuildings,
    trees: 0,
    sanctuaries: buckets.Arch_ReflectingSanctuary.length,
    maglevMotes: trafficSystem.stats.totalVehicles,
    traffic: trafficSystem.stats,
    infrastructure: infraStats,
    ringRadius: R_IN,
    axialLength: 70.0,
  };
}
