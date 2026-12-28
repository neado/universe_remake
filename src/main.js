import { groundOrbit, shipOrbit, turnLens } from './scene/free-look.js';
import { syncRemnantOrbit } from './celestial-observers/velad-i/bridge.mjs';
import { syncCygnusM1Orbit } from './celestial-observers/cygd-i/bridge.mjs';
import { syncAureliaDOrbit, getAureliaDCanvasSampler } from './celestial-observers/dgarden-i/bridge.mjs';
import { activeAtlas6, syncAtlas6 } from './celestial-observers/_coordinatorAtlas6/sync.mjs';
import { atlas6MoonHost } from './celestial-observers/_coordinatorAtlas6/identity.mjs';
import { findObservationFor } from './celestial-observers/_shared/shell.js';
import { syncShepherdObservation } from './celestial-observers/dyson-shepherd/index.mjs';
import './celestial-observers/dyson-shepherd/style.css';
import { syncEmberObservation } from './celestial-observers/sanctum-ember/index.js';
import { syncCrownAtmosphere } from './celestial-observers/sanctum-crown/index.mjs';
import { isCrown } from './celestial-observers/sanctum-crown/atmosphere.mjs';
import { getSanctumIHost } from './celestial-observers/scrown-i/model.js';
import { syncSanctumI } from './celestial-observers/scrown-i/index.js';
import { canonicalCrownFrostHost } from './celestial-observers/scrown-ii/frost.js';
import { syncCrownFrost } from './celestial-observers/scrown-ii/index.js';
import { syncRelayPolar } from './celestial-observers/dice-i/index.mjs';
import { exact as exactRelayMoon, relayCatalogHost } from './celestial-observers/dice-i/model.mjs';
import { syncHeliosObservation } from './celestial-observers/dshep-i/index.js';
import { heliosIdentity } from './celestial-observers/dshep-i/model.mjs';
import { syncHeliosM2Observation } from './celestial-observers/dshep-ii/index.js';
import { getHeliosM2 } from './celestial-observers/dshep-ii/model.js';
import { syncNebulaIRidge } from './celestial-observers/ctitan-i/index.js';
import { canonicalNebulaIHost } from './celestial-observers/ctitan-i/model.js';
import './celestial-observers/ctitan-i/style.css';
import { syncNebulaM2 } from './celestial-observers/ctitan-ii/index.js';
import { resolveNebulaM2Mother } from './celestial-observers/ctitan-ii/globe.js';
import { echoIdentity } from './celestial-observers/smirror-i/terrain.js';
import { syncEchoOrbit } from './celestial-observers/smirror-i/index.js';
import './ui/trappist-observation.css';
import { coordinatorMoon } from './celestial-observers/_coordinator73/identity.js';
import { getTolimanIICanvasSampler, syncCoordinator73 } from './celestial-observers/_coordinator73/sync.js';
import { createTrappistObservation } from './ui/trappist-observation.js';
import './styles.css';
import './ui/ice-observation.css';
import { orbitOnly, orbitControlHint, canSoundJupiter, instrumentBand, channelLabels, channelNotes } from './orbit-instrument.js';
import { linkPrompt, occupied, tickLunarLink, useLunarLink } from './lunar-link.js';
import { installVoyage } from './ui/voyage.js';
import { installAtlasControls } from './ui/atlas-controls.js';
import { installLightChase } from './ui/light-chase.js';
import { REMNANT } from './remnant-flight.js';
import { entryFor } from './wild-flight.js';
import { flybyFor, routeEntry } from './atlas-flybys.js';
import { advanceMotion, cancelMove, createMotion, cycleLength, queueMove, surfaceGravity } from './aurora-motion.js';
import { aimAtPad, courseReadout, createCourse, finishCourse, recallCourse } from './aurora-trial.js';
import { prepareCourtyard, roomAction, ROOM_COPY, cancelReading, startReading, tickReading, guideCourtyard } from './courtyard-play.js';
import { createWindmillTask, leaveWindmill } from './windmill-task.js';
import { TRAINING, toggleGear, resetSport } from './traveller-sports.js';
import { createWindmillPlay } from './windmill-play.js';
import { drawWindControls, windContext, windPrompt } from './ui/windmill-panel.js';
import { GLYPHS, nextSite, advanceSurvey, createSurvey, siteDistance, surveyAction, surveyText } from './aurora-survey.js';
import { encodeAtlasReturn, decodeAtlasReturn } from './atlas-return.js';
import { AU_KM, SOLAR_BODIES, terrainHeight } from './world-data.js';
import { RESOURCE_KEYS } from './catalog-constants.js';
import { buildStarCatalog } from './star-catalog.js';
import { ExpeditionLedger, discoveryForDisplay } from './expedition-ledger.js';
import {
  importLegacyExploreToLedger,
  buildUnifiedSaveSummary,
  buildSupplyDispatchView,
  advanceSupplyRoute,
  cancelActiveSupplyOrder,
  retryLedgerPersistence,
} from './save-bridge.js';
import { ExpeditionAudio } from './audio-feedback.js';
import { AtlasScene, observationZoomLimits, SOLAR_UNITS_PER_AU } from './scene.js';
import { bindVenusObservation } from './ui/venus-observation.js';
import { syncIceObservation } from './ui/ice-observation.js';
import { syncEarthOrbitGuide } from './ui/earth-orbit-guide.js';
import { syncTritonDepositObservation } from './ui/triton-deposit-observation.js';
import { syncMannIceHazeObservation } from './ui/mann-ice-haze-observation.js';
import { syncCygnusX1Observation } from './cygnus-x1-observatory.js';
import { syncCygnusCTideObservation } from './cygnus-c-tide-observatory.js';
import './ui/cygnus-d-ring-observation.css';
import { syncCygnusDRingObservation } from './ui/cygnus-d-ring-observation.js';
import './ui/giant-observation.css';
import { syncGiantObservation } from './ui/giant-observation.js';
import { syncBinaryObservation } from './atlas-binary-observatory.js';
import { syncVelaObservation } from './vela-observatory.js';
import { syncVegaObservation } from './atlas-vega-observatory.js';
import { syncProximaDObservation } from './celestial-observers/proxima-d/index.js';
import { syncProximaBObservation } from './celestial-observers/proxima-b/index.js';
import { syncProximaCObservation } from './celestial-observers/proxima-c/index.js';
import { syncSwanIObservation } from './celestial-observers/cygc-i/index.js';
import { syncDysonGardenObservation } from './celestial-observers/dyson-garden/index.js';
import { syncHorizonIEclipseObservation } from './celestial-observers/ghalo-i/index.js';
import { syncTaurusIObservation } from './celestial-observers/cfrost-i/index.js';
import './celestial-observers/cfrost-i/style.css';
import { syncBeaconLimbObservation } from './celestial-observers/velac-i/index.js';
import { syncKeelIceObservation } from './celestial-observers/care-i/index.js';
import { syncCygnusBObservation } from './celestial-observers/cygnus-b/index.js';
import { syncGargantuaHaloObservation } from './celestial-observers/gargantua-halo/index.js';
import { syncCarinaESpectrum } from './celestial-observers/carina-e/index.js';
import { syncCarinaFObservation } from './celestial-observers/carina-f/index.js';
import { syncCrabTitanObservation } from './celestial-observers/crab-titan/index.js';
import './celestial-observers/crab-titan/style.css';
import { syncVelaDDustObservation } from './celestial-observers/vela-d/index.js';
import { syncSiriusIVObservation } from './celestial-observers/sirius-4/index.js';
import { syncCarinaDObservation } from './celestial-observers/carina-d/index.js';
import './celestial-observers/carina-d/style.css';
import { syncVelaCObservation } from './celestial-observers/vela-c/index.js';
import { syncEdmundsThermalObservation } from './celestial-observers/gargantua-edmunds/index.js';
import { syncGlaciesTideObservation } from './celestial-observers/mann-i/index.js';
import { syncCrabFrostObservation } from './celestial-observers/crab-frost/index.js';
import { syncVelaBObservation } from './celestial-observers/vela-b/index.js';
import { syncCarinaCObservation } from './celestial-observers/carina-c/index.js';
import './celestial-observers/carina-c/style.css';
import { syncAlphaCenOuterObservation } from './celestial-observers/alpha-cen-ab/index.js';
import { syncCrabAnvilObservation } from './celestial-observers/crab-anvil/index.js';
import { syncSiriusIObservation } from './celestial-observers/sirius-1/index.js';
import { syncVegaBCloudObservation } from './celestial-observers/vega-b/index.js';
import { syncVegaCObservation } from './celestial-observers/vega-c/index.js';
import { syncAureliaObservation } from './celestial-observers/edmunds-i/index.js';
import { syncSanctumMirrorObservation } from './celestial-observers/sanctum-mirror/index.js';
import { syncCarinaObservation } from './ui/carina-observation.js';
import { syncCarinaLavaObservation } from './ui/carina-lava-observation.js';
import { syncGargantuaObservation } from './ui/gargantua-observation.js';
import { syncMillerClockObservation } from './miller-clock-observatory.js';
import { syncSolarCoronagraph } from './ui/solar-coronagraph.js';
import './ui/enceladus-observation.css';
import { syncEnceladusObservation } from './ui/enceladus-observation.js';
import { syncProteusObservation } from './ui/proteus-observation.js';
import { NEARBY_STARS_26LY, NEIGHBORHOOD_UNITS_PER_LY } from './data/observational-catalog.js';
import { ORION_ARM_LANDMARKS } from './scene/orion-arm.js';
import { MILKY_WAY_EXPLORE_MAP } from './scene/milky-way-extras.js';
import { companionLabel } from './data/companion-label.js';
import { ATLAS_SYSTEMS, FLIGHT_SYSTEMS, HOMEPORT, flightUrl, getAtlasSystem } from './data/atlas-systems.js';
import { arrivalShots } from './scene/arrival-shots.js';
import { bindFlightLens } from './scene/flight-lens-control.js';
import { createOrbitFlyby } from './scene/orbit-flyby.js';
import { systemView } from './scene/system-views.js';
import { STAR_SYSTEMS_CATALOG, getStarSystemPreset } from './data/star-systems-catalog.js';
import { atlasSystemId, exploreHref, locateFlightSystem } from './data/explore-route-registry.js';
import {
  buildIntraSystemWarpTargets,
  buildInterstellarWarpTargets,
  createAtlasWarpDrive,
} from './scene/atlas-warp-drive.js';
import {
  createWonderExpedition,
  formatRewardDelta,
  RESOURCE_LABELS_ZH,
} from './wonder-expedition.js';
import { WONDER_CHAPTERS, WONDER_TOUR_STOPS, getWonderById } from './data/cosmic-wonders-catalog.js';
import { createWonderPostcardAlbum, captureCanvasThumbnail } from './wonder-postcards.js';
import { TacticalCompass } from './ui/compass.js';
import { HudOverlayRenderer } from './ui/hud-overlays.js';
import { attachGpuSwitchControl } from './utils/gpu-preference.js';
import { createEmpireCoreLoop } from './empire-core-loop.js';

import { marsReturnPose } from './scene/mars-entry.js';
import { flightWorld, flightProfile, flightTelemetry, EARTH_REVEAL_SECONDS } from './scene/earth-moon-flight.js';
import { captureFlyby, captureEntryView, moveFlightOrbit } from './scene/entry-view.js';
import { orbitBands, orbitDistance, orbitRange, nearestBand, flyToBand, stepOrbitBand } from './scene/orbit-bands.js';
import { advanceApproach, approachLabel, ORBIT_LEVEL, takeEarthHelm, stepEarthHelm, earthHelmStatus } from './scene/planet-approach.js';
import { updateEarthFlightDisplay } from './scene/earth-flight-display.js';
import { createFlightTiming } from './ui/flight-timing.js';
import { steerWindRoute } from './scene/earth-wind-route.js';
import { showHelm } from './ui/garden-helm.js';
import { syncFlightConsole } from './ui/flight-console.js';
import './ui/flight-console.css';
import { installScreenPad } from './ui/screen-pad.js';
import './ui/star-core.css';
import { createFieldHUD } from './ui/field-hud.js';
import { createEarthFreeFlight } from './scene/earth-free-flight.js';
import { FLIGHT_SCENES } from './data/flight-scenes.js';
import { shipProfile, SHIP_IDS, SHIP_BY_ID } from './data/ship-catalog.js';

const $ = selector => document.querySelector(selector);
const app = $('#app');
const venusObservation = bindVenusObservation(app, { floating: true, redraw: requestAppFrame });
const canvas = $('#scene');
const galaxySettings = $('#galaxy-settings');
const displayOptions = $('.catalog-display');
const compactCatalog = window.matchMedia('(max-width: 700px), (max-height: 520px)');
function resetDisplayOptions() {
  displayOptions.open = !compactCatalog.matches;
}
resetDisplayOptions();
compactCatalog.addEventListener('change', resetDisplayOptions);
const byId = id => document.getElementById(id);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const RELOAD_DURATION = 1.1;
const state = {
  view: 'galaxy', scaleId: 5, seed: 'ATLAS-7', selectedPlanet: null, selectedSystemId: null,
  selectedSystemPlanet: null, selectedMoon: null, systemSpec: null, currentPlanetSpec: null,
  catalogOpen: false, surfaceTarget: null, surfaceReturnContext: null, orbitReturnContext: null,
  orbitLines: true, cleanView: false, cruiserTour: false, freeFlight: false, shipVariant: 'elysanthem', timeScale: 1, gravityEnabled: false, gravitySource: 0, orbitMode: 'readable', bodyScaleMode: 'balanced',
  warpMenuOpen: false, warpTab: 'intra', warpCamera: 'third', atlasWarpFrame: null,
  wonderCodexOpen: false, wonderTab: 'codex', wonderChapter: 'all', wonderChoiceOpen: false, wonderChoiceId: null, orbitWonderStatus: null, orbitNebulaBand: 0, pendingWonderNav: null,
  health: 100, oxygen: 100, ammo: 24, reserve: 240, reloading: 0, reloadDuration: RELOAD_DURATION,
  scanned: false, terminalLogged: false, crewTalkedIds: new Set(), crewSupplyUsed: false,
  inventory: Object.fromEntries(RESOURCE_KEYS.map(key => [key, 0])), discoveredIds: new Set(),
  aiming: false, paused: false, sound: false, flightThrottle: 0, kills: 0,
  volume: 0.85, sensitivity: 1.0, quality: window.innerWidth <= 700 ? 'balanced' : 'high', userReducedMotion: false,
  missionCollapsed: window.innerWidth <= 700 || window.innerHeight <= 520, scalesOpen: false, helpOpen: false, hudHidden: false,
  shieldRecovering: 0, damagePops: [],
  message: '在银河中选择太阳系，开始你的远征。', messageKind: 'info',
  player: { x: 0, y: 0, z: 0, orbitY: 0, yaw: 0, pitch: 0, altitude: 0, flightSpeed: 0, throttle: 0, camera: 'third', flying: false },
  approach: null, portrait: null, followMode: 'rear', groundLens: { side:1, zoom:1 }, weatherMode: 'auto', futureBaseInterior: false, futureBasePreviousCamera: 'third',
  markers: []
};
const ledger = new ExpeditionLedger();
const initialLegacyImportReport = importLegacyExploreToLedger(ledger);
const wonderExpedition = createWonderExpedition({ ledger });
const wonderAlbum = createWonderPostcardAlbum({ ledger });
const empireCoreLoop = createEmpireCoreLoop({
  ledger,
  getNextStation: ({ discovery }) => ({
    id: 'imp-station',
    name: '阿特拉斯中转基地',
    systemId: HOMEPORT.systemId,
    from: discovery?.id ?? 'imperial-homeport',
  }),
  rewardResolver: ({ ledger: rewardLedger }) => {
    const credits = rewardLedger?.addCredits?.(240) ?? 0;
    const inventory = {
      ferrite: rewardLedger?.collect?.('ferrite', 18) ?? 0,
      chromatic: rewardLedger?.collect?.('chromatic', 12) ?? 0,
      oxygen: rewardLedger?.collect?.('oxygen', 6) ?? 0,
    };
    return { credits, inventory, station: HOMEPORT.id };
  },
});
const wonderScan = { active: false, wonderId: null, progress: 0 };
const wonderTour = { active: false, index: 0, dwell: 0, dwellDuration: 6.5 };
let pendingPostcardCapture = null;
let empireCoreScanTimer = null;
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
const fieldHUD = createFieldHUD(state,held,requestAppFrame);
let atlasControls, screenPad;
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
const SCALE_LABELS = ['宇宙网', '巨引源', '拉尼亚凯亚', '本超星系团', '本星系群', '银河系', '太阳邻域', '恒星系', '太阳系', '行星地表', '猎户臂'];

function worldDisplayName(target) {
  if (!target) return '火星';
  return SOLAR_WORLD_ZH[target.id] ?? target.name ?? target.id;
}

// Keep destination-specific names such as 木星风暴层 for landing, and shorter names on the chart.
const PLANET_NAMES = { jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星' };
const PLANET_KINDS = { terrestrial: '类地行星', 'gas-giant': '气态巨行星', 'ice-giant': '冰巨行星' };
function chartName(target) {
  return PLANET_NAMES[target.id] ?? worldDisplayName(target);
}
function catalogName(target) {
  const name = chartName(target);
  return name === target.name ? name : `${name} ${target.name}`;
}

function spawnDamagePop(wx, wy, wz, text, crit = false) {
  state.damagePops.push({ wx, wy, wz, text, crit, age: 0, duration: 0.85 });
  if (state.damagePops.length > 10) state.damagePops.shift();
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
  '行星地表实时物理探索 · 重力与大气参数按天体实测标定',
  '观测：猎户-天鹅座旋臂（~3,500×10,000 ly）· 含拉德克利夫波、猎户座大星云 M42 与本地泡',
];
const LOCAL_STAR_NAMES = new Map(
  NEARBY_STARS_26LY.map((s) => [s.id, s.id === 'sol' ? 'Sol' : `${s.nameZh} (${s.nameEn})`]),
);
const ORION_LANDMARK_MAP = new Map(ORION_ARM_LANDMARKS.map((lm) => [lm.id, lm]));

// 主图谱系内 / 系外三段式跃迁导演（0 每帧 GC，借流光窗口预热 solar-materials）
let warpTargetCache = new Map();
const atlasWarpDrive = createAtlasWarpDrive({
  onPrewarm: (dest, mode) => {
    scene?.prewarmSolarMaterials?.(dest, mode);
  },
  onSwitchDestination: (dest, mode) => {
    if (!dest) return;
    if (state.freeFlight) {
      state.freeFlight = false;
      scene?.deactivateFreeFlight?.();
    }
    if (state.cruiserTour) state.cruiserTour = false;
    if (mode === 'intra') {
      if (dest.isStar) {
        state.selectedMoon = null;
      } else if (dest.isMoon) {
        if (!state.systemSpec && dest.parentId) state.selectedPlanet = dest.parentId;
        const candidate = dest.systemId === 'alpha-centauri' ? coordinatorMoon(state.systemSpec, dest) : null;
        const wave11Host = relayCatalogHost(state.systemSpec, dest)
          ?? heliosIdentity(state.systemSpec, dest)
          ?? getHeliosM2(state.systemSpec, dest)
          ?? (!state.procedural ? canonicalNebulaIHost(state.systemSpec, dest) : null)
          ?? resolveNebulaM2Mother(state.systemSpec, dest)
          ?? echoIdentity(state.systemSpec, dest)
          ?? getSanctumIHost(state.systemSpec, dest)
          ?? canonicalCrownFrostHost(state.systemSpec, dest)
          ?? atlas6MoonHost(state.systemSpec, dest);
        if (candidate || wave11Host) {
          state.selectedSystemPlanet = wave11Host?.id ?? candidate.parent;
          state.currentPlanetSpec = wave11Host ?? candidate.host;
          state.selectedPlanet = null;
        }
        state.selectedMoon = dest.id;
      } else if (state.systemSpec) {
        state.selectedSystemPlanet = dest.id;
        state.currentPlanetSpec = dest.body ?? dest;
        state.selectedMoon = null;
        state.selectedPlanet = null;
      } else {
        state.selectedPlanet = dest.id;
        state.selectedMoon = null;
        state.selectedSystemPlanet = null;
        state.currentPlanetSpec = null;
      }
      // Finish local flight jumps with a clear observation view. The V
      // control can restore chase and a landing gets its own exterior shot.
      const localArrival = !dest.procedural && (!dest.systemId || dest.systemId === 'sol')
        && ['earth', 'moon', 'mars'].includes(dest.id);
      const nextCam = localArrival ? 'first' : state.view === 'orbit' ? state.player.camera : state.warpCamera;
      enterOrbitMode({ direct: true, preferCamera: nextCam, targetSpec: dest });
    } else {
      if (dest.id === 'sol') showSolarSystem();
      else openStarSystem(dest.id);
    }
  },
  onComplete: (dest, mode) => {
    scene?.discardOrbitPreview();
    state.atlasWarpFrame = null;
    updateWarpBanner(null);
    if (empireCoreActive && mode === 'interstellar' && dest?.id === HOMEPORT.systemId
      && empireCoreLoop.getState().stage === 'warp') {
      empireCoreLoop.dispatch('arrival', { destination: dest.id, name: dest.name, distance: 0 });
      state.message = '已抵达帝国核心 · 等待接管星舰';
      toast('帝国核心抵达 · 接管星舰后锁定母港信号', 'success');
      renderEmpireCoreLoop();
    }
    if (mode === 'intra' && state.view === 'orbit' && !reduceFlightMotion() && !wonderTour.active) {
      const hero = arrivalShots[dest.systemId];
      if (dest.flyby || (hero && (hero.subject ? dest.id === hero.subject : dest.isStar)
        && state.player.camera === 'third')) beginFlyby(dest);
    }
    const pendingId = mode === 'interstellar' ? state.pendingWonderNav : null;
    if (pendingId) {
      state.pendingWonderNav = null;
      const wonder = getWonderById(pendingId);
      const nextIntra = wonder ? findIntraTargetForWonder(wonder) : null;
      if (nextIntra) {
        toast(`已抵达 ${dest?.name || '目标星域'} · 自动切入奇观近轨航道`, 'info');
        updateInterface();
        requestAnimationFrame(() => startIntraWarpToTarget(nextIntra));
        return;
      }
    }
    const label = dest?.name || dest?.id || '目标空域';
    toast(mode === 'interstellar' ? `超空间跃迁抵达 · ${label}` : `已抵达 · ${label}近轨`, 'success');
    updateInterface();
  },
  onCancel: () => {
    if (scene?.data) scene.data.arrival=null;
    audio.stopWarp();
    scene?.discardOrbitPreview();
    state.pendingWonderNav = null;
    if (wonderTour.active) {
      wonderTour.active = false;
      updateWonderTourBar();
    }
    state.atlasWarpFrame = null;
    updateWarpBanner(null);
    toast('已中止跃迁', 'info');
    updateInterface();
  },
});

function formatWarpTargetName(entry) {
  if (!entry) return '未知天体';
  if (entry.isStar) return entry.name || '主恒星';
  return SOLAR_WORLD_ZH[entry.id] ? chartName(entry) : (entry.name || entry.id);
}

function resolveCurrentOrbitWarpTarget() {
  const moon = selectedMoonEntry();
  if (moon) {
    const parent = (state.systemSpec?.planets ?? SOLAR_BODIES).find((p) => (p.moons ?? []).some((m) => m.id === moon.id));
    return {
      id: moon.id,
      systemId: state.systemSpec?.id ?? 'sol',
      name: formatWarpTargetName(moon),
      kind: `${parent ? chartName(parent) : ''} · 卫星`,
      isStar: false,
      isMoon: true,
      parentId: parent?.id ?? state.selectedPlanet ?? null,
      accentHex: typeof moon.color === 'string' ? moon.color : '#b8d8f0',
      body: moon,
    };
  }
  const planet = state.systemSpec
    ? (state.currentPlanetSpec ?? state.systemSpec.planets?.[0] ?? null)
    : (selectedBody() ?? SOLAR_BODIES.find((b) => b.id === 'mars'));
  if (!planet) return null;
  const accentHex = typeof planet.color === 'string'
    ? planet.color
    : (typeof planet.color === 'number' ? `#${(planet.color >>> 0).toString(16).padStart(6, '0').slice(-6)}` : '#78d8ff');
  return {
    id: planet.id,
    systemId: state.systemSpec?.id ?? 'sol',
    name: formatWarpTargetName(planet),
    kind: PLANET_KINDS[planet.kind] ?? planet.kind ?? '行星',
    isStar: false,
    isMoon: false,
    parentId: null,
    accentHex,
    body: planet,
  };
}

let previewFrame = 0;
function warmSelectedOrbit() {
  if (previewFrame) return;
  previewFrame = requestAnimationFrame(() => {
    previewFrame = 0;
    if (state.view !== 'solar' || atlasWarpDrive.isActive() || voyage.suspended || document.hidden) return;
    scene.prepareOrbitPreview(resolveCurrentOrbitWarpTarget());
  });
}

function startIntraWarpToTarget(target) {
  releaseFlyby();
  if (!target) {
    toast('请先选择一颗天体作为系内跃迁目标', 'warning');
    return false;
  }
  state.warpMenuOpen = false;
  state.catalogOpen = false;
  if (state.freeFlight) {
    state.freeFlight = false;
    scene?.deactivateFreeFlight?.();
  }
  if (state.cruiserTour) {
    state.warpCamera = 'third';
    state.cruiserTour = false;
  }
  const reduced = reduceFlightMotion();
  let launchTarget = target;
  if (state.view === 'orbit') {
    const departOrigin = state.orbitBody ?? resolveCurrentOrbitWarpTarget();
    if (departOrigin?.id && departOrigin.id === target.id) {
      toast(`当前已在 ${target.name} 近轨`, 'info');
      updateInterface();
      return false;
    }
    // 继承玩家当前近轨视角（第一视角或霜珠星舰追尾）
    state.warpCamera = state.player.camera === 'third' ? 'third' : 'first';
    if (!reduced && !flightWorld(departOrigin, departOrigin?.isMoon, state.systemSpec?.id)) {
      // Local tangent orbits already have a departure camera. Keep those
      // live through ignition instead of rebuilding an entire solar chart.
      // 第 2..N 颗天体跃迁时切回所属恒星系 3D 实景，从出发天体近旁起飞、转向新目标并绕飞沿途太阳与行星
      const originInfo = departOrigin
        ? {
            id: departOrigin.id,
            isStar: Boolean(departOrigin.isStar),
            isMoon: Boolean(departOrigin.isMoon),
            parentId: departOrigin.parentId ?? null,
          }
        : null;
      launchTarget = originInfo ? { ...target, originBody: originInfo } : target;
      state.view = 'solar';
      state.scaleId = state.systemSpec ? 7 : 8;
      state.orbitBody = null;
      state.approach = null;
      scene.setState({ ...state, galaxy });
    }
  }
  const started = atlasWarpDrive.start(launchTarget, { mode: 'intra', reducedMotion: reduced });
  if (started) {
    state.atlasWarpFrame = atlasWarpDrive.getSnapshot();
    updateWarpBanner(state.atlasWarpFrame);
    audio.play('warp_intra_thrust');
    state.message = `高推力引擎点火 · 正在高速直冲 ${target.name} 近轨`;
    updateInterface();
    requestAppFrame();
  }
  return started;
}

function startInterstellarWarpTo(sysTarget) {
  releaseFlyby();
  if (!sysTarget) return false;
  if (scene?.data) scene.data.arrival=null;
  const currentSysId = state.view === 'solar' ? (state.systemSpec?.id ?? 'sol') : null;
  if (currentSysId && currentSysId === sysTarget.id && state.view === 'solar') {
    state.warpMenuOpen = false;
    toast(`当前已在 ${sysTarget.name}`, 'info');
    updateInterface();
    return false;
  }
  state.warpMenuOpen = false;
  state.catalogOpen = false;
  if (state.freeFlight) {
    state.freeFlight = false;
    scene?.deactivateFreeFlight?.();
  }
  if (state.cruiserTour) {
    state.warpCamera = 'third';
    state.cruiserTour = false;
  } else if (state.view === 'orbit') {
    // The destination chart has no player rig. Carry the departure view through the handoff.
    state.warpCamera = state.player.camera === 'third' ? 'third' : 'first';
  }
  const started = atlasWarpDrive.start(sysTarget, { mode: 'interstellar', reducedMotion: reduceFlightMotion() });
  if (started) {
    state.atlasWarpFrame = atlasWarpDrive.getSnapshot();
    updateWarpBanner(state.atlasWarpFrame);
    audio.play('ui');
    state.message = `系外超空间跃迁启动 · 目的地 ${sysTarget.name}`;
    updateInterface();
    requestAppFrame();
  }
  return started;
}

function updateWarpBanner(wf) {
  const banner = byId('atlas-warp-banner');
  const appRoot = byId('app');
  const active = Boolean(wf && wf.active);
  if (appRoot) appRoot.classList.toggle('warp-cinema', active);
  if (!banner) return;
  if (!active) {
    if (!banner.hidden) {
      banner.hidden = true;
      atlasControls?.wake();
    }
    return;
  }
  const accent = wf.accentHex || '#78d8ff';
  if (banner.style.getPropertyValue('--warp-accent') !== accent) banner.style.setProperty('--warp-accent', accent);
  banner.hidden = false;
  const phaseLabel = wf.mode === 'intra'
    ? (wf.phase === 'charging' ? '引擎加速' : wf.phase === 'streaking' ? '高速接近' : '近轨制动')
    : (wf.phase === 'charging' ? '曲速充能' : wf.phase === 'streaking' ? '星际巡航' : '抵达星系');
  const phaseEl = byId('atlas-warp-phase');
  const destEl = byId('atlas-warp-dest');
  const etaEl = byId('atlas-warp-eta');
  const fillEl = byId('atlas-warp-fill');
  if (phaseEl && phaseEl.textContent !== phaseLabel) phaseEl.textContent = phaseLabel;
  if (destEl && destEl.title !== wf.label) {
    destEl.title = wf.label;
    destEl.textContent = wf.destination?.name || wf.label;
  }
  const etaText = `${wf.etaSec.toFixed(1)}s`;
  if (etaEl && etaEl.textContent !== etaText) etaEl.textContent = etaText;
  if (fillEl) fillEl.style.transform = `scaleX(${clamp(wf.progress, 0, 1)})`;
}

// Closing the panel must not stop an in-flight expedition or its scan timer.
let empireCoreActive = false;
let empirePanelOpen = false;
let empireCoreVisualStage = null;

const EMPIRE_CORE_COPY = Object.freeze({
  discovery: { title: '发现帝国核心', hint: '发现生态母港巨环，锁定主星图航道。', action: '开始帝国核心远征' },
  warp: { title: '跃迁至帝国核心', hint: '曲率引擎正在把航线拉向帝国核心，等待抵达。', action: '' },
  arrival: { title: '抵达帝国核心', hint: '航道已展开，等待接管星舰并进入母港信号区。', action: '接管星舰' },
  takeover: { title: '接管星舰', hint: '驾驶权已交给你，锁定生态母港巨环的核心信标。', action: '锁定母港信号' },
  scan: { title: '扫描母港信号', hint: '对母港环的航道、城市灯带和生态外壁进行完整光谱扫描。', action: '开始扫描' },
  reward: { title: '领取帝国核心奖励', hint: '扫描完成，远征货舱已准备好接收核心航线奖励。', action: '领取奖励' },
  next: { title: '下一站已解锁', hint: '阿特拉斯中转基地已接入航线，可从这里继续深空探索。', action: '前往下一站' },
});

function renderEmpireCoreLoop() {
  const panel = byId('empire-core-loop');
  if (!panel) return;
  const available = state.view === 'galaxy' || state.view === 'solar';
  if (!available) empirePanelOpen = false;
  panel.hidden = !empirePanelOpen;
  const opener = byId('empire-core-open');
  if (opener) {
    opener.hidden = !available;
    opener.setAttribute('aria-expanded', String(empirePanelOpen));
  }
  if (panel.hidden) return;
  const snapshot = empireCoreLoop.getState();
  const visualStage = empireCoreVisualStage ?? snapshot.stage;
  const copy = EMPIRE_CORE_COPY[visualStage] ?? EMPIRE_CORE_COPY.discovery;
  const phase = byId('empire-core-loop-phase');
  const title = byId('empire-core-loop-title');
  const hint = byId('empire-core-loop-hint');
  const fill = byId('empire-core-loop-fill');
  const action = byId('empire-core-loop-action');
  if (phase) phase.textContent = empireCoreVisualStage ? EMPIRE_CORE_COPY[visualStage].title.replace('帝国核心', '').trim() : snapshot.label;
  if (title) title.textContent = copy.title;
  if (hint) hint.textContent = copy.hint;
  if (fill) fill.style.transform = `scaleX(${snapshot.stageIndex / (snapshot.stages.length - 1)})`;
  panel.classList.toggle('is-scanning', visualStage === 'scan');
  if (!action) return;
  action.hidden = snapshot.stage === 'warp';
  action.disabled = Boolean(empireCoreScanTimer);
  action.textContent = copy.action || '处理中…';
  action.dataset.action = visualStage === 'discovery'
    ? 'empire-core-start'
    : visualStage === 'arrival'
      ? 'empire-core-takeover'
      : visualStage === 'takeover'
        ? 'empire-core-scan'
        : visualStage === 'scan'
          ? 'empire-core-scan'
          : snapshot.stage === 'reward'
            ? 'empire-core-reward'
            : snapshot.stage === 'next' ? 'empire-core-next' : 'empire-core-start';
}

function beginEmpireCoreSlice() {
  empireCoreActive = true;
  empirePanelOpen = true;
  const snapshot = empireCoreLoop.getState();
  if (snapshot.stage !== 'discovery') {
    renderEmpireCoreLoop();
    return;
  }
  const discovery = {
    id: 'imperial-homeport',
    kind: 'station',
    name: HOMEPORT.name,
    context: { systemId: HOMEPORT.systemId, route: 'p0-empire-core' },
  };
  recordDiscovery(discovery.id, discovery.kind, discovery.name, discovery.context);
  empireCoreLoop.dispatch('discovery', discovery);
  const target = getAtlasSystem(HOMEPORT.systemId);
  const started = startInterstellarWarpTo(target);
  if (started) {
    empireCoreLoop.dispatch('warp', { mode: 'interstellar', destination: target.id, name: target.name });
    state.message = 'P0 帝国核心垂直切片已启动 · 发现 → 跃迁 → 抵达 → 接管';
  } else if (state.systemSpec?.id === HOMEPORT.systemId) {
    empireCoreLoop.dispatch('warp', { mode: 'local', destination: target.id, name: target.name });
    empireCoreLoop.dispatch('arrival', { destination: target.id, distance: 0 });
    state.message = '已在帝国核心 · 接管星舰后扫描母港信号';
  } else {
    toast('帝国核心跃迁未启动，请稍后重试', 'warning');
  }
  renderEmpireCoreLoop();
  updateInterface();
}

function empireCoreTakeover() {
  if (empireCoreLoop.getState().stage !== 'arrival') return;
  if (!scene?.data?.arrival?.pilot?.ready) {
    toast('抵达镜头仍在展开，请等待接管提示', 'info');
    renderEmpireCoreLoop();
    return;
  }
  const previous = state.freeFlight;
  takeArrivalHelm();
  if (!previous && state.freeFlight && empireCoreLoop.getState().stage === 'arrival') {
    empireCoreLoop.dispatch('takeover', { mode: 'free-flight', destination: HOMEPORT.systemId });
    state.message = '接管完成 · 低空航线开放 · 锁定母港核心信号';
    toast('已接管星舰 · 帝国核心信号可扫描', 'success');
    renderEmpireCoreLoop();
    updateInterface();
  }
}

function empireCoreScan() {
  const stage = empireCoreLoop.getState().stage;
  if (stage === 'scan') {
    empireCoreVisualStage = 'scan';
    state.message = '正在扫描帝国核心母港信号 · 航道 / 环壁 / 城市灯带';
    if (empireCoreScanTimer) return;
    empireCoreScanTimer = window.setTimeout(() => {
      empireCoreScanTimer = null;
      empireCoreVisualStage = null;
      empireCoreLoop.dispatch('scan', {
        target: HOMEPORT.id,
        signal: 'homeport-ecology-spectrum',
        quality: 'high',
      });
      state.message = '扫描完成 · 数据已写入帝国核心远征档案';
      toast('帝国核心扫描完成 · 可领取奖励', 'success');
      renderEmpireCoreLoop();
      updateInterface();
    }, 900);
    renderEmpireCoreLoop();
    updateInterface();
    return;
  }
  return;
}

function empireCoreReward() {
  if (empireCoreLoop.getState().stage !== 'reward') return;
  const result = empireCoreLoop.dispatch('reward', { source: HOMEPORT.id, quality: 'high' });
  if (!result.ok) return;
  syncInventoryFromLedger();
  if (state.archiveOpen) renderArchive();
  audio.play('collect');
  state.message = '帝国核心奖励已入账 · 下一站阿特拉斯中转基地已解锁';
  toast('帝国核心奖励已入账 · +240 信用点 · 稀有材料已装舱', 'success');
  renderEmpireCoreLoop();
  updateInterface();
}

function empireCoreNext() {
  const snapshot = empireCoreLoop.getState();
  if (snapshot.stage !== 'next') return;
  const station = snapshot.nextStation ?? { id: 'imp-station', name: '阿特拉斯中转基地' };
  const nextHref = flightUrl(getAtlasSystem(HOMEPORT.systemId), station.id);
  const link = byId('entry-explore-link');
  if (link) {
    link.href = nextHref;
    link.textContent = `下一站 · ${station.name}`;
    link.title = '进入探索版，接管阿特拉斯中转基地航线';
  }
  toast(`下一站已解锁 · ${station.name}`, 'success');
  if (link) link.focus({ preventScroll: true });
}

function renderWarpPopover() {
  const popover = byId('atlas-warp-popover');
  const triggerBtn = byId('atlas-warp-btn');
  if (!popover) return;
  const allowWarp = state.view === 'solar' || state.view === 'orbit' || (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId));
  if (!allowWarp && state.warpMenuOpen) state.warpMenuOpen = false;
  if (triggerBtn) {
    triggerBtn.hidden = !allowWarp;
    triggerBtn.setAttribute('aria-expanded', String(Boolean(state.warpMenuOpen)));
  }
  document.querySelector('.touch-orbit-actions [data-action="toggle-warp-menu"]')
    ?.setAttribute('aria-expanded', String(Boolean(state.warpMenuOpen)));
  popover.hidden = !state.warpMenuOpen;
  if (!state.warpMenuOpen) return;

  const canIntra = state.view === 'solar' || state.view === 'orbit';
  if (!canIntra && state.warpTab === 'intra') state.warpTab = 'interstellar';

  for (const tabBtn of popover.querySelectorAll('[data-warp-tab]')) {
    const isIntraTab = tabBtn.dataset.warpTab === 'intra';
    tabBtn.disabled = isIntraTab && !canIntra;
    tabBtn.setAttribute('aria-selected', String(tabBtn.dataset.warpTab === state.warpTab));
  }
  const hint = byId('atlas-warp-hint');
  const listEl = byId('atlas-warp-list');
  if (!listEl) return;
  warpTargetCache = new Map();

  if (state.warpTab === 'intra' && canIntra) {
    if (hint) hint.textContent = '选择恒星、行星或卫星，跃迁至近轨。按 V 切换第一视角与星舰追尾。';
    const items = buildIntraSystemWarpTargets(state.systemSpec, SOLAR_BODIES);
    const activeOrbitId = state.view === 'orbit' ? (state.orbitBody?.id ?? state.selectedMoon ?? state.selectedPlanet) : null;
    const html = [];
    for (const item of items) {
      const zhName = formatWarpTargetName(item);
      const enriched = { ...item, name: zhName };
      warpTargetCache.set(`intra:${item.id}`, enriched);
      const isCurrent = activeOrbitId === item.id;
      const badge = item.isStar ? '恒星' : (item.isMoon ? '卫星' : '行星');
      const kindText = companionLabel(item.systemId, item.id)?.kind ?? item.body?.scienceKind ?? PLANET_KINDS[item.kind] ?? item.kind ?? badge;
      html.push(
        `<button type="button" class="warp-target-item${item.isMoon ? ' is-moon' : ''}${isCurrent ? ' is-current' : ''}" data-warp-mode="intra" data-warp-id="${item.id}" style="--warp-accent:${item.accentHex}">`
        + `<span class="warp-target-main"><i class="warp-dot"></i><span class="warp-target-text"><strong>${zhName}</strong><small>${kindText}</small></span></span>`
        + `<span class="warp-target-badge">${isCurrent ? '当前近轨' : '跃迁近轨'}</span>`
        + `</button>`,
      );
    }
    listEl.innerHTML = html.join('');
  } else {
    if (hint) hint.textContent = '选择星系跃迁。抵达时拖动画面或按 Esc 即可接管视角。';
    const currentSysId = state.view === 'solar' || state.view === 'orbit' ? (state.systemSpec?.id ?? 'sol') : (state.selectedSystemId ?? '');
    const items = buildInterstellarWarpTargets(ATLAS_SYSTEMS, currentSysId);
    const html = [];
    const flight = [], chart = [];
    for (const item of items) {
      const spec = getAtlasSystem(item.id);
      if (spec?.flightSector) flight.push({...item, name:flightSystemName(spec)});
      else chart.push(item);
    }
    for (const [label, group] of [['深空探索', flight], ['远征星图', chart]]) {
      html.push(`<h3 class="warp-group">${label} · ${group.length}</h3>`);
      for (const item of group) {
        warpTargetCache.set(`interstellar:${item.id}`, item);
        html.push(
          `<button type="button" class="warp-target-item${item.current ? ' is-current' : ''}" data-warp-mode="interstellar" data-warp-id="${item.id}" style="--warp-accent:${item.accentHex}">`
          + `<span class="warp-target-main"><i class="warp-dot"></i><span class="warp-target-text"><strong>${item.name}</strong><small>${item.subtitle}</small></span></span>`
          + `<span class="warp-target-badge">${item.current ? '当前星系' : '系外跃迁'}</span>`
          + `</button>`,
        );
      }
    }
    listEl.innerHTML = html.join('');
  }
}

renderPlanetList();

scene = new AtlasScene(canvas, {
  onPlanetSelected: id => selectPlanet(id),
  onMarker: (type, id) => {
    if (type === 'planet') selectPlanet(id);
    else if (type === 'system-planet') selectSystemPlanet(id);
    else if (type === 'moon') selectMoon(id);
    else if (type === 'neighbor-star') focusNeighborStar(id);
    else if (type === 'orion-landmark') focusOrionLandmark(id);
    else if (type === 'galaxy-system') focusGalaxySystem(id);
    else if (type === 'sentinel') toast('敌方战术目标已锁定', 'warning');
  },
  onFreeFlightStatus: info => {
    if (!state.freeFlight || !info?.hint) return;
    state.message = `自由驾驶 · ${info.hint}（W 推进 / A·D 转弯 / Q·E 侧移 / Space·Z 升降 / Shift 加力 / Esc 退出）`;
    const msgEl = document.getElementById('status-message');
    if (msgEl) msgEl.textContent = state.message;
  },
  onFreeFlightLanding: payload => {
    if (!payload?.id) return;
    const centre = scene.data?.planets?.find(item => item.body.id===payload.id)?.object.position
      ?? scene.data?.moonsAll?.find(item => item.id===payload.id)?.model.position;
    const arrival = !state.systemSpec ? captureFlyby(scene.camera,scene.freeFlight?.state,centre,payload.id) : null;
    state.freeFlight = false;
    scene.deactivateFreeFlight();
    const list = state.systemSpec?.planets ?? SOLAR_BODIES;
    let target = list.find(b => b.id === payload.id) ?? null;
    if (!target) {
      for (const b of list) {
        const m = (b.moons ?? []).find(item => item.id === payload.id);
        if (m) { target = { ...m, isMoon: true, parentId: b.id }; break; }
      }
    }
    toast(`正在切入 ${payload.name} 连续进近航线`, 'info');
    if (target) {
      if (target.isMoon) state.selectedMoon = target.id;
      else if (state.systemSpec) state.selectedSystemPlanet = target.id;
      else state.selectedPlanet = target.id;
      enterSurface(target, arrival);
    } else {
      enterSurface();
    }
  },
});
// Build the galaxy only when it will actually be visible.
const flightPreset=location.hash==='#courtyard' ? { descent:true, landed:true }
  : FLIGHT_SCENES.find(item=>location.hash==='#fly='+item.id);
if ((flightPreset?.descent && !flightPreset.landed) || flightPreset?.height>=88000) scene.prepareEarthEntry();
const flightEntry = entryFor(location.hash) ?? routeEntry(location.hash);
const startInLightChase = !location.hash || location.hash === '#chase' || location.hash === '#m1' || Boolean(flightEntry);
if (!startInLightChase && !flightPreset) scene.setState({ ...state, galaxy });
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

function ensureEncounterModel(arena = 'surface') {
  if (arena === 'orbit' && isPeacefulGrandOrbit()) return Promise.resolve(null);
  const requestToken = surfaceRequestToken;
  const seed = state.surfaceTarget?.seed ?? state.seed;
  if (encounters) {
    if (arena === 'orbit' && !isPeacefulGrandOrbit()) {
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
    encounters = new EncounterModel(seed, []);
    if (state.view === 'orbit' && !isPeacefulGrandOrbit()) {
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
  updateDestination(moon);
  warmSelectedOrbit();
  toast(`${chartName(moon)}已聚焦`, 'info');
  updateInterface();
}

function resolveAuthoredObservation(targetId) {
  if (!targetId) return null;
  if (state.systemSpec && !state.systemSpec.isCatalogPreset) return null;
  return findObservationFor(state.systemSpec?.id ?? 'sol', targetId);
}

let pendingObservationAutoOpen = null;

function renderPlanetList() {
  const host = $('#planet-list');
  if (!host) return;
  const scrollTop = host.scrollTop;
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
    const bodyObs = resolveAuthoredObservation(body.id);
    const bodyBadge = bodyObs ? `<em class="planet-obs-badge" title="含专属观测器：${bodyObs.label}">✦ 观测</em>` : '';
    button.innerHTML = `<i style="--planet-color:#${color}"></i><span>${catalogName(body)}</span>${bodyBadge}<small>${orbitLabel}</small>`;
    const selectedParentId = selectedMoon?.parentId ?? (generated ? state.selectedSystemPlanet : state.selectedPlanet);
    button.setAttribute('aria-pressed', String(body.id === selectedParentId));
    host.append(button);
    for (const moon of (body.moons ?? []).map(item => ({ ...item, parentId: body.id, parentName: body.name }))) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.moon = moon.id;
      button.className = 'planet-row moon-row';
      const moonObs = resolveAuthoredObservation(moon.id);
      const moonBadge = moonObs ? `<em class="planet-obs-badge" title="含专属观测器：${moonObs.label}">✦ 观测</em>` : '';
      button.innerHTML = `<i style="--planet-color:#${moon.color.toString(16).padStart(6, '0')}"></i><span>↳ ${catalogName(moon)}</span>${moonBadge}<small>${chartName(body)}</small>`;
      button.setAttribute('aria-pressed', String(state.selectedMoon === moon.id));
      host.append(button);
    }
  }
  const sector = state.systemSpec?.flightSector;
  const objects = state.systemSpec?.id === HOMEPORT.systemId ? [HOMEPORT,...sector.wonders] : sector?.wonders ?? [];
  for (const w of objects) {
    if (w.planetType) continue;
    const link=document.createElement('a');
    link.className='planet-row flight-object';
    link.href=flightUrl(state.systemSpec,w.id);
    link.dataset.flightObject=w.id;
    link.title=w.desc || w.kind;
    link.addEventListener('click',rememberAtlasView);
    link.addEventListener('auxclick',rememberAtlasView);
    const title=document.createElement('span'), action=document.createElement('small');
    title.textContent=w.name;
    action.textContent=w === HOMEPORT ? '天穹俯冲 ↗' : '驾驶星舰 ↗';
    link.append(document.createElement('i'),title,action);
    if (w === HOMEPORT) host.prepend(link);
    else host.append(link);
  }
  if (scrollTop) host.scrollTop = scrollTop;
  const title = state.systemSpec?.name ?? '太阳系';
  $('.catalog-panel h1').textContent = title;
  const catalogSub = $('.catalog-panel .panel-heading small');
  if (catalogSub) {
    catalogSub.textContent = state.systemSpec ? `${state.systemSpec.star.spectralClass} · ${state.systemSpec.region}` : '';
    catalogSub.hidden = !state.systemSpec;
  }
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
  updateDestination(body);
  warmSelectedOrbit();
  document.querySelectorAll('[data-system-planet]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.systemPlanet === id)));
  toast(`${body.name} 已聚焦`, 'info');
  updateInterface();
}

function focusOrionLandmark(id) {
  const lm = ORION_LANDMARK_MAP.get(id);
  if (!lm || state.view !== 'galaxy' || state.scaleId !== 10) return;
  systemRequestToken += 1;
  state.selectedSystemId = id;
  mapSelections.set(10, id);
  state.message = id === 'local-bubble'
    ? `${lm.label}（${lm.sub}）已聚焦；双击或点击“进入太阳系 · Sol”查看太阳系。`
    : `${lm.label}（${lm.sub}）已聚焦。双击进入恒星系示意，或从顶栏启航。`;
  toast(`${lm.label} 已聚焦`, 'info');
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

function showSolarSystem(deferView=false) {
  systemRequestToken += 1;
  surfaceRequestToken += 1;
  state.view = 'solar';
  state.scaleId = 8;
  state.systemSpec = null;
  state.surfaceTarget = null;
  state.surfaceReturnContext = null;
  state.orbitReturnContext = null;
  state.selectedSystemId = 'sol';
  if (ledger.visit('sol')) state.ledgerVisits = ledger.snapshot().visited;
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.currentPlanetSpec = null;
  state.surfaceTarget = null;
  state.selectedPlanet = null;
  state.catalogOpen = false;
  state.player.flying = false;
  state.player.altitude = 0;
  state.message = '点选行星或卫星查看详情，也可以直接登陆火星。';
  renderPlanetList();
  if (!deferView) updateInterface();
}

// Only galaxy picks use map aliases. Saved routes and the original 07
// branches may refer to another system with the very same unprefixed ID.
function enterMappedSystem(id) {
  const marker = state.view === 'galaxy' && state.scaleId === 5 && id !== 'sol'
    ? MILKY_WAY_EXPLORE_MAP.get(id) : null;
  return openStarSystem(marker ? 'flight-'+marker.exploreId : id);
}

// The chart can receive either a public directory ID or a saved flight ID.
// Compare the actual resolved system after an asynchronous transition.
function atlasPreset(id) {
  return getAtlasSystem(id) ?? getAtlasSystem(atlasSystemId(id));
}

async function openStarSystem(id) {
  if (id === 'sol' || id === 'local-bubble') { showSolarSystem(); return; }
  const preset = atlasPreset(id);
  const requestToken = ++systemRequestToken;
  const sourceView = state.view;
  if (preset && !preset.isSol) {
    state.systemSpec = preset;
  } else {
    const orionLm = ORION_LANDMARK_MAP.get(id);
    const mwExplore = MILKY_WAY_EXPLORE_MAP.get(id);
    const star = galaxy.find(entry => entry.id === id)
      ?? (mwExplore ? {
        id,
        name: mwExplore.name,
        starType: mwExplore.kind === 'blackhole' ? 'Kerr Black Hole' : mwExplore.kind,
        spectralClass: `${mwExplore.arm} · ${mwExplore.rKpc} kpc`,
        color: mwExplore.color,
        region: `${mwExplore.arm} · 银河系探索星域`,
        hazard: mwExplore.kind === 'blackhole' ? 88 : (mwExplore.kind === 'pulsar' ? 52 : 18),
      } : null)
      ?? (orionLm ? { id, name: orionLm.label, starType: orionLm.kind, spectralClass: orionLm.sub, color: orionLm.color, region: 'Orion–Cygnus Arm', hazard: 12 } : null)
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
  state.selectedSystemId = state.systemSpec.id;
  ledger.visit(state.selectedSystemId);
  if (state.systemSpec.flightSector) {
    const marker = Array.from(MILKY_WAY_EXPLORE_MAP.values()).find(s => s.exploreId === state.systemSpec.flightSector.id);
    if (marker) mapSelections.set(5,marker.id);
  }
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.currentPlanetSpec = null;
  state.selectedPlanet = null;
  state.view = 'solar';
  state.scaleId = 7;
  state.catalogOpen = false;
  state.surfaceTarget = null;
  state.player.flying = false;
  state.message = state.systemSpec.flightSector
    ? state.systemSpec.summary
    : `${state.systemSpec.name} · 选择行星查看环境并决定是否登陆。`;
  renderPlanetList();
  updateInterface();
}

function focusGalaxySystem(id) {
  if (state.view !== 'galaxy' || state.scaleId !== 5) return;
  const mwExplore = MILKY_WAY_EXPLORE_MAP.get(id);
  if (mwExplore) {
    systemRequestToken += 1;
    state.selectedSystemId = id;
    mapSelections.set(5, id);
    state.message = `${mwExplore.name}（${mwExplore.arm} · R≈${mwExplore.rKpc} kpc）— ${mwExplore.desc} 可双击进入恒星系、开启「星舰环游」伴飞或点顶栏进入探索版。`;
    toast(`${mwExplore.shortName} 已锁定跟拍 · 可伴飞或进入探索`, 'info');
    updateInterface();
    return;
  }
  const star = galaxy.find(entry => entry.id === id);
  if (!star) return;
  systemRequestToken += 1;
  state.selectedSystemId = id;
  mapSelections.set(5, id);
  state.message = `${star.name} 已在银河中聚焦；双击星体或选择“恒星系”尺度进入。`;
  toast(`${star.name} 已聚焦 · 双击进入恒星系`, 'info');
  updateInterface();
}

// Snapshot on navigation, after any dragging or wheel zoom since the last UI refresh.
const exploreLink = byId('entry-explore-link');
const helm = byId('flyby-helm');
let flyby = null;
function beginFlyby(dest) {
  const stage = scene.data.grandOrbit;
  if (!stage) return;
  const track = dest.flyby ? createOrbitFlyby(dest.systemId, stage.primary.position.clone(), stage.scale.radius,
    state.player, scene.camera.aspect) : {name:dest.name};
  flyby = {track,stage,time:0,brief:!dest.flyby};
  app.classList.add('orbit-film');
  helm.hidden = false;
  helm.textContent = track.name + ' · 接管驾驶';
}
function releaseFlyby() {
  if (!flyby) return;
  flyby = null;
  state.flybyPose = null;
  app.classList.remove('orbit-film');
  helm.hidden = true;
}
function moveFlyby(dt) {
  if (!flyby) return false;
  if (scene.data?.grandOrbit !== flyby.stage || state.view !== 'orbit' || reduceFlightMotion()
    || screenPad?.keys.size || state.warpMenuOpen || state.catalogOpen || state.player.camera !== 'third' ||
    ['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'].some(k=>held.has(k))) {
    releaseFlyby();
    return false;
  }
  const {track,brief} = flyby;
  flyby.time += Math.min(dt,.08);
  const u = flyby.time / (brief ? 5.4 : track.duration);
  if (u >= 1) {
    releaseFlyby();
    return false;
  }
  if (brief) {
    // Keep the player's arrival position. A short lens change and a lateral
    // move reveal the limb without starting an unsolicited guided flight.
    state.flybyPose = {brief:true,u};
  } else {
    const pose = track.sample(u,scene.camera.aspect);
    const {shipWorld:p,fwdWorld:f,bank,subtitle} = pose;
    Object.assign(state.player,{x:p.x,y:p.y,orbitY:p.y,z:p.z,yaw:Math.atan2(-f.x,-f.z),
      pitch:Math.asin(clamp(f.y,-1,1)),bank,boosting:false});
    state.flybyPose = pose;
    if (subtitle !== flyby.subtitle) {
      flyby.subtitle = subtitle;
      helm.textContent = track.name+' · '+subtitle+'　接管驾驶';
    }
  }
  return true;
}
helm.onclick = releaseFlyby;
canvas.addEventListener('pointerdown',releaseFlyby,{capture:true});
window.addEventListener('keydown',event=>{
  if (!flyby || event.ctrlKey || event.metaKey || event.altKey) return;
  releaseFlyby();
  if (event.code === 'Escape' || event.code === 'KeyP') {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
},true);
const flightSystems = byId('flight-systems');
const arrivalHelm = byId('arrival-helm');
const arrivalFlight = byId('arrival-flight');
const flightLensControl=bindFlightLens(scene.flightLens);
const arrivalThrust = byId('arrival-thrust');
arrivalThrust.onpointerdown = event => {
  if (!state.freeFlight || event.button!==0) return;
  event.preventDefault();
  arrivalThrust.setPointerCapture(event.pointerId);
  scene.freeFlight.setKey('KeyW',true);
};
arrivalThrust.onlostpointercapture = () => scene.freeFlight.setKey('KeyW',held.has('KeyW'));
const pilotKeys = new Set(['KeyW','KeyS','KeyA','KeyD','Space','KeyQ','KeyZ','KeyE',
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
function takeArrivalHelm() {
  if (!scene.data?.arrival?.pilot.ready || state.paused || atlasWarpDrive.isActive() || state.warpMenuOpen) return;
  arrivalHelm.blur();
  performAction('free-flight');
  arrivalHelm.hidden=true;
  app.classList.remove('system-arriving');
  if (empireCoreActive && empireCoreLoop.getState().stage === 'arrival' && state.freeFlight) {
    empireCoreLoop.dispatch('takeover', { mode: 'free-flight', destination: HOMEPORT.systemId });
    state.message = '接管完成 · 低空航线开放 · 锁定母港核心信号';
    toast('已接管星舰 · 帝国核心信号可扫描', 'success');
    renderEmpireCoreLoop();
    updateInterface();
  }
}
arrivalHelm.onclick = takeArrivalHelm;
function releaseArrival() {
  if (!scene?.data?.arrival || atlasWarpDrive.isActive()) return;
  scene.data.arrival=null;
  arrivalHelm.hidden=true;
  app.classList.remove('system-arriving');
}
canvas.addEventListener('pointerdown',event=>{
  if (event.button===0) takeArrivalHelm();
  else if (event.button===2) releaseArrival();
},{capture:true});
canvas.addEventListener('wheel',releaseArrival,{capture:true,passive:true});
window.addEventListener('keydown',e=>{
  if (e.code==='Escape' && !state.warpMenuOpen && !voyage.modal && app.classList.contains('system-arriving')) {
    releaseArrival();
    e.stopImmediatePropagation();
    e.preventDefault();
  }
},true);
flightSystems.options[0].textContent = '深空探索 · '+FLIGHT_SYSTEMS.length;
function flightSystemName(system) {
  return system.id === HOMEPORT.systemId ? '帝国核心 · 母港巨环' : system.shortName;
}
for (const system of FLIGHT_SYSTEMS) {
  flightSystems.add(new Option(flightSystemName(system),system.id));
}
const homeportButton = byId('homeport-ring');
homeportButton.onclick = () => {
  homeportButton.blur();
  if (atlasWarpDrive.isActive()) return;
  if (state.systemSpec?.id === HOMEPORT.systemId) {
    byId('planet-list').querySelector('[data-flight-object="homeport-ring"]').click();
    return;
  }
  state.scalesOpen=false;
  startInterstellarWarpTo(getAtlasSystem(HOMEPORT.systemId));
};
flightSystems.onchange = () => {
  const target = getAtlasSystem(flightSystems.value);
  flightSystems.blur();
  flightSystems.value=state.systemSpec?.flightSector ? state.systemSpec.id : '';
  if (!target?.flightSector || atlasWarpDrive.isActive()) return;
  state.scalesOpen=false;
  startInterstellarWarpTo(target);
};
const combatLink = document.querySelector('.entry-link--combat');
function rememberAtlasView(event) {
  const link = event?.currentTarget instanceof HTMLAnchorElement ? event.currentTarget : exploreLink;
  if (!link) return;
  const snapshot = encodeAtlasReturn(state.view === 'surface' || state.view === 'orbit'
    ? { ...state, view: 'solar', scaleId: state.systemSpec ? 7 : 8, observation: { zoom: 1 } }
    : state);
  const fragment = new URLSearchParams();
  if (snapshot) {
    fragment.set('atlas', snapshot);
    if (location.pathname.endsWith('/atlas-drift.html')) fragment.set('standalone', '1');
  }
  link.hash = fragment.toString();
}
exploreLink?.addEventListener('click', event=>{
  if (exploreLink.dataset.flyby !== 'true') return rememberAtlasView(event);
  event.preventDefault();
  if (atlasWarpDrive.isActive()) return;
  exploreLink.blur();
  const shot = arrivalShots[state.systemSpec?.id ?? 'sol'];
  const target = buildIntraSystemWarpTargets(state.systemSpec,SOLAR_BODIES)
    .find(t=>shot.subject ? t.id === shot.subject : t.isStar);
  if (!target) return;
  state.warpCamera='third';
  startIntraWarpToTarget({...target,flyby:true});
});
exploreLink?.addEventListener('auxclick', rememberAtlasView);
combatLink?.addEventListener('click', rememberAtlasView);
combatLink?.addEventListener('auxclick', rememberAtlasView);

async function restoreAtlasView(route) {
  const { scaleId, selectedSystemId: id, selectedMoon, observation } = route;
  const galactic = id && (MILKY_WAY_EXPLORE_MAP.has(id) || galaxy.some(star => star.id === id));
  if (scaleId === 7) {
    if (!id || id === 'sol' || id === 'local-bubble' ||
        !(galactic || ORION_LANDMARK_MAP.has(id) || LOCAL_STAR_NAMES.has(id) || atlasPreset(id))) return false;
    await openStarSystem(id);
    if (state.view !== 'solar' || state.selectedSystemId !== (atlasPreset(id)?.id ?? id) || !state.systemSpec) return false;
  } else {
    setScale(scaleId);
  }
  if (state.view === 'solar') {
    state.orbitMode = route.orbitMode ?? state.orbitMode;
    state.bodyScaleMode = route.bodyScaleMode ?? state.bodyScaleMode;
    state.timeScale = clamp(route.timeScale ?? 1, 0, 8);
    state.catalogOpen = route.catalogOpen;
    const planet = route.selectedSystemPlanet ?? route.selectedPlanet;
    if (selectedMoon && currentMoonEntries().some(m => m.id === selectedMoon && m.parentId === planet)) {
      selectMoon(selectedMoon);
    } else if (planet) {
      if (state.systemSpec) selectSystemPlanet(planet);
      else selectPlanet(planet);
    }
  } else if (id) {
    if (scaleId === 5 && galactic) focusGalaxySystem(id);
    else if (scaleId === 6 && LOCAL_STAR_NAMES.has(id)) focusNeighborStar(id);
    else if (scaleId === 10 && ORION_LANDMARK_MAP.has(id)) focusOrionLandmark(id);
    else return false;
  }
  syncObservation();
  Object.assign(state.observation, observation, { zoom: clamp(observation.zoom, ...observationZoomLimits(state)) });
  return true;
}

function syncObservation() {
  const { view, scaleId, selectedSystemId, selectedMoon, selectedPlanet, selectedSystemPlanet, systemSpec } = state;
  let target = null;
  if (view === 'solar') target = selectedMoon ?? selectedSystemPlanet ?? selectedPlanet;
  if (view === 'galaxy' && [5, 6, 10].includes(scaleId)) target = selectedSystemId;
  const key = JSON.stringify([view, scaleId, view === 'solar' ? systemSpec?.id ?? null : null, target]);
  if (!observations.has(key)) {
    const framing = view==='solar' && !target && systemSpec?.flightSector ? systemView(systemSpec.flightSector.id) : null;
    observations.set(key,framing ? {zoom:1,yaw:framing.yaw,pitch:framing.pitch} : {zoom:1});
  }
  state.observation = state.voyage?.camera ?? observations.get(key);
  state.observationFocused = Boolean(target);
}

function turnObservation(dx, dy) {
  const observation = state.observation;
  const orbit = state.view === 'solar' && state.observationFocused
    && (!Number.isFinite(observation.yaw) || !Number.isFinite(observation.pitch)) ? scene.orbitAngles() : null;
  const fallbackYaw = orbit?.yaw ?? (state.view === 'galaxy' ? 0.68 : 0.62);
  const fallbackPitch = orbit?.pitch ?? (state.view === 'galaxy' ? 1.02 : 0.47);
  observation.yaw = (Number.isFinite(observation.yaw) ? observation.yaw : fallbackYaw) - dx * 0.003;
  observation.pitch = clamp((Number.isFinite(observation.pitch) ? observation.pitch : fallbackPitch) + dy * 0.0025, -1.35, 1.4);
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

function orbitDisplay(body) {
  return state.orbitMode === 'au' && body.semiMajorAxisKm
    ? `半长轴约 ${(body.semiMajorAxisKm / AU_KM).toFixed(2)} AU`
    : `展示半长轴 ${body.orbit.toFixed(1)} 单位`;
}

function renderSelectedDetails() {
  const body = selectedBody();
  const moon = selectedMoonEntry();
  if (moon) {
    $('#planet-detail').innerHTML = `<strong>${catalogName(moon)}</strong><p>${chartName({ id: moon.parentId, name: moon.parentName })} 的天然卫星 · 教学示意</p><p>卫星轨道和球体半径经过视觉比例调整。</p>`;
    if (moon.description) $('#planet-detail p:last-child').textContent = moon.description;
  } else if (state.systemSpec && state.currentPlanetSpec) {
    const planet = state.currentPlanetSpec;
    if (state.systemSpec.flightSector) {
      $('#planet-detail').textContent = [planet.name,planet.environment,planet.description].filter(Boolean).join(' · ');
      return;
    }
    const companion = companionLabel(state.systemSpec.id, planet.id);
    if (companion) {
      $('#planet-detail').textContent = planet.name + ' · ' + companion.kind + ' · 近轨观测可对比双星轨道和实测光谱红移。';
      return;
    }
    if (state.systemSpec.id === 'trappist-1' && Number.isFinite(planet.observedOrbitDays)) {
      const details = $('#planet-detail');
      const title = document.createElement('strong');
      title.textContent = planet.name;
      const measured = document.createElement('p');
      measured.textContent = '实测公转周期约 ' + planet.observedOrbitDays + ' 天。';
      const modeled = document.createElement('p');
      modeled.textContent = planet.observationNote ?? '画面、地貌及大气为探索设定，并非实测。';
      details.replaceChildren(title, measured, modeled);
      return;
    }
    if (state.systemSpec.isCatalogPreset) {
      const title = document.createElement('strong');
      title.textContent = planet.name;
      const environment = document.createElement('p');
      environment.textContent = [
        planet.classification ?? '环境设定',
        Number.isFinite(planet.temperatureC) && planet.temperatureC + ' °C',
        Number.isFinite(planet.gravityG) && planet.gravityG + ' g',
      ].filter(Boolean).join(' · ');
      const note = document.createElement('p');
      note.textContent = planet.description ?? [planet.atmosphere, '探索模拟'].filter(Boolean).join(' · ');
      $('#planet-detail').replaceChildren(title, environment, note);
      return;
    }
    $('#planet-detail').innerHTML = `<strong>${planet.name}</strong><p>生成环境参数 · 程序示意</p><p>${planet.biome} · ${planet.temperatureC} °C · ${planet.gravityEarth.toFixed(2)} g</p><p>大气 ${planet.atmosphere.pressureKPa} kPa · 水面覆盖 ${(planet.water.surfaceCoverage * 100).toFixed(0)}% · ${planet.kind}</p>`;
  } else {
    if (state.systemSpec) {
      $('#planet-detail').innerHTML = '<strong>选择一颗行星</strong><p>查看环境设定和卫星。</p>';
      return;
    }
    const orbitDescription = body
      ? `${orbitDisplay(body)}。轨道为椭圆示意，天体大小与动画速度为示意。`
      : '太阳位于椭圆轨道焦点。可读模式压缩间距并增强倾角和离心率。AU 模式按半长轴比例显示。';
    $('#planet-detail').innerHTML = body
      ? body.id === 'jupiter'
        ? `<strong>${catalogName(body)}</strong><p>巨行星 · JunoCam 处理影像启发的程序云层示意</p><p>奶油与赭色云带、涡旋及大红斑结构；增强色并非肉眼自然色。</p><p>${orbitDescription}</p>`
        : `<strong>${catalogName(body)}</strong><p>${PLANET_KINDS[body.kind] ?? body.kind} · 公转周期约 ${body.period} 年</p><p>${orbitDescription}</p>`
      : `<strong>选择一颗行星</strong><p>${orbitDescription}</p>`;
  }
}

// One path for search, saved discoveries and the guided flight. Keep the
// ordinary per-target camera cache untouched during automatic playback.
function resetNavigationInput() {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  held.clear();
  cancelMove(state.motion);
  pointer = null;
  touchPointers.clear();
  firingPointer = false;
  state.aiming = false;
  previousFrame = 0;
}

async function navigate(entry, guided = false) {
  if (!guided) voyage.stop();
  resetNavigationInput();
  const { scale, systemId, bodyId, moonId, landmarkId } = entry;
  Object.assign(state, {
    paused: false, catalogOpen: false, cleanView: false, cruiserTour: false, freeFlight: false, hudHidden: false,
    archiveOpen: false, helpOpen: false, scalesOpen: false, course: null, gravityEnabled: false,
  });
  if (scale === 9) {
    const world = SOLAR_BODIES.find(body => body.id === (bodyId ?? 'earth'));
    if (!world) { toast('该目的地不在当前星表中', 'warning'); return; }
    if (state.view !== 'solar' || state.systemSpec) showSolarSystem();
    if (state.selectedPlanet !== world.id || state.selectedMoon) selectPlanet(world.id);
    enterSurface(world);
    return;
  }
  if (scale === 7 || scale === 8) {
    if (scale === 8) {
      if (!bodyId || state.view !== 'solar' || state.systemSpec) showSolarSystem();
    } else {
      const id = systemId ?? 'alpha-centauri';
      await openStarSystem(id);
      if (state.view !== 'solar' || state.selectedSystemId !== (atlasPreset(id)?.id ?? id)) return;
    }
    state.catalogOpen = !guided && Boolean(bodyId || moonId);
    if (moonId) selectMoon(moonId);
    else if (bodyId) (scale === 8 ? selectPlanet : selectSystemPlanet)(bodyId);
    else updateInterface();
    return;
  }
  if (guided) state.voyage.target = scale === 6 ? 'sol' : null;
  setScale(scale);
  if (scale === 5 && systemId) focusGalaxySystem(systemId);
  if (scale === 6 && systemId) focusNeighborStar(systemId);
  if (scale === 10 && landmarkId) focusOrionLandmark(landmarkId);
}

function observationDestination() {
  const target = selectedMoonEntry() ?? state.currentPlanetSpec ?? selectedBody();
  if (!target) return null;
  const systemId = state.selectedSystemId ?? 'sol';
  const moonId = state.selectedMoon;
  return {
    scale: state.systemSpec ? 7 : 8, systemId,
    bodyId: moonId ? target.parentId : target.id, moonId,
    name: catalogName(target),
    subtitle: (state.systemSpec?.name ?? '太阳系') + (moonId ? ' · 卫星' : ' · 行星'),
  };
}

function archiveTargetId() {
  if (state.view === 'galaxy') return [5, 6, 10].includes(state.scaleId) ? state.selectedSystemId : null;
  return state.surfaceTarget?.id ?? state.selectedMoon ?? state.currentPlanetSpec?.id ?? state.systemSpec?.id ?? state.selectedPlanet ?? 'sol';
}

function renderArchive() {
  const snapshot = ledger.snapshot();
  const unified = buildUnifiedSaveSummary(ledger);
  const targetId = archiveTargetId();
  const namedTarget = snapshot.names[targetId];
  const v2Extra = [
    unified.questsCompleted > 0 ? `任务 ${unified.questsCompleted}` : '',
    unified.suppliesCompleted > 0 ? `补给 ${unified.suppliesCompleted}` : '',
    unified.hasActiveOrder ? '在途补给 1' : '',
    unified.colonyBeacons > 0 ? `信标 ${unified.colonyBeacons}` : '',
    unified.colonyStamps > 0 ? `印章 ${unified.colonyStamps}` : '',
    unified.encountersResolved > 0 ? `遭遇 ${unified.encountersResolved}` : '',
  ].filter(Boolean).join(' · ');
  $('#archive-summary').textContent = `到访 ${snapshot.visited.length} 处 · 发现 ${snapshot.discoveries.length} 项 · 待本地归档 ${snapshot.discoveries.filter(item => !item.uploaded).length} 项${v2Extra ? ` · ${v2Extra}` : ''}${ledger.persistent === false ? ' · 当前仅保存在本会话' : ''}`;
  // 跨端在途补给调度与存档健康/故障恢复视图
  const dispatch = buildSupplyDispatchView(ledger, initialLegacyImportReport);
  const healthBox = byId('archive-health');
  const healthCopy = byId('archive-health-copy');
  const retryBtn = byId('archive-retry-save');
  if (healthBox && healthCopy && retryBtn) {
    const notices = [];
    if (dispatch.needsRetrySave) {
      notices.push('本地存储当前受限或配额已满，最新进度保存在本会话内存中，可点击下方按钮重试落盘。');
    }
    if (dispatch.hasRepairNotice) {
      const repairedAll = [...dispatch.repairedFields, ...dispatch.repairedSources];
      notices.push(`已自动隔离并修复受损存档域（${repairedAll.join('、')}），核心发现与命名已保留。`);
    }
    healthBox.hidden = notices.length === 0;
    healthCopy.textContent = notices.join(' ');
    retryBtn.hidden = !dispatch.needsRetrySave;
  }
  const supplyStats = byId('archive-supply-stats');
  const supplyDetail = byId('archive-supply-detail');
  const deliverBtn = byId('archive-supply-deliver');
  const acceptBtn = byId('archive-supply-accept');
  const cancelBtn = byId('archive-supply-cancel');
  if (supplyStats && supplyDetail && deliverBtn && acceptBtn && cancelBtn) {
    supplyStats.textContent = `完单 ${dispatch.completedCount} · ${dispatch.credits} 信用点 · 声望 ${dispatch.reputation}`;
    if (dispatch.activeOrder) {
      const o = dispatch.activeOrder;
      supplyDetail.textContent = `在途订单 ${o.id}：${o.origin} → ${o.destination}（${o.cargo}），可直接在此完成签收并同步探索端。`;
    } else if (dispatch.lastOrder) {
      supplyDetail.textContent = `最近已完成：${dispatch.lastOrder.id}（+${dispatch.lastOrder.reward} 信用点），可随时接取下一单。`;
    } else {
      supplyDetail.textContent = '当前无在途补给单，可在探索版双弧港或此处接取补给单。';
    }
    deliverBtn.hidden = !dispatch.canDeliver;
    acceptBtn.hidden = !dispatch.canAccept;
    cancelBtn.hidden = !dispatch.canCancel;
  }
  const renameInput = $('#rename-input');
  renameInput.disabled = $('[data-action="rename-target"]').disabled = !targetId;
  renameInput.placeholder = targetId ? '输入本地名称' : '请先选中天体';
  if (document.activeElement !== renameInput) renameInput.value = namedTarget ?? '';
  $('#cargo-list').textContent = `货舱 · ${RESOURCE_KEYS.map(key => `${key} ${snapshot.inventory[key]}`).join(' · ')}`;
  const list = $('#archive-list');
  list.replaceChildren();
  for (const item of snapshot.discoveries.slice(-18).reverse().map(discoveryForDisplay)) {
    const destination = voyage.fromRecord(item);
    const driftId=item.context?.driftBody;
    const revisit=typeof driftId==='string' && /^[a-z0-9-]{1,64}$/.test(driftId);
    const row = document.createElement(revisit || destination ? 'button' : 'div');
    if (revisit) {
      row.title='驾驶星舰重访 '+item.name;
      row.addEventListener('click',()=>{
        const link=document.createElement('a');
        link.href='./explore/atlas-explore.html?roam='+encodeURIComponent(driftId);
        rememberAtlasView({currentTarget:link});
        location.href=link.href;
      });
    } else if (destination) {
      row.title = '返回 ' + destination.name;
      row.addEventListener('click', () => navigate(destination));
    }
    const sourceLabel = item.kind === '远征' && item.context?.world ? ' · ' + item.context.world
      : item.context?.source === 'procedural-generated-illustration' ? ' · 程序生成示意' : '';
    row.textContent = `${item.uploaded ? '已归档' : '未归档'} · ${item.kind} · ${item.name}${sourceLabel}`;
    list.append(row);
  }
  if (!snapshot.discoveries.length) list.textContent = '尚无发现记录。扫描地点、生态或资源即可添加档案。';
}

const windmill = createWindmillPlay({
  state, audio, toast, atHatch, reset:resetGroundMotion, exitRoom:toggleFutureBaseInterior,
  groundInfo:() => scene?.getFutureGroundInfo?.(),
  pulse:() => scene.triggerScanPulse(state.player.x,state.player.z),
  record:(id,kind,name,route) => recordDiscovery(id,kind,name,{ world:'地球地表', route }),
});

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

function updateDestination(target) {
  const destination = observationDestination();
  if (destination) {
    recordDiscovery('chart:' + destination.systemId + ':' + target.id, '观测', destination.name, { destination });
  }
  const name = worldDisplayName(target);
  state.message = state.cruiserTour
    ? `星舰正在伴飞${name}。选择其他天体可切换目标。`
    : orbitOnly(target) ? `已选中${name} · 无可登陆地表，前往近轨观测。`
    : `已选中${name}。双击天体或点“抵近第一视角”可系内跃迁近轨，或直接登陆${name}。`;
}

function selectPlanet(id) {
  const body = SOLAR_BODIES.find(entry => entry.id === id);
  if (!body) return;
  state.selectedPlanet = id;
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.currentPlanetSpec = null;
  state.surfaceTarget = null;
  updateDestination(body);
  warmSelectedOrbit();
  toast(`${chartName(body)}已聚焦`, 'info');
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

function reduceFlightMotion() {
  return state.userReducedMotion || reducedMotion.matches;
}

function setApproach(direction, level, hold = false, entryView = null) {
  state.shipLens = null;
  state.groundLens.orbit = null;
  if (state.futureBaseInterior) {
    scene?.getFutureGroundInfo?.()?.setInteriorOpen?.(false);
    state.futureBaseInterior = false;
  }
  state.course = null;
  leaveWindmill(state.survey);
  resetGroundMotion();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  Object.assign(state.survey, { navigate: false, syncing: false, training: false, walk:null, indoors:false });
  const world = flightWorld(state.surfaceTarget,state.surfaceTarget?.isMoon,state.systemSpec?.id);
  if (world && entryView) level = ORBIT_LEVEL * entryView.fraction;
  state.approach = { level, direction, hold, look: 0, tilt: 0, last: world && entryView ? null : performance.now(),
    world, turn:0, entryView:world ? entryView : null };
  Object.assign(state.player, {
    flying: true, altitude: level, x: 0, z: 7, yaw: 0, pitch: 0, jetpackHeight: 0,
    jetpackVel: 0, jetpacking: false, camera: world && entryView?.first ? 'first' : 'third', throttle: 40, flightSpeed: 0, bank: 0,
  });
  state.portrait = null;
  state.followMode = 'rear';
  state.aiming = false;
  state.message = direction > 0 ? '停机坪已接管 · 升空进入轨道' : '自动进近 · 穿越高空后在前哨站着陆';
}

function finishApproach() {
  const route = state.approach;
  if (!route) return;
  state.approach = null;
  if (route.direction > 0) {
    Object.assign(state.player, { yaw: 0, pitch: -0.06, bank: 0, throttle: 0, flightSpeed: 0 });
    if (route.world) Object.assign(state.player, marsReturnPose(state.player));
    enterOrbitMode({ direct: true, fromPad: true, preferCamera: route.world ? state.player.camera : 'third' });
    return;
  }
  resetGroundMotion();
  Object.assign(state.player, { flying: false, altitude: 0, x: 0, z: 0, pitch: 0, yaw: 0, throttle: 0, flightSpeed: 0, camera: 'third' });
  const hatch = state.survey.sites[0].hatch;
  if (hatch && (route.boarded || route.manual)) Object.assign(state.player, hatch);
  state.message = state.surfaceTarget.name + (state.survey?.solarOnly ? ' · 已着陆，扫描科研设备' : ' · 已着陆，扫描生命信号');
  updateInterface();
}

function openEarthHelm() {
  if (state.paused) return;
  if (state.view === 'orbit') {
    if (state.orbitBody?.id==='earth' && !state.orbitBody.procedural) enterSurface(null,null,true);
    return;
  }
  if (state.view !== 'surface' || state.surfaceTarget?.id !== 'earth') return;
  if (!state.approach && !boardShip()) return;
  if (takeEarthHelm(state.approach)) {
    state.player.camera = 'third';
    state.shipLens = null;
    state.message = '自由飞行 · 第三人称 · 拖动环视，N 追尾，V 切换，W 推进，A / D 转弯';
    updateInterface();
  }
}

const flightMenu=byId('flight-scene');
async function openCloudLab(startId) {
  const {installCloudLab}=await import('./scene/clouds/lab.js');
  installCloudLab(requestAppFrame,launchFlightScene,startId,()=>scene.data?.approach?.entryDome);
}
if (new URLSearchParams(location.search).get('cloudLab') === '1') openCloudLab(flightPreset?.id);
flightMenu.add(new Option('云层组件库 · 地球','cloud-lab'));
for (const preset of FLIGHT_SCENES) {
  flightMenu.add(new Option(preset.label,preset.id));
}
flightMenu.addEventListener('change',()=>{
  const lab=flightMenu.value==='cloud-lab';
  const preset=FLIGHT_SCENES.find(item=>item.id===flightMenu.value);
  flightMenu.selectedIndex=0;
  flightMenu.blur();
  if (lab) {
    const start=FLIGHT_SCENES.find(item=>item.id==='cirrus');
    launchFlightScene(start);
    openCloudLab(start.id);
  } else if (preset) launchFlightScene(preset);
});

function launchFlightScene(preset) {
  if (atlasWarpDrive.isActive()) return;
  voyage.stop();
  stopWonderGrandTour(true);
  resetNavigationInput();
  if (state.freeFlight) scene.deactivateFreeFlight();
  Object.assign(state,{freeFlight:false,cruiserTour:false,paused:false,portrait:null,approach:null,
    warpMenuOpen:false,orbitBody:null,flybyPose:null,cleanView:false,course:null,gravityEnabled:false,
    archiveOpen:false,helpOpen:false,scalesOpen:false,hudHidden:false,wonderCodexOpen:false});
  showSolarSystem(true);
  state.selectedPlanet=preset.body==='moon' ? 'earth' : preset.body ?? 'earth';
  if (preset.body==='moon') state.selectedMoon='moon';
  if (preset.descent) {
    enterSurface();
    if (preset.landed && state.approach) finishApproach();
  }
  else if (preset.body) enterOrbitMode({direct:true,preferCamera:'third'});
  else {
    enterSurface(null,null,true);
    // Scenic route presets own their light state. This keeps the volcanic
    // panorama readable after a previous night flight while preserving the
    // deliberate moonlit city route.
    state.sunPreset = preset.night ? 'night' : 'day';
    const route=state.approach;
    route.manual=createEarthFreeFlight({...preset,z:7-(preset.north ?? 0)});
    if (preset.polarLatitude) route.manual.polarSite=preset.polarLatitude*Math.PI/180;
    route.manual.anchor={x:0,z:7,longitude:0,crossTrack:0,rotation:0,time:0};
    route.level=ORBIT_LEVEL*flightProfile('earth').join(preset.height);
    state.player.altitude=route.level;
    state.player.throttle=0;
    updateInterface();
  }
  requestAppFrame();
}

function cycleShipVariant() {
  const current = SHIP_IDS.indexOf(state.shipVariant);
  const next = SHIP_IDS[(current + 1 + SHIP_IDS.length) % SHIP_IDS.length];
  state.shipVariant = next;
  scene.setShipVariant(next);
  byId('ship-variant-btn').blur();
  const label = SHIP_BY_ID[next]?.label ?? next.toUpperCase();
  state.message = `舰体已接管 · ${label} · ${SHIP_BY_ID[next]?.role ?? ''}`;
  toast(`已切换可驾驶舰体 · ${label}`, 'info');
  updateInterface();
  requestAppFrame();
}

function switchHelmRoute() {
  const route=state.approach;
  if (!route?.manual?.nav?.switchable || state.paused) return;
  steerWindRoute(route.manual,state.survey?.windmill,true);
  updateApproachHUD();
  requestAppFrame();
}

function parkEarthHelm() {
  const route=state.approach;
  if (!route?.manual || !earthHelmStatus(route).contact) return;
  route.direction=-1;
  finishApproach();
}

function changeFlight(direction) {
  if (state.view !== 'surface' || state.paused) return;
  const current = state.approach;
  if (current?.manual) return;
  if (!current && direction < 0) return;
  if (!current && !boardShip()) return;
  const route = state.approach;
  route.hold = false;
  route.direction = direction;
  if (direction>0) route.reveal=0;
  route.last = performance.now();
  state.message = direction > 0 ? '自动爬升 · 前往轨道' : '自动进近 · 返回前哨站';
  if (reduceFlightMotion()) finishApproach();
  else updateInterface();
}

function toggleHover() {
  if (!state.approach || state.paused) return;
  state.approach.hold = !state.approach.hold;
  state.approach.last = performance.now();
  updateApproachHUD();
}

function updateApproachHUD() {
  updateSurveyHUD();
  fieldHUD.sync();
  const surface = state.view === 'surface';
  const orbit = state.view === 'orbit';
  const route = surface && state.approach;
  app.dataset.camera = state.player.camera;
  app.dataset.manualContact = route?.manual?.contact ? 'true' : 'false';
  // data-view is reserved for the global navigation dispatcher. A wrapper
  // with that attribute consumes all its descendants' flight commands.
  byId('expedition-approach').dataset.camera = state.player.camera;
  const seat = !!route?.manual && state.player.camera==='cockpit';
  byId('helm-vector').hidden = !route?.manual;
  byId('helm-sight').hidden = !seat;
  byId('helm-cycle').hidden = !route?.manual?.nav?.switchable;
  if (!route?.manual) delete app.dataset.helm;
  updateEarthFlightDisplay(byId('app'),route?.manual,state.reduceEffects || state.userReducedMotion);
  const panel = byId('expedition-strip');
  panel.hidden = !surface && !orbit;
  if (panel.hidden) return;
  panel.classList.toggle('in-transit', Boolean(route));
  const weather = scene.data?.conditions;
  const airless = Boolean(scene.data?.biome?.airless);
  const setText = (id, text) => {
    const el = byId(id);
    if (el.textContent !== text) el.textContent = text;
  };
  byId('expedition-weather').hidden = !surface || Boolean(route);
  byId('expedition-weather').disabled = airless;
  byId('expedition-portrait').hidden = !surface || Boolean(route) || ridingLunarLink();
  const follow = byId('follow-view');
  follow.hidden = !surface || !!state.portrait || !!route || state.player.flying || state.player.camera !== 'third';
  if (follow.value !== state.followMode) follow.value = state.followMode;
  const swap = byId('swap-shoulder');
  swap.hidden = follow.hidden || !!state.course;
  const side = state.groundLens.side < 0 ? '左肩' : '右肩';
  setText('swap-shoulder', side + ' · O');
  const hint = side + ' ' + Math.round(state.groundLens.zoom*100) + '% · O 换肩 · 滚轮或双指调距 · N 复位';
  if (swap.title !== hint) swap.title = hint;
  byId('pose-view').hidden = !surface || !state.portrait || Boolean(route);
  if (surface && state.portrait) setTextForPose();
  byId('expedition-approach').hidden = !route;
  app.classList.toggle('earth-manual-flight', Boolean(route?.manual));
  const canLandFromOrbit = orbit && !orbitOnly(state.orbitBody);
  const spectral = orbit && canSoundJupiter(state.orbitBody);
  const earth = orbit ? state.orbitBody : state.surfaceTarget;
  byId('expedition-earth-helm').hidden = earth?.id!=='earth' || !!earth.procedural || !!route?.manual || route?.reveal>0
    || (surface && !route && (!atHatch() || !!state.portrait || state.futureBaseInterior || !!state.course));
  byId('earth-helm-hint').hidden = !route?.manual;
  byId('earth-helm-touch').hidden = !route?.manual;
  byId('expedition-land').hidden = !(canLandFromOrbit || spectral);
  if (orbit) {
    if (spectral) setText('expedition-land', channelLabels[instrumentBand(scene)?.value ?? 0]);
    else if (canLandFromOrbit) setText('expedition-land', '引导登陆 · ' + worldDisplayName(state.orbitBody));
    return;
  }
  if (route) {
    if (route.manual) {
      const status = earthHelmStatus(route);
      const nav = route.manual.nav ?? steerWindRoute(route.manual,state.survey?.windmill);
      showHelm(app,route,status,nav,seat,reduceFlightMotion());
      setText('route-stage',route.manual.pullUp ? '拉起 · 地形接近' : status.orbit ? '近地空间' : nav.complete ? '航线完成 · 已返航' : nav.cue.returning ?
        (status.contact ? '已停稳 · X 离座' : '停机坪 '+status.range) : nav.cue.name+' · '+(nav.cue.index+1)+' / '+nav.cue.total);
      setText('earth-helm-hint',status.turning
        ? 'A/D 转弯 · Q/E 侧移 · Space/Z 俯仰 · Shift 加力 · S 减速 · P 悬停'
        : 'W 推进 · A/D 转弯 · Q/E 侧移 · Space/Z 升降 · 拖动环顾 · V 视角');
      setText('route-altitude',status.text);
      syncFlightConsole(route,ORBIT_LEVEL,{height:route.manual.height,speed:status.speed/3.6});
      byId('route-gauge').value = route.level * 100 / ORBIT_LEVEL;
      byId('expedition-approach').classList.add('mars-route');
      setText('hold-label',route.hold ? '继续' : '悬停');
      setText('reverse-label','切换光照');
      setText('skip-label','停泊');
      byId('route-skip').disabled=!status.contact;
      return;
    }
    byId('route-skip').disabled=false;
    const stage = route.reveal>0 ? '地球全景' : approachLabel(route.level, airless, route.direction, route.world==='mars' ? 'dust' : scene.data?.approach?.medium, route.world);
    const altitude = Math.round(route.level * 100 / ORBIT_LEVEL);
    setText('route-stage', (route.hold ? '悬停' : route.world && route.turn > 0 && route.turn < 1 ? '转向' : route.direction < 0 ? '下降' : '爬升') + ' · ' + stage);
    const gauge = byId('route-gauge');
    gauge.value = altitude;
    gauge.setAttribute('aria-label',route.world ? '地面至轨道的航程位置' : '相对高度');
    byId('expedition-approach').classList.toggle('mars-route', Boolean(route.world));
    const reading=route.world ? flightTelemetry(route.level,ORBIT_LEVEL,route) : {text:altitude+' %'};
    setText('route-altitude',reading.text);
    syncFlightConsole(route,ORBIT_LEVEL,reading);
    setText('hold-label', route.hold ? (route.direction > 0 && route.level < 2 ? '起飞' : '继续') : '悬停');
    setText('reverse-label', route.direction < 0 ? '返航升空' : '返回地面');
    setText('skip-label', route.direction < 0 ? '立即着陆' : '直达轨道');
  } else {
    const mode = { auto: '自动', storm: '风暴', clear: '晴朗' }[state.weatherMode];
    setText('expedition-weather', airless ? '近真空' : mode + ' · ' + (weather?.label ?? '气象'));
    setText('expedition-portrait', state.portrait ? '返回跟随' : '角色环视');
  }
}

function setTextForPose() {
  const option = byId('pose-view').querySelector('option[value="scan"]');
  const label = state.survey?.courtyard ? '举书扫描' : '查看腕仪';
  if (option.textContent !== label) option.textContent = label;
}

function canFramePlayer() {
  return state.view === 'surface' && !state.paused && !state.approach && !state.player.flying
    && !state.portrait && !state.course && state.player.camera === 'third';
}

function framePlayer(delta) {
  if (!canFramePlayer()) return;
  if (delta != null && state.groundLens.orbit) {
    const orbit=state.groundLens.orbit;
    orbit.zoom=clamp(orbit.zoom*Math.exp(delta),.4,2.3);
  } else if (delta == null) {
    state.groundLens.orbit = null;
    state.groundLens.side *= -1;
    if (state.followMode !== 'rear') changeFollow('rear');
  } else {
    state.groundLens.zoom = clamp(state.groundLens.zoom * Math.exp(delta), .56, 1.42);
  }
  requestAppFrame();
}
byId('swap-shoulder').addEventListener('click', event => {
  framePlayer();
  event.currentTarget.blur();
});

function changeFollow(mode) {
  const select = byId('follow-view');
  if (select.hidden || state.view !== 'surface' || state.paused || state.approach || state.portrait) return;
  if (mode) select.value = mode;
  else select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
  state.groundLens.orbit = null;
  state.followMode = select.value;
  atlasControls?.sync();
  select.blur();
  requestAppFrame();
}
byId('follow-view').addEventListener('change', event => changeFollow(event.target.value));

byId('pose-view').addEventListener('change', event => {
  if (!state.portrait) return;
  state.portrait.preview = { name:event.target.value, elapsed:0 };
  event.target.blur();
  requestAppFrame();
});

// Leaving a pose preview on movement keeps its lens, never its sampled pose.
function followLiveMotion() {
  state.groundLens.orbit = groundOrbit(state.player, state.portrait);
  state.portrait = null;
  updateInterface();
}
function togglePortrait() {
  if (ridingLunarLink() || state.approach) return;
  if (state.view !== 'surface' || state.player.flying || state.paused) return;
  const crew = scene.getFutureGroundInfo()?.crew;
  if (!state.portrait && crew && !crew.controlledBound) {
    toast(crew.crewFailed ? '角色载入失败，暂时使用第一人称' : '角色载入中，稍后可查看近景', 'info');
    return;
  }
  state.player.camera = 'third';
  state.survey.navigate = false;
  state.groundLens.orbit = null;
  state.portrait = state.portrait ? null : {
    angle:'portrait', zoom:1, yaw:state.player.yaw + Math.PI, pitch:.08, preview:{name:'idle',elapsed:0},
  };
  byId('pose-view').value = 'idle';
  state.aiming = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  updateInterface();
}

function soundJupiter() {
  if (state.view !== 'orbit' || !canSoundJupiter(state.orbitBody) || state.paused || atlasWarpDrive.isActive()) return false;
  const band = instrumentBand(scene);
  if (!band) { toast('等待木星云层成像', 'info'); return false; }
  band.value = (band.value + 1) % channelLabels.length;
  let note = channelNotes[band.value];
  if (!band.value) {
    const id = 'instrument:sol:jupiter:methane';
    const seen = state.discoveredIds.has(id);
    if (recordDiscovery(id,'观测','木星 · 甲烷双波段云层对照（模拟）',{
      site:'jupiter', world:'木星', destination:{scale:8,systemId:'sol',bodyId:'jupiter',name:'木星'},
    }) && !seen) note += ledger.persistent === false ? ' · 本次会话已记录' : ' · 已收入图鉴';
  }
  toast(note, 'info');
  scene.renderDirty = true;
  updateApproachHUD();
  requestAppFrame();
  return true;
}

function enterSurface(target = null, arrival = null, manualEarth = false) {
  state.futureBaseInterior = false;
  state.futureBasePreviousCamera = 'third';
  const stage = scene.data?.grandOrbit;
  if (state.view==='orbit' && !target && !orbitOnly(state.orbitBody) && stage &&
      (stage.band || stage.transferBand || orbitDistance(stage,state.player)>orbitRange(stage,0)*1.001)) {
    if (!stage.transferBand?.onArrival) selectOrbitBand(0,()=>enterSurface(null,arrival,manualEarth));
    return true;
  }
  if (state.view === 'orbit' && !target && orbitOnly(state.orbitBody)) {
    if (canSoundJupiter(state.orbitBody)) return soundJupiter();
    toast('无可登陆地表 · 请在近轨观测', 'info');
    return false;
  }
  if (state.view === 'surface' && (!target || target.id === state.surfaceTarget?.id)) {
    if (state.approach) changeFlight(-1);
    return true;
  }
  target = resolveLandingTarget(target);
  if (!target) {
    toast('请先选择一颗行星或卫星', 'warning');
    return false;
  }
  if (orbitOnly(target)) {
    if (state.view !== 'solar' || atlasWarpDrive.isActive()) return false;
    const selected = resolveCurrentOrbitWarpTarget();
    if (!selected || selected.id !== target.id || selected.isMoon) return false;
    // Use the existing warp, camera and return context, never create a surface.
    return startIntraWarpToTarget(selected);
  }
  const procedural = Boolean(target.procedural || (state.systemSpec && (state.systemSpec.planets.includes(target) || target.isMoon)));
  const isMoon = Boolean(target.isMoon || selectedMoonEntry()?.id === target.id);
  const displayName = worldDisplayName(target);
  systemRequestToken += 1;
  surfaceRequestToken += 1;
  const entryView = state.view === 'orbit' && !procedural
    ? captureEntryView(scene, state.player) : arrival;
  // The arrival panorama intentionally hides the ship. Carry its bearing,
  // pitch and field of view into guidance, then ease out to exterior chase.
  // Manual helm and explicit camera changes during entry remain independent.
  if (!manualEarth && state.view === 'orbit' && entryView?.first &&
      flightWorld(target, isMoon, state.systemSpec?.id) === 'earth') entryView.first = false;
  if (target.id==='earth' && !isMoon && !procedural && !manualEarth && !reduceFlightMotion()) {
    scene.prepareEarthEntry();
  }
  if (manualEarth && entryView) entryView.first = false;
  const resume = state.view === 'orbit' && state.surfaceTarget?.id === target.id && state.surfaceReturnContext;
  if (resume) {
    state.view = 'surface';
    state.paused = false;
    state.scaleId = 9;
    setApproach(-1, ORBIT_LEVEL, false, entryView);
    if (manualEarth) takeEarthHelm(state.approach);
    if (!manualEarth && reduceFlightMotion()) finishApproach();
    else updateInterface();
    return true;
  }
  state.surfaceReturnContext = captureSolarContext();
  state.weatherMode = 'auto';
  state.sunPreset = 'auto';
  const gravityG = surfaceGravity({ ...target, procedural }, isMoon);
  state.surfaceTarget = {
    id: target.id,
    name: displayName,
    rawName: target.name,
    expeditionSite: target.expeditionSite,
    visualBody: { id: target.id, color: target.color ?? 0x9fa3b3, material: isMoon ? 'rocky' : target.material, kind: target.kind },
    ...(isMoon && target.id === 'io' ? { systemId:target.systemId ?? state.systemSpec?.id, parentId:target.parentId } : {}),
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
  state.survey = createSurvey(state.surfaceTarget, state.discoveredIds);
  if (flightWorld(state.surfaceTarget, isMoon, state.systemSpec?.id) === 'earth') {
    prepareCourtyard(state.survey);
    state.survey.windmill = createWindmillTask(state.discoveredIds);
  }
  state.course = null;
  state.ground = (x, z) => terrainHeight(x, z, state.surfaceTarget.seed);
  resetGroundMotion();
  state.markers = state.survey.sites;
  state.damagePops = [];
  state.oxygen = 100;
  state.player.x = 0;
  state.player.y = 0;
  state.player.z = 0;
  state.player.orbitY = 0;
  state.followMode = 'rear';
  state.groundLens = { side:1, zoom:1 };
  state.player.altitude = 0;
  state.player.flightSpeed = 0;
  state.player.throttle = 0;
  state.player.flying = false;
  state.player.yaw = 0;
  state.player.pitch = 0;
  Object.assign(state.player, { jetpackHeight: 0, jetpackVel: 0, jetpacking: false, camera: 'third' });
  state.aiming = false;
  state.paused = false;
  state.catalogOpen = false;
  state.view = 'surface';
  state.scaleId = 9;
  ledger.visit(target.id, { surface: true });
  state.ledgerVisits = ledger.snapshot().visited;
  state.message = displayName + ' · 光穹计划';
  if (manualEarth || !reduceFlightMotion()) setApproach(-1, ORBIT_LEVEL, false, entryView);
  if (manualEarth) takeEarthHelm(state.approach);
  else if (state.approach?.world==='earth' && !entryView) {
    state.approach.reveal=EARTH_REVEAL_SECONDS;
    state.approach.last=null;
  }
  updateInterface();
  return true;
}

function selectOrbitBand(band,onArrival=null) {
  const stage=scene.data?.grandOrbit;
  if (!stage || state.view!=='orbit' || atlasWarpDrive.isActive() || state.flybyPose ||
      state.orbitBody?.isStar || stage.phenomenon) return;
  resetNavigationInput();
  flyToBand(stage,state.player,band,reduceFlightMotion(),onArrival);
  syncOrbitTools();
  requestAppFrame();
}

function orbitBandLabel(stage) {
  if (!stage || state.orbitBody?.isStar || stage.phenomenon) return '轨道观测';
  const band=orbitBands[stage?.band ?? 0];
  return stage.transferBand ? '转入'+band : band;
}

function orbitReadout() {
  const p=state.player, stage=scene.data?.grandOrbit;
  const label=orbitBandLabel(stage);
  const distance=stage?.scale.flightWorld ? `${Math.round(p.altitude).toLocaleString('zh-CN')} km`
    : stage ? ((stage.getSurfaceDistance({x:p.x,y:p.orbitY,z:p.z})/stage.scale.radius)+1).toFixed(2)+' R' : '';
  return `${label} · ${distance} · 油门 ${Math.round(p.throttle)}% · ${p.camera==='first' ? '第一视角' : '追尾视角'}`;
}

function syncOrbitTools() {
  const tools=byId('orbit-tools');
  tools.hidden=state.view!=='orbit' || atlasWarpDrive.isActive();
  if (tools.hidden) return;
  const stage=scene.data?.grandOrbit;
  const location=byId('location');
  location.textContent=location.dataset.orbitName+' · '+orbitBandLabel(stage);
  byId('orbit-bands').hidden=!stage || !!state.orbitBody?.isStar || !!stage.phenomenon;
  for (const button of tools.querySelectorAll('[data-band]')) {
    button.setAttribute('aria-pressed',String(Number(button.dataset.band)===(stage?.band ?? 0)));
  }
  byId('orbit-details').setAttribute('aria-expanded',String(!!state.orbitDetails));
  tools.classList.toggle('show-details',!!state.orbitDetails);
}

function isPeacefulGrandOrbit() {
  // 主图谱超级巨无霸近轨默认为纯探索级和平观星（太阳系严格零外星敌机/红框干扰，战斗请走独立星际战斗模块）
  return state.view === 'orbit';
}

function enterOrbitMode({ direct = false, fromPad = false, preferCamera = 'first', targetSpec = null } = {}) {
  state.shipLens = null;
  if (state.view === 'surface' && !fromPad) {
    changeFlight(1);
    return true;
  }
  const fromSurface = state.view === 'surface';
  if (!fromSurface && state.view !== 'orbit') {
    if (!state.systemSpec && !state.selectedPlanet && !state.selectedMoon && !targetSpec) {
      state.selectedPlanet = 'mars';
    }
    state.orbitReturnContext = captureSolarContext();
  } else if (fromSurface) {
    state.orbitReturnContext = state.surfaceReturnContext ?? captureSolarContext();
  }
  systemRequestToken += 1;
  surfaceRequestToken += 1;
  state.view = 'orbit';
  state.orbitDetails=false;
  if (targetSpec) {
    state.orbitBody = targetSpec;
  } else {
    const moon = selectedMoonEntry();
    if (moon) {
      const parent = (state.systemSpec?.planets ?? SOLAR_BODIES).find((p) => (p.moons ?? []).some((m) => m.id === moon.id));
      state.orbitBody = { ...moon, isMoon: true, parentId: parent?.id ?? state.selectedPlanet ?? null };
    } else {
      state.orbitBody = state.surfaceTarget?.visualBody ?? state.currentPlanetSpec ?? selectedBody();
    }
  }
  if (!fromPad) {
    Object.assign(state.player, { x: 0, z: 0, yaw: 0, pitch: -0.06, bank: 0, camera: preferCamera });
  } else {
    state.player.camera = preferCamera;
  }
  state.scaleId = 9;
  state.player.flying = true;
  state.player.altitude = flightProfile(flightWorld(state.orbitBody,state.orbitBody?.isMoon ?? Boolean(state.selectedMoon),state.systemSpec?.id))?.orbitKm ?? ORBIT_LEVEL;
  state.player.flightSpeed = direct ? 0 : Math.max(18, state.player.flightSpeed);
  state.player.throttle = direct ? 0 : Math.max(12, state.player.throttle);
  state.player.orbitY = 0;
  state.paused = false;
  state.catalogOpen = false;
  state.warpMenuOpen = false;
  state.aiming = false;
  const orbitBodyName = state.orbitBody?.isStar ? (state.orbitBody.name || '主恒星') : worldDisplayName(state.orbitBody);
  state.message = `${orbitBodyName ?? '行星'} · V 视角 · G 跃迁 · ${orbitControlHint(state.orbitBody)}`;
  updateInterface();
  return true;
}

function setView(view) {
  if (!['galaxy', 'solar', 'surface', 'orbit'].includes(view)) return;
  if (view === 'solar') {
    if (state.view === 'solar' && state.systemSpec) openStarSystem(state.systemSpec.id);
    else showSolarSystem();
    return;
  }
  if (view === 'surface') { enterSurface(); return; }
  if (view === 'orbit') { enterOrbitMode({ direct: true }); return; }
  setScale(5);
}

function setScale(id) {
  const scale = Number(id);
  if (!Number.isInteger(scale) || scale < 0 || scale > 10) return;
  systemRequestToken += 1;
  state.paused = false;
  state.aiming = false;
  if (scale === 8) { showSolarSystem(); return; }
  if (scale === 7) {
    const currentId = state.selectedSystemId && state.selectedSystemId !== 'sol'
      ? state.selectedSystemId
      : (mapSelections.get(5) && mapSelections.get(5) !== 'sol' ? mapSelections.get(5) : 'alpha-centauri');
    enterMappedSystem(currentId);
    return;
  }
  if (scale === 9) { enterSurface(); return; }
  surfaceRequestToken += 1;
  state.surfaceTarget = null;
  state.surfaceReturnContext = null;
  state.orbitReturnContext = null;
  state.scaleId = scale;
  state.view = 'galaxy';
  state.currentPlanetSpec = null;
  state.selectedSystemPlanet = null;
  state.selectedMoon = null;
  state.selectedPlanet = null;
  state.catalogOpen = false;
  state.player.flying = false;
  state.player.altitude = 0;
  const pin = locateFlightSystem(state.selectedSystemId, scale, ORION_ARM_LANDMARKS);
  if (!state.voyage && pin?.scale === scale) mapSelections.set(scale, pin.systemId);
  state.selectedSystemId = state.voyage ? state.voyage.target : mapSelections.get(scale) ?? null;
  state.message = scale === 5
    ? '银河系 · 选择太阳系所在恒星，继续向邻域探索。'
    : `${SCALE_LABELS[scale]} · 拖动视角继续探索相邻尺度。`;
  updateInterface();
}

function updateInterface() {
  fieldHUD.sync();
  if (state.view !== 'surface') {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    state.approach = null;
    state.portrait = null;
  }
  app.classList.toggle('approaching', Boolean(state.approach));
  app.classList.toggle('field-eye', state.view === 'surface' && !state.approach && state.player.camera === 'first');
  app.classList.toggle('viewing-suit', Boolean(state.portrait));
  syncObservation();
  const showGalaxySettings = state.view === 'galaxy' && state.scaleId === 5;
  if (!showGalaxySettings) galaxySettings.open = false;
  galaxySettings.hidden = !showGalaxySettings;
  const body = selectedBody();
  const selectedSystemBody = state.currentPlanetSpec;
  const selectedMoon = selectedMoonEntry();
  const activeTarget = selectedMoon ?? selectedSystemBody ?? body;
  const activeBodyName = activeTarget ? chartName(activeTarget) : '火星';
  const savedDisplayName = ledger.snapshot().names[archiveTargetId()];
  const orbitTargetName = state.orbitBody?.isStar ? (state.orbitBody.name || '主恒星') : (savedDisplayName ?? state.surfaceTarget?.name ?? activeBodyName);
  if (state.view==='orbit') byId('location').dataset.orbitName=orbitTargetName;
  const labels = { galaxy: '银河总览', solar: '太阳系', surface: `${savedDisplayName ?? state.surfaceTarget?.name ?? '火星'} 地表`, orbit: orbitTargetName };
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
  atlasControls?.sync();
  byId('map-scales').setAttribute('aria-expanded',String(state.scalesOpen));
  const scaleDrawerBtn = byId('scale-drawer-btn');
  if (scaleDrawerBtn) scaleDrawerBtn.setAttribute('aria-expanded', String(Boolean(state.scalesOpen)));
  const missionPanel = byId('mission-panel');
  if (missionPanel) {
    const collapsed=state.view==='orbit' ? !state.orbitDetails : Boolean(state.missionCollapsed);
    missionPanel.classList.toggle('collapsed',collapsed);
    const collapseBtn = missionPanel.querySelector('[data-action="toggle-mission"]');
    if (collapseBtn) {
      collapseBtn.setAttribute('aria-expanded',String(!collapsed));
      collapseBtn.setAttribute('aria-label',collapsed ? '展开任务卡片' : '收起任务卡片');
      collapseBtn.textContent = collapsed ? '+' : '—';
    }
  }
  if (state.view !== 'solar' && state.view !== 'galaxy') hudOverlays.updateScaleRuler(null);
  updateTacticalCompass();
  const systemName = state.systemSpec?.name ?? '太阳系';
  byId('location').textContent = state.view === 'solar'
    ? (activeTarget ? `${systemName} · ${savedDisplayName ?? activeBodyName}` : systemName)
    : state.view === 'galaxy' ? SCALE_LABELS[state.scaleId] : labels[state.view];
  byId('seed-label').textContent = state.seed;
  byId('mission-kicker').textContent = state.view === 'surface'
    ? (state.surfaceTarget?.procedural ? 'GENERATED SURFACE / 03' : `${String(state.surfaceTarget?.rawName ?? state.surfaceTarget?.id ?? 'SURFACE').toUpperCase()} EXPEDITION / 03`)
    : state.view === 'orbit' && state.surfaceTarget?.procedural
      ? 'GENERATED ORBIT / 04'
      : ({ galaxy: 'DEEP SPACE / 01', solar: state.systemSpec?.flightSector ? '深空探索 · 星域全景' : state.systemSpec?.isCatalogPreset ? 'STELLAR SYSTEM / 02' : state.systemSpec ? 'PROCEDURAL SYSTEM / 02' : 'LOCAL SYSTEM / 02', surface: 'SURFACE EXPEDITION / 03', orbit: 'ORBITAL FLIGHT / 04' })[state.view];
  byId('objective').textContent = state.message;
  byId('mission-meta').textContent = state.view === 'surface'
    ? '光穹计划 · 科幻模拟生态'
    : state.view === 'orbit' ? orbitReadout()
    : state.view === 'galaxy' ? (SCALE_PHYSICS_META[state.scaleId] ?? '大尺度结构为教学示意 · 位置不代表实测测绘')
      : state.view === 'solar'
        ? state.systemSpec
          ? state.systemSpec.flightSector ? '科幻星域 · 轨道已压缩，选择天体后可驾驶星舰飞近'
            : state.systemSpec.origin ?? (state.systemSpec.isCatalogPreset ? '星图预设 · 轨道与行星环境为探索示意' : '程序生成恒星系 · 恒星与行星环境为游戏化示意')
          : state.orbitMode === 'au'
            ? '观测：JPL Table 1 J2000 历元近似当前行星黄经、半长轴 AU 比例与真实自转轴倾角 · 天体尺寸与动画速度示意'
            : '观测：JPL Table 1 J2000 历元近似当前行星黄经、半长轴参考值与真实自转轴倾角 · 可读轨道与天体尺寸示意'
        : '程序生成的宇宙 · 教学示意';
  const enterSystemButton = byId('enter-system');
  enterSystemButton.hidden = state.view !== 'galaxy' || ![5, 6, 10].includes(state.scaleId) || !state.selectedSystemId;
  if (state.selectedSystemId) {
    const star = galaxy.find(entry => entry.id === state.selectedSystemId);
    const mwExplore = MILKY_WAY_EXPLORE_MAP.get(state.selectedSystemId);
    const orionLm = ORION_LANDMARK_MAP.get(state.selectedSystemId);
    const name = mwExplore?.shortName ?? star?.name ?? orionLm?.label ?? LOCAL_STAR_NAMES.get(state.selectedSystemId) ?? state.selectedSystemId;
    enterSystemButton.textContent = (state.selectedSystemId === 'sol' || state.selectedSystemId === 'local-bubble')
      ? '进入太阳系 · Sol'
      : `进入恒星系 · ${name}`;
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === 'solar') button.textContent = state.view === 'solar' && state.systemSpec ? '恒星系' : '太阳系';
    button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
    if (button.dataset.view === 'solar') {
      button.textContent = state.view === 'solar' && state.systemSpec ? '恒星系' : '太阳系';
    }
  }
  for (const button of document.querySelectorAll('[data-scale]')) button.setAttribute('aria-pressed', String(Number(button.dataset.scale) === state.scaleId));
  const cruiserBtn = document.getElementById('cruiser-tour-btn');
  if (cruiserBtn) {
    const canCruise = state.view === 'solar' || (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId));
    cruiserBtn.hidden = !canCruise;
    cruiserBtn.setAttribute('aria-pressed', String(Boolean(state.cruiserTour)));
    cruiserBtn.textContent = state.cruiserTour ? '星舰环游 · 开' : '星舰环游';
  }
  const freeFlightBtn = document.getElementById('free-flight-btn');
  if (freeFlightBtn) {
    const canFly = state.view === 'solar' || (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId));
    freeFlightBtn.hidden = !canFly;
    freeFlightBtn.setAttribute('aria-pressed', String(Boolean(state.freeFlight)));
    freeFlightBtn.textContent = state.freeFlight ? '自由驾驶 · 开' : '自由驾驶';
  }
  const shipVariantBtn = document.getElementById('ship-variant-btn');
  if (shipVariantBtn) {
    const canChangeShip = state.view === 'galaxy' || state.view === 'solar'
      || state.view === 'surface' || state.view === 'orbit' || state.freeFlight;
    const hull=SHIP_BY_ID[state.shipVariant] ?? SHIP_BY_ID.elysanthem;
    shipVariantBtn.hidden = !canChangeShip;
    shipVariantBtn.textContent = '舰体 · ' + hull.label;
    shipVariantBtn.title = '切换可驾驶舰体 · ' + hull.label
      + ' · ' + (SHIP_BY_ID[state.shipVariant]?.role ?? '综合舰');
  }
  const exploreLinkEl = document.getElementById('entry-explore-link');
  if (exploreLinkEl) {
    const inSystem = state.view !== 'galaxy';
    const selected = MILKY_WAY_EXPLORE_MAP.get(state.selectedSystemId);
    const systemId = inSystem ? state.systemSpec?.id ?? 'sol' : state.selectedSystemId;
    exploreLinkEl.href = exploreHref({
      systemId, flightId: selected?.exploreId,
      bodyId: inSystem && (state.systemSpec ? state.selectedSystemPlanet : state.selectedPlanet),
      moonId: inSystem && state.selectedMoon,
    });
    const name = inSystem ? state.systemSpec?.shortName : selected?.shortName;
    exploreLinkEl.textContent = name ? '探索 · ' + name : '深空探索';
    exploreLinkEl.title = '在深空探索中打开当前目标';
    const sector = state.systemSpec?.flightSector;
    const localFlyby = state.view==='solar' && !sector && Boolean(arrivalShots[systemId||'sol'])
      && !state.selectedPlanet && !state.selectedSystemPlanet && !state.selectedMoon;
    exploreLinkEl.dataset.flyby = String(localFlyby);
    if (localFlyby) {
      exploreLinkEl.href='#flight';
      exploreLinkEl.textContent='奇观飞行';
      exploreLinkEl.title='跃迁至本星系的代表天体，近轨飞行中可随时接管';
    } else if (sector && ['solar','orbit','surface'].includes(state.view)) {
      const focus=state.selectedMoon ?? state.selectedSystemPlanet;
      const port = !focus && state.systemSpec.id===HOMEPORT.systemId;
      exploreLinkEl.href=flightUrl(state.systemSpec,port ? HOMEPORT.id : focus);
      exploreLinkEl.textContent=focus ? '驾驶星舰飞近' : port ? '飞往母港巨环' : '驾驶星舰';
      exploreLinkEl.title=port ? HOMEPORT.desc : '在'+state.systemSpec.shortName+'驾驶星舰';
      if (!port && !focus) {
        exploreLinkEl.href += '&journey=1';
        exploreLinkEl.textContent = '奇观俯冲';
        exploreLinkEl.title = '飞入'+state.systemSpec.shortName+' · 可随时接管驾驶';
      }
    }
  }
  const locator = byId('atlas-system-locator');
  if (locator) {
    locator.hidden = state.view !== 'galaxy' || ![4,5,10,6].includes(state.scaleId);
    locator.value = locateFlightSystem(state.selectedSystemId, 5, ORION_ARM_LANDMARKS)?.systemId ?? '';
  }
  const branchesEl = byId('star-system-branches');
  if (branchesEl) {
    const showBranches = state.view === 'solar' && (state.scaleId === 7 || state.scaleId === 8);
    branchesEl.hidden = !showBranches;
    branchesEl.style.display = showBranches ? 'flex' : 'none';
    const activeBranch = state.scaleId === 8 && !state.systemSpec ? 'sol' : (state.systemSpec?.id ?? '');
    flightSystems.value=state.systemSpec?.flightSector ? activeBranch : '';
    const atPort = activeBranch === HOMEPORT.systemId;
    homeportButton.querySelector('span').textContent = atPort ? '飞近巨环' : '母港巨环';
    homeportButton.title = atPort ? HOMEPORT.desc : '跃迁到帝国核心的生态母港巨环';
    for (const btn of branchesEl.querySelectorAll('[data-system-branch]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.systemBranch === activeBranch));
    }
    if (showBranches && branchesEl.dataset.active !== activeBranch) {
      branchesEl.dataset.active = activeBranch;
      const active = branchesEl.querySelector('[aria-pressed="true"]');
      const panel = branchesEl.parentElement;
      if (active && panel.scrollHeight > panel.clientHeight) active.scrollIntoView({block:'nearest',inline:'nearest'});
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
  displayOptions.hidden = Boolean(state.systemSpec);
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
  if (state.archiveOpen) renderArchive();
  renderEmpireCoreLoop();
  renderWonderCodex();
  updateOrbitWonderHUD(0);
  updateWonderTourBar();
  // 地表奇观共鸣提示：若当前着陆天体登记有奇观，在任务副标标注共鸣状态
  if (state.view === 'surface' && !state.approach) {
    const surfTarget = state.surfaceTarget ?? selectedMoonEntry() ?? state.currentPlanetSpec ?? selectedBody();
    const surfWonder = surfTarget ? wonderExpedition.getWonderForOrbitTarget({
      systemId: state.systemSpec?.id ?? 'sol',
      targetId: surfTarget.id,
      isStar: false,
    }) : null;
    const metaEl = byId('mission-meta');
    if (surfWonder && metaEl) {
      const done = wonderExpedition.isDiscovered(surfWonder.id);
      metaEl.textContent = done
        ? `✦ 已归档奇观行星「${surfWonder.name}」· 远征共鸣激活`
        : `✦ 此星近轨存在未归档奇观「${surfWonder.name}」· 升空后按 Q 扫描`;
    }
  }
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
  const combatOrbitHud = state.view === 'orbit' && !isPeacefulGrandOrbit();
  byId('crosshair').classList.toggle('active', combatOrbitHud);
  byId('crosshair').classList.toggle('aiming', state.aiming);
  const surfaceNavBtn = $('.view-switcher button[data-view="surface"]');
  if (surfaceNavBtn) {
    const navTarget = state.view === 'orbit' ? state.orbitBody
      : state.view === 'surface' ? state.surfaceTarget : selectedMoonEntry() ?? state.currentPlanetSpec ?? selectedBody();
    surfaceNavBtn.textContent = orbitOnly(navTarget)
      ? (state.view === 'orbit' && canSoundJupiter(navTarget) ? '木星甲烷观测' : '近轨观测')
      : navTarget ? `${chartName(navTarget)}地表` : '行星地表';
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
  $('.status-group').hidden = state.view === 'galaxy' || state.view === 'solar' || isPeacefulGrandOrbit();
  document.querySelectorAll('[data-touch="board"]').forEach(button => { button.hidden = state.view !== 'surface' || state.player.flying; });
  document.querySelectorAll('[data-touch="launch"]').forEach(button => { button.hidden = state.view !== 'surface' || !state.player.flying; });
  document.querySelectorAll('[data-touch="return-ground"]').forEach(button => { button.hidden = state.view !== 'surface' || !state.player.flying; });
  document.querySelectorAll('[data-touch="return-orbit"]').forEach(button => { button.hidden = state.view !== 'orbit'; });
  document.querySelectorAll('[data-touch="camera"]').forEach(button => {
    button.hidden = state.view !== 'orbit';
    button.setAttribute('aria-pressed', String(state.player.camera === 'third'));
  });
  document.querySelectorAll('[data-touch="reload"]').forEach(button => { button.hidden = state.view !== 'surface' || state.player.flying; });
  $('.controls-hint').textContent = state.view === 'surface'
    ? `WASD 移动 · Q 扫描 · E 交互 · X ${state.futureBaseInterior ? '快速离开' : '返舰'} · B 运动镜头 · I 角色环视 · H 键位`
      : state.view === 'orbit' ? 'Q 奇观扫描 · V 视角 · G 跃迁 · J 图鉴 · ' + orbitControlHint(state.orbitBody)
        : state.view === 'galaxy' ? '拖动旋转 · 滚轮缩放 · 单击聚焦 · G 系外跃迁 · J 奇观图鉴 · H 键位'
          : '单击预览 · 双击天体跃迁近轨 · G 跃迁 · J 奇观图鉴 · H 键位';
  if (state.view === 'solar' && state.catalogOpen) {
    renderPlanetList();
    renderSelectedDetails();
    const activeRow = state.selectedMoon ? '#planet-list [data-moon][aria-pressed="true"]' : '#planet-list [aria-pressed="true"]';
    $(activeRow)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  frameFault = null;
  scene.setState({ ...state, galaxy });
  syncOrbitTools();
  venusObservation.sync(scene);
  updateApproachHUD();
  requestAppFrame();
  const enter = $('[data-action="enter-surface"]');
  const landTarget = resolveLandingTarget();
  if (enter) {
    enter.disabled = !landTarget;
    enter.textContent = landTarget ? `${orbitOnly(landTarget) ? '近轨观测' : '登陆'} ${worldDisplayName(landTarget)}` : '选择天体登陆';
  }
  const grandOrbitBtn = byId('enter-grand-orbit-btn');
  const localFlight = state.view === 'solar' && flybyFor(state.systemSpec?.id ?? 'sol',
    state.selectedMoon ?? state.selectedSystemPlanet ?? state.selectedPlanet);
  const flybyBtn = byId('catalog-flyby');
  flybyBtn.hidden = !localFlight;
  if (localFlight) {
    flybyBtn.textContent = '驾驶探索 · ' + localFlight.title;
    flybyBtn.onclick = () => openAtlasFlight(localFlight);
  }
  byId('chase-open').textContent = localFlight ? '驾驶探索' : '追光';
  if (grandOrbitBtn) {
    const orbitTarget = resolveCurrentOrbitWarpTarget();
    grandOrbitBtn.disabled = !orbitTarget;
    const cameraName = state.warpCamera === 'third' ? '追尾视角' : '第一视角';
    grandOrbitBtn.textContent = '抵近' + cameraName + ' · ' + (orbitTarget?.name ?? '跃迁');
    grandOrbitBtn.title = '系内跃迁 · 按 V 切换第一视角与星舰追尾';
  }
  const obsBtn = byId('enter-observation-btn');
  if (obsBtn) {
    const orbitTarget = resolveCurrentOrbitWarpTarget();
    const obs = state.view === 'solar' && orbitTarget ? resolveAuthoredObservation(orbitTarget.id) : null;
    obsBtn.hidden = !obs;
    if (obs) {
      obsBtn.textContent = `✦ 专属观测 · ${obs.label}`;
      obsBtn.title = `跃迁至 ${orbitTarget.name} 近轨并自动打开「${obs.label}」观测器`;
    }
  }
  renderWarpPopover();
  updateWarpBanner(state.atlasWarpFrame);
}

function updateTacticalCompass() {
  const active = state.view === 'orbit' && !isPeacefulGrandOrbit();
  const items = !active ? []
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

function activeLunarLink() {
  return state.view === 'surface' && state.surfaceTarget?.id === 'moon' && !state.approach
    ? scene.getLunarLink() : null;
}

function ridingLunarLink() {
  return occupied(activeLunarLink());
}

function lunarShuttle() {
  const link = activeLunarLink();
  if (!link || state.paused || state.course || state.portrait || state.player.flying || state.survey.syncing) return;
  if (!useLunarLink(link,state.player,state.motion,reduceFlightMotion())) return;
  cancelMove(state.motion);
  held.clear();
  state.survey.navigate = false;
  state.motion.gesture = null;
  state.motion.mode = '接驳';
  audio.play('ui');
  updateSurveyHUD();
  requestAppFrame();
}

function fieldInput(action) {
  if (ridingLunarLink()) return;
  const field = state.survey;
  if (state.view !== 'surface' || !field || state.approach || state.paused || state.portrait) return;
  if (field.courtyard && !state.course) {
    if (!field.syncing && windmill.input(action)) {
      updateSurveyHUD();
      requestAppFrame();
      return;
    }
    if (state.futureBaseInterior) {
      if (action === 'home') toggleFutureBaseInterior();
      else if (action === 'use' || action === 'scan') useCourtyard(action);
      return;
    }
    if (field.syncing && (action === 'scan' || action === 'use')) return;
    if (action === 'close' || action === 'home') cancelReading(state.motion);
    if (state.motion.reading) return;
    if (action === 'wind') return;
    if (action === 'use' && !field.syncing) {
      if (roomAction(scene.getFutureGroundInfo(), state.player) === 'enter') {
        toggleFutureBaseInterior();
        return;
      }
      if (atHatch()) { boardShip(); return; }
    }
    if (startReading(field, state.player, state.motion, action)) {
      updateSurveyHUD();
      requestAppFrame();
      return;
    }
  }
  if (state.course) {
    if (action === 'scan') resetCourse(false);
    if (action === 'use') {
      const pad = state.course.pads[state.course.index];
      if (!pad) resetCourse(true);
      else aimAtPad(state.player, pad);
    }
    return;
  }
  commitSurveyInput(action);
}

function commitSurveyInput(action, played = false) {
  const field = state.survey;
  const prev = field.step, wasSyncing = field.syncing, companion = field.companion;
  if (surveyAction(field, state.player, action, (id, kind, name) =>
    recordDiscovery(id, kind, name, { world: state.surfaceTarget.name, site: state.surfaceTarget.id, destination: observationDestination() })) === 'board') {
    boardShip();
    return;
  }
  const gesture = action === 'scan' || (prev === 0 && field.step === 1) ? 'scan'
    : field.companion !== companion ? 'call'
    : (field.syncing && !wasSyncing) || (wasSyncing && Number.isInteger(action)) ? 'tune'
    : prev !== field.step ? 'sample' : null;
  if (gesture && !played) {
    state.motion.gesture = gesture;
    state.motion.readTarget = gesture === 'tune' ? field.sites[3] : null;
    state.motion.gestureTime = 0;
  }
  if (action === 'scan' || prev !== field.step) {
    scene.triggerScanPulse(state.player.x, state.player.z);
    audio.play('ui');
  }
  if (prev !== field.step && state.surfaceTarget?.id) {
    ledger.updateQuest(`aurora:${state.surfaceTarget.id}`, {
      stage: `step-${field.step}`,
      progress: Math.min(1, field.step / 4),
      completed: field.step >= 4,
    });
  }
  if (field.syncing && document.pointerLockElement === canvas) document.exitPointerLock();
  updateSurveyHUD();
  requestAppFrame();
}

function atHatch() {
  const ship = state.survey?.sites[0];
  return ship && siteDistance(state.player, ship) <= ship.range;
}

function fieldBoard() {
  if (ridingLunarLink()) return;
  if (state.view !== 'surface' || !state.survey || state.approach || state.portrait) return;
  if (state.course) { toggleCourse(); return; }
  if (state.futureBaseInterior) { toggleFutureBaseInterior(); return; }
  if (atHatch()) boardShip();
  else fieldInput('home');
}

function updateHabitatViews(visible) {
  const nav = byId('habitat-scenes');
  const room = visible && state.futureBaseInterior && scene.getFutureGroundInfo()?.interior.userData;
  const level = room && room.level();
  const key = room ? level + '/' + room.vista : 'off';
  if (nav.dataset.active === key) return;
  nav.dataset.active = key;
  nav.hidden = !room || level === 'stairs';
  if (nav.hidden) return;
  for (const row of nav.children) row.hidden = row.dataset.floor !== level;
  for (const btn of nav.querySelectorAll('button')) btn.setAttribute('aria-pressed', String(btn.dataset.vista === room.vista));
  nav.querySelector('small').hidden = room.vista === 'valley';
}

function updateSurveyHUD() {
  const field = state.survey;
  const visible = state.view === 'surface' && field && !state.portrait && !state.approach;
  updateHabitatViews(visible);
  const panel = byId('survey-panel');
  const tools = byId('survey-tools');
  const charge = byId('survey-charge');
  panel.hidden = tools.hidden = !visible;
  charge.hidden = !visible || state.oxygen >= 100;
  byId('survey-course').hidden = !visible;
  byId('survey-pace').hidden = !visible;
  if (!visible) return;
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  updateMovementHUD();
  if (!charge.hidden) charge.querySelector('progress').value = state.oxygen;
  const link = activeLunarLink();
  if (state.course) panel.classList.remove('field-sport','field-context','field-guided');
  const prompt = !state.course && !field.syncing && !state.motion.airborne && linkPrompt(link,state.player);
  const shuttle = byId('lunar-link');
  shuttle.hidden = !prompt;
  if (prompt) {
    shuttle.disabled = !!prompt.disabled || state.motion.slide > 0 || state.motion.dash > 0;
    text(shuttle.querySelector('span'),prompt.text);
  }
  if (occupied(link)) {
    tools.hidden = byId('survey-course').hidden = true;
    byId('survey-next').hidden = byId('survey-align').hidden = byId('survey-companion').hidden = true;
    text(byId('survey-sector'), '月球 · 弦桥接驳');
    text(byId('survey-count'), 'L1');
    text(byId('survey-title'), link.stops[link.dest].name);
    text(byId('survey-distance'), link.phase === 'arrived' ? '已停稳' : '');
    text(byId('survey-copy'), link.dest ? '下车探访双弧干涉阵，再乘原车返航' : '下车后按 X 或点登舰，再选择起飞');
    return;
  }
  if (state.course) {
    drawWindControls(null,false);
    byId('survey-next').disabled = false;
    byId('survey-next').hidden = false;
    byId('survey-align').hidden = byId('survey-companion').hidden = true;
    text(byId('survey-ship').querySelector('span'), '退出');
    return;
  }
  const primary = byId('survey-next');
  const secondary = byId('survey-ship');
  const { title, hint, distance, action } = surveyText(field, state.player);
  const home = siteDistance(state.player, field.sites[0]);
  const status = field.courtyard && roomAction(scene.getFutureGroundInfo(), state.player);
  const room = ROOM_COPY[status];
  const docking = field.courtyard && atHatch();
  const indoor = state.futureBaseInterior;
  const reading = state.motion.reading;
  const context = windContext(field,status,docking);
  let promptFarm = windPrompt(field.windmill,context,state.player,indoor,ledger.persistent);
  drawWindControls(promptFarm,Boolean(field.windmill?.sites),reading,
    docking || field.syncing || field.navigate === 'ship' || (indoor && status !== 'observe'));
  const stationPrompt = !!promptFarm;
  const extended = !!promptFarm?.keys || field.syncing || context === 'climb';
  const label = reading ? '读取中…' : promptFarm?.action ?? (room ? room[0] : docking ? '登舰' : action);
  const motion = state.motion;
  if (!promptFarm && motion.outdoor && !field.syncing && !docking && !indoor && !room &&
      (!field.navigate || field.navigate === 'training')) {
    const {x,z} = state.player;
    const lane = field.navigate === 'training' || (Math.abs(x+17)<4 && z < -.9 && z>-29);
    const hint = motion.wing ? 'W 俯冲加速 · A / D 转向 · S 减速 · G 收翼'
      : motion.skating ? motion.airborne ? '按住 Z 抓板 · G 展翼 · 接地后继续滑行' : 'W 蹬地 · A / D 刻滑 · S 刹车 · 空格腾板 · G 收板'
      : lane ? field.navigate ? '正在前往西侧起点，移动或再按 K 取消'
      : z>-11.4 ? '沿金线前进，靠近矮台时按空格撑越'
      : z>-16.8 ? '向前抵住高台，按空格攀上 · 松开方向键停在台顶'
      : '跳向左侧长墙并按住 W，贴墙时再按空格蹬离 · 落地前 Z 受身'
      : motion.airborne ? '空中 G 展翼 · 二次空格再跳 · 落地前 Z 受身' : null;
    if (hint) promptFarm = { sector:'西庭 · 运动训练', count:Math.ceil(motion.energy)+'%', title:motion.wing ? '翼面滑翔' :
      motion.skating ? '双板滑行' : lane ? '西侧训练道' : '空中机动', distance:motion.speed.toFixed(1)+' m/s', hint };
  }
  panel.classList.toggle('field-context',Boolean(extended || (promptFarm && !stationPrompt)));
  panel.classList.toggle('field-guided',!!field.navigate || stationPrompt || docking || !!room);
  panel.classList.toggle('field-sport',Boolean(promptFarm && !stationPrompt));
  const homeLabel = indoor ? '快速离开' : atHatch() ? '登舰' : field.navigate === 'ship' ? '取消引导' : '返舰';
  const destination = field.navigate === 'ship' || docking;
  const interact = document.querySelector('[data-action="interact"]');
  if (interact) {
    text(interact.querySelector('span'), label);
    interact.title = label + ' · E';
  }
  text(byId('survey-sector'), promptFarm?.sector ?? (indoor ? '水晶庭院 · 居住中庭' : state.surfaceTarget.name + ' · 光穹计划 / 模拟'));
  text(byId('survey-count'), promptFarm?.count ?? (field.step + ' / 4'));
  text(byId('survey-title'), promptFarm?.title ?? room?.[1] ?? (docking ? '登陆舰 · A 舱口' : title));
  text(byId('survey-copy'), promptFarm?.hint ?? (room ? indoor && field.timer > 0 ? field.message : room[2]
    : docking ? '舱门已开启，按 E 或 X 登舰' : field.navigate === 'ship' ? '正在返回登陆舰，移动可取消引导' : hint));
  text(byId('survey-distance'), promptFarm?.distance ?? (indoor ? (status === 'observe' ? '二楼' : '室内') : status === 'enter' ? '入口'
    : destination ? Math.round(home) + ' m' : field.step ? distance + ' m' : ''));
  primary.hidden = field.syncing;
  primary.disabled = !!reading;
  text(primary.querySelector('span'), label);
  text(secondary.querySelector('span'), homeLabel);
  const board = document.querySelector('[data-action="board"] span');
  if (board) text(board,homeLabel);
  text(byId('survey-signal').querySelector('span'), promptFarm?.signal ?? (indoor ? '查验' : '扫描'));
  byId('survey-course').hidden = indoor;
  const summon = byId('survey-companion');
  summon.hidden = field.solarOnly || field.step < 4 || indoor || !!promptFarm;
  if (!summon.hidden) text(summon, field.companion ? '结束伴飞' : '召唤星纱鳐');
  byId('survey-align').hidden = !field.syncing;
  if (field.syncing) text(byId('echo-order'), field.order.map((k, i) => (i < field.match ? '✓' : GLYPHS[k])).join('  →  '));
}

function syncInventoryFromLedger() {
  const snap = ledger.snapshot();
  state.inventory = { ...snap.inventory };
  state.discoveredIds = new Set(snap.discoveries.map((item) => item.id));
  state.ledgerVisits = snap.visited;
  const btn = byId('wonder-codex-btn');
  if (btn) {
    const summary = wonderExpedition.getCodexSummary();
    btn.textContent = `✦ 奇观 ${summary.discoveredCount}/${summary.totalCount}`;
  }
}

function findIntraTargetForWonder(wonder) {
  if (!wonder) return null;
  const activeSysId = state.systemSpec?.id ?? 'sol';
  if (activeSysId !== wonder.systemId) return null;
  const targets = buildIntraSystemWarpTargets(state.systemSpec, SOLAR_BODIES);
  return targets.find((t) => (wonder.isStar ? t.isStar : t.id.toLowerCase() === wonder.targetId.toLowerCase())) ?? null;
}

function navigateToWonder(wonderId) {
  const wonder = wonderExpedition.setTrackedWonder(wonderId) ?? getWonderById(wonderId);
  if (!wonder) {
    toast('未找到指定宇宙奇观目标', 'warning');
    return false;
  }
  state.wonderCodexOpen = false;
  state.wonderChoiceOpen = false;
  state.wonderChoiceId = null;
  state.warpMenuOpen = false;
  state.catalogOpen = false;
  const overlay = byId('wonder-choice-overlay');
  if (overlay) overlay.hidden = true;
  if (state.paused) setPaused(false);

  // 情况 A：已在目标奇观的近轨上
  if (state.view === 'orbit') {
    const tel = scene?.getOrbitWonderTelemetry?.();
    if (tel?.wonder?.id === wonder.id) {
      updateInterface();
      toast(`已在「${wonder.name}」近轨 · 按 Q 启动光谱扫描`, 'info');
      return true;
    }
  }

  // 情况 B：已在目标所属恒星系（总览或其它天体近轨），直接高推力直冲奇观近轨
  const inTargetSystem = (state.view === 'solar' || state.view === 'orbit')
    && (state.systemSpec?.id ?? 'sol') === wonder.systemId;
  if (inTargetSystem) {
    const intra = findIntraTargetForWonder(wonder);
    if (intra) {
      return startIntraWarpToTarget(intra);
    }
  }

  // 情况 C：跨星系自动接力（先超空间跃迁至目标星域，抵达后自动高推力冲抵奇观近轨）
  const currentSysId = (state.view === 'solar' || state.view === 'orbit') ? (state.systemSpec?.id ?? 'sol') : null;
  const interTargets = buildInterstellarWarpTargets(ATLAS_SYSTEMS, currentSysId);
  const sysTarget = interTargets.find((s) => s.id === wonder.systemId);
  if (sysTarget) {
    state.pendingWonderNav = wonder.id;
    return startInterstellarWarpTo(sysTarget);
  }
  toast(`正在校准前往 ${wonder.name} 的航道`, 'info');
  return false;
}

function renderWonderCodex() {
  const btn = byId('wonder-codex-btn');
  const panel = byId('wonder-codex-panel');
  const summary = wonderExpedition.getCodexSummary();
  if (btn) {
    btn.textContent = `✦ 奇观 ${summary.discoveredCount}/${summary.totalCount}`;
    btn.setAttribute('aria-expanded', String(Boolean(state.wonderCodexOpen)));
  }
  if (!panel) return;
  panel.hidden = !state.wonderCodexOpen;
  if (!state.wonderCodexOpen) return;

  const rankTitle = byId('wonder-rank-title');
  const rankStats = byId('wonder-rank-stats');
  const progFill = byId('wonder-progress-fill');
  if (rankTitle) rankTitle.textContent = `${summary.rank.title} · ${summary.rank.badge}`;
  if (rankStats) rankStats.textContent = `已归档 ${summary.discoveredCount} / ${summary.total} · ${summary.credits} CR`;
  if (progFill) progFill.style.width = `${Math.round(summary.progressRatio * 100)}%`;

  const tracked = summary.trackedWonder;
  const sigChapter = byId('wonder-signal-chapter');
  const sigName = byId('wonder-signal-name');
  const sigClue = byId('wonder-signal-clue');
  const sigGo = byId('wonder-track-go');
  if (tracked) {
    const ch = WONDER_CHAPTERS.find((c) => c.id === tracked.chapter);
    if (sigChapter) sigChapter.textContent = ch?.title ?? '宇宙奇观';
    if (sigName) sigName.textContent = tracked.name;
    if (sigClue) sigClue.textContent = tracked.signalClue;
    if (sigGo) {
      sigGo.textContent = summary.discoveredCount >= summary.total
        ? '✦ 全部奇观已归档 · 重访奇观'
        : `⚡ 跃迁前往 · ${tracked.name.split('·')[0].trim()}`;
    }
  }

  for (const tabBtn of panel.querySelectorAll('[data-wonder-tab]')) {
    tabBtn.setAttribute('aria-selected', String(tabBtn.dataset.wonderTab === state.wonderTab));
  }
  const codexPane = byId('wonder-tab-codex');
  const upgPane = byId('wonder-tab-upgrades');
  const pcPane = byId('wonder-tab-postcards');
  const pcTabBtn = byId('wonder-tab-postcards-btn');
  if (pcTabBtn) pcTabBtn.textContent = `明信片 (${wonderAlbum.count()})`;
  if (codexPane) codexPane.hidden = state.wonderTab !== 'codex';
  if (upgPane) upgPane.hidden = state.wonderTab !== 'upgrades';
  if (pcPane) pcPane.hidden = state.wonderTab !== 'postcards';

  if (state.wonderTab === 'codex') {
    for (const fBtn of panel.querySelectorAll('[data-wonder-chapter]')) {
      fBtn.setAttribute('aria-pressed', String(fBtn.dataset.wonderChapter === state.wonderChapter));
    }
    const listEl = byId('wonder-list');
    if (listEl) {
      const allEntries = summary.entries ?? [];
      const items = state.wonderChapter === 'all'
        ? allEntries
        : allEntries.filter((w) => w.chapter === state.wonderChapter);
      listEl.textContent = '';
      for (const w of items) {
        const card = document.createElement('article');
        card.className = `wonder-item${w.discovered ? ' is-discovered' : ''}${w.tracked ? ' is-tracked' : ''}`;
        card.setAttribute('role', 'listitem');
        const top = document.createElement('div');
        top.className = 'wonder-item-top';
        const title = document.createElement('strong');
        title.textContent = w.name;
        const badge = document.createElement('span');
        badge.className = 'wonder-item-badge';
        badge.textContent = w.discovered ? '已归档' : (w.rarity === 'mythic' ? '史诗奇观' : w.rarity === 'rare' ? '稀有奇观' : '奇观');
        top.append(title, badge);
        const sub = document.createElement('div');
        sub.className = 'wonder-item-sub';
        sub.textContent = w.subtitle;
        const foot = document.createElement('div');
        foot.className = 'wonder-item-foot';
        const meta = document.createElement('span');
        meta.className = 'wonder-item-meta';
        meta.textContent = w.sourceTag;
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'wonder-item-go';
        go.dataset.wonderGo = w.id;
        go.textContent = w.discovered ? '重访近轨' : '⚡ 跃迁前往';
        const site = flybyFor(w.systemId,w.targetId);
        foot.append(meta);
        if (site) {
          const fly = document.createElement('button');
          fly.type = 'button';
          fly.dataset.flyby = w.id;
          fly.className = 'wonder-item-go';
          fly.textContent = '驾驶探索';
          fly.title = site.title + ' · 从这里直接起飞，返回时保留星图位置';
          fly.onclick = () => openAtlasFlight(site);
          foot.append(fly);
        }
        foot.append(go);
        card.append(top, sub, foot);
        listEl.appendChild(card);
      }
    }
  } else if (state.wonderTab === 'upgrades') {
    const cargoBar = byId('wonder-cargo-bar');
    if (cargoBar) {
      cargoBar.textContent = '';
      const inv = ledger.snapshot().inventory;
      for (const [key, label] of Object.entries(RESOURCE_LABELS_ZH)) {
        const chip = document.createElement('span');
        chip.className = 'wonder-cargo-chip';
        chip.textContent = `${label} ${inv[key] ?? 0}`;
        cargoBar.appendChild(chip);
      }
    }
    const upgList = byId('wonder-upgrade-list');
    if (upgList) {
      upgList.textContent = '';
      const upg = wonderExpedition.getShipUpgrades();
      for (const mod of upg.modules) {
        const card = document.createElement('article');
        card.className = 'wonder-upgrade-card';
        const head = document.createElement('div');
        head.className = 'wonder-upgrade-head';
        const name = document.createElement('strong');
        name.textContent = mod.name;
        const lv = document.createElement('span');
        lv.className = 'wonder-upgrade-lv';
        lv.textContent = `${mod.current.label} (Lv.${mod.level}/${mod.maxLevel})`;
        head.append(name, lv);
        const desc = document.createElement('p');
        const effectSummary = (specObj) => {
          if (!specObj) return '';
          if (mod.id === 'scanner') return `扫描 ${specObj.scanSec}s · 全收益 +${Math.round((specObj.rewardBonus || 0) * 100)}%`;
          if (mod.id === 'shield') return `高回报额外 +${Math.round((specObj.riskyBonus || 0) * 100)}% · 稳态 ${specObj.stabilityMult}×`;
          return `近轨巡航极速 ${specObj.speedMult}×`;
        };
        desc.textContent = mod.next
          ? `${mod.summary} 当前：${effectSummary(mod.current)} → 下一级：${effectSummary(mod.next)}`
          : `${mod.summary} 当前：${effectSummary(mod.current)}（已达满级）`;
        const foot = document.createElement('div');
        foot.className = 'wonder-upgrade-foot';
        const cost = document.createElement('span');
        cost.className = 'wonder-upgrade-cost';
        cost.textContent = mod.next ? `消耗：${mod.costText}` : '已完成全部改装';
        const btnUpg = document.createElement('button');
        btnUpg.type = 'button';
        btnUpg.className = 'wonder-upgrade-btn';
        btnUpg.dataset.wonderUpgrade = mod.id;
        btnUpg.disabled = !mod.next || !mod.canAfford;
        btnUpg.textContent = mod.next ? (mod.canAfford ? `改装至 Lv.${mod.level + 1}` : '资源不足') : '已满级';
        foot.append(cost, btnUpg);
        card.append(head, desc, foot);
        upgList.appendChild(card);
      }
    }
  } else if (state.wonderTab === 'postcards') {
    const countEl = byId('wonder-postcard-count');
    const gridEl = byId('wonder-postcard-grid');
    const cards = wonderAlbum.list();
    if (countEl) countEl.textContent = `已收藏 ${cards.length} 张宇宙奇观明信片`;
    if (gridEl) {
      gridEl.textContent = '';
      if (!cards.length) {
        const empty = document.createElement('div');
        empty.className = 'wonder-postcard-empty';
        empty.textContent = '相册尚空。抵达任意奇观近轨点击 📷 留影，或在完成奇观科学抉择时将自动为你珍藏纯净大片。';
        gridEl.appendChild(empty);
      } else {
        for (const card of cards) {
          const item = document.createElement('article');
          item.className = 'wonder-postcard-card';
          const thumbBtn = document.createElement('button');
          thumbBtn.type = 'button';
          thumbBtn.className = 'wonder-postcard-thumb-btn';
          thumbBtn.dataset.postcardOpen = card.id;
          thumbBtn.setAttribute('aria-label', `预览明信片 ${card.title}`);
          const img = document.createElement('img');
          img.src = card.dataUrl || '';
          img.alt = card.title;
          thumbBtn.appendChild(img);
          const body = document.createElement('div');
          body.className = 'wonder-postcard-body';
          const title = document.createElement('strong');
          title.textContent = card.title;
          const foot = document.createElement('div');
          foot.className = 'wonder-postcard-foot';
          const tag = document.createElement('span');
          tag.textContent = card.sourceTag || '深空实拍';
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'wonder-postcard-del';
          delBtn.dataset.postcardDelete = card.id;
          delBtn.textContent = '删';
          foot.append(tag, delBtn);
          body.append(title, foot);
          item.append(thumbBtn, body);
          gridEl.appendChild(item);
        }
      }
    }
  }
}

function requestWonderPostcardCapture(customMeta = null, { silent = false } = {}) {
  const tel = scene?.getOrbitWonderTelemetry?.();
  const wonder = customMeta?.wonder ?? tel?.wonder ?? null;
  const fallbackTitle = byId('location')?.textContent?.trim() || '深空远征瞬间';
  pendingPostcardCapture = {
    wonderId: customMeta?.wonderId ?? wonder?.id ?? `view-${state.view}-${Date.now()}`,
    title: customMeta?.title ?? wonder?.name ?? fallbackTitle,
    subtitle: customMeta?.subtitle ?? wonder?.subtitle ?? 'ATLAS DRIFT 无界面实景留影',
    sourceTag: customMeta?.sourceTag ?? wonder?.sourceTag ?? '深空留影',
    silent,
  };
  scene.renderDirty = true;
  requestAppFrame();
}

function flushPostcardCaptureIfReady() {
  if (!pendingPostcardCapture) return;
  const req = pendingPostcardCapture;
  pendingPostcardCapture = null;
  const dataUrl = captureCanvasThumbnail(canvas, { width: 480, height: 300, quality: 0.82 });
  if (!dataUrl) {
    if (!req.silent) toast('明信片拍摄失败，请稍后重试', 'warning');
    return;
  }
  const res = wonderAlbum.savePostcard({
    wonderId: req.wonderId,
    title: req.title,
    subtitle: req.subtitle,
    sourceTag: req.sourceTag,
    dataUrl,
  });
  if (res.ok) {
    if (!req.silent) {
      audio.play('collect');
      toast(`📷 已收入奇观明信片册 · ${req.title}`, 'success');
    }
    if (state.wonderCodexOpen) renderWonderCodex();
  }
}

function openPostcardPreview(id) {
  const card = wonderAlbum.getById(id);
  const overlay = byId('wonder-postcard-overlay');
  if (!card || !overlay) return;
  const img = byId('wonder-postcard-preview-img');
  const title = byId('wonder-postcard-preview-title');
  const sub = byId('wonder-postcard-preview-sub');
  const meta = byId('wonder-postcard-preview-meta');
  const dl = byId('wonder-postcard-download');
  if (img) img.src = card.dataUrl || '';
  if (title) title.textContent = card.title;
  if (sub) sub.textContent = card.subtitle || 'ATLAS DRIFT 宇宙奇观留影';
  if (meta) meta.textContent = `✦ 奇观明信片藏品 · ${card.sourceTag || '深空留影'}`;
  if (dl) {
    dl.href = card.dataUrl || '#';
    dl.download = `ATLAS-${card.wonderId || 'wonder'}.jpg`;
  }
  overlay.hidden = false;
}

function closePostcardPreview() {
  const overlay = byId('wonder-postcard-overlay');
  if (overlay) overlay.hidden = true;
}

function updateWonderTourBar() {
  const bar = byId('wonder-tour-bar');
  if (!bar) return;
  const show = wonderTour.active && !atlasWarpDrive.isActive();
  bar.hidden = !show;
  if (!show) return;
  const stopId = WONDER_TOUR_STOPS[wonderTour.index];
  const wonder = getWonderById(stopId);
  const stepEl = byId('wonder-tour-step');
  const titleEl = byId('wonder-tour-title');
  const fillEl = byId('wonder-tour-fill');
  if (stepEl) stepEl.textContent = `奇观巡礼 ${wonderTour.index + 1}/${WONDER_TOUR_STOPS.length}`;
  if (titleEl) titleEl.textContent = wonder?.name || '深空奇观';
  if (fillEl) fillEl.style.width = `${Math.round(clamp(wonderTour.dwell / wonderTour.dwellDuration, 0, 1) * 100)}%`;
}

function startWonderGrandTour() {
  if (!WONDER_TOUR_STOPS.length) return;
  wonderTour.active = true;
  wonderTour.index = 0;
  wonderTour.dwell = 0;
  state.wonderCodexOpen = false;
  toast('✦ 六大宇宙奇观星海巡礼启航（随时按 Esc 或点「接管」自由探索）', 'info');
  navigateToWonder(WONDER_TOUR_STOPS[0]);
  updateWonderTourBar();
}

function advanceWonderTourStop() {
  if (!wonderTour.active) return;
  const nextIdx = wonderTour.index + 1;
  if (nextIdx >= WONDER_TOUR_STOPS.length) {
    wonderTour.active = false;
    wonderTour.dwell = 0;
    updateWonderTourBar();
    toast('✦ 六大宇宙奇观星海巡礼圆满完成！', 'success');
    return;
  }
  wonderTour.index = nextIdx;
  wonderTour.dwell = 0;
  navigateToWonder(WONDER_TOUR_STOPS[nextIdx]);
  updateWonderTourBar();
}

function stopWonderGrandTour(silent = false) {
  if (!wonderTour.active) return;
  wonderTour.active = false;
  wonderTour.dwell = 0;
  updateWonderTourBar();
  if (!silent) toast('已接管飞船自由探索', 'info');
}

function stepWonderGrandTour(dt) {
  if (!wonderTour.active || state.paused || state.wonderChoiceOpen) return;
  if (atlasWarpDrive.isActive() || state.pendingWonderNav) {
    wonderTour.dwell = 0;
    updateWonderTourBar();
    return;
  }
  if (state.view === 'orbit') {
    // 巡礼停留期间缓慢轻转视角欣赏巨无霸奇观
    state.player.yaw += dt * 0.045;
    wonderTour.dwell += dt;
    updateWonderTourBar();
    if (wonderTour.dwell >= wonderTour.dwellDuration) {
      advanceWonderTourStop();
    }
  }
}

function openWonderChoiceOverlay(wonderId) {
  const wonder = getWonderById(wonderId);
  if (!wonder) return;
  const overlay = byId('wonder-choice-overlay');
  if (!overlay) return;
  state.wonderChoiceOpen = true;
  state.wonderChoiceId = wonder.id;
  overlay.hidden = false;

  const discovered = wonderExpedition.isDiscovered(wonder.id);
  const { effects } = wonderExpedition.getShipUpgrades();
  byId('wonder-choice-kicker').textContent = discovered
    ? `✦ 已归档奇观 · ${wonder.sourceTag}`
    : `✦ 奇观光谱已锁定 · ${wonder.sourceTag}`;
  byId('wonder-choice-title').textContent = wonder.name;
  byId('wonder-choice-subtitle').textContent = wonder.subtitle;
  byId('wonder-choice-note').textContent = wonder.scienceNote;

  const optionsEl = byId('wonder-choice-options');
  const resultBox = byId('wonder-result-box');
  if (discovered) {
    if (optionsEl) optionsEl.hidden = true;
    if (resultBox) resultBox.hidden = false;
    const rankEl = byId('wonder-result-rank');
    if (rankEl) rankEl.hidden = true;
    byId('wonder-result-outcome').textContent = '该宇宙奇观已收录至你的远征图鉴档案。你可以继续近轨欣赏，或立即追踪下一处未知深空信号。';
    byId('wonder-result-reward').textContent = '档案状态：已永久归档（无重复领奖）';
    return;
  }

  if (optionsEl) optionsEl.hidden = false;
  if (resultBox) resultBox.hidden = true;
  wonder.choices.slice(0, 2).forEach((choice, idx) => {
    const mult = 1 + effects.rewardBonus + (choice.risky ? effects.riskyBonus : 0);
    const scaled = {};
    for (const [k, v] of Object.entries(choice.reward || {})) {
      scaled[k] = Math.max(1, Math.round(v * mult));
    }
    const credits = Math.round((choice.credits ?? 150) * mult);
    const labelEl = byId(`wonder-choice-${idx}-label`);
    const tagEl = byId(`wonder-choice-${idx}-tag`);
    const rewEl = byId(`wonder-choice-${idx}-reward`);
    if (labelEl) labelEl.textContent = choice.label;
    if (tagEl) tagEl.textContent = choice.tag || (choice.risky ? '高回报' : '稳健遥测');
    if (rewEl) rewEl.textContent = `预计收获：${formatRewardDelta(scaled, credits)}`;
  });
}

function resolveWonderChoiceSelection(choiceIndex) {
  if (!state.wonderChoiceId) return;
  const res = wonderExpedition.resolveWonderChoice(state.wonderChoiceId, choiceIndex);
  if (!res.ok) return;
  syncInventoryFromLedger();
  audio.play('collect');
  const optionsEl = byId('wonder-choice-options');
  const resultBox = byId('wonder-result-box');
  if (optionsEl) optionsEl.hidden = true;
  if (resultBox) resultBox.hidden = false;
  const rankEl = byId('wonder-result-rank');
  if (rankEl) {
    if (res.rankUp && res.summary?.rank) {
      rankEl.hidden = false;
      rankEl.textContent = `★ 军衔晋升：${res.summary.rank.title}（${res.summary.discoveredCount}/${res.summary.totalCount}）`;
    } else {
      rankEl.hidden = true;
    }
  }
  byId('wonder-result-outcome').textContent = res.choice.outcomeText;
  byId('wonder-result-reward').textContent = res.alreadyDiscovered
    ? '该奇观已归档（奖励不重复发放）'
    : `已入账货舱：${res.rewardText}`;
  if (state.archiveOpen) renderArchive();
  if (state.wonderCodexOpen) renderWonderCodex();
  scene?.setOrbitWonderBeaconState?.({ discovered: true, scanning: false, scanProgress: 1 });
  // 首次归档奇观时自动为你珍藏一张当前近轨纯净明信片
  if (!res.alreadyDiscovered) {
    requestWonderPostcardCapture({
      wonderId: res.wonder.id,
      title: res.wonder.name,
      subtitle: res.wonder.subtitle,
      sourceTag: res.wonder.sourceTag,
    }, { silent: true });
  }
  toast(`✦ 奇观归档 · ${res.wonder.name}`, 'success');
}

function closeWonderChoiceOverlay() {
  state.wonderChoiceOpen = false;
  state.wonderChoiceId = null;
  const overlay = byId('wonder-choice-overlay');
  if (overlay) overlay.hidden = true;
}

function triggerOrbitWonderScan() {
  if (state.view !== 'orbit' || atlasWarpDrive.isActive()) return false;
  const tel = scene?.getOrbitWonderTelemetry?.();
  if (!tel?.wonder) {
    toast('当前近轨未探测到登记奇观，按 J 打开奇观图鉴追踪深空信号', 'info');
    return false;
  }
  if (wonderExpedition.isDiscovered(tel.wonder.id)) {
    openWonderChoiceOverlay(tel.wonder.id);
    return true;
  }
  if (wonderScan.active && wonderScan.wonderId === tel.wonder.id) return true;
  wonderScan.active = true;
  wonderScan.wonderId = tel.wonder.id;
  wonderScan.progress = 0;
  audio.play('scan');
  toast(`光谱阵列锁定 · 正在解析「${tel.wonder.name}」`, 'info');
  requestAppFrame();
  return true;
}

function syncOrbitNebulaControls(active, currentBand = 0) {
  const wrap = byId('orbit-nebula-controls');
  if (!wrap) return;
  if (!active) {
    if (!wrap.hidden) wrap.hidden = true;
    // Rendering can briefly lack telemetry during the dive → orbit handoff.
    // Preserve the requested band only while the true remnant is the target.
    const enteringRemnant = state.view === 'orbit' &&
      state.systemSpec?.id === 'crab-nebula' &&
      state.orbitBody?.id === 'crab-nebula-star' &&
      !atlasWarpDrive.isActive();
    if (!enteringRemnant) state.orbitNebulaBand = 0;
    return;
  }
  wrap.hidden = false;
  for (const btn of wrap.querySelectorAll('[data-orbit-nebula-band]')) {
    const pressed = String(Number(btn.dataset.orbitNebulaBand) === currentBand);
    if (btn.getAttribute('aria-pressed') !== pressed) btn.setAttribute('aria-pressed', pressed);
  }
}

function setActiveOrbitNebulaBand(nextBand) {
  const n = Number(nextBand);
  const applied = scene?.setOrbitNebulaBand?.(Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0) ?? 0;
  state.orbitNebulaBand = applied;
  syncOrbitNebulaControls(true, applied);
  audio.play('ui');
  requestAppFrame();
}

let mercurySanderSurvey=null;
let mercurySanderOpening=null;

function mayOpenMercurySanderSurvey(){
  return state.view === 'orbit' && !atlasWarpDrive.isActive()
    && scene?.data?.grandOrbit?.primary?.userData?.mercuryRelief === true;
}

function openMercurySanderSurvey(){
  if(!mayOpenMercurySanderSurvey() || mercurySanderSurvey || mercurySanderOpening) return;
  const request={};
  mercurySanderOpening=request;
  void import('./ui/mercury-sander-survey.js').then(module=>{
    if(mercurySanderOpening!==request || !mayOpenMercurySanderSurvey()) return;
    resetNavigationInput();
    mercurySanderSurvey=module.openMercurySanderSurvey({
      mayStayOpen:mayOpenMercurySanderSurvey,
      onClose(){mercurySanderSurvey=null;resetNavigationInput();requestAppFrame();},
    });
  }).catch(()=>{
    if(mercurySanderOpening===request && mayOpenMercurySanderSurvey()){
      toast('无法打开桑德坑测绘，近轨飞行不受影响', 'info');
    }
  }).finally(()=>{
    if(mercurySanderOpening===request) mercurySanderOpening=null;
  });
}

let trappistOrbitId = null;
let trappistOrbitButton = null;
function syncTrappistOrbit(targetId) {
  if (targetId === trappistOrbitId) return;
  trappistOrbitId = targetId;
  trappistOrbitButton?.remove();
  trappistOrbitButton = targetId ? createTrappistObservation(targetId, { beforeOpen: resetNavigationInput }) : null;
  if (trappistOrbitButton) {
    trappistOrbitButton.classList.add('trappist-orbit-launch');
    app.appendChild(trappistOrbitButton);
  }
}

function updateOrbitWonderHUD(dt) {
  const observationPrimary = state.view === 'orbit' && !atlasWarpDrive.isActive() ? scene?.data?.grandOrbit?.primary : null;
  syncCoordinator73(app, state, scene, observationPrimary, resetNavigationInput, requestAppFrame);
  syncAtlas6(app, state, observationPrimary, resetNavigationInput, requestAppFrame,
    () => scene?.data?.grandOrbit?.primary === observationPrimary && !atlasWarpDrive.isActive() && !scene?.transfer && !state.paused && !voyage.modal
      && !state.warpMenuOpen && !wonderTour.active && !state.voyage && !lightChase.active,
    () => toast('无法启动观测仪，已返回近轨', 'warning'));
  syncRemnantOrbit(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput, requestAppFrame);
  syncCygnusM1Orbit(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput, requestAppFrame);
  syncAureliaDOrbit(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput, requestAppFrame, scene);
  syncIceObservation(app, observationPrimary, requestAppFrame);
  syncEarthOrbitGuide(app, observationPrimary, requestAppFrame);
  syncTritonDepositObservation(app, observationPrimary, requestAppFrame);
  syncMannIceHazeObservation(app, observationPrimary, requestAppFrame);
  syncCygnusX1Observation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCygnusCTideObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCygnusDRingObservation(app, observationPrimary, requestAppFrame);
  syncProteusObservation(app, observationPrimary, requestAppFrame);
  syncGiantObservation(app, observationPrimary, state.orbitBody, state.systemSpec?.id);
  syncTrappistOrbit(observationPrimary && state.systemSpec?.id === 'trappist-1' ? state.orbitBody?.id ?? null : null);
  syncBinaryObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncVelaObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncVegaObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncProximaDObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncProximaBObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncProximaCObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  const relay = observationPrimary?.userData.relayPolar === true && exactRelayMoon(state.systemSpec?.id, state.orbitBody?.id, state.orbitBody?.parentId, state.orbitBody?.isMoon);
  syncRelayPolar(app, relay ? state.systemSpec.id : null, relay ? state.orbitBody.id : null, resetNavigationInput);
  syncHeliosObservation(app,state.systemSpec,state.orbitBody,observationPrimary,resetNavigationInput,requestAppFrame);
  syncHeliosM2Observation(app, observationPrimary, state.systemSpec, state.orbitBody, scene?.data?.grandOrbit, resetNavigationInput, requestAppFrame);
  syncNebulaIRidge(app, observationPrimary ? state.systemSpec?.id : null, state.orbitBody, scene?.data?.grandOrbit, resetNavigationInput, requestAppFrame);
  syncNebulaM2(app, observationPrimary ? scene?.data?.grandOrbit : null, state.systemSpec, state.orbitBody, resetNavigationInput, requestAppFrame);
  syncEchoOrbit(app, observationPrimary, scene?.data?.grandOrbit, resetNavigationInput, requestAppFrame);
  syncShepherdObservation(app, observationPrimary ? state.systemSpec?.id : null, state.orbitBody?.id, scene?.data?.grandOrbit, resetNavigationInput, requestAppFrame);
  syncEmberObservation(app,state.systemSpec,state.orbitBody,observationPrimary,scene?.camera,resetNavigationInput,requestAppFrame);
  const crown = observationPrimary?.userData.crownWeather === true && isCrown(state.systemSpec?.id,state.orbitBody?.id,Boolean(state.orbitBody?.isMoon),Boolean(state.orbitBody?.isStar));
  syncCrownAtmosphere(app,crown ? state.systemSpec.id : null,crown ? state.orbitBody.id : null,resetNavigationInput);
  syncSanctumI(app, observationPrimary, state.systemSpec, state.orbitBody, scene?.data?.grandOrbit, resetNavigationInput, requestAppFrame);
  syncCrownFrost(app, observationPrimary, scene?.data?.grandOrbit, resetNavigationInput, requestAppFrame);
  syncSwanIObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncDysonGardenObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncHorizonIEclipseObservation(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput);
  syncTaurusIObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncBeaconLimbObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncKeelIceObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCygnusBObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncGargantuaHaloObservation(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput);
  syncCarinaESpectrum(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCarinaFObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCrabTitanObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncVelaDDustObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncSiriusIVObservation(app, observationPrimary ? state.systemSpec : null, observationPrimary ? state.orbitBody : null, resetNavigationInput);
  syncCarinaDObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncVelaCObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncEdmundsThermalObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncGlaciesTideObservation(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput);
  syncCrabFrostObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncVelaBObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCarinaCObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncAlphaCenOuterObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCrabAnvilObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncSiriusIObservation(app, observationPrimary ? state.systemSpec : null, observationPrimary ? state.orbitBody : null, resetNavigationInput);
  syncVegaBCloudObservation(app, observationPrimary, state.systemSpec, state.orbitBody, resetNavigationInput);
  syncVegaCObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncAureliaObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncSanctumMirrorObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCarinaObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncCarinaLavaObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncGargantuaObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncMillerClockObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
  syncSolarCoronagraph(app, observationPrimary, requestAppFrame);
  syncEnceladusObservation(app, observationPrimary, requestAppFrame);
  if (pendingObservationAutoOpen) {
    if (performance.now() > pendingObservationAutoOpen.expiresAt || (state.view !== 'orbit' && !atlasWarpDrive.isActive())) {
      pendingObservationAutoOpen = null;
    } else if (observationPrimary && state.orbitBody?.id === pendingObservationAutoOpen.targetId) {
      const launchBtn = app.querySelector(`button.atlas-observation-launch[data-atlas-observation="${pendingObservationAutoOpen.id}"]`);
      if (launchBtn && !launchBtn.hidden) {
        pendingObservationAutoOpen = null;
        launchBtn.click();
      }
    }
  }
  const sanderSlot=byId('orbit-mercury-sander-slot');
  const sanderAllowed=mayOpenMercurySanderSurvey();
  if(sanderSlot && sanderSlot.hidden===sanderAllowed) sanderSlot.hidden=!sanderAllowed;
  if(!sanderAllowed){
    mercurySanderOpening=null;
    mercurySanderSurvey?.close();
  }
  const hud = byId('orbit-wonder-hud');
  if (!hud) return;
  if (state.view !== 'orbit' || atlasWarpDrive.isActive()) {
    if (!hud.hidden) hud.hidden = true;
    syncOrbitNebulaControls(false);
    wonderScan.active = false;
    wonderScan.progress = 0;
    state.orbitWonderStatus = null;
    return;
  }
  const tel = scene?.getOrbitWonderTelemetry?.();
  if (!tel?.wonder) {
    if (!hud.hidden) hud.hidden = true;
    syncOrbitNebulaControls(false);
    wonderScan.active = false;
    state.orbitWonderStatus = null;
    return;
  }
  if (tel.phenomenon === 'supernova-nebula') {
    if (tel.nebulaBand !== state.orbitNebulaBand) {
      scene?.setOrbitNebulaBand?.(state.orbitNebulaBand);
    }
    syncOrbitNebulaControls(true, state.orbitNebulaBand);
  } else {
    syncOrbitNebulaControls(false);
  }
  const wonder = tel.wonder;
  const discovered = wonderExpedition.isDiscovered(wonder.id);
  const { effects } = wonderExpedition.getShipUpgrades();

  if (wonderScan.active && wonderScan.wonderId !== wonder.id) {
    wonderScan.active = false;
    wonderScan.progress = 0;
  }
  if (wonderScan.active && !discovered && dt > 0) {
    const duration = Math.max(0.35, effects.scanDurationSec || 1.25);
    wonderScan.progress = Math.min(1, wonderScan.progress + dt / duration);
    if (wonderScan.progress >= 1) {
      wonderScan.active = false;
      wonderScan.progress = 1;
      audio.play('scan');
      openWonderChoiceOverlay(wonder.id);
    }
  }

  state.orbitWonderStatus = {
    wonderId: wonder.id,
    discovered,
    scanning: wonderScan.active,
    scanProgress: wonderScan.progress,
  };
  scene?.setOrbitWonderBeaconState?.(state.orbitWonderStatus);

  hud.hidden = false;
  hud.classList.toggle('is-discovered', discovered);
  hud.classList.toggle('is-scanning', wonderScan.active);
  const badgeEl = byId('orbit-wonder-badge');
  const nameEl = byId('orbit-wonder-name');
  const metaEl = byId('orbit-wonder-meta');
  const fillEl = byId('orbit-wonder-fill');
  const scanBtn = byId('orbit-wonder-scan-btn');
  if (badgeEl) badgeEl.textContent = discovered ? '✦ 已归档奇观' : (wonderScan.active ? '✦ 光谱解析中' : '✦ 奇观信号锁定');
  if (nameEl && nameEl.textContent !== wonder.name) nameEl.textContent = wonder.name;
  if (metaEl) {
    metaEl.textContent = discovered
      ? `${wonder.sourceTag} · ${navigator.maxTouchPoints ? '查看档案' : '按 Q 查看档案'}`
      : (wonderScan.active
        ? `解析进度 ${Math.round(wonderScan.progress * 100)}%`
        : `距信标 ${Math.round(tel.distance)}u · ${navigator.maxTouchPoints ? '轻触光谱扫描' : '按 Q 或点击光谱扫描'}`);
  }
  if (fillEl) fillEl.style.width = `${Math.round((discovered ? 1 : wonderScan.progress) * 100)}%`;
  if (scanBtn) {
    const labelSpan = scanBtn.querySelector('span');
    const label=discovered ? '档案' : wonderScan.active ? '扫描中' : '扫描';
    if (labelSpan && labelSpan.textContent!==label) labelSpan.textContent=label;
    const caption=`${label} · ${wonder.name}`;
    if (scanBtn.title!==caption) scanBtn.title=caption;
  }
}

function revealSignal() {
  if (state.view === 'orbit') {
    triggerOrbitWonderScan();
    return;
  }
  fieldInput('scan');
}
function interact() { fieldInput('use'); }

function boardShip() {
  if (ridingLunarLink()) return false;
  if (state.view !== 'surface' || state.player.flying || state.paused) return false;
  const ship = findMarker('ship');
  if (state.course || state.futureBaseInterior || state.portrait || state.motion.airborne) return false;
  if (!ship || !atHatch()) {
    toast('按 X 引导至舱口，靠近后再登舰', 'warning');
    return false;
  }
  setApproach(1, 1.8, true);
  state.approach.boarded = true;
  state.message = '已登舰 · Space 起飞，X 停靠，拖动查看舰体';
  updateInterface();
  return true;
}

function launch() {
  changeFlight(1);
}

function returnToObservation() {
  if (state.view === 'orbit') {
    if (atlasWarpDrive.isActive()) atlasWarpDrive.cancel();
    state.warpMenuOpen = false;
    const context = state.orbitReturnContext ?? { systemSpec: null, selectedSystemId: 'sol', selectedSystemPlanet: null, selectedMoon: null, currentPlanetSpec: null, selectedPlanet: 'mars' };
    state.view = 'solar';
    state.scaleId = (state.systemSpec ?? context.systemSpec) ? 7 : 8;
    state.systemSpec = state.systemSpec ?? context.systemSpec;
    state.selectedSystemId = state.selectedSystemId ?? context.selectedSystemId;
    state.selectedSystemPlanet = state.selectedSystemPlanet ?? context.selectedSystemPlanet;
    state.selectedMoon = state.selectedMoon ?? context.selectedMoon;
    state.currentPlanetSpec = state.currentPlanetSpec ?? context.currentPlanetSpec;
    state.selectedPlanet = state.selectedPlanet ?? context.selectedPlanet;
    state.player.flying = false;
    state.player.altitude = 0;
    state.player.flightSpeed = 0;
    state.player.throttle = 0;
    state.orbitReturnContext = null;
    state.catalogOpen = true;
    state.message = `已返回${worldDisplayName(resolveLandingTarget())}轨道观测。`;
    toast('已返回行星轨道观测', 'success');
    renderPlanetList();
    updateInterface();
  } else if (state.view === 'surface' && state.player.flying) {
    if (state.approach?.manual) { parkEarthHelm(); return; }
    if (state.approach?.level <= 2) {
      state.approach.direction = -1;
      finishApproach();
    } else changeFlight(-1);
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
  if (state.view !== 'orbit' || isPeacefulGrandOrbit()) return;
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
        if (remaining === 0) {
          ledger.recordEncounter({
            id: `orbit:${state.surfaceTarget?.id ?? 'sol'}:${state.kills}`,
            outcome: 'victory',
            sector: state.surfaceTarget?.name ?? '近轨道空域',
            reward: { gold: 10 },
          });
          state.inventory = { ...ledger.snapshot().inventory };
        }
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
          ledger.recordEncounter({
            id: `surface:${state.surfaceTarget?.id ?? 'world'}:${state.kills}`,
            outcome: 'victory',
            sector: state.surfaceTarget?.name ?? '行星地表',
            reward: { chromatic: 3, ferrite: 5 },
          });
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

function flyingCamera() {
  return state.freeFlight || state.view === 'orbit' || !!state.approach?.manual;
}
function toggleCamera() {
  state.shipLens = null;
  state.groundLens.orbit = null;
  if (state.freeFlight) {
    scene.flightLens.reset();
    state.flightFirst = !state.flightFirst;
    toast(state.flightFirst ? '自由驾驶 · 第一人称' : '自由驾驶 · 第三人称，拖动环视', 'info');
    requestAppFrame();
    return;
  }
  if (state.view === 'solar' && !state.freeFlight && !state.cruiserTour) {
    state.warpCamera = state.warpCamera === 'first' ? 'third' : 'first';
    toast(state.warpCamera === 'third' ? '跃迁镜头 · 星舰追尾' : '跃迁镜头 · 第一视角', 'info');
    updateInterface();
    return;
  }
  if (state.view !== 'surface' && state.view !== 'orbit') return;
  if (state.view === 'surface' && state.approach?.manual && state.surfaceTarget?.id === 'earth') {
    state.player.camera = ({ third:'first', first:'cockpit', cockpit:'third' })[state.player.camera] ?? 'cockpit';
  } else state.player.camera = state.player.camera === 'first' ? 'third' : 'first';
  if (state.view === 'orbit') state.warpCamera = state.player.camera;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if (state.view === 'orbit') {
    const orbitBodyName = state.orbitBody?.isStar ? (state.orbitBody.name || '主恒星') : worldDisplayName(state.orbitBody);
    state.message = `${orbitBodyName ?? '行星'} · V 视角 · G 跃迁 · ${orbitControlHint(state.orbitBody)}`;
    if (navigator.maxTouchPoints) toast(state.player.camera === 'first' ? '第一视角' : '霜珠星舰追尾');
    else toast(state.player.camera === 'first'
      ? '宏大第一视角 · 无遮挡近轨全景（按 V 切换霜珠星舰追尾）'
      : '霜珠星格 · 十二芒雕花星舰追尾（按 V 切回第一视角）');
  } else {
    const label = state.player.camera === 'cockpit' ? '机内驾驶位' : state.player.camera === 'first' ? '第一人称视角' : '第三人称视角';
    toast(label + (state.player.camera === 'first' ? ' · 点击画面锁定鼠标，Esc 退出' : ''), 'info');
  }
  updateInterface();
}

function setPaused(paused) {
  if (state.paused === paused) return;
  state.paused = paused;
  if (paused && state.view === 'surface' && state.motion) cancelReading(state.motion);
  if (paused && document.pointerLockElement === canvas) document.exitPointerLock();
  if (!paused) state.helpOpen = false;
  held.clear();
  cancelMove(state.motion);
  pointer = null;
  touchPointers.clear();
  firingPointer = false;
  state.aiming = false;
  previousFrame = 0;
  if (state.approach) state.approach.last = performance.now();
  updateInterface();
  requestAppFrame();
}

function performAction(action) {
  switch (action) {
    case 'gravity': state.gravityEnabled = !state.gravityEnabled; updateInterface(); break;
    case 'gravity-next': state.gravitySource = (state.gravitySource + 1) % 3; updateInterface(); break;
    case 'archive': state.archiveOpen = !state.archiveOpen; updateInterface(); break;
    case 'archive-upload': { const count = ledger.upload(); state.ledgerVisits = ledger.snapshot().visited; renderArchive(); toast(count ? ledger.persistent === false ? `${count} 项发现仅在本会话标记为本地归档，刷新后会丢失` : `${count} 项发现已标记为本地归档` : '没有待归档发现', count ? 'success' : 'info'); break; }
    case 'supply-deliver': {
      const res = advanceSupplyRoute(ledger, { port: 'homeport' });
      renderArchive();
      if (res.action === 'delivered') {
        toast(res.saved
          ? `补给单已签收送达（+${res.reward} 信用点，已同步探索端）`
          : `补给单已在会话内签收（+${res.reward} 信用点，本地存储受限请点击重试保存）`,
        res.saved ? 'success' : 'warning');
      } else {
        toast('当前没有可签收的在途补给单', 'info');
      }
      break;
    }
    case 'supply-accept': {
      const res = advanceSupplyRoute(ledger, { port: 'twin-arc' });
      renderArchive();
      if (res.action === 'loaded') {
        toast(res.saved
          ? `已接取双弧港补给单（${res.order.id}），已同步探索端`
          : `已在会话内接取补给单（${res.order.id}，本地存储受限）`,
        res.saved ? 'success' : 'warning');
      } else {
        toast('已有在途补给单，请先完成签收或取消', 'warning');
      }
      break;
    }
    case 'supply-cancel': {
      const res = cancelActiveSupplyOrder(ledger);
      renderArchive();
      if (res.action === 'cancelled') {
        toast(res.saved ? '已取消在途补给单并同步探索端' : '已在会话内取消补给单（本地存储受限）', 'info');
      } else {
        toast('当前无在途补给单', 'info');
      }
      break;
    }
    case 'archive-retry-save': {
      const res = retryLedgerPersistence(ledger);
      renderArchive();
      if (res.ledgerSaved && res.mirrorSaved) {
        toast('双端存档已成功恢复本地持久化', 'success');
      } else if (res.ledgerSaved) {
        toast('主账本已恢复持久化，旧探索镜像键暂不可写', 'warning');
      } else {
        toast('本地存储仍不可用或配额已满，进度继续保留在当前会话', 'warning');
      }
      break;
    }
    case 'rename-target': { const name = $('#rename-input').value.trim(); if (name && ledger.rename(archiveTargetId(), name)) { renderArchive(); updateInterface(); toast(ledger.persistent === false ? '名称仅保存在本会话' : '名称已保存到本地档案', 'success'); } else toast('名称不能为空或无法保存', 'warning'); break; }
    case 'enter-system': if (state.view === 'galaxy' && state.selectedSystemId) enterMappedSystem(state.selectedSystemId); break;
    case 'empire-core-open':
      empirePanelOpen = true;
      renderEmpireCoreLoop();
      byId('empire-core-loop').querySelector('.empire-core-minimize').focus();
      break;
    case 'empire-core-minimize':
      empirePanelOpen = false;
      renderEmpireCoreLoop();
      byId('atlas-menu-btn').focus();
      break;
    case 'empire-core-start': beginEmpireCoreSlice(); break;
    case 'empire-core-takeover': empireCoreTakeover(); break;
    case 'empire-core-scan': empireCoreScan(); break;
    case 'empire-core-reward': empireCoreReward(); break;
    case 'empire-core-next': empireCoreNext(); break;
    case 'enter-surface': {
      const target = resolveLandingTarget();
      if (target) enterSurface(target);
      else toast('请先选择一颗行星或卫星', 'warning');
      break;
    }
    case 'enter-grand-orbit': {
      pendingObservationAutoOpen = null;
      const target = resolveCurrentOrbitWarpTarget();
      startIntraWarpToTarget(target);
      break;
    }
    case 'enter-observation': {
      const target = resolveCurrentOrbitWarpTarget();
      const obs = target ? resolveAuthoredObservation(target.id) : null;
      if (target && obs) {
        pendingObservationAutoOpen = { id: obs.id, targetId: target.id, expiresAt: performance.now() + 25000 };
        startIntraWarpToTarget(target);
      } else if (target) {
        startIntraWarpToTarget(target);
      }
      break;
    }
    case 'toggle-warp-menu': {
      state.warpMenuOpen = !state.warpMenuOpen;
      if (state.warpMenuOpen) {
        state.warpTab = (state.view === 'solar' || state.view === 'orbit') ? 'intra' : 'interstellar';
      }
      updateInterface();
      break;
    }
    case 'close-warp-menu': {
      state.warpMenuOpen = false;
      updateInterface();
      break;
    }
    case 'warp-cancel': {
      pendingObservationAutoOpen = null;
      atlasWarpDrive.cancel();
      break;
    }
    case 'toggle-wonders': {
      state.wonderCodexOpen = !state.wonderCodexOpen;
      if (state.wonderCodexOpen) {
        state.warpMenuOpen = false;
        state.archiveOpen = false;
      }
      updateInterface();
      break;
    }
    case 'close-wonders': {
      state.wonderCodexOpen = false;
      updateInterface();
      break;
    }
    case 'wonder-go-tracked': {
      const tracked = wonderExpedition.getTrackedWonder();
      if (tracked) navigateToWonder(tracked.id);
      break;
    }
    case 'orbit-mercury-sander': {
      openMercurySanderSurvey();
      break;
    }
    case 'orbit-wonder-scan': {
      triggerOrbitWonderScan();
      break;
    }
    case 'orbit-nebula-dive': {
      if (atlasWarpDrive.isActive()) break;
      voyage.stop();
      stopWonderGrandTour(true);
      resetNavigationInput();
      scene.freeFlight?.clearInputs?.();
      lightChase.open(true, REMNANT.wonder, { band: state.orbitNebulaBand });
      break;
    }
    case 'close-wonder-choice': {
      closeWonderChoiceOverlay();
      updateInterface();
      break;
    }
    case 'wonder-next-signal': {
      closeWonderChoiceOverlay();
      const next = wonderExpedition.getTrackedWonder();
      if (next) navigateToWonder(next.id);
      else updateInterface();
      break;
    }
    case 'wonder-capture-postcard': {
      requestWonderPostcardCapture(null, { silent: false });
      break;
    }
    case 'close-postcard-preview': {
      closePostcardPreview();
      break;
    }
    case 'wonder-grand-tour': {
      startWonderGrandTour();
      break;
    }
    case 'wonder-tour-next': {
      advanceWonderTourStop();
      break;
    }
    case 'wonder-tour-stop': {
      stopWonderGrandTour(false);
      break;
    }
    case 'scan': revealSignal(); break;
    case 'interact': interact(); break;
    case 'course': toggleCourse(); break;
    case 'retry-course': resetCourse(true); break;
    case 'run': state.motion.runToggle = !state.motion.runToggle; break;
    case 'training': guideTraining(); break;
    case 'sport-gear': movementAction('KeyG'); break;
    case 'wind-open': fieldInput('wind'); break;
    case 'wind-0': case 'wind-1': case 'wind-2': fieldInput(Number(action.at(-1))); break;
    case 'signal': fieldInput('scan'); break;
    case 'companion': fieldInput('companion'); break;
    case 'survey-next': fieldInput('use'); break;
    case 'walk-home': fieldBoard(); break;
    case 'lunar-link': lunarShuttle(); break;
    case 'field-view': if (state.portrait) togglePortrait(); else toggleCamera(); break;
    case 'tone-0': case 'tone-1': case 'tone-2': fieldInput(Number(action.at(-1))); break;
    case 'close-align': fieldInput('close'); break;
    case 'portrait': togglePortrait(); break;
    case 'weather':
      state.weatherMode = ({ auto: 'clear', clear: 'storm', storm: 'auto' })[state.weatherMode];
      updateApproachHUD();
      break;
    case 'hold-approach': toggleHover(); break;
    case 'earth-helm': openEarthHelm(); break;
    case 'helm-cycle': switchHelmRoute(); break;
    case 'ship-variant': cycleShipVariant(); break;
    case 'reverse-approach':
      if (state.approach?.manual) {
        state.sunPreset = ({auto:'day',day:'dusk',dusk:'night',night:'auto'})[state.sunPreset] ?? 'day';
      } else if (state.approach) changeFlight(-state.approach.direction);
      break;
    case 'finish-approach': state.approach?.manual ? parkEarthHelm() : finishApproach(); break;
    case 'orbit-land': enterSurface(); break;
    case 'board': fieldBoard(); break;
    case 'launch': launch(); break;
    case 'return': returnToObservation(); break;
    case 'camera': toggleCamera(); break;
    case 'close-catalog': state.catalogOpen = false; updateInterface(); break;
    case 'open-catalog':
      resetDisplayOptions();
      state.catalogOpen = true;
      updateInterface();
      break;
    case 'cruiser-tour': {
      if (state.freeFlight) {
        state.freeFlight = false;
        scene.deactivateFreeFlight();
      }
      state.cruiserTour = !state.cruiserTour;
      if (state.cruiserTour && !(state.view === 'solar' || (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId)))) {
        state.view = 'galaxy';
        state.scaleId = 5;
      }
      state.message = state.cruiserTour
        ? 'ELYSANTHEM 星舰环游已启动 · 正在巡航各大在轨星系；点击任意天体可立即转向伴飞，拖动鼠标自由环顾。'
        : '已退出星舰环游模式，恢复自由星图视角。';
      toast(state.cruiserTour ? 'ELYSANTHEM 星舰环游启动' : '已退出星舰环游', 'info');
      updateInterface();
      requestAppFrame();
      break;
    }
    case 'free-flight': {
      state.freeFlight = !state.freeFlight;
      if (state.freeFlight) {
        empirePanelOpen = false;
        // The toolbar button otherwise consumes Space and Esc while piloting.
        byId('free-flight-btn').blur();
        state.cruiserTour = false;
        if (!(state.view === 'solar' || (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId)))) {
          state.view = 'solar';
          state.scaleId = 8;
          state.systemSpec = null;
        }
        state.shipLens=null;
        state.flightFirst=false;
        scene.activateFreeFlight();
        state.message = scene.freeFlight.state.fromArrival
          ? '已接管星舰 · W 推进 / A·D 转向 / Q·E 侧移 / Space·Z 升降 / Shift 加力 / 靠近可着陆行星后按 L 降落'
          : '星舰自由驾驶已启动 · W 推进 / A·D 转向 / Q·E 侧移 / Space·Z 升降 / Shift 加力，飞近行星可连续降落。';
        toast('第三人称自由驾驶 · 拖动环视，右键拖动转向，V 切换，N 追尾', 'info');
      } else {
        scene.deactivateFreeFlight();
        state.message = '已退出自由驾驶，恢复星图观测视角。';
        toast('已退出自由驾驶', 'info');
      }
      updateInterface();
      requestAppFrame();
      break;
    }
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
    case 'toggle-mission':
      if (state.view==='orbit') state.orbitDetails=!state.orbitDetails;
      else state.missionCollapsed=!state.missionCollapsed;
      updateInterface();
      break;
    case 'settings': state.helpOpen = false; setPaused(!state.paused); break;
    case 'close-settings': setPaused(false); break;
    case 'help': state.helpOpen = !state.helpOpen; if (state.helpOpen) setPaused(true); else updateInterface(); break;
    case 'close-help': state.helpOpen = false; setPaused(false); break;
    case 'close-modal': setPaused(false); break;
  }
}

function resetGroundMotion() {
  state.groundLens.orbit = null;
  state.motion = createMotion();
  state.oxygen = 100;
  Object.assign(state.player, { jetpackHeight: 0, jetpackVel: 0, jetpacking: false });
  held.clear();
}

function toggleCourse() {
  if (ridingLunarLink() || state.futureBaseInterior) return;
  if (state.view !== 'surface' || state.paused || state.approach || state.portrait) return;
  const p = state.player;
  if (state.course) {
    Object.assign(p, state.course.returnPose);
    state.course = null;
    resetGroundMotion();
  } else {
    const {x,z,yaw,pitch} = p;
    state.course = createCourse(state.ground, state.surfaceTarget.seed, {x,z,yaw,pitch});
    resetGroundMotion();
    recallCourse(state.course, p, state.ground);
  }
  leaveWindmill(state.survey);
  Object.assign(state.survey, { navigate: false, syncing: false, training: !!state.course });
  updateInterface();
}

function resetCourse(restart) {
  const c = state.course;
  if (!c || state.view !== 'surface' || state.paused || state.approach || state.portrait) return;
  if (restart) state.course = createCourse(state.ground, state.surfaceTarget.seed, c.returnPose);
  const { runToggle, energy } = state.motion;
  resetGroundMotion();
  state.motion.runToggle = runToggle;
  if (!restart) state.oxygen = state.motion.energy = energy;
  recallCourse(state.course, state.player, state.ground);
  updateInterface();
  requestAppFrame();
}

function onCheckpoint(c) {
  audio.play('ui');
  if (c.index === c.pads.length) {
    finishCourse(c);
    toast((c.newBest ? '刷新纪录' : '跑酷完成') + ' · ' + c.time.toFixed(2) + ' 秒', 'success');
  }
}

function updateMovementHUD() {
  const m = state.motion, c = state.course;
  const set = (id,v) => {
    const el = byId(id);
    if (el.textContent !== v) el.textContent = v;
  };
  fieldHUD.motion(m,c);
  const run = byId('survey-run');
  const pressed = String(m.runToggle || held.has('ShiftLeft') || held.has('ShiftRight'));
  if (run.getAttribute('aria-pressed') !== pressed) run.setAttribute('aria-pressed', pressed);
  const gear = byId('survey-gear'), practice = byId('survey-training');
  const open = !c && state.survey.courtyard && !state.futureBaseInterior && !state.survey.syncing;
  gear.hidden = practice.hidden = !open;
  if (open) {
    const gearLabel = m.airborne ? m.wing ? '收翼' : '开翼' : m.skating ? '收板' : '滑板';
    if (gear.lastElementChild.textContent !== gearLabel) gear.lastElementChild.textContent = gearLabel;
    const active = String(m.skating || m.wing);
    if (gear.getAttribute('aria-pressed') !== active) gear.setAttribute('aria-pressed',active);
    const trainingLabel = state.survey.navigate === 'training' ? '停止' : '训练道';
    if (practice.lastElementChild.textContent !== trainingLabel) practice.lastElementChild.textContent = trainingLabel;
  }
  const slide = byId('survey-slide').lastElementChild;
  const actionLabel = open && m.airborne ? m.skating ? '抓板' : '受身' : '滑铲';
  if (slide.textContent !== actionLabel) slide.textContent = actionLabel;
  const feedback = byId('survey-feedback');
  const ready = m.forecast && m.forecast.time <= .4 && !m.skating;
  const note = m.forecast ? (m.skating ? '松手落板' : ready ? (m.rollQueue ? '准备受身' : 'Z 受身') :
    m.forecast.pad ? '落点在台上' : '即将落地') : !m.airborne && m.noteTime>0 ? m.note : '';
  feedback.hidden = !open || !note;
  if (!feedback.hidden) {
    feedback.dataset.ready = String(!!ready || m.noteTime>0);
    set('survey-feedback',note);
  }
  set('survey-pace', m.mode + ' · ' + m.speed.toFixed(1) + ' m/s');
  set('survey-course', c ? '退出跑酷 · T' : '浮台跑酷 · T');
  const track = byId('course-track');
  const retry = byId('course-retry');
  const signal = byId('survey-signal');
  if (track.hidden !== !c) {
    track.hidden = !c;
    signal.querySelector('span').textContent = c ? '回位' : '扫描';
    signal.title = c ? '回到最近通过的浮台，计时继续' : '扫描附近信号';
  }
  if (c) {
    const done = c.index === c.pads.length;
    if (retry.hidden !== done) retry.hidden = done;
    if (track.dataset.step !== String(c.index)) {
      track.dataset.step = c.index;
      for (let i = 0; i < track.children.length; i++) {
        track.children[i].className = i < c.index ? 'lit' : i === c.index ? 'next' : '';
      }
    }
    const info = courseReadout(c, state.player, m, state.ground);
    set('survey-sector', '浮台跑酷 · ' + (c.running ? c.time.toFixed(2) + ' s' : '移动开始计时'));
    set('survey-count', c.index + ' / ' + c.pads.length);
    set('survey-title', info.title);
    set('survey-distance', info.distance);
    set('survey-copy', info.hint);
    const label = byId('survey-next').querySelector('span');
    const action = done ? '再跑一次' : '对准下一座';
    if (label.textContent !== action) label.textContent = action;
  } else if (!retry.hidden) retry.hidden = true;
}

function guideTraining() {
  const field = state.survey;
  if (!field?.courtyard || state.paused || state.course || state.approach || state.futureBaseInterior ||
      state.motion.airborne || state.portrait || field.syncing) return;
  const stop = field.navigate === 'training';
  leaveWindmill(field,true);
  cancelReading(state.motion);
  cancelMove(state.motion);
  field.walk = null;
  field.navigate = stop ? false : 'training';
  requestAppFrame();
}

function movementAction(code) {
  if (ridingLunarLink()) return;
  if (state.view !== 'surface' || state.approach || state.paused || !state.motion) return;
  if (state.portrait) followLiveMotion();
  if (state.survey.syncing) state.survey.syncing = false;
  state.survey.navigate = false;
  if (state.survey.courtyard) cancelReading(state.motion);
  if (code === 'KeyG') toggleGear(state.motion, state.player);
  else queueMove(state.motion, code);
  requestAppFrame();
}

function useCourtyard(action) {
  const location = roomAction(scene.getFutureGroundInfo(), state.player);
  if (location === 'leave' && action === 'use') { toggleFutureBaseInterior(); return; }
  const field = state.survey;
  const service = location === 'service' && action === 'use';
  if (service) {
    state.oxygen = state.motion.energy = state.health = state.shield = 100;
  }
  field.message = service ? '补给完成 · ' + surveyText(field, state.player).title
    : location === 'observe' ? '已记录农田全景 · 沿右侧楼梯下楼，或按 X 返回门外'
    : '沿中庭右侧上楼观察农田，中央工作台可补给，X 快速离开';
  field.timer = 3.2;
  state.motion.gesture = service ? 'tune' : 'scan';
  state.motion.gestureTime = 0;
  audio.play('ui');
  updateSurveyHUD();
  requestAppFrame();
}

function toggleFutureBaseInterior() {
  const info = scene?.getFutureGroundInfo?.();
  const entry = info?.entry;
  if (!info || !entry || state.surfaceTarget?.id !== 'earth') return false;
  if (state.futureBaseInterior) {
    leaveWindmill(state.survey);
    info.setInteriorOpen?.(false);
    state.survey.indoors = false;
    state.survey.timer = 0;
    state.futureBaseInterior = false;
    Object.assign(state.player, { x: entry.exitX, z: entry.exitZ, yaw: 0, pitch: 0, camera: state.futureBasePreviousCamera || 'third' });
    resetGroundMotion();
    toast('已离开基地中庭 · E 重新进入', 'info');
    updateInterface();
    requestAppFrame();
    return true;
  }
  const distance = Math.hypot(state.player.x - entry.x, state.player.z - entry.z);
  if (distance > 3.2) return false;
  Object.assign(state.survey, { navigate:false, syncing:false, walk:null, indoors:true, timer:0 });
  leaveWindmill(state.survey);
  info.setInteriorOpen?.(true);
  state.futureBaseInterior = true;
  state.futureBasePreviousCamera = state.player.camera || 'third';
  // The interior uses a dedicated third-person room shot. This keeps the
  // character visible while exposing the entrance, console and habitat bay.
  Object.assign(state.player, { x: entry.insideX, z: entry.insideZ, yaw: 0, pitch: 0, camera: 'third' });
  resetGroundMotion();
  toast('中庭 · E 操作附近设施，X 快速离开', 'success');
  updateInterface();
  requestAppFrame();
  return true;
}

const STATION_WING_LABELS = Object.freeze({
  cryo: '双弧深冰热钻采集井塔',
  thermal: '双弧偏折遮阳散热穹幕',
  vacuum: '双弧深空射电光学干涉阵',
  biosphere: '双弧大气生态温室弧廊',
});

function soundFootwork(m,p,dt) {
  const step = Math.floor(m.stride/Math.PI);
  const surface = state.futureBaseInterior ? 'glass' : m.wallLeft || m.traverse || (!m.airborne && p.jetpackHeight>.2) ? 'metal' : 'grass';
  const onset = m.mode!==m.lastSound;
  const mode = m.traverse || m.wallLeft ? 'catch' : m.pushOff>.42 ? 'push' : null;
  if (m.impactPeak>.08) audio.motion('land',surface,.35+m.impactPeak);
  else if (onset && mode) audio.motion(mode,surface,1);
  else if (!m.airborne && m.speed>.4 && m.lastStep!=null && step!==m.lastStep)
    audio.motion('step',surface,Math.min(1,.42+m.speed*.055));
  const stream = p.jetpacking ? 'jet' : m.wing || m.dashLeft ? 'wind' :
    m.braking ? 'brake' : (m.skating && m.speed>1 || m.slideLeft) && !m.airborne ? 'carve' : null;
  m.soundDelay=(m.soundDelay ?? 0)-dt;
  if (stream && (m.soundDelay<=0 || stream!==m.stream)) {
    audio.motion(stream,surface,Math.min(1.1,.48+m.speed*.04));
    m.soundDelay=stream==='wind' ? .162 : .121;
  }
  m.stream=stream;
  m.lastSound=m.mode;
  m.lastStep=step;
}

function runGround() {
  const keys = fieldHUD.keys(screenPad?.keys);
  const p = state.player, m = state.motion;
  const movementFuture = scene?.getFutureGroundInfo?.();
  const assets = movementFuture?.crew;
  if (assets?.crewFailed && p.camera !== 'first' && !p.flying) {
    p.camera='first';
    state.portrait=null;
    toast('角色载入失败，暂时使用第一人称', 'warning');
    updateInterface();
  }
  if (assets?.cityFailed && !assets.cityWarningShown) {
    assets.cityWarningShown=true;
    toast('庭院建筑载入失败，仍可在户外活动', 'warning');
  }
  const manual = fieldHUD.moving || screenPad?.keys.size || ['KeyW','KeyS','KeyD','KeyA','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k => held.has(k));
  if (state.portrait && (manual || state.motion.airborne || state.motion.speed > .25)) followLiveMotion();
  if (state.portrait) return;
  const dt = state.surfaceDelta;
  const link = activeLunarLink();
  tickLunarLink(link,p,dt);
  if (occupied(link)) return;
  const guided = state.survey.navigate && !manual;
  const x = p.x, z = p.z;
  advanceSurvey(state.survey, p, dt, manual, reduceFlightMotion());
  const c = state.course;
  const previousPad = c?.index;
  const surfaceObstacles = state.futureBaseInterior ? null : scene?.getSurfaceObstacles?.() ?? null;
  if (guided && dt > 0 && movementFuture && !state.futureBaseInterior) {
    guideCourtyard(state.survey, p, Math.min(dt,.12), reduceFlightMotion(), surfaceObstacles, movementFuture.anchor);
  }
  const movementGround = !movementFuture || c ? state.ground : state.futureBaseInterior
    ? (px, pz) => movementFuture.interiorHeight(px, pz, state.ground(px, pz))
    : (px, pz) => movementFuture.walkHeight(px, pz, movementFuture.ground(px, pz));
  const arena = !c && !state.futureBaseInterior && movementFuture?.training;
  if (!arena && m.outdoor) resetSport(m);
  m.outdoor = arena || null;
  advanceMotion(p, m, keys, dt, state.surfaceTarget.gravityG, state.survey.companion,
    movementGround, c?.pads ?? (arena ? state.survey.windmill?.supports : null) ?? [], guided, c?.step, surfaceObstacles, state.surfaceTarget, state.futureBaseInterior);
  if (!c && movementFuture) {
    const attempted = Math.hypot(p.x - x, p.z - z);
    movementFuture.constrainWalk(p, x, z);
    const travel = Math.hypot(p.x - x, p.z - z);
    if (!guided && travel < attempted && dt > 0 && !m.airborne) {
      m.speed = travel / dt;
      if (m.slideLeft <= 0 && m.dashLeft <= 0) m.stride -= 2 * Math.PI * (attempted - travel) / cycleLength(m.sprint, state.futureBaseInterior);
    }
  }
  if (movementFuture && dt>0) soundFootwork(m,p,dt);
  if (c && c.index !== previousPad) onCheckpoint(c);
  if (guided) {
    const travel = Math.hypot(p.x - x, p.z - z);
    m.stride += 2 * Math.PI * travel / cycleLength(0);
    m.speed = dt > 0 ? travel / dt : 0;
    const dx = p.x - x, dz = p.z - z;
    const length = Math.max(travel, .00001);
    m.forward = -(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / length;
    m.strafe = (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / length;
  }
  if (state.survey.courtyard) {
    if (!c) windmill.tick(dt);
    const action = tickReading(state.survey, p, m, dt);
    if (action?.windmill) windmill.finish(action);
    else if (action != null) commitSurveyInput(action, true);
  } else if (m.gesture) {
    m.gestureTime += dt;
    if (m.gestureTime >= 1.6 || m.speed > .2 || m.airborne) m.gesture = null;
  }
  // 基地主楼、行星专属功能翼与降落艇近距补给休整 & 专属设施探索发现登记
  const stationInfo = scene?.getSurfaceStationInfo?.();
  if (stationInfo && dt > 0) {
    const sa = stationInfo.stationAnchor;
    const wa = stationInfo.wingAnchor;
    const nearMain = sa && Math.hypot(p.x - sa.x, p.z - sa.z) < 7.2;
    const nearShip = !p.flying && Math.hypot(p.x - 0, p.z - 7) < 6.5;
    if (nearMain || nearShip) {
      m.energy = Math.min(100, m.energy + dt * 22);
      if (state.shield < 100) state.shield = Math.min(100, state.shield + dt * 16);
    }
    if (wa && Math.hypot(p.x - wa.x, p.z - wa.z) < 7.5) {
      const worldId = state.surfaceTarget?.id ?? 'world';
      const wingDiscId = `station-wing:${worldId}:${stationInfo.archetype}`;
      if (!state.discoveredIds.has(wingDiscId)) {
        const wingName = STATION_WING_LABELS[stationInfo.archetype] ?? '双弧前哨功能翼';
        recordDiscovery(wingDiscId, '设施', wingName, { world: state.surfaceTarget?.name ?? worldId, archetype: stationInfo.archetype });
        toast(`发现行星专属设施：${wingName} · 维生与护盾充能中`, 'success');
      }
    }
  }
  const futureBase = scene?.getFutureGroundInfo?.();
  if (state.futureBaseInterior && futureBase?.inside && dt > 0) {
    // The interior is a working habitat, not a backdrop. Its life-support,
    // recharge and logistics consoles provide the same practical recovery as
    // a landed service bay while the player is inside.
    m.energy = Math.min(100, m.energy + dt * 42);
    state.oxygen = Math.min(100, state.oxygen + dt * 38);
    state.health = Math.min(100, state.health + dt * 18);
    state.shield = Math.min(100, state.shield + dt * 26);
    state.ammo = Math.min(24, state.ammo + dt * 10);
  }
  state.oxygen = m.energy;
}

function updatePlayer(dt) {
  if (state.paused) return;
  const pad = screenPad?.keys;
  const keys = pad?.size ? new Set([...held, ...pad]) : held;
  if (pad?.size && screenPad.mode === 'chart') {
    const axis = (a,b) => Number(pad.has(a)) - Number(pad.has(b));
    const dx = axis('KeyD','KeyA'), dy = axis('ArrowDown','ArrowUp');
    if (dx || dy) turnObservation(dx * dt * 365, dy * dt * 365);
    zoomObservationBy(axis('KeyW','KeyS') * dt * 1.4, innerWidth / 2, innerHeight / 2);
  }
  if (state.view === 'surface') {
    if (state.approach) {
      const route = state.approach;
      if (route.manual) {
        stepEarthHelm(route,state.player,dt,fieldHUD.keys(screenPad?.keys),state.ground,state.shipVariant);
        // Touchdown leaves the pilot in the seat. X or the landing control
        // is the deliberate action that opens the hatch and returns to foot.
        route.manual.contact = earthHelmStatus(route).contact;
        steerWindRoute(route.manual,state.survey?.windmill);
        return;
      }
      const now = performance.now();
      const elapsed = (now - (route.last ?? now)) / 1000;
      route.last = now;
      const throttle = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
      state.player.throttle = clamp(state.player.throttle + throttle * dt * 45, 0, 100);
      route.look += (Number(keys.has('KeyA')) - Number(keys.has('KeyD'))) * dt;
      advanceApproach(route, elapsed, .6 + state.player.throttle / 100);
      state.player.altitude = route.level;
      if (route.level >= ORBIT_LEVEL && route.direction > 0 || route.level <= 0 && route.direction < 0) finishApproach();
    } else {
      runGround();
    }
  } else if (state.view === 'orbit') {
    const stage=scene.data?.grandOrbit;
    if (stage?.transferBand) {
      if (['KeyW','KeyS','KeyA','KeyD','Space','KeyZ','ArrowUp','ArrowDown','KeyE'].some(k=>keys.has(k))) {
        stage.transferBand=null;
        stage.band=nearestBand(stage,state.player);
        syncOrbitTools();
      } else if (stepOrbitBand(stage,state.player,dt)) {
        if (!stage.transferBand && state.view==='orbit') syncOrbitTools();
        return;
      }
    }
    const shipTuning = shipProfile(state.shipVariant);
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const boosting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.player.boosting = boosting;
    const engineMult = wonderExpedition.getShipUpgrades().effects.engineSpeedMult || 1;
    const maxSpeed = (boosting ? 245 : 180) * engineMult;
    state.player.throttle = clamp(state.player.throttle + throttle * dt * 40 + (boosting ? dt * 32 : 0), 0, 100);
    state.player.flightSpeed = clamp(state.player.flightSpeed + throttle * dt * 9 * shipTuning.speed
      + (boosting ? dt * 38 * shipTuning.speed : 0), -180 * shipTuning.speed, maxSpeed * shipTuning.speed);
    const turnInput = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const lateralInput = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
    const verticalInput = (keys.has('Space') ? 1 : 0) - (keys.has('KeyZ') ? 1 : 0);
    state.player.yaw+=turnInput*dt*1.24*shipTuning.turn;
    const lateral=lateralInput*(boosting?45:16)*dt*shipTuning.strafe;
    const vertical=verticalInput*(boosting?36:13)*dt*shipTuning.climb;
    state.player.bank = clamp((state.player.bank ?? 0) * (1 - Math.min(1, dt * 6)) + turnInput * dt * 2.2, -0.42, 0.42);
    if (keys.has('ArrowUp')) state.player.pitch = clamp(state.player.pitch + dt * 0.45, -1, 1);
    if (keys.has('ArrowDown')) state.player.pitch = clamp(state.player.pitch - dt * 0.45, -1, 1);
    if (stage?.scale.flightWorld && !state.atlasWarpFrame?.active && !state.flybyPose) {
      moveFlightOrbit(stage,state.player,state.player.flightSpeed*dt,
        lateral,vertical);
    } else {
      const cosPitch = Math.cos(state.player.pitch);
      state.player.x+=lateral*Math.cos(state.player.yaw);
      state.player.z-=lateral*Math.sin(state.player.yaw);
      state.player.orbitY+=vertical;
      state.player.x += -Math.sin(state.player.yaw) * cosPitch * state.player.flightSpeed * dt;
      state.player.orbitY += Math.sin(state.player.pitch) * state.player.flightSpeed * dt;
      state.player.z += -Math.cos(state.player.yaw) * cosPitch * state.player.flightSpeed * dt;
      state.player.y = state.player.orbitY;
    }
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

// Project the actual survey target after camera smoothing, including when it
// is behind the camera. Keep edge guidance clear of the mission and controls.
const waypoint = byId('survey-beacon');
const markerPoint = scene.camera.position.clone();
function updateWaypoint() {
  const field = state.survey;
  const task = field?.windmill;
  const focus = task?.focus;
  const repair = field?.navigate !== 'ship' && task?.sites && (focus === 'ground' || focus === 'gallery');
  const visible = state.view === 'surface' && field && (field.step || field.navigate || repair) && focus !== 'map' && !task?.puzzle
    && !state.approach && !state.course && !state.portrait && !state.player.flying
    && !state.paused && !field.syncing && !state.voyage && !state.futureBaseInterior && !ridingLunarLink();
  waypoint.hidden = !visible;
  if (!visible) return;
  const target = field.navigate === 'training' ? TRAINING : repair ? focus === 'gallery' && (task.zone === 'launch' || task.safe >= 0)
    ? task.pads[Math.min(2,task.safe+1)] : task.sites[focus]
    : field.navigate === 'ship' ? field.sites[0] : nextSite(field);
  const distance = siteDistance(state.player, target);
  if (distance <= target.range * .68) { waypoint.hidden = true; return; }
  const camera = scene.camera;
  const point = target.hatch ?? target;
  const elevation = scene.getFutureGroundInfo()?.ground ?? state.ground;
  const local = markerPoint.set(point.x, elevation(point.x, point.z) + (repair ? (target.lift ?? 0) + 1.6 : target.hatch ? 1.8 : field.courtyard ? (target.type === 'warden' ? 2.45 : 3.64) : 2.6), point.z)
    .applyMatrix4(camera.matrixWorldInverse);
  const behind = local.z > -.01;
  if (!behind) local.applyMatrix4(camera.projectionMatrix);
  const dx = behind ? Math.sign(local.x || 1) : local.x;
  const dy = behind ? 0 : -local.y;
  const halfX = canvas.clientWidth * .5, halfY = canvas.clientHeight * .5;
  const limitX = Math.max(.34, 1 - 78 / halfX), limitY = halfY < 240 ? .44 : .54;
  const ratio = Math.max(1, Math.abs(dx) / limitX, Math.abs(dy) / limitY);
  waypoint.style.transform = 'translate(' + Math.round(halfX * (1 + dx / ratio)) + 'px,' +
    Math.round(halfY * (1 + dy / ratio)) + 'px) translate(-50%, -100%)';
  const line = (ratio > 1 ? (Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? '↓ ' : '↑ ') : dx > 0 ? '→ ' : '← ') : '◇ ')
    + target.name + '  ' + Math.round(distance) + ' m';
  if (waypoint.textContent !== line) waypoint.textContent = line;
}

let transitFocusBlur = 0;

function resetTransitFocus(sceneCanvas) {
  transitFocusBlur = 0;
  if (!sceneCanvas) return;
  if (sceneCanvas.dataset.transitBlur) delete sceneCanvas.dataset.transitBlur;
  if (sceneCanvas.style.filter) sceneCanvas.style.filter = '';
  if (sceneCanvas.style.transform) sceneCanvas.style.transform = '';
}

function updateTransitFocus(sceneCanvas, transition, dt) {
  const reduced = reduceFlightMotion();
  const transit = scene.getTransitVisualState?.() ?? {
    transferPhase: scene.transfer?.phase ?? null,
    transferProgress: scene.transfer?.progress ?? 0,
    solarPending: 0,
    solarCoreReady: true,
    solarProgress: 1,
  };
  const smooth = (t) => {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  };

  if (scene.transfer) {
    const { phase, progress } = scene.transfer;
    const maxVeil = state.voyage ? 0.56 : 0.42;
    const veilCurve = phase === 'depart'
      ? smooth((progress - 0.44) / 0.56)
      : (1 - smooth(progress / 0.46));
    transition.hidden = false;
    transition.dataset.phase = phase;
    transition.style.opacity = String(reduced ? 0 : +(maxVeil * veilCurve).toFixed(4));
  } else if (!transition.hidden) {
    transition.hidden = true;
    delete transition.dataset.phase;
    transition.style.opacity = '0';
  }

  // 减弱动态、用户手动交互、或进入近轨/地表时立即恢复原生锐利显示
  const userInteractive = Boolean(pointer?.dragging || pointer?.pinch || state.observationFocused);
  if (reduced || userInteractive || state.view === 'surface' || state.view === 'orbit' || atlasWarpDrive.isActive()) {
    resetTransitFocus(sceneCanvas);
    return;
  }

  let targetBlur = 0;
  if (scene.transfer) {
    const { phase, progress } = scene.transfer;
    if (phase === 'depart') {
      targetBlur = 5.6 * smooth((progress - 0.38) / 0.62);
    } else {
      // 抵达太阳系后随运镜平顺从柔和散景拉焦至清晰锐利；后续高精星云与纹理在清晰视界中逐层淡入
      targetBlur = 5.6 * Math.pow(Math.max(0, 1 - progress), 1.9);
    }
  }

  if (scene.transfer?.phase === 'depart') {
    transitFocusBlur = targetBlur;
  } else {
    const blend = 1 - Math.exp(-Math.max(0.001, dt) * 10.5);
    transitFocusBlur += (targetBlur - transitFocusBlur) * blend;
  }

  if (targetBlur <= 0.01 && transitFocusBlur < 0.06) {
    resetTransitFocus(sceneCanvas);
    return;
  }

  const blurPx = Math.max(0, Math.min(7, transitFocusBlur));
  const norm = blurPx / 5.6;
  const zoomScale = 1 + 0.028 * norm;
  const bright = 1 - 0.12 * norm;
  sceneCanvas.dataset.transitBlur = '1';
  sceneCanvas.style.filter = `blur(${blurPx.toFixed(2)}px) brightness(${bright.toFixed(3)})`;
  sceneCanvas.style.transform = `scale(${zoomScale.toFixed(4)})`;
}

const flightTiming=createFlightTiming();
function frame(now) {
  rafHandle = null;
  screenPad?.sync();
  if (activeAtlas6()) return;
  // Some embedded WebViews continue issuing rAF to background surfaces.
  // visibilitychange restarts the loop and resets both flight clocks.
  if (document.hidden && state.view==='surface') return;
  if (lightChase.active) {
    lightChase.frame(now, screenPad?.keys);
    if (!bootSplashDismissed) {
      bootSplashDismissed = true;
      byId('boot-splash')?.classList.add('ready');
    }
    return;
  }
  if (voyage.suspended) return;
  const frameElapsed = previousFrame ? (now - previousFrame) / 1000 : 0;
  const elapsed = Math.min(.32, frameElapsed);
  const dt = Math.min(.05, elapsed);
  state.surfaceDelta = state.paused || document.hidden ? 0 : elapsed;
  previousFrame = now;
  let cameraSettling = false;
  const animateGalaxy = state.view === 'galaxy' && state.scaleId === 5
    && !state.paused && !reducedMotion.matches && !document.hidden;
  const galaxySeconds = animateGalaxy && lastGalaxyMotionFrame !== null
    ? (now - lastGalaxyMotionFrame) / 1000 : 0;
  lastGalaxyMotionFrame = animateGalaxy ? now : null;
  try {
    if (!frameFault) {
      if (!voyage.modal && !(state.voyage && scene.transfer) && !atlasWarpDrive.isActive()) {
        if (!moveFlyby(state.paused || document.hidden ? 0 : dt)) updatePlayer(dt);
      }
      else if (state.approach) state.approach.last = now;
      if (atlasWarpDrive.isActive()) {
        const previousPhase = state.atlasWarpFrame?.phase;
        // Don't skip the final chart approach or the horizon blend while
        // compilation or a slow frame stalls presentation.
        const enteringOrbit = state.atlasWarpFrame?.mode === 'intra' && !state.atlasWarpFrame.reducedMotion
          && (previousPhase === 'streaking' || previousPhase === 'exit');
        const warpDt = enteringOrbit ? Math.min(elapsed, 1 / 30) : frameElapsed;
        state.atlasWarpFrame = atlasWarpDrive.step(state.paused || document.hidden ? 0 : warpDt);
        if (state.atlasWarpFrame.mode === 'intra' && previousPhase !== state.atlasWarpFrame.phase) {
          if (state.atlasWarpFrame.phase === 'exit') audio.play('warp_intra_brake');
        } else if (state.atlasWarpFrame.mode === 'interstellar' && previousPhase !== state.atlasWarpFrame.phase) {
          if (state.atlasWarpFrame.phase === 'streaking') {
            audio.play('warp_streaking');
            audio.play('warp_bass');
          } else if (state.atlasWarpFrame.phase === 'exit') audio.play('warp_exit');
        }
        updateWarpBanner(state.atlasWarpFrame);
      } else if (state.atlasWarpFrame) {
        state.atlasWarpFrame = null;
        updateWarpBanner(null);
      }
      if (!state.paused && encounters && state.view === 'orbit' && !isPeacefulGrandOrbit()) {
        encounters.update(dt);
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
      const sceneStarted=flightTiming && performance.now();
      scene.setState({ ...state, galaxy, reduceEffects: reduceFlightMotion(), interactionActive: Boolean(pointer?.dragging || pointer?.pinch) });
      cameraSettling = scene.update(state.paused ? 0 : dt, { animateGalaxy, galaxySeconds });
      flightTiming?.(scene,now,performance.now()-sceneStarted);
      const arriving = Boolean(scene.data?.arrival && !atlasWarpDrive.isActive());
      app.classList.toggle('system-arriving',arriving);
      arrivalHelm.hidden = !arriving || state.hudHidden || state.paused || state.warpMenuOpen;
      const piloting = state.freeFlight && scene.freeFlight.state.fromArrival;
      app.classList.toggle('arrival-piloting',piloting);
      const showLens = state.freeFlight && state.view==='solar' && !state.hudHidden &&
        !state.paused && !state.warpMenuOpen && !atlasWarpDrive.isActive() && !scene.transfer;
      arrivalFlight.hidden = !showLens;
      flightLensControl.sync(showLens);
      if (arriving && held.size && scene.data.arrival.pilot.ready) {
        for (const key of held) {
          if (!pilotKeys.has(key)) continue;
          if (!state.freeFlight) takeArrivalHelm();
          if (state.freeFlight) scene.freeFlight.setKey(key,true);
        }
      }
      if (arriving) cameraSettling = true;
      flushPostcardCaptureIfReady();
      stepWonderGrandTour(state.paused ? 0 : dt);
      const transition = byId('system-transit');
      updateTransitFocus(canvas, transition, dt);
      if (state.view === 'surface') updateApproachHUD();
      updateOrbitWonderHUD(state.paused ? 0 : dt);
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
        orbitTargets: state.view === 'orbit' && !isPeacefulGrandOrbit() ? (encounters?.snapshot('orbit')?.targets ?? []) : [],
      });
      if (state.view === 'solar' || state.view === 'galaxy') {
        const step = scene.focalUnitsPerPixel();
        if (state.view === 'solar' && !state.systemSpec && state.orbitMode === 'au') {
          hudOverlays.updateScaleRuler(step / SOLAR_UNITS_PER_AU, 'AU', '焦平面 · 轨道间距');
        } else if (state.scaleId === 6) {
          hudOverlays.updateScaleRuler(step / NEIGHBORHOOD_UNITS_PER_LY, 'ly', '焦平面 · 太阳邻域');
        } else {
          hudOverlays.updateScaleRuler(step, 'u', '模型单位 · 非实测');
        }
      }
      hudOverlays.updateLabels(atlasWarpDrive.isActive() ? [] : overlays.labels);
      hudOverlays.updateTargetBrackets(overlays.brackets);
      hudOverlays.updateDamagePops(overlays.damagePops);
      updateWaypoint();
      voyage.frame(elapsed);
      if (state.view === 'orbit' && now - lastHudUpdate >= 100) {
        lastHudUpdate = now;
        const stage=scene.data?.grandOrbit;
        if (stage && !stage.transferBand && !state.orbitBody?.isStar && !stage.phenomenon) {
          const band=nearestBand(stage,state.player);
          if (band!==(stage.band ?? 0)) {
            stage.band=band;
            syncOrbitTools();
          }
        }
        updateStatusHUD();
        if (state.orbitDetails) byId('mission-meta').textContent=orbitReadout();
      }
    }
  } catch (error) {
    frameFault = error;
    const detail = error instanceof Error ? error.message : String(error);
    console.error('[Atlas Drift] frame stopped safely:', error);
    state.message = `三维场景暂停：${detail}。操作一次场景导航可重试。`;
    byId('objective').textContent = state.message;
  } finally {
    if (!frameFault && !state.paused && (state.view !== 'galaxy' || state.scaleId !== 5 || cameraSettling || transitFocusBlur > 0
      || state.voyage || state.cruiserTour || state.freeFlight || atlasWarpDrive.isActive() || wonderScan.active || wonderTour.active || Boolean(pendingPostcardCapture) || state.gravityEnabled || held.size > 0 || screenPad?.keys.size || state.reloading > 0)) requestAppFrame();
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
  if (document.hidden) { held.clear(); cancelMove(state.motion); }
  previousFrame = 0;
  if (state.approach) state.approach.last = performance.now();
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
  if (view) {
    if (view.dataset.view === 'solar' && state.view === 'solar' && state.systemSpec) setScale(7);
    else setView(view.dataset.view);
    return;
  }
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
  const warpTabBtn = event.target.closest('[data-warp-tab]');
  if (warpTabBtn) {
    if (!warpTabBtn.disabled) {
      state.warpTab = warpTabBtn.dataset.warpTab;
      renderWarpPopover();
      byId('atlas-warp-list').scrollTop = 0;
    }
    return;
  }
  const warpItemBtn = event.target.closest('[data-warp-id]');
  if (warpItemBtn) {
    const mode = warpItemBtn.dataset.warpMode;
    const target = warpTargetCache.get(`${mode}:${warpItemBtn.dataset.warpId}`);
    if (mode === 'intra') startIntraWarpToTarget(target);
    else startInterstellarWarpTo(target);
    return;
  }
  const wonderTabBtn = event.target.closest('[data-wonder-tab]');
  if (wonderTabBtn) {
    const t = wonderTabBtn.dataset.wonderTab;
    state.wonderTab = (t === 'upgrades' || t === 'postcards') ? t : 'codex';
    renderWonderCodex();
    return;
  }
  const postcardOpenBtn = event.target.closest('[data-postcard-open]');
  if (postcardOpenBtn) {
    openPostcardPreview(postcardOpenBtn.dataset.postcardOpen);
    return;
  }
  const postcardDelBtn = event.target.closest('[data-postcard-delete]');
  if (postcardDelBtn) {
    if (wonderAlbum.removePostcard(postcardDelBtn.dataset.postcardDelete)) {
      renderWonderCodex();
      toast('已移除明信片', 'info');
    }
    return;
  }
  const wonderChapterBtn = event.target.closest('[data-wonder-chapter]');
  if (wonderChapterBtn) {
    state.wonderChapter = wonderChapterBtn.dataset.wonderChapter || 'all';
    renderWonderCodex();
    return;
  }
  const wonderGoBtn = event.target.closest('[data-wonder-go]');
  if (wonderGoBtn) {
    navigateToWonder(wonderGoBtn.dataset.wonderGo);
    return;
  }
  const wonderUpgBtn = event.target.closest('[data-wonder-upgrade]');
  if (wonderUpgBtn && !wonderUpgBtn.disabled) {
    const res = wonderExpedition.upgradeModule(wonderUpgBtn.dataset.wonderUpgrade);
    if (res.ok) {
      syncInventoryFromLedger();
      audio.play('collect');
      renderWonderCodex();
      if (state.archiveOpen) renderArchive();
      toast(`★ 星舰改装完成 · ${res.label}（Lv.${res.level}）`, 'success');
    } else if (res.reason === 'insufficient-resources') {
      toast('货舱资源不足，探索更多宇宙奇观获取材料', 'warning');
    }
    return;
  }
  const nebulaBandBtn = event.target.closest('[data-orbit-nebula-band]');
  if (nebulaBandBtn) {
    setActiveOrbitNebulaBand(Number(nebulaBandBtn.dataset.orbitNebulaBand) || 0);
    return;
  }
  const wonderChoiceBtn = event.target.closest('[data-wonder-choice]');
  if (wonderChoiceBtn) {
    resolveWonderChoiceSelection(Number(wonderChoiceBtn.dataset.wonderChoice) || 0);
    return;
  }
  if (state.warpMenuOpen && !event.target.closest('#atlas-warp-popover, [data-action="toggle-warp-menu"]')) {
    state.warpMenuOpen = false;
    renderWarpPopover();
  }
  const action = event.target.closest('[data-action]');
  if (action?.dataset.action==='orbit-band') return selectOrbitBand(Number(action.dataset.band));
  if (action) performAction(action.dataset.action);
});

document.addEventListener('keydown', event => {
  if (voyage.modal) return;
  if (event.code === 'Escape' && byId('atlas-menu').matches(':popover-open')) return;
  if (fieldHUD.key(event)) return;
  const editing = event.target instanceof HTMLElement && Boolean(event.target.closest('input, textarea, select, [contenteditable="true"]'));
  if (editing) return;
  if (event.code === 'Escape' && atlasWarpDrive.isActive()) {
    event.preventDefault();
    atlasWarpDrive.cancel();
    return;
  }
  if (event.code === 'Escape' && !byId('wonder-postcard-overlay')?.hidden) {
    event.preventDefault();
    closePostcardPreview();
    return;
  }
  if (event.code === 'Escape' && wonderTour.active && !atlasWarpDrive.isActive()) {
    event.preventDefault();
    stopWonderGrandTour(false);
    return;
  }
  if (event.code === 'Escape' && state.wonderChoiceOpen) {
    event.preventDefault();
    closeWonderChoiceOverlay();
    updateInterface();
    return;
  }
  if (event.code === 'Escape' && state.wonderCodexOpen) {
    event.preventDefault();
    state.wonderCodexOpen = false;
    updateInterface();
    return;
  }
  if (event.code === 'Escape' && state.warpMenuOpen) {
    event.preventDefault();
    state.warpMenuOpen = false;
    updateInterface();
    return;
  }
  if (event.code === 'Escape' && pointerLocked) {
    event.preventDefault();
    document.exitPointerLock?.();
    setPaused(true);
    return;
  }
  if (event.target instanceof HTMLElement && event.target.closest('button, a')) {
    if (event.code === 'Escape') { event.preventDefault(); setPaused(!state.paused); return; }
    if (event.code === 'Enter' || (event.code === 'Space' && (state.view !== 'surface' || state.paused)) || event.code === 'Tab') return;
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
  if (event.repeat && ['KeyT','KeyZ','KeyE', 'KeyQ', 'KeyX', 'KeyV', 'KeyR', 'KeyC'].includes(event.code)) return;
  if (state.view === 'surface' && !state.approach && !state.portrait &&
      (state.survey.syncing || !byId('wind-controls').hidden) && /^Digit[123]$/.test(event.code)) {
    if (!event.repeat) fieldInput(Number(event.code.at(-1)) - 1);
    return;
  }
  if (event.code === 'KeyN' && flyingCamera() && !state.paused && !atlasWarpDrive.isActive()) {
    state.shipLens=null;
    if (state.freeFlight) { state.flightFirst=false; scene.flightLens.reset(); }
    else state.player.camera='third';
    updateInterface();
    requestAppFrame();
    return;
  }
  if (state.view === 'surface' && !state.approach && !event.repeat) {
    if (event.code === 'KeyO') { framePlayer(); return; }
    if (event.code === 'KeyB' || event.code === 'KeyN') {
      if (event.code === 'KeyN') {
        if (state.portrait) togglePortrait();
        if (state.futureBaseInterior) {
          const room = scene.getFutureGroundInfo()?.interior.userData;
          room?.setVista(room.level()==='gallery'?'valley':'atrium');
        }
        if (canFramePlayer()) state.groundLens = { side:1, zoom:1 };
      }
      changeFollow(event.code === 'KeyN' ? 'rear' : null);
      return;
    }
    if (event.code === 'KeyK') { guideTraining(); return; }
    if (event.code === 'KeyG' && !byId('survey-gear').hidden) { movementAction(event.code); return; }
    if (event.code === 'KeyY') { lunarShuttle(); return; }
    if (event.code === 'KeyT') { toggleCourse(); return; }
    if (event.code === 'KeyF' && state.course) { resetCourse(true); return; }
    if (event.code === 'KeyF' && !byId('wind-open').hidden) { fieldInput('wind'); return; }
    if (['Space','KeyR','KeyZ','ControlLeft','ControlRight'].includes(event.code)) movementAction(event.code);
  }
  if (pilotKeys.has(event.code) && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !event.isComposing && scene.data?.arrival && !state.freeFlight) {
    if (atlasWarpDrive.isActive()) {
      event.preventDefault();
      held.add(event.code);
      return;
    }
    takeArrivalHelm();
  }
  if (state.freeFlight && (state.view === 'solar' || state.view === 'galaxy')) {
    if (state.view==='solar' && !state.warpMenuOpen && !atlasWarpDrive.isActive() && flightLensControl.key(event)) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      state.freeFlight = false;
      scene.deactivateFreeFlight();
      toast('已退出自由驾驶', 'info');
      updateInterface();
      requestAppFrame();
      return;
    }
    if (event.code === 'KeyL' && !event.repeat) {
      event.preventDefault();
      scene.freeFlight.requestEntry();
      requestAppFrame();
      return;
    }
    if (pilotKeys.has(event.code) || event.code==='ShiftLeft' || event.code==='ShiftRight') {
      event.preventDefault();
      scene.freeFlight.setKey(event.code, true);
      held.add(event.code);
      requestAppFrame();
      return;
    }
  }
  // Earth/Mars orbital flight owns the aircraft keys. Without this guard Q/E
  // could still fall through to scan/interact shortcuts on key-down, while
  // Space could fire a combat shot instead of changing altitude.
  if (((state.view === 'orbit' && scene.data?.grandOrbit?.scale?.flightWorld) || state.approach?.manual)
      && pilotKeys.has(event.code) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    held.add(event.code);
    requestAppFrame();
    return;
  }
  held.add(event.code);
  requestAppFrame();
  switch (event.code) {
    case 'Digit1': setView('galaxy'); break;
    case 'Digit2': setView('solar'); break;
    case 'Digit3': setView('surface'); break;
    case 'Digit4': setView('orbit'); break;
    case 'KeyQ': revealSignal(); break;
    case 'KeyE': interact(); break;
    case 'KeyX': state.view === 'orbit' || state.player.flying ? returnToObservation() : fieldBoard(); break;
    case 'KeyV': if (state.portrait) togglePortrait(); else toggleCamera(); break;
    case 'KeyG':
      if (!event.repeat && (state.view === 'solar' || state.view === 'orbit' || (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId)))) {
        performAction('toggle-warp-menu');
      }
      break;
    case 'KeyJ':
      if (!event.repeat) performAction('toggle-wonders');
      break;
    case 'KeyL': if (!event.repeat && state.view === 'orbit' && !state.orbitBody?.isStar) enterSurface(); break;
    case 'KeyP': if (!event.repeat) toggleHover(); break;
    case 'KeyK': if (!event.repeat) switchHelmRoute(); break;
    case 'KeyM': if (!event.repeat) openEarthHelm(); break;
    case 'KeyI': if (!event.repeat) togglePortrait(); break;
    case 'KeyF':
      if (state.view === 'orbit') {
        if (scene?.getOrbitWonderTelemetry?.()?.phenomenon === 'supernova-nebula') {
          if (!event.repeat) setActiveOrbitNebulaBand((state.orbitNebulaBand + 1) % 4);
        } else {
          shoot({ quick: true });
        }
      }
      break;
    case 'KeyC':
      if (state.view === 'solar') { state.cleanView = !state.cleanView; updateInterface(); }
      else if (state.view === 'surface' && !state.survey?.solarOnly) fieldInput('companion');
      break;
    case 'KeyU': state.hudHidden = !state.hudHidden; updateInterface(); break;
    case 'KeyH': state.helpOpen = true; setPaused(true); break;
    case 'Space': if (state.approach && !event.repeat) launch(); else if (state.view === 'orbit') shoot({ quick: true }); break;
    case 'Escape':
      if (atlasWarpDrive.isActive()) { atlasWarpDrive.cancel(); break; }
      if (state.wonderChoiceOpen) { closeWonderChoiceOverlay(); updateInterface(); break; }
      if (state.wonderCodexOpen) { state.wonderCodexOpen = false; updateInterface(); break; }
      if (state.warpMenuOpen) { state.warpMenuOpen = false; updateInterface(); break; }
      state.helpOpen = false;
      setPaused(true);
      break;
  }
});
document.addEventListener('keyup', event => {
  held.delete(event.code);
  if (state.freeFlight && !screenPad?.keys.has(event.code)) scene.freeFlight.setKey(event.code, false);
  requestAppFrame();
});
window.addEventListener('blur', () => { held.clear(); scene.freeFlight?.clearInputs?.(); cancelMove(state.motion); pointer = null; touchPointers.clear(); firingPointer = false; if (state.aiming) { state.aiming = false; updateInterface(); } requestAppFrame(); });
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
for (const [id, code] of [['survey-lift','Space'], ['survey-dash','KeyR'], ['survey-slide','KeyZ']]) {
  const control = byId(id);
  control.addEventListener('pointerdown', event => {
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    movementAction(code);
    held.add(code);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    control.addEventListener(name, () => held.delete(code));
  }
  control.addEventListener('click', event => { if (event.detail === 0) movementAction(code); });
}
function activeObservationCanvasSampler() {
  if (pointerLocked || atlasWarpDrive.isActive() || voyage.modal || lightChase.active || wonderTour.active) return null;
  return getTolimanIICanvasSampler(state, scene, canvas) ?? getAureliaDCanvasSampler(state, scene, canvas);
}
function steerGround(dx, dy, sens) {
  if (dx || dy) state.survey.navigate = false;
  state.player.yaw -= dx * .0034 * sens;
  state.player.pitch = clamp(state.player.pitch - dy * .0032 * sens, -1.35, 1.35);
}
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
  if (event.pointerType === 'touch' && (state.view === 'galaxy' || state.view === 'solar' || canFramePlayer() || (flyingCamera() && state.player.camera==='third'))) {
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
  // A locked canvas already owns mouse movement. Capturing again throws InvalidStateError.
  if (!lockAttempt && !document.pointerLockElement) canvas.setPointerCapture?.(event.pointerId);
  pointer = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    startX: event.clientX,
    startY: event.clientY,
    labelId: (state.view === 'galaxy' || state.view === 'solar') && !state.hudHidden && !(state.view === 'solar' && state.cleanView)
      ? hudOverlays.labelAt(event.clientX, event.clientY) : null,
    button: event.button,
    observationSample: event.button === 0 ? activeObservationCanvasSampler() : null,
    dragging: false,
  };
  requestAppFrame();
});
let lastGalaxyClick = null;
let lastSolarClick = null;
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
  if (state.freeFlight && scene.freeFlight.state.fromArrival) {
    pointer=null;
    requestAppFrame();
    return;
  }
  if (event.button === 0 && state.view === 'orbit') {
    const moved = Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY);
    if (!activePointer.dragging && moved < 7) {
      if (activePointer.observationSample) {
        // The instrument owns this tap, even on a miss. Never let a tap
        // pressed in this session become a shot if the session closes.
        if (activePointer.observationSample === activeObservationCanvasSampler()) {
          activePointer.observationSample(event.clientX, event.clientY);
        }
      } else {
        shoot({ quick: true });
      }
    }
  }
  if (event.button === 0 && ['galaxy', 'solar'].includes(state.view)) {
    const moved = Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY);
    if (!activePointer.dragging && moved < 5) {
      if (state.view === 'galaxy' && [5, 6, 10].includes(state.scaleId)) {
        const expectedType = state.scaleId === 6 ? 'neighbor-star' : (state.scaleId === 10 ? 'orion-landmark' : 'galaxy-system');
        const hit = activePointer.labelId
          ? { id: activePointer.labelId, type: expectedType }
          : scene.hitTest(event.clientX, event.clientY, { notify: false });
        const now = performance.now();
        const sameSpot = lastGalaxyClick && now - lastGalaxyClick.at <= 420
          && Math.hypot(event.clientX - lastGalaxyClick.x, event.clientY - lastGalaxyClick.y) <= 12
          && hit?.id === lastGalaxyClick.id;
        if (sameSpot) {
          const id = lastGalaxyClick.id;
          lastGalaxyClick = null;
          enterMappedSystem(id);
        } else if (hit?.type === expectedType) {
          lastGalaxyClick = { id: hit.id, at: now, x: event.clientX, y: event.clientY };
          if (state.scaleId === 6) focusNeighborStar(hit.id);
          else if (state.scaleId === 10) focusOrionLandmark(hit.id);
          else focusGalaxySystem(hit.id);
        } else {
          lastGalaxyClick = null;
          if (state.selectedSystemId) {
            mapSelections.delete(state.scaleId);
            setScale(state.scaleId);
          }
        }
      } else if (state.view === 'solar') {
        const now = performance.now();
        let solarHit = null;
        if (activePointer.labelId) {
          const bodies = state.systemSpec?.planets ?? SOLAR_BODIES;
          const isMoonLabel = bodies.some((p) => (p.moons ?? []).some((m) => m.id === activePointer.labelId));
          solarHit = {
            id: activePointer.labelId,
            type: isMoonLabel ? 'moon' : (state.systemSpec ? 'system-planet' : 'planet'),
          };
        } else {
          solarHit = scene.hitTest(event.clientX, event.clientY, { notify: false });
        }
        const fastDoubleSpot = lastSolarClick
          && now - lastSolarClick.at <= 440
          && Math.hypot(event.clientX - lastSolarClick.x, event.clientY - lastSolarClick.y) <= 14;
        if (!solarHit?.id && fastDoubleSpot) {
          // 第一次点击已触发相机平滑聚焦运镜，原地 440ms 内第二次点击视为确认双击该天体
          solarHit = { id: lastSolarClick.id, type: lastSolarClick.type };
        }
        if (solarHit?.id===HOMEPORT.id && state.systemSpec?.id===HOMEPORT.systemId) {
          lastSolarClick = null;
          homeportButton.click();
        } else if (solarHit?.id) {
          const sameSolar = fastDoubleSpot && lastSolarClick.id === solarHit.id;
          if (solarHit.type === 'moon') selectMoon(solarHit.id);
          else if (state.systemSpec || solarHit.type === 'system-planet') selectSystemPlanet(solarHit.id);
          else selectPlanet(solarHit.id);

          if (sameSolar) {
            lastSolarClick = null;
            const warpTarget = resolveCurrentOrbitWarpTarget();
            if (warpTarget) startIntraWarpToTarget(warpTarget);
          } else {
            lastSolarClick = { id: solarHit.id, type: solarHit.type, at: now, x: event.clientX, y: event.clientY };
          }
        } else {
          lastSolarClick = null;
          if (state.observationFocused) {
            state.selectedPlanet = null;
            state.selectedMoon = null;
            state.selectedSystemPlanet = null;
            state.currentPlanetSpec = null;
            state.message = state.systemSpec ? '已返回恒星系总览。请选择行星查看详情。' : '已返回太阳系总览。单击预览，双击天体跃迁近轨。';
            updateInterface();
          }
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
    steerGround(dx, dy, sens);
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
        const zoom = Math.log(distance / pointer.lastDistance);
        if (flyingCamera() && (state.freeFlight ? !state.flightFirst : state.player.camera==='third')) {
          const lens=shipOrbit(state);
          lens.zoom=clamp(lens.zoom*Math.exp(-zoom),.48,2.1);
        } else if (state.view === 'surface') framePlayer(-zoom);
        else zoomObservationBy(zoom, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
      pointer.lastDistance = distance;
    }
    return;
  }
  if (!pointer || event.pointerId !== pointer.id) return;
  const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
  pointer.x = event.clientX; pointer.y = event.clientY;
  if (pointer.observationSample && Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) >= 7) {
    pointer.dragging = true; // Crossing the threshold cancels sampling even if the drag comes back.
  }
  // Primary drag observes. Secondary drag retains the original steering.
  if (pointer.button === 0 && !atlasWarpDrive.isActive() && !state.paused && !pointer.observationSample) {
    const surface = state.view === 'surface' && !state.approach && !state.portrait && canFramePlayer();
    const external = flyingCamera() && (state.freeFlight ? !state.flightFirst : state.player.camera === 'third');
    if (surface || external) {
      if (!pointer.dragging && Math.hypot(pointer.x-pointer.startX,pointer.y-pointer.startY)<4) return;
      pointer.dragging = true;
      if (state.freeFlight && scene.flightLens.active) scene.flightLens.reset();
      const lens = external ? shipOrbit(state) : (state.groundLens.orbit ??= groundOrbit(state.player));
      turnLens(lens, dx, dy, state.sensitivity ?? 1, canvas.clientWidth);
      if(surface) atlasControls?.sync();
      requestAppFrame();
      return;
    }
  }
  if (state.view === 'galaxy' || state.view === 'solar') {
    if (!pointer.dragging && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) >= 5) pointer.dragging = true;
    if (!pointer.dragging) return;
    if (state.freeFlight) {
      scene.freeFlight.addLookDelta(dx, dy);
      requestAppFrame();
      return;
    }
    turnObservation(dx, dy);
  } else {
    const sens = state.sensitivity ?? 1.0;
    if (state.portrait || state.approach) {
      const orbit = state.approach;
      if (state.portrait) {
        turnLens(state.portrait,dx,dy,sens,canvas.clientWidth);
        requestAppFrame();
        return;
      }
      orbit.look -= dx * .006 * sens;
      orbit.tilt = clamp(orbit.tilt + dy * .004 * sens, -.55, .75);
      requestAppFrame();
      return;
    }
    if (state.view === 'surface') steerGround(dx, dy, sens);
    else {
      state.player.yaw -= dx * .003 * sens;
      state.player.pitch = clamp(state.player.pitch - dy * .0025 * sens, -1.1, 1.1);
    }
  }
  requestAppFrame();
});
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 100 : 1;
  if (flyingCamera() && (state.freeFlight ? !state.flightFirst : state.player.camera==='third')) {
    if(state.freeFlight && scene.flightLens.active) scene.flightLens.reset();
    const lens=shipOrbit(state);
    lens.zoom=clamp(lens.zoom*Math.exp(event.deltaY*unit*.0014),.48,2.1);
  } else if (state.view === 'surface') {
    if (state.portrait) {
      const v=state.portrait;
      v.zoom=clamp(v.zoom*Math.exp(event.deltaY * unit * .0015),.34,1.55);
      requestAppFrame();
    } else framePlayer(event.deltaY * unit * .0015);
  } else if (state.view === 'galaxy' || state.view === 'solar') {
    zoomObservationBy(-event.deltaY * unit * .00135, event.clientX, event.clientY);
  } else {
    state.timeScale = clamp(state.timeScale + Math.sign(event.deltaY) * -0.25, 0, 8);
  }
  requestAppFrame();
}, { passive: false });
document.querySelectorAll('[data-touch]').forEach(button => {
  const code = ({ forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
    'throttle-up': 'KeyW', 'throttle-down': 'KeyS', 'turn-left': 'KeyA', 'turn-right': 'KeyD',
    'pitch-up': 'ArrowUp', 'pitch-down': 'ArrowDown',
    climb: 'Space', descend: 'KeyZ', boost: 'ShiftLeft' })[button.dataset.touch];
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
    if (button.dataset.touch === 'interact') interact();
    if (button.dataset.touch === 'fire') shoot({ touch: true });
    if (button.dataset.touch === 'launch') launch();
    if (button.dataset.touch === 'board') fieldBoard();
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
const branches = byId('star-system-branches');
if (branches) {
  const locator = document.createElement('select');
  locator.id = 'atlas-system-locator';
  locator.setAttribute('aria-label', '定位银河系内的探索航点');
  locator.add(new Option('银河系航点', ''));
  for (const pin of MILKY_WAY_EXPLORE_MAP.values()) {
    if (pin.exploreId) locator.add(new Option(pin.shortName, pin.id));
  }
  locator.hidden = state.view !== 'galaxy' || ![4,5,10,6].includes(state.scaleId);
  locator.onchange = () => {
    const pin = locateFlightSystem(locator.value, state.scaleId, ORION_ARM_LANDMARKS);
    if (!pin) return;
    if (state.scaleId !== pin.scale) setScale(pin.scale);
    if (pin.scale === 10) focusOrionLandmark(pin.systemId);
    else focusGalaxySystem(pin.systemId);
    locator.blur();
  };
  branches.before(locator);
  const listed = new Set([...branches.children].map(btn => btn.dataset.systemBranch));
  for (const system of STAR_SYSTEMS_CATALOG) {
    if (listed.has(system.id)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.systemBranch = system.id;
    button.title = system.region;
    const badge = document.createElement('b'), label = document.createElement('span');
    badge.textContent = system.badge;
    label.textContent = system.shortName;
    button.append(badge, label);
    branches.append(button);
  }
}
document.querySelectorAll('.scale-ladder [data-scale]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.scalesOpen) { state.scalesOpen = false; updateInterface(); }
  });
});

scene.setQuality(state.quality);
document.querySelectorAll('[data-quality]').forEach(btn => {
  btn.setAttribute('aria-pressed', String(btn.dataset.quality === state.quality));
});
const gpuControl = attachGpuSwitchControl({
  button: byId('gpu-switch-btn'),
  getRenderer: () => scene?.renderer,
  labelPrefix: '显卡',
});
byId('setting-gpu-btn')?.addEventListener('click', () => gpuControl.open());
const voyage = installVoyage({
  state, scene, galaxy, ledger, navigate, resetInput: resetNavigationInput,
  refresh: camera => {
    if (camera && (state.view === 'galaxy' || state.view === 'solar')) {
      syncObservation();
      for (const key of ['zoom', 'pan', 'pitch', 'yaw']) delete state.observation[key];
      Object.assign(state.observation, camera);
    }
    updateInterface();
  },
  wake: requestAppFrame, notify: toast,
});
// The observer is already at the destination. Reuse the real orbit, its return
// context and scanner without loading two unrelated scenes on the way there.
function enterChaseOrbit(wonderId, opts) {
  const wonder = getWonderById(wonderId);
  const system = wonder.systemId === 'sol' ? null : getStarSystemPreset(wonder.systemId);
  const body = buildIntraSystemWarpTargets(system, SOLAR_BODIES)
    .find(item => item.systemId === wonder.systemId && item.id === wonder.targetId);
  if (!body) return navigateToWonder(wonderId);
  if (state.freeFlight) scene.deactivateFreeFlight();
  const nextBand = wonderId === REMNANT.wonder && Number.isInteger(opts?.band) && opts.band >= 0 && opts.band <= 3 ? opts.band : 0;
  Object.assign(state, {
    view: 'solar', systemSpec: system, selectedSystemId: wonder.systemId,
    selectedPlanet: body.isStar ? null : body.id, selectedSystemPlanet: null,
    currentPlanetSpec: null, selectedMoon: null, surfaceTarget: null, surfaceReturnContext: null,
    freeFlight: false, cruiserTour: false, gravityEnabled: false, archiveOpen: false,
    wonderCodexOpen: false, scalesOpen: false, pendingWonderNav: null, orbitNebulaBand: nextBand,
  });
  ledger.visit(wonder.systemId);
  state.ledgerVisits = ledger.snapshot().visited;
  wonderExpedition.setTrackedWonder(wonderId);
  return enterOrbitMode({ direct: true, targetSpec: body, preferCamera: state.warpCamera });
}

const lightChase = installLightChase({
  renderer: scene.renderer, ledger, album: wonderAlbum, audio, reduced: reduceFlightMotion,
  record: recordDiscovery,
  sound(toggle) {
    if (toggle) performAction('sound');
    return state.sound;
  },
  wake: requestAppFrame,
  exit(wonderId, codex, opts) {
    resetNavigationInput();
    scene.renderDirty = true;
    if (state.approach) state.approach.last = performance.now();
    if (opts?.earthFlight) return launchFlightScene(FLIGHT_SCENES.find(item=>item.id==='entry'));
    if (wonderId) return enterChaseOrbit(wonderId, opts);
    if (codex) {
      state.wonderTab = 'codex';
      state.wonderCodexOpen = true;
      state.warpMenuOpen = state.archiveOpen = false;
    }
    updateInterface();
  },
});
function openAtlasFlight(site) {
  if (atlasWarpDrive.isActive()) return;
  voyage.stop();
  stopWonderGrandTour(true);
  resetNavigationInput();
  scene.freeFlight?.clearInputs?.();
  const activeWonder = site?.wonder ?? state.orbitWonderStatus?.wonderId;
  lightChase.open(
    Boolean(site) || state.view === 'orbit' || state.view === 'surface',
    activeWonder,
    {site, band: activeWonder === REMNANT.wonder && state.view === 'orbit' ? state.orbitNebulaBand : undefined},
  );
}
byId('chase-open').onclick = () => {
  const wonder = state.view === 'orbit' && getWonderById(state.orbitWonderStatus?.wonderId);
  const site = wonder ? flybyFor(wonder.systemId,wonder.targetId)
    : state.view === 'solar' ? flybyFor(state.systemSpec?.id ?? 'sol',
      state.selectedMoon ?? state.selectedSystemPlanet ?? state.selectedPlanet)
    : state.view === 'galaxy' && state.selectedSystemId ? flybyFor(state.selectedSystemId) : undefined;
  openAtlasFlight(site);
};
byId('habitat-scenes').addEventListener('click', event => {
  const btn = event.target.closest('button[data-vista]');
  if (!btn || !state.futureBaseInterior) return;
  const room = scene.getFutureGroundInfo()?.interior.userData;
  if (room?.level() !== btn.parentElement.dataset.floor) return;
  room.setVista(btn.dataset.vista);
  if (event.detail) btn.blur();
  updateHabitatViews(true);
  requestAppFrame();
});
atlasControls=installAtlasControls({state,chase:lightChase,refresh:updateInterface,changeCamera:toggleCamera,
  inspect:togglePortrait,redraw:requestAppFrame, ground:()=>scene.getFutureGroundInfo(), notify:toast});
screenPad = installScreenPad({
  redraw: requestAppFrame,
  getMode() {
    if (activeAtlas6() || pointerLocked || byId('atlas-menu').matches(':popover-open') ||
        byId('camera-choices').matches(':popover-open')) return '';
    if (lightChase.active) return lightChase.padMode;
    if (state.paused || state.hudHidden || state.warpMenuOpen || state.catalogOpen || state.archiveOpen ||
        state.helpOpen || state.scalesOpen || state.wonderChoiceOpen || state.wonderCodexOpen ||
        state.voyage || voyage.modal || atlasWarpDrive.isActive() || wonderTour.active ||
        scene.transfer || app.dataset.fieldSheet || app.classList.contains('nav-open') ||
        !byId('wonder-postcard-overlay').hidden) return '';
    if (state.view === 'surface') return state.approach ? (state.approach.manual ? 'orbit' : '') : 'walk';
    if (state.view === 'orbit') return 'orbit';
    if (state.freeFlight) return 'pilot';
    if (scene.data?.arrival) return scene.data.arrival.pilot.ready ? 'pilot' : '';
    return state.view === 'galaxy' || state.view === 'solar' ? 'chart' : '';
  },
  change(mode, code, down) {
    if (mode === 'wild' && down && code === 'KeyS') lightChase.brake();
    if (mode !== 'pilot') return;
    if (down && !state.freeFlight) takeArrivalHelm();
    if (state.freeFlight) scene.freeFlight.setKey(code, down || held.has(code));
  },
});
const returnView = decodeAtlasReturn(new URLSearchParams(location.hash.slice(1)).get('atlas'));
if (flightPreset) launchFlightScene(flightPreset);
else if (returnView) {
  restoreAtlasView(returnView).then(restored => {
    if (!restored && state.view === 'galaxy') setScale(5);
    updateInterface();
  }).catch(error => {
    console.warn('[Atlas Drift] 无法恢复出发视角', error);
    setScale(5);
  });
} else if (startInLightChase) lightChase.open(false, location.hash === '#m1' ? REMNANT.wonder : flightEntry?.wonder, {site:flightEntry});
else updateInterface();
