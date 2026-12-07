import './styles.css';
import { AU_KM, SOLAR_BODIES, hashSeed, terrainHeight } from './world-data.js';
import { RESOURCE_KEYS } from './catalog-constants.js';
import { buildStarCatalog } from './star-catalog.js';
import { ExpeditionLedger } from './expedition-ledger.js';
import { ExpeditionAudio } from './audio-feedback.js';
import { AtlasScene, observationZoomLimits } from './scene.js';
import { NEARBY_STARS_26LY } from './data/observational-catalog.js';
import { getStarSystemPreset } from './data/star-systems-catalog.js';
import { TacticalCompass } from './ui/compass.js';
import { HudOverlayRenderer } from './ui/hud-overlays.js';

const $ = selector => document.querySelector(selector);
const app = $('#app');
const canvas = $('#scene');
const galaxySettings = $('#galaxy-settings');
const byId = id => document.getElementById(id);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const RELOAD_DURATION = 1.1;
const state = {
  view: 'galaxy', scaleId: 5, seed: 'ATLAS-7', selectedPlanet: null, selectedSystemId: null,
  selectedSystemPlanet: null, selectedMoon: null, systemSpec: null, currentPlanetSpec: null,
  catalogOpen: false, surfaceTarget: null, surfaceReturnContext: null, orbitReturnContext: null,
  orbitLines: true, cleanView: false, timeScale: 1, gravityEnabled: false, gravitySource: 0, orbitMode: 'readable', bodyScaleMode: 'balanced',
  health: 100, oxygen: 100, ammo: 24, reserve: 240, reloading: 0, reloadDuration: RELOAD_DURATION,
  scanned: false, terminalLogged: false, crewTalkedIds: new Set(), crewSupplyUsed: false,
  inventory: Object.fromEntries(RESOURCE_KEYS.map(key => [key, 0])), discoveredIds: new Set(),
  aiming: false, paused: false, sound: false, flightThrottle: 0, kills: 0,
  volume: 0.85, sensitivity: 1.0, quality: window.innerWidth <= 700 ? 'balanced' : 'high', userReducedMotion: false,
  missionCollapsed: window.innerWidth <= 700 || window.innerHeight <= 520, scalesOpen: false, helpOpen: false, hudHidden: false,
  shieldRecovering: 0, damagePops: [],
  message: '在银河中选择太阳系，开始你的远征。', messageKind: 'info',
  player: { x: 0, y: 0, z: 0, orbitY: 0, yaw: 0, pitch: 0, altitude: 0, flightSpeed: 0, throttle: 0, camera: 'third', flying: false },
  markers: []
};
state.markers = buildMarsMarkers();
const ledger = new ExpeditionLedger();
const audio = new ExpeditionAudio();
const compass = new TacticalCompass(byId('compass-strip'), byId('compass-deg'), byId('compass-track'));
const hudOverlays = new HudOverlayRenderer(byId('hud-overlay-layer'), byId('scale-bar'));
let bootSplashDismissed = false;
let crosshairFeedTimer = 0;
const savedExpedition = ledger.snapshot();
state.inventory = { ...savedExpedition.inventory };
state.discoveredIds = new Set(savedExpedition.discoveries.map(item => item.id));
state.ledgerVisits = savedExpedition.visited;
let encounters = null;
let encounterModulePromise = null;
const held = new Set();
let scene;
let previousFrame = 0;
let rafHandle = null;
let toastTimer = 0;
let reloadTimer = 0;
let frameFault = null;
let pointer = null;
let pointerLocked = false;
let gravityView = null;
let gravityModulePromise = null;
let systemRequestToken = 0;
let surfaceRequestToken = 0;
let lastHudUpdate = 0;
let firingPointer = false;
let userInputSuspended = false;
const touchPointers = new Map();
const observations = new Map();
const mapSelections = new Map();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let galaxyMotionTimer = 0;
let lastGalaxyMotionFrame = null;
const galaxy = buildStarCatalog(state.seed, 6200);
const SOLAR_WORLD_ZH = Object.freeze({
  mercury: '水星', venus: '金星', earth: '地球', moon: '月球',
  mars: '火星', phobos: '火卫一', deimos: '火卫二',
  jupiter: '木星风暴层', io: '木卫一', europa: '木卫二', ganymede: '木卫三', callisto: '木卫四',
  saturn: '土星云顶层', mimas: '土卫一', enceladus: '土卫二', tethys: '土卫三', dione: '土卫四', rhea: '土卫五', titan: '土卫六', iapetus: '土卫八',
  uranus: '天王星冰晶层', miranda: '天卫五', ariel: '天卫一', umbriel: '天卫二', titania: '天卫三', oberon: '天卫四',
  neptune: '海王星超音速层', proteus: '海卫八', triton: '海卫一', nereid: '海卫二',
});
const LOW_G_IDS = new Set([
  'mercury', 'moon', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto',
  'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus',
  'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'proteus', 'triton', 'nereid',
]);
const SCALE_LABELS = ['宇宙网', '巨引源', '拉尼亚凯亚', '本超星系团', '本星系群', '银河系', '太阳邻域', '恒星系', '太阳系', '行星地表'];

function worldDisplayName(target) {
  if (!target) return '火星';
  return SOLAR_WORLD_ZH[target.id] ?? target.name ?? target.id;
}

function spawnDamagePop(wx, wy, wz, text, crit = false) {
  state.damagePops.push({ wx, wy, wz, text, crit, age: 0, duration: 0.85 });
  if (state.damagePops.length > 10) state.damagePops.shift();
}

function buildSolarWorldMarkers(worldId = 'mars') {
  if (worldId === 'mars') return buildMarsMarkers();
  const h = hashSeed(`markers:${worldId}`);
  const rot = ((h % 360) * Math.PI) / 180;
  const place = (r, aOff) => ({
    x: Math.round(Math.cos(rot + aOff) * r * 10) / 10,
    z: Math.round(Math.sin(rot + aOff) * r * 10) / 10,
  });
  const term = place(21, -1.45);
  const s1 = place(31, -1.05);
  const s2 = place(35, -2.05);
  const s3 = place(28, -0.55);
  const c1 = place(16, -2.35);
  const c2 = place(18, -0.75);
  const c3 = place(26, -1.75);
  const c4 = place(23, -0.25);
  return [
    { type: 'ship', id: `${worldId}:lander`, x: 0, z: 7, active: true, discovered: true },
    { type: 'terminal', id: `${worldId}:survey-relay`, ...term, active: true, discovered: false },
    { type: 'crew', id: `${worldId}:cartographer`, x: -7, z: -5, active: true, discovered: true },
    { type: 'crew', id: `${worldId}:quartermaster`, x: 7, z: -5, active: true, discovered: true },
    { type: 'sentinel', id: `${worldId}:mech-01`, kind: 'heavy', ...s1, active: true, discovered: false, health: 110 },
    { type: 'sentinel', id: `${worldId}:drone-01`, kind: 'interceptor', ...s2, active: true, discovered: false, health: 70 },
    { type: 'sentinel', id: `${worldId}:drone-02`, kind: 'interceptor', ...s3, active: true, discovered: false, health: 70 },
    { type: 'crystal', id: `${worldId}:crystal-sodium-1`, resource: 'sodium', name: '钠金晶簇', ...c1, active: true, discovered: true },
    { type: 'crystal', id: `${worldId}:crystal-carbon-1`, resource: 'carbon', name: '浓缩碳晶簇', ...c2, active: true, discovered: true },
    { type: 'crystal', id: `${worldId}:crystal-h2-1`, resource: 'dihydrogen', name: '二氢蓝晶簇', ...c3, active: true, discovered: true },
    { type: 'crystal', id: `${worldId}:crystal-sodium-2`, resource: 'sodium', name: '钠金晶簇', ...c4, active: true, discovered: true },
  ];
}
const SCALE_PHYSICS_META = [
  '观测：SDSS/BOSS 星系红移巡天与 Planck CMB · 共动壳层按对数径向压缩',
  '观测：Cosmicflows 超星系坐标实测方位（Norma/Centaurus/Shapley）· 流动曲线为速度场示意',
  '观测：Cosmicflows 本动速度场重建 · 拉尼亚凯亚主要节点按超星系坐标锚定',
  '观测：室女座星系团 (M87)、天炉座与后发座按超星系坐标锚定 · 远区节点径向压缩',
  '观测：本星系群成员按银经/银纬实测三维方向排布 · 盘径与近星径为可读性放大示意',
  '观测：恒星/气体/尘埃巡天（R₀≈8.15 kpc）· 旋臂与天区按银心框架程序重构',
  '观测：26 光年内 16 颗真实近邻恒星（J2000 RA/Dec + Gaia 视差线性三维银道坐标）',
  'Sol 为真实恒星锚点 · 其余邻域系统及系外行星均为程序演化示意',
  '观测：JPL Table 1 J2000 历元近似当前行星黄经位置、半长轴参考值与真实自转轴倾角',
];
const LOCAL_STAR_NAMES = new Map(
  NEARBY_STARS_26LY.map((s) => [s.id, s.id === 'sol' ? 'Sol' : `${s.nameZh} (${s.nameEn})`]),
);

renderPlanetList();

scene = new AtlasScene(canvas, {
  onPlanetSelected: id => selectPlanet(id),
  onMarker: (type, id) => {
    if (type === 'planet') selectPlanet(id);
    else if (type === 'system-planet') selectSystemPlanet(id);
    else if (type === 'moon') selectMoon(id);
    else if (type === 'neighbor-star') focusNeighborStar(id);
    else if (type === 'galaxy-system') focusGalaxySystem(id);
    else if (type === 'sentinel') toast('敌方战术目标已锁定', 'warning');
  },
  onTurretHit: (enemyId, damage) => {
    const target = state.markers.find(m => m.id === enemyId && m.active !== false);
    if (!target) return;
    target.health = Math.max(0, (target.health ?? 100) - damage);
    if (target.health <= 0) {
      target.active = false;
      target.discovered = true;
      state.kills++;
      audio.play('orbital_strike');
      if (encounters) encounters.replaceTargets('surface', surfaceEncounterSpecs());
      toast('自动炮塔击毁入侵无人机！', 'success');
      updateInterface();
    }
  }
});
scene.setState({ ...state, galaxy });
scene.resize();

function ensureGravityView() {
  if (gravityView) {
    gravityView.setSource(state.gravitySource);
    gravityView.setEnabled(state.gravityEnabled);
    return Promise.resolve(gravityView);
  }
  if (!gravityModulePromise) {
    gravityModulePromise = import('./gravity-wave-view.js').then(({ GravityWaveView }) => {
      if (!state.gravityEnabled) {
        gravityModulePromise = null;
        return null;
      }
      gravityView = new GravityWaveView(byId('gravity-scene'));
      gravityView.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));
      gravityView.setSource(state.gravitySource);
      gravityView.setEnabled(true);
      requestAppFrame();
      return gravityView;
    }).catch(error => {
      gravityModulePromise = null;
      state.gravityEnabled = false;
      console.error('[Atlas Drift] gravity view failed to load:', error);
      toast('引力波视图载入失败，请重试', 'warning');
      updateInterface();
      return null;
    });
  }
  return gravityModulePromise;
}

function surfaceEncounterSpecs() {
  const terrainSeed = state.surfaceTarget?.seed ?? state.seed;
  return state.markers.filter(marker => marker.type === 'sentinel' && marker.active !== false).map(marker => ({
    id: marker.id,
    arena: 'surface',
    x: marker.x,
    y: terrainHeight(marker.x, marker.z, terrainSeed) + 2.6,
    z: marker.z,
    radius: 1.15,
    health: marker.health ?? 100,
    reward: marker.reward ?? 1,
  }));
}

function ensureEncounterModel(arena = 'surface') {
  const requestToken = surfaceRequestToken;
  const seed = state.surfaceTarget?.seed ?? state.seed;
  if (encounters) {
    if (arena === 'surface') encounters.replaceTargets('surface', surfaceEncounterSpecs());
    else if (arena === 'orbit') {
      const origin = { x: state.player.x, y: state.player.orbitY, z: state.player.z };
      const targets = encounters.createOrbitTargets(origin, 4);
      encounters.replaceTargets('orbit', targets);
      scene.syncOrbitTargets(targets);
    }
    return Promise.resolve(encounters);
  }
  if (encounterModulePromise?.requestToken === requestToken) return encounterModulePromise.promise;

  // Each session owns its request. An older import may finish later,
  // but it cannot initialize the new session or clear its pending reference.
  const pending = { requestToken, promise: null };
  pending.promise = import('./encounter-model.js').then(({ EncounterModel }) => {
    if (requestToken !== surfaceRequestToken || (state.view !== 'surface' && state.view !== 'orbit')) return null;
    encounters = new EncounterModel(seed, surfaceEncounterSpecs());
    if (state.view === 'orbit') {
      const origin = { x: state.player.x, y: state.player.orbitY, z: state.player.z };
      const targets = encounters.createOrbitTargets(origin, 4);
      encounters.replaceTargets('orbit', targets);
      scene.syncOrbitTargets(targets);
    }
    return encounters;
  }).catch(error => {
    console.error('[Atlas Drift] encounter model failed to load:', error);
    if (encounterModulePromise === pending && requestToken === surfaceRequestToken && ['surface', 'orbit'].includes(state.view)) {
      state.message = '战斗模块载入失败。可再次射击重试。';
      toast('战斗模块载入失败 · 再次射击可重试', 'warning');
      updateInterface();
    }
    throw error;
  }).finally(() => {
    if (encounterModulePromise === pending) encounterModulePromise = null;
  });
  encounterModulePromise = pending;
  return pending.promise;
}

function selectedBody() {
  return SOLAR_BODIES.find(body => body.id === state.selectedPlanet) ?? null;
}

function currentMoonEntries() {
  const bodies = state.systemSpec?.planets ?? SOLAR_BODIES;
  return bodies.flatMap(body => (body.moons ?? []).map(moon => ({
    ...moon,
    parentId: body.id,
    parentName: body.name,
  })));
}

function selectedMoonEntry() {
  return state.selectedMoon ? currentMoonEntries().find(moon => moon.id === state.selectedMoon) ?? null : null;
}

function selectMoon(id) {
  const moon = currentMoonEntries().find(entry => entry.id === id);
  if (!moon) return;
  if (state.systemSpec) {
    const host = state.systemSpec.planets.find(body => body.id === moon.parentId);
    if (!host) return;
    state.selectedSystemPlanet = host.id;
    state.selectedPlanet = null;
    state.currentPlanetSpec = host;
  } else {
    state.selectedPlanet = moon.parentId;
    state.selectedSystemPlanet = null;
    state.currentPlanetSpec = null;
  }
  state.selectedMoon = id;
  state.surfaceTarget = null;
  toast(`${moon.name} · 环绕 ${moon.parentName} 已聚焦`, 'info');
  updateInterface();
}

function renderPlanetList() {
  const host = $('#planet-list');
  if (!host) return;
  host.replaceChildren();
  const generated = state.systemSpec?.planets;
  const entries = generated ?? SOLAR_BODIES;
  const selectedMoon = selectedMoonEntry();
  for (const body of entries) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset[generated ? 'systemPlanet' : 'planet'] = body.id;
    button.className = 'planet-row';
    const color = typeof body.color === 'number' ? body.color.toString(16).padStart(6, '0') : String(body.color).replace('#', '');
    const orbitLabel = generated
      ? `${body.orbit.toFixed(1)} u · 示意`
      : state.orbitMode === 'au'
        ? `${(body.semiMajorAxisKm / AU_KM).toFixed(2)} AU`
        : `${body.orbit.toFixed(1)} u · 展示`;
    button.innerHTML = `<i style="--planet-color:#${color}"></i><span>${body.name}</span><small>${orbitLabel}</small>`;
    const selectedParentId = selectedMoon?.parentId ?? (generated ? state.selectedSystemPlanet : state.selectedPlanet);
    button.setAttribute('aria-pressed', String(body.id === selectedParentId));
    host.append(button);
    for (const moon of (body.moons ?? []).map(item => ({ ...item, parentId: body.id, parentName: body.name }))) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.moon = moon.id;
      button.className = 'planet-row moon-row';
      button.innerHTML = `<i style="--planet-color:#${moon.color.toString(16).padStart(6, '0')}"></i><span>↳ ${moon.name}</span><small>${moon.parentName}</small>`;
      button.setAttribute('aria-pressed', String(state.selectedMoon === moon.id));
      host.append(button);
    }
  }
  const title = state.systemSpec?.name ?? '太阳系';
  $('.catalog-panel h1').textContent = title;
  $('.catalog-panel .panel-heading small').textContent = state.systemSpec ? `${state.systemSpec.star.spectralClass} · ${state.systemSpec.region}` : 'LOCAL SYSTEM';
  $('.catalog-panel .panel-note').textContent = state.systemSpec
    ? (state.systemSpec.isCatalogPreset
        ? `${state.systemSpec.star.starType} · ${state.systemSpec.summary}`
        : `程序生成系统 · ${state.systemSpec.star.starType} · ${state.systemSpec.planetCount} 颗行星 · 参数仅作教学示意`)
    : state.orbitMode === 'au'
      ? '观测：行星半长轴参考值 · AU 比例显示；相位/轨道要素为教学近似，天体尺寸与速度非比例。'
      : '观测：行星半长轴参考值 · 太阳位于焦点；可读模式压缩间距、夸大倾角/离心率，尺寸与速度示意。';
}

function selectSystemPlanet(id) {
  const body = state.systemSpec?.planets.find(entry => entry.id === id);
  if (!body) return;
  state.selectedSystemPlanet = id;
  state.selectedMoon = null;
  state.selectedPlanet = null;
  state.currentPlanetSpec = body;
  state.surfaceTarget = null;
  document.querySelectorAll('[data-system-planet]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.systemPlanet === id)));
  toast(`${body.name} 已聚焦`, 'info');
  updateInterface();
}

function focusNeighborStar(id) {
  if (state.view !== 'galaxy' || state.scaleId !== 6 || !LOCAL_STAR_NAMES.has(id)) return;
  systemRequestToken += 1;
  state.selectedSystemId = id;
  mapSelections.set(6, id);
  state.message = id === 'sol'
    ? 'Sol 已选中；双击恒星或选择“进入恒星系”查看太阳系。'
    : `${LOCAL_STAR_NAMES.get(id)} 已选中；双击恒星或选择“进入恒星系”查看程序示意系统。`;
  toast(`${LOCAL_STAR_NAMES.get(id)} 已聚焦`, 'info');
  updateInterface();
}

function showSolarSystem() {
  systemRequestToken += 1;
  surfaceRequestToken += 1;
  state.view = 'solar';
  state.scaleId = 8;
  state.systemSpec = null;
  state.surfaceTarget = null;
  state.surfaceReturnContext = null;
  state.orbitReturnContext = null;
  state.selectedSystemId = 'sol';
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.currentPlanetSpec = null;
  state.surfaceTarget = null;
  state.selectedPlanet = null;
  state.catalogOpen = false;
  state.player.flying = false;
  state.player.altitude = 0;
  state.message = '选择一颗行星查看轨道和卫星，再开始火星地表远征。';
  renderPlanetList();
  updateInterface();
}

async function openStarSystem(id) {
  if (id === 'sol') { showSolarSystem(); return; }
  const preset = getStarSystemPreset(id);
  const requestToken = ++systemRequestToken;
  const sourceView = state.view;
  if (preset && !preset.isSol) {
    state.systemSpec = preset;
  } else {
    const star = galaxy.find(entry => entry.id === id)
      ?? { id, name: LOCAL_STAR_NAMES.get(id) ?? String(id).replaceAll('-', ' '), starType: 'nearby star', spectralClass: '未知', color: 0xffd889, region: 'solar neighborhood · procedural system', hazard: 8 };
    try {
      const { generateStarSystem } = await import('./procedural-catalog.js');
      if (requestToken !== systemRequestToken || state.view !== sourceView) return;
      const systemSpec = generateStarSystem(state.seed, star);
      if (requestToken !== systemRequestToken || state.view !== sourceView) return;
      state.systemSpec = systemSpec;
    } catch (error) {
      console.error('[Atlas Drift] system generator failed to load:', error);
      if (requestToken === systemRequestToken) toast('恒星系生成模块载入失败，请重试进入', 'warning');
      return;
    }
  }
  state.selectedSystemId = id;
  ledger.visit(id);
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.currentPlanetSpec = null;
  state.selectedPlanet = null;
  state.view = 'solar';
  state.scaleId = 7;
  state.catalogOpen = false;
  state.surfaceTarget = null;
  state.player.flying = false;
  state.message = `${state.systemSpec.name} · 选择行星查看环境并决定是否登陆。`;
  renderPlanetList();
  updateInterface();
}

function focusGalaxySystem(id) {
  const star = galaxy.find(entry => entry.id === id);
  if (!star || state.view !== 'galaxy' || state.scaleId !== 5) return;
  systemRequestToken += 1;
  state.selectedSystemId = id;
  mapSelections.set(5, id);
  state.message = `${star.name} 已在银河中聚焦；双击星体或选择“恒星系”尺度进入。`;
  toast(`${star.name} 已聚焦 · 双击进入恒星系`, 'info');
  updateInterface();
}

function syncObservation() {
  const { view, scaleId, selectedSystemId, selectedMoon, selectedPlanet, selectedSystemPlanet, systemSpec } = state;
  let target = null;
  if (view === 'solar') target = selectedMoon ?? selectedSystemPlanet ?? selectedPlanet;
  if (view === 'galaxy' && (scaleId === 5 || scaleId === 6)) target = selectedSystemId;
  const key = JSON.stringify([view, scaleId, view === 'solar' ? systemSpec?.id ?? null : null, target]);
  if (!observations.has(key)) observations.set(key, { zoom: 1 });
  state.observation = observations.get(key);
  state.observationFocused = Boolean(target);
}

function zoomObservationBy(logDelta, clientX, clientY) {
  if (!Number.isFinite(logDelta) || logDelta === 0) return;
  const observation = state.observation;
  const [minimum, maximum] = observationZoomLimits(state);
  const current = observation.zoom;
  const next = clamp(current * Math.exp(clamp(logDelta, -0.36, 0.36)), minimum, maximum);
  if (state.view === 'galaxy' && state.scaleId === 5 && !state.observationFocused && next !== current) {
    scene.adjustGalaxyPanAt(clientX, clientY, next / current);
  }
  observation.zoom = next;
  requestAppFrame();
}

function buildMarsMarkers() {
  return [
    { type: 'ship', id: 'lander', x: 0, z: 7, active: true, discovered: true },
    { type: 'terminal', id: 'survey-relay', x: 0, z: -20, active: true, discovered: false },
    { type: 'crew', id: 'cartographer', x: -7, z: -5, active: true, discovered: true },
    { type: 'crew', id: 'quartermaster', x: 7, z: -5, active: true, discovered: true },
    { type: 'sentinel', id: 'sentinel-01', kind: 'heavy', x: 18, z: -29, active: true, discovered: false, health: 100 },
    { type: 'sentinel', id: 'interceptor-01', kind: 'interceptor', x: -16, z: -34, active: true, discovered: false, health: 65 },
    { type: 'sentinel', id: 'interceptor-02', kind: 'interceptor', x: 26, z: -20, active: true, discovered: false, health: 65 },
    { type: 'crystal', id: 'crystal-sodium-1', resource: 'sodium', name: '钠金晶簇', x: -13, z: -12, active: true, discovered: true },
    { type: 'crystal', id: 'crystal-carbon-1', resource: 'carbon', name: '浓缩碳晶簇', x: 12, z: -14, active: true, discovered: true },
    { type: 'crystal', id: 'crystal-h2-1', resource: 'dihydrogen', name: '二氢蓝晶簇', x: -16, z: -26, active: true, discovered: true },
    { type: 'crystal', id: 'crystal-sodium-2', resource: 'sodium', name: '钠金晶簇', x: 22, z: -16, active: true, discovered: true },
  ];
}

function buildPlanetMarkers(planet) {
  const markers = [
    { type: 'ship', id: `${planet.id}:lander`, x: 0, z: 7, active: true, discovered: true },
    { type: 'terminal', id: `${planet.id}:survey-relay`, x: 0, z: -20, active: true, discovered: false },
    { type: 'crew', id: `${planet.id}:navigator`, x: -7, z: -5, active: true, discovered: true },
    { type: 'crystal', id: `${planet.id}:crystal-sodium`, resource: 'sodium', name: '钠金晶簇', x: -13, z: -12, active: true, discovered: true },
    { type: 'crystal', id: `${planet.id}:crystal-carbon`, resource: 'carbon', name: '浓缩碳晶簇', x: 12, z: -14, active: true, discovered: true },
    { type: 'crystal', id: `${planet.id}:crystal-h2`, resource: 'dihydrogen', name: '二氢蓝晶簇', x: -16, z: -26, active: true, discovered: true },
  ];
  if (Array.isArray(planet.pois)) {
    for (const poi of planet.pois) {
      const discovered = state.discoveredIds.has(poi.id);
      markers.push({ type: 'poi', id: poi.id, x: poi.x, z: poi.z, reward: poi.reward, name: poi.name, discovered, active: !discovered, source: 'procedural-generated-illustration' });
    }
  }
  const samples = [...(planet.flora ?? []), ...(planet.fauna ?? [])];
  samples.forEach((sample, index) => {
    const angle = index * 2.399963;
    const radius = 12 + index * 3.8;
    const discovered = state.discoveredIds.has(sample.id);
    markers.push({ type: (planet.flora ?? []).includes(sample) ? 'flora' : 'fauna', id: sample.id, x: Math.cos(angle) * radius, z: Math.sin(angle) * radius - 8, reward: sample.reward, name: sample.name, discovered, active: !discovered, source: 'procedural-generated-illustration' });
  });
  markers.push(
    { type: 'sentinel', id: `${planet.id}:mech-01`, kind: 'heavy', x: 18, z: -29, active: true, discovered: false, health: 105 },
    { type: 'sentinel', id: `${planet.id}:drone-01`, kind: 'interceptor', x: -16, z: -34, active: true, discovered: false, health: 68 },
    { type: 'sentinel', id: `${planet.id}:drone-02`, kind: 'interceptor', x: 25, z: -21, active: true, discovered: false, health: 68 },
  );
  return markers;
}

function orbitDisplay(body) {
  return state.orbitMode === 'au' && body.semiMajorAxisKm
    ? `半长轴约 ${(body.semiMajorAxisKm / AU_KM).toFixed(2)} AU`
    : `展示半长轴 ${body.orbit.toFixed(1)} 单位`;
}

function renderSelectedDetails() {
  const body = selectedBody();
  const moon = selectedMoonEntry();
  if (moon) {
    $('#planet-detail').innerHTML = `<strong>${moon.name}</strong><p>${moon.parentName} 的天然卫星 · 教学示意</p><p>卫星轨道和球体半径经过视觉比例调整。</p>`;
  } else if (state.systemSpec && state.currentPlanetSpec) {
    const planet = state.currentPlanetSpec;
    $('#planet-detail').innerHTML = `<strong>${planet.name}</strong><p>生成环境参数 · 程序示意</p><p>${planet.biome} · ${planet.temperatureC} °C · ${planet.gravityEarth.toFixed(2)} g</p><p>大气 ${planet.atmosphere.pressureKPa} kPa · 水面覆盖 ${(planet.water.surfaceCoverage * 100).toFixed(0)}% · ${planet.kind}</p>`;
  } else {
    const orbitDescription = body
      ? `${orbitDisplay(body)}。轨道为椭圆示意，天体大小与动画速度为示意。`
      : '太阳位于椭圆轨道焦点。可读模式压缩间距并增强倾角和离心率。AU 模式按半长轴比例显示。';
    $('#planet-detail').innerHTML = body
      ? body.id === 'jupiter'
        ? `<strong>${body.name}</strong><p>巨行星 · JunoCam 处理影像启发的程序云层示意</p><p>奶油与赭色云带、涡旋及大红斑结构；增强色并非肉眼自然色。</p><p>${orbitDescription}</p>`
        : `<strong>${body.name}</strong><p>${body.kind} · 公转周期约 ${body.period} 年</p><p>${orbitDescription}</p>`
      : `<strong>选择一颗行星</strong><p>${orbitDescription}</p>`;
  }
}

function archiveTargetId() {
  return state.surfaceTarget?.id ?? state.selectedMoon ?? state.currentPlanetSpec?.id ?? state.systemSpec?.id ?? state.selectedPlanet ?? 'sol';
}

function renderArchive() {
  const snapshot = ledger.snapshot();
  const namedTarget = snapshot.names[archiveTargetId()];
  $('#archive-summary').textContent = `访问 ${snapshot.visited.length} 个恒星系 · 发现 ${snapshot.discoveries.length} 项 · 待本地归档 ${snapshot.discoveries.filter(item => !item.uploaded).length} 项${ledger.persistent === false ? ' · 当前仅保存在本会话' : ''}`;
  const renameInput = $('#rename-input');
  if (document.activeElement !== renameInput) renameInput.value = namedTarget ?? '';
  $('#cargo-list').textContent = `货舱 · ${RESOURCE_KEYS.map(key => `${key} ${snapshot.inventory[key]}`).join(' · ')}`;
  const list = $('#archive-list');
  list.replaceChildren();
  for (const item of snapshot.discoveries.slice(-18).reverse()) {
    const row = document.createElement('div');
    const sourceLabel = item.context?.source === 'procedural-generated-illustration' ? ' · 程序生成示意' : '';
    row.textContent = `${item.uploaded ? '已归档' : '未归档'} · ${item.kind} · ${item.name}${sourceLabel}`;
    list.append(row);
  }
  if (!snapshot.discoveries.length) list.textContent = '尚无发现记录。扫描地点、生态或资源即可添加档案。';
}

function recordDiscovery(id, kind, name, context = {}) {
  if (!id) return false;
  if (state.discoveredIds.has(id)) return true;
  const added = ledger.discover({ id, kind, name, context });
  if (!added && !ledger.snapshot().discoveries.some(item => item.id === id)) return false;
  state.discoveredIds.add(id);
  state.ledgerVisits = ledger.snapshot().visited;
  if (state.archiveOpen) renderArchive();
  return true;
}

function selectPlanet(id) {
  const body = SOLAR_BODIES.find(entry => entry.id === id);
  if (!body) return;
  state.selectedPlanet = id;
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.currentPlanetSpec = null;
  state.surfaceTarget = null;
  byId('planet-detail').innerHTML = `<strong>${body.name}</strong><p>${body.kind} · 公转周期约 ${body.period} 年</p><p>${orbitDisplay(body)} · 大小和动画速度为示意。</p>`;
  toast(`${body.name} 已聚焦`, 'info');
  updateInterface();
}

function captureSolarContext() {
  return {
    systemSpec: state.systemSpec,
    selectedSystemId: state.selectedSystemId,
    selectedSystemPlanet: state.selectedSystemPlanet,
    selectedMoon: state.selectedMoon,
    currentPlanetSpec: state.currentPlanetSpec,
    selectedPlanet: state.selectedPlanet,
  };
}

function resolveLandingTarget(explicit = null) {
  if (explicit) return explicit;
  const moon = selectedMoonEntry();
  if (moon) return { ...moon, isMoon: true, procedural: Boolean(state.systemSpec) };
  if (state.systemSpec) return state.currentPlanetSpec ?? state.systemSpec.planets[0] ?? null;
  if (state.selectedPlanet) return selectedBody();
  if (state.surfaceTarget) return state.surfaceTarget;
  return SOLAR_BODIES.find(body => body.id === 'mars');
}

function enterSurface(target = null) {
  target = resolveLandingTarget(target);
  if (!target) {
    toast('请先选择一颗行星或卫星', 'warning');
    return false;
  }
  const procedural = Boolean(target.procedural || (state.systemSpec && (state.systemSpec.planets.includes(target) || target.isMoon)));
  const isMoon = Boolean(target.isMoon || selectedMoonEntry()?.id === target.id);
  const displayName = worldDisplayName(target);
  systemRequestToken += 1;
  surfaceRequestToken += 1;
  state.surfaceReturnContext = captureSolarContext();
  const gravityG = Number.isFinite(target.gravityEarth)
    ? target.gravityEarth
    : LOW_G_IDS.has(target.id) || isMoon ? 0.28 : 0.92;
  state.surfaceTarget = {
    id: target.id,
    name: displayName,
    rawName: target.name,
    seed: `${state.seed}:${target.id}`,
    procedural,
    isMoon,
    gravityG,
  };
  if (!isMoon) {
    state.currentPlanetSpec = procedural ? target : null;
    state.selectedSystemPlanet = procedural ? target.id : null;
    state.selectedPlanet = procedural ? null : target.id;
  }
  state.markers = procedural && Array.isArray(target.pois)
    ? buildPlanetMarkers(target)
    : buildSolarWorldMarkers(target.id);
  const terminalId = target.id === 'mars' && !procedural ? 'survey-relay' : `${target.id}:survey-relay`;
  state.scanned = state.discoveredIds.has(`${target.id}:signal`);
  state.terminalLogged = state.discoveredIds.has(terminalId);
  state.crewTalkedIds = new Set();
  state.crewSupplyUsed = false;
  state.kills = 0;
  state.damagePops = [];
  const terminal = state.markers.find(marker => marker.type === 'terminal');
  if (terminal) terminal.discovered = state.scanned;
  state.player.x = 0;
  state.player.y = 0;
  state.player.z = 0;
  state.player.orbitY = 0;
  state.player.altitude = 0;
  state.player.flightSpeed = 0;
  state.player.throttle = 0;
  state.player.flying = false;
  state.player.yaw = 0;
  state.player.pitch = 0;
  state.aiming = false;
  state.paused = false;
  state.catalogOpen = false;
  state.view = 'surface';
  state.scaleId = 9;
  ledger.visit(target.id, { surface: true });
  state.ledgerVisits = ledger.snapshot().visited;
  state.message = `${displayName} · Q 扫描地形信号，左键/F 脉冲射击，C 释放电磁震波，B 部署磁轨炮塔。`;
  ensureEncounterModel().catch(() => {});
  updateInterface();
  return true;
}

function enterOrbitMode({ direct = false } = {}) {
  const fromSurface = state.view === 'surface';
  if (!fromSurface) {
    if (!state.systemSpec && !state.selectedPlanet && !state.selectedMoon) {
      state.selectedPlanet = 'mars';
    }
    state.orbitReturnContext = captureSolarContext();
  } else state.orbitReturnContext = state.surfaceReturnContext ?? captureSolarContext();
  systemRequestToken += 1;
  surfaceRequestToken += 1;
  state.view = 'orbit';
  state.scaleId = 9;
  state.player.flying = true;
  state.player.altitude = 132;
  state.player.flightSpeed = direct ? 0 : Math.max(18, state.player.flightSpeed);
  state.player.throttle = direct ? 0 : Math.max(12, state.player.throttle);
  state.player.orbitY = 0;
  state.paused = false;
  state.catalogOpen = false;
  state.aiming = false;
  const orbitBodyName = fromSurface ? state.surfaceTarget?.name : state.currentPlanetSpec?.name ?? selectedBody()?.name;
  state.message = `${orbitBodyName ?? '行星'} 轨道驾驶 · W/S 油门，A/D 转向，左键/Space 脉冲炮拦截，X 返回观测。`;
  updateInterface();
  ensureEncounterModel('orbit').catch(() => {});
  return true;
}

function setView(view) {
  if (!['galaxy', 'solar', 'surface', 'orbit'].includes(view)) return;
  if (view === 'solar') { showSolarSystem(); return; }
  if (view === 'surface') { enterSurface(); return; }
  if (view === 'orbit') { enterOrbitMode({ direct: true }); return; }
  setScale(5);
}

function setScale(id) {
  const scale = Number(id);
  if (!Number.isInteger(scale) || scale < 0 || scale > 9) return;
  systemRequestToken += 1;
  state.paused = false;
  state.aiming = false;
  if (scale === 8) { showSolarSystem(); return; }
  if (scale === 7) {
    const currentId = state.selectedSystemId && state.selectedSystemId !== 'sol'
      ? state.selectedSystemId
      : (mapSelections.get(5) && mapSelections.get(5) !== 'sol' ? mapSelections.get(5) : 'alpha-centauri');
    openStarSystem(currentId);
    return;
  }
  if (scale === 9) { enterSurface(); return; }
  surfaceRequestToken += 1;
  state.surfaceTarget = null;
  state.surfaceReturnContext = null;
  state.orbitReturnContext = null;
  state.scaleId = scale;
  state.view = 'galaxy';
  state.catalogOpen = false;
  state.player.flying = false;
  state.player.altitude = 0;
  state.selectedSystemId = mapSelections.get(scale) ?? null;
  state.message = scale === 5
    ? '银河系 · 选择太阳系所在恒星，继续向邻域探索。'
    : `${SCALE_LABELS[scale]} · 拖动视角继续探索相邻尺度。`;
  updateInterface();
}

function updateInterface() {
  syncObservation();
  const showGalaxySettings = state.view === 'galaxy' && state.scaleId === 5;
  if (!showGalaxySettings) galaxySettings.open = false;
  galaxySettings.hidden = !showGalaxySettings;
  const body = selectedBody();
  const selectedSystemBody = state.currentPlanetSpec;
  const selectedMoon = selectedMoonEntry();
  const activeBodyName = selectedMoon?.name ?? selectedSystemBody?.name ?? body?.name ?? '火星';
  const savedDisplayName = ledger.snapshot().names[archiveTargetId()];
  const labels = { galaxy: '银河总览', solar: '太阳系', surface: `${savedDisplayName ?? state.surfaceTarget?.name ?? '火星'} 地表`, orbit: `${savedDisplayName ?? state.surfaceTarget?.name ?? activeBodyName} 轨道` };
  app.classList.toggle('surface-mode', state.view === 'surface');
  app.classList.toggle('flight-mode', state.view === 'orbit');
  app.classList.toggle('solar-mode', state.view === 'solar');
  app.classList.toggle('clean-view', state.view === 'solar' && Boolean(state.cleanView));
  app.classList.toggle('hud-hidden', Boolean(state.hudHidden));
  app.classList.toggle('scales-open', Boolean(state.scalesOpen));
  app.classList.toggle('reduced-motion', Boolean(state.userReducedMotion));
  const hudHideBtn = byId('hud-hide-btn');
  if (hudHideBtn) hudHideBtn.setAttribute('aria-pressed', String(Boolean(state.hudHidden)));
  const hudRestoreBtn = byId('hud-restore-btn');
  if (hudRestoreBtn) hudRestoreBtn.hidden = !state.hudHidden;
  const scaleDrawerBtn = byId('scale-drawer-btn');
  if (scaleDrawerBtn) scaleDrawerBtn.setAttribute('aria-expanded', String(Boolean(state.scalesOpen)));
  const missionPanel = byId('mission-panel');
  if (missionPanel) {
    missionPanel.classList.toggle('collapsed', Boolean(state.missionCollapsed));
    const collapseBtn = missionPanel.querySelector('[data-action="toggle-mission"]');
    if (collapseBtn) {
      collapseBtn.setAttribute('aria-expanded', String(!state.missionCollapsed));
      collapseBtn.textContent = state.missionCollapsed ? '+' : '—';
    }
  }
  hudOverlays.updateScaleRuler({ view: state.view, scaleId: state.scaleId });
  updateTacticalCompass();
  byId('location').textContent = state.view === 'solar'
    ? state.systemSpec ? `${state.systemSpec.name} · ${savedDisplayName ?? (selectedMoon ? `${selectedMoon.parentName} · ${selectedMoon.name}` : selectedSystemBody?.name ?? '恒星系')}` : (selectedMoon ? `${selectedMoon.parentName} · ${savedDisplayName ?? selectedMoon.name}` : (body ? `太阳系 · ${savedDisplayName ?? body.name}` : '太阳系'))
    : state.view === 'galaxy' ? SCALE_LABELS[state.scaleId] : labels[state.view];
  byId('seed-label').textContent = state.seed;
  byId('mission-kicker').textContent = state.view === 'surface'
    ? (state.surfaceTarget?.procedural ? 'GENERATED SURFACE / 03' : `${String(state.surfaceTarget?.rawName ?? state.surfaceTarget?.id ?? 'SURFACE').toUpperCase()} EXPEDITION / 03`)
    : state.view === 'orbit' && state.surfaceTarget?.procedural
      ? 'GENERATED ORBIT / 04'
      : ({ galaxy: 'DEEP SPACE / 01', solar: state.systemSpec ? 'PROCEDURAL SYSTEM / 02' : 'LOCAL SYSTEM / 02', surface: 'SURFACE EXPEDITION / 03', orbit: 'ORBITAL FLIGHT / 04' })[state.view];
  byId('objective').textContent = state.message;
  byId('mission-meta').textContent = state.view === 'surface'
    ? `${state.surfaceTarget?.procedural ? '程序生成世界' : '科幻探索模拟地表'} · 非原始影像/地形 · 扫描与生态内容为模拟 · ${state.scanned ? '信号已发现' : '扫描待命'} · 记录 ${state.terminalLogged ? '1 / 1' : '0 / 1'} · 发现 ${state.discoveredIds.size} · 击破 ${state.kills} · ${ledger.persistent === false ? '本会话档案' : '本地档案'}`
    : state.view === 'orbit' ? `游戏航行/战斗模拟 · ${state.surfaceTarget?.procedural ? '程序生成世界 · ' : ''}高度 ${Math.round(state.player.altitude)} km · 油门 ${Math.round(state.player.throttle)}% · 速度 ${Math.round(state.player.flightSpeed)} · ${state.player.camera === 'first' ? '座舱视角' : '追尾视角'}`
    : state.view === 'galaxy' ? (SCALE_PHYSICS_META[state.scaleId] ?? '大尺度结构为教学示意 · 位置不代表实测测绘')
      : state.view === 'solar'
        ? state.systemSpec
          ? '程序生成恒星系 · 恒星质光与温湿生态为游戏化随机示意'
          : state.orbitMode === 'au'
            ? '观测：JPL Table 1 J2000 历元近似当前行星黄经、半长轴 AU 比例与真实自转轴倾角 · 天体尺寸与动画速度示意'
            : '观测：JPL Table 1 J2000 历元近似当前行星黄经、半长轴参考值与真实自转轴倾角 · 可读轨道与天体尺寸示意'
        : '程序生成的宇宙 · 教学示意';
  const enterSystemButton = byId('enter-system');
  enterSystemButton.hidden = state.view !== 'galaxy' || ![5, 6].includes(state.scaleId) || !state.selectedSystemId;
  if (state.selectedSystemId) {
    const star = galaxy.find(entry => entry.id === state.selectedSystemId);
    const name = star?.name ?? LOCAL_STAR_NAMES.get(state.selectedSystemId) ?? state.selectedSystemId;
    enterSystemButton.textContent = state.selectedSystemId === 'sol' ? '进入太阳系 · Sol' : `进入恒星系 · ${name}`;
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
  }
  for (const button of document.querySelectorAll('[data-scale]')) button.setAttribute('aria-pressed', String(Number(button.dataset.scale) === state.scaleId));
  const branchesEl = byId('star-system-branches');
  if (branchesEl) {
    const showBranches = state.view === 'solar' && (state.scaleId === 7 || state.scaleId === 8);
    branchesEl.hidden = !showBranches;
    branchesEl.style.display = showBranches ? 'flex' : 'none';
    const activeBranch = state.scaleId === 8 && !state.systemSpec ? 'sol' : (state.systemSpec?.id ?? '');
    for (const btn of branchesEl.querySelectorAll('[data-system-branch]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.systemBranch === activeBranch));
    }
  }
  if (window.innerWidth <= 700 || window.innerHeight <= 520) {
    const scaleLadder = $('.scale-ladder');
    const activeScale = scaleLadder?.querySelector('[data-scale][aria-pressed="true"]');
    if (scaleLadder && activeScale) {
      const ladderRect = scaleLadder.getBoundingClientRect();
      const activeRect = activeScale.getBoundingClientRect();
      const maxScroll = Math.max(0, scaleLadder.scrollWidth - scaleLadder.clientWidth);
      const visibleTarget = clamp(
        scaleLadder.scrollLeft + activeRect.left - ladderRect.left - (scaleLadder.clientWidth - activeRect.width) / 2,
        0,
        maxScroll,
      );
      if (Math.abs(visibleTarget - scaleLadder.scrollLeft) > 2) scaleLadder.scrollTo({ left: visibleTarget, behavior: 'auto' });
    }
  }
  for (const button of document.querySelectorAll('[data-orbit-mode]')) button.setAttribute('aria-pressed', String(button.dataset.orbitMode === state.orbitMode));
  for (const button of document.querySelectorAll('[data-body-scale]')) button.setAttribute('aria-pressed', String(button.dataset.bodyScale === state.bodyScaleMode));
  for (const button of document.querySelectorAll('[data-time-scale]')) button.setAttribute('aria-pressed', String(Math.abs(Number(button.dataset.timeScale) - state.timeScale) < 0.05));
  for (const el of document.querySelectorAll('.catalog-panel .orbit-mode')) el.hidden = Boolean(state.systemSpec);
  $('.catalog-panel').hidden = state.view !== 'solar' || !state.catalogOpen;
  const catalogToggle = $('[data-action="open-catalog"]');
  catalogToggle.hidden = state.view !== 'solar' || state.catalogOpen;
  catalogToggle.setAttribute('aria-expanded', String(state.catalogOpen));
  const cleanToggle = $('[data-action="toggle-clean-view"]');
  if (cleanToggle) {
    cleanToggle.hidden = state.view !== 'solar';
    cleanToggle.setAttribute('aria-pressed', String(Boolean(state.cleanView)));
    cleanToggle.textContent = state.cleanView ? '退出空镜' : '纯享空镜';
  }
  $('#archive-panel').hidden = !state.archiveOpen;
  $('.mission-panel').hidden = state.gravityEnabled;
  $('#gravity-panel').hidden = !state.gravityEnabled;
  $('#gravity-scene').classList.toggle('active', state.gravityEnabled);
  const gravityButton = $('[data-action="gravity"]');
  gravityButton?.setAttribute('aria-pressed', String(state.gravityEnabled));
  gravityButton?.classList.toggle('active', state.gravityEnabled);
  if (state.gravityEnabled) ensureGravityView();
  else gravityView?.setEnabled(false);
  gravityView?.setSource(state.gravitySource);
  $('#gravity-source').textContent = ['双黑洞并合', '双中子星并合', '黑洞 / 中子星'][state.gravitySource];
  $('#overlay').hidden = true;
  byId('settings-overlay').hidden = !state.paused || state.helpOpen;
  byId('help-overlay').hidden = !state.helpOpen;
  byId('crosshair').classList.toggle('active', (state.view === 'surface' && !state.player.flying) || state.view === 'orbit');
  byId('crosshair').classList.toggle('aiming', state.aiming);
  const surfaceNavBtn = $('.view-switcher button[data-view="surface"]');
  if (surfaceNavBtn) {
    const navTarget = state.surfaceTarget ?? selectedMoonEntry() ?? state.currentPlanetSpec ?? selectedBody();
    surfaceNavBtn.textContent = navTarget ? `${worldDisplayName(navTarget)}地表` : '行星地表';
  }
  updateStatusHUD();
  const show = action => {
    const button = $(`[data-action="${action}"]`);
    if (button) button.hidden = !({
      scan: state.view === 'surface' && !state.player.flying,
      interact: state.view === 'surface' && !state.player.flying,
      board: state.view === 'surface' && !state.player.flying,
      launch: state.view === 'surface' && state.player.flying,
      return: state.view === 'orbit',
      camera: state.view === 'surface' || state.view === 'orbit'
    })[action];
  };
  ['scan', 'interact', 'board', 'launch', 'return', 'camera'].forEach(show);
  $('.status-group').hidden = state.view === 'galaxy' || state.view === 'solar';
  document.querySelectorAll('[data-touch="board"]').forEach(button => { button.hidden = state.view !== 'surface' || state.player.flying; });
  document.querySelectorAll('[data-touch="launch"]').forEach(button => { button.hidden = state.view !== 'surface' || !state.player.flying; });
  document.querySelectorAll('[data-touch="return-ground"]').forEach(button => { button.hidden = state.view !== 'surface' || !state.player.flying; });
  document.querySelectorAll('[data-touch="return-orbit"]').forEach(button => { button.hidden = state.view !== 'orbit'; });
  document.querySelectorAll('[data-touch="camera"]').forEach(button => { button.hidden = !['surface', 'orbit'].includes(state.view); });
  document.querySelectorAll('[data-touch="reload"]').forEach(button => { button.hidden = state.view !== 'surface' || state.player.flying; });
  $('.controls-hint').textContent = state.view === 'surface'
    ? state.player.flying ? 'W/S 油门 · Space 升空 · X 返回地面 · H 键位' : 'WASD 移动 · Q 扫描 · F/左键 射击 · R 装填 · B 炮塔 · H 完整键位'
      : state.view === 'orbit' ? 'W/S 油门 · Shift 加力 · Space 脉冲炮 · H 完整键位'
        : state.view === 'galaxy' ? '拖动旋转 · 滚轮缩放 · 单击聚焦 · H 快捷键'
          : '拖动视角 · 滚轮缩放 · 点击行星详情 · H 快捷键';
  renderPlanetList();
  renderSelectedDetails();
  frameFault = null;
  scene.setState({ ...state, galaxy });
  requestAppFrame();
  const enter = $('[data-action="enter-surface"]');
  const landTarget = resolveLandingTarget();
  if (enter) {
    enter.disabled = !landTarget;
    enter.textContent = landTarget ? `登陆 ${worldDisplayName(landTarget)}` : '选择天体登陆';
  }
}

function updateTacticalCompass() {
  const active = state.view === 'surface' || state.view === 'orbit';
  const items = state.view === 'surface'
    ? state.markers.filter(m => m.active !== false && ['sentinel', 'terminal', 'ship', 'crystal'].includes(m.type))
    : (encounters?.snapshot('orbit')?.targets ?? []).filter(t => t.active).map(t => ({ ...t, type: 'sentinel' }));
  compass.update({
    active,
    yaw: state.player.yaw ?? 0,
    playerX: state.player.x ?? 0,
    playerZ: state.player.z ?? 0,
    items,
    isOrbit: state.view === 'orbit',
  });
}

function updateContextualTouchButtons() {
  if (state.view !== 'surface') return;
  const nearInteractable = !state.player.flying && state.markers.some(m =>
    m.active !== false && ['terminal', 'crystal', 'crew', 'poi', 'flora', 'fauna'].includes(m.type)
    && Math.hypot((m.x ?? 0) - state.player.x, (m.z ?? 0) - state.player.z) < 11
  );
  const ship = findMarker('ship');
  const nearShip = !state.player.flying && Boolean(ship)
    && Math.hypot((ship.x ?? 0) - state.player.x, (ship.z ?? 0) - state.player.z) < 14;
  document.querySelectorAll('[data-touch="interact"]').forEach(btn => { btn.hidden = !nearInteractable; });
  document.querySelectorAll('[data-touch="board"]').forEach(btn => { btn.hidden = !nearShip; });
}

function showCrosshairFeed(text, kind = 'miss') {
  const el = byId('crosshair-feed');
  if (!el) return;
  el.textContent = text;
  el.className = `crosshair-feed ${kind}`;
  el.hidden = false;
  window.clearTimeout(crosshairFeedTimer);
  crosshairFeedTimer = window.setTimeout(() => { el.hidden = true; }, 680);
}

function updateStatusHUD() {
  byId('health-value').textContent = Math.round(state.health);
  byId('oxygen-value').textContent = Math.round(state.oxygen);
  byId('ammo-value').textContent = `${state.ammo} / ${state.reserve}${state.reloading > 0 ? ' · 装填' : ''}`;
  byId('health-bar').style.width = `${clamp(state.health, 0, 100)}%`;
  byId('oxygen-bar').style.width = `${clamp(state.oxygen, 0, 100)}%`;
  byId('ammo-bar').style.width = `${clamp(state.ammo / 24 * 100, 0, 100)}%`;
  $('[data-meter="ammo"]').classList.toggle('low', state.ammo <= 5);
  $('[data-meter="ammo"]').classList.toggle('reloading', state.reloading > 0);
  document.querySelectorAll('[data-touch="reload"]').forEach(button => button.setAttribute('aria-pressed', String(state.reloading > 0)));
  const shieldAlert = byId('shield-alert');
  if (shieldAlert) {
    shieldAlert.hidden = !(state.shieldRecovering > 0);
    if (state.shieldRecovering > 0) {
      shieldAlert.textContent = `护盾过载 · 紧急生命维持重启 (${state.shieldRecovering.toFixed(1)}s)`;
    }
  }
  updateTacticalCompass();
  updateContextualTouchButtons();
}

function toast(text, kind = 'info') {
  const element = byId('toast');
  element.textContent = text;
  element.dataset.kind = kind;
  element.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { element.hidden = true; }, 2300);
}

function findMarker(type) {
  return state.markers.find(marker => marker.type === type && marker.active);
}

function revealSignal() {
  if (state.view !== 'surface' || state.paused || state.player.flying) return;
  state.scanned = true;
  audio.play('scan');
  scene.triggerScanPulse(state.player.x, state.player.z);
  const terminal = findMarker('terminal');
  if (terminal) terminal.discovered = true;
  const recorded = recordDiscovery(`${archiveTargetId()}:signal`, 'signal', '测绘信号', {
    planet: state.currentPlanetSpec?.id ?? state.selectedPlanet,
    seed: state.seed,
    ...(state.surfaceTarget?.procedural ? { source: 'procedural-generated-illustration' } : {}),
  });
  state.message = `${state.surfaceTarget?.name ?? '火星'} · 扫描发现测绘信号。沿地形前往中继终端。`;
  toast(recorded ? '测绘信号已标出' : '扫描完成 · 档案暂不可写', recorded ? 'success' : 'warning');
  updateInterface();
}

function interact() {
  if (state.view !== 'surface' || state.player.flying || state.paused) return;
  const p = state.player;
  const distance = (marker) => Math.hypot(marker.x - p.x, marker.z - p.z);
  const forward = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
  const facing = marker => {
    const length = Math.max(0.001, distance(marker));
    const dot = (forward.x * (marker.x - p.x) + forward.z * (marker.z - p.z)) / length;
    return dot > 0.38;
  };
  const crew = state.markers.filter(marker => marker.type === 'crew' && marker.active)
    .filter(marker => distance(marker) < 10 && facing(marker))
    .sort((a, b) => distance(a) - distance(b))[0];
  if (crew) {
    audio.play('interact');
    const supplyCrew = crew.id === 'quartermaster' || crew.id.endsWith(':navigator');
    if (supplyCrew && state.ammo < 24 && state.reserve > 0 && !state.crewSupplyUsed) {
      const added = Math.min(24 - state.ammo, 48, state.reserve);
      state.reserve -= added;
      state.ammo += added;
      state.crewSupplyUsed = true;
      state.message = `补给完成 · +${added} 发（本次远征限一次）`;
      toast(`补给 +${added}`, 'success');
    } else if (!state.crewTalkedIds.has(crew.id)) {
      state.crewTalkedIds.add(crew.id);
      state.message = crew.id === 'cartographer' ? '测绘员：扫描后到中继终端完成记录。'
        : supplyCrew ? '导航员：我可以提供一次补给。' : '队员：中继终端已在地图上标出。';
      toast('队友回应了你', 'success');
    } else {
      toast(state.crewSupplyUsed && supplyCrew ? '本次远征已使用补给' : '队友：保持警惕，附近还有目标。');
    }
    updateInterface();
    return;
  }
  const terminal = findMarker('terminal');
  if (terminal && distance(terminal) < 9 && facing(terminal)) {
    audio.play('interact');
    if (!state.scanned) {
      toast('先按 Q 扫描以发现中继信号', 'warning');
    } else if (!state.terminalLogged) {
      const targetId = `${archiveTargetId()}:survey-relay`;
      state.terminalLogged = recordDiscovery(targetId, 'survey', '中继站测绘记录', {
        planet: state.currentPlanetSpec?.id ?? state.selectedPlanet,
        seed: state.seed,
        ...(state.surfaceTarget?.procedural ? { source: 'procedural-generated-illustration' } : {}),
      });
      if (!state.terminalLogged) {
        toast('档案保存失败，请检查本地存储后重试', 'warning');
        return;
      }
      const sessionOnly = ledger.persistent === false;
      const storageScope = sessionOnly ? '仅保存在本会话，刷新后会丢失' : '已保存到本地档案';
      state.message = `中继记录${storageScope}。返回登陆器并按 X 登舰。`;
      toast(sessionOnly ? '测绘记录仅保存在本会话，刷新后会丢失' : '测绘记录已保存到本地档案', 'success');
      updateInterface();
    } else toast(ledger.persistent === false ? '中继记录仅保存在本会话，刷新后会丢失' : '中继记录已保存在本地档案', 'info');
    return;
  }
  const crystal = state.markers.filter(marker => marker.type === 'crystal' && marker.active !== false)
    .filter(marker => distance(marker) < 10 && facing(marker)).sort((a, b) => distance(a) - distance(b))[0];
  if (crystal) {
    const terrainSeed = state.surfaceTarget?.seed ?? state.seed;
    const py = terrainHeight(p.x, p.z, terrainSeed) + 1.2 + (p.jetpackHeight ?? 0);
    const cy = terrainHeight(crystal.x, crystal.z, terrainSeed) + 0.8;
    scene.triggerShotVFX({
      origin: { x: p.x, y: py, z: p.z },
      endPoint: { x: crystal.x, y: cy, z: crystal.z },
      hit: true,
      destroyed: true,
      arena: 'surface',
    });
    crystal.active = false;
    audio.play('collect');
    if (crystal.resource === 'sodium') {
      state.health = Math.min(100, state.health + 35);
      state.oxygen = Math.min(100, state.oxygen + 35);
      ledger.collect('sodium', 2);
      state.inventory = { ...ledger.snapshot().inventory };
      state.message = '开采钠金晶簇 · 护盾生命 +35，维生推进 +35，钠金 +2。';
      toast('采矿成功 · 钠金晶（生命/推进充能）', 'success');
    } else if (crystal.resource === 'carbon') {
      state.ammo = Math.min(24, state.ammo + 12);
      state.reserve += 24;
      ledger.collect('carbon', 2);
      state.inventory = { ...ledger.snapshot().inventory };
      state.message = '开采浓缩碳晶簇 · 多用途工具弹药 +12，备用电容 +24，碳 +2。';
      toast('采矿成功 · 浓缩碳（弹药充能）', 'success');
    } else {
      ledger.collect('chromatic', 4);
      state.inventory = { ...ledger.snapshot().inventory };
      state.message = '开采二氢蓝晶簇 · 染色晶核 +4 已入库。';
      toast('采矿成功 · 二氢蓝晶（染色晶核 +4）', 'success');
    }
    updateInterface();
    return;
  }
  const sample = state.markers.filter(marker => ['poi', 'flora', 'fauna'].includes(marker.type) && marker.active !== false && !marker.discovered)
    .filter(marker => distance(marker) < 9 && facing(marker)).sort((a, b) => distance(a) - distance(b))[0];
  if (sample) {
    const alreadyRecorded = state.discoveredIds.has(sample.id)
      || ledger.snapshot().discoveries.some(item => item.id === sample.id);
    if (alreadyRecorded) {
      state.discoveredIds.add(sample.id);
      sample.discovered = true;
      sample.active = false;
      toast(`${sample.name ?? '目标'} 已记录`, 'info');
      updateInterface();
      return;
    }
    const discoveryContext = {
      planet: state.surfaceTarget?.id,
      seed: state.surfaceTarget?.seed,
      ...(sample.source === 'procedural-generated-illustration' && state.surfaceTarget?.procedural
        ? { source: 'procedural-generated-illustration' }
        : {}),
    };
    if (!recordDiscovery(sample.id, sample.type, sample.name ?? sample.type, discoveryContext)) {
      toast('本地档案暂不可写，请检查浏览器存储', 'warning');
      return;
    }
    const resource = RESOURCE_KEYS.includes(sample.reward) ? sample.reward : null;
    const amount = resource ? ledger.collect(resource, 3) : 0;
    audio.play('collect');
    state.inventory = { ...ledger.snapshot().inventory };
    sample.discovered = true;
    sample.active = false;
    state.message = amount > 0 ? `发现 ${sample.name} · 收集 ${resource} +${amount}` : `发现 ${sample.name}`;
    toast(state.message, 'success');
    updateInterface();
    return;
  }
  const ship = findMarker('ship');
  if (ship && distance(ship) < 12 && facing(ship)) boardShip();
  else toast('面前没有可交互目标');
}

function boardShip() {
  if (state.view !== 'surface' || state.player.flying || state.paused) return false;
  const ship = findMarker('ship');
  if (!ship || Math.hypot(state.player.x - ship.x, state.player.z - ship.z) > 12) {
    toast('靠近登陆器后再登舰', 'warning');
    return false;
  }
  state.player.flying = true;
  state.player.altitude = 3;
  state.player.flightSpeed = 0;
  state.player.throttle = 0;
  state.message = '登陆器已接管。按住 Space 或使用触屏升空控制穿过云层。';
  toast('已登舰 · 起飞控制接管', 'success');
  updateInterface();
  return true;
}

function launch() {
  if (state.view !== 'surface' || state.paused) return;
  if (!state.player.flying && !boardShip()) return;
  state.player.throttle = Math.min(100, state.player.throttle + 20);
  state.player.flightSpeed = Math.min(140, state.player.flightSpeed + 15);
  state.player.altitude = Math.min(132, state.player.altitude + 24);
  if (state.player.altitude >= 120) {
    enterOrbitMode();
    toast('进入轨道 · 驾驶控制已开放', 'success');
  } else {
    const h = state.player.altitude;
    state.message = h < 32 ? `低空爬升 · 高度 ${Math.round(h)} km` : h < 65 ? `穿越云层 · 高度 ${Math.round(h)} km` : h < 96 ? `越过云顶 · 高度 ${Math.round(h)} km` : `高空爬升 · 高度 ${Math.round(h)} km`;
  }
  updateInterface();
}

function returnToObservation() {
  if (state.view === 'orbit') {
    const context = state.orbitReturnContext ?? { systemSpec: null, selectedSystemId: 'sol', selectedSystemPlanet: null, selectedMoon: null, currentPlanetSpec: null, selectedPlanet: 'mars' };
    state.view = 'solar';
    state.scaleId = context.systemSpec ? 7 : 8;
    state.systemSpec = context.systemSpec;
    state.selectedSystemId = context.selectedSystemId;
    state.selectedSystemPlanet = context.selectedSystemPlanet;
    state.selectedMoon = context.selectedMoon;
    state.currentPlanetSpec = context.currentPlanetSpec;
    state.selectedPlanet = context.selectedPlanet;
    state.player.flying = false;
    state.player.altitude = 0;
    state.player.flightSpeed = 0;
    state.player.throttle = 0;
    state.orbitReturnContext = null;
    state.catalogOpen = true;
    state.message = `已返回 ${state.currentPlanetSpec?.name ?? selectedBody()?.name ?? '行星'} 轨道观测。`;
    toast('已返回行星轨道观测', 'success');
    renderPlanetList();
    updateInterface();
  } else if (state.view === 'surface' && state.player.flying) {
    state.player.flying = false;
    state.player.altitude = 0;
    state.player.throttle = 0;
    state.message = '登陆器已停靠，继续地表远征。';
    updateInterface();
  }
}

let crosshairPulseTimer = 0;
function pulseCrosshair(cls) {
  const el = byId('crosshair');
  if (!el) return;
  el.classList.remove('hit', 'kill');
  void el.offsetWidth;
  el.classList.add(cls);
  window.clearTimeout(crosshairPulseTimer);
  crosshairPulseTimer = window.setTimeout(() => el.classList.remove('hit', 'kill'), 240);
}

function shoot({ touch = false, quick = false } = {}) {
  if (state.paused) return;
  const isOrbit = state.view === 'orbit';
  if (!isOrbit && state.reloading > 0) return;
  if (!isOrbit && (state.view !== 'surface' || state.player.flying)) return;
  if (!isOrbit && state.ammo <= 0) {
    toast('电容耗尽，按 R 装填', 'warning');
    return;
  }
  if (!encounters) {
    ensureEncounterModel(isOrbit ? 'orbit' : 'surface').catch(() => {});
    toast('战斗模块载入中…');
    return;
  }
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;
  const ray = isOrbit ? scene.getOrbitRay(centerX, centerY) : scene.getSurfaceRay(centerX, centerY);
  if (!ray) { toast('瞄准器尚未就绪', 'warning'); return; }
  const isCrit = !isOrbit && state.aiming;
  const dmg = isOrbit ? 36 : (isCrit ? 46 : 34);
  const maxRange = isOrbit ? 340 : 82;
  const result = encounters.fire({
    arena: isOrbit ? 'orbit' : 'surface',
    origin: ray.origin,
    direction: ray.direction,
    damage: dmg,
    range: maxRange,
    blocked: isOrbit ? undefined : ({ distance: hitDistance }) => ray.terrainDistance !== null && ray.terrainDistance + 0.06 < hitDistance,
  });
  if (result.reason === 'cooldown') return;
  if (!isOrbit) state.ammo--;

  const beamDist = result.hit ? result.distance
    : (!isOrbit && ray.terrainDistance !== null ? Math.min(ray.terrainDistance, maxRange) : (isOrbit ? 220 : 65));
  const endPoint = {
    x: ray.origin.x + ray.direction.x * beamDist,
    y: ray.origin.y + ray.direction.y * beamDist,
    z: ray.origin.z + ray.direction.z * beamDist,
  };
  scene.triggerShotVFX({ origin: ray.origin, endPoint, hit: result.hit, destroyed: result.destroyed, arena: isOrbit ? 'orbit' : 'surface' });

  if (result.hit) {
    spawnDamagePop(endPoint.x, endPoint.y + 0.85, endPoint.z, isCrit ? `暴击 -${dmg}!` : `-${dmg}`, isCrit || result.destroyed);
    audio.play(result.destroyed ? 'destroy' : 'hit');
    pulseCrosshair(result.destroyed ? 'kill' : 'hit');
    if (isOrbit) {
      const snap = encounters.snapshot('orbit');
      if (snap) scene.syncOrbitTargets(snap.targets);
      if (result.destroyed) {
        state.kills++;
        const remaining = snap ? snap.targets.filter(t => t.active).length : 0;
        state.message = remaining > 0 ? `轨道截击机已击毁 · 剩余威胁 ${remaining}` : '轨道空域已肃清！可自由巡航或按 X 返回观测。';
        showCrosshairFeed(`目标击毁 +${result.reward}`, 'kill');
      } else showCrosshairFeed(`命中 ${result.healthRemaining}%`, 'hit');
    } else {
      const target = state.markers.find(marker => marker.id === result.enemyId);
      if (target) target.health = result.healthRemaining;
      if (result.destroyed) {
        if (target) { target.active = false; target.discovered = true; }
        state.kills++;
        const remaining = state.markers.filter(m => m.type === 'sentinel' && m.active !== false).length;
        if (remaining === 0) {
          ledger.collect('chromatic', 3);
          ledger.collect('ferrite', 5);
          state.inventory = { ...ledger.snapshot().inventory };
          state.message = '当前波次哨兵已全数肃清！获得战利品（染色晶核 +3 / 铁氧体 +5），按 N 可呼叫下一波。';
          showCrosshairFeed('波次肃清', 'kill');
          toast('波次肃清 · 染色晶核 +3 · 铁氧体 +5（按 N 下一波）', 'success');
        } else {
          state.message = `哨兵已失效 · 剩余敌方目标 ${remaining}。`;
          showCrosshairFeed(`击毁 +${result.reward}`, 'kill');
        }
      } else showCrosshairFeed(`命中 ${result.healthRemaining}%`, 'hit');
    }
  } else {
    audio.play('laser');
    if (!isOrbit) showCrosshairFeed(result.reason === 'occluded' ? '地形遮挡' : '未命中', 'miss');
  }
  updateInterface();
}

function reload() {
  if (state.paused || state.view !== 'surface' || state.player.flying || state.reloading || state.ammo >= 24 || state.reserve <= 0) return;
  state.reloading = RELOAD_DURATION;
  updateStatusHUD();
  toast('电容更换中…');
  requestAppFrame();
}

function toggleCamera() {
  if (state.view !== 'surface' && state.view !== 'orbit') return;
  state.player.camera = state.player.camera === 'first' ? 'third' : 'first';
  toast(state.player.camera === 'first'
    ? (navigator.maxTouchPoints ? '第一人称视角' : '第一人称视角 · 点击画面锁定鼠标，Esc 退出')
    : '第三人称视角');
  updateInterface();
}

function triggerEmpShockwave() {
  if (state.view !== 'surface' || state.player.flying || state.paused) return;
  const nowMs = performance.now();
  if (nowMs - (state.lastEmpTime ?? 0) < 7000) {
    const left = Math.ceil((7000 - (nowMs - state.lastEmpTime)) / 1000);
    toast(`电磁脉冲震波充能中 · 剩余 ${left}s`, 'warning');
    return;
  }
  state.lastEmpTime = nowMs;
  scene.triggerScanPulse(state.player.x, state.player.z);
  audio.play('scan');
  state.health = Math.min(100, state.health + 18);
  const terrainSeed = state.surfaceTarget?.seed ?? state.seed;
  let hitCount = 0;
  for (const m of state.markers) {
    if (m.type !== 'sentinel' || m.active === false) continue;
    const dx = m.x - state.player.x;
    const dz = m.z - state.player.z;
    const d = Math.hypot(dx, dz);
    if (d <= 22) {
      hitCount++;
      m.health = Math.max(0, (m.health ?? 80) - 45);
      const my = terrainHeight(m.x, m.z, terrainSeed) + 1.8;
      spawnDamagePop(m.x, my, m.z, 'EMP -45!', true);
      if (d > 0.2) {
        m.x = clamp(m.x + (dx / d) * 5.5, -140, 140);
        m.z = clamp(m.z + (dz / d) * 5.5, -140, 140);
      }
      if (m.health <= 0) {
        m.active = false;
        m.discovered = true;
        state.kills++;
      }
    }
  }
  if (encounters) encounters.replaceTargets('surface', surfaceEncounterSpecs());
  toast(hitCount ? `EMP 电磁震波命中 ${hitCount} 台敌机 · 护盾 +18` : 'EMP 电磁震波已释放 · 护盾 +18', 'success');
  updateInterface();
}

function deployTurret() {
  if (state.view !== 'surface' || state.player.flying || state.paused) return;
  const fwdX = -Math.sin(state.player.yaw);
  const fwdZ = -Math.cos(state.player.yaw);
  const rightX = Math.cos(state.player.yaw);
  const rightZ = -Math.sin(state.player.yaw);
  // 放置在玩家右前方，避免遮挡第三人称准星视线
  const fx = state.player.x + fwdX * 2.6 + rightX * 2.3;
  const fz = state.player.z + fwdZ * 2.6 + rightZ * 2.3;
  const count = scene.deployTurret(fx, fz);
  audio.play('interact');
  toast(`已部署自动防御脉冲炮塔（当前 ${count}/3 座）`, 'success');
}

function orbitalStrike() {
  if (state.view !== 'surface' || state.player.flying || state.paused) return;
  const nowMs = performance.now();
  if (nowMs - (state.lastOrbitalStrike ?? 0) < 10000) {
    const left = Math.ceil((10000 - (nowMs - state.lastOrbitalStrike)) / 1000);
    toast(`轨道离子打击充能中 · 剩余 ${left}s`, 'warning');
    return;
  }
  state.lastOrbitalStrike = nowMs;
  const sx = state.player.x - Math.sin(state.player.yaw) * 22;
  const sz = state.player.z - Math.cos(state.player.yaw) * 22;
  const blast = scene.triggerOrbitalStrike(sx, sz);
  audio.play('orbital_strike');
  let hits = 0;
  if (blast) {
    for (const m of state.markers) {
      if (m.type !== 'sentinel' || m.active === false) continue;
      if (Math.hypot(m.x - blast.x, m.z - blast.z) <= blast.radius) {
        m.health = 0;
        m.active = false;
        m.discovered = true;
        state.kills++;
        hits++;
      }
    }
    if (encounters) encounters.replaceTargets('surface', surfaceEncounterSpecs());
  }
  toast(hits ? `轨道天基离子打击命中 · 摧毁 ${hits} 个敌方目标！` : '轨道天基离子打击已降落', 'success');
  updateInterface();
}

function spawnNextWave() {
  if (state.view !== 'surface' || state.player.flying || state.paused) return;
  state.wave = (state.wave ?? 1) + 1;
  for (const m of state.markers) {
    if (m.type === 'sentinel') {
      m.active = true;
      m.health = m.kind === 'heavy' ? 100 + state.wave * 20 : 65 + state.wave * 10;
    }
  }
  if (encounters) encounters.replaceTargets('surface', surfaceEncounterSpecs());
  audio.play('scan');
  toast(`第 ${state.wave} 波敌方编队已空投至前哨外围！`, 'warning');
  updateInterface();
}

function setPaused(paused) {
  if (state.paused === paused) return;
  state.paused = paused;
  if (!paused) state.helpOpen = false;
  held.clear();
  pointer = null;
  touchPointers.clear();
  firingPointer = false;
  state.aiming = false;
  previousFrame = 0;
  updateInterface();
  requestAppFrame();
}

function performAction(action) {
  switch (action) {
    case 'gravity': state.gravityEnabled = !state.gravityEnabled; updateInterface(); break;
    case 'gravity-next': state.gravitySource = (state.gravitySource + 1) % 3; updateInterface(); break;
    case 'archive': state.archiveOpen = !state.archiveOpen; updateInterface(); if (state.archiveOpen) renderArchive(); break;
    case 'archive-upload': { const count = ledger.upload(); state.ledgerVisits = ledger.snapshot().visited; renderArchive(); toast(count ? ledger.persistent === false ? `${count} 项发现仅在本会话标记为本地归档，刷新后会丢失` : `${count} 项发现已标记为本地归档` : '没有待归档发现', count ? 'success' : 'info'); break; }
    case 'rename-target': { const name = $('#rename-input').value.trim(); if (name && ledger.rename(archiveTargetId(), name)) { renderArchive(); updateInterface(); toast(ledger.persistent === false ? '名称仅保存在本会话' : '名称已保存到本地档案', 'success'); } else toast('名称不能为空或无法保存', 'warning'); break; }
    case 'enter-system': if (state.view === 'galaxy' && state.selectedSystemId) openStarSystem(state.selectedSystemId); break;
    case 'enter-surface': {
      const target = resolveLandingTarget();
      if (target) enterSurface(target);
      else toast('请先选择一颗行星或卫星', 'warning');
      break;
    }
    case 'scan': revealSignal(); break;
    case 'interact': interact(); break;
    case 'board': boardShip(); break;
    case 'launch': launch(); break;
    case 'return': returnToObservation(); break;
    case 'camera': toggleCamera(); break;
    case 'close-catalog': state.catalogOpen = false; updateInterface(); break;
    case 'open-catalog': state.catalogOpen = true; updateInterface(); break;
    case 'toggle-clean-view': state.cleanView = !state.cleanView; updateInterface(); break;
    case 'toggle-hud': state.hudHidden = !state.hudHidden; updateInterface(); break;
    case 'sound': {
      const enabled = !state.sound;
      state.sound = audio.setEnabled(enabled);
      const button = $('[data-action="sound"]');
      button.setAttribute('aria-pressed', String(state.sound));
      button.textContent = state.sound ? '声音 · 开' : '声音 · 关';
      if (state.sound) audio.play('ui');
      else if (enabled) toast('当前浏览器无法启用音效', 'warning');
      break;
    }
    case 'toggle-scales': state.scalesOpen = !state.scalesOpen; updateInterface(); break;
    case 'toggle-mission': state.missionCollapsed = !state.missionCollapsed; updateInterface(); break;
    case 'settings': state.helpOpen = false; setPaused(!state.paused); break;
    case 'close-settings': setPaused(false); break;
    case 'help': state.helpOpen = !state.helpOpen; if (state.helpOpen) setPaused(true); else updateInterface(); break;
    case 'close-help': state.helpOpen = false; setPaused(false); break;
    case 'close-modal': setPaused(false); break;
  }
}

function updatePlayer(dt) {
  if (state.paused) return;
  if (state.view === 'surface') {
    if (state.player.flying) {
      const throttle = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
      state.player.throttle = clamp(state.player.throttle + throttle * dt * 45, 0, 100);
      if (held.has('Space')) state.player.altitude += dt * (18 + state.player.throttle * 0.24);
      if (held.has('KeyC')) state.player.altitude = Math.max(2, state.player.altitude - dt * 8);
      if (held.has('KeyA')) state.player.yaw += dt * 0.6;
      if (held.has('KeyD')) state.player.yaw -= dt * 0.6;
      if (state.player.altitude >= 120) {
        state.player.altitude = 132;
        enterOrbitMode();
        toast('进入轨道 · 驾驶控制已开放', 'success');
      }
    } else {
      let x = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      let z = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      const length = Math.hypot(x, z) || 1;
      x /= length; z /= length;
      const speed = (held.has('ShiftLeft') ? 8.5 : 4.8) * (state.player.jetpacking ? 1.35 : 1);
      const forwardX = -Math.sin(state.player.yaw), forwardZ = -Math.cos(state.player.yaw);
      const rightX = Math.cos(state.player.yaw), rightZ = -Math.sin(state.player.yaw);
      state.player.x += (rightX * x + forwardX * -z) * speed * dt;
      state.player.z += (rightZ * x + forwardZ * -z) * speed * dt;
      state.player.x = clamp(state.player.x, -320, 320);
      state.player.z = clamp(state.player.z, -320, 320);

      // 《无人深空》喷气背包物理：按住 Space 点燃腾空，松开平滑滑翔落地，落地自动充能
      state.player.jetpackHeight = state.player.jetpackHeight ?? 0;
      state.player.jetpackVel = state.player.jetpackVel ?? 0;
      const thrusting = held.has('Space') && state.oxygen > 2;
      state.player.jetpacking = thrusting;
      const gravScale = clamp(state.surfaceTarget?.gravityG ?? 0.9, 0.22, 1.4);
      const maxRise = gravScale < 0.45 ? 12.5 : 9.2;
      const maxCeil = gravScale < 0.45 ? 24 : 15;
      if (thrusting) {
        state.player.jetpackVel = Math.min(maxRise, state.player.jetpackVel + dt * 24);
        state.oxygen = Math.max(0, state.oxygen - dt * 13);
      } else {
        state.player.jetpackVel = Math.max(-12 * gravScale, state.player.jetpackVel - dt * 16 * gravScale);
      }
      state.player.jetpackHeight = clamp(state.player.jetpackHeight + state.player.jetpackVel * dt, 0, maxCeil);
      if (state.player.jetpackHeight === 0) {
        state.player.jetpackVel = 0;
        if (!thrusting && state.oxygen < 100) state.oxygen = Math.min(100, state.oxygen + dt * 16);
      }
      if (state.aiming) state.oxygen = Math.max(0, state.oxygen - dt * 0.2);
    }
  } else if (state.view === 'orbit') {
    const throttle = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
    const boosting = held.has('ShiftLeft') || held.has('ShiftRight');
    state.player.boosting = boosting;
    const maxSpeed = boosting ? 245 : 180;
    state.player.throttle = clamp(state.player.throttle + throttle * dt * 40 + (boosting ? dt * 32 : 0), 0, 100);
    state.player.flightSpeed = clamp(state.player.flightSpeed + throttle * dt * 9 + (boosting ? dt * 38 : 0), -180, maxSpeed);
    const turnInput = (held.has('KeyA') ? 1 : 0) - (held.has('KeyD') ? 1 : 0);
    if (held.has('KeyA')) state.player.yaw += dt * 0.85;
    if (held.has('KeyD')) state.player.yaw -= dt * 0.85;
    state.player.bank = clamp((state.player.bank ?? 0) * (1 - Math.min(1, dt * 6)) + turnInput * dt * 2.2, -0.42, 0.42);
    if (held.has('ArrowUp')) state.player.pitch = clamp(state.player.pitch + dt * 0.45, -1, 1);
    if (held.has('ArrowDown')) state.player.pitch = clamp(state.player.pitch - dt * 0.45, -1, 1);
    const cosPitch = Math.cos(state.player.pitch);
    state.player.x += -Math.sin(state.player.yaw) * cosPitch * state.player.flightSpeed * dt;
    state.player.orbitY += Math.sin(state.player.pitch) * state.player.flightSpeed * dt;
    state.player.z += -Math.cos(state.player.yaw) * cosPitch * state.player.flightSpeed * dt;
    state.player.y = state.player.orbitY;
  }
  if (state.reloading > 0) {
    state.reloading = Math.max(0, state.reloading - dt);
    if (state.reloading === 0) {
      const need = 24 - state.ammo;
      const amount = Math.min(need, state.reserve);
      state.ammo += amount;
      state.reserve -= amount;
      toast(`装填完成 · ${amount} 发`, 'success');
      updateInterface();
    }
  }
}

let enemyFireCooldown = 1.6;
let lastHitTime = 0;
let hitFlashTimer = 0;

function flashDamage() {
  const app = byId('app');
  if (!app) return;
  app.classList.remove('hit-flash');
  void app.offsetWidth;
  app.classList.add('hit-flash');
  window.clearTimeout(hitFlashTimer);
  hitFlashTimer = window.setTimeout(() => app.classList.remove('hit-flash'), 320);
}

function frame(now) {
  rafHandle = null;
  const dt = previousFrame ? Math.min(0.05, (now - previousFrame) / 1000) : 0;
  previousFrame = now;
  let cameraSettling = false;
  const animateGalaxy = state.view === 'galaxy' && state.scaleId === 5
    && !state.paused && !reducedMotion.matches && !document.hidden;
  const galaxySeconds = animateGalaxy && lastGalaxyMotionFrame !== null
    ? (now - lastGalaxyMotionFrame) / 1000 : 0;
  lastGalaxyMotionFrame = animateGalaxy ? now : null;
  try {
    if (!frameFault) {
      updatePlayer(dt);
      if (!state.paused && encounters) {
        encounters.update(dt);
        if (state.view === 'surface') {
          let nearestSentinel = null;
          let nearestDist = Infinity;
          for (let idx = 0; idx < state.markers.length; idx += 1) {
            const marker = state.markers[idx];
            if (marker.type !== 'sentinel' || marker.active === false) continue;
            if (marker.homeX === undefined) { marker.homeX = marker.x; marker.homeZ = marker.z; }
            const dx = state.player.x - marker.x;
            const dz = state.player.z - marker.z;
            const distToPlayer = Math.hypot(dx, dz);
            const isFast = marker.kind === 'interceptor';
            const speed = isFast ? 5.2 : 3.0;
            if (!state.player.flying && distToPlayer < 36) {
              const standoff = isFast ? 14 : 19;
              const radial = clamp((distToPlayer - standoff) * 0.28, -1, 1);
              const dir = idx % 2 === 0 ? 1 : -1;
              const nx = distToPlayer > 0.01 ? dx / distToPlayer : 1;
              const nz = distToPlayer > 0.01 ? dz / distToPlayer : 0;
              const tx = -nz * dir;
              const tz = nx * dir;
              marker.x = clamp(marker.x + (nx * radial + tx * 0.85) * speed * dt, -140, 140);
              marker.z = clamp(marker.z + (nz * radial + tz * 0.85) * speed * dt, -140, 140);
            } else {
              const patrolAngle = now * 0.00055 * (isFast ? 1.35 : 0.85) + idx * 2.1;
              const goalX = marker.homeX + Math.cos(patrolAngle) * 6;
              const goalZ = marker.homeZ + Math.sin(patrolAngle) * 6;
              marker.x += (goalX - marker.x) * Math.min(1, dt * 1.4);
              marker.z += (goalZ - marker.z) * Math.min(1, dt * 1.4);
            }
            const position = scene.getSurfaceMarkerPosition(marker.id);
            if (position) {
              encounters.setTargetPosition('surface', marker.id, position);
              const d = Math.hypot(position.x - state.player.x, position.z - state.player.z);
              if (d < nearestDist) { nearestDist = d; nearestSentinel = position; }
            }
          }
          // 哨兵警戒反击 AI：玩家步行靠近 34m 内且哨兵存活时周期性发射等离子光束
          if (!state.player.flying && nearestSentinel && nearestDist < 34) {
            enemyFireCooldown -= dt;
            if (enemyFireCooldown <= 0) {
              enemyFireCooldown = 2.15;
              const terrainSeed = state.surfaceTarget?.seed ?? state.seed;
              const py = terrainHeight(state.player.x, state.player.z, terrainSeed) + 1.25;
              const evading = held.has('KeyA') || held.has('KeyD') || held.has('ShiftLeft');
              const missBias = evading ? 1.35 : 0.25;
              const targetPos = {
                x: state.player.x + (Math.random() - 0.5) * missBias * 2,
                y: py,
                z: state.player.z + (Math.random() - 0.5) * missBias * 2,
              };
              scene.spawnEnemyShotVFX(nearestSentinel, targetPos);
              if (!evading || Math.random() < 0.32) {
                state.health = Math.max(0, state.health - 12);
                lastHitTime = now;
                flashDamage();
                audio.play('hit');
                if (state.health <= 0 && state.shieldRecovering <= 0) {
                  state.shieldRecovering = 2.6;
                  toast('护盾过载 · 紧急生命维持重启中', 'warning');
                }
              }
            }
          } else if (state.shieldRecovering <= 0 && state.health < 100 && now - lastHitTime > 5000) {
            state.health = Math.min(100, state.health + dt * 5);
          }
          if (state.shieldRecovering > 0) {
            state.shieldRecovering = Math.max(0, state.shieldRecovering - dt);
            state.health = Math.min(100, state.health + dt * 38);
            if (state.shieldRecovering === 0) toast('护盾已重新上线', 'success');
          }
        } else if (state.view === 'orbit') {
          const snap = encounters.snapshot('orbit');
          if (snap) {
            const t = now * 0.00055;
            let attacker = null;
            snap.targets.forEach((target, idx) => {
              if (!target.active) return;
              if (!attacker) attacker = target;
              const phase = t + idx * 1.7;
              const nx = target.x + Math.cos(phase) * dt * 5.2;
              const ny = target.y + Math.sin(phase * 1.3) * dt * 2.6;
              encounters.setTargetPosition('orbit', target.id, { x: nx, y: ny, z: target.z });
            });
            scene.syncOrbitTargets(encounters.snapshot('orbit').targets);
            if (attacker) {
              enemyFireCooldown -= dt;
              if (enemyFireCooldown <= 0) {
                enemyFireCooldown = 2.6;
                const shipPos = { x: state.player.x, y: state.player.orbitY, z: state.player.z };
                const evading = state.player.boosting || Math.abs(state.player.bank ?? 0) > 0.14;
                scene.spawnEnemyShotVFX(attacker, shipPos);
                if (!evading) {
                  state.health = Math.max(0, state.health - 9);
                  lastHitTime = now;
                  flashDamage();
                  audio.play('hit');
                  if (state.health <= 0 && state.shieldRecovering <= 0) {
                    state.shieldRecovering = 2.6;
                    toast('飞船偏导护盾过载 · 紧急重启中', 'warning');
                  }
                }
              }
            } else if (state.shieldRecovering <= 0 && state.health < 100 && now - lastHitTime > 5000) {
              state.health = Math.min(100, state.health + dt * 6);
            }
            if (state.shieldRecovering > 0) {
              state.shieldRecovering = Math.max(0, state.shieldRecovering - dt);
              state.health = Math.min(100, state.health + dt * 38);
            }
          }
        }
      }
      scene.setState({ ...state, galaxy, interactionActive: Boolean(pointer?.dragging || pointer?.pinch) });
      cameraSettling = scene.update(state.paused ? 0 : dt, { animateGalaxy, galaxySeconds });
      gravityView?.update(state.paused ? 0 : dt);
      if (!bootSplashDismissed) {
        bootSplashDismissed = true;
        byId('boot-splash')?.classList.add('ready');
      }
      for (let i = state.damagePops.length - 1; i >= 0; i -= 1) {
        state.damagePops[i].age += dt;
        if (state.damagePops[i].age >= state.damagePops[i].duration) state.damagePops.splice(i, 1);
      }
      const overlays = scene.getProjectedOverlays({
        ...state,
        orbitTargets: state.view === 'orbit' ? (encounters?.snapshot('orbit')?.targets ?? []) : [],
      });
      hudOverlays.updateLabels(overlays.labels);
      hudOverlays.updateTargetBrackets(overlays.brackets);
      hudOverlays.updateDamagePops(overlays.damagePops);
      if (['surface', 'orbit'].includes(state.view) && now - lastHudUpdate >= 100) {
        lastHudUpdate = now;
        updateStatusHUD();
        if (state.view === 'surface') byId('mission-meta').textContent = `${state.surfaceTarget?.name ?? '火星'} · ${state.surfaceTarget?.procedural ? '程序生成世界' : '科幻探索模拟地表'} · 非原始影像/地形 · 扫描与生态内容为模拟 · ${state.scanned ? '信号已发现' : '扫描待命'} · 记录 ${state.terminalLogged ? '1 / 1' : '0 / 1'} · 发现 ${state.discoveredIds.size} · 击破 ${state.kills} · ${ledger.persistent === false ? '本会话档案' : '本地档案'}`;
        else byId('mission-meta').textContent = `游戏航行/战斗模拟 · ${state.surfaceTarget?.procedural ? '程序生成世界 · ' : ''}高度 ${Math.round(state.player.altitude)} km · 油门 ${Math.round(state.player.throttle)}% · 速度 ${Math.round(state.player.flightSpeed)} · ${state.player.camera === 'first' ? '座舱视角' : '追尾视角'}`;
      }
    }
  } catch (error) {
    frameFault = error;
    const detail = error instanceof Error ? error.message : String(error);
    console.error('[Atlas Drift] frame stopped safely:', error);
    state.message = `三维场景暂停：${detail}。操作一次场景导航可重试。`;
    byId('objective').textContent = state.message;
  } finally {
    if (!frameFault && !state.paused && (state.view !== 'galaxy' || state.scaleId !== 5 || cameraSettling
      || state.gravityEnabled || held.size > 0 || state.reloading > 0)) requestAppFrame();
    else if (!frameFault && animateGalaxy && !galaxyMotionTimer) {
      galaxyMotionTimer = window.setTimeout(() => {
        galaxyMotionTimer = 0;
        if (!state.paused && !document.hidden && !reducedMotion.matches && state.view === 'galaxy' && state.scaleId === 5) requestAppFrame();
      }, 48);
    }
  }
}

reducedMotion.addEventListener('change', () => {
  lastGalaxyMotionFrame = null;
  requestAppFrame();
});
document.addEventListener('visibilitychange', () => {
  lastGalaxyMotionFrame = null;
  if (!document.hidden) requestAppFrame();
});

function requestAppFrame() {
  if (rafHandle !== null) return;
  rafHandle = requestAnimationFrame(frame);
}

const galaxySettingsForm = galaxySettings.querySelector('form');
const galaxySliders = [...galaxySettingsForm.querySelectorAll('input[type="range"]')];

function applyGalaxySettings() {
  const settings = {};
  for (const slider of galaxySliders) {
    const display = `${slider.value}%`;
    slider.setAttribute('aria-valuetext', display);
    slider.labels[0].querySelector('span').textContent = display;
    settings[slider.name] = slider.valueAsNumber / 100;
  }
  state.galaxyDisplay = settings;
  requestAppFrame();
}

galaxySettingsForm.addEventListener('input', applyGalaxySettings);
galaxySettingsForm.addEventListener('reset', event => {
  event.preventDefault();
  for (const slider of galaxySliders) slider.value = slider.defaultValue;
  applyGalaxySettings();
});
galaxySettings.addEventListener('keydown', event => {
  if (event.code !== 'Escape' || !galaxySettings.open) return;
  event.preventDefault();
  event.stopPropagation();
  galaxySettings.open = false;
  galaxySettings.querySelector('summary').focus();
});

document.addEventListener('click', event => {
  if (event.target.closest('.brand')) { event.preventDefault(); setScale(5); return; }
  const view = event.target.closest('[data-view]');
  if (view) { setView(view.dataset.view); return; }
  const scale = event.target.closest('[data-scale]');
  if (scale) { scale.blur(); setScale(scale.dataset.scale); return; }
  const branch = event.target.closest('[data-system-branch]');
  if (branch) { branch.blur(); openStarSystem(branch.dataset.systemBranch); return; }
  const planet = event.target.closest('[data-planet]');
  if (planet) { selectPlanet(planet.dataset.planet); return; }
  const systemPlanet = event.target.closest('[data-system-planet]');
  if (systemPlanet) { selectSystemPlanet(systemPlanet.dataset.systemPlanet); return; }
  const moon = event.target.closest('[data-moon]');
  if (moon) { selectMoon(moon.dataset.moon); return; }
  const orbitMode = event.target.closest('[data-orbit-mode]');
  if (orbitMode) { state.orbitMode = orbitMode.dataset.orbitMode; updateInterface(); return; }
  const bodyScale = event.target.closest('[data-body-scale]');
  if (bodyScale) { state.bodyScaleMode = bodyScale.dataset.bodyScale; updateInterface(); return; }
  const timeScale = event.target.closest('[data-time-scale]');
  if (timeScale) { state.timeScale = clamp(Number(timeScale.dataset.timeScale), 0, 8); updateInterface(); return; }
  const action = event.target.closest('[data-action]');
  if (action) performAction(action.dataset.action);
});

document.addEventListener('keydown', event => {
  const editing = event.target instanceof HTMLElement && Boolean(event.target.closest('input, textarea, select, [contenteditable="true"]'));
  if (editing) return;
  if (event.code === 'Escape' && pointerLocked) {
    event.preventDefault();
    document.exitPointerLock?.();
    setPaused(true);
    return;
  }
  if (event.target instanceof HTMLElement && event.target.closest('button, a')) {
    if (event.code === 'Escape') { event.preventDefault(); setPaused(!state.paused); return; }
    if (event.code === 'Enter' || event.code === 'Space' || event.code === 'Tab') return;
  }
  if (state.paused) {
    if (event.code === 'Escape' || event.code === 'Enter' || (event.code === 'KeyH' && state.helpOpen)) {
      event.preventDefault();
      state.helpOpen = false;
      setPaused(false);
    }
    return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  if (event.repeat && ['KeyE', 'KeyQ', 'KeyX', 'KeyV', 'KeyR', 'KeyC'].includes(event.code)) return;
  held.add(event.code);
  requestAppFrame();
  switch (event.code) {
    case 'Digit1': setView('galaxy'); break;
    case 'Digit2': setView('solar'); break;
    case 'Digit3': setView('surface'); break;
    case 'Digit4': setView('orbit'); break;
    case 'KeyQ': revealSignal(); break;
    case 'KeyE': interact(); break;
    case 'KeyX': state.view === 'orbit' || state.player.flying ? returnToObservation() : boardShip(); break;
    case 'KeyV': toggleCamera(); break;
    case 'KeyR': reload(); break;
    case 'KeyF': if (state.view === 'surface' || state.view === 'orbit') shoot({ quick: true }); break;
    case 'KeyC':
      if (state.view === 'solar') { state.cleanView = !state.cleanView; updateInterface(); }
      else if (!state.player.flying) triggerEmpShockwave();
      break;
    case 'KeyB': deployTurret(); break;
    case 'KeyG': orbitalStrike(); break;
    case 'KeyN': spawnNextWave(); break;
    case 'KeyU': state.hudHidden = !state.hudHidden; updateInterface(); break;
    case 'KeyH': state.helpOpen = true; setPaused(true); break;
    case 'Space': if (state.view === 'orbit') shoot({ quick: true }); break;
    case 'Escape': state.helpOpen = false; setPaused(true); break;
  }
});
document.addEventListener('keyup', event => { held.delete(event.code); requestAppFrame(); });
window.addEventListener('blur', () => { held.clear(); pointer = null; touchPointers.clear(); firingPointer = false; if (state.aiming) { state.aiming = false; updateInterface(); } requestAppFrame(); });
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  pointer = null;
  if (!pointerLocked) {
    held.clear();
    if (state.aiming) { state.aiming = false; updateInterface(); }
  } else {
    toast('鼠标已锁定 · Esc 退出');
  }
  requestAppFrame();
});
window.addEventListener('resize', () => { scene.resize(); gravityView?.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2)); requestAppFrame(); });
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('mousedown', event => {
  if (state.paused || state.view !== 'surface') return;
  if (event.button === 2) { state.aiming = true; updateInterface(); }
  else if (event.button === 0 && state.aiming) shoot();
});
canvas.addEventListener('mouseup', event => {
  if (event.button === 2 && state.aiming) { state.aiming = false; updateInterface(); }
});
canvas.addEventListener('pointerdown', event => {
  if (state.paused) return;
  if (event.button !== 0 && event.button !== 2) return;
  const lockAttempt = event.pointerType !== 'touch' && event.button === 0 && state.view === 'surface'
    && state.player.camera === 'first' && !state.player.flying && !pointerLocked
    && typeof canvas.requestPointerLock === 'function';
  if (lockAttempt) {
    try {
      const request = canvas.requestPointerLock();
      request?.catch?.(() => {});
    } catch (_) { /* Drag-to-look remains available when pointer lock is unavailable. */ }
  }
  if (event.pointerType === 'touch' && (state.view === 'galaxy' || state.view === 'solar')) {
    canvas.setPointerCapture?.(event.pointerId);
    touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touchPointers.size === 2) {
      const [a, b] = [...touchPointers.values()];
      pointer = { id: null, ids: [...touchPointers.keys()], button: 0, dragging: true, pinch: true,
        lastDistance: Math.hypot(a.x - b.x, a.y - b.y) };
      requestAppFrame();
      return;
    }
    if (touchPointers.size > 2) return;
  }
  if (pointer) return;
  if (!lockAttempt) canvas.setPointerCapture?.(event.pointerId);
  pointer = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    startX: event.clientX,
    startY: event.clientY,
    button: event.button,
    dragging: false,
  };
  requestAppFrame();
});
let lastGalaxyClick = null;
canvas.addEventListener('pointerup', event => {
  if (event.pointerType === 'touch') touchPointers.delete(event.pointerId);
  if (pointer?.pinch) {
    if (!pointer.ids.includes(event.pointerId)) return;
    pointer = null;
    touchPointers.clear();
    lastGalaxyClick = null;
    requestAppFrame();
    return;
  }
  if (!pointer || event.pointerId !== pointer.id) return;
  const activePointer = pointer;
  if (event.button === 2) { state.aiming = false; updateInterface(); }
  if (event.button === 0 && ['surface', 'orbit'].includes(state.view) && !state.aiming) {
    const moved = Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY);
    if (!activePointer.dragging && moved < 7) shoot({ quick: true });
  }
  if (event.button === 0 && ['galaxy', 'solar'].includes(state.view)) {
    const moved = Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY);
    if (!activePointer.dragging && moved < 5) {
      if (state.view === 'galaxy' && [5, 6].includes(state.scaleId)) {
        const hit = scene.hitTest(event.clientX, event.clientY, { notify: false });
        const now = performance.now();
        const sameSpot = lastGalaxyClick && now - lastGalaxyClick.at <= 420
          && Math.hypot(event.clientX - lastGalaxyClick.x, event.clientY - lastGalaxyClick.y) <= 12
          && hit?.id === lastGalaxyClick.id;
        const expectedType = state.scaleId === 6 ? 'neighbor-star' : 'galaxy-system';
        if (sameSpot && (!hit || hit.id === lastGalaxyClick.id)) {
          const id = lastGalaxyClick.id;
          lastGalaxyClick = null;
          openStarSystem(id);
        } else if (hit?.type === expectedType) {
          lastGalaxyClick = { id: hit.id, at: now, x: event.clientX, y: event.clientY };
          if (state.scaleId === 6) focusNeighborStar(hit.id);
          else focusGalaxySystem(hit.id);
        } else {
          lastGalaxyClick = null;
          if (state.selectedSystemId) {
            mapSelections.delete(state.scaleId);
            setScale(state.scaleId);
          }
        }
      } else if (state.view === 'solar') {
        const hit = scene.hitTest(event.clientX, event.clientY);
        if (!hit && state.observationFocused) {
          state.selectedPlanet = null;
          state.selectedMoon = null;
          state.selectedSystemPlanet = null;
          state.currentPlanetSpec = null;
          state.message = '已返回恒星系总览。';
          updateInterface();
        }
      } else scene.hitTest(event.clientX, event.clientY);
    }
  }
  pointer = null;
  requestAppFrame();
});
const cancelScenePointer = event => {
  if (event.pointerType === 'touch') touchPointers.delete(event.pointerId);
  if (pointer?.pinch) {
    if (!pointer.ids.includes(event.pointerId)) return;
    pointer = null;
    touchPointers.clear();
    lastGalaxyClick = null;
    return;
  }
  if (pointer && event.pointerId !== undefined && event.pointerId !== pointer.id) return;
  if (pointer?.button === 2 && state.aiming) { state.aiming = false; updateInterface(); }
  pointer = null;
  requestAppFrame();
};
canvas.addEventListener('pointercancel', cancelScenePointer);
canvas.addEventListener('lostpointercapture', cancelScenePointer);
canvas.addEventListener('pointermove', event => {
  if (pointerLocked && state.view === 'surface' && state.player.camera === 'first' && !state.player.flying) {
    const sens = state.sensitivity ?? 1.0;
    const dx = Number.isFinite(event.movementX) ? event.movementX : 0;
    const dy = Number.isFinite(event.movementY) ? event.movementY : 0;
    state.player.yaw -= dx * 0.003 * sens;
    state.player.pitch = clamp(state.player.pitch - dy * 0.0025 * sens, -1.1, 1.1);
    requestAppFrame();
    return;
  }
  if (event.pointerType === 'touch' && touchPointers.has(event.pointerId)) {
    touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }
  if (pointer?.pinch && pointer.ids.includes(event.pointerId)) {
    const points = pointer.ids.map(id => touchPointers.get(id));
    if (points.every(Boolean)) {
      const [a, b] = points;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pointer.lastDistance > 0 && distance > 0) {
        zoomObservationBy(Math.log(distance / pointer.lastDistance), (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
      pointer.lastDistance = distance;
    }
    return;
  }
  if (!pointer || event.pointerId !== pointer.id) return;
  const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
  pointer.x = event.clientX; pointer.y = event.clientY;
  if (state.view === 'galaxy' || state.view === 'solar') {
    if (!pointer.dragging && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) >= 5) pointer.dragging = true;
    if (!pointer.dragging) return;
    const fallbackYaw = state.view === 'galaxy' ? 0.68 : 0.62;
    const fallbackPitch = state.view === 'galaxy' ? 1.02 : (state.selectedPlanet === 'jupiter' ? -0.12 : 0.47);
    const observation = state.observation;
    observation.yaw = (Number.isFinite(observation.yaw) ? observation.yaw : fallbackYaw) - dx * 0.003;
    observation.pitch = clamp((Number.isFinite(observation.pitch) ? observation.pitch : fallbackPitch) + dy * 0.0025, -1.35, 1.4);
  } else {
    const sens = state.sensitivity ?? 1.0;
    state.player.yaw -= dx * 0.003 * sens;
    state.player.pitch = clamp(state.player.pitch - dy * 0.0025 * sens, -1.1, 1.1);
  }
  requestAppFrame();
});
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  if (state.view === 'galaxy' || state.view === 'solar') {
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 100 : 1;
    zoomObservationBy(-event.deltaY * unit * .00135, event.clientX, event.clientY);
  } else {
    state.timeScale = clamp(state.timeScale + Math.sign(event.deltaY) * -0.25, 0, 8);
  }
  requestAppFrame();
}, { passive: false });
document.querySelectorAll('[data-touch]').forEach(button => {
  const code = ({ forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
    'throttle-up': 'KeyW', 'throttle-down': 'KeyS', 'turn-left': 'KeyA', 'turn-right': 'KeyD',
    'pitch-up': 'ArrowUp', 'pitch-down': 'ArrowDown' })[button.dataset.touch];
  if (code) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      held.add(code);
      requestAppFrame();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { held.delete(code); requestAppFrame(); });
  }
  button.addEventListener('click', () => {
    if (button.dataset.touch === 'scan') revealSignal();
    if (button.dataset.touch === 'emp') triggerEmpShockwave();
    if (button.dataset.touch === 'interact') interact();
    if (button.dataset.touch === 'fire') shoot({ touch: true });
    if (button.dataset.touch === 'reload') reload();
    if (button.dataset.touch === 'turret') deployTurret();
    if (button.dataset.touch === 'strike') orbitalStrike();
    if (button.dataset.touch === 'launch') launch();
    if (button.dataset.touch === 'board') boardShip();
    if (button.dataset.touch === 'return-ground') returnToObservation();
    if (button.dataset.touch === 'return-orbit') returnToObservation();
    if (button.dataset.touch === 'camera') toggleCamera();
  });
});

// Settings modal controls (Volume, Sensitivity, Quality, Reduced Motion)
byId('setting-volume')?.addEventListener('input', event => {
  const val = Number(event.target.value);
  state.volume = val / 100;
  audio.setVolume(state.volume);
  const label = byId('setting-volume-val');
  if (label) label.textContent = `${val}%`;
});
byId('setting-sens')?.addEventListener('input', event => {
  const val = Number(event.target.value);
  state.sensitivity = val / 100;
  const label = byId('setting-sens-val');
  if (label) label.textContent = `${val}%`;
});
document.querySelectorAll('[data-quality]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.quality = btn.dataset.quality;
    document.querySelectorAll('[data-quality]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    scene.setQuality(state.quality);
  });
});
byId('setting-reduced-motion')?.addEventListener('change', event => {
  state.userReducedMotion = Boolean(event.target.checked);
  updateInterface();
});

// Auto-close mobile scale drawer after choosing a scale
document.querySelectorAll('.scale-ladder [data-scale]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.scalesOpen) { state.scalesOpen = false; updateInterface(); }
  });
});

scene.setQuality(state.quality);
document.querySelectorAll('[data-quality]').forEach(btn => {
  btn.setAttribute('aria-pressed', String(btn.dataset.quality === state.quality));
});
updateInterface();
requestAppFrame();
