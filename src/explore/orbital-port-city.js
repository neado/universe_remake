/**
 * 28,000 x 2,800 km (Width:Diameter = 1:10, D:L = 10:1) O'Neill Living World Ring inner-wall city,
 * alpine snow mountains, multi-tone forests, terracotta pastoral villages, terraced farms,
 * coastal balcony residences, cross-bay suspension bridges, and multi-modal traffic orchestrator.
 * World scale: 1 unit = 10 km (R_IN = 1390, L = 280 -> -140..+140 along ringRoot local Y).
 */

import {
  buildRingArchitectureArchetypes,
  buildRingTransitInfrastructure,
  createRingArchitectureMaterials,
} from './ring-architecture.js';
import { createRingTrafficSystem } from './ring-traffic.js';
import {
  RING_BIOSPHERE_SPEC,
  evalSineRibbonY,
  generateBiosphereBasins,
  generateBridgeSites,
  generateCrossingNodes,
  sampleTerrainAt,
} from './ring-biosphere-layout.js';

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

  // Circumferential transit spine bands (central civic bands + ±134 ice-blue rim rails across 2,800 km)
  const spineBandsKm = [
    { km: -990.0, isRim: true },  // y = -134.0 (south rim)
    { km: 86.3, isRim: false },
    { km: 225.9, isRim: false },
    { km: 511.9, isRim: false },
    { km: 1690.0, isRim: true },  // y = +134.0 (north rim)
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
  const mesoGroup = new THREE.Group();
  mesoGroup.name = 'Ring_City_MesoLOD';
  const microGroup = new THREE.Group();
  microGroup.name = 'Ring_City_MicroLOD';
  ringRoot.add(mesoGroup, microGroup);

  const infraStats = buildRingTransitInfrastructure({
    THREE,
    ringRoot: mesoGroup,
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

  // 3. 2,800 km (y ∈ [-140, +140]) 统一地球生物圈地形数学场精准分区 + Meso/Micro 双层光学 LOD
  const HALF_W = RING_BIOSPHERE_SPEC.HALF_W; // 140.0 (2,800 km)
  const basins = generateBiosphereBasins();
  const crossings = generateCrossingNodes();
  const bridgeSites = generateBridgeSites();

  // Local +X = axial (along 2,800 km width), +Y = inward radial, +Z = circumferential tangent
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
    Arch_CondensationTower: [],
    Arch_ThermalFinArray: [],
    Arch_BotanicalTerrace: [],
    Arch_HydroCanalGate: [],
    Geo_AlpineRidge: [],
    Geo_ForestCluster: [],
    Arch_PastoralVillage: [],
    Arch_TerracedFarm: [],
    Arch_BalconyResidence: [],
    Arch_SuspensionBridge: [],
    Arch_FloatingSanctuary: [],
    Arch_MonolithSpire: [],
  };

  const rnd = createSeededRng(20261207);
  const basisX = new THREE.Vector3();
  const basisY = new THREE.Vector3();
  const basisZ = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();
  const posVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scaleVec = new THREE.Vector3();
  let waterOverlapCount = 0;

  const isClearOfHeroPlazasY = (axY, wrappedAng) => {
    if (Math.abs(axY - kmToAx(225.9)) < 7.5 && (wrappedAng < 0.010 || wrappedAng > Math.PI * 2 - 0.010)) return false;
    if (Math.abs(axY - kmToAx(139.5)) < 4.0 && (wrappedAng < 0.006 || wrappedAng > Math.PI * 2 - 0.006)) return false;
    return true;
  };

  const pushArchAtY = (
    name,
    axY,
    angle,
    sx = 1,
    sy = 1,
    sz = 1,
    yawSpin = 0,
    radialLift = 0.0,
    { allowRim = false, allowWater = false, skipWaterCheck = false, allowedZones = null } = {},
  ) => {
    if (!Number.isFinite(axY) || Math.abs(axY) > HALF_W - 1.5) return false;
    const wrapped = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (!skipWaterCheck) {
      const t = sampleTerrainAt(wrapped, axY);
      if (!allowWater && (t.isWater || t.zone === 'ocean' || t.zone === 'river')) return false;
      if (!allowRim && t.zone === 'rim') return false;
      if (allowedZones && !allowedZones.has(t.zone)) return false;
    } else if (!allowWater) {
      const t = sampleTerrainAt(wrapped, axY);
      if (t.isWater || t.zone === 'ocean' || t.zone === 'river') {
        waterOverlapCount += 1;
      }
    }
    const ca = Math.cos(wrapped);
    const sa = Math.sin(wrapped);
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
    return true;
  };

  const pushArch = (name, axKm, angle, sx = 1, sy = 1, sz = 1, yawSpin = 0, radialLift = 0.0, opts = {}) => (
    pushArchAtY(name, kmToAx(axKm), angle, sx, sy, sz, yawSpin, radialLift, opts)
  );
  const axToKm = (axY) => axY * 10.0 + 350.0;

  // A. 中央准晶主地标 (225.9 km -> y = -12.41, theta = 0.0) & 主飞船港站 (139.5 km -> y = -21.05)
  if (glbCentralLandmarkParts) {
    pushArch('Hero_CentralLandmark', 225.9, 0.0, 1.42, 1.42, 1.42, 0.0, 0.24, { skipWaterCheck: true, allowWater: true });
  } else {
    pushArch('Arch_FloatingSanctuary', 225.9, 0.0, 2.6, 2.6, 2.6, 0.0, 0.35, { skipWaterCheck: true, allowWater: true });
  }

  const starports = [];
  const registerStarportAtY = (axY, angle, sc = 1.25, yaw = 0, force = false) => {
    const opts = force ? { skipWaterCheck: true, allowWater: true } : {};
    if (pushArchAtY('Arch_StarportTerminal', axY, angle, sc, sc, sc, yaw, 0.0, opts)) {
      starports.push({ axKm: axToKm(axY), axY, ang: angle });
    }
  };
  registerStarportAtY(kmToAx(139.5), 0.0, 1.38, 0.0, true);

  // B. 18 座纤细跨洋/跨河白玉光桥（来自 generateBridgeSites()，严格对齐跨度与方向）
  for (let i = 0; i < bridgeSites.length; i += 1) {
    const site = bridgeSites[i];
    const spanScale = Math.max(1.25, Math.min(4.2, (site.spanWorld || 12.0) / 5.2));
    const hScale = 1.05 + Math.min(0.65, spanScale * 0.16);
    pushArchAtY(
      'Arch_SuspensionBridge',
      site.y,
      site.theta,
      spanScale,
      hScale,
      1.15 + spanScale * 0.12,
      site.angleRad || 0,
      0.08,
      { skipWaterCheck: true, allowWater: true },
    );
  }

  // C. 5% 极简神迹科技：只在双正弦交汇枢纽与海湾核心节点孤高部署
  //   - 18 座 Arch_FloatingSanctuary（悬浮白玉水镜圣殿，可凌空悬浮于海湾水面或枢纽高空）
  //   - 18 座 Arch_MonolithSpire（单体通天白玉丝绸光塔，严格落位于枢纽陆地，绝不泡水）
  for (let i = 0; i < crossings.length; i += 1) {
    const node = crossings[i];
    if (i % 2 === 0) {
      // 悬浮白玉水镜圣殿：凌空悬浮于双正弦交汇点/海湾水面之上
      const sc = 1.75 + (i % 3) * 0.32;
      pushArchAtY(
        'Arch_FloatingSanctuary',
        node.y,
        node.theta,
        sc,
        sc * 1.05,
        sc,
        node.theta * 1.5,
        0.55,
        { skipWaterCheck: true, allowWater: true },
      );
      if (i % 6 === 0) {
        // 附设极少量偏远星港锚点供穿梭飞船起降
        const ts = sampleTerrainAt(node.theta, node.y + 8.0);
        if (!ts.isWater && ts.zone !== 'ocean' && ts.zone !== 'river' && ts.zone !== 'rim') {
          registerStarportAtY(node.y + 8.0, node.theta, 1.15, 0.0);
        }
      }
    } else {
      // 单体通天白玉丝绸光塔：仅在陆地（若交汇点落海则沿近岸搜索陆地台地）孤高矗立
      const tCenter = sampleTerrainAt(node.theta, node.y);
      let placedY = node.y;
      let placedTheta = node.theta;
      let foundLand = !(tCenter.isWater || tCenter.zone === 'ocean' || tCenter.zone === 'river');
      if (!foundLand) {
        const offsets = [
          [0, 8.0], [0, -8.0], [0.008, 0], [-0.008, 0],
          [0.014, 12.0], [-0.014, -12.0], [0, 18.0], [0, -18.0],
        ];
        for (const [dT, dY] of offsets) {
          const ty = node.y + dY;
          const tt = ((node.theta + dT) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const ts = sampleTerrainAt(tt, ty);
          if (!ts.isWater && ts.zone !== 'ocean' && ts.zone !== 'river' && ts.zone !== 'rim') {
            placedY = ty;
            placedTheta = tt;
            foundLand = true;
            break;
          }
        }
      }
      if (foundLand) {
        const scXZ = 1.48 + (i % 3) * 0.24;
        const scY = 1.95 + (i % 3) * 0.35;
        pushArchAtY('Arch_MonolithSpire', placedY, placedTheta, scXZ, scY, scXZ, placedTheta, 0.0);
      }
    }
  }

  // 在主视廊海湾/枢纽再补充 2 座近景标志性悬浮水镜圣殿与 2 座孤高通天光塔，确保近景贴飞必见自然×神迹碰撞
  const heroMiracles = [
    { name: 'Arch_FloatingSanctuary', y: 18.0, theta: 0.018, sx: 2.1, sy: 2.15, sz: 2.1, lift: 0.72, allowWater: true },
    { name: 'Arch_FloatingSanctuary', y: -42.0, theta: 0.042, sx: 1.95, sy: 2.0, sz: 1.95, lift: 0.65, allowWater: true },
    { name: 'Arch_MonolithSpire', y: 48.0, theta: 0.025, sx: 1.75, sy: 2.45, sz: 1.75, lift: 0.0, allowWater: false },
    { name: 'Arch_MonolithSpire', y: -56.0, theta: -0.028, sx: 1.68, sy: 2.35, sz: 1.68, lift: 0.0, allowWater: false },
  ];
  for (const hm of heroMiracles) {
    if (hm.allowWater) {
      pushArchAtY(hm.name, hm.y, hm.theta, hm.sx, hm.sy, hm.sz, hm.theta, hm.lift, { skipWaterCheck: true, allowWater: true });
    } else {
      // 确保通天光塔严格站在陆地
      const wrapped = ((hm.theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const t = sampleTerrainAt(wrapped, hm.y);
      if (!t.isWater && t.zone !== 'ocean' && t.zone !== 'river' && t.zone !== 'rim') {
        pushArchAtY(hm.name, hm.y, wrapped, hm.sx, hm.sy, hm.sz, wrapped, hm.lift);
      }
    }
  }

  // D. 南北冰蓝双缘（y = ±133.5，|y| > 131 为 'rim'）：整齐排布边缘热辐射散热鳍阵 (Arch_ThermalFinArray)
  const rimFinCount = 128;
  for (let rIdx = 0; rIdx < rimFinCount; rIdx += 1) {
    const theta = (rIdx / rimFinCount) * Math.PI * 2;
    pushArchAtY('Arch_ThermalFinArray', 133.5, theta, 1.32, 1.25, 1.32, 0.0, 0.0, { allowRim: true, skipWaterCheck: true, allowWater: true });
    pushArchAtY('Arch_ThermalFinArray', -133.5, theta, 1.32, 1.25, 1.32, Math.PI, 0.0, { allowRim: true, skipWaterCheck: true, allowWater: true });
  }

  // E. 95% 纯净自然山海：彻底交还给连绵 3D 雪顶嵌窗山脉 (Geo_AlpineRidge) 与大片原始林海 (Geo_ForestCluster)
  // 零普通散落小楼、零方块农田，100% 由 sampleTerrainAt 驱动且严格避水（waterOverlapCount === 0）
  const mountainCap = 820;
  const forestCap = 1380;

  const totalSamples = 14000;
  for (let i = 0; i < totalSamples; i += 1) {
    const isHeroCorridor = i < 5200;
    const ang = isHeroCorridor
      ? (-0.36 + rnd() * 0.72)
      : (rnd() * Math.PI * 2);
    const wrappedAng = ((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const axY = -130.5 + rnd() * 261.0;
    if (!isClearOfHeroPlazasY(axY, wrappedAng)) continue;

    const t = sampleTerrainAt(wrappedAng, axY);
    if (t.isWater || t.zone === 'ocean' || t.zone === 'river' || t.zone === 'rim') continue;

    const yaw = rnd() * Math.PI * 2;

    if (t.zone === 'mountain') {
      if (buckets.Geo_AlpineRidge.length < mountainCap) {
        const mf = Math.max(0.28, t.mountainFactor || 0.55);
        const scXZ = (1.75 + rnd() * 2.15) * (0.88 + mf * 0.52);
        const scY = (1.65 + rnd() * 2.05) * (0.88 + mf * 0.72);
        pushArchAtY('Geo_AlpineRidge', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      }
    } else if (t.zone === 'forest') {
      if (buckets.Geo_ForestCluster.length < forestCap) {
        const scXZ = 1.15 + rnd() * 1.35;
        const scY = 1.05 + rnd() * 1.05;
        pushArchAtY('Geo_ForestCluster', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      }
    } else if (t.zone === 'farmland' || t.zone === 'village') {
      // 有机草原与河谷林缘：仅点缀自然林海与少量低矮起伏丘陵山脊，绝不铺设方块农场与散落民居
      const rPick = rnd();
      if (rPick < 0.78 && buckets.Geo_ForestCluster.length < forestCap) {
        const scXZ = 0.95 + rnd() * 1.15;
        const scY = 0.88 + rnd() * 0.85;
        pushArchAtY('Geo_ForestCluster', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      } else if (rPick > 0.92 && Math.abs(axY) > 65.0 && buckets.Geo_AlpineRidge.length < mountainCap) {
        const scXZ = 1.45 + rnd() * 1.25;
        const scY = 1.25 + rnd() * 1.10;
        pushArchAtY('Geo_AlpineRidge', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      }
    } else if (t.zone === 'city' || t.zone === 'hub') {
      // 枢纽外围同样保持林海环抱，衬托孤高白玉神迹的纯净呼吸感
      if (rnd() < 0.55 && buckets.Geo_ForestCluster.length < forestCap) {
        const scXZ = 0.92 + rnd() * 0.85;
        pushArchAtY('Geo_ForestCluster', axY, wrappedAng, scXZ, scXZ * 0.9, scXZ, yaw, 0.0, { skipWaterCheck: true });
      }
    }
  }

  // 南北雪山带（|y| ∈ [94, 128]）连绵补密，形成壮观的 28,000 km 环周雪峰天际线
  for (let m = 0; m < 220 && buckets.Geo_AlpineRidge.length < mountainCap + 140; m += 1) {
    const side = m % 2 === 0 ? 1 : -1;
    const axY = side * (94.0 + rnd() * 33.0);
    const wrappedAng = rnd() * Math.PI * 2;
    const t = sampleTerrainAt(wrappedAng, axY);
    if (t.isWater || t.zone === 'ocean' || t.zone === 'river' || t.zone === 'rim') continue;
    const scXZ = 2.15 + rnd() * 2.25;
    const scY = 1.95 + rnd() * 2.15;
    pushArchAtY('Geo_AlpineRidge', axY, wrappedAng, scXZ, scY, scXZ, rnd() * Math.PI * 2, 0.0, { skipWaterCheck: true });
  }

  // 4. Instantiate All Natural & Minimalist-Monument Archetypes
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

  // Meso 级骨架：中景（320 < d <= 1400）即可见连绵 3D 雪山、悬浮白玉水镜圣殿、单体通天光塔与纤细跨洋光桥
  const MESO_ARCHETYPES = new Set([
    'Hero_CentralLandmark',
    'Arch_FloatingSanctuary',
    'Arch_MonolithSpire',
    'Arch_StarportTerminal',
    'Geo_AlpineRidge',
    'Arch_SuspensionBridge',
  ]);

  for (const [name, parts] of archetypeEntries) {
    const matrices = buckets[name];
    if (!matrices || !matrices.length) continue;
    totalBuildings += matrices.length;

    const isUrbanFabric = (
      name === 'Arch_CrescentSpire'
      || name === 'Arch_TwinBladeTower'
      || name === 'Arch_TerracedPavilion'
      || name === 'Arch_BalconyResidence'
    );
    const useSilkForPearl = name === 'Arch_TrefoilSanctum';
    const targetParent = MESO_ARCHETYPES.has(name) ? mesoGroup : microGroup;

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
          const pick = (i * 7 + Math.floor((axY + HALF_W) * 3)) % 5;
          let col = pearlZoneTints.pearlSilk;
          if (axDist < 42.0) {
            col = pick < 3 ? pearlZoneTints.warmIvory : pearlZoneTints.pearlSilk;
          } else if (axDist > 88.0) {
            col = pick < 2 ? pearlZoneTints.platinumMist : pearlZoneTints.pearlSilk;
          } else {
            col = pick === 0 ? pearlZoneTints.warmIvory : (pick === 4 ? pearlZoneTints.platinumMist : pearlZoneTints.pearlSilk);
          }
          inst.setColorAt(i, col);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      targetParent.add(inst);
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

  let currentLodTier = 'micro';
  function updateLod(camDistToRingSurface) {
    const d = Number.isFinite(camDistToRingSurface) ? camDistToRingSurface : 200;
    let tier = 'micro';
    if (d > 1400) {
      tier = 'macro';
      mesoGroup.visible = false;
      microGroup.visible = false;
      trafficSystem.setLodVisibility(false, false);
    } else if (d > 320) {
      tier = 'meso';
      mesoGroup.visible = true;
      microGroup.visible = false;
      trafficSystem.setLodVisibility(true, false);
    } else {
      tier = 'micro';
      mesoGroup.visible = true;
      microGroup.visible = true;
      trafficSystem.setLodVisibility(true, true);
    }
    currentLodTier = tier;
    return {
      tier,
      mesoVisible: mesoGroup.visible,
      microVisible: microGroup.visible,
      camDist: Number(d.toFixed(1)),
    };
  }

  return {
    buildings: totalBuildings,
    trees: buckets.Geo_ForestCluster.length,
    alpineRidges: buckets.Geo_AlpineRidge.length,
    forestClusters: buckets.Geo_ForestCluster.length,
    floatingSanctuaries: buckets.Arch_FloatingSanctuary.length,
    monolithSpires: buckets.Arch_MonolithSpire.length,
    suspensionBridges: buckets.Arch_SuspensionBridge.length,
    pastoralVillages: buckets.Arch_PastoralVillage.length,
    terracedFarms: buckets.Arch_TerracedFarm.length,
    balconyResidences: buckets.Arch_BalconyResidence.length,
    sanctuaries: buckets.Arch_ReflectingSanctuary.length,
    condensationTowers: buckets.Arch_CondensationTower.length,
    thermalFinArrays: buckets.Arch_ThermalFinArray.length,
    botanicalTerraces: buckets.Arch_BotanicalTerrace.length,
    hydroCanalGates: buckets.Arch_HydroCanalGate.length,
    oceanCruisers: trafficSystem.stats.oceanCruisers ?? 0,
    waterOverlapCount,
    maglevMotes: trafficSystem.stats.totalVehicles,
    traffic: trafficSystem.stats,
    infrastructure: infraStats,
    ringRadius: R_IN,
    axialLength: HALF_W * 2.0,
    mesoGroup,
    microGroup,
    updateLod,
    getLodTier: () => currentLodTier,
  };
}
