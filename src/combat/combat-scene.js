import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { terrainHeight } from '../world-data.js';
import { createProceduralEnvMap } from '../scene/pbr-materials.js';
import { CombatVFX } from '../scene/combat-vfx.js';
import { getStoredGpuPowerPreference } from '../utils/gpu-preference.js';
import {
  getExpeditionBiome,
  createExpeditionSky,
  createExpeditionTerrain,
  createExpeditionGeology,
  createExpeditionDust,
  createScanPulseEffect,
  createAutoTurretModel,
  createEnemyUnitModel,
} from '../scene/surface-expedition.js';
import { createExpeditionStation } from '../scene/expedition-station.js';
import {
  createShieldDroneModel,
  createOrbitEnemyModel,
  CombatVFXLayer,
} from './combat-vfx-layer.js';
import { CombatAssetPipeline } from './asset-pipeline.js';
import { EvaCharacterRig, FpsRigController } from './character-rig.js';
import { OrionCraftRig } from './craft-rig.js';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

function billboardGlow(color, width, height = width, opacity = 1) {
  return new THREE.Mesh(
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
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
}

function createOrbitStarfield(count = 1600) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  let s = 271828;
  const rng = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i += 1) {
    const theta = rng() * TAU;
    const phi = Math.acos(2 * rng() - 1);
    const r = 680 + rng() * 340;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    c.setHSL(0.55 + (rng() - 0.5) * 0.25, 0.35, 0.72 + rng() * 0.28);
    c.toArray(colors, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({ size: 2.4, vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

function createOrbitPlanetSphere() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(-0.62, 0.38, 0.78).normalize() } },
    vertexShader: `
      varying vec3 vNormal; varying vec3 vDir; varying vec3 vView;
      void main() {
        vDir = normalize(position);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLight;
      varying vec3 vNormal; varying vec3 vDir; varying vec3 vView;
      void main() {
        vec3 n = normalize(vNormal);
        float ndl = smoothstep(-0.08, 0.72, dot(n, normalize(uLight)));
        float canyon = sin(vDir.x * 11.0 + vDir.z * 7.0) * cos(vDir.y * 15.0);
        vec3 dust = mix(vec3(0.58, 0.24, 0.14), vec3(0.86, 0.48, 0.27), 0.5 + 0.5 * canyon);
        float rim = pow(1.0 - max(0.0, dot(n, normalize(vView))), 2.6);
        vec3 col = dust * (0.06 + ndl * 0.94) + vec3(0.88, 0.54, 0.34) * rim * (0.18 + ndl * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(165, 48, 32), mat);
}

function createCockpitFrame() {
  const model = new THREE.Group();
  const carbon = new THREE.MeshBasicMaterial({ color: '#141c24' });
  const metal = new THREE.MeshBasicMaterial({ color: '#384654' });
  const glow = new THREE.MeshBasicMaterial({ color: '#58ecff' });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.4), carbon);
  dash.position.set(0, -0.62, -0.82);
  dash.rotation.x = -0.12;
  model.add(dash);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.85), metal);
    strut.position.set(side * 0.60, -0.52, -0.68);
    strut.rotation.y = side * 0.27;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.015), glow);
    bar.position.set(side * 0.34, -0.53, -0.60);
    model.add(strut, bar);
  }
  model.renderOrder = 4;
  model.visible = false;
  return model;
}

function disposeTree(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      list.forEach((m) => materials.add(m));
    }
    if (obj.isInstancedMesh) obj.dispose();
  });
  for (const m of materials) {
    for (const prop of Object.values(m)) {
      if (prop?.isTexture) textures.add(prop);
    }
    for (const u of Object.values(m.uniforms ?? {})) {
      if (u?.value?.isTexture) textures.add(u.value);
    }
    m.dispose();
  }
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  if (scene.userData?.envTarget) {
    scene.userData.envTarget.dispose();
    scene.userData.envTarget = null;
  }
  scene.environment = null;
  scene.clear();
}

/**
 * GLB-first 3D Combat Scene for Surface EVA Suit, Orbit EX-27 ORION, and
 * the Studio Hangar 360° Asset Inspector. Zero legacy procedural character/craft imports.
 */
export class CombatScene {
  constructor(canvas, seed = 'ATLAS-7:mars') {
    this.canvas = canvas;
    this.seed = seed;
    this.theater = null;
    this.inspectorSlot = null;
    this.cameraMode = 'third';
    this.time = 0;
    this.frameReady = false;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: getStoredGpuPowerPreference() });
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(59, 1, 0.05, 2200);
    this.scene = null;
    this.vfx = null;
    this.vfxLayer = null;
    this.data = {};

    this.assets = new CombatAssetPipeline({ dracoPath: './draco/' });
    this.evaRig = null;
    this.fpsRig = null;
    this.parkedCraftRig = null;
    this.casCraftRig = null;
    this.orbitCraftRig = null;
    this.inspectorRig = null;

    this.inspectorOrbit = { yaw: 0.45, pitch: 0.22, dist: 3.6 };

    this.goal = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.offset = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.angles = new THREE.Euler(0, 0, 0, 'YXZ');
    this.ray = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.projection = new THREE.Vector3();
    this.muzzleVec = new THREE.Vector3();

    this.resize();
  }

  async initAssetsFromManifest() {
    const loaded = await this.assets.loadFromManifest('./assets/manifest.json', './assets/');
    for (const rec of loaded) this.#bindAssetToRigs(rec.slot, rec);
    return loaded.length;
  }

  async loadAssetFile(slot, file) {
    const record = await this.assets.loadFromFile(slot, file);
    this.#bindAssetToRigs(slot, record);
    if (this.inspectorSlot === slot) {
      this.#rebuildInspectorTarget();
    }
    return record;
  }

  setAssetTuning(slot, tuning) {
    const next = this.assets.applyTuning(slot, tuning);
    if (!next) return null;
    if (slot === 'eva') this.evaRig?.setTuning(next);
    else if (slot === 'fps') this.fpsRig?.setTuning(next);
    else if (slot === 'ex27') {
      this.parkedCraftRig?.setTuning(next);
      this.casCraftRig?.setTuning(next);
      this.orbitCraftRig?.setTuning(next);
    }
    if (this.inspectorSlot === slot) this.inspectorRig?.setTuning(next);
    return next;
  }

  playInspectorClip(slot, clipName) {
    if (this.inspectorSlot === slot && this.inspectorRig?.playPreviewClip) {
      this.inspectorRig.playPreviewClip(clipName);
    }
    if (slot === 'eva') this.evaRig?.playPreviewClip(clipName);
    else if (slot === 'fps') this.fpsRig?.playPreviewClip(clipName);
  }

  getAssetReport() {
    const report = {};
    for (const slot of ['eva', 'ex27', 'fps']) {
      const rec = this.assets.getAsset(slot);
      report[slot] = rec
        ? { loaded: true, name: rec.name, stats: rec.stats, bindings: rec.bindings, tuning: rec.tuning }
        : { loaded: false, name: null, stats: null, bindings: null, tuning: { yawDeg: 0, scale: 1, offsetY: 0 } };
    }
    return report;
  }

  #bindAssetToRigs(slot, record) {
    if (slot === 'eva' && this.evaRig) this.evaRig.setAsset(record, this.assets);
    if (slot === 'fps' && this.fpsRig) this.fpsRig.setAsset(record);
    if (slot === 'ex27') {
      this.parkedCraftRig?.setAsset(record, this.assets);
      this.casCraftRig?.setAsset(record, this.assets);
      this.orbitCraftRig?.setAsset(record, this.assets);
    }
  }

  enterInspector(slot = 'eva') {
    const valid = ['eva', 'ex27', 'fps'].includes(slot) ? slot : 'eva';
    this.inspectorSlot = valid;
    this.setInspectorPreset('three-quarter');
    this.#clearScene();
    this.#buildInspector();
  }

  exitInspector() {
    if (!this.inspectorSlot) return;
    this.inspectorSlot = null;
    const targetTheater = this.theater || 'surface';
    this.theater = null;
    this.ensureTheater(targetTheater);
  }

  setInspectorPreset(preset) {
    const baseDist = this.inspectorSlot === 'ex27' ? 7.2 : this.inspectorSlot === 'fps' ? 1.45 : 3.2;
    if (preset === 'front') this.inspectorOrbit = { yaw: Math.PI, pitch: 0.08, dist: baseDist };
    else if (preset === 'side') this.inspectorOrbit = { yaw: Math.PI * 0.5, pitch: 0.08, dist: baseDist };
    else if (preset === 'back') this.inspectorOrbit = { yaw: 0, pitch: 0.08, dist: baseDist };
    else this.inspectorOrbit = { yaw: 2.55, pitch: 0.22, dist: baseDist * 1.1 };
  }

  orbitInspector(dx, dy) {
    if (!this.inspectorSlot) return;
    this.inspectorOrbit.yaw -= dx * 0.006;
    this.inspectorOrbit.pitch = clamp(this.inspectorOrbit.pitch + dy * 0.005, -0.45, 1.25);
  }

  zoomInspector(delta) {
    if (!this.inspectorSlot) return;
    this.inspectorOrbit.dist = clamp(this.inspectorOrbit.dist * (delta > 0 ? 1.1 : 0.91), 0.7, 16);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setCameraMode(mode) {
    this.cameraMode = mode === 'first' ? 'first' : 'third';
    return this.cameraMode;
  }

  #clearScene() {
    if (this.vfxLayer) { this.vfxLayer.dispose(); this.vfxLayer = null; }
    if (this.vfx) { this.vfx.dispose(); this.vfx = null; }
    if (this.evaRig) { this.evaRig.dispose(); this.evaRig = null; }
    if (this.fpsRig) { this.fpsRig.dispose(); this.fpsRig = null; }
    if (this.parkedCraftRig) { this.parkedCraftRig.dispose(); this.parkedCraftRig = null; }
    if (this.casCraftRig) { this.casCraftRig.dispose(); this.casCraftRig = null; }
    if (this.orbitCraftRig) { this.orbitCraftRig.dispose(); this.orbitCraftRig = null; }
    if (this.inspectorRig) { this.inspectorRig.dispose(); this.inspectorRig = null; }
    if (this.scene) { disposeTree(this.scene); this.scene = null; }
    this.data = {};
    this.frameReady = false;
  }

  ensureTheater(theater) {
    if (this.inspectorSlot) return;
    const next = theater === 'orbit' ? 'orbit' : 'surface';
    if (this.theater === next && this.scene) return;
    this.#clearScene();
    this.theater = next;
    if (next === 'orbit') this.#buildOrbit();
    else this.#buildSurface();
  }

  #buildInspector() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c1118');
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    scene.environment = envTarget.texture;
    scene.userData.envTarget = envTarget;

    // Studio 3-point PBR lighting
    const hemi = new THREE.HemisphereLight('#e4eefc', '#3c342c', 1.15);
    const key = new THREE.DirectionalLight('#fff5e6', 2.6);
    key.position.set(4, 7, 5);
    key.castShadow = true;
    const rim = new THREE.DirectionalLight('#68d8ff', 1.5);
    rim.position.set(-5, 4, -5);
    scene.add(hemi, key, rim);

    // Calibrated Hangar turntable plinth + scale grid
    const grid = new THREE.GridHelper(12, 24, '#3e4e5e', '#1e2832');
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.0, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.55, metalness: 0.45 }),
    );
    plinth.position.y = -0.04;
    plinth.receiveShadow = true;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.75, 2.82, 48),
      new THREE.MeshBasicMaterial({ color: '#e66a20', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(grid, plinth, ring);

    this.scene = scene;
    this.#rebuildInspectorTarget();
  }

  #rebuildInspectorTarget() {
    if (!this.scene || !this.inspectorSlot) return;
    if (this.inspectorRig) {
      const obj = this.inspectorRig.root ?? this.inspectorRig.object;
      this.scene.remove(obj);
      this.inspectorRig.dispose();
      this.inspectorRig = null;
    }

    const slot = this.inspectorSlot;
    const rec = this.assets.getAsset(slot);
    if (slot === 'eva') {
      this.inspectorRig = new EvaCharacterRig();
      this.inspectorRig.setInspectorMode(true);
      this.inspectorRig.setAsset(rec, this.assets);
      this.scene.add(this.inspectorRig.root);
    } else if (slot === 'ex27') {
      this.inspectorRig = new OrionCraftRig();
      this.inspectorRig.setAsset(rec, this.assets);
      this.inspectorRig.root.position.y = 1.05;
      this.scene.add(this.inspectorRig.root);
    } else {
      this.inspectorRig = new FpsRigController();
      this.inspectorRig.setInspectorMode(true);
      this.inspectorRig.setAsset(rec);
      this.inspectorRig.object.position.set(0, 1.0, 0);
      this.scene.add(this.inspectorRig.object);
    }
  }

  #buildSurface() {
    const scene = new THREE.Scene();
    const biome = getExpeditionBiome(this.seed, true);
    const biomeFogColor = new THREE.Color(biome.fog);
    scene.fog = new THREE.FogExp2(biomeFogColor.getHex(), 0.0044);

    const envTarget = createProceduralEnvMap(this.renderer, 'mars');
    if (envTarget) {
      scene.environment = envTarget.texture;
      scene.userData.envTarget = envTarget;
    }

    // Balanced PBR lighting so real GLB tactical dark fabrics never crush to black
    const hemi = new THREE.HemisphereLight('#d4e4f8', '#8c563c', 1.25);
    const sun = new THREE.DirectionalLight('#fff2dc', 2.45);
    sun.position.set(-48, 46, -86);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 210;
    const sc = 75;
    sun.shadow.camera.left = -sc;
    sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc;
    sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0007;
    const rim = new THREE.DirectionalLight('#88c8ff', 0.65);
    rim.position.set(36, 22, 42);
    scene.add(hemi, sun, sun.target, rim);

    const sky = createExpeditionSky(biome);
    const terrain = createExpeditionTerrain(this.seed, biome, terrainHeight);
    terrain.receiveShadow = true;
    const props = createExpeditionGeology(this.seed, biome, terrainHeight);
    // 与主图谱 09 地表统一：采用 ELYSANTHEM 双弧观测厅、分裂天线与生态研究翼
    const outpost = createExpeditionStation(this.seed, terrainHeight, biome);
    const spores = createExpeditionDust(this.seed, biome, terrainHeight, this.ratio);
    const scanPulse = createScanPulseEffect(scene);

    // GLB-driven EX-27 rigs (or clean holo proxies before GLB import)
    this.parkedCraftRig = new OrionCraftRig();
    this.parkedCraftRig.setAsset(this.assets.getAsset('ex27'), this.assets);
    this.parkedCraftRig.root.position.set(0, terrainHeight(0, 12, this.seed) + 1.05, 12);
    this.parkedCraftRig.root.rotation.y = Math.PI * 0.12;

    this.casCraftRig = new OrionCraftRig();
    this.casCraftRig.setAsset(this.assets.getAsset('ex27'), this.assets);
    this.casCraftRig.root.visible = false;

    // GLB-driven EVA Explorer rig & First-person rig
    this.evaRig = new EvaCharacterRig();
    this.evaRig.setAsset(this.assets.getAsset('eva'), this.assets);

    this.fpsRig = new FpsRigController();
    this.fpsRig.setAsset(this.assets.getAsset('fps'));

    outpost.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    scene.add(
      sky, terrain, props, outpost, spores.points,
      this.parkedCraftRig.root, this.casCraftRig.root,
      this.evaRig.root, this.fpsRig.object,
    );

    this.scene = scene;
    this.vfx = new CombatVFX(scene);
    this.vfxLayer = new CombatVFXLayer(scene, terrainHeight, this.seed);
    this.data = {
      sky, terrain, outpost, spores, scanPulse, sun,
      enemyMeshes: new Map(), turretMeshes: new Map(),
      prevX: null, prevZ: null, stride: 0,
    };
  }

  #buildOrbit() {
    const scene = new THREE.Scene();
    const envTarget = createProceduralEnvMap(this.renderer, 'orbit');
    if (envTarget) {
      scene.environment = envTarget.texture;
      scene.userData.envTarget = envTarget;
    }

    const hemi = new THREE.HemisphereLight('#c4daf6', '#4a2e20', 1.15);
    const sun = new THREE.DirectionalLight('#fff2da', 2.6);
    sun.position.set(-40, 34, 48);
    scene.add(hemi, sun);

    const stars = createOrbitStarfield(1700);
    const planet = createOrbitPlanetSphere();
    planet.position.set(-280, -145, -455);
    const sunGlow = billboardGlow('#fff2bd', 180, 180, 0.9);
    sunGlow.position.set(270, 185, -860);

    this.orbitCraftRig = new OrionCraftRig();
    this.orbitCraftRig.setAsset(this.assets.getAsset('ex27'), this.assets);

    const cabin = createCockpitFrame();
    scene.add(stars, planet, sunGlow, this.orbitCraftRig.root, cabin);

    this.scene = scene;
    this.vfx = new CombatVFX(scene);
    this.vfxLayer = new CombatVFXLayer(scene, terrainHeight, this.seed);
    this.data = {
      stars, planet, sunGlow, cabin,
      enemyMeshes: new Map(),
    };
  }

  notifyEvents(events = []) {
    if (!this.scene || this.inspectorSlot) return;
    for (const ev of events) {
      if (ev.type === 'scanner-ping') {
        this.data.scanPulse?.trigger(ev.x, ev.y, ev.z);
      } else if (ev.type === 'emp-blast') {
        this.data.scanPulse?.trigger(ev.x, ev.y, ev.z);
        this.vfxLayer?.spawnShockwave({ x: ev.x, y: ev.y, z: ev.z }, ev.radius, '#58f2ff', 0.55);
      } else if (ev.type === 'mortar-impact' || ev.type === 'cas-lance-impact' || ev.type === 'aoe-impact') {
        this.vfx?.spawnImpact({ x: ev.x, y: ev.y + 0.5, z: ev.z }, ev.source === 'cas-lance' ? '#58f2ff' : '#ff8a42', 2.4, true);
      } else if (ev.type === 'enemy-destroyed') {
        this.vfx?.spawnImpact({ x: ev.x, y: ev.y, z: ev.z }, '#ff9d5c', this.theater === 'orbit' ? 4.4 : 1.7, true);
      } else if (ev.type === 'enemy-hit' || ev.type === 'projectile-intercepted') {
        this.vfx?.spawnImpact({ x: ev.x, y: ev.y, z: ev.z }, ev.crit ? '#ffae38' : '#72f4ff', 0.85, false);
      } else if (ev.type === 'terrain-impact') {
        this.vfx?.spawnImpact({ x: ev.x, y: ev.y + 0.1, z: ev.z }, ev.color || '#72f4ff', 0.45, false);
      } else if (ev.type === 'turret-deployed') {
        this.vfx?.spawnImpact({ x: ev.x, y: ev.y + 0.5, z: ev.z }, '#58e8ff', 1.1, false);
      } else if (ev.type === 'radiator-purge') {
        const p = this.orbitCraftRig?.root.position;
        if (p) this.vfxLayer?.spawnShockwave({ x: p.x, y: p.y + 0.4, z: p.z }, 8.5, '#ff8e42', 0.45);
      }
    }
  }

  sync(snapshot, dtSeconds) {
    const dt = clamp(finite(dtSeconds), 0, 0.10);
    this.time += dt;

    if (this.inspectorSlot) {
      this.#syncInspector(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!snapshot) return;
    this.ensureTheater(snapshot.theater);

    if (this.theater === 'surface') this.#syncSurface(snapshot, dt);
    else this.#syncOrbit(snapshot, dt);

    this.vfx?.update(dt, this.camera);
    this.vfxLayer?.sync(snapshot, dt, this.time);

    const first = !this.frameReady;
    const isFps = this.cameraMode === 'first';
    const blend = first ? 1 : 1 - Math.exp(-dt * (isFps ? 24 : 12));
    this.camera.position.lerp(this.goal, blend);
    if (isFps && this.theater === 'surface') this.aim.copy(this.target);
    else this.aim.lerp(this.target, blend);
    if (first) {
      this.camera.position.copy(this.goal);
      this.aim.copy(this.target);
    }
    this.camera.lookAt(this.aim);

    if (this.theater === 'orbit' && this.data.cabin?.visible) {
      this.data.cabin.position.copy(this.camera.position);
      this.data.cabin.quaternion.copy(this.camera.quaternion);
    }

    if (this.theater === 'surface' && this.fpsRig) {
      const reloadProgress = snapshot.weapon?.reloading > 0
        ? clamp(1 - snapshot.weapon.reloading / Math.max(0.01, snapshot.weapon.reloadDuration || 1.1), 0, 1)
        : 0;
      this.fpsRig.object.position.copy(this.camera.position);
      this.fpsRig.object.quaternion.copy(this.camera.quaternion);
      this.fpsRig.update({
        aiming: Boolean(snapshot.weapon?.aiming),
        reloadProgress,
        weaponId: snapshot.weapon?.id ?? 'pulse-carbine',
        recoil: snapshot.weapon?.recoil ?? 0,
        gait: this.data.stride ?? 0,
        dt,
        visible: isFps,
      });
    }

    this.frameReady = true;
    this.renderer.render(this.scene, this.camera);
  }

  #syncInspector(dt) {
    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
    const centerY = this.inspectorSlot === 'eva' ? 0.92 : this.inspectorSlot === 'fps' ? 1.0 : 1.05;
    const { yaw, pitch, dist } = this.inspectorOrbit;
    this.camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      centerY + Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    this.camera.lookAt(0, centerY, 0);

    if (this.inspectorRig) {
      if (this.inspectorSlot === 'eva') this.inspectorRig.update({}, dt);
      else if (this.inspectorSlot === 'ex27') this.inspectorRig.update({ heat: 20, throttle: 45, time: this.time });
      else this.inspectorRig.update({ dt, visible: true });
    }
  }

  #syncSurface(snapshot, dt) {
    const p = snapshot.player;
    const { sky, outpost, spores, scanPulse, sun, enemyMeshes, turretMeshes } = this.data;
    const ground = terrainHeight(p.x, p.z, this.seed);
    const bodyY = ground + finite(p.jetpackHeight);
    const first = this.cameraMode === 'first';
    const aiming = Boolean(snapshot.weapon?.aiming);
    const narrow = this.camera.aspect < 0.8;

    this.camera.fov = first ? (aiming ? 54 : 69) : (aiming ? 48 : 59);
    this.camera.updateProjectionMatrix();

    this.angles.set(clamp(finite(p.pitch), -1.3, 1.3), finite(p.yaw), 0);
    this.direction.set(0, 0, -1).applyEuler(this.angles);

    sky.position.set(p.x, bodyY, p.z);
    if (sky.userData.skyUniforms) sky.userData.skyUniforms.uTime.value = this.time;
    if (spores) spores.timeUniform.value = this.time;
    outpost?.userData?.update?.(this.time, snapshot.waveCleared ? 1 : 0);
    scanPulse?.update(dt);

    if (sun) {
      sun.target.position.set(p.x, ground, p.z);
      sun.position.set(p.x - 48, ground + 46, p.z - 86);
    }

    const dx = this.data.prevX !== null ? p.x - this.data.prevX : 0;
    const dz = this.data.prevZ !== null ? p.z - this.data.prevZ : 0;
    const travel = Math.hypot(dx, dz);
    this.data.prevX = p.x;
    this.data.prevZ = p.z;
    this.data.stride += Math.min(2.2, travel * 3.2);
    const speed = dt > 0 ? travel / dt : 0;
    const strafe = dt > 0 ? (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / dt : 0;
    const airborne = bodyY - ground > 0.15;
    const reloadProgress = (snapshot.weapon?.reloading ?? 0) > 0
      ? clamp(1 - snapshot.weapon.reloading / Math.max(0.01, snapshot.weapon.reloadDuration || 1.1), 0, 1)
      : 0;

    if (this.evaRig) {
      this.evaRig.root.visible = !first;
      this.evaRig.root.position.set(p.x, bodyY, p.z);
      this.evaRig.root.rotation.y = p.yaw;
      this.evaRig.update({
        speed,
        stride: this.data.stride,
        strafe,
        airborne,
        dashing: p.dashing,
        reloading: (snapshot.weapon?.reloading ?? 0) > 0,
        reloadProgress,
        aiming,
        aimPitch: finite(p.pitch),
        weaponId: snapshot.weapon?.id ?? 'pulse-carbine',
        airCartridges: p.airCartridges,
        recoil: finite(snapshot.weapon?.recoil),
        time: this.time,
      }, dt);
    }

    if (this.parkedCraftRig) {
      this.parkedCraftRig.update({ heat: 0, throttle: 0, time: this.time });
    }
    if (this.casCraftRig) {
      if (snapshot.casFlyby) {
        this.casCraftRig.root.visible = true;
        this.casCraftRig.root.position.set(snapshot.casFlyby.x, snapshot.casFlyby.y, snapshot.casFlyby.z);
        this.casCraftRig.root.rotation.set(-0.14, snapshot.casFlyby.yaw, 0.18, 'YXZ');
        this.casCraftRig.update({ heat: 35, throttle: 95, boosting: true, time: this.time });
      } else {
        this.casCraftRig.root.visible = false;
      }
    }

    const seenTurrets = new Set();
    for (const t of snapshot.turrets ?? []) {
      seenTurrets.add(t.id);
      let mesh = turretMeshes.get(t.id);
      if (!mesh) {
        mesh = createAutoTurretModel();
        mesh.position.set(t.x, t.y, t.z);
        this.scene.add(mesh);
        turretMeshes.set(t.id, mesh);
      }
      if (mesh.userData.head) mesh.userData.head.rotation.y = t.yaw;
    }
    for (const [id, mesh] of turretMeshes.entries()) {
      if (!seenTurrets.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject(mesh);
        turretMeshes.delete(id);
      }
    }

    this.#syncEnemyMeshes(snapshot.enemies ?? [], enemyMeshes, dt, false);

    this.target.set(p.x, bodyY + 1.5, p.z);
    if (first) {
      this.goal.copy(this.target);
      this.target.copy(this.goal).addScaledVector(this.direction, 30);
    } else {
      const lateral = narrow ? (aiming ? 0.72 : 0.24) : (aiming ? 1.28 : 1.15);
      const eyeY = aiming ? 1.44 : 2.28;
      const trailing = aiming ? 3.0 : narrow ? 7.0 : 5.4;
      this.offset.set(lateral, eyeY, trailing).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.yaw);
      this.goal.copy(this.target).add(this.offset);
      const floor = terrainHeight(this.goal.x, this.goal.z, this.seed) + 0.45;
      this.goal.y = Math.max(this.goal.y, floor);
      this.target.addScaledVector(this.direction, 18);
      if (!aiming) this.target.y -= 0.25;
    }
  }

  #syncOrbit(snapshot, dt) {
    const p = snapshot.player;
    const { stars, cabin, enemyMeshes } = this.data;
    const first = this.cameraMode === 'first';
    const boostFov = p.boosting ? 11 : 0;
    this.camera.fov = (first ? 77 : 58) + boostFov;
    this.camera.updateProjectionMatrix();

    this.angles.set(clamp(finite(p.pitch), -1.35, 1.35), finite(p.yaw), 0);
    this.direction.set(0, 0, -1).applyEuler(this.angles);

    const rollAngle = p.rolling ? (1 - clamp(p.rollTimer / 0.48, 0, 1)) * TAU : 0;
    if (this.orbitCraftRig) {
      this.orbitCraftRig.root.position.set(p.x, p.orbitY, p.z);
      this.orbitCraftRig.root.rotation.set(p.pitch, p.yaw, clamp(finite(p.bank), -0.45, 0.45) + rollAngle, 'YXZ');
      this.orbitCraftRig.root.visible = !first;

      const lockedId = snapshot.weapon?.lockedIds?.[0];
      const lockedEnemy = lockedId ? (snapshot.enemies ?? []).find((e) => e.id === lockedId) : null;
      const lockedYaw = lockedEnemy ? Math.atan2(lockedEnemy.x - p.x, lockedEnemy.z - p.z) - p.yaw : null;
      this.orbitCraftRig.update({
        heat: snapshot.weapon?.heat ?? 0,
        overheated: Boolean(snapshot.weapon?.overheated),
        throttle: p.throttle,
        boosting: p.boosting,
        lockedYaw,
        time: this.time,
      });
    }

    cabin.visible = first;
    stars.position.set(p.x, p.orbitY, p.z);
    this.#syncEnemyMeshes(snapshot.enemies ?? [], enemyMeshes, dt, true);

    if (first) {
      this.goal.set(p.x, p.orbitY, p.z).addScaledVector(this.direction, 0.99);
      this.goal.y += 1.18;
    } else {
      this.offset.set(0, 3.8, 10.8).applyEuler(this.angles);
      this.goal.set(p.x, p.orbitY, p.z).add(this.offset);
    }
    this.target.set(p.x, p.orbitY, p.z).addScaledVector(this.direction, first ? 30 : 18);
    this.target.y += first ? 1.18 : 0.85;
  }

  #syncEnemyMeshes(enemies, map, dt, isOrbit) {
    const seen = new Set();
    for (const enemy of enemies) {
      seen.add(enemy.id);
      let entry = map.get(enemy.id);
      if (!entry) {
        const mesh = isOrbit
          ? createOrbitEnemyModel(enemy.kind)
          : enemy.kind === 'aegis'
            ? createShieldDroneModel()
            : createEnemyUnitModel(enemy.kind === 'heavy' ? 'heavy' : 'interceptor');
        this.scene.add(mesh);
        entry = { mesh };
        map.set(enemy.id, entry);
      }
      const m = entry.mesh;
      m.position.set(enemy.x, enemy.y, enemy.z);
      m.rotation.y = enemy.yaw;
      if (m.userData.rings) {
        if (m.userData.rings[0]) m.userData.rings[0].rotation.z += dt * (enemy.state === 'stunned' ? 0.2 : 2.1);
        if (m.userData.rings[1]) m.userData.rings[1].rotation.x += dt * (enemy.state === 'stunned' ? 0.2 : 2.8);
      }
      if (m.userData.shieldShell) {
        const hasShield = enemy.shield > 0;
        m.userData.shieldShell.visible = hasShield;
        if (hasShield) {
          m.userData.shieldShell.rotation.y += dt * 0.7;
          m.userData.shieldShell.material.opacity = enemy.hitFlash > 0 ? 0.45 : 0.20;
        }
      }
    }
    for (const [id, entry] of map.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(entry.mesh);
        this.disposeObject(entry.mesh);
        map.delete(id);
      }
    }
  }

  disposeObject(root) {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        list.forEach((m) => m.dispose());
      }
    });
  }

  getSurfaceMuzzleOrigin(snapshot) {
    if (this.cameraMode === 'first') {
      return { x: this.camera.position.x, y: this.camera.position.y - 0.12, z: this.camera.position.z };
    }
    if (this.evaRig) {
      const vec = this.evaRig.getMuzzleWorldPosition(this.muzzleVec);
      return { x: vec.x, y: vec.y, z: vec.z };
    }
    const p = snapshot?.player;
    return p ? { x: p.x, y: p.y + 1.4, z: p.z } : null;
  }

  getAimRay(clientX, clientY) {
    if (!this.scene || !this.camera || this.inspectorSlot) return null;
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

    let targetPoint = null;
    let aimPoint = {
      x: origin.x + direction.x * 110,
      y: origin.y + direction.y * 110,
      z: origin.z + direction.z * 110,
    };
    let bestDist = Infinity;

    if (this.data.enemyMeshes?.size) {
      const enemyRoots = [...this.data.enemyMeshes.values()].map((e) => e.mesh);
      const enemyHit = this.ray.intersectObjects(enemyRoots, true)[0];
      if (enemyHit && enemyHit.distance < bestDist) {
        bestDist = enemyHit.distance;
        aimPoint = { x: enemyHit.point.x, y: enemyHit.point.y, z: enemyHit.point.z };
      }
    }

    if (this.theater === 'surface' && this.data.terrain) {
      const terrainHit = this.ray.intersectObject(this.data.terrain, false)[0];
      if (terrainHit) {
        targetPoint = { x: terrainHit.point.x, y: terrainHit.point.y, z: terrainHit.point.z };
        if (terrainHit.distance < bestDist && terrainHit.distance < 140) {
          aimPoint = targetPoint;
        }
      }
    }

    return {
      origin: { x: origin.x, y: origin.y, z: origin.z },
      direction: { x: direction.x, y: direction.y, z: direction.z },
      targetPoint,
      aimPoint,
    };
  }

  getProjectedOverlays(snapshot, damagePops = []) {
    const brackets = [];
    const weakpoints = [];
    const pops = [];
    const threats = [];
    if (!this.camera || !this.canvas || !snapshot || this.inspectorSlot) {
      return { brackets, weakpoints, pops, threats };
    }
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (!w || !h) return { brackets, weakpoints, pops, threats };

    const project = (wx, wy, wz) => {
      this.projection.set(wx, wy, wz).project(this.camera);
      if (this.projection.z < -1 || this.projection.z > 1) return null;
      const sx = (this.projection.x * 0.5 + 0.5) * w;
      const sy = (-this.projection.y * 0.5 + 0.5) * h;
      if (sx < 16 || sx > w - 16 || sy < 44 || sy > h - 40) return null;
      return { x: sx, y: sy };
    };

    const px = snapshot.player.x;
    const py = snapshot.theater === 'orbit' ? snapshot.player.orbitY : snapshot.player.y;
    const pz = snapshot.player.z;
    const lockedSet = new Set(snapshot.weapon?.lockedIds ?? []);
    const lockMap = snapshot.weapon?.sensorProgress ?? {};

    for (const enemy of snapshot.enemies ?? []) {
      const dist = Math.hypot(enemy.x - px, enemy.y - py, enemy.z - pz);
      const p = project(enemy.x, enemy.y + (snapshot.theater === 'orbit' ? 0 : 0.4), enemy.z);
      if (p) {
        brackets.push({
          id: enemy.id,
          x: p.x,
          y: p.y,
          dist,
          label: enemy.label,
          heavy: enemy.kind === 'heavy' || enemy.isBoss,
          isBoss: enemy.isBoss,
          shieldPct: enemy.maxShield > 0 ? Math.round((enemy.shield / enemy.maxShield) * 100) : 0,
          hasShield: enemy.maxShield > 0,
          hullPct: Math.round((enemy.hull / Math.max(1, enemy.maxHull)) * 100),
          telegraphProgress: enemy.telegraphProgress ?? 0,
          stunned: enemy.state === 'stunned',
          scanned: enemy.scanned,
          locked: lockedSet.has(enemy.id),
          lockProgress: lockMap[enemy.id] ?? 0,
          size: Math.round(clamp((snapshot.theater === 'orbit' ? 4200 : 920) / Math.max(10, dist), 34, 78)),
        });
      }
      if (enemy.scanned && enemy.weakpoint) {
        const wp = project(enemy.weakpoint.x, enemy.weakpoint.y, enemy.weakpoint.z);
        if (wp) weakpoints.push({ x: wp.x, y: wp.y });
      }
    }

    for (const pop of damagePops) {
      const p = project(pop.wx, pop.wy, pop.wz);
      if (p) {
        pops.push({ x: p.x, y: p.y, text: pop.text, crit: pop.crit, dodge: pop.dodge, progress: pop.age / pop.duration });
      }
    }

    const threatRange = snapshot.theater === 'orbit' ? 95 : 26;
    const fwdX = -Math.sin(snapshot.player.yaw);
    const fwdZ = -Math.cos(snapshot.player.yaw);
    const rightX = Math.cos(snapshot.player.yaw);
    const rightZ = -Math.sin(snapshot.player.yaw);
    for (const proj of snapshot.projectiles ?? []) {
      if (proj.owner !== 'enemy') continue;
      const dx = proj.x - px;
      const dz = proj.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > threatRange || dist < 0.2) continue;
      const relRight = (dx * rightX + dz * rightZ) / dist;
      const relForward = (dx * fwdX + dz * fwdZ) / dist;
      const angleDeg = Math.atan2(relRight, relForward) * (180 / Math.PI);
      threats.push({ angleDeg, urgency: clamp(1 - dist / threatRange, 0.25, 1) });
      if (threats.length >= 6) break;
    }

    return { brackets, weakpoints, pops, threats };
  }

  dispose() {
    this.#clearScene();
    this.assets.dispose();
    this.renderer.dispose();
  }
}
