import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AU_KM, SOLAR_BODIES, SOLAR_ORBIT_ELEMENTS, seededGalaxy, terrainHeight, hashSeed } from './world-data.js';
import {
  COSMIC_WEB_LANDMARKS, SUPERGALACTIC_CLUSTERS,
  localGroupScenePositions, NEARBY_STARS_26LY, SOLAR_J2000_EPOCH, j2000PlanetMeanAnomaly,
} from './data/observational-catalog.js';
import { buildGalaxyLayout } from './galaxy-layout.js';
import { createCosmicGrandeurVeil } from './scene/deep-field-upgrades.js';
import {
  buildDeepFieldComposition, buildDeepNeighborhood,
  getAttractorNodes, getBasinNodes, getSuperclusterNodes,
} from './scene/deep-field-scenes.js';
import { createRayleighAtmosphere, createSaturnRingMesh, createUranusRingMesh, createHalleyComet, updateMoonOrbitVisibility, createSciFiSolarGrid, createOrbitalPhaseTrail, createPlanetTelemetryPin, createSolarCoronaShell, createStarGlintSprite, createExoDebrisDisk, createEpicSolarProminence, createSolarCoronaStreamers, createSolarWindVeil, createPlanetCloudEnvelope, upgradeEarthWithBlenderGLB, upgradeAsteroidBeltWithBlenderGLB, createDeepSpaceObservatory } from './scene/solar-upgrades.js';
import { createSolarDeepBackdrop } from './scene/solar-deep-backdrop.js';
import { applyIrregularMoonGeometry, createIoPlasmaTorus, createSaturnERingMesh, attachSatellitePhenomena } from './scene/satellite-phenomena.js';
import { getRenderQualityConfig, resolveDefaultQualityTier } from './scene/render-quality.js';
import { createRelativisticBlackHole } from './scene/black-hole.js';
import { CombatVFX } from './scene/combat-vfx.js';
import { createTravellerModel } from './scene/nms-player.js';
import { createFPSViewModel } from './scene/fps-viewmodel.js';
import { createStarfleetCraft } from './scene/starfleet-craft.js';
import { createProceduralEnvMap } from './scene/pbr-materials.js';
import { createMilkyWayPhenomena } from './scene/milky-way-phenomena.js';
import {
  getExpeditionBiome, createExpeditionSky, createExpeditionCloudLayer, createExpeditionTerrain,
  createExpeditionGeology, createResearchOutpost, createMineralNodeModel, createExpeditionDust,
  createScanPulseEffect, createEnemyUnitModel, FrontierCombatManager,
} from './scene/surface-expedition.js';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const GALAXY_SCALE = { x: 113, y: 72, z: 113 };
const GALAXY_PICK_RADIUS = 12;
export function observationZoomLimits({ view, scaleId, observationFocused }) {
  if (view === 'solar') return observationFocused ? [0.4, 12] : [0.25, 14];
  if (scaleId === 5) return observationFocused ? [0.32, 36] : [0.32, 16];
  return [0.32, 12];
}
const GALAXY_PICK_CELL = 24;
const GALAXY_DISTANCE = 213;
// Display motion is accelerated and bounded relative to the spiral pattern.
const GALAXY_PATTERN_RATE = .045;
const galaxyDriftProfiles = {
  stars: [.06, .105, .16],
  primary: [GALAXY_PATTERN_RATE, .075, -.34],
  secondary: [GALAXY_PATTERN_RATE, .093, .46],
  dust: [GALAXY_PATTERN_RATE, .060, -.46],
  gas: [GALAXY_PATTERN_RATE, .066, .40],
  nebula: [GALAXY_PATTERN_RATE, .084, -.14],
  halo: [.021, .063, 1.50],
  bulge: [GALAXY_PATTERN_RATE, .047, 1.20],
  bar: [GALAXY_PATTERN_RATE, 0, 0],
};

function galaxyDriftPosition(point, clock, profile) {
  const radius = Math.hypot(point.x, point.z);
  const phase = radius * .036 + profile.z;
  const angle = clock * profile.x + profile.y * (Math.sin(clock * .50 + phase) - Math.sin(phase));
  const x = point.x;
  const z = point.z;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  point.x = x * cosine - z * sine;
  point.z = x * sine + z * cosine;
  return point;
}

const DEFAULT_MARKERS = [
  { type: 'ship', id: 'lander', x: 0, z: 7 },
  { type: 'terminal', id: 'survey', x: 0, z: -20 },
  { type: 'crew', id: 'navigator', x: -7, z: -5 },
  { type: 'crew', id: 'engineer', x: 7, z: -5 },
  { type: 'sentinel', id: 'sentinel', x: 18, z: -29 },
];

function randomFor(seed) {
  let cursor = hashSeed(seed);
  return () => {
    cursor = (cursor + 0x6d2b79f5) | 0;
    let value = Math.imul(cursor ^ (cursor >>> 15), cursor | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const starVertex = `
  attribute float aSize;
  attribute float aOpacity;
  attribute float aLod;
  attribute float aSelected;
  varying vec3 vColor;
  varying float vOpacity;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uLodThreshold;
  uniform float uLodStrength;
  uniform float uLodMaxSize;
  uniform float uTwinkle;
  uniform float uTwinkleClock;
  uniform float uSelectedSize;
  uniform float uGalaxyClock;
  uniform vec3 uGalaxyDrift;
  void main() {
    vColor = color;
    float lodVisible = step(aLod, uLodThreshold);
    float lodOpacity = mix(1.0, mix(.56, 1.0, lodVisible), uLodStrength);
    float twinkle = 1.0 + uTwinkle * sin(uTwinkleClock + dot(position, vec3(.137, .327, .221)));
    float selectedOpacity = max(aOpacity, 0.82);
    vOpacity = mix(aOpacity * lodOpacity * twinkle, selectedOpacity, aSelected);
    vec3 driftPosition = position;
    if (uGalaxyDrift.x > 0.0) {
      // Match galaxyDriftPosition for hit testing and camera tracking.
      float phase = length(position.xz) * .036 + uGalaxyDrift.z;
      float angle = uGalaxyClock * uGalaxyDrift.x
        + uGalaxyDrift.y * (sin(uGalaxyClock * .50 + phase) - sin(phase));
      float cosine = cos(angle);
      float sine = sin(angle);
      driftPosition.xz = mat2(cosine, sine, -sine, cosine) * position.xz;
    }
    vec4 positionInView = modelViewMatrix * vec4(driftPosition, 1.0);
    float pointSize = aSize * uScale * uPixelRatio * 160.0 / max(30.0, -positionInView.z);
    pointSize = mix(pointSize, min(pointSize, uLodMaxSize * uPixelRatio), uLodStrength);
    pointSize = mix(pointSize, max(pointSize, uSelectedSize * uPixelRatio), aSelected);
    gl_PointSize = clamp(pointSize, 1.0, 80.0);
    gl_Position = projectionMatrix * positionInView;
  }`;
const starFragment = `
  varying vec3 vColor;
  varying float vOpacity;
  uniform float uOpacity;
  uniform float uCloud;
  void main() {
    vec2 point = gl_PointCoord * 2.0 - 1.0;
    float radial = length(point);
    if (uCloud > .5) {
      vec2 flow = vec2(point.x * .82 + point.y * .21, point.y * 1.22);
      float r2 = dot(flow, flow);
      float folds = .67 + .21 * sin(point.x * 9. + point.y * 6.)
        + .11 * sin(point.y * 19. - point.x * 11.);
      float cloud = exp(-3.4 * r2) * (1. - smoothstep(.64, 1., radial)) * folds;
      gl_FragColor = vec4(vColor, cloud * uOpacity * vOpacity);
      return;
    }
    float edge = 1.0 - smoothstep(0.18, 1.0, radial);
    float core = exp(-radial * radial * 11.0);
    gl_FragColor = vec4(vColor, (edge * 0.32 + core * 0.68) * uOpacity * vOpacity);
  }`;

function starPoints(entries, scale, opacity, pixelRatio, options = {}) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(entries.length * 3);
  const colors = new Float32Array(entries.length * 3);
  const sizes = new Float32Array(entries.length);
  const opacities = new Float32Array(entries.length);
  const lodValues = new Float32Array(entries.length);
  const selectedValues = new Float32Array(entries.length);
  const tint = new THREE.Color();
  entries.forEach((entry, index) => {
    positions.set([entry.x, entry.y, entry.z], index * 3);
    if (Array.isArray(entry.color)) tint.fromArray(entry.color);
    else tint.set(entry.color ?? '#dce7ff');
    tint.toArray(colors, index * 3);
    sizes[index] = entry.size;
    opacities[index] = Number.isFinite(entry.opacity) ? entry.opacity : 1;
    lodValues[index] = Number.isFinite(entry.lod) ? entry.lod : 0;
    selectedValues[index] = entry.selected ? 1 : 0;
  });
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));
  geometry.setAttribute('aLod', new THREE.BufferAttribute(lodValues, 1));
  geometry.setAttribute('aSelected', new THREE.BufferAttribute(selectedValues, 1));
  const material = new THREE.ShaderMaterial({
    vertexColors: true, vertexShader: starVertex, fragmentShader: starFragment,
    uniforms: {
      uScale: { value: scale }, uOpacity: { value: opacity }, uCloud: { value: options.cloud ? 1 : 0 }, uPixelRatio: { value: pixelRatio },
      uLodThreshold: { value: 1 }, uLodStrength: { value: 0 }, uLodMaxSize: { value: 2.5 },
      uTwinkle: { value: 0 }, uTwinkleClock: { value: 0 }, uSelectedSize: { value: 5.5 },
      uGalaxyClock: { value: 0 }, uGalaxyDrift: { value: new THREE.Vector3() },
    },
    transparent: true,
    depthWrite: options.depthWrite ?? false,
    depthTest: options.depthTest ?? true,
    blending: options.blending ?? THREE.AdditiveBlending,
  });
  return new THREE.Points(geometry, material);
}

const GALAXY_BED_EXTENT = 1.10;
const GALAXY_TEXTURE_SIZE = 512;
let lastGalaxyDisk = null;

function galaxyDiskPixels(seed) {
  if (lastGalaxyDisk?.seed === seed) return lastGalaxyDisk.pixels;
  const size = GALAXY_TEXTURE_SIZE;
  const pixels = new Uint8Array(size * size * 4);
  const rng = randomFor(`${seed}:galaxy-disk-texture`);
  const lattice = Float32Array.from({ length: 128 * 128 }, rng);
  const noise = (x, z) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const tx = fx * fx * (3 - 2 * fx);
    const tz = fz * fz * (3 - 2 * fz);
    const row = (iz & 127) * 128;
    const next = ((iz + 1) & 127) * 128;
    return mix(mix(lattice[row + (ix & 127)], lattice[row + ((ix + 1) & 127)], tx),
      mix(lattice[next + (ix & 127)], lattice[next + ((ix + 1) & 127)], tx), tz);
  };
  const smooth = THREE.MathUtils.smoothstep;
  const gaussian = (distance) => Math.exp(-distance * distance);
  // The rendered density peaks sit in separate arm segments. The main pair
  // meets the ends of the bar, with weaker spurs between the older star clouds.
  const arms = [
    {
      start: -.28, winding: 4.82, root: .79, width: 1.11, spur: -.9,
      segments: [[.19, .48, 1.20], [.43, .65, .84], [.70, .90, .53]]
    },
    {
      start: 2.78, winding: 5.47, root: .89, width: 1.35, spur: 1.08,
      segments: [[.20, .43, 1.15], [.47, .72, .87], [.79, .97, .30]]
    },
    {
      start: 1.22, winding: 4.18, root: 0, width: 1.53, spur: .65,
      segments: [[.34, .54, .44], [.57, .74, .30]]
    },
    {
      start: 4.62, winding: 5.08, root: 0, width: 1.27, spur: -.52,
      segments: [[.37, .62, .51], [.72, .84, .29]]
    },
  ];
  const radialSteps = 2048;
  const radialIndexScale = radialSteps / GALAXY_BED_EXTENT;
  const tracks = arms.map((arm, armIndex) => {
    const radii = new Float32Array((radialSteps + 1) * 5);
    for (let index = 0; index <= radialSteps; index += 1) {
      const radius = index / radialIndexScale;
      const bendPhase = armIndex * 1.7;
      const firstRadius = radius - .035 * Math.sin(radius * 10.5 + bendPhase);
      const armRadius = radius - .035 * Math.sin(firstRadius * 10.5 + bendPhase);
      let density = 0;
      for (const [start, end, weight] of arm.segments) {
        density = Math.max(density, weight * smooth(radius, start, start + .07) * (1 - smooth(radius, end - .07, end)));
      }
      const offset = index * 5;
      radii[offset] = density;
      radii[offset + 1] = arm.start + arm.winding * armRadius - arm.root * (1 - smooth(radius, .22, .43));
      radii[offset + 2] = (.051 + radius * .123) * arm.width;
      radii[offset + 3] = noise(radius * 23 + armIndex * 14 + 5, 14 + armIndex * 9);
      radii[offset + 4] = arm.spur * (.58 + smooth(radius, .33, .74) * .78);
    }
    return radii;
  });
  for (let row = 0; row < size; row += 1) {
    const z = (1 - (row + .5) / size * 2) * GALAXY_BED_EXTENT;
    for (let col = 0; col < size; col += 1) {
      const x = ((col + .5) / size * 2 - 1) * GALAXY_BED_EXTENT;
      const radius = Math.sqrt(x * x + z * z);
      if (radius > GALAXY_BED_EXTENT) continue;
      const index = (row * size + col) * 4;
      const phi = Math.atan2(z, x);
      const coarse = noise(x * 5 + 23, z * 5 + 21);
      const cloud = noise(x * 13 - z * 6 + 42, z * 13 + x * 5 + 57);
      const fine = noise(x * 32 + 68, z * 32 + 12);
      const grain = noise(x * 90 + 11, z * 90 + 55);
      const texture = cloud * .57 + fine * .32 + grain * .11;
      const radialFade = 1 - smooth(radius + (coarse - .5) * .23, .66, 1.05);
      const offset = Math.round(radius * radialIndexScale) * 5;
      let armLight = 0;
      let armDust = 0;
      let youngLight = 0;
      for (const track of tracks) {
        const density = track[offset];
        if (density < .001) continue;
        const delta = phi - track[offset + 1];
        const distance = (delta - TAU * Math.round(delta / TAU)) * radius
          + (cloud - .5) * (.064 + radius * .047);
        const width = track[offset + 2] * (.63 + .75 * coarse);
        if (Math.abs(distance) > width * 3) continue;
        const envelope = gaussian(distance / width);
        const patches = smooth(coarse * .27 + texture * .48 + track[offset + 3] * .25, .31, .70);
        const outerBreaks = 1 - smooth(radius, .56, .98) * (.66 - .52 * patches);
        const armContinuity = .08 * (1 - smooth(radius, .29, .63));
        const spur = gaussian((distance + width * track[offset + 4]) / (width * .64));
        armLight += density * outerBreaks * (envelope * (armContinuity + .59 * patches * patches)
          + spur * .20 * smooth(texture, .42, .75));
        const lane = gaussian((distance + width * .40 + (fine - .5) * width * .36) / (width * (.19 + .15 * cloud)));
        armDust = Math.max(armDust, lane * density * smooth(texture, .29, .62) * (.35 + .52 * patches));
        youngLight += envelope * density * smooth(texture, .54, .80) * smooth(radius, .24, .43) * .24 * outerBreaks;
      }
      const bulge = Math.exp(-((x / .170) ** 2 + (z / .125) ** 2));
      const core = Math.exp(-((x / .045) ** 2 + (z / .039) ** 2));
      const bar = gaussian(x / .302) * gaussian((z - .04 * x) / (.058 + .017 * Math.abs(x) / .30));
      const barLane = gaussian((z + Math.sign(x) * .027 + (fine - .5) * .017) / .015)
        * smooth(Math.abs(x), .036, .086) * (1 - smooth(Math.abs(x), .19, .31));
      const smallDust = smooth(texture, .28, .68) * smooth(fine, .45, .82);
      const extinction = clamp(armDust * .71 + barLane * .42 + smallDust * .29 * (1 - core), 0, .76);
      const barAngle = Math.atan2(z - .04 * x, x);
      const barTipBridge = smooth(radius, .16, .26) * (1 - smooth(radius, .32, .44)) * Math.pow(Math.max(0, Math.abs(Math.cos(barAngle))), 6.0);
      const outerBreak = .58 + .42 * noise(Math.cos(phi) * 3.5 + 11, Math.sin(phi) * 3.5 + 19);
      const brokenFade = 1 - smooth(radius + (coarse - .5) * .26, .62 * outerBreak + .12, 1.04);
      const disk = Math.exp(-radius * 2.44) * (.126 + .208 * texture + .078 * coarse);
      const light = Math.min(.98, (disk * 1.12 + armLight * 1.18 + barTipBridge * .34 + bulge * .36 + core * .25 + bar * .39) * (1 - extinction * .92));
      const warm = clamp(bulge * .74 + bar * .63 + core * .21, 0, 1);
      const youngBoost = youngLight * 1.42;
      pixels[index] = Math.round(6 + Math.min(1, light * (1 + .10 * warm) + youngBoost * .24) * 249);
      pixels[index + 1] = Math.round(8 + Math.min(1, light * (.95 - warm * .07) + youngBoost * .84) * 247);
      pixels[index + 2] = Math.round(14 + Math.min(1, light * (.94 - warm * .22 - extinction * .11) + youngBoost * 1.48) * 241);
      pixels[index + 3] = Math.round(brokenFade * 255);
    }
  }
  lastGalaxyDisk = { seed, pixels };
  return pixels;
}

function galaxyDiskTexture(seed) {
  const texture = new THREE.DataTexture(galaxyDiskPixels(seed), GALAXY_TEXTURE_SIZE, GALAXY_TEXTURE_SIZE);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function galaxyDiffuseBed(seed) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0.88 }, uCore: { value: 1 }, uArms: { value: 1 }, uGalaxyClock: { value: 0 }, uDisk: { value: galaxyDiskTexture(seed) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uOpacity;
      uniform float uCore;
      uniform float uArms;
      uniform float uGalaxyClock;
      uniform sampler2D uDisk;
      void main() {
        vec2 offset = vUv - .5;
        float radius = length(offset);
        float phase = radius * 19.;
        float drift = .070 * (sin(uGalaxyClock * .50 + phase) - sin(phase));
        float cosine = cos(drift);
        float sine = sin(drift);
        vec2 sampleUv = mat2(cosine, sine, -sine, cosine) * offset + .5;
        vec4 disk = texture2D(uDisk, sampleUv);
        vec2 center = (vUv - .5) * vec2(9., 12.);
        float centralGlow = exp(-dot(center, center));
        float armEmphasis = (1. - centralGlow) * smoothstep(.12, .48, max(disk.r, disk.b));
        vec3 color = disk.rgb * mix(1., uCore, centralGlow * .82) * mix(1., uArms, armEmphasis * .60);
        gl_FragColor = vec4(color, disk.a * uOpacity);
      }`,
    transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide,
  });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(GALAXY_SCALE.x * GALAXY_BED_EXTENT * 2,
    GALAXY_SCALE.z * GALAXY_BED_EXTENT * 2), material);
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -0.45;
  bed.renderOrder = -1;
  return bed;
}

function galaxyPopulationLayers(layout, toWorld, pixelRatio) {
  const random = randomFor(`${layout.seed}:galaxy-populations`);
  const scatter = () => random() + random() + random() - 1.5;
  const nurseries = [];
  for (const arm of layout.arms) {
    const segments = arm.segments.filter(segment => {
      const radius = Math.hypot(segment.x, segment.z);
      return !segment.branch && radius > .28 && radius < .76;
    });
    if (!segments.length) continue;
    const regions = arm.strength > .7 ? 4 : 2;
    for (let region = 0; region < regions; region += 1) {
      const index = Math.floor((region + .26 + random() * .47) * segments.length / regions);
      const seed = segments[index];
      for (let knot = 0; knot < 5; knot += 1) {
        nurseries.push(toWorld({
          x: seed.x + scatter() * .036, y: seed.y + .016 + scatter() * .013,
          z: seed.z + scatter() * .030, opacity: .33 + random() * .23
        },
          4.7 + random() * 4.2, knot % 3 === 0 ? '#f6b4c8' : '#c78ca9'));
      }
    }
  }
  const haloClusters = [];
  for (let index = 0; index < 15; index += 1) {
    const angle = TAU * random();
    const radius = .52 + random() * .66;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = (index % 2 ? -1 : 1) * (.21 + random() * .37);
    for (let point = 0; point < 6; point += 1) {
      haloClusters.push(toWorld({
        x: x + scatter() * .011, y: y + scatter() * .015,
        z: z + scatter() * .011, opacity: .38 + random() * .34
      },
        .62 + random() * .65, point % 3 === 0 ? '#e5c9a8' : '#a19f9c'));
    }
  }
  return {
    nebulaLayer: starPoints(nurseries, 3.3, .64, pixelRatio, { cloud: true }),
    clusterLayer: starPoints(haloClusters, 2.10, .65, pixelRatio),
  };
}

function distantStars(seed, pixelRatio, count = 1250, opacity = 0.8, subdued = false, sharp = false) {
  const rng = randomFor(seed);
  const colors = subdued
    ? ['#8d9295', '#aaa79e', '#b7b2a5', '#7e8990', '#bcb6a8']
    : ['#dfe6ff', '#e0edff', '#94b9fa', '#ffe2be', '#fff4df'];
  const stars = Array.from({ length: count }, () => {
    const y = rng() * 2 - 1;
    const phi = rng() * TAU;
    const ring = Math.sqrt(1 - y * y);
    const r = 1500 + rng() * 350;
    const mag = sharp ? (rng() > 0.91 ? 0.85 + rng() * 1.45 : 0.26 + rng() ** 4 * 0.55) : (0.7 + rng() ** 5 * 2.6);
    const starOpacity = sharp ? (rng() > 0.88 ? 0.82 + rng() * 0.18 : 0.18 + rng() ** 2 * 0.36) : 1;
    return {
      x: Math.sin(phi) * r * ring, y: y * r, z: Math.cos(phi) * r * ring,
      size: mag, color: colors[Math.floor(rng() * colors.length)], opacity: starOpacity,
    };
  });
  return starPoints(stars, sharp ? 7.2 : 9, opacity, pixelRatio);
}

function lights(scene, directional = 2.3, position = [10, 44, -36], castShadow = false) {
  const ambient = new THREE.HemisphereLight('#b8d4ff', '#6a4236', 1.38);
  const light = new THREE.DirectionalLight('#ffe4c7', directional);
  light.position.set(...position);
  if (castShadow) {
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.near = 5;
    light.shadow.camera.far = 220;
    light.shadow.camera.left = -78;
    light.shadow.camera.right = 78;
    light.shadow.camera.top = 78;
    light.shadow.camera.bottom = -78;
    light.shadow.bias = -0.0006;
  }
  scene.add(ambient, light, light.target);
  return { ambient, light };
}

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const result = new THREE.Mesh(geometry, material);
  result.position.set(x, y, z);
  return result;
}

function matte(color, roughness = 0.72, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glow(color) {
  return new THREE.MeshBasicMaterial({ color });
}

function orbitRing(radius, tint, opacity = 0.32, tilt = 0) {
  const points = [];
  for (let i = 0; i < 128; i += 1) {
    const a = TAU * i / 128;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const ring = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: tint, transparent: true, opacity, depthWrite: false }),
  );
  ring.rotation.x = tilt;
  return ring;
}

// Projected inclinations are exaggerated only in the readable overview.
const readableOrbitTilts = [15, -10, 3, 14, -6, 10, -8, 7];

function orbitShape(elements, readable, index) {
  const eccentricity = readable ? clamp(.015 + elements.eccentricity * 1.12, 0, .24) : elements.eccentricity;
  const inclination = THREE.MathUtils.degToRad(readable ? readableOrbitTilts[index] : elements.inclination);
  const aroundY = angle => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(angle));
  const rotation = aroundY(elements.node)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), inclination))
    .multiply(aroundY(elements.periapsis));
  return { eccentricity, minorScale: Math.sqrt(1 - eccentricity ** 2), rotation };
}

function eccentricAnomaly(mean, eccentricity) {
  const angle = mean % TAU;
  let eccentric = angle;
  for (let step = 0; step < 4; step += 1) {
    eccentric -= (eccentric - eccentricity * Math.sin(eccentric) - angle) / (1 - eccentricity * Math.cos(eccentric));
  }
  return eccentric;
}

function updatePlanetOrbit(item, axis, mean, shape) {
  const { orbitLine, body, object, orbitRevision } = item;
  if (orbitRevision !== shape) {
    item.orbitRevision = shape;
    const ratio = axis / body.orbit;
    orbitLine.position.set(shape ? -axis * shape.eccentricity : 0, 0, 0);
    orbitLine.scale.set(ratio, ratio, ratio * (shape?.minorScale ?? 1));
    if (shape) {
      orbitLine.quaternion.copy(shape.rotation);
      orbitLine.position.applyQuaternion(shape.rotation);
    }
  }
  const anomaly = shape ? eccentricAnomaly(mean, shape.eccentricity) : mean;
  object.position.set(axis * (Math.cos(anomaly) - (shape?.eccentricity ?? 0)), 0, axis * (shape?.minorScale ?? 1) * Math.sin(anomaly));
  if (shape) object.position.applyQuaternion(shape.rotation);
}

function orbitTrack(radius, color, opacity) {
  const geometry = new THREE.RingGeometry(radius * .91, radius * 1.09, 192);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { uRadius: { value: radius }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `
      varying vec2 vOrbit;
      void main() {
        vOrbit = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vOrbit;
      uniform float uRadius;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float offset = length(vOrbit) - uRadius;
        float pixel = max(fwidth(offset), uRadius * .0001);
        float edge = 1. - smoothstep(.15, 1.55, abs(offset) / pixel);
        gl_FragColor = vec4(uColor, edge * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
  });
  return mesh(geometry, material);
}

function billboardGlow(color, width, height = width, opacity = 1) {
  const result = mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 center = modelViewMatrix * vec4(0.,0.,0.,1.);
          gl_Position = projectionMatrix * (center + vec4(position.xy,0.,0.));
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float r = length(vUv * 2.0 - 1.0);
          float falloff = exp(-r*r*6.0) * (1.0 - smoothstep(0.35,1.0,r));
          gl_FragColor = vec4(uColor, falloff * uOpacity);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),
  );
  result.frustumCulled = false;
  return result;
}

function starSurface(color) {
  const starColor = color === undefined ? new THREE.Color('#ffd78b') : new THREE.Color(color);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarm: { value: starColor.clone().multiplyScalar(0.72) },
      uBright: { value: starColor.clone().lerp(new THREE.Color('#fff9ee'), 0.62) },
    },
    vertexShader: `
      varying vec3 vDirection;
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        vDirection = normalize(position);
        vNormal = normalize(normalMatrix * normal);
        vec4 world = modelViewMatrix * vec4(position, 1.0);
        vEye = normalize(-world.xyz);
        gl_Position = projectionMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWarm;
      uniform vec3 uBright;
      varying vec3 vDirection;
      varying vec3 vNormal;
      varying vec3 vEye;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(hash3(i), hash3(i + vec3(1.,0.,0.)), f.x);
        float b = mix(hash3(i + vec3(0.,1.,0.)), hash3(i + vec3(1.,1.,0.)), f.x);
        float c = mix(hash3(i + vec3(0.,0.,1.)), hash3(i + vec3(1.,0.,1.)), f.x);
        float d = mix(hash3(i + vec3(0.,1.,1.)), hash3(i + vec3(1.,1.,1.)), f.x);
        return mix(mix(a,b,f.y), mix(c,d,f.y), f.z);
      }
      float fbm4(vec3 p) {
        return noise3(p) * 0.50 + noise3(p * 2.13 + 3.1) * 0.27
          + noise3(p * 4.41 - 1.7) * 0.14 + noise3(p * 8.92 + 5.4) * 0.09;
      }
      void main() {
        vec3 p = normalize(vDirection);
        vec3 q = vec3(
          fbm4(p * 3.8 + vec3(uTime * 0.035, 0.0, -uTime * 0.025)),
          fbm4(p * 3.8 + vec3(4.2, uTime * 0.03, 1.9)),
          fbm4(p * 3.8 + vec3(-2.7, 5.1, uTime * 0.04))
        );
        // 移植自 solar-atlas/solar-photosphere.ts：屏幕空间导数自适应抗锯齿米粒 + 半影/本影太阳黑子
        float footprint = max(max(fwidth(p.x), fwidth(p.y)), fwidth(p.z));
        float grainFilter = 1.0 - smoothstep(0.4, 2.2, footprint * 23.0);
        float gran = fbm4(p * 13.5 + q * 1.4 + vec3(0.0, uTime * 0.05, 0.0));
        float fineCell = noise3(p * 34.0 + q * 2.2 - vec3(uTime * 0.07));
        float granField = ((gran - 0.5) * 0.72 + (fineCell - 0.5) * 0.28) * grainFilter;

        float spotA = 1.0 - smoothstep(0.11, 0.19, acos(clamp(dot(p, normalize(vec3(0.68, 0.23, 0.70))), -1.0, 1.0)));
        float spotB = 1.0 - smoothstep(0.08, 0.14, acos(clamp(dot(p, normalize(vec3(-0.43, -0.17, 0.89))), -1.0, 1.0)));
        float spotC = 1.0 - smoothstep(0.12, 0.20, acos(clamp(dot(p, normalize(vec3(-0.81, 0.31, -0.49))), -1.0, 1.0)));
        float spotD = 1.0 - smoothstep(0.07, 0.12, acos(clamp(dot(p, normalize(vec3(0.15, -0.32, -0.94))), -1.0, 1.0)));
        float umbraA = 1.0 - smoothstep(0.055, 0.092, acos(clamp(dot(p, normalize(vec3(0.68, 0.23, 0.70))), -1.0, 1.0)));
        float umbraC = 1.0 - smoothstep(0.062, 0.105, acos(clamp(dot(p, normalize(vec3(-0.81, 0.31, -0.49))), -1.0, 1.0)));
        float penumbra = clamp((spotA + spotB + spotC + spotD) * (0.78 + 0.22 * sin(uTime * 0.25)), 0.0, 1.0);
        float umbra = clamp((umbraA + umbraC) * (0.82 + 0.18 * cos(uTime * 0.22)), 0.0, 1.0);

        float mu = max(0.0, dot(normalize(vNormal), normalize(vEye)));
        float limbDark = 1.0 - 0.78 * (1.0 - mu);
        float facula = pow(1.0 - mu, 1.7) * smoothstep(0.15, 0.82, penumbra);
        float network = (smoothstep(0.20, 0.43, fbm4(p * 24.0 + vec3(uTime * 0.03))) - 0.5) * grainFilter;

        vec3 deepSolar = mix(vec3(0.95, 0.24, 0.04), vec3(1.0, 0.58, 0.16), clamp(limbDark, 0.0, 1.0));
        vec3 surfaceCol = mix(deepSolar, uBright, clamp(0.16 + granField * 0.65 + 0.55 * pow(limbDark, 0.85), 0.0, 1.0));
        surfaceCol = mix(surfaceCol, vec3(0.45, 0.19, 0.07), clamp(penumbra * 0.78, 0.0, 0.72));
        surfaceCol = mix(surfaceCol, vec3(0.095, 0.045, 0.022), clamp(umbra * 0.92, 0.0, 0.90));
        surfaceCol += vec3(0.14, 0.09, 0.03) * (facula * 0.38 + max(0.0, network) * 0.25);

        float hdrGain = mix(1.02, 1.82, pow(limbDark, 1.15)) * (0.86 + granField * 0.24);
        gl_FragColor = vec4(surfaceCol * hdrGain, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return mesh(new THREE.SphereGeometry(7.6, 56, 40), material);
}

function protostarVisual(color = '#f59a66') {
  const group = new THREE.Group();
  const core = starSurface(color);
  const corona = billboardGlow('#c879ec', 72, 48, .24);
  const diskMaterial = new THREE.MeshBasicMaterial({ color: '#d587bb', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });
  const disk = mesh(new THREE.TorusGeometry(10.8, 1.65, 8, 96), diskMaterial);
  disk.rotation.x = Math.PI / 2.65;
  const jetMaterial = new THREE.MeshBasicMaterial({ color: '#dd9cff', transparent: true, opacity: .35, depthWrite: false });
  const jets = new THREE.Group();
  for (const sign of [-1, 1]) {
    const jet = mesh(new THREE.ConeGeometry(.92, 12, 14), jetMaterial, 0, sign * 9.5, 0);
    jet.rotation.z = sign < 0 ? Math.PI : 0;
    jets.add(jet);
  }
  group.add(core, corona, disk, jets);
  return group;
}

const planetAppearances = { rocky: 1, cloud: 3, ocean: 4, saturn: 5, ice: 6 };

function planetMesh(body, displayRadius) {
  const tint = new THREE.Color(body.color);
  const appearance = body.id === 'mars' ? 2 : body.id === 'neptune' ? 7
    : planetAppearances[body.material] ?? 0;
  const banded = body.kind === 'gas-giant' || body.kind === 'ice-giant'
    || ['jupiter', 'saturn', 'uranus', 'neptune'].includes(body.id);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: tint },
      uAppearance: { value: appearance },
      uBanded: { value: banded ? 1 : 0 },
      uJovian: { value: body.id === 'jupiter' ? 1 : 0 },
      uIce: { value: body.kind === 'ice-giant' && !appearance ? 1 : 0 },
      uSeed: { value: hashSeed(body.id) * .000017 },
      uLight: { value: new THREE.Vector3(0, 1, 0) },
      uRingShadow: { value: body.id === 'saturn' ? 1 : 0 },
      uBodyRadius: { value: displayRadius },
      uDetailLevel: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vDirection;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vWorldOffset;
      varying vec3 vRingNormal;
      varying vec3 vEye;
      varying vec3 vWorldT;
      varying vec3 vWorldB;
      void main() {
        vec3 dir = normalize(position);
        vDirection = dir;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec3 upAxis = abs(dir.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tangT = normalize(cross(upAxis, dir));
        vec3 tangB = normalize(cross(dir, tangT));
        vWorldT = normalize(mat3(modelMatrix) * tangT);
        vWorldB = normalize(mat3(modelMatrix) * tangB);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec3 center = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vWorldPos = world.xyz;
        vWorldOffset = world.xyz - center;
        vRingNormal = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        vEye = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      uniform vec3 uLight;
      uniform float uBanded;
      uniform float uJovian;
      uniform float uIce;
      uniform int uAppearance;
      uniform float uSeed;
      uniform float uRingShadow;
      uniform float uBodyRadius;
      uniform float uDetailLevel;
      varying vec3 vDirection;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vWorldOffset;
      varying vec3 vRingNormal;
      varying vec3 vEye;
      varying vec3 vWorldT;
      varying vec3 vWorldB;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(hash3(i), hash3(i + vec3(1.,0.,0.)), f.x);
        float b = mix(hash3(i + vec3(0.,1.,0.)), hash3(i + vec3(1.,1.,0.)), f.x);
        float c = mix(hash3(i + vec3(0.,0.,1.)), hash3(i + vec3(1.,0.,1.)), f.x);
        float d = mix(hash3(i + vec3(0.,1.,1.)), hash3(i + vec3(1.,1.,1.)), f.x);
        return mix(mix(a,b,f.y), mix(c,d,f.y), f.z);
      }
      float fbm4(vec3 p) {
        return noise3(p) * 0.52 + noise3(p * 2.17 + 2.3) * 0.26
          + noise3(p * 4.53 - 1.9) * 0.14 + noise3(p * 9.31 + 4.7) * 0.08;
      }
      float planetHeight(vec3 p, int app, float seed, float detailLvl) {
        if (app == 1) {
          float macro = fbm4(p * 5.2 + seed);
          float detail = noise3(p * 24.0 + seed * 1.3) * 0.32 + noise3(p * 54.0 + seed * 2.1) * 0.18
            + (detailLvl > 0.75 ? noise3(p * 108.0 + seed) * 0.09 : 0.0);
          float craters = abs(noise3(p * 22.0 + seed * 1.4) - 0.44);
          float rim = exp(-pow((craters - 0.07) / 0.032, 2.0)) * 0.18 - (1.0 - smoothstep(0.0, 0.06, craters)) * 0.15;
          return macro * 0.48 + detail + rim;
        }
        if (app == 2) {
          float macro = fbm4(p * 5.0 + seed);
          float detail = noise3(p * 20.0 + seed * 1.3) * 0.34 + noise3(p * 46.0 - seed * 1.7) * 0.20
            + (detailLvl > 0.75 ? noise3(p * 96.0 + seed) * 0.11 : 0.0);
          float ridge = pow(1.0 - abs(noise3(p * 28.0 + seed * 1.1) * 2.0 - 1.0), 2.5) * 0.16;
          return macro * 0.46 + detail + ridge;
        }
        if (app == 4) {
          float cont = max(dot(p, normalize(vec3(.92,.48,.39))) - .53,
            max(dot(p, normalize(vec3(-.63,.35,.88))) - .68,
              max(dot(p, normalize(vec3(.47,-.42,-.88))) - .62,
                dot(p, normalize(vec3(-.70,-.64,-.80))) - .82)));
          float shelf = cont + (noise3(p * 7.0 + 26.0) - .5) * .19 + (noise3(p * 19.0 + 12.0) - .5) * .038;
          float inland = smoothstep(.035, .14, shelf);
          float mtn = noise3(p * 26.0 + 4.1) * 0.55 + noise3(p * 58.0 + 9.2) * 0.30
            + (detailLvl > 0.75 ? noise3(p * 112.0) * 0.15 : 0.0);
          return inland * (shelf * 0.65 + pow(mtn, 1.8) * 0.45);
        }
        return fbm4(p * 5.0 + seed) * 0.25;
      }
      void main() {
        vec3 v = normalize(vDirection);
        vec3 baseN = normalize(vNormal);
        vec3 n = baseN;
        float bumpScale = (uAppearance == 1) ? 1.55 : (uAppearance == 2) ? 1.25 : (uAppearance == 4) ? 0.75 : (uBanded > 0.5 ? 0.0 : 0.85);
        if (bumpScale > 0.01 && uDetailLevel > 0.25) {
          float eps = 0.0032;
          vec3 upAxis = abs(v.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 tangT = normalize(cross(upAxis, v));
          vec3 tangB = normalize(cross(v, tangT));
          float h0 = planetHeight(v, uAppearance, uSeed, uDetailLevel);
          float ht = planetHeight(normalize(v + tangT * eps), uAppearance, uSeed, uDetailLevel);
          float hb = planetHeight(normalize(v + tangB * eps), uAppearance, uSeed, uDetailLevel);
          float dhT = (ht - h0) / eps;
          float dhB = (hb - h0) / eps;
          n = normalize(baseN - (vWorldT * dhT + vWorldB * dhB) * (0.022 * bumpScale));
        }

        float lon = atan(v.z, v.x);
        float latitude = asin(clamp(v.y, -1., 1.));
        float flow = sin(lon * 2.4 + latitude * 5.7 + uSeed) * .035
          + sin(lon * 5.1 - latitude * 3.2 + uSeed * 1.7) * .018
          + sin(lon * 11. + latitude * 9.) * .006;
        float warpedLat = latitude + flow;
        float bandField = sin(warpedLat * 22. + sin(lon * 2.3 + uSeed) * .66
          + sin(lon * 5.2 - latitude * 1.7) * .21);
        float fineFlow = sin(warpedLat * 48. + sin(lon * 8. + warpedLat * 7.) * 1.8) * .45
          + sin(warpedLat * 81. + sin(lon * 15. - warpedLat * 4.) * 2.2) * .20;
        float cloudNoise = noise3(v * 18. + vec3(uSeed, 3.1, 8.7)) * .64
          + noise3(v * 43. + vec3(1.8, uSeed * 1.7, 4.2)) * .26
          + noise3(v * 91. + vec3(7.3, 2.2, uSeed)) * .10;
        float bandGate = smoothstep(-.22, .20, bandField + (cloudNoise - .5) * .25);
        // Preserve the broad zonal bands, but shear their edges with continuous
        // spherical noise at several scales instead of adding a global speckle.
        float jovianMeso = noise3(v * 13. + vec3(2.7, uSeed * 1.3, 6.1));
        float jovianMicro = noise3(v * 31. + vec3(uSeed * 2.1, 5.3, 1.7));
        float jovianShear = sin(lon * 3.8 + sin(latitude * 13. + lon * 2.4) * 1.25 + uSeed) * .027
          + sin(lon * 8.4 - latitude * 6.2 + uSeed * 1.7) * .011
          + (jovianMeso - .5) * .050 + (jovianMicro - .5) * .018;
        float jovianLat = warpedLat + jovianShear;
        float jovianBandField = sin(jovianLat * 21.5 + sin(lon * 2.3 + uSeed) * .68
          + sin(lon * 5.2 - latitude * 1.7) * .23 + (jovianMeso - .5) * .30);
        float jovianBandGate = smoothstep(-.24, .19, jovianBandField + (cloudNoise - .5) * .28);
        float bandEdge = 1. - smoothstep(.045, .29, abs(jovianBandField));
        float filamentA = sin(jovianLat * 72. + sin(lon * 8.7 + latitude * 4.1) * 2.5
          + sin(lon * 17. - latitude * 6.3) * .85 + jovianMicro * 2.2);
        float filamentB = sin(jovianLat * 137. + sin(lon * 13. + latitude * 10.) * 3.2
          - sin(lon * 24. - latitude * 5.) * 1.1 + jovianMeso * 2.8);
        float filamentBreaks = smoothstep(.26, .72, jovianMeso) * (.60 + jovianMicro * .40);
        float filaments = bandEdge * (smoothstep(.50, .94, abs(filamentA)) * .72
          + smoothstep(.66, .98, abs(filamentB)) * .28) * filamentBreaks;
        float jetCenterA = -.045 + sin(lon * 2.4 + uSeed) * .032 + sin(lon * 6.1) * .010;
        float jetCenterB = -.405 + sin(lon * 2.0 - uSeed * .7) * .026 + sin(lon * 5.4 + 1.2) * .009;
        float jetOffsetA = (latitude - jetCenterA) / .145;
        float jetOffsetB = (latitude - jetCenterB) / .118;
        float jetRegionA = exp(-jetOffsetA * jetOffsetA);
        float jetRegionB = exp(-jetOffsetB * jetOffsetB) * .78;
        float jetRegion = max(jetRegionA, jetRegionB);
        float jetPhase = jovianLat * 86. + sin(lon * 4.8 + latitude * 10. + uSeed) * 2.1
          + sin(lon * 11. - latitude * 6.3) * .72 + (noise3(v * 47. + vec3(4.1, uSeed, 2.8)) - .5) * 1.65;
        float jetLightThreads = smoothstep(.54, .94, sin(jetPhase)) * jetRegion * (.45 + bandEdge * .55);
        float jetWarmThreads = smoothstep(.63, .96, sin(jetPhase + 2.05)) * jetRegion * (.35 + bandEdge * .65);
        float stormCenterLon = 0.9508;
        float stormLon = atan(sin(lon - stormCenterLon), cos(lon - stormCenterLon)) * cos(-.20);
        float stormX = stormLon / .29;
        float stormY = (latitude + .24 + sin(stormLon * 5.) * .008) / .15;
        float stormAngle = atan(stormY, stormX);
        float stormWarpX = stormX + .11 * sin(stormAngle * 2. - stormX * 1.4 + jovianMeso * 2.);
        float stormWarpY = stormY + .13 * sin(stormAngle * 3. + stormX * 1.7 + jovianMicro * 2.)
          + (jovianMeso - .5) * .11;
        float stormR = length(vec2(stormWarpX, stormWarpY));
        float stormEdge = (jovianMicro - .5) * .16 + (jovianMeso - .5) * .12
          + sin(stormAngle * 3. + jovianMeso * 4.) * .035;
        float stormMask = 1. - smoothstep(.95 + stormEdge, 1.18 + stormEdge, stormR);
        float stormEyeR = length(vec2(stormWarpX + .13, stormWarpY - .08));
        float stormEye = 1. - smoothstep(.13, .48, stormEyeR);
        float stormRing = smoothstep(.56 + stormEdge, .73 + stormEdge, stormR)
          * (1. - smoothstep(1.00 + stormEdge, 1.22 + stormEdge, stormR));
        float ringBreak = .58 + .42 * smoothstep(-.45, .78, sin(stormAngle * 3. + stormR * 4.6 + jovianMeso * 3.));
        float stormWall = stormRing * ringBreak;
        float wakeEnvelope = smoothstep(.72, 1.08, stormX) * (1. - smoothstep(2.72, 3.52, stormX));
        float wakeWidth = mix(.135, .020, smoothstep(.82, 3.42, stormX));
        float wakeCurve = .105 + .13 * sin((stormX - .55) * 1.28 + jovianMeso * 1.8)
          + .032 * sin(stormX * 4.7 + jovianMicro * 3.5);
        float wakeDistance = abs(stormY - wakeCurve);
        float wake = (1. - smoothstep(wakeWidth * .42, wakeWidth, wakeDistance)) * wakeEnvelope;
        float wakeCore = (1. - smoothstep(wakeWidth * .12, wakeWidth * .48, wakeDistance)) * wakeEnvelope;
        float wakeEdge = (1. - smoothstep(wakeWidth, wakeWidth * 2.25, wakeDistance)) * wakeEnvelope;
        float stormCurl = sin(stormAngle * 3.6 + stormR * 8.5 + jovianMeso * 2.4)
          + sin(stormAngle * 2. - stormR * 5. + jovianMicro * 3.) * .34;
        float stormFilaments = stormWall * (1. - smoothstep(.62, .99, abs(stormCurl)));
        float vortexPhase = stormAngle * 2.15 - stormR * 12. + sin(stormAngle * 3. + stormR * 4.2) * .62
          + (jovianMeso - .5) * 1.3;
        float vortexLight = smoothstep(.50, .91, sin(vortexPhase)) * stormMask;
        float vortexShade = smoothstep(.64, .96, sin(vortexPhase + 2.15)) * stormMask;

        vec3 L = normalize(uLight);
        vec3 V = normalize(vEye);
        vec3 H = normalize(L + V);
        float rawNdl = dot(baseN, L);
        float bumpNdl = dot(n, L);
        float sphereShadow = smoothstep(-0.08, 0.14, rawNdl);
        float light = max(0.0, bumpNdl) * sphereShadow;
        // 土星光环投射到行星球体表面的带状阴影（含卡西尼环缝阳光透射走廊）
        if (uRingShadow > 0.5) {
          vec3 Nring = normalize(vRingNormal);
          float denom = dot(L, Nring);
          if (abs(denom) > 0.002) {
            float tHit = -dot(vWorldOffset, Nring) / denom;
            if (tHit > 0.0 && rawNdl > -0.06) {
              vec3 hitPos = vWorldOffset + L * tHit;
              float rNorm = length(hitPos) / max(uBodyRadius, 0.001);
              float ru = (rNorm - 1.2727) / 1.0455;
              if (ru > 0.0 && ru < 1.0) {
                float cBand = 0.24 * smoothstep(0.0, 0.12, ru) * (1.0 - smoothstep(0.14, 0.22, ru));
                float bBand = (0.76 + 0.06 * sin(ru * 130.0)) * smoothstep(0.15, 0.23, ru) * (1.0 - smoothstep(0.585, 0.602, ru));
                float aBand = 0.50 * smoothstep(0.658, 0.678, ru) * (1.0 - smoothstep(0.92, 0.99, ru));
                float enckeMask = 1.0 - 0.78 * smoothstep(0.872, 0.879, ru) * (1.0 - smoothstep(0.888, 0.896, ru));
                float ringOcc = clamp(cBand + bBand + aBand * enckeMask, 0.0, 0.84);
                float sunGate = smoothstep(-0.02, 0.09, rawNdl);
                light *= (1.0 - ringOcc * sunGate);
              }
            }
          }
        }
        float sunFacing = smoothstep(-0.16, 0.32, rawNdl);
        float edge = pow(1.0 - max(0.0, dot(baseN, V)), 3.0);

        float terrain = (fbm4(v * 6.5 + uSeed) - 0.5) * 0.72 + (noise3(v * 22.0 + uSeed) - 0.5) * 0.28;
        float genericBands = sin(v.y * 27. + flow * 180.) * .15 + sin(v.y * 10.3 + lon * 1.2) * .06;
        float marks = mix(terrain * .38, genericBands + fineFlow * .045, uBanded);
        vec3 baseTint = uTint * (.76 + marks);
        float spec = 0.0;
        vec3 nightEmissive = vec3(0.0);

        if (uAppearance == 1 || uAppearance == 2) {
          float region = noise3(v * 4.1 + uSeed) * .68 + noise3(v * 11.0 + uSeed) * .32;
          float grain = noise3(v * 58.0 + uSeed) - .5;
          if (uAppearance == 1) {
            float craterFloor = (1.0 - smoothstep(.12, .28, abs(noise3(v * 27.0 + uSeed) - .28)));
            float ejecta = pow(max(0.0, 1.0 - abs(noise3(v * 15.0 + uSeed) - .42) * 7.0), 3.0);
            baseTint = mix(vec3(.032,.028,.024), vec3(.28,.25,.21), region) + grain * .065 - craterFloor * .03 + ejecta * .05;
          } else {
            // 移植自 solar-atlas/planet-style-refinement.ts：Syrtis Major、奥林匹斯山、水手峡谷、赫拉斯盆地与极冠
            float darkRegion = smoothstep(.38, .61, region);
            vec3 syrtis = normalize(vec3(-.58, -.16, .80));
            float syrtisMask = 1.0 - smoothstep(.20, .34, length((v - syrtis) * vec3(1.2, 1.0, 2.0)) + grain * .025);
            vec3 olympusC = normalize(vec3(-.24, .32, .94));
            float olympusD = length(v - olympusC);
            float shield = 1.0 - smoothstep(.035, .14, olympusD);
            float caldera = 1.0 - smoothstep(.014, .034, olympusD);
            float canyonPath = v.y + .18 * v.x - .06 + sin(v.z * 12.0) * .035;
            float canyonReach = smoothstep(.16, .42, v.z) * smoothstep(-.25, .04, v.x);
            float canyon = (1.0 - smoothstep(.010, .027, abs(canyonPath))) * canyonReach;
            float hellas = 1.0 - smoothstep(.18, .31, length(v - normalize(vec3(.42, -.40, .82))));
            float cap = smoothstep(.86, .96, abs(v.y) + grain * .026);
            baseTint = mix(vec3(.39, .145, .085), vec3(.79, .39, .19), 1.0 - darkRegion);
            baseTint = mix(baseTint, vec3(.19, .12, .085), syrtisMask * .82);
            baseTint = mix(baseTint, vec3(.91, .56, .31), shield * .56);
            baseTint = mix(baseTint, vec3(.32, .16, .105), caldera * .72);
            baseTint = mix(baseTint, vec3(.23, .105, .072), canyon * .82);
            baseTint = mix(baseTint, vec3(.82, .49, .28), hellas * .68);
            baseTint = mix(baseTint, vec3(.94, .86, .72), cap * .92);
            baseTint += grain * .035;
          }
        } else if (uAppearance == 3) {
          float broadFlow = noise3(v * vec3(2.5, 6.5, 2.5) + vec3(17., 4., 8.));
          float shear = warpedLat + (broadFlow - .5) * .29 + sin(lon * 2.0 + latitude * 5.0) * .035;
          float clouds = noise3(vec3(v.x * 4.2, shear * 34., v.z * 4.2) + vec3(7., 8., 12.));
          float veil = .57 + sin(shear * 23.0 + lon * 1.4) * .13 + (broadFlow - .5) * .32 + (clouds - .5) * .19;
          baseTint = mix(vec3(.28,.17,.075), vec3(.72,.57,.35), clamp(veil, 0.0, 1.0));
        } else if (uAppearance == 4) {
          float continentalMass = max(dot(v, normalize(vec3(.92,.48,.39))) - .53,
            max(dot(v, normalize(vec3(-.63,.35,.88))) - .68,
              max(dot(v, normalize(vec3(.47,-.42,-.88))) - .62,
                dot(v, normalize(vec3(-.70,-.64,-.80))) - .82)));
          float continentalShelf = continentalMass + (noise3(v * 7.0 + 26.0) - .5) * .19
            + (noise3(v * 19.0 + 12.0) - .5) * .038;
          float land = smoothstep(-.016, .021, continentalShelf);
          float coast = smoothstep(-.10, -.008, continentalShelf);
          vec3 ocean = mix(vec3(.005,.022,.082), vec3(.014,.058,.14), coast);
          vec3 ground = mix(vec3(.026,.068,.020), vec3(.19,.115,.046),
            smoothstep(.45,.78,abs(v.y) + noise3(v * 4.0) * .47));
          float snow = smoothstep(.90,.98,abs(v.y) + (cloudNoise - .5) * .082);
          float cloudBend = noise3(v * 3.6 + vec3(21.,5.,3.));
          float weather = noise3(vec3(v.x * 6.0, (latitude + (cloudBend - .5) * .40) * 10.0, v.z * 6.0) + vec3(22.,14.,4.));
          float cloudDetail = uDetailLevel > 0.25 ? noise3(v * 14.0 + vec3(8., 19., 5.)) * 0.14 : 0.0;
          float cloudCover = smoothstep(.51, .83, weather + cloudDetail - 0.05) * .62;
          // 离线地球云层投影：沿太阳切线向阳侧偏移采样云盖，对下伏海陆投下软阴影
          float cloudShadowOcc = 0.0;
          if (uDetailLevel > 0.25 && rawNdl > -0.05) {
            vec3 tangSun = L - baseN * dot(L, baseN);
            vec3 upA = abs(v.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
            vec3 tT = normalize(cross(upA, v));
            vec3 tB = normalize(cross(v, tT));
            vec3 localSunTan = tT * dot(tangSun, vWorldT) + tB * dot(tangSun, vWorldB);
            vec3 vSh = normalize(v + localSunTan * 0.024);
            float latSh = asin(clamp(vSh.y, -1.0, 1.0));
            float bendSh = noise3(vSh * 3.6 + vec3(21.,5.,3.));
            float weatherSh = noise3(vec3(vSh.x * 6.0, (latSh + (bendSh - .5) * .40) * 10.0, vSh.z * 6.0) + vec3(22.,14.,4.));
            cloudShadowOcc = smoothstep(.52, .84, weatherSh) * 0.44 * smoothstep(0.0, 0.22, rawNdl);
          }
          vec3 surfaceCol = mix(ocean, ground, land) * (1.0 - cloudShadowOcc);
          baseTint = mix(surfaceCol, vec3(.75,.81,.88), max(snow, cloudCover));
          spec = pow(max(0.0, dot(n, H)), 52.0) * (1.0 - land) * (1.0 - cloudCover) * (1.0 - cloudShadowOcc) * light * 0.46;
          float nightMask = 1.0 - smoothstep(-0.18, 0.08, rawNdl);
          float latBand = 1.0 - smoothstep(0.56, 0.78, abs(v.y));
          float metroCluster = smoothstep(0.54, 0.74, noise3(v * 7.5 + 1.9));
          float cityMask = land * latBand * metroCluster * smoothstep(0.62, 0.84, noise3(v * 26.0 + 3.7)) * smoothstep(0.70, 0.88, noise3(v * 58.0));
          nightEmissive = vec3(1.0, 0.68, 0.28) * cityMask * nightMask * 1.15;
        } else if (uAppearance == 5) {
          // 移植自 solar-atlas/planet-style-refinement.ts：土星暖金带反差 + 蓝灰极冠 + 北极六边形急流与极涡风眼
          float fineBelts = sin(warpedLat * 48. + fineFlow * .52) * .095 + sin(warpedLat * 19.) * .10;
          baseTint = mix(vec3(.36,.26,.15), vec3(.82,.72,.52), clamp(.55 + fineBelts + cloudNoise * .22, 0.0, 1.0));
          float polarHood = smoothstep(.72, .94, abs(v.y));
          baseTint = mix(baseTint, vec3(.48,.52,.50), polarHood * .38);
          float sector = mod(lon + 3.14159265, 1.04719755) - 0.52359878;
          float hexDist = length(v.xz) * cos(sector);
          float hexInterior = (1.0 - smoothstep(.192, .220, hexDist)) * smoothstep(.90, .96, v.y);
          float hexJet = exp(-pow((hexDist - .211) / .014, 2.0)) * smoothstep(.90, .96, v.y);
          float polarEye = (1.0 - smoothstep(.032, .068, length(v.xz))) * smoothstep(.96, .99, v.y);
          baseTint = mix(baseTint, vec3(.54,.58,.52), hexInterior * .38);
          baseTint = mix(baseTint, vec3(.74,.70,.56), hexJet * .28);
          baseTint = mix(baseTint, vec3(.26,.30,.28), polarEye * .55);
        } else if (uAppearance == 6) {
          // 移植自 solar-atlas/planet-style-refinement.ts：双频甲烷雾霾 + 季节性极冠 + 亮甲烷冰云条纹
          float bandU = .5 + .5 * sin(v.y * 18.0 + cloudNoise * 1.6);
          float fineBandU = .5 + .5 * sin(v.y * 52.0 + cloudNoise * 3.4);
          float hemi = smoothstep(-.55, .75, v.y) * .5 + .5;
          baseTint = mix(vec3(.24,.50,.56), vec3(.56,.74,.72), cloudNoise * .26 + bandU * .32 + fineBandU * .10);
          baseTint = mix(baseTint, vec3(.32,.60,.62), (1.0 - hemi) * .20);
          float capU = smoothstep(.55, .88, v.y);
          baseTint = mix(baseTint, mix(vec3(.76,.86,.82), baseTint, .30), capU * .44);
          float streakU = smoothstep(.76, .92, noise3(vec3(v.x * 3.2, v.y * 28.0, v.z * 9.0))) * smoothstep(.12, .42, abs(v.y));
          baseTint = mix(baseTint, vec3(.88,.95,.93), streakU * .34);
        } else if (uAppearance == 7) {
          float streakLatitude = latitude + .023 * sin(lon * 2.3 + latitude * 3.0);
          float fragments = smoothstep(.52,.79,noise3(v * vec3(9.,3.,9.) + vec3(3.,12.,7.)));
          float streaks = (exp(-pow(abs(streakLatitude - .35) * 33.0, 2.0))
            + .77 * exp(-pow(abs(streakLatitude + .57) * 28.0, 2.0))) * fragments;
          float haze = .31 + .25 * abs(v.y) + .06 * sin(latitude * 13.0);
          baseTint = mix(vec3(.015,.055,.19), vec3(.075,.20,.44), haze);
          baseTint = mix(baseTint, vec3(.44,.58,.76), streaks * .36);
        }
        vec3 jupiterCloud = mix(vec3(.16,.11,.085), vec3(.68,.56,.42), mix(bandGate, jovianBandGate, uJovian));
        jupiterCloud = mix(jupiterCloud, vec3(.40,.20,.11), smoothstep(.15,.82,sin(warpedLat*13. + lon*1.1 + cloudNoise)) * .34);
        float brokenZone = smoothstep(.63,.88,abs(latitude)) * (cloudNoise - .49) * .22;
        jupiterCloud += vec3(brokenZone * .42, brokenZone * .32, brokenZone * .25);
        jupiterCloud += (fineFlow + cloudNoise - .5) * .055;
        jupiterCloud = mix(jupiterCloud, vec3(.72,.60,.46), stormWall * .58);
        jupiterCloud = mix(jupiterCloud, vec3(.52,.11,.045) + vec3((cloudNoise-.5)*.07), stormMask * (.66 + stormEye * .18));
        jupiterCloud = mix(jupiterCloud, vec3(.24,.055,.028), stormEye * stormMask * .32);
        jupiterCloud = mix(jupiterCloud, vec3(.76,.54,.38), vortexLight * .36);
        jupiterCloud = mix(jupiterCloud, vec3(.18,.075,.05), vortexShade * .28);
        jupiterCloud = mix(jupiterCloud, mix(vec3(.30,.12,.075), vec3(.68,.40,.24), cloudNoise), wakeEdge * .32);
        jupiterCloud = mix(jupiterCloud, mix(vec3(.38,.14,.085), vec3(.70,.42,.24), cloudNoise), wake * .58);
        jupiterCloud = mix(jupiterCloud, vec3(.80,.62,.44), wakeCore * .34);
        jupiterCloud = mix(jupiterCloud, mix(vec3(.45,.26,.15), vec3(.80,.66,.50), jovianMeso), filaments * .30);
        jupiterCloud = mix(jupiterCloud, vec3(.82,.68,.52), jetLightThreads * .48);
        jupiterCloud = mix(jupiterCloud, vec3(.22,.13,.10), jetWarmThreads * .32);
        jupiterCloud = mix(jupiterCloud, vec3(.76,.58,.40), stormFilaments * .20);
        vec3 lit = mix(baseTint, jupiterCloud, uJovian);
        lit = mix(lit, mix(lit, vec3(.16,.54,.64), .50), uIce);
        lit = lit * (0.005 + light * 0.98) + vec3(0.92, 0.96, 1.0) * spec + nightEmissive;
        float rimScale = uJovian > 0.5 ? 0.38 : 0.82;
        lit += (uJovian > .5 ? vec3(.16,.12,.09) : uTint) * edge * sunFacing * (.06 + light * .09) * rimScale;
        lit += (uTint + vec3(.10,.16,.26)) * edge * sunFacing * (.06 + light * .09) * rimScale;
        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return mesh(new THREE.SphereGeometry(displayRadius, body.id === 'jupiter' ? 128 : 64, body.id === 'jupiter' ? 88 : 44), material);
}

function satelliteMesh(body, displayRadius) {
  // 0=Io, 1=Europa, 2=Ganymede, 3=Callisto, 4=Luna/Generic, 5=Enceladus, 6=Titan, 7=Iapetus, 8=Mimas, 9=Triton
  const kindMap = {
    io: 0, europa: 1, ganymede: 2, callisto: 3,
    enceladus: 5, titan: 6, iapetus: 7, mimas: 8, triton: 9,
  };
  const kind = kindMap[body.id] ?? 4;
  const material = new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color(body.color) }, uKind: { value: kind }, uLight: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: `
      varying vec3 vPoint;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying vec3 vWorldT;
      varying vec3 vWorldB;
      void main() {
        vec3 dir = normalize(position);
        vPoint = dir;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec3 upAxis = abs(dir.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tangT = normalize(cross(upAxis, dir));
        vec3 tangB = normalize(cross(dir, tangT));
        vWorldT = normalize(mat3(modelMatrix) * tangT);
        vWorldB = normalize(mat3(modelMatrix) * tangB);
        vec4 world = modelMatrix * vec4(position, 1.);
        vEye = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      uniform float uKind;
      uniform vec3 uLight;
      varying vec3 vPoint;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying vec3 vWorldT;
      varying vec3 vWorldB;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(hash3(i), hash3(i + vec3(1.,0.,0.)), f.x);
        float b = mix(hash3(i + vec3(0.,1.,0.)), hash3(i + vec3(1.,1.,0.)), f.x);
        float c = mix(hash3(i + vec3(0.,0.,1.)), hash3(i + vec3(1.,0.,1.)), f.x);
        float d = mix(hash3(i + vec3(0.,1.,1.)), hash3(i + vec3(1.,1.,1.)), f.x);
        return mix(mix(a,b,f.y), mix(c,d,f.y), f.z);
      }
      float satHeight(vec3 p, float kind) {
        float base = noise3(p * 4.5 + kind) * 0.58 + noise3(p * 11.0 + kind * 1.7) * 0.42;
        if (kind > 0.5 && kind < 1.5) {
          float lineA = 1.0 - smoothstep(0.02, 0.085, abs(noise3(p * 8.5 + 1.2) - 0.5));
          return base * 0.52 - lineA * 0.24;
        }
        if (kind > 7.5 && kind < 8.5) {
          // 土卫一赫歇尔巨型撞击坑
          float d = length(p - normalize(vec3(0.45, 0.12, 0.88)));
          float bowl = 1.0 - smoothstep(0.0, 0.44, d);
          return base * 0.65 - bowl * 0.48;
        }
        return base * 0.78;
      }
      void main() {
        vec3 p = normalize(vPoint);
        vec3 baseN = normalize(vNormal);
        float eps = 0.012;
        vec3 upAxis = abs(p.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tangT = normalize(cross(upAxis, p));
        vec3 tangB = normalize(cross(p, tangT));
        float h0 = satHeight(p, uKind);
        float ht = satHeight(normalize(p + tangT * eps), uKind);
        float hb = satHeight(normalize(p + tangB * eps), uKind);
        vec3 n = normalize(baseN - (vWorldT * ((ht - h0) / eps) + vWorldB * ((hb - h0) / eps)) * 0.018);
        vec3 L = normalize(uLight);
        float rawNdl = dot(baseN, L);
        float light = max(0., dot(n, L)) * smoothstep(-0.08, 0.14, rawNdl);
        float sunFacing = smoothstep(-0.14, 0.32, rawNdl);
        float limb = pow(1. - max(0., dot(baseN, normalize(vEye))), 2.8);

        vec3 albedo = uTint * (0.82 + h0 * 0.34);
        vec3 emissive = vec3(0.0);

        if (uKind < 0.5) {
          // 木卫一 Io：硫磺黄橙岩浆斑块 + 暗色火山口热点
          float sulfur = noise3(p * 5.2 + 2.1);
          float hotspot = smoothstep(0.76, 0.92, noise3(p * 11.5 + 4.3));
          albedo = mix(vec3(0.86, 0.68, 0.24), vec3(0.56, 0.22, 0.06), sulfur);
          albedo = mix(albedo, vec3(0.16, 0.08, 0.05), hotspot * 0.85);
          emissive = vec3(1.0, 0.36, 0.06) * hotspot * 0.45;
        } else if (uKind < 1.5) {
          // 木卫二 Europa：洁白水冰 + 纵横交错红褐冰裂纹
          float lineae = 1.0 - smoothstep(0.02, 0.08, abs(noise3(p * 8.5 + 1.2) - 0.5));
          albedo = mix(vec3(0.84, 0.90, 0.92), vec3(0.46, 0.31, 0.22), lineae * 0.72);
        } else if (uKind < 2.5) {
          // 木卫三 Ganymede：暗色古撞击区 + 亮色冰槽沟
          float groove = smoothstep(0.38, 0.66, noise3(p * 6.0 + 1.4));
          albedo = mix(vec3(0.32, 0.29, 0.27), vec3(0.70, 0.68, 0.63), groove);
        } else if (uKind > 4.5 && uKind < 5.5) {
          // 土卫二 Enceladus：高反照率洁白冰壳 + 南极虎纹青蓝裂隙
          float south = smoothstep(-0.55, -0.92, p.y);
          float stripes = 1.0 - smoothstep(0.02, 0.14, abs(sin(p.x * 26.0 + p.z * 14.0)));
          albedo = mix(vec3(0.92, 0.96, 0.99), vec3(0.44, 0.80, 0.96), south * stripes * 0.78);
        } else if (uKind > 5.5 && uKind < 6.5) {
          // 土卫六 Titan：橙色雾霾底色 + 暗甲烷湖泊
          float lake = smoothstep(0.62, 0.78, noise3(p * 4.2 + 3.7)) * smoothstep(0.45, 0.85, abs(p.y));
          albedo = mix(vec3(0.78, 0.54, 0.26), vec3(0.22, 0.14, 0.09), lake * 0.75);
        } else if (uKind > 6.5 && uKind < 7.5) {
          // 土卫八 Iapetus：著名的阴阳双色调
          float darkSide = smoothstep(-0.22, 0.32, p.x);
          albedo = mix(vec3(0.82, 0.80, 0.76), vec3(0.18, 0.15, 0.13), darkSide);
        } else if (uKind > 8.5 && uKind < 9.5) {
          // 海卫一 Triton：淡粉氮冰哈密瓜皮纹理
          float cantaloupe = noise3(p * 14.0 + 2.4);
          albedo = mix(vec3(0.72, 0.68, 0.69), vec3(0.88, 0.82, 0.78), cantaloupe);
        }

        vec3 color = albedo * (0.010 + light * 0.94) + emissive;
        color += albedo * limb * sunFacing * 0.10;
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geo = new THREE.SphereGeometry(displayRadius, 36, 26);
  applyIrregularMoonGeometry(geo, body.id, displayRadius);
  const m = mesh(geo, material);
  attachSatellitePhenomena(body, m, displayRadius);
  return m;
}

function craft(detail = 'full') {
  return createStarfleetCraft(detail, billboardGlow);
}

function astronaut(accent, equipment = '') {
  return createTravellerModel(accent, equipment);
}

function consoleModel() {
  const object = new THREE.Group();
  const pearl = matte('#dce4ec', 0.32, 0.36);
  const metal = matte('#253442', 0.38, 0.54);
  const gold = matte('#d99e4c', 0.36, 0.52);
  const base = mesh(new THREE.CylinderGeometry(0.76, 0.96, 0.18, 24), pearl, 0, 0.09, 0);
  const baseRing = mesh(new THREE.TorusGeometry(0.84, 0.032, 8, 32), glow('#58e8ff'), 0, 0.19, 0);
  baseRing.rotation.x = Math.PI / 2;
  const mast = mesh(new THREE.CylinderGeometry(0.20, 0.28, 1.02, 16), metal, 0, 0.62, 0);
  const collar = mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.14, 16), gold, 0, 1.15, 0);
  // LCARS 弧形星联控制屏
  const screen = mesh(new THREE.BoxGeometry(1.16, 0.58, 0.12), metal, 0, 1.24, 0.30);
  screen.rotation.x = -0.46;
  screen.add(mesh(new THREE.PlaneGeometry(1.02, 0.44), glow('#103848'), 0, 0, 0.065));
  screen.add(mesh(new THREE.PlaneGeometry(0.92, 0.065), glow('#f2b45a'), 0, 0.14, 0.068));
  screen.add(mesh(new THREE.PlaneGeometry(0.68, 0.045), glow('#62e8f8'), -0.10, 0.02, 0.068));
  screen.add(mesh(new THREE.PlaneGeometry(0.82, 0.045), glow('#a694f8'), -0.04, -0.09, 0.068));
  // 悬浮双环全息星图投影
  const holoBeam = mesh(
    new THREE.CylinderGeometry(0.46, 0.18, 1.38, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#58ecff', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
    0, 1.92, 0
  );
  const holoRing = new THREE.Group();
  holoRing.position.set(0, 2.02, 0);
  const outerH = mesh(new THREE.TorusGeometry(0.44, 0.018, 8, 32), glow('#6ef4ff'));
  outerH.rotation.x = 0.65;
  const innerH = mesh(new THREE.TorusGeometry(0.28, 0.015, 8, 24), glow('#ffc970'));
  innerH.rotation.y = 0.8;
  const holoCore = mesh(new THREE.SphereGeometry(0.08, 12, 10), glow('#fff0c8'));
  holoRing.add(outerH, innerH, holoCore);
  object.userData.holoRing = holoRing;
  object.add(base, baseRing, mast, collar, screen, holoBeam, holoRing);
  return object;
}

function sentinelModel() {
  const object = new THREE.Group();
  const titanium = matte('#252a34', 0.34, 0.68);
  const armor = matte('#b85234', 0.46, 0.36);
  const eyeGlow = glow('#ff4d3d');
  const ringGlow = glow('#ff9852');

  // 暗钛重装核心 + 四翼稳定装甲鳍
  const core = mesh(new THREE.OctahedronGeometry(0.68, 1), titanium);
  const visorHood = mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.24, 12), titanium, 0, 0, 0.48);
  visorHood.rotation.x = Math.PI / 2;
  const eye = mesh(new THREE.SphereGeometry(0.24, 14, 10), eyeGlow, 0, 0, 0.60);
  const eyeHalo = billboardGlow('#ff5840', 2.4, 2.4, 0.55);
  eyeHalo.position.set(0, 0, 0.64);
  object.add(core, visorHood, eye, eyeHalo);

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const fin = mesh(new THREE.BoxGeometry(0.16, 0.52, 0.72), armor, Math.cos(a) * 0.74, Math.sin(a) * 0.74, -0.08);
    fin.rotation.z = a;
    object.add(fin);
  }

  // 双反向旋转能量稳定环
  const ringOuter = mesh(new THREE.TorusGeometry(1.05, 0.042, 8, 32), ringGlow);
  ringOuter.rotation.x = Math.PI / 2;
  const ringInner = mesh(new THREE.TorusGeometry(0.84, 0.032, 8, 28), eyeGlow);
  ringInner.rotation.y = Math.PI / 3;
  const thruster = billboardGlow('#48c8ff', 1.4, 1.8, 0.48);
  thruster.position.set(0, -0.82, 0);
  object.add(ringOuter, ringInner, thruster);
  object.userData.rings = [ringOuter, ringInner];
  return object;
}

function cockpit() {
  const model = new THREE.Group();
  const carbon = new THREE.MeshBasicMaterial({ color: '#161f27' });
  const metal = new THREE.MeshBasicMaterial({ color: '#2e424b' });
  const panel = new THREE.MeshBasicMaterial({ color: '#1b6572' });
  const readable = glow('#8ef3e4');
  const dashboard = mesh(new THREE.BoxGeometry(1.90, 0.18, 0.42), carbon, 0, -0.61, -0.80);
  dashboard.rotation.x = -0.12;
  model.add(dashboard);
  for (const side of [-1, 1]) {
    const rail = mesh(new THREE.BoxGeometry(0.067, 0.062, 0.83), metal, side * 0.61, -0.53, -0.68);
    rail.rotation.y = side * 0.27;
    const speedPanel = mesh(new THREE.BoxGeometry(0.31, 0.084, 0.016), panel, side * 0.35, -0.54, -0.61);
    speedPanel.rotation.z = side * -0.06;
    model.add(rail, speedPanel);
    for (let i = 0; i < 4; i += 1) {
      const lamp = mesh(new THREE.BoxGeometry(0.052, 0.009, 0.01), readable,
        side * 0.35 + (i - 1.5) * 0.065, -0.537, -0.598);
      model.add(lamp);
    }
  }
  model.renderOrder = 4;
  model.visible = false;
  return model;
}

function badge(color, width = 1.9) {
  const points = [
    new THREE.Vector3(0, 0.38, 0), new THREE.Vector3(0.32, 0, 0),
    new THREE.Vector3(0, -0.38, 0), new THREE.Vector3(-0.32, 0, 0),
  ];
  const shape = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  shape.scale.setScalar(width);
  return shape;
}

function atmosphere() {
  return mesh(
    new THREE.SphereGeometry(975, 32, 18),
    new THREE.ShaderMaterial({
      uniforms: { uAltitude: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform float uAltitude;
        uniform float uTime;
        varying vec3 vDirection;
        float hash2(vec2 cell) { return fract(sin(dot(cell, vec2(127.1,311.7)))*43758.5453); }
        float grain(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f*f*(3.0-2.0*f);
          return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),
                     mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);
        }
        void main() {
          vec3 dir = normalize(vDirection);
          vec3 sun = normalize(vec3(-0.46,0.27,-0.85));
          float angle = max(dot(dir,sun),0.);
          float depth = 1.0-smoothstep(70.,140.,uAltitude);
          float arc = exp(-abs(dir.y)*4.7);
          vec3 zenith = mix(vec3(.008,.014,.035),vec3(.20,.20,.26),depth);
          vec3 horizon = mix(vec3(.16,.14,.28),vec3(.82,.50,.30),depth);
          vec3 base = mix(zenith,horizon,arc*.91);
          vec2 sweep = vec2(atan(dir.z,dir.x)*3.6, dir.y*46.+uTime*.008);
          float dust = grain(sweep)+.50*grain(sweep*2.9)+.19*grain(sweep*7.8);
          float cloudy = smoothstep(.61,1.16,dust) * smoothstep(-.20,.09,dir.y)
            * (1.-smoothstep(.44,.87,dir.y)) * depth;
          base = mix(base,vec3(.73,.43,.31),cloudy*.24);
          base += vec3(1.,.70,.42)*pow(angle,30.)*.42*depth;
          base += vec3(1.,.92,.79)*smoothstep(.99924,.99974,angle)*(depth*.28 + .63);
          gl_FragColor = vec4(base,1.);
        }`,
      side: THREE.BackSide, depthWrite: false,
    }),
  );
}

function cloudLayer(height, phase) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { uPhase: { value: phase }, uTime: { value: 0 }, uDensity: { value: 0 } },
    vertexShader: `
      varying vec2 vPlane;
      void main() {
        vPlane = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vPlane;
      uniform float uPhase;
      uniform float uTime;
      uniform float uDensity;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float noise2(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);
      }
      void main() {
        vec2 pos=vPlane*vec2(.015,.031)+vec2(uTime*.019,uPhase*78.1);
        float n=noise2(pos)*.58+noise2(pos*2.15)*.28+noise2(pos*4.3)*.14;
        float edge=1.-smoothstep(430.,620.,length(vPlane));
        float coverage=smoothstep(.38,.75,n)*edge;
        gl_FragColor=vec4(mix(vec3(.55,.33,.30),vec3(.95,.69,.49),smoothstep(.55,.81,n)),coverage*uDensity);
      }`,
  });
  const result = mesh(new THREE.PlaneGeometry(1360, 1360), material, 0, height);
  result.rotation.x = -Math.PI / 2;
  return result;
}

function terrainMesh(seed) {
  const geometry = new THREE.PlaneGeometry(760, 760, 190, 190);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const tints = new Float32Array(position.count * 3);
  const dark = new THREE.Color('#603826');
  const red = new THREE.Color('#b76d48');
  const light = new THREE.Color('#d5a075');
  const mixed = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const surface = terrainHeight(x, z, seed);
    position.setY(i, surface);
    const channel = Math.sin(x * 0.042 + z * 0.045) * Math.cos(z * 0.07);
    const layer = Math.sin(surface * 1.88 + x * 0.12 - z * 0.078);
    const fraction = clamp((surface + 17) / 39 + channel * 0.12 + layer * 0.025, 0, 1);
    mixed.copy(dark).lerp(red, fraction).lerp(light, fraction ** 3 * 0.64);
    mixed.toArray(tints, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(tints, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vMarsPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vMarsPosition = position;',
    );
    shader.fragmentShader = 'varying vec3 vMarsPosition;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 p = vMarsPosition;
      float grains = sin(p.x * 7.9 + cos(p.z * 4.4)) * sin(p.z * 6.8 + sin(p.x * 3.9));
      float dust = sin(p.x * 0.42 + p.z * 0.47 + sin(p.z * 0.19) * 3.0);
      float sediment = sin(p.y * 3.1 + p.x * 0.033 + p.z * 0.061);
      float etched = smoothstep(0.1, 0.72, sin(p.x * 1.60 + p.z * 2.61 + dust * 3.0));
      diffuseColor.rgb *= 1.0 + (dust * 0.07 + grains * 0.09 + sediment * 0.08 - etched * .07);
      `,
    );
  };
  return mesh(geometry, material);
}

function scree(seed) {
  const count = 290;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.97, flatShading: true });
  const result = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material, count);
  const configuration = new THREE.Object3D();
  const rng = randomFor(seed + ':scree');
  const shade = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const distance = 12 + rng() ** 1.4 * 310;
    const angle = rng() * TAU;
    const x = Math.sin(angle) * distance;
    const z = Math.cos(angle) * distance;
    const size = 0.16 + (rng() ** 5) * (distance > 64 ? 4.6 : 1.2);
    configuration.position.set(x, terrainHeight(x, z, seed) + size * 0.2, z);
    configuration.scale.set(size * (1.5 + rng() * 0.7), size * (0.38 + rng() * 0.81), size * (0.65 + rng() * 0.86));
    configuration.rotation.set(rng() * 1.2, rng() * TAU, rng() * 0.7);
    configuration.updateMatrix();
    result.setMatrixAt(i, configuration.matrix);
    result.setColorAt(i, shade.setHSL(0.041 + rng() * 0.035, 0.28 + rng() * 0.14, 0.20 + rng() * 0.29));
  }
  result.instanceMatrix.needsUpdate = true;
  return result;
}

function landingPad(x, z, seed) {
  // The deck traces the same height field as the player and the lander.
  const geometry = new THREE.CircleGeometry(5.3, 48);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const localX = positions.getX(i);
    const localZ = positions.getZ(i);
    positions.setY(i, terrainHeight(x + localX, z + localZ, seed) + 0.11);
  }
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.add(mesh(geometry, matte('#423a38', 0.81, 0.2)));
  const edge = [];
  for (let step = 0; step < 64; step += 1) {
    const a = (step / 64) * TAU;
    const lx = Math.sin(a) * 5.35;
    const lz = Math.cos(a) * 5.35;
    edge.push(new THREE.Vector3(lx, terrainHeight(x + lx, z + lz, seed) + 0.16, lz));
  }
  group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edge), new THREE.LineBasicMaterial({ color: '#dfaa68' })));
  const lamp = glow('#e6b979');
  const lampGeometry = new THREE.BoxGeometry(0.38, 0.10, 0.86);
  for (let n = 0; n < 8; n += 1) {
    const a = (n / 8) * TAU;
    const lx = Math.sin(a) * 4.8;
    const lz = Math.cos(a) * 4.8;
    const beacon = mesh(lampGeometry, lamp, lx, terrainHeight(x + lx, z + lz, seed) + 0.18, lz);
    beacon.rotation.y = a;
    group.add(beacon);
  }
  return group;
}

function surfaceMarkers(scene, entries, seed) {
  const markerObjects = new Map();
  let crewNumber = 0;
  for (const marker of entries) {
    const { type, id } = marker;
    if (!type || !id || markerObjects.has(id)) continue;
    let structure;
    let color;
    let rise;
    let offset = 0;
    switch (type) {
      case 'ship':
      case 'lander':
        structure = craft();
        color = '#ffb878';
        rise = 2.62;
        offset = 0.57;
        scene.add(landingPad(finite(marker.x), finite(marker.z), seed));
        break;
      case 'terminal':
      case 'survey':
        structure = consoleModel();
        color = '#6eebf5';
        rise = 2;
        break;
      case 'crew':
      case 'npc': {
        const first = crewNumber++ % 2 === 0;
        structure = astronaut(first ? '#428f97' : '#c77744', first ? 'navigator' : 'engineer');
        color = first ? '#9be7eb' : '#ffd0a0';
        rise = 2.56;
        structure.rotation.y = first ? -0.48 : 0.48;
        break;
      }
      case 'sentinel':
      case 'enemy':
        structure = createEnemyUnitModel(marker.kind === 'heavy' ? 'heavy' : 'interceptor');
        color = marker.kind === 'heavy' ? '#ff9d3b' : '#58e8ff';
        rise = 1.65;
        offset = marker.kind === 'heavy' ? 1.02 : 2.35;
        break;
      case 'crystal':
        structure = createMineralNodeModel(marker.resource);
        color = marker.resource === 'carbon' ? '#d45c5c' : marker.resource === 'dihydrogen' ? '#4eb8e6' : '#e0a448';
        rise = 1.65;
        break;
      default:
        structure = consoleModel();
        color = '#63c4e5';
        rise = 2;
    }
    const icon = badge(color);
    icon.position.y = rise;
    if (type === 'crew' || type === 'npc' || type === 'sentinel' || type === 'enemy') {
      icon.visible = false;
    }
    structure.add(icon);
    structure.userData.hit = { type, id };
    markerObjects.set(id, { structure, icon, offset, type, data: marker });
    scene.add(structure);
  }
  return markerObjects;
}

function disposeTree(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      const ownMaterials = Array.isArray(object.material) ? object.material : [object.material];
      ownMaterials.forEach((material) => materials.add(material));
    }
    if (object.isInstancedMesh) object.dispose();
  });
  for (const material of materials) {
    for (const property of Object.values(material)) if (property?.isTexture) textures.add(property);
    for (const { value } of Object.values(material.uniforms ?? {})) {
      if (value?.isTexture) textures.add(value);
    }
    material.dispose();
  }
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  if (scene.userData?.envTarget) {
    scene.userData.envTarget.dispose();
    scene.userData.envTarget = null;
  }
  scene.environment = null;
  scene.clear();
}

// 00–04 / 06 深空大尺度场景构造群已外置至 ./scene/deep-field-scenes.js

/**
 * Owns visuals and picking. The app supplies simulation state and handles input
 * and transitions. Yaw zero points along -Z and positive pitch looks upward.
 */
export class AtlasScene {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    let rendererName = null;
    try {
      const gl = this.renderer.getContext();
      const dbg = gl?.getExtension?.('WEBGL_debug_renderer_info');
      rendererName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl?.getParameter?.(gl.RENDERER);
    } catch {}
    this.qualityTier = resolveDefaultQualityTier({
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
      rendererName,
      deviceMemoryGb: typeof navigator !== 'undefined' ? navigator.deviceMemory : null,
    });
    this.qualityConfig = getRenderQualityConfig(this.qualityTier);
    this.qualityMode = this.qualityTier === 'eco' ? 'low' : this.qualityTier;
    this.renderer.shadowMap.enabled = this.qualityConfig.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ratio = Math.min(window.devicePixelRatio || 1, this.qualityConfig.maxPixelRatio);
    this.renderer.setPixelRatio(this.ratio);
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.10, 9000);
    this.scene = null;
    this.state = { view: 'galaxy', seed: 'ATLAS-7' };
    this.view = null;
    this.seed = null;
    this.data = {};
    this.picks = [];
    this.time = 0;
    this.galaxyClock = 0;
    this.galaxyTrackedIndex = -1;
    this.galaxyTrackedPosition = new THREE.Vector3();
    this.solarTime = 0;
    this.frameReady = false;
    this.renderDirty = true;
    this.sceneRevision = 0;
    this.lastRenderedRevision = -1;
    this.resizeRevision = 0;
    this.lastRenderedCamera = new THREE.Vector3();
    this.lastRenderedAim = new THREE.Vector3();
    this.lastRenderedRotation = new THREE.Quaternion();
    this.lastRenderedSelection = null;
    this.aim = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.offset = new THREE.Vector3();
    this.angles = new THREE.Euler(0, 0, 0, 'YXZ');
    this.rotation = new THREE.Quaternion();
    this.pointer = new THREE.Vector2();
    this.projection = new THREE.Vector3();
    this.projectGalaxyMatrix = new THREE.Matrix4();
    this.galaxyPickCache = null;
    this.galaxyPlane = new THREE.Plane();
    this.galaxyPlaneNormal = new THREE.Vector3();
    this.galaxyPlanePoint = new THREE.Vector3();
    this.galaxyOffset = new THREE.Vector3();
    this.galaxyPan = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.diagnostics = { renderCount: 0, galaxyRenderCount: 0, galaxyProjectionBuildCount: 0, lastGalaxyPickCandidates: 0 };
    this.resize();
  }

  setState(state) {
    this.state = state;
    const seed = String(state.view === 'surface' ? (state.surfaceTarget?.seed ?? state.seed ?? 'ATLAS-7') : (state.seed ?? 'ATLAS-7'));
    const view = ['galaxy', 'solar', 'surface', 'orbit'].includes(state.view) ? state.view : 'galaxy';
    const defaultScale = { galaxy: 5, solar: 8, surface: 9, orbit: 8 }[view];
    const scale = view === 'surface' || view === 'orbit'
      ? defaultScale : clamp(Math.round(finite(state.scaleId, defaultScale)), 0, 8);
    const markerSource = Array.isArray(state.markers) ? state.markers : DEFAULT_MARKERS;
    const signature = view === 'surface' ? markerSource.map(({ id, type }) => id + ':' + type).join('|') : '';
    const galaxy = view !== 'surface' && view !== 'orbit' && scale === 5 && Array.isArray(state.galaxy)
      ? state.galaxy : null;
    const systemSpec = view !== 'surface' && view !== 'orbit' && scale === 7 && Array.isArray(state.systemSpec?.planets)
      ? state.systemSpec : null;
    const systemPlanets = systemSpec?.planets ?? null;
    const systemKey = systemSpec?.id ?? null;
    const systemStarColor = systemSpec?.star?.color;
    if (view === this.view && scale === this.scale && seed === this.seed && signature === this.markerSignature
      && galaxy === this.galaxy && systemPlanets === this.systemPlanets
      && systemKey === this.systemKey && systemStarColor === this.systemStarColor) {
      this.state = state;
      return;
    }
    if (this.frontier) { this.frontier.dispose(); this.frontier = null; }
    if (this.vfx) { this.vfx.dispose(); this.vfx = null; }
    if (this.data?.fpsViewModel) this.data.fpsViewModel.dispose();
    if (this.scene) disposeTree(this.scene);
    this.view = view;
    this.scale = scale;
    this.seed = seed;
    this.markerSignature = signature;
    this.galaxy = galaxy;
    this.systemPlanets = systemPlanets;
    this.systemKey = systemKey;
    this.systemStarColor = systemStarColor;
    this.frameReady = false;
    this.renderDirty = true;
    this.sceneRevision += 1;
    this.lastRenderedSelection = null;
    this.galaxyTrackedIndex = -1;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(view === 'surface' ? '#060913' : '#010206');
    this.picks = [];
    this.galaxyPickCache = null;
    this.data = {};
    if (view === 'surface') this.buildSurface(markerSource);
    else if (view === 'orbit') this.buildOrbit();
    else if (scale === 5) this.buildGalaxy(galaxy);
    else if (scale === 7) this.buildSolar(true, systemSpec);
    else if (scale === 8) this.buildSolar();
    else this.buildDeepField();
    this.applyQualityUniforms();
    this.renderer.renderLists.dispose();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.bloomComposer?.setSize(width, height);
    if (this.bloomPass) {
      const bloomScale = this.qualityMode === 'balanced' ? 0.5 : 1.0;
      this.bloomPass.setSize(Math.max(1, Math.round(width * bloomScale)), Math.max(1, Math.round(height * bloomScale)));
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.frameReady = false;
    this.renderDirty = true;
    this.resizeRevision += 1;
    this.galaxyPickCache = null;
    return true;
  }

  buildGalaxy(catalog) {
    const source = catalog ?? seededGalaxy(this.seed, 6200);
    const layout = buildGalaxyLayout(source, this.seed);
    const ids = [];
    const indexById = new Map();
    const toWorld = (entry, size, color) => ({
      x: entry.x * GALAXY_SCALE.x,
      y: entry.y * GALAXY_SCALE.y,
      z: entry.z * GALAXY_SCALE.z,
      color: color ?? entry.color,
      opacity: entry.opacity,
      size,
    });
    const stars = [];
    for (const entry of layout.stars) {
      if (indexById.has(entry.id)) continue;
      indexById.set(entry.id, stars.length);
      ids.push(entry.id);
      const lod = hashSeed(`${this.seed}:galaxy-lod:${entry.id}`) / 4294967296;
      stars.push({
        ...toWorld(entry.display, entry.display.size, entry.display.color), id: entry.id, lod,
        selected: entry.id === this.state.selectedSystemId
      });
    }
    const mainDisk = starPoints(stars, 3.9, .95, this.ratio, { lod: true });
    const detailRandom = randomFor(`${layout.seed}:galaxy-cloud-stars`);
    const scatter = () => detailRandom() + detailRandom() + detailRandom() - 1.5;
    const strongArms = [];
    const weakArms = [];
    const diffuse = layout.diffuse.map(point => toWorld(point, .42 + point.size * 8,
      point.emission ? '#ba9ba9' : '#a2a9b5'));
    for (const arm of layout.arms) {
      const strong = arm.strength > .7;
      const destination = strong ? strongArms : weakArms;
      for (const segment of arm.segments) {
        const radius = Math.hypot(segment.x, segment.z);
        const reach = .032 + radius * .057;
        destination.push(toWorld({
          ...segment, x: segment.x + scatter() * reach,
          z: segment.z + scatter() * reach,
          opacity: segment.opacity * (1 - THREE.MathUtils.smoothstep(radius, .62, .97) * .76)
        },
          segment.size, strong ? '#b8c7e0' : '#9ca6be'));
        // A few resolved knots sit inside arm fragments, with rare cool young stars.
        if (segment.branch || radius < .23 || radius > .86 || detailRandom() > (strong ? .19 : .10)) continue;
        const cool = detailRandom() < .36;
        const spread = .010 + detailRandom() * .015;
        const population = 9 + Math.floor(detailRandom() * 17);
        if (cool) {
          const glow = .76 + detailRandom() * .24;
          diffuse.push(toWorld({ ...segment, opacity: .14 * glow }, 7.7 * glow, '#9ab6df'));
          diffuse.push(toWorld({ ...segment, opacity: .60 * glow }, 2.25 * glow, '#ccddff'));
        }
        for (let member = 0; member < population; member += 1) {
          const x = scatter();
          const z = scatter();
          const prominence = (1 - Math.min(1, Math.hypot(x, z) * .56)) * (.55 + detailRandom() * .45);
          diffuse.push(toWorld({
            x: segment.x + x * spread, y: segment.y + scatter() * spread * .48,
            z: segment.z + z * spread, opacity: prominence * ((cool ? .74 : .62) - radius * .18)
          },
            .44 + prominence * (cool ? 1.20 : .79), cool ? '#c1d4f5' : '#d8cbba'));
        }
      }
    }
    const dust = layout.dust.map(point => toWorld(point, 1.1 + point.size * 32, '#151318'));
    const armLayer = starPoints(strongArms, 2.05, .54, this.ratio);
    const secondaryArms = starPoints(weakArms, 1.75, .30, this.ratio);
    const dustLayer = starPoints(dust, 1.45, .31, this.ratio, { blending: THREE.NormalBlending });
    const diffuseLayer = starPoints(diffuse, 2.7, .68, this.ratio);
    const barLayer = starPoints(layout.bar.map(point => toWorld(point, point.size, '#dfc29e')), 2.15, .66, this.ratio);
    const bulgeLayer = starPoints(layout.bulge.map(point => toWorld(point, point.size, '#efd8b4')), 2.05, .77, this.ratio);
    dustLayer.renderOrder = -.5;
    for (const layer of [armLayer, secondaryArms, dustLayer, diffuseLayer, barLayer, bulgeLayer]) {
      layer.userData.baseOpacity = layer.material.uniforms.uOpacity.value;
    }
    const selection = new THREE.Group();
    const inner = orbitRing(3.3, '#f1bc76', .87);
    const outer = orbitRing(4.6, '#f1bc76', .33);
    inner.rotation.x = outer.rotation.x = Math.PI / 2;
    const selectionGlow = billboardGlow('#ffe4b8', 4.4, 4.4, .5);
    selectionGlow.material.depthTest = false;
    selectionGlow.renderOrder = 2;
    const selectionCore = mesh(new THREE.SphereGeometry(.78, 20, 14), new THREE.MeshBasicMaterial({
      color: '#fff1d9', transparent: true, opacity: .98, toneMapped: false, depthWrite: false, depthTest: false,
    }));
    selectionCore.renderOrder = 3;
    selection.add(inner, outer, selectionGlow, selectionCore);
    selection.visible = false;
    mainDisk.add(selection);
    const galaxyStructure = new THREE.Group();
    const diffuseBed = galaxyDiffuseBed(layout.seed);
    const { nebulaLayer, clusterLayer } = galaxyPopulationLayers(layout, toWorld, this.ratio);
    nebulaLayer.renderOrder = -.65;
    const driftLayers = [
      [mainDisk, galaxyDriftProfiles.stars], [armLayer, galaxyDriftProfiles.primary],
      [secondaryArms, galaxyDriftProfiles.secondary], [dustLayer, galaxyDriftProfiles.dust],
      [diffuseLayer, galaxyDriftProfiles.gas], [nebulaLayer, galaxyDriftProfiles.nebula],
      [clusterLayer, galaxyDriftProfiles.halo], [bulgeLayer, galaxyDriftProfiles.bulge],
      [barLayer, galaxyDriftProfiles.bar],
    ];
    for (const [layer, profile] of driftLayers) {
      layer.material.uniforms.uGalaxyDrift.value.fromArray(profile);
      // Any orbital angle must remain within the culling bounds.
      layer.geometry.computeBoundingSphere();
      const bounds = layer.geometry.boundingSphere;
      bounds.radius += bounds.center.length();
      bounds.center.set(0, 0, 0);
    }
    const solarBeacon = new THREE.Group();
    solarBeacon.position.set(34, 1.4, 32);
    const solarBeaconRing = orbitRing(2.6, '#f2c174', 0.88);
    const solarBeaconGlow = billboardGlow('#ffe6b8', 5.2, 5.2, 0.65);
    solarBeacon.add(solarBeaconRing, solarBeaconGlow);
    galaxyStructure.add(diffuseBed, mainDisk, barLayer, bulgeLayer, armLayer, secondaryArms, diffuseLayer, nebulaLayer, clusterLayer, dustLayer, solarBeacon);
    const updatePhenomena = createMilkyWayPhenomena(galaxyStructure, this.seed);
    galaxyStructure.rotation.x = -.16;
    const grandeurVeil = createCosmicGrandeurVeil(randomFor(this.seed + ':mw-veil'), this.ratio, 0.42);
    this.scene.add(grandeurVeil, distantStars(this.seed, this.ratio, 1450, .28, true), galaxyStructure);
    this.data = {
      mainDisk, galaxyStructure, galaxyIds: ids, galaxyIndexById: indexById,
      galaxySelection: selection, selectedIndex: -1, armLayer, secondaryArms, dustLayer, diffuseLayer, barLayer, bulgeLayer,
      diffuseBed, nebulaLayer, driftLayers, solarBeaconRing, updatePhenomena, layoutStats: layout.stats, provenance: layout.provenance
    };
  }

  buildDeepField() {
    const scene = this.scene;
    const seed = this.seed + ':scale:' + this.scale;
    const veilIntensity = this.scale === 0 ? 0.24 : 0.38;
    scene.add(
      createCosmicGrandeurVeil(randomFor(seed + ':veil'), this.ratio, veilIntensity),
      distantStars(seed, this.ratio, 1450, .54),
    );
    const deps = { randomFor, starPoints, billboardGlow };
    if (this.scale >= 0 && this.scale <= 4) {
      const built = buildDeepFieldComposition(scene, this.scale, seed, this.ratio, deps);
      if (built) this.data = built;
    } else if (this.scale === 6) {
      buildDeepNeighborhood(scene, seed, this.ratio, this.picks, deps);
    }
  }

  proceduralBodies() {
    const rng = randomFor(this.seed + ':planetary-system');
    const colors = ['#c99567', '#71aebf', '#b7a189', '#8a95ca'];
    return colors.map((color, i) => ({
      id: 'local-' + (i + 1), color, radius: 1.2 + i * 0.55 + rng() * 0.75,
      orbit: 18 + i * 20.5 + rng() * 4.8, period: 0.72 + 1.3 * (i + 1) ** 1.58,
    }));
  }

  buildSolar(procedural = false, systemSpec = null) {
    const isBlackHole = procedural && (systemSpec?.hazard ?? 0) >= 60;
    const isProtostar = !isBlackHole && procedural && systemSpec?.star?.starType === 'protostar';
    const starColor = procedural ? systemSpec?.star?.color ?? '#ffd8a4' : '#ffd78b';
    let sunCore, starClock, solarCorona = null, solarProminence = null, solarStreamers = null, solarWindVeil = null, sunGlint = null;
    if (isBlackHole) {
      const bh = createRelativisticBlackHole(5.6, 22.0);
      sunCore = bh.group;
      starClock = bh.clockUniform;
    } else {
      sunCore = isProtostar ? protostarVisual(starColor) : starSurface(starColor);
      starClock = (isProtostar ? sunCore.children[0] : sunCore).material.uniforms.uTime;
      solarCorona = createSolarCoronaShell(8.4, starColor);
      solarProminence = createEpicSolarProminence(7.6, starColor);
      solarStreamers = createSolarCoronaStreamers(7.6, this.seed ?? 'sol');
      solarWindVeil = createSolarWindVeil(8.6, (this.seed ?? 'sol') + ':wind');
      const sunPoint = new THREE.PointLight(starColor, 3.8, 0, 0.08);
      const spaceFill = new THREE.AmbientLight('#5c739c', 0.48);
      sunGlint = createStarGlintSprite(starColor, procedural ? 44 : 46);
      sunGlint.userData.baseScale = sunGlint.scale.x;
      sunCore.add(solarCorona, solarProminence, solarStreamers, solarWindVeil, sunPoint, spaceFill, sunGlint);
    }
    const tint = billboardGlow(procedural ? starColor : '#ffa844', procedural ? 26 : 30, procedural ? 26 : 30, .20);
    tint.userData.baseScale = tint.scale.x;
    const orbitTint = new THREE.Color('#93abc7').lerp(new THREE.Color(starColor), .30);
    const disk = new THREE.Group();
    const ringMesh = new THREE.Group();
    const moonLayer = new THREE.Group();
    const moonOrbitLayer = new THREE.Group();
    const planets = [];
    const moonsAll = [];
    const bodies = procedural ? systemSpec?.planets ?? this.proceduralBodies() : SOLAR_BODIES;
    const phaseRandom = procedural ? randomFor(this.seed + ':phase:' + (systemSpec?.id ?? 'local')) : null;
    let maxOrbit = 0;
    const solarBudget = this.qualityConfig?.starfieldBudgetScale ?? 1.0;
    const solarBackdrop = createSolarDeepBackdrop({ radius: 4200 });
    solarBackdrop.add(
      distantStars(this.seed + ':sol', this.ratio, Math.round(900 * solarBudget), .68, false, true),
    );
    if (procedural) sunCore.scale.setScalar(.85);
    for (let index = 0; index < bodies.length; index += 1) {
      const body = bodies[index];
      maxOrbit = Math.max(maxOrbit, body.orbit);
      const object = new THREE.Group();
      const model = planetMesh(body, body.radius * 1.10);
      if (!procedural && body.id === 'earth') {
        upgradeEarthWithBlenderGLB(model, body.radius * 1.10);
        const observatory = createDeepSpaceObservatory(body.radius * 1.10);
        observatory.position.set(body.radius * 2.35, body.radius * 0.95, 0);
        observatory.rotation.set(0.24, -0.55, 0.12);
        object.add(observatory);
        object.userData.observatory = observatory;
      }
      model.userData.hit = { type: procedural ? 'system-planet' : 'planet', id: body.id };
      const moons = [];
      if (body.id === 'jupiter' || (body.moons?.length ?? 0) > 0) {
        for (let moonIndex = 0; moonIndex < (body.moons?.length ?? 0); moonIndex += 1) {
          const moon = body.moons[moonIndex];
          const orbitalRadius = body.id === 'jupiter'
            ? body.radius * (2.1 + moonIndex * .73)
            : body.id === 'saturn'
              ? body.radius * (2.78 + moonIndex * .52)
              : body.id === 'uranus'
                ? body.radius * (2.15 + moonIndex * .48)
                : body.radius * (2.3 + moonIndex * .58);
          const moonMesh = satelliteMesh(moon, moon.radius);
          moonMesh.userData.hit = { type: 'moon', id: moon.id };
          moonLayer.add(moonMesh);
          this.picks.push(moonMesh);
          moonsAll.push({ ...moon, visualRadius: moon.radius, bodyId: body.id, model: moonMesh, orbitalRadius });
          const moonOrbit = orbitRing(orbitalRadius, body.id === 'jupiter' ? '#bba78b' : '#91adba', .36, -Math.asin(.16));
          moonOrbitLayer.add(moonOrbit);
          if (moon.id === 'io') {
            const ioTorus = createIoPlasmaTorus(orbitalRadius);
            moonOrbit.add(ioTorus);
          } else if (moon.id === 'enceladus') {
            const eRing = createSaturnERingMesh(orbitalRadius);
            moonOrbit.add(eRing);
          }
          moons.push({ data: moon, model: moonMesh, orbit: moonOrbit, orbitalRadius, phase: moon.phase ?? moonIndex * 1.4 });
        }
      }
      let framingRadius = body.radius * 1.10;
      const marker = new THREE.Group();
      const outline = orbitRing(body.radius * 1.68 + 0.38, '#f1ad62', 0.85);
      const outer = orbitRing(body.radius * 1.96 + 0.51, '#f1ad62', 0.30);
      outline.rotation.x = outer.rotation.x = Math.PI / 2;
      marker.add(outline, outer);
      marker.visible = false;
      const atmoMap = {
        mercury: ['#c7bba8', 0.16, 4.4, 1.016],
        earth: ['#4fa4ff', 0.66, 3.6, 1.028],
        mars: ['#e89668', 0.38, 3.8, 1.022],
        venus: ['#f2cf8d', 0.48, 3.4, 1.026],
        jupiter: ['#dfb68a', 0.28, 4.4, 1.020],
        saturn: ['#e6cf9e', 0.30, 4.2, 1.020],
        uranus: ['#7cd8dc', 0.44, 3.6, 1.024],
        neptune: ['#5b9cff', 0.52, 3.4, 1.025],
      };
      if (atmoMap[body.id] && (this.qualityConfig?.atmosphereShellsEnabled ?? true)) {
        const [aCol, aInt, aPow, aScale] = atmoMap[body.id];
        model.add(createRayleighAtmosphere(body.radius * 1.10 * aScale, aCol, aInt, aPow));
        if (body.id === 'venus' || body.id === 'jupiter' || body.id === 'saturn') {
          const cloudEnv = createPlanetCloudEnvelope(body.radius * 1.10 * 1.012, body.id);
          model.add(cloudEnv);
          model.userData.cloudEnvelope = cloudEnv;
        }
      } else if (procedural && (this.qualityConfig?.atmosphereShellsEnabled ?? true)) {
        const aInt = body.kind === 'gas-giant' ? 0.24 : body.kind === 'ice-giant' ? 0.42 : 0.34;
        model.add(createRayleighAtmosphere(body.radius * 1.10 * 1.025, body.color ?? starColor, aInt, 3.6));
      }
      const obliquityRad = !procedural ? THREE.MathUtils.degToRad(SOLAR_J2000_EPOCH[body.id]?.obliquityDeg ?? 0) : 0;
      const spinPivot = new THREE.Group();
      spinPivot.rotation.z = obliquityRad;
      spinPivot.add(model);
      object.add(spinPivot, marker);
      if (body.id === 'saturn' || (procedural && body.hasRing && body.kind === 'gas-giant')) {
        framingRadius = body.radius * 2.55;
        const saturnRings = createSaturnRingMesh(body.radius * 1.40, body.radius * 2.55, body.radius * 1.10);
        saturnRings.rotation.z = 0;
        spinPivot.add(saturnRings);
        model.userData.saturnRings = saturnRings;
      } else if (body.id === 'uranus' || (procedural && body.hasRing)) {
        const minimum = body.radius * 1.32;
        const maximum = body.radius * 1.78;
        framingRadius = maximum;
        const uranusRings = createUranusRingMesh(minimum, maximum, body.radius * 1.10);
        // 天王星自转轴倾角 ~97.77° 已由 spinPivot 提供
        spinPivot.add(uranusRings);
      }
      const baseOrbitOpacity = index < 4 ? 0.095 : 0.072;
      const ring = orbitTrack(body.orbit, procedural ? orbitTint : index < 4 ? '#8fa8b2' : '#69839e', baseOrbitOpacity);
      ring.material.userData.baseOpacity = baseOrbitOpacity;
      const trailHex = procedural ? starColor : (index < 4 ? '#a8d8e6' : '#d6ba8e');
      const phaseTrail = createOrbitalPhaseTrail(trailHex, 36);
      const telemetryPin = createPlanetTelemetryPin(trailHex);
      ringMesh.add(ring, phaseTrail, telemetryPin);
      this.picks.push(model);
      const phase = procedural ? TAU * phaseRandom() : j2000PlanetMeanAnomaly(body.id);
      const elements = procedural ? null : SOLAR_ORBIT_ELEMENTS[body.id];
      const readableOrbit = elements ? orbitShape(elements, true, index) : null;
      const referenceOrbit = elements ? orbitShape(elements, false, index) : null;
      planets.push({ body, object, spinPivot, model, marker, phase, moons, framingRadius, orbitLine: ring, phaseTrail, telemetryPin, readableOrbit, referenceOrbit });
      disk.add(object);
    }

    const belt = new THREE.Group();
    if (!procedural || systemSpec?.isCatalogPreset) {
      const rng = randomFor(this.seed + ':belt:' + (systemSpec?.id ?? 'sol'));
      const [bMin, bMax] = systemSpec?.beltRange ?? [66, 104];
      const beltCount = systemSpec?.debrisDense ? 2400 : 1400;
      const beltColorA = systemSpec?.debrisDense ? '#cfe4ff' : '#bfa382';
      const beltColorB = systemSpec?.debrisDense ? '#8db4db' : '#7f8e9e';
      const beltStars = Array.from({ length: beltCount }, () => {
        const radius = bMin + (rng() + rng()) * ((bMax - bMin) * 0.5);
        const angle = rng() * TAU;
        return {
          x: radius * Math.cos(angle), z: radius * Math.sin(angle), y: (rng() - rng()) * (systemSpec?.debrisDense ? 6.5 : 4.8),
          size: .40 + rng() ** 3.0 * 1.05, color: rng() < .32 ? beltColorA : beltColorB,
        };
      });
      belt.add(starPoints(beltStars, 1.35, systemSpec?.debrisDense ? 0.28 : 0.20, this.ratio));
      const [kMin, kMax] = systemSpec?.kuiperRange ?? [750, 920];
      const kuiperCount = systemSpec?.debrisDense ? 3200 : 2400;
      const kuiperStars = Array.from({ length: kuiperCount }, () => {
        const radius = kMin + rng() * (kMax - kMin);
        const angle = rng() * TAU;
        return {
          x: radius * Math.cos(angle), z: radius * Math.sin(angle), y: (rng() - rng()) * (systemSpec?.debrisDense ? 22 : 16),
          size: .42 + rng() ** 3.2 * 1.0, color: rng() < .25 ? '#9ec0e6' : '#6b7e94',
        };
      });
      belt.add(starPoints(kuiperStars, 1.45, systemSpec?.debrisDense ? 0.24 : 0.18, this.ratio));
      if (!procedural) upgradeAsteroidBeltWithBlenderGLB(belt, this.seed);
    } else {
      belt.add(createExoDebrisDisk(maxOrbit, starColor, phaseRandom, this.ratio));
    }
    const updateHalley = procedural ? null : createHalleyComet(this.scene, ringMesh);
    // 极克制黄道面尘埃盘（Zodiacal Glow）
    const zodiacalMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(starColor) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uColor; varying vec2 vUv;
        void main() {
          float r = length(vUv - vec2(0.5)) * 2.0;
          float glow = exp(-r * 5.2) * (1.0 - smoothstep(0.65, 1.0, r));
          gl_FragColor = vec4(uColor, glow * 0.018);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const zodiacalDisk = new THREE.Mesh(new THREE.PlaneGeometry(maxOrbit * 2.3, maxOrbit * 2.3), zodiacalMat);
    zodiacalDisk.rotation.x = -Math.PI / 2;
    const sciFiGrid = createSciFiSolarGrid(maxOrbit, procedural ? starColor : '#94b8e0');
    ringMesh.add(sciFiGrid);
    this.scene.add(solarBackdrop, zodiacalDisk, ringMesh, moonOrbitLayer, belt, sunCore, tint, disk, moonLayer);
    this.data = { planets, sunCore, starClock, solarCorona, solarProminence, solarStreamers, solarWindVeil, sunGlint, sunTint: tint, solarBackdrop, zodiacalDisk, ringMesh, sciFiGrid, belt, moonLayer, moonOrbitLayer, moonsAll, procedural, maxOrbit, updateHalley };
  }

  buildSurface(markerSource) {
    const isMars = !this.state.surfaceTarget?.procedural && (this.state.surfaceTarget?.id === 'mars' || this.state.selectedPlanet === 'mars');
    const envTarget = createProceduralEnvMap(this.renderer, isMars ? 'mars' : 'orbit');
    if (envTarget) {
      this.scene.environment = envTarget.texture;
      this.scene.userData.envTarget = envTarget;
    }
    const biome = getExpeditionBiome(this.seed, isMars);
    const terrain = createExpeditionTerrain(this.seed, biome, terrainHeight);
    terrain.receiveShadow = true;
    const props = createExpeditionGeology(this.seed, biome, terrainHeight);
    const { light: surfaceLight } = lights(this.scene, 2.45, [-48, 46, -86], true);
    const biomeFogColor = new THREE.Color(biome.fog);
    this.scene.fog = new THREE.FogExp2(biomeFogColor, 0.0044);
    const sky = createExpeditionSky(biome);
    sky.renderOrder = -5;
    const clouds = [
      createExpeditionCloudLayer(36, 2.51, biome),
      createExpeditionCloudLayer(56, 3.82, biome),
      createExpeditionCloudLayer(78, 6.91, biome),
    ];
    const spores = createExpeditionDust(this.seed, biome, terrainHeight, this.ratio);
    const scanPulse = createScanPulseEffect(this.scene);
    const player = astronaut('#34586e');
    const fpsViewModel = createFPSViewModel(THREE);
    const pilot = craft('flight');
    const cabin = cockpit();
    pilot.visible = false;
    const markers = surfaceMarkers(this.scene, markerSource, this.seed);
    const stars = distantStars(this.seed + ':surface', this.ratio, 1400);
    stars.visible = false;
    stars.renderOrder = -4;
    const colonyBase = createResearchOutpost(this.seed, terrainHeight, biome);
    const enableShadow = (obj) => obj.traverse((child) => {
      if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
    });
    enableShadow(player);
    enableShadow(colonyBase);
    enableShadow(props);
    this.picks = [...markers.values()].map((entry) => entry.structure);
    this.scene.add(sky, stars, terrain, props, colonyBase, spores.points, ...clouds, player, pilot, cabin, fpsViewModel.object);
    this.vfx = new CombatVFX(this.scene);
    this.frontier = new FrontierCombatManager(this.scene, this.vfx, this.seed, terrainHeight);
    this.data = {
      terrain, props, sky, clouds, markers, player, pilot, cabin, stars, biome, biomeFogColor,
      spores, scanPulse, colonyBase, surfaceLight, fpsViewModel, stride: 0, previousX: null, previousZ: null,
      previousYaw: null, surfaceGait: 0, surfaceTurn: 0,
    };
  }

  buildOrbit() {
    const envTarget = createProceduralEnvMap(this.renderer, 'orbit');
    if (envTarget) {
      this.scene.environment = envTarget.texture;
      this.scene.userData.envTarget = envTarget;
    }
    const stars = distantStars(this.seed + ':orbit', this.ratio, 1800, 0.72, false, true);
    const body = this.state.currentPlanetSpec ?? SOLAR_BODIES.find(({ id }) => id === this.state.selectedPlanet) ?? SOLAR_BODIES.find(({ id }) => id === 'mars');
    const planet = planetMesh(body, 158);
    const coordinates = this.state.player ?? {};
    const originX = finite(coordinates.x);
    const originZ = finite(coordinates.z);
    planet.position.set(originX - 295, -138, originZ - 455);
    planet.rotation.set(0.12, 0.4, -0.19);
    const sunlight = billboardGlow('#fff2bd', 110, 110, 0.55);
    sunlight.position.set(originX + 268, 178, originZ - 875);
    // 让近地轨道主星昼夜面严格对齐太阳光源位置，并用瑞利散射薄大气取代大雾晕贴片
    const sunDir = sunlight.position.clone().sub(planet.position).normalize();
    planet.material.uniforms.uLight.value.copy(sunDir);
    const orbitAtmo = createRayleighAtmosphere(158 * 1.028, body.color ?? '#4fa4ff', 0.54, 3.6);
    orbitAtmo.material.uniforms.uSunWorldPos.value.copy(sunlight.position);
    planet.add(orbitAtmo);
    const star = mesh(new THREE.SphereGeometry(19, 28, 20), glow('#fff5d2'));
    star.position.copy(sunlight.position);
    const ship = craft('flight');
    const cabin = cockpit();
    const orbitEnemyLayer = new THREE.Group();
    lights(this.scene, 2.7, [-24, 30, 39]);
    this.scene.add(stars, planet, ship, sunlight, star, cabin, orbitEnemyLayer);
    this.vfx = new CombatVFX(this.scene);
    this.data = { ship, planet, stars, cabin, originX, originZ, orbitEnemyLayer, orbitEnemyMap: new Map() };
  }

  update(frameSeconds, { animateGalaxy = false, galaxySeconds = frameSeconds } = {}) {
    if (!this.scene) this.setState(this.state);
    const dt = clamp(finite(frameSeconds), 0, 0.10);
    this.time += dt;
    if (this.view === 'surface') this.updateSurface(dt);
    else if (this.view === 'orbit') this.updateOrbit();
    else if (this.scale === 5) this.updateGalaxy(animateGalaxy, clamp(finite(galaxySeconds), 0, .10));
    else if (this.scale === 7 || this.scale === 8) this.updateSolar(dt);
    else this.updateDeepField(dt);
    if (this.vfx) this.vfx.update(dt, this.camera);
    const snapCamera = typeof window !== 'undefined' && window.__ATLAS_SNAP_CAMERA__ === true;
    const first = !this.frameReady || snapCamera;
    const surfaceFirstPerson = this.view === 'surface'
      && (this.state.player?.camera === 'first' || this.state.player?.camera === 'cockpit')
      && !this.state.player?.flying;
    const trackingMoon = this.view === 'solar' && Boolean(this.state.selectedMoon);
    const blend = first ? 1 : 1 - Math.exp(-dt * (surfaceFirstPerson ? 24 : trackingMoon ? 18 : this.view === 'surface' || this.view === 'orbit' ? 11
      : this.state.interactionActive ? 14 : 7.5));
    this.camera.position.lerp(this.goal, blend);
    if (surfaceFirstPerson || (trackingMoon && this.camera.position.distanceTo(this.goal) < 8)) this.aim.copy(this.target);
    else this.aim.lerp(this.target, blend);
    if (first) {
      this.camera.position.copy(this.goal);
      this.aim.copy(this.target);
    }
    this.camera.lookAt(this.aim);
    if (this.data.galaxySelection?.visible) {
      this.data.galaxySelection.quaternion.copy(this.camera.quaternion);
    }
    if (this.data.cabin?.visible) {
      this.data.cabin.position.copy(this.camera.position);
      this.data.cabin.quaternion.copy(this.camera.quaternion);
    }
    const fpsViewModel = this.data.fpsViewModel;
    if (fpsViewModel && this.view === 'surface') {
      const player = this.state.player ?? {};
      fpsViewModel.object.position.copy(this.camera.position);
      fpsViewModel.object.quaternion.copy(this.camera.quaternion);
      const narrowView = this.camera.aspect < 0.8;
      fpsViewModel.object.scale.setScalar(narrowView ? 0.68 : 1);
      fpsViewModel.update({
        aiming: this.state.aiming === true,
        reloadProgress: this.state.reloading > 0
          ? clamp(1 - this.state.reloading / Math.max(0.01, finite(this.state.reloadDuration, 1.1)), 0, 1) : 0,
        recoil: this.data.player?.userData.recoil ?? 0,
        gait: this.data.stride ?? 0,
        turn: (this.data.surfaceTurn ?? 0) / 2.8,
        dt,
        visible: (player.camera === 'first' || player.camera === 'cockpit') && !player.flying,
      });
    }
    const revisionChanged = this.lastRenderedRevision !== this.sceneRevision;
    const cameraMoving = this.camera.position.distanceToSquared(this.goal) > 1e-4
      || this.aim.distanceToSquared(this.target) > 1e-4;
    if (this.scale === 5) {
      const selection = this.state.selectedSystemId ?? null;
      const changed = first || revisionChanged || this.renderDirty || animateGalaxy
        || this.camera.position.distanceToSquared(this.lastRenderedCamera) > 1e-5
        || this.aim.distanceToSquared(this.lastRenderedAim) > 1e-5
        || 1 - Math.abs(this.camera.quaternion.dot(this.lastRenderedRotation)) > 1e-8
        || selection !== this.lastRenderedSelection;
      if (!changed) {
        this.frameReady = true;
        return false;
      }
      this.lastRenderedCamera.copy(this.camera.position);
      this.lastRenderedAim.copy(this.aim);
      this.lastRenderedRotation.copy(this.camera.quaternion);
      this.lastRenderedSelection = selection;
    }
    this.frameReady = true;
    this.renderDirty = false;
    this.lastRenderedRevision = this.sceneRevision;
    this.renderer.toneMappingExposure = this.view === 'solar' ? 1.02 : this.view === 'orbit' ? 1.08 : this.view === 'surface' ? 1.32 : 1.12;
    const useBloom = this.view === 'solar' && this.qualityMode !== 'low';
    if (useBloom) {
      if (!this.bloomComposer && this.width > 0 && this.height > 0) {
        try {
          const bloomScale = this.qualityMode === 'balanced' ? 0.5 : 1.0;
          const composer = new EffectComposer(this.renderer);
          const renderPass = new RenderPass(this.scene, this.camera);
          const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(Math.max(1, Math.round(this.width * bloomScale)), Math.max(1, Math.round(this.height * bloomScale))),
            0.32, 0.42, 1.04,
          );
          const outputPass = new OutputPass();
          composer.addPass(renderPass);
          composer.addPass(bloomPass);
          composer.addPass(outputPass);
          composer.setPixelRatio(this.ratio);
          composer.setSize(this.width, this.height);
          bloomPass.setSize(Math.max(1, Math.round(this.width * bloomScale)), Math.max(1, Math.round(this.height * bloomScale)));
          this.bloomComposer = composer;
          this.bloomRenderPass = renderPass;
          this.bloomPass = bloomPass;
        } catch {
          this.bloomComposer = null;
        }
      }
      if (this.bloomComposer && this.bloomRenderPass) {
        this.bloomRenderPass.scene = this.scene;
        this.bloomRenderPass.camera = this.camera;
        this.bloomComposer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.diagnostics.renderCount += 1;
    if (this.scale === 5) this.diagnostics.galaxyRenderCount += 1;
    return this.scale === 5 && cameraMoving;
  }

  setFov(value) {
    if (this.camera.fov === value) return;
    this.camera.fov = value;
    this.camera.updateProjectionMatrix();
  }

  updateGalaxy(animateGalaxy, dt) {
    if (animateGalaxy) this.galaxyClock += dt;
    const motion = this.galaxyClock;
    const { driftLayers, diffuseBed } = this.data;
    for (const [layer] of driftLayers) layer.material.uniforms.uGalaxyClock.value = motion;
    diffuseBed.rotation.z = -motion * GALAXY_PATTERN_RATE;
    diffuseBed.material.uniforms.uGalaxyClock.value = motion;
    if (this.data.solarBeaconRing) {
      this.data.solarBeaconRing.scale.setScalar(1.0 + Math.sin(this.time * 2.6) * 0.18);
    }
    if (this.data.updatePhenomena) {
      this.data.updatePhenomena(dt);
    }
    this.setFov(51);
    const portrait = Math.max(1, 0.92 / this.camera.aspect);
    const camera = this.state.observation ?? {};
    const zoom = clamp(finite(camera.zoom, 1), ...observationZoomLimits(this.state));
    const azimuth = finite(camera.yaw, 0.68);
    const height = clamp(finite(camera.pitch, 1.02), 0.08, 1.50);
    const distance = GALAXY_DISTANCE * portrait / zoom;
    this.goal.set(
      Math.sin(azimuth) * Math.cos(height) * distance,
      Math.sin(height) * distance,
      Math.cos(azimuth) * Math.cos(height) * distance,
    );
    const pan = camera.pan;
    this.galaxyPan.fromArray(Array.isArray(pan) && pan.length === 3 ? pan : [0, 0, 0]);
    this.target.copy(this.galaxyPan);
    const { mainDisk, galaxyIndexById, galaxySelection } = this.data;
    const index = galaxyIndexById.get(this.state.selectedSystemId);
    galaxySelection.visible = index !== undefined;
    if (index !== undefined) {
      galaxySelection.position.fromBufferAttribute(mainDisk.geometry.getAttribute('position'), index);
      galaxyDriftPosition(galaxySelection.position, motion, mainDisk.material.uniforms.uGalaxyDrift.value);
      this.data.galaxyStructure.updateWorldMatrix(true, false);
      this.target.copy(galaxySelection.position);
      mainDisk.localToWorld(this.target);
      if (this.galaxyTrackedIndex === index && this.frameReady) {
        this.offset.copy(this.target).sub(this.galaxyTrackedPosition);
        this.camera.position.add(this.offset);
        this.aim.add(this.offset);
      }
      this.galaxyTrackedPosition.copy(this.target);
      this.target.add(this.galaxyPan);
      const focusedDistance = GALAXY_DISTANCE * portrait / zoom;
      this.goal.set(
        this.target.x + Math.sin(azimuth) * Math.cos(height) * focusedDistance,
        this.target.y + Math.sin(height) * focusedDistance,
        this.target.z + Math.cos(azimuth) * Math.cos(height) * focusedDistance,
      );
    }
    this.galaxyTrackedIndex = index ?? -1;
    const { barLayer, bulgeLayer, diffuseLayer, armLayer, secondaryArms, dustLayer, nebulaLayer } = this.data;
    const settings = this.state.galaxyDisplay;
    const previous = this.galaxyDisplay;
    if (settings !== previous) {
      this.galaxyDisplay = settings;
      this.renderDirty = true;
    }
    const lodMaterial = mainDisk.material;
    lodMaterial.uniforms.uOpacity.value = .95 * (settings?.stars ?? 1);
    const lodProgress = THREE.MathUtils.clamp((zoom - 1.3) / 3.2, 0, 1);
    const lodThreshold = 1 - lodProgress * .14;
    lodMaterial.uniforms.uLodThreshold.value = lodThreshold;
    lodMaterial.uniforms.uLodStrength.value = lodProgress;
    lodMaterial.uniforms.uSelectedSize.value = 5.5 + 28 * THREE.MathUtils.smoothstep(zoom, 3, 36);
    const intensity = animateGalaxy ? .10 : 0;
    if (lodMaterial.uniforms.uTwinkle.value !== intensity) this.renderDirty = true;
    lodMaterial.uniforms.uTwinkle.value = intensity;
    if (animateGalaxy) lodMaterial.uniforms.uTwinkleClock.value += dt * 1.05;
    if (index !== this.data.selectedIndex) {
      const selectedAttribute = this.data.mainDisk.geometry.getAttribute('aSelected');
      if (this.data.selectedIndex >= 0) selectedAttribute.setX(this.data.selectedIndex, 0);
      if (index !== undefined) selectedAttribute.setX(index, 1);
      selectedAttribute.needsUpdate = true;
      this.data.selectedIndex = index ?? -1;
    }
    const detailFade = 1 - lodProgress * .42;
    for (const layer of [barLayer, bulgeLayer, diffuseLayer, armLayer, secondaryArms, dustLayer]) {
      layer.material.uniforms.uLodStrength.value = lodProgress;
      layer.material.uniforms.uOpacity.value = layer.userData.baseOpacity * detailFade;
    }
    for (const layer of [armLayer, secondaryArms, diffuseLayer]) {
      layer.material.uniforms.uOpacity.value *= settings?.arms ?? 1;
    }
    dustLayer.material.uniforms.uOpacity.value *= settings?.dust ?? 1;
    for (const layer of [barLayer, bulgeLayer]) {
      layer.material.uniforms.uOpacity.value *= settings?.core ?? 1;
    }
    nebulaLayer.material.uniforms.uOpacity.value = .64 * (1 - lodProgress * .28) * (settings?.nebula ?? 1);
    nebulaLayer.visible = (settings?.nebula ?? 1) !== 0;
    diffuseBed.material.uniforms.uArms.value = settings?.arms ?? 1;
    diffuseBed.material.uniforms.uCore.value = settings?.core ?? 1;
    diffuseBed.material.uniforms.uOpacity.value = .91 * (1 - lodProgress * .48);
  }

  closeViewDistance(baseDistance, radius, zoom, screenFraction = .72) {
    const verticalHalfAngle = THREE.MathUtils.degToRad(this.camera.fov * .5);
    const frameAngle = Math.atan(Math.tan(verticalHalfAngle) * Math.min(1, this.camera.aspect) * screenFraction);
    const nearDistance = Math.max(radius / Math.sin(frameAngle), radius + this.camera.near * 3);
    const startDistance = Math.max(baseDistance, nearDistance * 1.35);
    if (zoom <= 1) return startDistance / zoom;
    const maximumZoom = observationZoomLimits(this.state)[1];
    return startDistance * (nearDistance / startDistance) ** (Math.log(zoom) / Math.log(maximumZoom));
  }

  updateDeepField(dt = 0) {
    const timestep = clamp(finite(this.state.timeScale, 1), 0, 8);
    const simDt = dt * timestep;
    this.data.deepUpdater?.(simDt);
    if (this.data.field && this.scale <= 3) {
      this.data.field.rotation.y += simDt * 0.012;
    }
    this.setFov(49);
    const camera = this.state.observation ?? {};
    const zoom = clamp(finite(camera.zoom, 1), ...observationZoomLimits(this.state));
    const portrait = Math.max(1, 0.94 / this.camera.aspect);
    let distance = (this.scale === 0 ? 452 : 306) * portrait / zoom;
    const pitch = clamp(finite(camera.pitch, 0.92), 0.20, 1.43);
    const angle = this.time * 0.031 + finite(camera.yaw, 0.52);
    this.target.set(0, 0, 0);
    if (this.scale === 6) {
      for (const star of this.picks) {
        const selected = star.userData.hit.id === this.state.selectedSystemId;
        star.userData.halo.visible = !selected || zoom < 3;
        if (!selected) continue;
        star.getWorldPosition(this.target);
        distance = this.closeViewDistance(55 * portrait, star.userData.visualRadius, zoom);
      }
    }
    this.goal.set(
      this.target.x + Math.sin(angle) * Math.cos(pitch) * distance,
      this.target.y + Math.sin(pitch) * distance,
      this.target.z + Math.cos(angle) * Math.cos(pitch) * distance,
    );
  }

  updateSolar(dt) {
    const { planets, sunCore, starClock, solarCorona, solarProminence, solarWindVeil, ringMesh, procedural, maxOrbit, belt, solarBackdrop, zodiacalDisk, sciFiGrid } = this.data;
    const selected = this.state.selectedMoon ?? this.state.selectedSystemPlanet ?? (procedural ? null : this.state.selectedPlanet);
    const selectedMoonRecord = (this.data.moonsAll ?? []).find((moon) => moon.id === selected);
    const focusBodyId = selectedMoonRecord?.bodyId ?? selected;
    const focused = Boolean(focusBodyId);
    const targetFov = focused ? 34 : 45;
    const fovChanged = this.lastSolarFocused !== focused;
    this.lastSolarFocused = focused;
    const snapCamera = typeof window !== 'undefined' && window.__ATLAS_SNAP_CAMERA__ === true;
    const nextFov = (!this.frameReady || fovChanged || snapCamera) ? targetFov : mix(this.camera.fov, targetFov, 1 - Math.exp(-dt * 8.0));
    this.setFov(Math.abs(nextFov - targetFov) < 0.04 ? targetFov : nextFov);
    const showOrbits = this.state.orbitLines !== false && this.state.cleanView !== true;
    ringMesh.visible = showOrbits;
    this.data.moonOrbitLayer.visible = showOrbits;
    updateMoonOrbitVisibility(planets, this.camera.position, showOrbits);
    const timestep = clamp(finite(this.state.timeScale, 1), 0, 40);
    this.solarTime += dt * timestep;
    starClock.value = this.solarTime;
    if (solarCorona?.material?.uniforms?.uTime) solarCorona.material.uniforms.uTime.value = this.solarTime;
    solarProminence?.userData.update?.(this.solarTime);
    solarWindVeil?.userData.update?.(this.solarTime);
    if (belt?.userData?.epicAsteroidBelt) {
      belt.userData.epicAsteroidBelt.rotation.y = this.solarTime * 0.015;
    }
    sciFiGrid?.userData.update?.(this.solarTime);
    this.data.updateHalley?.(dt * timestep);
    // 彻底修复跟踪行星隐藏太阳 Bug：始终保持主星、光芒耀斑、小行星带与全部行星真实可见
    sunCore.visible = true;
    this.data.sunTint.visible = true;
    belt.visible = true;
    const camToSun = this.camera.position.length();
    if (this.data.sunGlint?.userData.baseScale) {
      const glareScale = this.data.sunGlint.userData.baseScale * clamp(1 + Math.max(0, camToSun - 60) / 110, 1, 8.5);
      this.data.sunGlint.scale.setScalar(glareScale);
    }
    if (this.data.sunTint?.userData.baseScale) {
      const tintScale = this.data.sunTint.userData.baseScale * clamp(1 + Math.max(0, camToSun - 60) / 180, 1, 4.5);
      this.data.sunTint.scale.setScalar(tintScale);
    }
    const auOrbit = !procedural && this.state.orbitMode === 'au';
    // Keep the schematic belt between the Mars and Jupiter tracks in AU mode.
    belt.scale.setScalar(auOrbit ? 1.28 : 1);
    solarBackdrop.visible = true;
    solarBackdrop.userData.update?.(
      this.solarTime,
      this.camera.position,
      this.qualityTier ?? 'high',
      (this.qualityConfig?.backdropIntensityScale ?? 1.0) * (focused ? 0.90 : 1.0),
    );
    if (zodiacalDisk) {
      zodiacalDisk.scale.setScalar(auOrbit ? 1.55 : 1);
      zodiacalDisk.visible = !focused;
    }
    if (sciFiGrid) sciFiGrid.scale.setScalar(auOrbit ? 1.55 : 1);
    let active = null;
    for (const item of planets) {
      const { body, object, model, marker, phase, moons = [] } = item;
      object.visible = true;
      const orbitRadius = !auOrbit || !body.semiMajorAxisKm
        ? body.orbit
        : (body.semiMajorAxisKm / AU_KM) * 39;
      const rate = 0.095 / Math.sqrt(Math.max(0.055, body.period));
      const angle = phase + this.solarTime * rate;
      const shape = auOrbit ? item.referenceOrbit : item.readableOrbit;
      updatePlanetOrbit(item, orbitRadius, angle, shape);
      if (item.telemetryPin) {
        item.telemetryPin.userData.updatePin(object.position.x, object.position.y, object.position.z);
      }
      if (item.phaseTrail) {
        const segs = item.phaseTrail.userData.segments ?? 36;
        const posAttr = item.phaseTrail.geometry.attributes.position;
        const arcSpan = 0.48;
        for (let s = 0; s <= segs; s += 1) {
          const a = angle - (1 - s / segs) * arcSpan;
          if (shape) {
            const anom = eccentricAnomaly(a, shape.eccentricity);
            this.offset.set(
              orbitRadius * (Math.cos(anom) - shape.eccentricity),
              0,
              orbitRadius * (shape.minorScale ?? 1) * Math.sin(anom),
            ).applyQuaternion(shape.rotation);
            posAttr.setXYZ(s, this.offset.x, this.offset.y, this.offset.z);
          } else {
            posAttr.setXYZ(s, Math.cos(a) * orbitRadius, 0, Math.sin(a) * orbitRadius);
          }
        }
        posAttr.needsUpdate = true;
      }
      item.displayOrbit = orbitRadius * (1 + (shape?.eccentricity ?? 0));
      const overviewScale = this.scale === 7 && procedural ? 1.42 : 1;
      let modelScale = 1;
      if (!focused) {
        if (!procedural && body.realRadiusKm) {
          const baseVisR = body.radius * 1.10;
          const targetVisR = this.state.bodyScaleMode === 'realistic'
            ? (body.realRadiusKm / 69911) * 5.6
            : Math.pow(body.realRadiusKm / 6371, 0.56) * 0.92;
          modelScale = (targetVisR / baseVisR) * overviewScale;
        } else {
          modelScale = (1 + .34 / Math.sqrt(body.radius)) * overviewScale;
        }
      }
      if (item.spinPivot) {
        item.spinPivot.scale.setScalar(modelScale);
        model.scale.setScalar(1);
      } else {
        model.scale.setScalar(modelScale);
      }
      model.rotation.y = this.solarTime * (body.id === 'jupiter' ? 0.024 : 0.032 + 0.004 / Math.sqrt(body.period));
      if (model.userData.epicClock) model.userData.epicClock.value = this.solarTime;
      if (model.userData.epicClouds) model.userData.epicClouds.rotation.y = this.solarTime * 0.015;
      if (model.userData.cloudEnvelope?.material?.uniforms?.uTime) {
        model.userData.cloudEnvelope.material.uniforms.uTime.value = this.solarTime;
      }
      if (model.userData.saturnRings?.material?.uniforms?.uTime) {
        model.userData.saturnRings.material.uniforms.uTime.value = this.solarTime;
      }
      if (item.object.userData.observatory) {
        item.object.userData.observatory.rotation.y = -0.65 + Math.sin(this.solarTime * 0.25) * 0.12;
      }
      model.material.uniforms.uLight.value.copy(object.position).negate();
      marker.visible = this.state.cleanView !== true && body.id === selected && !focused;
      if (item.orbitLine?.material) {
        const baseOp = item.orbitLine.material.userData.baseOpacity ?? 0.2;
        const camDist = this.camera.position.length();
        const distFade = (!procedural && body.orbit > 120 && camDist < 190)
          ? clamp((camDist - 70) / 120, 0.32, 1.0)
          : (!procedural && body.orbit < 60 && camDist > 900)
            ? clamp(1.0 - (camDist - 900) / 1400, 0.45, 1.0)
            : 1.0;
        item.orbitLine.material.opacity = body.id === selected ? 0.82 : baseOp * distFade;
      }
      if (body.id === selected) {
        if (marker.visible) marker.quaternion.copy(this.camera.quaternion);
        active = item;
      }
      for (const moon of moons) {
        moon.model.scale.setScalar(focused ? 1 : this.state.bodyScaleMode === 'realistic' ? 0.45 : 0.85);
        const dirSign = moon.data.retrograde ? -1 : 1;
        const moonAngle = moon.phase + dirSign * this.solarTime * (body.id === 'jupiter' ? 0.28 : 0.20);
        moon.model.position.set(object.position.x + Math.cos(moonAngle) * moon.orbitalRadius, object.position.y + Math.sin(moonAngle) * moon.orbitalRadius * .16, object.position.z + Math.sin(moonAngle) * moon.orbitalRadius * Math.sqrt(1 - .16 ** 2));
        moon.model.material.uniforms.uLight.value.copy(moon.model.position).negate().normalize();
        moon.model.userData.updatePhenomena?.(this.solarTime);
        moon.orbit.position.copy(object.position);
      }
    }
    const selectedMoon = selectedMoonRecord;
    const portrait = Math.max(1, 0.94 / this.camera.aspect);
    const portraitNarrow = this.camera.aspect < 0.75;
    const screenFrac = this.state.catalogOpen ? .68 : (portraitNarrow ? .62 : .75);
    const camera = this.state.observation ?? {};
    const zoom = clamp(finite(camera.zoom, 1), ...observationZoomLimits(this.state));
    if (selectedMoon) {
      const parent = planets.find((item) => item.body.id === selectedMoon.bodyId);
      const focus = selectedMoon.model.position;
      const visualRadius = Math.max(0.06, finite(selectedMoon.visualRadius ?? selectedMoon.radius, 0.25));
      const distance = this.closeViewDistance(Math.max(visualRadius * 3.8, 0.72) * portrait ** .6, visualRadius, zoom, screenFrac);
      this.target.copy(focus);
      // 站在太阳与卫星之间并偏转约 32° 观察向阳面与立体晨昏线，绝不拍到纯黑背阳面
      const sunFacingYaw = focus.lengthSq() > 1e-4 ? Math.atan2(-focus.x, -focus.z) + 0.55 : 0.55;
      const angle = Number.isFinite(camera.yaw) ? camera.yaw : sunFacingYaw;
      const pitch = clamp(finite(camera.pitch, 0.28), -1.25, 1.25);
      this.goal.set(
        Math.sin(angle) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(angle) * Math.cos(pitch) * distance,
      ).add(focus);
      if (parent?.marker.visible) parent.marker.visible = false;
    } else if (active) {
      const { body, framingRadius } = active;
      const baseDistance = (body.id === 'jupiter' ? body.radius * 3.5 + 2 : body.radius * 3.1 + 7.2) * portrait ** .6;
      const distance = this.closeViewDistance(baseDistance, framingRadius, zoom, screenFrac);
      this.target.copy(active.object.position);
      const defaultYaw = active.object.position.lengthSq() > 1e-4
        ? Math.atan2(active.object.position.x, active.object.position.z) + 0.36
        : 0.36;
      const angle = finite(camera.yaw, defaultYaw);
      let defaultPitch = active.body.id === 'jupiter' ? 0.16 : 0.24;
      if (body.id === 'saturn' && active.spinPivot) {
        // 避免土星环随公转恰好与默认相机视线平切，保证卡西尼环缝与球体本影始终斜切可见
        const obliq = active.spinPivot.rotation.z;
        const ringDot = -Math.sin(obliq) * Math.sin(angle) * Math.cos(defaultPitch) + Math.cos(obliq) * Math.sin(defaultPitch);
        if (Math.abs(ringDot) < 0.38) defaultPitch = ringDot >= 0 ? 0.76 : -0.45;
      }
      const pitch = clamp(finite(camera.pitch, defaultPitch), -1.38, 1.38);
      this.goal.set(
        Math.sin(angle) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(angle) * Math.cos(pitch) * distance,
      ).add(this.target);
      if (!procedural && !selectedMoon && active.body.id === 'jupiter') {
        this.frameJupiterForCatalog(active, distance, angle);
      }
    } else {
      const shownMaxOrbit = Math.max(maxOrbit, ...planets.map((item) => item.displayOrbit ?? item.body.orbit));
      const distance = (procedural ? Math.max(216, 2.32 * maxOrbit) : Math.max(228, shownMaxOrbit * 1.38)) * portrait / zoom;
      const angle = finite(camera.yaw, 0.56);
      const pitch = clamp(finite(camera.pitch, procedural ? 0.90 : 0.49), 0.12, 1.49);
      this.goal.set(
        Math.sin(angle) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(angle) * Math.cos(pitch) * distance,
      );
      this.target.set(0, 0, 0);
    }
  }

  frameJupiterForCatalog(active, distance, cameraYaw) {
    if (!this.frameReady || typeof document === 'undefined') return;
    const panel = document.querySelector('.catalog-panel');
    if (!panel || panel.hidden) return;
    const panelRect = panel.getBoundingClientRect();
    const canvasRect = this.canvas.getBoundingClientRect();
    if (!panelRect.width || !canvasRect.width || !canvasRect.height) return;

    this.camera.updateMatrixWorld(true);
    active.object.getWorldPosition(this.projection).project(this.camera);
    if (!Number.isFinite(this.projection.x)) return;
    const width = canvasRect.width;
    const height = canvasRect.height;
    const centerX = (this.projection.x * 0.5 + 0.5) * width;
    const radiusPx = active.body.radius * 1.10 * height
      / (2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)));
    const panelRight = clamp(panelRect.right - canvasRect.left, 0, width);
    const margin = Math.max(12, width * 0.012);
    const requiredShift = panelRight + radiusPx + margin - centerX;
    // A small fixed bias preserves breathing room after the sphere clears the
    // panel, while the projected-radius limit keeps its right limb in frame.
    const panelBias = panelRect.width * 0.24;
    const availableShift = Math.max(0, width - radiusPx - margin - centerX);
    const shiftPx = Math.min(availableShift, Math.max(0, requiredShift, panelBias));
    if (shiftPx <= 0.5) return;

    const worldPerPixel = 2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) / height;
    this.direction.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw)).normalize().multiplyScalar(-shiftPx * worldPerPixel);
    this.target.add(this.direction);
    this.goal.add(this.direction);
  }

  updateSurface(dt) {
    const input = this.state.player ?? {};
    const {
      player, pilot, sky, clouds, markers, stars, cabin,
    } = this.data;
    const x = finite(input.x);
    const z = finite(input.z);
    const yaw = finite(input.yaw);
    const pitch = clamp(finite(input.pitch), -1.43, 1.43);
    const altitude = Math.max(0, finite(input.altitude));
    const ground = terrainHeight(x, z, this.seed);
    const flight = input.flying === true || altitude > 4;
    const first = input.camera === 'first' || input.camera === 'cockpit';
    const aiming = this.state.aiming === true || input.aiming === true || input.ads === true;
    const narrow = this.camera.aspect < 0.8;
    const jetHeight = flight ? 0 : Math.max(0, finite(input.jetpackHeight));
    const jetpacking = !flight && input.jetpacking === true;
    const bodyY = ground + altitude + jetHeight;
    const pitchFeedback = flight ? clamp(pitch, -0.55, 0.55) : pitch;
    this.setFov(first ? (flight ? 73 : aiming ? 55 : 69) : aiming ? 48 : 59);
    this.angles.set(pitchFeedback, yaw, 0);
    this.direction.set(0, 0, -1).applyEuler(this.angles);
    sky.position.set(x, bodyY, z);
    const skyUniforms = sky.userData.skyUniforms;
    if (skyUniforms) {
      skyUniforms.uAltitude.value = altitude;
      skyUniforms.uTime.value = this.time;
    }
    if (this.data.spores) {
      this.data.spores.timeUniform.value = this.time;
      this.data.spores.points.visible = altitude < 42;
    }
    if (this.data.surfaceLight) {
      const texel = 156 / 1024;
      const sx = Math.round(x / texel) * texel;
      const sz = Math.round(z / texel) * texel;
      this.data.surfaceLight.target.position.set(sx, ground, sz);
      this.data.surfaceLight.position.set(sx - 48, ground + 46, sz - 86);
    }
    if (this.data.scanPulse) {
      this.data.scanPulse.update(dt);
    }
    const isAirless = Boolean(this.data.biome?.airless);
    stars.visible = isAirless || altitude > 85;
    stars.material.uniforms.uOpacity.value = isAirless ? 0.78 : clamp((altitude - 85) / 47, 0, 0.85);
    stars.position.set(x, bodyY, z);
    const top = 1 - THREE.MathUtils.smoothstep(altitude, 68, 113);
    const haze = isAirless ? 0 : Math.exp(-((altitude - 48) ** 2) / 370);
    this.scene.fog.density = (isAirless ? 0.0011 : 0.0046) * top + haze * 0.022;
    const bf = this.data.biomeFogColor;
    this.scene.fog.color.setRGB(
      mix(0.06, bf ? bf.r : 0.72, top) + 0.04 * haze,
      mix(0.09, bf ? bf.g : 0.48, top) + 0.05 * haze,
      mix(0.16, bf ? bf.b : 0.42, top) + 0.07 * haze,
    );
    for (let i = 0; i < clouds.length; i += 1) {
      const cloud = clouds[i];
      cloud.material.uniforms.uTime.value = this.time;
      cloud.material.uniforms.uDensity.value = [0.34, 0.46, 0.40][i] * (0.45 + top * 0.55);
      cloud.visible = !isAirless && altitude > 10;
    }

    const lastX = this.data.previousX ?? x;
    const lastZ = this.data.previousZ ?? z;
    const travel = Math.hypot(x - lastX, z - lastZ);
    const lastYaw = this.data.previousYaw ?? yaw;
    const yawDelta = Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw));
    this.data.previousX = x;
    this.data.previousZ = z;
    this.data.previousYaw = yaw;
    this.data.stride += Math.min(2.2, travel * 3.2);
    const gait = dt > 0 ? clamp(travel / (dt * 4), 0, 1) : 0;
    this.data.surfaceGait = gait;
    this.data.surfaceTurn = dt > 0 ? clamp(yawDelta / dt, -2.8, 2.8) : 0;
    const limb = player.userData.limbs;
    const motion = Math.sin(this.data.stride) * gait;
    const counter = Math.sin(this.data.stride + Math.PI) * gait;
    const inAir = jetHeight > 0.15;
    const breathe = Math.sin(this.time * 2.3) * 0.015;

    // 真实舒展的双段膝盖/手肘关节动画（大幅度跨步、向后屈膝、自然摆臂与躯干扭转）
    limb.legs[0].rotation.x = inAir ? -0.55 : motion * 0.88;
    limb.legs[1].rotation.x = inAir ? 0.22 : counter * 0.88;
    if (limb.knees) {
      // 绕 X 轴负旋转才是小腿向后自然屈膝
      limb.knees[0].rotation.x = inAir ? -0.85 : -Math.max(0, -motion) * 1.12 - 0.12;
      limb.knees[1].rotation.x = inAir ? -0.62 : -Math.max(0, -counter) * 1.12 - 0.12;
    }
    const recoilKick = player.userData.recoil ?? 0;
    if (recoilKick > 0) {
      player.userData.recoil = Math.max(0, recoilKick - dt * 6.5);
    }
    const reloadProgress = this.state.reloading > 0
      ? clamp(1 - this.state.reloading / Math.max(0.01, finite(this.state.reloadDuration, 1.1)), 0, 1)
      : 0;
    const reloadReach = THREE.MathUtils.smoothstep(reloadProgress, 0.06, 0.24)
      * (1 - THREE.MathUtils.smoothstep(reloadProgress, 0.80, 0.98));
    const leftArmX = inAir ? -0.65 : counter * 0.78 + breathe * 1.8;
    const rightArmX = (aiming ? 0.95 : inAir ? 0.48 : 0.54 + motion * 0.46) - recoilKick * 0.28;
    limb.arms[0].rotation.x = mix(leftArmX, 0.94, reloadReach);
    limb.arms[0].rotation.z = mix(0.12, 0.82, reloadReach);
    limb.arms[1].rotation.x = mix(rightArmX, 0.82, reloadReach);
    if (limb.elbows) {
      limb.elbows[0].rotation.x = mix(inAir ? 0.65 : 0.42 + Math.max(0, counter) * 0.55, 1.04, reloadReach);
      limb.elbows[1].rotation.x = mix((aiming ? 0.36 : 0.62 + Math.max(0, motion) * 0.28) + recoilKick * 0.22, 0.88, reloadReach);
    }
    if (player.userData.rifle?.userData.muzzleFlash) {
      player.userData.rifle.userData.muzzleFlash.visible = recoilKick > 0.55;
    }
    const magazine = player.userData.reloadMagazine;
    if (magazine?.userData.reloadBasePosition) {
      const removeMagazine = THREE.MathUtils.smoothstep(reloadProgress, 0.12, 0.27);
      const insertMagazine = THREE.MathUtils.smoothstep(reloadProgress, 0.52, 0.68);
      const heldMagazine = removeMagazine * (1 - insertMagazine);
      magazine.position.copy(magazine.userData.reloadBasePosition);
      magazine.position.y -= 0.13 * heldMagazine;
      magazine.rotation.x = magazine.userData.reloadBaseRotationX + 0.32 * heldMagazine;
    }
    if (player.userData.torso) {
      player.userData.torso.rotation.y = motion * 0.14;
      player.userData.torso.position.y = 1.10 + breathe * 1.5;
    }
    if (player.userData.head) {
      player.userData.head.rotation.y = Math.sin(this.time * 0.9) * 0.12 * (1 - gait) - motion * 0.06;
      player.userData.head.rotation.x = mix(aiming ? -0.05 : breathe, -0.18, reloadReach);
    }
    if (player.userData.bodyPivot) {
      player.userData.bodyPivot.rotation.x = jetpacking ? 0.24 : gait * 0.12;
    }
    if (player.userData.jetFlames) {
      const pulse = 0.85 + Math.sin(this.time * 38) * 0.25;
      for (const flame of player.userData.jetFlames) {
        flame.visible = jetpacking && !flight && !first;
        flame.scale.set(1, pulse, 1);
      }
    }
    if (player.userData.scannerPod) {
      player.userData.scannerPod.rotation.y += dt * (this.state.scanned ? 3.2 : 1.1);
    }
    player.visible = !flight && !first;
    player.position.set(x, bodyY + (inAir ? 0 : Math.abs(motion) * 0.11), z);
    player.rotation.y = yaw;
    pilot.visible = flight && !first;
    cabin.visible = flight && first;
    pilot.position.set(x, bodyY + 0.56, z);
    pilot.rotation.set(pitchFeedback * 0.72, yaw, 0, 'YXZ');
    for (const plume of pilot.userData.engines) {
      plume.visible = flight;
      plume.material.uniforms.uOpacity.value = 0.46 + clamp(finite(input.flightSpeed) / 38, 0, 1) * 0.33;
    }
    if (this.data.colonyBase?.userData.dishPivot) {
      this.data.colonyBase.userData.dishPivot.rotation.y += dt * 0.35;
    }
    if (this.data.props?.userData.monoliths) {
      this.data.props.userData.monoliths.forEach((mono, idx) => {
        mono.children[0].position.y = 4.2 + Math.sin(this.time * 1.4 + idx) * 0.35;
        mono.children[0].rotation.y += dt * 0.25;
        mono.children[1].rotation.z += dt * 0.85;
      });
    }
    const activeEnemies = [];
    const nextMarkers = this.state.markers;
    for (const item of markers.values()) {
      const { structure, icon, offset, type } = item;
      const marker = Array.isArray(nextMarkers) ? nextMarkers.find((entry) => entry.id === item.data.id) ?? item.data : item.data;
      const mx = finite(marker.x);
      const mz = finite(marker.z);
      const parkedCraft = type === 'ship' || type === 'lander';
      const drone = type === 'sentinel' || type === 'enemy';
      structure.visible = marker.active !== false && (!parkedCraft || !flight);
      const hoverY = terrainHeight(mx, mz, this.seed) + offset + (drone ? Math.sin(this.time * 2.3 + mx) * 0.42 : 0);
      structure.position.set(mx, hoverY, mz);
      if (drone) {
        structure.rotation.y = Math.atan2(x - mx, z - mz);
        const rings = structure.userData.rings;
        if (rings) {
          rings[0].rotation.z += dt * 1.9;
          rings[1].rotation.x += dt * 2.6;
          rings[1].rotation.y -= dt * 1.5;
        }
        if (structure.userData.bracket) {
          structure.userData.bracket.quaternion.copy(this.camera.quaternion).premultiply(this.rotation.copy(structure.quaternion).invert());
        }
        if (structure.visible) {
          activeEnemies.push({ id: marker.id, x: mx, y: hoverY, z: mz });
        }
      }
      if (structure.userData.holoRing) {
        structure.userData.holoRing.rotation.z += dt * 1.1;
      }
      icon.quaternion.copy(this.camera.quaternion).premultiply(this.rotation.copy(structure.quaternion).invert());
      const isCrew = type === 'crew' || type === 'npc';
      icon.visible = !drone && !isCrew && marker.discovered !== false && altitude < 35;
    }
    if (this.frontier) {
      this.frontier.update(dt, this.camera, activeEnemies, this.callbacks.onTurretHit);
    }
    this.target.set(x, bodyY + (flight ? 1.05 : 1.5), z);
    if (first) {
      this.goal.copy(this.target);
      if (flight) this.goal.addScaledVector(this.direction, 0.70);
      this.target.copy(this.goal).addScaledVector(this.direction, 30);
    } else {
      const lateral = narrow ? (aiming ? 0.72 : 0.22) : (aiming ? 1.32 : 1.18);
      const eyeY = flight ? 4.95 : aiming ? 1.43 : 2.64;
      const trailing = flight ? 10.6 : aiming ? 3.00 : narrow ? 7.7 : 6.5;
      this.offset.set(lateral, eyeY, trailing).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      this.goal.copy(this.target).add(this.offset);
      const floor = terrainHeight(this.goal.x, this.goal.z, this.seed) + 0.44;
      this.goal.y = Math.max(this.goal.y, floor);
      this.target.addScaledVector(this.direction, flight ? 12 : 18);
      if (!aiming) this.target.y -= flight ? 0.16 : 0.92;
    }
  }

  updateOrbit() {
    const input = this.state.player ?? {};
    const { ship, stars, cabin, originX, originZ } = this.data;
    const x = finite(input.x, originX);
    const y = finite(input.orbitY);
    const z = finite(input.z, originZ);
    const pitch = clamp(finite(input.pitch), -1.4, 1.4);
    const yaw = finite(input.yaw);
    const first = input.camera === 'first' || input.camera === 'cockpit';
    const throttle = finite(input.throttle, finite(input.flightSpeed) / 65);
    const boostFov = input.boosting ? 11 : 0;
    this.setFov((first ? 77 : 58) + boostFov);
    this.angles.set(pitch, yaw, 0);
    this.direction.set(0, 0, -1).applyEuler(this.angles);
    ship.position.set(x, y, z);
    ship.rotation.set(pitch, yaw, clamp(finite(input.bank), -0.45, 0.45), 'YXZ');
    ship.visible = !first;
    cabin.visible = first;
    for (const plume of ship.userData.engines) {
      plume.visible = true;
      plume.material.uniforms.uOpacity.value = clamp(0.45 + (throttle > 1 ? throttle / 100 : throttle) * 0.52 + (input.boosting ? 0.25 : 0), 0, 1.0);
    }
    stars.position.set(x, y, z);
    if (first) {
      this.goal.copy(ship.position).addScaledVector(this.direction, 0.99);
      this.goal.y += 1.18;
    } else {
      this.offset.set(0, 3.9, 10.6).applyEuler(this.angles);
      this.goal.copy(ship.position).add(this.offset);
    }
    this.target.copy(ship.position).addScaledVector(this.direction, first ? 30 : 17);
    this.target.y += first ? 1.18 : 0.87;
    if (this.data.orbitEnemyMap?.size) {
      for (const entry of this.data.orbitEnemyMap.values()) {
        if (!entry.group.visible) continue;
        entry.ring.quaternion.copy(this.camera.quaternion);
        entry.body.rotation.y += 0.024;
      }
    }
  }

  syncOrbitTargets(targets = []) {
    if (this.view !== 'orbit' || !this.data.orbitEnemyLayer) return;
    const map = this.data.orbitEnemyMap;
    const seen = new Set();
    for (const target of targets) {
      seen.add(target.id);
      let entry = map.get(target.id);
      if (!entry) {
        const group = new THREE.Group();
        const body = sentinelModel();
        body.scale.setScalar(2.6);
        const ring = orbitRing(target.radius * 0.92, '#ff7d73', 0.78);
        const flare = billboardGlow('#ff8c66', target.radius * 2.2, target.radius * 2.2, 0.32);
        group.add(body, ring, flare);
        this.data.orbitEnemyLayer.add(group);
        entry = { group, body, ring, flare };
        map.set(target.id, entry);
      }
      entry.group.visible = target.active !== false;
      entry.group.position.set(target.x, target.y, target.z);
    }
    for (const [id, entry] of map.entries()) {
      if (!seen.has(id)) entry.group.visible = false;
    }
  }

  getOrbitRay(clientX, clientY) {
    if (this.view !== 'orbit' || !this.scene) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return null;
    this.pointer.set(x * 2 - 1, 1 - y * 2);
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    this.ray.setFromCamera(this.pointer, this.camera);
    const origin = this.ray.ray.origin;
    const direction = this.ray.ray.direction;
    return {
      origin: { x: origin.x, y: origin.y, z: origin.z },
      direction: { x: direction.x, y: direction.y, z: direction.z },
    };
  }

  deployTurret(x, z) {
    if (this.view !== 'surface' || !this.frontier) return 0;
    return this.frontier.deployTurret(x, z);
  }

  triggerOrbitalStrike(x, z) {
    if (this.view !== 'surface' || !this.frontier) return null;
    return this.frontier.triggerOrbitalStrike(x, z);
  }

  triggerScanPulse(x, z) {
    if (this.view !== 'surface' || !this.data.scanPulse) return;
    const y = terrainHeight(x, z, this.seed) + 1.1;
    this.data.scanPulse.trigger(x, y, z);
  }

  spawnEnemyShotVFX(from, to) {
    if (!this.vfx || !from || !to) return;
    const firstPerson = this.view === 'surface'
      && (this.state.player?.camera === 'first' || this.state.player?.camera === 'cockpit')
      && !this.state.player?.flying;
    this.vfx.spawnBeam(from, to, '#ff5a45', firstPerson ? 0.18 : 0.22, firstPerson ? 0.018 : 0.06);
    this.vfx.spawnImpact(to, '#ff6848', firstPerson ? 0.12 : 0.72, false);
  }

  triggerShotVFX({ origin, endPoint, hit = false, destroyed = false, arena = 'surface' }) {
    if (!this.vfx || !origin || !endPoint) return;
    if (arena === 'orbit' && this.data.ship) {
      const ship = this.data.ship;
      ship.updateWorldMatrix(true, false);
      const leftGun = new THREE.Vector3(-1.45, -0.1, -1.2).applyMatrix4(ship.matrixWorld);
      const rightGun = new THREE.Vector3(1.45, -0.1, -1.2).applyMatrix4(ship.matrixWorld);
      this.vfx.spawnBeam(leftGun, endPoint, '#78f2e6', 0.18, 0.18);
      this.vfx.spawnBeam(rightGun, endPoint, '#78f2e6', 0.18, 0.18);
    } else {
      let from = { x: origin.x, y: origin.y - 0.14, z: origin.z };
      const player = this.data.player;
      if (player) {
        player.userData.recoil = 1.0;
        const firstPerson = this.data.fpsViewModel?.object.visible
          && (this.state.player?.camera === 'first' || this.state.player?.camera === 'cockpit');
        if (firstPerson) {
          const muzzle = this.data.fpsViewModel.object.getObjectByName('muzzle-flash');
          if (muzzle) {
            this.data.fpsViewModel.object.updateWorldMatrix(true, true);
            muzzle.getWorldPosition(this.projection);
            from = { x: this.projection.x, y: this.projection.y, z: this.projection.z };
          }
        }
        const muzzle = player.userData.rifle?.userData.muzzleFlash;
        if (muzzle && player.visible) {
          player.updateWorldMatrix(true, true);
          const wp = new THREE.Vector3();
          muzzle.getWorldPosition(wp);
          from = { x: wp.x, y: wp.y, z: wp.z };
        }
      }
      this.vfx.spawnBeam(from, endPoint, hit ? '#9cf8ef' : '#6fd8e6', 0.15, 0.052);
    }
    if (hit) {
      this.vfx.spawnImpact(
        endPoint,
        destroyed ? '#ff9d5c' : '#78f2e6',
        arena === 'orbit' ? (destroyed ? 4.2 : 2.2) : (destroyed ? 1.55 : 0.85),
        destroyed
      );
    }
  }

  findGalaxySystem(x, y, width, height) {
    const { mainDisk, galaxyIds } = this.data;
    const positions = mainDisk.geometry.getAttribute('position');
    const matrix = this.projectGalaxyMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    matrix.multiply(mainDisk.matrixWorld);
    const { uGalaxyClock, uGalaxyDrift } = mainDisk.material.uniforms;
    const clock = uGalaxyClock.value;
    const signature = [width, height, clock, ...this.camera.projectionMatrix.elements,
      ...this.camera.matrixWorldInverse.elements, ...mainDisk.matrixWorld.elements]
      .map(value => Number(value).toPrecision(9)).join('|');
    if (this.galaxyPickCache?.signature !== signature) {
      const cells = new Map();
      let projectedCount = 0;
      for (let index = 0; index < galaxyIds.length; index += 1) {
        const id = galaxyIds[index];
        if (id === null) continue;
        const target = this.projection.fromBufferAttribute(positions, index);
        galaxyDriftPosition(target, clock, uGalaxyDrift.value).applyMatrix4(matrix);
        if (Math.abs(target.x) > 1 || Math.abs(target.y) > 1 || Math.abs(target.z) > 1) continue;
        projectedCount += 1;
        const px = (target.x + 1) * width / 2;
        const py = (1 - target.y) * height / 2;
        const cellX = Math.floor(px / GALAXY_PICK_CELL);
        const cellY = Math.floor(py / GALAXY_PICK_CELL);
        const key = `${cellX},${cellY}`;
        let cell = cells.get(key);
        if (!cell) cells.set(key, cell = []);
        cell.push({ id, x: px, y: py, depth: target.z });
      }
      this.galaxyPickCache = { signature, cells };
      this.diagnostics.galaxyProjectionBuildCount += 1;
      this.diagnostics.lastGalaxyPickCandidates = projectedCount;
    }
    const px = (x + 1) * width / 2;
    const py = (1 - y) * height / 2;
    const cellX = Math.floor(px / GALAXY_PICK_CELL);
    const cellY = Math.floor(py / GALAXY_PICK_CELL);
    let nearest = GALAXY_PICK_RADIUS ** 2;
    let closestDepth = Infinity;
    let id = null;
    for (let cy = cellY - 1; cy <= cellY + 1; cy += 1) {
      for (let cx = cellX - 1; cx <= cellX + 1; cx += 1) {
        for (const entry of this.galaxyPickCache.cells.get(`${cx},${cy}`) ?? []) {
          const dx = entry.x - px;
          const dy = entry.y - py;
          const distance = dx * dx + dy * dy;
          if (distance < nearest || (distance === nearest && entry.depth < closestDepth)) {
            nearest = distance;
            closestDepth = entry.depth;
            id = entry.id;
          }
        }
      }
    }
    return id;
  }

  adjustGalaxyPanAt(clientX, clientY, zoomFactor) {
    if (!this.scene || this.scale !== 5 || !(zoomFactor > 0) || Math.abs(zoomFactor - 1) < 1e-6) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    this.pointer.set(x * 2 - 1, 1 - y * 2);
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    this.ray.setFromCamera(this.pointer, this.camera);
    this.data.galaxyStructure.getWorldQuaternion(this.rotation);
    this.galaxyPlaneNormal.set(0, 1, 0).applyQuaternion(this.rotation).normalize();
    this.galaxyPlanePoint.set(0, 0, 0);
    this.galaxyPlane.setFromNormalAndCoplanarPoint(this.galaxyPlaneNormal, this.galaxyPlanePoint);
    const anchor = this.ray.ray.intersectPlane(this.galaxyPlane, this.galaxyPlanePoint);
    if (!anchor) return;
    this.camera.getWorldDirection(this.direction);
    this.galaxyOffset.copy(anchor).sub(this.aim);
    this.galaxyOffset.addScaledVector(this.direction, -this.galaxyOffset.dot(this.direction));
    this.galaxyOffset.multiplyScalar(1 - 1 / zoomFactor);
    // Keep a cursor anchor adjustment local to one wheel/touch event. Large
    // page-mode deltas used to create a huge pan that pushed the disk offscreen.
    if (this.galaxyOffset.length() > 24) this.galaxyOffset.setLength(24);
    const observation = this.state.observation ??= {};
    this.galaxyPan.fromArray(Array.isArray(observation.pan) && observation.pan.length === 3 ? observation.pan : [0, 0, 0]);
    this.galaxyPan.add(this.galaxyOffset);
    if (this.galaxyPan.length() > 220) this.galaxyPan.setLength(220);
    observation.pan = this.galaxyPan.toArray();
  }

  hitTest(clientX, clientY, { notify = true } = {}) {
    if (!this.scene || !this.frameReady) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return null;
    this.pointer.set(x * 2 - 1, 1 - y * 2);
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    if (this.data.galaxyIndexById) {
      const id = this.findGalaxySystem(this.pointer.x, this.pointer.y, rect.width, rect.height);
      if (id === null) return null;
      if (notify) this.callbacks.onMarker?.('galaxy-system', id);
      return { type: 'galaxy-system', id };
    }
    if (this.picks.length === 0) return null;
    this.ray.setFromCamera(this.pointer, this.camera);
    const isVisible = (object) => {
      let current = object;
      while (current) {
        if (!current.visible) return false;
        current = current.parent;
      }
      return true;
    };
    const visiblePicks = this.picks.filter(isVisible);
    const hits = this.ray.intersectObjects(visiblePicks, true);
    let chosen = null;
    for (const { object, distance } of hits) {
      if (!isVisible(object)) continue;
      let parent = object;
      while (parent && !parent.userData.hit) parent = parent.parent;
      if (parent && isVisible(parent)) {
        if (this.view === 'surface') {
          const ground = this.ray.intersectObject(this.data.terrain, false)[0];
          if (ground && ground.distance + 0.07 < distance) return null;
        }
        chosen = parent.userData.hit;
        break;
      }
    }
    if (!chosen && this.view === 'surface') {
      const markerMap = this.data.markers;
      const sentinel = [...markerMap.values()].find((entry) => entry.type === 'sentinel' && entry.data?.active !== false);
      if (sentinel) {
        const target = sentinel.structure;
        target.updateWorldMatrix(true, false);
        const center = target.getWorldPosition(new THREE.Vector3()).project(this.camera);
        if (Math.abs(center.z) < 1) {
          const dx = (center.x - this.pointer.x) * rect.width / 2;
          const dy = (center.y - this.pointer.y) * rect.height / 2;
          if (dx * dx + dy * dy < 28 ** 2) chosen = target.userData.hit;
        }
      }
    }
    if (!chosen && (this.scale === 6 || this.scale === 7 || this.scale === 8) && this.view !== 'orbit') {
      let nearest = 30 ** 2;
      for (const model of visiblePicks) {
        model.getWorldPosition(this.projection).project(this.camera);
        if (Math.abs(this.projection.z) > 1) continue;
        const dx = (this.projection.x - this.pointer.x) * rect.width / 2;
        const dy = (this.projection.y - this.pointer.y) * rect.height / 2;
        const distance = dx ** 2 + dy ** 2;
        if (distance < nearest) {
          nearest = distance;
          chosen = model.userData.hit;
        }
      }
    }
    if (notify) {
      if (chosen?.type === 'planet') this.callbacks.onPlanetSelected?.(chosen.id);
      else if (chosen) this.callbacks.onMarker?.(chosen.type, chosen.id);
    }
    return chosen;
  }

  getSurfaceRay(clientX, clientY) {
    if (this.view !== 'surface' || !this.scene || !this.data.terrain) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return null;
    this.pointer.set(x * 2 - 1, 1 - y * 2);
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    this.ray.setFromCamera(this.pointer, this.camera);
    const terrainHit = this.ray.intersectObject(this.data.terrain, false)[0];
    const origin = this.ray.ray.origin;
    const direction = this.ray.ray.direction;
    return {
      origin: { x: origin.x, y: origin.y, z: origin.z },
      direction: { x: direction.x, y: direction.y, z: direction.z },
      terrainDistance: terrainHit?.distance ?? null,
    };
  }

  getSurfaceMarkerPosition(id) {
    const entry = this.data.markers?.get(id);
    if (this.view !== 'surface' || !entry?.structure) return null;
    entry.structure.updateWorldMatrix(true, false);
    const position = entry.structure.getWorldPosition(this.projection);
    return { x: position.x, y: position.y, z: position.z };
  }

  dispose() {
    if (this.frontier) { this.frontier.dispose(); this.frontier = null; }
    if (this.vfx) { this.vfx.dispose(); this.vfx = null; }
    if (this.data?.fpsViewModel) this.data.fpsViewModel.dispose();
    if (this.scene) disposeTree(this.scene);
    this.scene = null;
    this.picks.length = 0;
    this.data = {};
    this.galaxy = null;
    this.systemPlanets = null;
    this.renderer.dispose();
  }

  applyQualityUniforms() {
    const mode = this.qualityMode ?? 'high';
    const detailLevel = mode === 'low' ? 0.0 : mode === 'balanced' ? 0.5 : 1.0;
    if (this.data?.planets) {
      for (const item of this.data.planets) {
        if (item.model?.material?.uniforms?.uDetailLevel) {
          item.model.material.uniforms.uDetailLevel.value = detailLevel;
        }
      }
    }
    if (this.data?.planet?.material?.uniforms?.uDetailLevel) {
      this.data.planet.material.uniforms.uDetailLevel.value = detailLevel;
    }
    if (this.bloomComposer && this.width > 0 && this.height > 0) {
      this.bloomComposer.setSize(this.width, this.height);
    }
    if (this.bloomPass && this.width > 0 && this.height > 0) {
      const bloomScale = mode === 'balanced' ? 0.5 : 1.0;
      this.bloomPass.setSize(
        Math.max(1, Math.round(this.width * bloomScale)),
        Math.max(1, Math.round(this.height * bloomScale)),
      );
    }
  }

  setQuality(mode = 'high') {
    const tier = mode === 'low' ? 'eco' : mode;
    this.qualityTier = ['high', 'balanced', 'eco'].includes(tier) ? tier : 'high';
    this.qualityConfig = getRenderQualityConfig(this.qualityTier);
    this.qualityMode = this.qualityTier === 'eco' ? 'low' : this.qualityTier;
    this.renderer.shadowMap.enabled = this.qualityConfig.shadowsEnabled;
    this.ratio = Math.min(window.devicePixelRatio || 1, this.qualityConfig.maxPixelRatio);
    this.renderer.setPixelRatio(this.ratio);
    this.bloomComposer?.setPixelRatio(this.ratio);
    this.applyQualityUniforms();
    this.renderDirty = true;
    this.resize();
  }

  getProjectedOverlays(appState = {}) {
    const labels = [];
    const brackets = [];
    const damagePops = [];
    if (!this.camera || !this.canvas) return { labels, brackets, damagePops };
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if (!width || !height) return { labels, brackets, damagePops };

    const project = (wx, wy, wz, fieldObj = null) => {
      this.projection.set(wx, wy, wz);
      if (fieldObj) this.projection.applyMatrix4(fieldObj.matrixWorld);
      this.projection.project(this.camera);
      if (this.projection.z < -1 || this.projection.z > 1) return null;
      const sx = (this.projection.x * 0.5 + 0.5) * width;
      const sy = (-this.projection.y * 0.5 + 0.5) * height;
      if (sx < 24 || sx > width - 24 || sy < 56 || sy > height - 48) return null;
      return { x: sx, y: sy };
    };

    const placeCollisionFree = (nodes, minDx, minDy, fieldObj = null, maxX = width - 24) => {
      const placed = [];
      for (const n of nodes) {
        const p = project(...n.pos, fieldObj);
        if (!p || p.x > maxX || p.x < 24) continue;
        if (placed.some((q) => Math.abs(q.x - p.x) < minDx && Math.abs(q.y - p.y) < minDy)) continue;
        placed.push(p);
        labels.push({ ...p, label: n.label, sub: n.sub, kind: n.kind });
      }
    };

    if (this.view === 'galaxy') {
      const fieldObj = this.data.field ?? null;
      if (fieldObj) fieldObj.updateMatrixWorld(true);
      if (this.scale === 0) {
        placeCollisionFree(COSMIC_WEB_LANDMARKS, 185, 30, fieldObj);
      } else if (this.scale === 1) {
        const n = getAttractorNodes();
        placeCollisionFree([
          { label: SUPERGALACTIC_CLUSTERS.norma.label, sub: SUPERGALACTIC_CLUSTERS.norma.sub, pos: [n.norma[0], n.norma[1] + 10, n.norma[2]], kind: 'core' },
          { label: SUPERGALACTIC_CLUSTERS.centaurus.label, sub: SUPERGALACTIC_CLUSTERS.centaurus.sub, pos: [n.centaurus[0], n.centaurus[1] + 8, n.centaurus[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS.shapley.label, sub: SUPERGALACTIC_CLUSTERS.shapley.sub, pos: [n.shapley[0], n.shapley[1] + 10, n.shapley[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS.hydra.label, sub: SUPERGALACTIC_CLUSTERS.hydra.sub, pos: [n.hydra[0], n.hydra[1] + 8, n.hydra[2]], kind: 'nebula' },
          { label: SUPERGALACTIC_CLUSTERS.virgo.label, sub: SUPERGALACTIC_CLUSTERS.virgo.sub, pos: [n.virgo[0], n.virgo[1] + 8, n.virgo[2]], kind: 'galaxy' },
        ], 245, 30, fieldObj, width - 110);
      } else if (this.scale === 2) {
        const n = getBasinNodes();
        placeCollisionFree([
          { label: SUPERGALACTIC_CLUSTERS.norma.label, sub: SUPERGALACTIC_CLUSTERS.norma.sub, pos: [n.norma[0], n.norma[1] + 10, n.norma[2]], kind: 'core' },
          { label: SUPERGALACTIC_CLUSTERS['milky-way'].label, sub: SUPERGALACTIC_CLUSTERS['milky-way'].sub, pos: [n.milkyWay[0], n.milkyWay[1] + 8, n.milkyWay[2]], kind: 'sol' },
          { label: SUPERGALACTIC_CLUSTERS.shapley.label, sub: SUPERGALACTIC_CLUSTERS.shapley.sub, pos: [n.shapley[0], n.shapley[1] + 10, n.shapley[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS['perseus-pisces'].label, sub: SUPERGALACTIC_CLUSTERS['perseus-pisces'].sub, pos: [n.perseus[0], n.perseus[1] + 10, n.perseus[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS['dipole-repeller'].label, sub: SUPERGALACTIC_CLUSTERS['dipole-repeller'].sub, pos: [n.repeller[0], n.repeller[1] + 8, n.repeller[2]], kind: 'nebula' },
        ], 245, 30, fieldObj, width - 110);
      } else if (this.scale === 3) {
        const n = getSuperclusterNodes();
        placeCollisionFree([
          { label: SUPERGALACTIC_CLUSTERS.virgo.label, sub: SUPERGALACTIC_CLUSTERS.virgo.sub, pos: [n.virgo[0], n.virgo[1] + 10, n.virgo[2]], kind: 'core' },
          { label: SUPERGALACTIC_CLUSTERS['milky-way'].label, sub: SUPERGALACTIC_CLUSTERS['milky-way'].sub, pos: [n.milkyWay[0], n.milkyWay[1] + 8, n.milkyWay[2]], kind: 'sol' },
          { label: SUPERGALACTIC_CLUSTERS.coma.label, sub: SUPERGALACTIC_CLUSTERS.coma.sub, pos: [n.coma[0], n.coma[1] + 10, n.coma[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS.fornax.label, sub: SUPERGALACTIC_CLUSTERS.fornax.sub, pos: [n.fornax[0], n.fornax[1] + 8, n.fornax[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS.centaurus.label, sub: SUPERGALACTIC_CLUSTERS.centaurus.sub, pos: [n.centaurus[0], n.centaurus[1] + 8, n.centaurus[2]], kind: 'galaxy' },
          { label: SUPERGALACTIC_CLUSTERS['perseus-pisces'].label, sub: SUPERGALACTIC_CLUSTERS['perseus-pisces'].sub, pos: [n.perseus[0], n.perseus[1] + 8, n.perseus[2]], kind: 'nebula' },
        ], 245, 30, fieldObj, width - 110);
      } else if (this.scale === 4) {
        const lg = localGroupScenePositions();
        placeCollisionFree([
          { label: '银河系', sub: 'Milky Way · SBbc', pos: [lg.milkyWay[0], lg.milkyWay[1] + 14, lg.milkyWay[2]], kind: 'galaxy' },
          { label: '仙女座 M31', sub: '距约 778 kpc · 实测方位', pos: [lg.andromeda[0], lg.andromeda[1] + 16, lg.andromeda[2]], kind: 'galaxy' },
          { label: '三角座 M33', sub: '距约 840 kpc · 实测方位', pos: [lg.triangulum[0], lg.triangulum[1] + 10, lg.triangulum[2]], kind: 'galaxy' },
          { label: '大麦哲伦云 LMC', sub: '距约 49.6 kpc', pos: [lg.lmc[0], lg.lmc[1] + 8, lg.lmc[2]], kind: 'satellite' },
          { label: '小麦哲伦云 SMC', sub: '距约 62.4 kpc', pos: [lg.smc[0], lg.smc[1] + 8, lg.smc[2]], kind: 'satellite' },
          { label: 'NGC 6822', sub: '距约 470 kpc · 巴纳德星系', pos: [lg.ngc6822[0], lg.ngc6822[1] + 8, lg.ngc6822[2]], kind: 'satellite' },
        ], 190, 28, fieldObj, width - 90);
      } else if (this.scale === 5) {
        const nodes = [
          { label: '银心 Sgr A*', sub: '黑洞核心', pos: [0, 6, 0], kind: 'core' },
          { label: '太阳系', sub: '猎户臂 · R₀≈8.15 kpc', pos: [34, 1.4, 32], kind: 'sol' },
        ];
        for (const n of nodes) {
          const p = project(...n.pos);
          if (p) labels.push({ ...p, label: n.label, sub: n.sub, kind: n.kind });
        }
      } else if (this.scale === 6) {
        const starPriority = new Map([
          ['sol', 0], ['alpha-centauri', 1], ['sirius', 2], ['procyon', 3], ['vega', 4],
          ['altair', 5], ['barnard', 6], ['tau-ceti', 7], ['epsilon-eridani', 8], ['61-cygni', 9],
        ]);
        const starNodes = [...NEARBY_STARS_26LY]
          .sort((a, b) => (starPriority.get(a.id) ?? 99) - (starPriority.get(b.id) ?? 99))
          .map((s) => ({
            label: s.nameZh,
            sub: `${s.distLy} ly · ${s.spectral}`,
            pos: [s.pos[0], s.pos[1] + s.visualRadius + 1.8, s.pos[2]],
            kind: s.id === 'sol' ? 'sol' : 'star',
          }));
        placeCollisionFree(starNodes, 180, 28, null, width - 124);
      }
    } else if (this.view === 'solar' && Array.isArray(this.data.planets)) {
      const zhNames = {
        mercury: '水星', venus: '金星', earth: '地球', mars: '火星',
        jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星',
      };
      const selectedId = appState.selectedSystemPlanet ?? appState.selectedPlanet;
      const ordered = [...this.data.planets].sort((a, b) => (b.body.id === selectedId ? 1 : 0) - (a.body.id === selectedId ? 1 : 0));
      const placed = [];
      for (const item of ordered) {
        if (!item.object.visible) continue;
        const pos = item.object.position;
        const p = project(pos.x, pos.y + item.body.radius * 1.45 + 1.2, pos.z);
        if (!p) continue;
        const isSel = item.body.id === selectedId;
        if (!isSel && placed.some((q) => Math.abs(q.x - p.x) < 76 && Math.abs(q.y - p.y) < 22)) continue;
        placed.push(p);
        labels.push({
          ...p,
          label: zhNames[item.body.id] ?? item.body.name ?? item.body.id,
          selected: isSel,
          kind: 'planet',
        });
      }
    } else if (this.view === 'surface' && this.data.markers) {
      const px = appState.player?.x ?? 0;
      const pz = appState.player?.z ?? 0;
      const markerList = Array.isArray(appState.markers) ? appState.markers : [];
      for (const marker of markerList) {
        if (marker.type !== 'sentinel' || marker.active === false) continue;
        const entry = this.data.markers.get(marker.id);
        if (!entry?.structure?.visible) continue;
        const wp = entry.structure.position;
        const dist = Math.hypot(wp.x - px, wp.z - pz);
        if (dist > 85) continue;
        const p = project(wp.x, wp.y + 0.3, wp.z);
        if (!p) continue;
        const maxHp = marker.kind === 'heavy' ? 100 + ((appState.wave ?? 1) - 1) * 20 : 65 + ((appState.wave ?? 1) - 1) * 10;
        const hpPct = Math.round(((marker.health ?? maxHp) / Math.max(1, maxHp)) * 100);
        brackets.push({
          ...p,
          dist,
          hpPct,
          heavy: marker.kind === 'heavy',
          label: marker.kind === 'heavy' ? '重装机甲' : '浮游战机',
          size: Math.round(clamp(900 / Math.max(10, dist), 32, 74)),
        });
      }
    } else if (this.view === 'orbit' && this.data.orbitEnemyMap?.size) {
      const px = appState.player?.x ?? 0;
      const py = appState.player?.orbitY ?? 0;
      const pz = appState.player?.z ?? 0;
      const snapTargets = appState.orbitTargets ?? [];
      for (const t of snapTargets) {
        if (!t.active) continue;
        const dist = Math.hypot(t.x - px, t.y - py, t.z - pz);
        const p = project(t.x, t.y, t.z);
        if (!p) continue;
        brackets.push({
          ...p,
          dist,
          hpPct: Math.round(((t.health ?? 100) / Math.max(1, t.maxHealth ?? 100)) * 100),
          heavy: false,
          label: '截击机',
          size: Math.round(clamp(4200 / Math.max(40, dist), 34, 68)),
        });
      }
    }

    if (Array.isArray(appState.damagePops)) {
      for (const pop of appState.damagePops) {
        const p = project(pop.wx, pop.wy, pop.wz);
        if (p) {
          damagePops.push({ ...p, text: pop.text, crit: pop.crit, progress: pop.age / pop.duration });
        }
      }
    }

    return { labels, brackets, damagePops };
  }

  getDiagnostics() {
    return {
      ...this.diagnostics, sceneRevision: this.sceneRevision, resizeRevision: this.resizeRevision,
      frameReady: this.frameReady, scale: this.scale
    };
  }
}



