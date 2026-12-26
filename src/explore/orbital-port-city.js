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
import { portColor, portMaterial } from './elysanthem-design.js';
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

export function createOrbitalSpaceEnv(THREE, renderer, sharedPmrem = null) {
  // PMREM takes width / 4 for equirectangular input. Match fromScene's
  // 256px cube faces so returning to port reuses the in-flight programs.
  const w = 1024;
  const h = 512;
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

  const sunGrad = ctx.createRadialGradient(w * 0.25, h * 0.28, 4, w * 0.25, h * 0.28, 136);
  sunGrad.addColorStop(0.0, 'rgba(255, 246, 224, 1.0)');
  sunGrad.addColorStop(0.22, 'rgba(255, 224, 175, 0.72)');
  sunGrad.addColorStop(1.0, 'rgba(255, 210, 150, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = sharedPmrem ?? new THREE.PMREMGenerator(renderer);
  if (!sharedPmrem) pmrem.compileEquirectangularShader();
  const target = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  if (!sharedPmrem) pmrem.dispose();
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
    color: portColor('PearlSilk'),
    map: tBase,
    emissive: new THREE.Color(0xffd885),
    emissiveMap: tEmi,
    emissiveIntensity: 0.46,
    metalness: 0.24,
    roughness: 0.28,
    envMapIntensity: 1.12,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `vec3 jadeN = normalize(vNormal);
      vec3 jadeV = normalize(vViewPosition);
      float jadeRim = pow(1.0 - clamp(abs(dot(jadeN, jadeV)), 0.0, 1.0), 2.1);
      vec3 headroom = max(vec3(0.0), 1.0 - gl_FragColor.rgb);
      gl_FragColor.rgb += vec3(1.0, 0.92, 0.72) * jadeRim * 0.42 * headroom;
      #include <dithering_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => 'Landmark_PearlJade_Rim_v4';
  return mat;
}

// Install the city's light slots before streaming its geometry. Late lights
// would invalidate every already-visible material in the system.
export function installPortLights(THREE, ringRoot) {
  const R_IN = 1390;
  const kmToAx = km => (km - 350) / 10;
  const landmarkLight = new THREE.PointLight(0xffe2b8, 3, 38, 1.45);
  landmarkLight.position.set(R_IN - 2.6, kmToAx(225.9), 0.0);
  ringRoot.add(landmarkLight);

  const warmSectorFill = new THREE.PointLight(0xffd79a, 2.4, 210, 1.4);
  warmSectorFill.position.set(R_IN - 22.0, kmToAx(225.9), 0.0);
  ringRoot.add(warmSectorFill);

  const coolSectorFill = new THREE.PointLight(0x7cc4fa, 1.5, 220, 1.4);
  coolSectorFill.position.set(R_IN - 35.0, kmToAx(420.0), 32.0);
  ringRoot.add(coolSectorFill);
}

// The port can be assembled between frames during a return flight. Yield
// only between independent batches so RNG order and instance counts match.
export function* buildPortCityBatches({
  THREE,
  ringRoot,
  model,
  animatedObjects,
}) {
  const R_IN = 1390.0;
  const kmToAx = (km) => (km - 350.0) / 10.0; // 0..700 km -> -35..+35

  // Suppress the old interlocked prototype even on the offline GLB path.
  model?.getObjectByName('Port_CityPrototypes')?.removeFromParent();

  // Unified ELYSANTHEM PBR Materials (strictly aligned with Ring_PearlShell & Starship_PearlSilk)
  const archMaterials = createRingArchitectureMaterials(THREE);
  // Shared finishes for the two halls, independent of the city facade shader.
  // Leave the surrounding skyline, tracks and traffic on their own palette.
  const terminalPearl = portMaterial('PearlSilk');
  terminalPearl.roughness = 0.32;
  terminalPearl.emissiveIntensity = 0.52;
  const terminalGlass = portMaterial('AzureGlass');
  terminalGlass.emissiveIntensity = 0.32;
  terminalGlass.roughness = 0.24;
  const terminalDeck = new THREE.MeshStandardMaterial({
    color: portColor('AzureGlass'), metalness: 0.32, roughness: 0.44,
    emissive: 0x071526, envMapIntensity: 0.62,
  });
  const terminalGold = portMaterial('GoldFrame');
  terminalGold.emissiveIntensity = 0.34;
  const landmarkSilkMat = createLandmarkSilkMaterial(THREE);
  yield;
  const materialLookup = {
    ...archMaterials,
    landmarkSilk: landmarkSilkMat,
  };

  // Build the 8 redesigned sculptural hyper-future architectural archetypes
  const archetypes = buildRingArchitectureArchetypes(THREE);
  yield;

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
    materials: { ...archMaterials, terminalDeck, terminalGold },
    R_IN,
    kmToAx,
    spineBandsKm,
    axialViaductAngles,
  });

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

  // 8.64 u between axes. Half widths 3.54 + 2.86 × 1.7 leave the berths separate.
  pushArch('Hero_CentralLandmark', 225.9, 0, 1, 1, 1, 0, 0, { skipWaterCheck: true, allowWater: true });

  const starports = [];
  const registerStarportAtY = (axY, angle, sc = 1.25, yaw = 0, force = false) => {
    const opts = force ? { skipWaterCheck: true, allowWater: true } : {};
    if (pushArchAtY('Arch_StarportTerminal', axY, angle, sc, sc, sc, yaw, 0.0, opts)) {
      starports.push({ axKm: axToKm(axY), axY, ang: angle });
    }
  };
  registerStarportAtY(kmToAx(139.5), 0.0, 1.7, 0.0, true);

  // Five paired guide arcs. The negative space between the lights is the lane.
  const guides = new THREE.Group();
  guides.name = 'Starport_Approach_GlideGates';
  const guideLight = new THREE.MeshBasicMaterial({ color: 0xa3dcff, transparent: true, opacity: 0.64, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const theta = -(14 + i * 11.5) / R_IN;
    const radius = R_IN - (2.6 + i * 1.85);
    const guide = new THREE.Group();
    guide.position.set(radius * Math.cos(theta), kmToAx(139.5), radius * Math.sin(theta));
    guide.rotation.y = -theta;
    const arc = new THREE.TorusGeometry(4.6 + i * 0.7, 0.072, 6, 28, 1.42);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(arc, guideLight);
      wing.rotation.z = side * Math.PI / 2 - 0.71;
      guide.add(wing);
    }
    guides.add(guide);
  }
  mesoGroup.add(guides);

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
    { name: 'Arch_MonolithSpire', y: 48.0, theta: 0.025, sx: 1.85, sy: 1.85, sz: 1.85, lift: 0.0, allowWater: false },
    { name: 'Arch_MonolithSpire', y: -56.0, theta: -0.028, sx: 1.78, sy: 1.78, sz: 1.78, lift: 0.0, allowWater: false },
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

  // 在主准晶地标周边构建清晰的「主城高天际线」轮廓（与低宽港区形成鲜明高低层次）
  const mainCityAnchors = [
    { name: 'Arch_MonolithSpire', y: -6.5, theta: 0.011, sx: 1.72, sy: 1.95, sz: 1.72 },
    { name: 'Arch_MonolithSpire', y: -18.2, theta: 0.014, sx: 1.65, sy: 1.80, sz: 1.65 },
    { name: 'Arch_MonolithSpire', y: -8.5, theta: -0.014, sx: 1.68, sy: 1.86, sz: 1.68 },
    { name: 'Arch_CrescentSpire', y: -3.2, theta: 0.008, sx: 1.55, sy: 2.10, sz: 1.55 },
    { name: 'Arch_CrescentSpire', y: -15.4, theta: 0.022, sx: 1.45, sy: 1.85, sz: 1.45 },
    { name: 'Arch_CrescentSpire', y: -11.0, theta: -0.022, sx: 1.42, sy: 1.90, sz: 1.42 },
    { name: 'Arch_CrescentSpire', y: 4.5, theta: 0.016, sx: 1.38, sy: 1.75, sz: 1.38 },
    { name: 'Arch_CrescentSpire', y: -28.5, theta: 0.018, sx: 1.30, sy: 1.45, sz: 1.30 },
  ];
  for (const mc of mainCityAnchors) {
    const wrapped = ((mc.theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const t = sampleTerrainAt(wrapped, mc.y);
    if (!t.isWater && t.zone !== 'ocean' && t.zone !== 'river' && t.zone !== 'rim') {
      pushArchAtY(mc.name, mc.y, wrapped, mc.sx, mc.sy, mc.sz, wrapped * 2.0, 0.0);
    }
  }

  // E. 自然山海 + 柔和低层城区过渡：打破山体重复感，拉大宽展山脊变化，并在岸边/枢纽外缘点缀低层滨海聚落
  const mountainCap = 520;
  const forestCap = 1280;
  const lowUrbanCap = 180;

  const totalSamples = 14000;
  for (let i = 0; i < totalSamples; i += 1) {
    if (i % 512 === 0) yield;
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
        // 非均匀宽展山脊缩放：拉宽基座并产生高低起伏变化，消除复制粘贴尖锥感
        const scX = (1.95 + rnd() * 2.45) * (0.85 + mf * 0.45);
        const scZ = (1.35 + rnd() * 1.85) * (0.85 + mf * 0.42);
        const scY = (0.95 + rnd() * 1.45) * (0.78 + mf * 0.65);
        pushArchAtY('Geo_AlpineRidge', axY, wrappedAng, scX, scY, scZ, yaw, 0.0, { skipWaterCheck: true });
      }
    } else if (t.zone === 'forest') {
      if (buckets.Geo_ForestCluster.length < forestCap) {
        const scXZ = 1.15 + rnd() * 1.35;
        const scY = 1.05 + rnd() * 1.05;
        pushArchAtY('Geo_ForestCluster', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      }
    } else if (t.zone === 'farmland' || t.zone === 'village') {
      const rPick = rnd();
      if (rPick < 0.74 && buckets.Geo_ForestCluster.length < forestCap) {
        const scXZ = 0.95 + rnd() * 1.15;
        const scY = 0.88 + rnd() * 0.85;
        pushArchAtY('Geo_ForestCluster', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      } else if (rPick >= 0.74 && rPick < 0.86 && Math.abs(axY) < 75.0 && buckets.Arch_BalconyResidence.length < lowUrbanCap) {
        // 低层滨海/田园聚落：低矮柔和、与林海交织，形成主城→港区→低层城区→自然山海的层次过渡
        const scXZ = 0.72 + rnd() * 0.45;
        const scY = 0.52 + rnd() * 0.34;
        pushArchAtY('Arch_BalconyResidence', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      } else if (rPick > 0.94 && Math.abs(axY) > 72.0 && buckets.Geo_AlpineRidge.length < mountainCap) {
        const scX = 1.65 + rnd() * 1.45;
        const scZ = 1.25 + rnd() * 1.10;
        const scY = 0.85 + rnd() * 0.85;
        pushArchAtY('Geo_AlpineRidge', axY, wrappedAng, scX, scY, scZ, yaw, 0.0, { skipWaterCheck: true });
      }
    } else if (t.zone === 'city' || t.zone === 'hub') {
      if (rnd() < 0.42 && buckets.Arch_BalconyResidence.length < lowUrbanCap) {
        const scXZ = 0.82 + rnd() * 0.48;
        const scY = 0.65 + rnd() * 0.42;
        pushArchAtY('Arch_BalconyResidence', axY, wrappedAng, scXZ, scY, scXZ, yaw, 0.0, { skipWaterCheck: true });
      } else if (rnd() < 0.65 && buckets.Geo_ForestCluster.length < forestCap) {
        const scXZ = 0.92 + rnd() * 0.85;
        pushArchAtY('Geo_ForestCluster', axY, wrappedAng, scXZ, scXZ * 0.9, scXZ, yaw, 0.0, { skipWaterCheck: true });
      }
    }
  }

  // 南北雪山带（|y| ∈ [96, 126]）适度错落补景，保留呼吸感与起伏轮廓
  for (let m = 0; m < 90 && buckets.Geo_AlpineRidge.length < mountainCap + 75; m += 1) {
    const side = m % 2 === 0 ? 1 : -1;
    const axY = side * (96.0 + rnd() * 30.0);
    const wrappedAng = rnd() * Math.PI * 2;
    const t = sampleTerrainAt(wrappedAng, axY);
    if (t.isWater || t.zone === 'ocean' || t.zone === 'river' || t.zone === 'rim') continue;
    const scX = 2.35 + rnd() * 2.45;
    const scZ = 1.55 + rnd() * 1.75;
    const scY = 1.15 + rnd() * 1.45;
    pushArchAtY('Geo_AlpineRidge', axY, wrappedAng, scX, scY, scZ, rnd() * Math.PI * 2, 0.0, { skipWaterCheck: true });
  }

  // The first valley consumes the general landscape budget. Give the
  // outbound shoreline its own small, deterministic set of settlements.
  // Reuse the existing instance batches and terrain exclusions. Keep the
  // central transit lanes and the waterfall at theta 1.03 unobstructed.
  const coastRandom = createSeededRng(71051);
  const coast = [
    // angle, width coordinate, direction away from the channel, tower scale
    [.362, 22, 1, 2.8], [.432, -16, -1, 3.4],
    [.51, 37, 1, 3.5], [.546, 33, 1, 5.1], [.564, 49, 1, 3.6],
    [.596, 34, 1, 4.1], [.638, -37, -1, 3.1],
    [.725, 13, 1, 2.4], [.802, -48, -1, 3.1],
    [.921, 14, 1, 4.8], [.947, -42, -1, 2.9],
    [1.117, 35, 1, 3.1], [1.151, -26, -1, 2.8],
    [1.176, 19, 1, 4.3], [1.208, -19, -1, 3.7], [1.253, 29, 1, 2.7],
  ];
  const towers = ['Arch_CrescentSpire','Arch_TwinBladeTower','Arch_MonolithSpire'];
  for (const [i,[angle,y,sign,height]] of coast.entries()) {
    const bearing = sign * (.32 + coastRandom()*.6);
    const base = height*.71;
    pushArchAtY(towers[i%3], y, angle, base, height, base, bearing);
    for (let j=0; j<12; j++) {
      const a = angle + ((j%4)-1.5)*.0056 + .001*coastRandom();
      const b = y + sign*(6.5+Math.floor(j/4)*5+coastRandom());
      const h = 1.1 + coastRandom()*1.2;
      const block = j<4 ? (i%2 ? 'Arch_CrescentSpire' : 'Arch_BalconyResidence')
        : (j%2 ? 'Arch_TerracedPavilion' : 'Arch_BotanicalTerrace');
      pushArchAtY(block,b,a,h*.86,h,h*.86,bearing);
    }
    if (i%4===3) yield;
  }
  for (let i=0; i<400; i++) {
    const angle=.365+coastRandom()*.90;
    const y=(coastRandom()-.5)*126;
    if (!isClearOfHeroPlazasY(y,angle)) continue;
    const sc=1.2+coastRandom()*1.25;
    pushArchAtY('Geo_ForestCluster',y,angle,sc,sc*.87,sc,coastRandom()*6.28);
  }

  // 4. Instantiate All Natural & Minimalist-Monument Archetypes
  const pearlZoneTints = {
    warmIvory: new THREE.Color(0xfdf5e6),
    pearlSilk: new THREE.Color(0xf6f3ec),
    platinumMist: new THREE.Color(0xe6edf6),
  };

  let totalBuildings = 0;
  const archetypeEntries = Object.entries(archetypes);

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
    yield;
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
      let mat = (useSilkForPearl && part.kind === 'pearl')
        ? landmarkSilkMat
        : (materialLookup[part.kind] || archMaterials.pearl);
      if (name === 'Arch_StarportTerminal' || name === 'Hero_CentralLandmark') {
        if (part.kind === 'pearl') mat = terminalPearl;
        if (part.kind === 'glass') mat = terminalGlass;
        if (part.kind === 'platinum') mat = terminalDeck;
        if (part.kind === 'gold') mat = terminalGold;
      }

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
  // 5. Multi-Modal Hyper-Futuristic Traffic System (Ring-Hugging + Aerial + Ground)
  yield;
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

  if (Array.isArray(animatedObjects)) animatedObjects.push({ update: dt => trafficSystem.update(dt) });

  let currentLodTier = 'micro';
  function updateLod(camDistToRingSurface) {
    const d = Number.isFinite(camDistToRingSurface) ? camDistToRingSurface : 200;
    let tier = 'micro';
    if (d > 780) {
      tier = 'macro';
      mesoGroup.visible = false;
      microGroup.visible = false;
      trafficSystem.setLodVisibility(false, false);
    } else if (d > 210) {
      tier = 'meso';
      mesoGroup.visible = true;
      microGroup.visible = false;
      trafficSystem.setLodVisibility(false, false);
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
