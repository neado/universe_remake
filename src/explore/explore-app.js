import { createNativeSixFlight, hasNativeSixFlight } from './native-six-flight.js';
import {syncDarkDeposit} from '../celestial-observers/dys-ice/index.js';
import {syncCryoVeil} from '../celestial-observers/dys-gas-moon/index.js';
import {syncMesaLights} from '../celestial-observers/bin-desert/index.js';
import {syncUmbraRing,getUmbraRingProbe} from '../celestial-observers/bh-gas/index.js';
import {syncRiftLake} from '../celestial-observers/dys-lava/index.js';
import {syncCarinaRing} from '../celestial-observers/car-gas/index.js';
import {syncCarinaWedge} from '../celestial-observers/car-ice-moon/index.js';
import {syncOlympusTerraces} from '../celestial-observers/imp-gas-moon/index.js';
import { createTrappistObservation } from '../ui/trappist-observation.js';
import { createVelaObservation } from '../vela-observatory.js';
import { bindTidalSurvey, isTidalSurveyTarget } from '../celestial-observers/bh-belt/native.js';
import { lavaShortcut, syncLavaTour } from '../celestial-observers/bh-lava/explore.mjs';
import { bindCarBeltGuide } from '../celestial-observers/car-belt/explore.js';
import { createCarCometAction, suspendCarCometFrame } from '../celestial-observers/car-comet/native.js';
import { createCarToxicBridge } from '../celestial-observers/car-toxic/bridge.js';
import { createCarinaObservation } from '../ui/carina-observation.js';
import { createCarinaLavaObservation } from '../ui/carina-lava-observation.js';
import { createGargantuaObservation } from '../ui/gargantua-observation.js';
import { createMillerClockObservation } from '../miller-clock-observatory.js';
import { createCygnusX1Observation } from '../cygnus-x1-observatory.js';
import * as THREE from 'three';
import { FROST_PRESET } from '../scene/frost-inlay.js';
import { layoutSystemMarkers } from './system-marker-layout.js';
import { createAtlasHost, bindAtlasSession } from './atlas-session.js';
import { createExploreLedger } from './explore-save.js';
import { buildUnifiedSaveSummary } from '../save-bridge.js';
import { bindTranslationControls } from './translation-stick.js';
import { ExploreScene, STAR_SYSTEMS } from './explore-scene.js';
import { atlasSystemId, resolveExploreRoute } from '../data/explore-route-registry.js';
import { encodeAtlasReturn } from '../atlas-return.js';
import { bindStarNavigation } from './star-navigation.js';
import { bindSkyPanel } from './sky-panel.js';
import { bindDriftHelm } from './drift-helm.js';
import { bindFlightLens } from '../scene/flight-lens-control.js';
import { bindVoyageChart } from './voyage-chart.js';
import { bindWalkLook, walkCommand, walkHud } from './homeport-walk-hud.js';
import { HOMEPORT_SYSTEM } from './homeport-approach.js';
import { syncDustFan } from '../celestial-observers/dys-belt/index.js';
import { syncTwinTransit, getTwinTransitProbe } from '../celestial-observers/bin-belt/index.js';
import { syncOuterShape, getOuterShapeProbe } from '../celestial-observers/bh-outer-belt/index.js';
import { syncBeltSurvey, getBeltSurveyProbe } from '../celestial-observers/imp-belt/index.js';
import { syncAshIsland } from '../celestial-observers/bin-lava/index.js';
import { syncHephaistos } from '../celestial-observers/imp-inner-lava/index.js';
import { syncIronBasin } from '../celestial-observers/car-desert-far/index.js';
import { syncRedSand } from '../celestial-observers/imp-desert/index.js';
import { syncOlympus } from '../celestial-observers/imp-gas/index.js';
import { syncDysonComet } from '../celestial-observers/dys-comet/index.js';
import { syncPilgrimComet } from '../celestial-observers/imp-comet/index.js';
import { syncPaleMoon } from '../celestial-observers/imp-moon/index.js';
import { syncFrostRebound } from '../celestial-observers/dys-moon/index.js';
import { syncHeliosSpokes } from '../celestial-observers/dys-gas/index.js';
import { syncSlideRunout } from '../celestial-observers/dys-desert/index.js';
import { syncMareBreach } from '../celestial-observers/bin-moon/index.js';
import { syncTidalOffset } from '../celestial-observers/bh-moon/index.js';
import { syncCassiniAsh } from '../celestial-observers/car-rock-moon/index.js';
import { syncOuterAzure } from '../celestial-observers/imp-icegiant/index.js';
import { syncBinaryFront } from '../celestial-observers/bin-toxic/index.js';
import { syncAmberClouds } from '../celestial-observers/bh-toxic-far/index.js';
import { syncCloudRelief } from '../celestial-observers/dys-icegiant/index.js';
import { syncCarinaPolar } from '../celestial-observers/car-icegiant/index.js';
import { createKeplerObservation } from './kepler-transit.js';
import { createStellarObservation } from './stellar-observatory.js';
import { addCrabTelescopeObservation, syncCrabTelescopeObservation } from './crab-telescope-observation.js';
import { addCartwheelObservation, resetCartwheelObservation } from './cartwheel-observation.js';
import { addM104Observation, resetM104Observation } from './m104-observation.js';
import { addGalaxyObservation, resetGalaxyObservation } from './galaxy-observation.js';
import { addStellarTriadObservation, syncStellarTriadObservation } from './stellar-triad-observation.js';
import { addQuintetCenaObservation, syncQuintetCenaObservation } from './quintet-cena-observation.js';
import { skyLabel } from './sky-pass.js';
import { endPass } from './sky-navigation.js';
import { attachGpuSwitchControl } from '../utils/gpu-preference.js';
import { SightseeingArchive, AutoTourScheduler } from './sightseeing-manager.js';
import { createPostcardStore } from './postcard-store.js';
import { installHudPreference } from '../ui/hud-preference.js';

const canvas = document.getElementById('explore-canvas');
// The bundled page lives one directory below the shared web assets. The
// development entry is already at the root, and the offline page is inline.
if (/^https?:$/.test(location.protocol) && location.pathname.endsWith('/explore/atlas-explore.html')) {
  THREE.DefaultLoadingManager.setURLModifier(url =>
    url.startsWith('./assets/') ? new URL('../' + url.slice(2), location.href).href : url
  );
}
const starshipUrl = window.__ATLAS_STARSHIP_URL__ || './assets/combat/starship-explorer.glb';
const shuttleUrl = window.__ATLAS_LANDING_SHUTTLE_URL__ || './assets/combat/elysanthem-shuttle.glb';
const stationUrl = window.__ATLAS_STATION_URL__ || './assets/combat/atlas-station.glb';
const stargateUrl = window.__ATLAS_STARGATE_URL__ || './assets/combat/ancient-stargate.glb';
const frigateUrl = window.__ATLAS_FRIGATE_URL__ || './assets/combat/escort-frigate.glb';
const colonyFleetUrl = window.__ATLAS_COLONY_FLEET_URL__ || './assets/combat/colony-fleet.glb';
const outpostUrl = window.__ATLAS_OUTPOST_URL__ || './assets/combat/research-outpost.glb';
const colonyComplexUrl = window.__ATLAS_COLONY_COMPLEX_URL__ || './assets/combat/colony-complex.glb';
const elysanthemUrl = window.__ATLAS_ELYSANTHEM_URL__ || './assets/combat/elysanthem-habitat.glb';

const sysNameEl = document.getElementById('sys-name');
const sysSpecEl = document.getElementById('sys-spec');
const discoverEl = document.getElementById('discover-count');
const supplyEl = document.getElementById('supply-status');
const drawerEl = document.getElementById('starmap-drawer');
const navigationDrawerEl = document.getElementById('atlas-navigation-drawer');
const scanToastEl = document.getElementById('scan-toast');
const choicesEl = document.getElementById('encounter-choices');
const warpBannerEl = document.getElementById('warp-banner');
const warpTitleEl = document.getElementById('warp-title');
const warpSubEl = document.getElementById('warp-sub');
const shieldBtn = document.getElementById('btn-shield');
const audioBtn = document.getElementById('btn-audio');
const deepSpaceBtn = document.getElementById('btn-deepspace');
const camBtn = document.getElementById('btn-cam');
const walkEntry = document.getElementById('btn-homeport-disembark');
const arrivalLocation = document.getElementById('homeport-location');
const arrivalLink = document.getElementById('btn-homeport-preview');
const arrivalHud = document.getElementById('homeport-arrival-hud');
const arrivalStageEl = document.getElementById('homeport-stage');
const arrivalDistance = document.getElementById('homeport-distance');
const arrivalAction = document.getElementById('btn-homeport-arrival-action');
const arrivalStop = document.getElementById('btn-homeport-arrival-stop');
const extraWalkActions = [...document.querySelectorAll('[data-homeport-extra]')];
const qualityBtn = document.getElementById('btn-quality');
const gpuBtn = document.getElementById('btn-gpu');
const exitScenicBtn = document.getElementById('btn-exit-scenic');
const toggleHudBtn = document.getElementById('btn-toggle-hud');
const showHudBtn = document.getElementById('btn-show-hud');
const topBarEl = document.querySelector('.bridge-topbar');
const controlsEl = document.querySelector('.bridge-controls');
const markersEl = document.getElementById('space-markers');
let hudHidden = false;
function setHudHidden(next) {
  hudHidden = Boolean(next);
  scene.setGalaxyOverlayVisible(!hudHidden);
  document.body.classList.toggle('hud-hidden', hudHidden);
  if (toggleHudBtn) toggleHudBtn.setAttribute('aria-pressed', String(hudHidden));
  if (showHudBtn) showHudBtn.hidden = !hudHidden;
}
installHudPreference({ isHidden: () => hudHidden, setHidden: setHudHidden });

const CAM_LABELS = {
  chase: '机位·追尾 [C]',
  cruise: '机位·巡航 [C]',
  bridge: '机位·星核舱 [C]',
  flyby: '机位·掠影 [C]',
  system: '机位·星系 [C]',
  galaxy: '机位·河系 [C]',
  scenic: '机位·观星 [C]',
};

const OPENING_STAGE_COPY = {
  galaxy_overview: {
    kicker: '帝国核心 · Coruscant Sector',
    title: '恒星系全景 · 跨越数亿公里的文明疆域',
  },
  megastructure: {
    kicker: '28,000 × 2,800 km 生态母港 · 阿特拉斯太空城',
    title: '巨构巡礼 · 数百艘星舰正穿梭于空港航道',
  },
  emerge: {
    kicker: '帝国核心 · 进港航道',
    title: '旗舰出航 · 正在驶向阿特拉斯中转基地',
  },
  handoff: {
    kicker: '追尾视角接管',
    title: '自由探索浩瀚星海',
  },
  portal: {
    kicker: '帝国核心 · 进港航道',
    title: '跃迁抵达 · 进入双弧港航道',
  },
};

const input = {};
const translation = bindTranslationControls(input);
const translationKeys = new Set(['left', 'right', 'up', 'down']);
function setFlightKey(action, down) {
  if (translationKeys.has(action)) translation.key(action, down);
  else input[action] = down;
}
const flightKeys = {
  KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right',
  Space: 'up', KeyZ: 'down', ArrowLeft: 'yawLeft', ArrowRight: 'yawRight',
  ArrowUp: 'pitchUp', ArrowDown: 'pitchDown', KeyR: 'rollLeft', KeyY: 'rollRight', ShiftLeft: 'fine', KeyK: 'brake',
};
let scanHideTimer = null;

// Zero-byte Web Audio synthesizer for Bridge Ambience, Golden-Ratio Harmonics, Scan Pulse, Phaser & Hyperspace
const bridgeAudio = {
  ctx: null,
  enabled: false,
  volume: .85,
  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.output) this.output.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, .02);
  },
  ambienceNodes: null,
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled && !this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.output = this.ctx.createGain();
      this.output.connect(this.ctx.destination);
    }
    this.setVolume(this.volume);
    if (this.ctx?.state === 'suspended' && this.enabled) this.ctx.resume();
    if (this.enabled) this.startAmbience();
    else this.stopAmbience();
    if (audioBtn) audioBtn.textContent = this.enabled ? '声音·开' : '声音·关';
  },
  startAmbience() {
    if (!this.enabled || !this.ctx || this.ambienceNodes) return;
    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.022, now + 1.8);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.connect(master).connect(this.output);
    // Golden-ratio overtone series: 110 Hz, 178 Hz (110 * phi), 288 Hz (178 * phi)
    const freqs = [110, 178, 288];
    const oscs = freqs.map((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(idx === 0 ? 0.55 : (idx === 1 ? 0.30 : 0.16), now);
      osc.connect(g).connect(filter);
      osc.start(now);
      return osc;
    });
    this.ambienceNodes = { master, oscs };
  },
  stopAmbience() {
    if (!this.ambienceNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { master, oscs } = this.ambienceNodes;
    this.ambienceNodes = null;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch {} }); }, 560);
    } catch {}
  },
  portalCross() {
    if (!this.enabled || !this.ctx) return;
    // Crystalline azure-gold glass resonance chord on shield crossing
    [440, 712, 1152].forEach((f, i) => this.tone(f, 1.35 - i * 0.18, 'sine', 0.036 - i * 0.008));
  },
  tone(freq, dur, type = 'sine', gainVal = 0.08, sweepTo = null, delay = 0, pan = 0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    if (pan && this.ctx.createStereoPanner) {
      const channel = this.ctx.createStereoPanner();
      channel.pan.value = pan;
      g.connect(channel).connect(this.output);
    } else g.connect(this.output);
    osc.start(now);
    osc.stop(now + dur);
  },
  scan() { this.tone(520, 0.45, 'sine', 0.07, 980); },
  phaser() { this.tone(860, 0.36, 'sawtooth', 0.06, 220); },
  kinetic() { this.tone(240, 0.28, 'triangle', 0.11, 72); },
  warp() {
    this.tone(58, 1.85, 'sine', 0.11, 185);
    this.tone(116, 1.55, 'triangle', 0.085, 440);
    this.tone(220, 1.35, 'sine', 0.04, 660);
  },
  intraWarp() {
    this.tone(128, 1.15, 'triangle', 0.095, 520);
    this.tone(256, 0.95, 'sine', 0.045, 760);
  },
  shield() { this.tone(240, 0.25, 'sine', 0.06, 360); },
  orbitalBurn() {
    this.tone(72, 1.15, 'sawtooth', 0.055, 138);
    this.tone(144, 0.95, 'triangle', 0.045, 220);
  },
  slingshotWave() {
    this.tone(190, 1.25, 'sine', 0.065, 680);
    this.tone(310, 1.1, 'triangle', 0.04, 960);
  },
};

const bridgeReticleEl = document.getElementById('bridge-reticle');
const reticleWeaponEl = document.getElementById('reticle-weapon');
const reticleTargetEl = document.getElementById('reticle-target');
const reticleFlightEl = document.getElementById('reticle-flight');
const approachBtn = document.getElementById('btn-approach');
const repairBtn = document.getElementById('btn-repair');
const fireBtn = document.getElementById('btn-phaser');
const colonyBtn = document.getElementById('btn-colony');
const ringEntryBtn = document.getElementById('btn-ring-entry');
const ringDiveBtn = document.getElementById('btn-ring-dive');
const ringRailBtn = document.getElementById('btn-ring-rail');
const ringRailMenuBtn = document.getElementById('btn-ring-rail-menu');
const ringRailHudEl = document.getElementById('ring-rail-hud');
const railLandmarkTitleEl = document.getElementById('rail-landmark-title');
const railLandmarkMetaEl = document.getElementById('rail-landmark-meta');
const railProgressFillEl = document.getElementById('rail-progress-fill');
const railRouteBtn = document.getElementById('btn-rail-route');
const railCraftBtn = document.getElementById('btn-rail-craft');
const railViewBtn = document.getElementById('btn-rail-view');
const railTodBtn = document.getElementById('btn-rail-tod');
const railFocusBtn = document.getElementById('btn-rail-focus');
const railSpeedBtn = document.getElementById('btn-rail-speed');
const railNextBtn = document.getElementById('btn-rail-next');
const railPauseBtn = document.getElementById('btn-rail-pause');
const railPhotoBtn = document.getElementById('btn-rail-photo');
const railExitBtn = document.getElementById('btn-rail-exit');
const railGuideCardEl = document.getElementById('rail-guide-card');
const railGuideBadgeEl = document.getElementById('rail-guide-badge');
const railGuideTitleEl = document.getElementById('rail-guide-title');
const railGuideDescEl = document.getElementById('rail-guide-desc');
const railGuidePhotoBtn = document.getElementById('btn-rail-guide-photo');
const closeInspectToggleBtn = document.getElementById('btn-close-inspect-toggle');
const closeInspectMenuBtn = document.getElementById('btn-close-inspect-menu');
const closeInspectPresetBtns = [...document.querySelectorAll('[data-close-preset]')];
const autoTourBtn = document.getElementById('btn-auto-tour');
const sightseeingAlbumBtn = document.getElementById('btn-sightseeing-album');
const autoTourHudEl = document.getElementById('auto-tour-hud');
const autoTourTitleEl = document.getElementById('auto-tour-title');
const autoTourMetaEl = document.getElementById('auto-tour-meta');
const tourPrevBtn = document.getElementById('btn-tour-prev');
const tourPauseBtn = document.getElementById('btn-tour-pause');
const tourNextBtn = document.getElementById('btn-tour-next');
const tourPhotoBtn = document.getElementById('btn-tour-photo');
const tourAlbumBtn = document.getElementById('btn-tour-album');
const tourExitBtn = document.getElementById('btn-tour-exit');
const albumDrawerEl = document.getElementById('sightseeing-album-drawer');
const albumStampSummaryEl = document.getElementById('album-stamp-summary');
const albumSnapBtn = document.getElementById('btn-album-snap');
const closeAlbumBtn = document.getElementById('btn-close-album');
const tabAlbumPhotosBtn = document.getElementById('tab-album-photos');
const tabAlbumStampsBtn = document.getElementById('tab-album-stamps');
const albumPhotosPaneEl = document.getElementById('album-photos-pane');
const albumStampsPaneEl = document.getElementById('album-stamps-pane');
const shutterFlashEl = document.getElementById('camera-shutter-flash');
const postcardToastEl = document.getElementById('postcard-toast');
const RING_RAIL_ROUTE_LABELS = {
  'equator-express': '中轴直线',
  'harmonic-sine': '双正弦山海',
  'rim-skyway': '北缘云廊',
  'aurora-zenith': '极光云海',
};
const RING_RAIL_VIEW_LABELS = {
  front: '车头全景',
  window: '侧窗观景',
  aerial: '列车跟随',
  'sky-dome': '穹顶仰望',
};
const RING_RAIL_SPEEDS = [1, 2.5, 5];
let lastRingRailUiKey = '';
const replayOpeningBtn = document.getElementById('btn-replay-opening');
const openingBannerEl = document.getElementById('opening-cinematic-banner');
const openingCaptionEl = document.getElementById('opening-caption');
const openingKickerEl = document.getElementById('opening-stage-kicker');
const openingTitleEl = document.getElementById('opening-stage-title');
const openingProgressFillEl = document.getElementById('opening-progress-fill');
const skipOpeningBtn = document.getElementById('btn-skip-opening');
const scaleGateHintEl = document.getElementById('scale-gate-hint');
const scaleGateTextEl = document.getElementById('scale-gate-text');
const scaleGateFillEl = document.getElementById('scale-gate-fill');
const cinematicDiveHudEl = document.getElementById('cinematic-dive-hud');
let lastOpeningUiKey = '';
let lastOpeningProgressPct = -1;
let lastScaleGateUiKey = '';

function formatScaleGateText(hint) {
  const progress = Math.max(0, Math.round(hint.progress ?? 0));
  const needed = Math.max(1, Math.round(hint.needed ?? 1));
  if (hint.target === 'system') return `继续向外滚动进入星系全景 (${progress}/${needed})`;
  if (hint.target === 'galaxy') return `继续向外滚动进入银河总览 (${progress}/${needed})`;
  if (hint.target === 'chase') return `继续向内滚动返回星舰追尾 (${progress}/${needed})`;
  return hint.dir === 'in'
    ? `继续向内滚动切换尺度 (${progress}/${needed})`
    : `继续向外滚动切换尺度 (${progress}/${needed})`;
}

function syncOpeningBanner(st) {
  if (!openingBannerEl) return;
  const active = Boolean(st?.openingActive) && st?.cameraMode !== 'scenic';
  const stage = st?.openingStage || 'portal';
  const key = active ? `1:${stage}` : '0';
  if (key !== lastOpeningUiKey) {
    lastOpeningUiKey = key;
    document.body.classList.toggle('is-opening-cinema', active);
    document.body.classList.toggle('is-opening-cinematic', active);
    openingBannerEl.hidden = !active;
    if (active) {
      const copy = OPENING_STAGE_COPY[stage] ?? OPENING_STAGE_COPY.portal;
      if (openingKickerEl) openingKickerEl.textContent = copy.kicker;
      if (openingTitleEl) openingTitleEl.textContent = copy.title;
      if (openingCaptionEl) {
        openingCaptionEl.classList.remove('is-entering');
        void openingCaptionEl.offsetWidth;
        openingCaptionEl.classList.add('is-entering');
      }
    } else if (openingProgressFillEl) {
      lastOpeningProgressPct = 0;
      openingProgressFillEl.style.width = '0%';
    }
  }
  if (active && openingProgressFillEl) {
    const rawProgress = Number(st?.openingProgress ?? 0);
    const clampedPct = Number.isFinite(rawProgress)
      ? Math.max(0, Math.min(100, rawProgress * 100))
      : 0;
    const roundedPct = Math.round(clampedPct * 20) / 20;
    if (roundedPct !== lastOpeningProgressPct) {
      lastOpeningProgressPct = roundedPct;
      openingProgressFillEl.style.width = `${roundedPct.toFixed(2)}%`;
    }
  }
}

function syncScaleGateHint(hint) {
  if (!scaleGateHintEl) return;
  if (!hint) {
    if (lastScaleGateUiKey !== '0') {
      lastScaleGateUiKey = '0';
      scaleGateHintEl.hidden = true;
      if (scaleGateFillEl) scaleGateFillEl.style.width = '0%';
    }
    return;
  }
  const progress = Math.max(0, Number(hint.progress ?? 0));
  const needed = Math.max(1, Number(hint.needed ?? 1));
  const pct = Math.max(0, Math.min(100, Math.round((progress / needed) * 100)));
  const key = `1:${hint.dir || ''}:${hint.target || ''}:${Math.round(progress)}/${Math.round(needed)}:${pct}`;
  if (key === lastScaleGateUiKey) return;
  lastScaleGateUiKey = key;
  scaleGateHintEl.hidden = false;
  if (scaleGateTextEl) scaleGateTextEl.textContent = formatScaleGateText(hint);
  if (scaleGateFillEl) scaleGateFillEl.style.width = `${pct}%`;
}
function syncRingRailHud(st) {
  const tour = st?.ringRailTour ?? null;
  const active = Boolean(tour?.active) && st?.cameraMode !== 'scenic';
  const canShowRail = st?.systemId === 'imperial-core' && st?.cameraMode !== 'galaxy' && st?.cameraMode !== 'scenic';
  if (ringRailBtn) {
    ringRailBtn.hidden = !canShowRail;
    ringRailBtn.classList.toggle('btn-colony-on', canShowRail && active);
    ringRailBtn.textContent = active ? '退出环轨' : '环轨观光';
  }
  if (ringRailMenuBtn) {
    ringRailMenuBtn.hidden = !canShowRail;
    ringRailMenuBtn.classList.toggle('btn-colony-on', canShowRail && active);
    ringRailMenuBtn.textContent = active ? '退出环轨观光' : '环轨观光列车';
  }
  if (!ringRailHudEl) return;
  const pct = active ? Math.max(0, Math.min(100, Math.round(Number(tour.progressPct ?? 0)))) : 0;
  const routeId = tour?.routeId || 'equator-express';
  const routeName = tour?.routeName || '';
  const craftMode = tour?.craftMode === 'ship' ? 'ship' : 'train';
  const viewMode = tour?.viewMode || 'front';
  const speedMul = Number(tour?.speedMul) || 1;
  const paused = Boolean(tour?.paused);
  const title = tour?.landmarkTitle || '主星港枢纽';
  const subtitle = tour?.landmarkSubtitle || '帝国母港环轨';
  const todId = tour?.timeOfDay || 'noon';
  const todName = tour?.timeOfDayName || '正午晴空';
  const focusing = Boolean(tour?.focusingLandmark);
  const desc = tour?.landmarkDesc || subtitle;
  const key = active ? `1:${routeId}:${routeName}:${craftMode}:${viewMode}:${todId}:${focusing ? 1 : 0}:${speedMul}:${paused ? 1 : 0}:${pct}:${title}:${subtitle}` : '0';
  if (key === lastRingRailUiKey) return;
  lastRingRailUiKey = key;
  document.body.classList.toggle('is-ring-rail-tour', active);
  ringRailHudEl.hidden = !active;
  if (railGuideCardEl) railGuideCardEl.hidden = !active;
  if (!active) return;
  if (railTodBtn) {
    railTodBtn.textContent = todName;
    railTodBtn.classList.toggle('is-active', todId !== 'noon');
  }
  if (railFocusBtn) {
    railFocusBtn.classList.toggle('is-active', focusing);
    railFocusBtn.textContent = focusing ? '追踪中' : '锁景';
  }
  if (railGuideBadgeEl) railGuideBadgeEl.textContent = `${todName} · ${RING_RAIL_ROUTE_LABELS[routeId] || '环轨观光'}`;
  if (railGuideTitleEl) railGuideTitleEl.textContent = title;
  if (railGuideDescEl) railGuideDescEl.textContent = desc;
  ringRailHudEl.classList.toggle('is-paused', paused);
  if (railLandmarkTitleEl) railLandmarkTitleEl.textContent = title;
  if (railLandmarkMetaEl) {
    const pauseTag = paused ? ' · 已暂停' : '';
    railLandmarkMetaEl.textContent = `${subtitle} · 环周 ${pct}%${pauseTag}`;
  }
  if (railProgressFillEl) railProgressFillEl.style.width = `${pct}%`;
  if (railRouteBtn) {
    railRouteBtn.textContent = RING_RAIL_ROUTE_LABELS[routeId] ?? RING_RAIL_ROUTE_LABELS['equator-express'];
    railRouteBtn.classList.toggle('is-active', routeId !== 'equator-express');
    if (routeName) {
      railRouteBtn.title = `当前线路：${routeName} · 点击切换（中轴直线 / 双正弦山海 / 北缘云廊）`;
    }
  }
  if (railCraftBtn) {
    const isShip = craftMode === 'ship';
    railCraftBtn.textContent = isShip ? '星舰直飞' : '白玉列车';
    railCraftBtn.classList.toggle('is-active', isShip);
    railCraftBtn.setAttribute('aria-pressed', String(isShip));
  }
  if (railViewBtn) railViewBtn.textContent = RING_RAIL_VIEW_LABELS[viewMode] ?? RING_RAIL_VIEW_LABELS.front;
  if (railSpeedBtn) {
    railSpeedBtn.textContent = `${speedMul}×`;
    railSpeedBtn.classList.toggle('is-active', speedMul > 1);
  }
  if (railPauseBtn) {
    railPauseBtn.textContent = paused ? '继续' : '暂停';
    railPauseBtn.classList.toggle('is-active', paused);
  }
}

let prevRingEntryInAir = false;
let colonyPanelOpen = false;
let colonyPanelEl = null;
let colonyPanelRenderedKey = '';

function syncColonyPanel(st) {
  const canShowGuide = !st.homeportArrival && st.cameraMode !== 'galaxy' && st.cameraMode !== 'scenic';
  if (colonyBtn) {
    colonyBtn.hidden = !canShowGuide;
    colonyBtn.classList.toggle('btn-colony-on', canShowGuide && colonyPanelOpen);
  }
  if (!canShowGuide || !colonyPanelOpen || typeof scene === 'undefined') {
    if (colonyPanelEl) colonyPanelEl.hidden = true;
    return;
  }
  if (!colonyPanelEl) {
    colonyPanelEl = document.createElement('aside');
    colonyPanelEl.className = 'colony-panel';
    colonyPanelEl.innerHTML = `<div class="colony-panel-head"><span id="colony-panel-title">全星系天体 · 探索导览</span></div><div class="colony-panel-list"></div>`;
    document.body.appendChild(colonyPanelEl);
  }
  const titleEl = colonyPanelEl.querySelector('#colony-panel-title');
  const listEl = colonyPanelEl.querySelector('.colony-panel-list');
  const inImperial = st.systemId === 'imperial-core';
  const catalog = scene.getExplorationCatalog?.() || [];
  const activeCat = colonyPanelEl.dataset.filterCat || 'all';
  const renderKey = `${st.systemId}:${catalog.length}:${inImperial ? (scene.colonyDistricts?.length || 0) : 0}:${activeCat}`;

  if (titleEl) {
    const shortSys = (st.systemName || '').split('·')[0].trim() || '当前星系';
    titleEl.textContent = `${shortSys} · 分类天体导览`;
  }

  if (listEl && colonyPanelRenderedKey !== renderKey) {
    colonyPanelRenderedKey = renderKey;
    listEl.innerHTML = '';

    const grouped = { stars: [], planets: [], structures: [], phenomena: [] };
    for (const item of catalog) grouped[item.category].push(item);

    const filterDefs = [
      { id: 'all', label: `全部 (${catalog.length})` },
      { id: 'stars', label: `恒星/奇点 (${grouped.stars.length})` },
      { id: 'planets', label: `行星/卫星 (${grouped.planets.length})` },
      { id: 'structures', label: `巨构/星港 (${grouped.structures.length})` },
      ...(grouped.phenomena.length ? [{ id: 'phenomena', label: `天文现象 (${grouped.phenomena.length})` }] : []),
      ...(inImperial ? [{ id: 'ring', label: '巨环分区' }] : []),
    ];

    const filterBar = document.createElement('div');
    filterBar.className = 'colony-filter-bar';
    for (const f of filterDefs) {
      const fb = document.createElement('button');
      fb.type = 'button';
      fb.className = `colony-filter-pill ${activeCat === f.id ? 'is-active' : ''}`;
      fb.textContent = f.label;
      fb.addEventListener('click', () => {
        colonyPanelEl.dataset.filterCat = f.id;
        colonyPanelRenderedKey = '';
        syncColonyPanel(scene.getStatus?.() || st);
      });
      filterBar.appendChild(fb);
    }
    listEl.appendChild(filterBar);

    const sections = [
      { key: 'stars', title: '恒星与极端天体' },
      { key: 'planets', title: '行星与伴生卫星' },
      { key: 'structures', title: '文明巨构与星港' },
      { key: 'phenomena', title: '彗星与小行星带' },
    ];

    for (const sec of sections) {
      if (activeCat !== 'all' && activeCat !== sec.key) continue;
      const items = grouped[sec.key];
      if (!items.length) continue;
      const secHead = document.createElement('div');
      secHead.className = 'colony-panel-section';
      secHead.textContent = `${sec.title} (${items.length})`;
      listEl.appendChild(secHead);

      for (const item of items) {
        const btn = document.createElement('button');
        btn.className = 'colony-item';
        btn.dataset.bodyId = item.id;
        btn.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;"><strong>${item.name}</strong><span class="btn-guide-mini" data-quick-warp="${item.id}" title="超光速星内跃迁直达该天体，沿途掠过其他星球">⚡ 跃迁</span></div><small>${item.kind}</small><span class="colony-tag">✦ ${item.phenomenonTag}</span>`;
        const passage = skyLabel(scene.wonderMeshes.find(w => w.spec.id===item.id)?.spec);
        if (passage) {
          const action = document.createElement('span');
          action.className = 'btn-guide-mini sky-link';
          action.dataset.passage = item.id;
          action.textContent = '驾驶穿行 · '+passage;
          btn.appendChild(action);
        }
        btn.addEventListener('click', (ev) => {
          if (ev.target.closest('[data-passage]')) {
            ev.stopPropagation();
            skyPanel.launch(item.id);
            return;
          }
          if (ev.target?.closest?.('[data-quick-warp]')) {
            ev.stopPropagation();
            scene.warpToWonder?.(item.id);
            return;
          }
          const res = scene.startBodyShowcase(item.id);
          if (res && hasNativeSixFlight(res.id, st.systemId)) {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
            if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
            canvas.focus({ preventScroll: true });
          }
          if (res?.id === 'bin-lava' && st.systemId === 'cygnus-binary') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-belt' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen=false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bin-belt' && st.systemId === 'cygnus-binary') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bh-outer-belt' && st.systemId === 'gargantua-bh') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bh-gas' && st.systemId === 'gargantua-bh') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'car-desert-far' && st.systemId === 'carina-pillars') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bin-desert' && st.systemId === 'cygnus-binary') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-gas' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-lava' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-ice' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-gas-moon' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen=false;syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-moon' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-desert' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bin-moon' && st.systemId === 'cygnus-binary') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if ((res?.id === 'bh-moon' || res?.id === 'bh-lava' || isTidalSurveyTarget(st.systemId, res?.id)) && st.systemId === 'gargantua-bh') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'car-rock-moon' && st.systemId === 'carina-pillars') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bin-toxic' && st.systemId === 'cygnus-binary') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'bh-toxic-far' && st.systemId === 'gargantua-bh') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-icegiant' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'car-icegiant' && st.systemId === 'carina-pillars') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res?.id === 'dys-comet' && st.systemId === 'dyson-horizon') {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (((res?.id === 'imp-comet' || res?.id === 'imp-desert' || res?.id === 'imp-moon' || res?.id === 'imp-gas' || res?.id === 'imp-gas-moon' || res?.id === 'imp-icegiant') && st.systemId === 'imperial-core') || ((res?.id === 'car-gas' || res?.id === 'car-ice-moon') && st.systemId === 'carina-pillars')) {
            colonyPanelOpen = false;
            syncColonyPanel(scene.getStatus());
          }
          if (res && scanToastEl) {
            bridgeAudio.scan();
            document.getElementById('scan-kind').textContent = `环式探索视角 · ${res.phenomenonTag || item.kind}`;
            document.getElementById('scan-title').textContent = res.name;
            document.getElementById('scan-dist').textContent = '电影巡礼中';
            document.getElementById('scan-desc').textContent = `${res.subtitle ? `${res.subtitle} — ` : ''}${res.desc || ''}`;
            if (choicesEl) choicesEl.hidden = true;
            scanToastEl.hidden = false;
            clearTimeout(scanHideTimer);
            scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 6000);
          }
        });
        listEl.appendChild(btn);
        if (st.systemId === 'kepler-oceanica' && (item.id === 'kep-star' || item.id === 'kep-22b')) {
          listEl.appendChild(createKeplerObservation(resetFlightInput, item.id));
        }
        if (isTidalSurveyTarget(st.systemId, item.id)) {
          listEl.appendChild(tidalInstrument.guideButton(() => btn.click()));
        }
        const lava = lavaShortcut(document, st.systemId, item.id, scene, resetFlightInput, () => {
          colonyPanelOpen = false;
          syncColonyPanel(scene.getStatus());
        });
        if (lava) listEl.appendChild(lava);
        const trappistObservation = createTrappistObservation(item.id, { beforeOpen: resetFlightInput });
        if (trappistObservation) listEl.appendChild(trappistObservation);
        const velaObservation = createVelaObservation(item.id, resetFlightInput);
        if (velaObservation) listEl.appendChild(velaObservation);
        const carinaObservation = createCarinaObservation(item.id, resetFlightInput);
        if (carinaObservation) listEl.appendChild(carinaObservation);
        carBeltGuide.append(listEl, st.systemId, item);
        carToxicBridge.addGuideEntry(listEl, st.systemId, item.id);
        const cometAction = createCarCometAction(scene, item, resetFlightInput, () => {
          autoTourScheduler.stop();
          colonyPanelOpen = false;
          syncColonyPanel(scene.getStatus());
        });
        if (cometAction) listEl.appendChild(cometAction);
        const carinaLavaObservation = createCarinaLavaObservation(item.id, resetFlightInput);
        if (carinaLavaObservation) listEl.appendChild(carinaLavaObservation);
        const gargantuaObservation = createGargantuaObservation(item.id, resetFlightInput);
        if (gargantuaObservation) listEl.appendChild(gargantuaObservation);
        const millerClock = createMillerClockObservation(st.systemId, item.id, resetFlightInput);
        if (millerClock) listEl.appendChild(millerClock);
        const cygnusObservation = createCygnusX1Observation(item.id, resetFlightInput);
        if (cygnusObservation) listEl.appendChild(cygnusObservation);
        const stellarObservation = createStellarObservation(item.id, resetFlightInput);
        if (stellarObservation) listEl.appendChild(stellarObservation);
      }
    }

    // 第二组：帝国核心母港 28,000 km 巨环专属分区近景导览
    if (inImperial && (activeCat === 'all' || activeCat === 'ring') && scene.colonyDistricts?.length) {
      const distHead = document.createElement('div');
      distHead.className = 'colony-panel-section';
      distHead.textContent = '阿特拉斯巨环 · 殖民地分区近景';
      listEl.appendChild(distHead);

      const railCard = document.createElement('button');
      railCard.className = 'colony-item';
      railCard.dataset.ringRailTour = '1';
      railCard.innerHTML = '<strong>✦ 环上轨道交通观光列车</strong><small>沿 28,000 km 巨环高架磁浮环线巡游六大奇观地标</small>';
      railCard.addEventListener('click', () => {
        if (scene.getStatus?.()?.ringRailTour?.active) {
          scene.stopRingRailTour?.();
        } else {
          colonyPanelOpen = false;
          if (colonyPanelEl) colonyPanelEl.hidden = true;
          scene.startRingRailTour?.();
        }
        syncRingRailHud(scene.getStatus?.());
      });
      listEl.appendChild(railCard);

      for (const d of scene.colonyDistricts) {
        const btn = document.createElement('button');
        btn.className = 'colony-item';
        btn.dataset.distId = d.id;
        btn.innerHTML = `<strong>${d.name}</strong><small>${d.kind}</small>`;
        btn.addEventListener('click', () => {
          const res = scene.focusColonyDistrict(d.id);
          if (res && scanToastEl) {
            bridgeAudio.scan();
            document.getElementById('scan-kind').textContent = `殖民地分区 · ${res.kind}`;
            document.getElementById('scan-title').textContent = res.name;
            document.getElementById('scan-dist').textContent = '近景参观中';
            document.getElementById('scan-desc').textContent = res.desc;
            if (choicesEl) choicesEl.hidden = true;
            scanToastEl.hidden = false;
            clearTimeout(scanHideTimer);
            scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 7000);
          }
        });
        listEl.appendChild(btn);
      }
    }
  }

  // 高亮当前正在巡礼的天体按钮
  if (listEl) {
    const activeBody = st.wonderDiveActive ? st.wonderDiveBodyId : (st.ringDiveActive ? 'imp-station' : null);
    listEl.querySelectorAll('[data-body-id]').forEach((el) => {
      el.classList.toggle('is-active', Boolean(activeBody && el.dataset.bodyId === activeBody));
    });
  }
  if (listEl) {
    listEl.querySelectorAll('[data-ring-rail-tour]').forEach((el) => {
      el.classList.toggle('is-active', Boolean(st.ringRailTour?.active));
    });
  }
  colonyPanelEl.hidden = false;
}

function fireActiveWeapon() {
  if (scene.weaponMode === 'kinetic') bridgeAudio.kinetic();
  else bridgeAudio.phaser();
  return scene.firePhaser();
}

function renderStatus(st) {
  document.body.classList.toggle('is-warping', st.warpState !== 'idle');
  if ((st.warpState && st.warpState !== 'idle') || st.intraWarp?.active) {
    setWarpTargetsPopoverOpen(false);
  }
  const shuttleBtn = document.getElementById('btn-landing-shuttle');
  if (shuttleBtn) {
    shuttleBtn.hidden = st.systemId !== 'imperial-core';
    shuttleBtn.classList.toggle('is-launched', Boolean(st.shuttleActive));
    shuttleBtn.textContent = st.shuttleActive ? '回收登陆艇 [L]' : '放飞登陆艇 [L]';
  }
  if (sysNameEl) sysNameEl.textContent = st.systemName;
  if (sysSpecEl) sysSpecEl.textContent = '科幻演绎 · ' + st.spectral;
  if (discoverEl) {
    const sum = st.archiveSummary;
    const resStr = sum ? ` · 共鸣 ${sum.resonatedBeacons}/${sum.totalBeacons}` : '';
    discoverEl.textContent = `奇观 ${st.discoveredCount}${resStr}`;
    if (sum && supplyEl) {
      const next = sum.delivery === 'loaded' ? `第 ${sum.completedCount + 1} 单在途 → 母港` : '双弧港可接单';
      const line = `${next} · 已送达 ${sum.completedCount} 单 · ${sum.credits} 信用点`;
      const status = line + (sum.persistent === false ? ' · 仅本次会话' : '');
      if (supplyEl.textContent !== status) supplyEl.textContent = status;
    }
  }
  if (shieldBtn) {
    shieldBtn.classList.toggle('btn-shield-on', Boolean(st.shieldActive));
    shieldBtn.textContent = st.shieldActive ? '护盾·开' : '护盾';
  }
  if (camBtn) camBtn.textContent = CAM_LABELS[st.cameraMode] ?? '机位·追尾 [C]';
  syncHomeportArrivalEntry(st);
  if (replayOpeningBtn) {
    replayOpeningBtn.hidden = st.systemId !== 'imperial-core';
  }
  syncOpeningBanner(st);
  syncScaleGateHint(st.scaleGateHint ?? null);
  syncRingRailHud(st);
  if (ringEntryBtn) {
    const inImp = st.systemId === 'imperial-core' && st.cameraMode !== 'galaxy' && st.cameraMode !== 'scenic';
    ringEntryBtn.hidden = !inImp;
    ringEntryBtn.classList.toggle('btn-colony-on', Boolean(st.ringEntryAssist));
    ringEntryBtn.textContent = st.ringEntryAssist ? '入环视角·开 [J]' : '入环视角·关 [J]';
  }
  if (ringDiveBtn) {
    ringDiveBtn.classList.toggle('at-homeport', st.lockedWonderId === 'homeport-ring' || st.lockedWonderId === 'imp-station');
    ringDiveBtn.classList.toggle('has-journey', Boolean(st.journeySubject));
    const canDive = Boolean(st.hasSystemDive) && st.cameraMode !== 'galaxy' && st.cameraMode !== 'scenic';
    ringDiveBtn.hidden = !canDive;
    const diving = Boolean(st.activeDiveActive);
    ringDiveBtn.classList.toggle('btn-colony-on', diving);
    const idleLabel = st.systemId === 'imperial-core' ? '天穹俯冲' : '奇观俯冲';
    ringDiveBtn.textContent = diving ? '中止俯冲' : idleLabel;
  }
  if (st.ringEntryInAir && !prevRingEntryInAir && !st.ringDiveActive && !st.ringRailTour?.active &&
      !st.intraWarp && !st.skyPass && st.warpState === 'idle' && scanToastEl) {
    document.getElementById('scan-kind').textContent = '端面防护罩 · 空气腔体';
    document.getElementById('scan-title').textContent = '已进入 28,000 km 环内全空间大气';
    document.getElementById('scan-dist').textContent = '2,800 km 宽 · 10:1 巨环';
    document.getElementById('scan-desc').textContent = '星舰已穿越圆形切面透明防护罩，当前身处充满澄澈空气的 28,000 × 2,800 km 活体生态环内世界。沿主准晶地标旁进近光廊即可直抵主星港机库。';
    if (choicesEl) choicesEl.hidden = true;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 5200);
  }
  prevRingEntryInAir = Boolean(st.ringEntryInAir);
  if (qualityBtn) qualityBtn.textContent = st.qualityMode === 'perf' ? '画质·流畅' : '画质·电影';
  if (deepSpaceBtn) {
    deepSpaceBtn.classList.toggle('btn-deepspace-on', Boolean(st.showDeepSpace));
    deepSpaceBtn.textContent = st.telescopeTargetId ? '退出望远镜 [Esc]' : (st.showDeepSpace ? '深空·开 [O]' : '深空观测 [O]');
  }
  syncDeepPanel(st);
  syncColonyPanel(st);
  document.querySelectorAll('[data-timescale]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.timescale) === st.timeScale);
  });
  document.querySelectorAll('[data-scale]').forEach((b) => {
    const s = b.dataset.scale;
    const active = (s === 'chase' && (st.cameraMode === 'chase' || st.cameraMode === 'cruise' || st.cameraMode === 'flyby'))
      || (s === 'bridge' && st.cameraMode === 'bridge')
      || (s === 'system' && st.cameraMode === 'system');
    b.classList.toggle('is-active', active);
  });
  document.querySelectorAll('[data-weapon]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.weapon === st.weaponMode);
  });
  if (fireBtn) {
    fireBtn.textContent = st.weaponMode === 'kinetic' ? '动能开火' : '光束开火';
  }
  if (approachBtn) {
    const ap = st.flightTelemetry?.autopilotActive;
    approachBtn.classList.toggle('btn-colony-on', Boolean(ap));
    approachBtn.textContent = ap ? '取消飞近' : '飞近';
  }
  if (repairBtn) {
    const cnt = st.craterCount ?? 0;
    repairBtn.hidden = cnt <= 0;
    repairBtn.textContent = `修复 (${cnt})`;
  }
  if (bridgeReticleEl) {
    bridgeReticleEl.hidden = st.cameraMode !== 'bridge' || st.warpState !== 'idle';
  }
  if (reticleWeaponEl) {
    reticleWeaponEl.textContent = st.weaponMode === 'kinetic' ? '动能投射弹头' : '高能轨道光束';
  }
  const isScenic = st.cameraMode === 'scenic';
  const isCinematicDive = Boolean(st.activeDiveActive) && !isScenic;
  document.body.classList.toggle('is-scenic', isScenic);
  document.body.classList.toggle('is-cinematic-dive', isCinematicDive);
  if (cinematicDiveHudEl) {
    if (isCinematicDive) {
      showDiveControls(st);
    } else if (!isScenic && st.portApproach) {
      showPortApproach(st.portApproach);
    } else {
      cinematicDiveHudEl.hidden = true;
    }
  }
  if (topBarEl) topBarEl.hidden = isScenic;
  if (controlsEl) controlsEl.hidden = isScenic || (st.cameraMode === 'galaxy' && !st.skyPass && !st.freeDrift);
  if (exitScenicBtn) exitScenicBtn.hidden = !isScenic;
  document.querySelectorAll('[data-imp]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.imp) === st.impulseLevel);
  });
  if (warpBannerEl) {
    if (st.warpState === 'aligning') {
      warpBannerEl.hidden = false;
      warpTitleEl.textContent = '航线已锁定';
      warpSubEl.textContent = '正在同步旗舰';
    } else if (st.warpState === 'charging') {
      warpBannerEl.hidden = false;
      warpTitleEl.textContent = '曲速引擎充能';
      warpSubEl.textContent = '正在对齐航道';
    } else if (st.warpState === 'streaking' && st.warpScaleCinema) {
      warpBannerEl.hidden = false;
      warpTitleEl.textContent = st.warpScaleCinema.label;
      warpSubEl.textContent = st.warpScaleCinema.detail;
    } else if (st.warpState === 'streaking') {
      warpBannerEl.hidden = false;
      warpTitleEl.textContent = 'WARP 8';
      const destination = STAR_SYSTEMS.find(s => s.id === scene.warpTargetId);
      warpSubEl.textContent = destination?.name ?? '母港生态巨环';
    } else {
      warpBannerEl.hidden = true;
    }
  }
}

const startParams = new URLSearchParams(location.search);
const driftId = startParams.get('roam');
const driftSector = driftId && STAR_SYSTEMS.find(s=>s.wonders.some(w=>w.id===driftId));
const exactTarget = startParams.get('atlasTarget');
const requestedSystem = exactTarget?.match(/^(?:body|moon|system):([^:]+)/)?.[1] ?? driftSector?.id ?? startParams.get('system') ?? (startParams.has('expedition') ? HOMEPORT_SYSTEM : null);
const route = resolveExploreRoute(requestedSystem);
const initialSystemId = STAR_SYSTEMS.find(s => s.id === requestedSystem)?.id ?? route?.exploreId;
const chartTarget = exactTarget ?? (!initialSystemId && route?.key);
const host = createAtlasHost(canvas);
const { ledger, migration } = createExploreLedger({ initialSystemId: initialSystemId ?? STAR_SYSTEMS[0].id });
const scene = new ExploreScene(canvas, { renderer: host.atlas.renderer, ledger, initialSystemId, starshipUrl, shuttleUrl, stationUrl, stargateUrl, frigateUrl, colonyFleetUrl, outpostUrl, colonyComplexUrl, elysanthemUrl, onStateChange: renderStatus });
attachGpuSwitchControl({
  button: gpuBtn,
  getRenderer: () => scene.renderer,
  labelPrefix: '显卡',
});
scene.onPortalCross = () => bridgeAudio.portalCross();
scene.onResonanceTrigger = (beacon, newlyDiscovered) => {
  // Proximity scans can fire on the exact frame the ship snaps to the
  // berth. Keep the delivery receipt visible while still logging the beacon.
  if (scene.dockedAtPort) return;
  bridgeAudio.portalCross();
  // Keep the chime and archive discovery, but leave the flyover unobstructed.
  if (scanToastEl && !scene.ringDive?.active) {
    document.getElementById('scan-kind').textContent = newlyDiscovered ? '✦ 准晶共鸣激活 · 已入档案' : '✦ 准晶共鸣回响';
    document.getElementById('scan-title').textContent = beacon.name;
    const sum = scene.archiveStore?.getSummary();
    document.getElementById('scan-dist').textContent = sum ? `共鸣 ${sum.resonatedBeacons}/${sum.totalBeacons}` : '同频谐振';
    document.getElementById('scan-desc').textContent = beacon.desc;
    if (choicesEl) choicesEl.hidden = true;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 5600);
  }
};

scene.onOrbitalEvent = (ev) => {
  if (!ev) return;
  if (ev.type === 'escape-burn' || ev.type === 'launch') bridgeAudio.orbitalBurn();
  else if (ev.type === 'slingshot' || ev.type === 'metric-surf') bridgeAudio.slingshotWave();
  else if (ev.type === 'arrived' || ev.type === 'enter-orbit') bridgeAudio.portalCross();
};

// Phase D：轨道探索遥测面板（.orbital-hud-panel）、唤醒操作条（.orbital-action-toast）与总观渺小感徽章
const orbitalHudEl = document.createElement('section');
orbitalHudEl.className = 'orbital-hud-panel';
orbitalHudEl.innerHTML = `
  <div class="orbital-hud-head">
    <span id="orb-state-pill" class="orbital-state-pill state-orbit">自由巡航</span>
    <strong id="orb-body-label">开放星域</strong>
    <small id="orb-grid-label">网格·关 [Shift M]</small>
  </div>
  <div class="orbital-telemetry-row">
    <span><small>轨高</small><b id="orb-alt">0 km</b></span>
    <span><small>轨速</small><b id="orb-vel">0.0 km/s</b></span>
    <span><small>偏心率 e</small><b id="orb-ecc">0.00</b></span>
    <span><small>时间膨胀 τ</small><b id="orb-tau">1.000</b></span>
  </div>
  <div id="orb-burn-wrap" class="orbital-burn-bar" hidden>
    <div id="orb-burn-fill" class="orbital-burn-fill"></div>
  </div>
`;
document.body.appendChild(orbitalHudEl);

const orbitalToastEl = document.createElement('div');
orbitalToastEl.className = 'orbital-action-toast';
orbitalToastEl.hidden = true;
document.body.appendChild(orbitalToastEl);

const overviewChipEl = document.createElement('div');
overviewChipEl.className = 'overview-mode-chip';
overviewChipEl.textContent = '✦ 总观效应 · 低轨贴飞 [W/S 调轨 · G 脱轨点火 · F 解除]';
overviewChipEl.hidden = true;
document.body.appendChild(overviewChipEl);

const orbStatePillEl = orbitalHudEl.querySelector('#orb-state-pill');
const orbBodyLabelEl = orbitalHudEl.querySelector('#orb-body-label');
const orbGridLabelEl = orbitalHudEl.querySelector('#orb-grid-label');
const orbAltEl = orbitalHudEl.querySelector('#orb-alt');
const orbVelEl = orbitalHudEl.querySelector('#orb-vel');
const orbEccEl = orbitalHudEl.querySelector('#orb-ecc');
const orbTauEl = orbitalHudEl.querySelector('#orb-tau');
const orbBurnWrapEl = orbitalHudEl.querySelector('#orb-burn-wrap');
const orbBurnFillEl = orbitalHudEl.querySelector('#orb-burn-fill');
let lastOrbToastKey = '';

function syncOrbitalHud() {
  const tel = scene.getOrbitalTelemetry();
  if (!tel) return;
  const st = tel.state || 'FREE';
  const gridMode = scene.spacetimeGrid?.visibilityMode || 'off';
  const gridTxt = gridMode === 'on' ? '网格·常开 [Shift M]' : (gridMode === 'off' ? '网格·关 [Shift M]' : '网格·自动 [Shift M]');
  const showHud = st !== 'FREE' || gridMode === 'on';
  orbitalHudEl.hidden = !showHud;

  if (showHud) {
    orbStatePillEl.textContent = tel.stateLabel || '自由巡航';
    orbStatePillEl.className = 'orbital-state-pill ' + (
      st === 'ESCAPE_BURN' || st === 'LAUNCH_ASCENT' ? 'state-burn'
        : (st === 'TRANSFER_CRUISE' ? 'state-transfer'
          : (st === 'GRAVITY_SLINGSHOT' ? 'state-slingshot'
            : (st === 'METRIC_SURF' ? 'state-warp-dip' : 'state-orbit')))
    );
    const bodyText = tel.hostBody && tel.targetBody && tel.hostBody.id !== tel.targetBody.id
      ? `${tel.hostBody.name} → ${tel.targetBody.name}`
      : (tel.hostBody?.name || tel.targetBody?.name || '开放星域');
    orbBodyLabelEl.textContent = bodyText;
    orbGridLabelEl.textContent = gridTxt;
    orbAltEl.textContent = `${Math.round((tel.altitude || 0) * 10)} km`;
    orbVelEl.textContent = `${(tel.speedKmS || 0).toFixed(1)} km/s`;
    orbEccEl.textContent = (tel.eccentricity || 0).toFixed(2);
    orbTauEl.textContent = (tel.timeDilation || 1).toFixed(3);
    const showBurn = st === 'ESCAPE_BURN' || st === 'LAUNCH_ASCENT';
    orbBurnWrapEl.hidden = !showBurn;
    if (showBurn) {
      orbBurnFillEl.style.width = `${Math.min(100, Math.round((tel.burnProgress || 0) * 100))}%`;
    }
  }

  overviewChipEl.hidden = !((tel.overviewFactor || 0) > 0.25 && (scene.cameraMode === 'chase' || scene.cameraMode === 'cruise'));

  const toastKey = `${st}:${tel.slingshotReady}:${tel.metricSurfReady}`;
  if (toastKey !== lastOrbToastKey) {
    lastOrbToastKey = toastKey;
    orbitalToastEl.innerHTML = '';
    if (st === 'PARKING_ORBIT') {
      orbitalToastEl.hidden = false;
      orbitalToastEl.innerHTML = `
        <span>轨道已锁定 · <b>${tel.hostBody?.name || '行星'}</b></span>
        <button data-orb-act="burn">脱轨点火 [G]</button>
        <button data-orb-act="grid">时空网格 [Shift M]</button>
        <button data-orb-act="free">解除轨道 [F]</button>
      `;
      orbitalToastEl.innerHTML = `
        <span>星际转移中 · 目标 <b>${tel.targetBody?.name || '天体'}</b></span>
        ${slingBtn}${surfBtn}
        <button data-orb-act="free">解除 [F]</button>
      `;
    } else if (st === 'ESCAPE_BURN') {
      orbitalToastEl.hidden = false;
      orbitalToastEl.innerHTML = `<span>✦ 脱轨点火推进中 · 剩余 Δv ${tel.deltaVRemaining} m/s</span>`;
    } else if (st === 'GRAVITY_SLINGSHOT' || st === 'METRIC_SURF') {
      orbitalToastEl.hidden = false;
      orbitalToastEl.innerHTML = `<span>✦ ${tel.stateLabel} · 相对论时间膨胀 τ=${(tel.timeDilation || 1).toFixed(3)}</span>`;
    } else {
      orbitalToastEl.hidden = true;
    }
  }
}

orbitalToastEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-orb-act]');
  if (!btn) return;
  const act = btn.dataset.orbAct;
  if (act === 'burn') scene.startEscapeBurn();
  else if (act === 'slingshot') scene.triggerGravitySlingshot();
  else if (act === 'metric') scene.triggerMetricSurf();
  else if (act === 'grid') scene.cycleSpacetimeGridMode();
  else if (act === 'free') scene.disengageOrbit();
});


function doScan() {
  if (document.body.classList.contains('unidentified')) return skyPanel.ping();
  bridgeAudio.scan();
  const res = scene.triggerScan();
  renderStatus(scene.getStatus());
  if (!scanToastEl) return;
  scanToastEl.hidden = false;
  if (choicesEl) {
    choicesEl.innerHTML = '';
    choicesEl.hidden = true;
  }
  if (res.hit && res.wonder) {
    document.getElementById('scan-kind').textContent = res.wonder.kind;
    document.getElementById('scan-title').textContent = res.wonder.name;
    document.getElementById('scan-dist').textContent = `${res.distance}m`;
    document.getElementById('scan-desc').textContent = res.wonder.encounter?.prompt || res.wonder.desc;
    if (res.wonder.encounter?.choices && choicesEl) {
      choicesEl.hidden = false;
      for (const ch of res.wonder.encounter.choices) {
        const b = document.createElement('button');
        b.textContent = ch;
        b.addEventListener('click', () => {
          document.getElementById('scan-desc').textContent = `指令已执行：${ch}（舰桥日志已归档）`;
          choicesEl.hidden = true;
        });
        choicesEl.appendChild(b);
      }
    }
  } else {
    document.getElementById('scan-kind').textContent = '深空扫描';
    document.getElementById('scan-title').textContent = '附近暂无高能奇观';
    document.getElementById('scan-dist').textContent = '--';
    document.getElementById('scan-desc').textContent = '请驾驶星舰靠近行星、星门、戴森环或黑洞奇点后再扫描。';
  }
  clearTimeout(scanHideTimer);
  scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 6500);
}

function warpToNextSystem() {
  const cur = scene.getStatus().systemId;
  const idx = STAR_SYSTEMS.findIndex((s) => s.id === cur);
  const next = STAR_SYSTEMS[(idx + 1) % STAR_SYSTEMS.length];
  scene.startWarp(next.id);
}

document.getElementById('btn-audio')?.addEventListener('click', () => bridgeAudio.toggle());
function returnToAtlas() {
  const source = new URLSearchParams(location.hash.slice(1));
  const standalone = location.protocol === 'file:' || source.get('standalone') === '1';
  const destination = new URL(standalone ? '../atlas-drift.html' : '../index.html', location.href);
  const original = source.get('atlas');
  const atlas = original && !scene.warpTargetId && (!initialSystemId || scene.currentSystemId === initialSystemId)
    ? original : encodeAtlasReturn({view:'solar', scaleId:7, selectedSystemId:atlasSystemId(scene.currentSystemId), observation:{zoom:1}});
  if (atlas && atlas.length <= 2048) destination.hash = new URLSearchParams({ atlas }).toString();
  location.href = destination.href;
}
document.getElementById('btn-back-atlas')?.addEventListener('click', returnToAtlas);
document.getElementById('btn-atlas-home')?.addEventListener('click', returnToAtlas);
document.getElementById('btn-cam')?.addEventListener('click', () => scene.cycleCameraMode());
replayOpeningBtn?.addEventListener('click', () => {
  setSettingsPopoverOpen(false);
  scene.replayOpening?.();
});
skipOpeningBtn?.addEventListener('click', () => scene.skipOpening?.());
const ribbonPreset = document.getElementById('ribbon-preset');
const ribbonSpeedValue = document.getElementById('ribbon-speed-value');
const ribbonControls = {
  profile: (value) => scene.setRibbonProfile(Number(value)),
  thickness: (value) => scene.setRibbonThickness(Number(value)),
  lighting: (value) => scene.setRibbonLighting(value),
  motion: (value) => { scene.ribbonMotion = value; },
  speed: (value) => {
    scene.ribbonSpeed = Number(value);
    ribbonSpeedValue.textContent = scene.ribbonSpeed.toFixed(2) + '×';
  },
  pattern: (value) => scene.setRibbonPattern(Number(value)),
  core: (value) => scene.setRibbonCore(value),
};
const ribbonPresets = {
  original: { thickness: 0, lighting: 'pearl', motion: 'readable', speed: 1, pattern: 0, core: 'quasicrystal' },
  reference: { thickness: 1, lighting: 'reference', motion: 'readable', speed: 1, pattern: 0, core: 'reference' },
  cyan: { thickness: 1, lighting: 'cyan', motion: 'cruise', speed: 1.75, pattern: 0, core: 'reference' },
  ultraviolet: { thickness: 1, lighting: 'ultraviolet', motion: 'oscillate', speed: 1.5, pattern: 0, core: 'reference' },
  solar: { thickness: 1.5, lighting: 'solar', motion: 'thrust', speed: 1.75, pattern: 0, core: 'reference' },
  ghost: { thickness: 0.5, lighting: 'ghost', motion: 'readable', speed: 1.75, pattern: 1, core: 'minimal' },
  garden: { profile: 1, thickness: 1.5, lighting: 'garden', motion: 'cruise', speed: 1, pattern: 5, core: 'cathedral' },
  silk: { profile: 1, thickness: 1, lighting: 'silk', motion: 'readable', speed: 1.25, pattern: 6, core: 'tracery' },
  'pearl-star': { profile: 1, thickness: 1, lighting: 'pearl-star', motion: 'readable', speed: 1, pattern: 7, core: 'pearl-star' },
  'sculpted-star': { profile: 2, thickness: 1, lighting: 'pearl-star', motion: 'readable', speed: 1, pattern: 7, core: 'sculpted-star' },
  'diamond-star': { profile: 2, thickness: 1, lighting: 'pearl-star', motion: 'readable', speed: 1, pattern: 7, core: 'diamond-star' },
  [FROST_PRESET.core]: FROST_PRESET,
  'hyper-scifi': { profile: 2, thickness: 1, lighting: 'hyper-scifi', motion: 'thrust', speed: 1.5, pattern: 7, core: 'filigree-star' },
  palace: { thickness: 1.5, lighting: 'gold', motion: 'gyro', speed: 1.5, pattern: 3, core: 'astrolabe' },
  glacier: { thickness: 1, lighting: 'silver', motion: 'cruise', speed: 2, pattern: 1, core: 'glacier' },
  jade: { thickness: 1.5, lighting: 'jade', motion: 'oscillate', speed: 1.5, pattern: 0, core: 'jade' },
  violet: { thickness: 2, lighting: 'indigo', motion: 'reverse', speed: 2, pattern: 3, core: 'violet' },
  armor: { thickness: 3.5, lighting: 'graphite', motion: 'thrust', speed: 2.25, pattern: 2, core: 'amber' },
  ivory: { thickness: 0.5, lighting: 'ivory', motion: 'readable', speed: 1.25, pattern: 4, core: 'minimal' },
};
for (const [name, apply] of Object.entries(ribbonControls)) {
  document.getElementById('ribbon-' + name)?.addEventListener(name === 'speed' ? 'input' : 'change', (event) => {
    apply(event.target.value);
    ribbonPreset.value = 'custom';
  });
}
function applyRibbonPreset() {
  const preset = ribbonPresets[ribbonPreset.value];
  if (!preset) return;
  for (const [name, value] of Object.entries({ profile: 0, ...preset })) {
    const el = document.getElementById('ribbon-' + name);
    if (el) el.value = String(value);
    ribbonControls[name]?.(value);
  }
}
// Set the controls and the pending GLB morphs together, even on a cold load.
if (ribbonPreset) {
  ribbonPreset.value = FROST_PRESET.core;
  applyRibbonPreset();
  ribbonPreset.addEventListener('change', applyRibbonPreset);
}
document.getElementById('ribbon-settings')?.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  event.stopPropagation();
  event.currentTarget.open = false;
  event.currentTarget.querySelector('summary').focus();
});
exitScenicBtn?.addEventListener('click', () => scene.cycleCameraMode());
toggleHudBtn?.addEventListener('click', () => setHudHidden(!hudHidden));
showHudBtn?.addEventListener('click', () => setHudHidden(false));

function enableHorizontalBarScroll(el) {
  if (!el) return;
  el.addEventListener('wheel', (e) => {
    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  let drag = null;
  let suppressClick = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (el.scrollWidth <= el.clientWidth) return;
    if (e.target.closest?.('[data-turn]')) return;
    const rect = el.getBoundingClientRect();
    // Let native scrollbar clicks at the bottom edge of the container pass through untouched.
    if (e.clientY >= rect.bottom - 14) return;
    drag = { id: e.pointerId, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      suppressClick = true;
      el.classList.add('is-scroll-dragging');
    }
    if (drag.moved) {
      el.scrollLeft = drag.startLeft - dx;
    }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasMoved = drag.moved;
    drag = null;
    el.classList.remove('is-scroll-dragging');
    if (wasMoved) {
      setTimeout(() => { suppressClick = false; }, 40);
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  el.addEventListener('click', (e) => {
    if (!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClick = false;
  }, true);
}

enableHorizontalBarScroll(document.querySelector('.bridge-actions'));
enableHorizontalBarScroll(document.querySelector('.helm-group'));
enableHorizontalBarScroll(document.querySelector('.ops-group'));

const settingsMenuBtn = document.getElementById('btn-settings-menu');
const settingsPopoverEl = document.getElementById('bridge-settings-popover');
for (const shortcut of settingsPopoverEl.querySelectorAll('[data-helm-link]')) {
  shortcut.onclick = () => {
    setSettingsPopoverOpen(false);
    document.getElementById(shortcut.dataset.helmLink).click();
  };
}
function setSettingsPopoverOpen(open) {
  if (!settingsPopoverEl || !settingsMenuBtn) return;
  const next = Boolean(open);
  settingsPopoverEl.hidden = !next;
  settingsMenuBtn.setAttribute('aria-expanded', String(next));
  settingsMenuBtn.classList.toggle('is-open', next);
  if (next && drawerEl.open) voyageChart.close();
}
settingsMenuBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  setSettingsPopoverOpen(settingsPopoverEl?.hidden);
});
document.addEventListener('pointerdown', (e) => {
  if (!settingsPopoverEl || settingsPopoverEl.hidden) return;
  if (settingsPopoverEl.contains(e.target) || settingsMenuBtn?.contains(e.target)) return;
  setSettingsPopoverOpen(false);
});

document.getElementById('btn-quality')?.addEventListener('click', () => scene.toggleQualityMode());
document.getElementById('btn-approach')?.addEventListener('click', () => {
  const tel = scene.getFlightTelemetry();
  if (tel?.autopilotActive) scene.stopApproach();
  else {
    const aim = scene.getAimTarget();
    scene.approachWonder(aim?.item?.spec?.id ?? null);
  }
});
document.getElementById('btn-scan')?.addEventListener('click', doScan);
document.getElementById('btn-warp-next')?.addEventListener('click', warpToNextSystem);
document.getElementById('btn-voyager-tour')?.addEventListener('click', () => {
  setSettingsPopoverOpen(false);
  if (scene.getVoyagerTourState?.()?.active) {
    scene.stopVoyagerGrandTour?.();
  } else {
    scene.startVoyagerGrandTour?.();
  }
});
document.getElementById('btn-shield')?.addEventListener('click', () => { bridgeAudio.shield(); scene.toggleShield(); });
document.getElementById('btn-phaser')?.addEventListener('click', () => { fireActiveWeapon(); });
document.getElementById('btn-repair')?.addEventListener('click', () => { scene.repairPlanets(); });
document.querySelectorAll('[data-weapon]').forEach((btn) => {
  btn.addEventListener('click', () => {
    scene.setWeaponMode(btn.dataset.weapon);
  });
});

function showPortMessage(message) {
  if (!message || !scanToastEl) return;
  document.getElementById('scan-kind').textContent = '星港通讯';
  document.getElementById('scan-dist').textContent = '';
  document.getElementById('scan-title').textContent = message;
  document.getElementById('scan-desc').textContent = '';
  if (choicesEl) choicesEl.hidden = true;
  scanToastEl.hidden = false;
  clearTimeout(scanHideTimer);
  scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 4500);
}

const ARRIVAL_STAGES = ['环外远景 · 接近巨环', '对准端面 · 准备穿盾', '进入生态环 · 掠过街区', '循灯减速 · 对准泊位'];
function updateHomeportArrivalHud(state, canWalk = false) {
  // A direct approach uses the same HUD without starting the scripted flight.
  if (!state && canWalk) state = { phase: 'docked', direct: true };
  if (!arrivalHud) return;
  const active = Boolean(state);
  document.body.classList.toggle('is-homeport-arrival', active);
  if (arrivalHud.hidden === active) arrivalHud.hidden = !active;
  if (!active) return;
  const walk = state.visit;
  const title = walk ? '帝国核心 · 母港环岸' : '帝国核心 · 母港进近';
  if (arrivalLocation.textContent !== title) arrivalLocation.textContent = title;
  walkEntry.hidden = !canWalk || !!walk;
  if (walk) {
    const { stage, metric, actions } = walkHud(walk);
    if (arrivalStageEl.textContent !== stage) arrivalStageEl.textContent = stage;
    if (arrivalDistance.textContent !== metric) arrivalDistance.textContent = metric;
    for (const [i, el] of [arrivalAction, arrivalStop, ...extraWalkActions].entries()) {
      const action = actions[i];
      el.hidden = !action;
      el.disabled = !action;
      if (action && el.textContent !== action[1]) el.textContent = action[1];
      if (el.dataset.walk !== (action?.[0] || '')) el.dataset.walk = action?.[0] || '';
    }
    return;
  }
  for(const button of extraWalkActions) button.hidden = true;
  arrivalStop.hidden = !!state.direct;
  arrivalStop.disabled = false;
  const phase = state.phase;
  const label = phase === 'loading' ? '准备星舰与母港'
    : phase === 'blocked' ? '母港未能加载'
    : phase === 'ready' ? '环外集合点 · 等待放行'
    : phase === 'holding' ? '已停稳 · 等待确认对接'
    : phase === 'docked' ? '已经对接 · 内壁泊位'
    : ARRIVAL_STAGES[state.stage];
  const metric = phase === 'approach'
    ? '距泊位 ' + Math.round(state.distance * 10).toLocaleString('zh-CN') + ' km'
    : phase === 'ready' ? '引导航程 31 秒 · 低帧率会延长'
    : phase === 'holding' ? '速度 0 · 对接许可'
    : '';
  if (arrivalStageEl.textContent !== label) arrivalStageEl.textContent = label;
  if (arrivalDistance.textContent !== metric) arrivalDistance.textContent = metric;
  arrivalAction.hidden = phase === 'approach' || phase === 'blocked';
  arrivalAction.disabled = phase === 'loading';
  const actionLabel = phase === 'holding' ? '确认对接' : phase === 'docked' ? '离泊' : '开始进近';
  if (arrivalAction.textContent !== actionLabel) arrivalAction.textContent = actionLabel;
  const stopLabel = phase === 'docked' ? '结束引导' : '接管飞行';
  if (arrivalStop.textContent !== stopLabel) arrivalStop.textContent = stopLabel;
}
function syncHomeportArrivalEntry(st) {
  if (!arrivalLink) return;
  arrivalLink.hidden = st.systemId !== HOMEPORT_SYSTEM;
  arrivalLink.disabled = !st.homeportArrivalAvailable;
  arrivalLink.title = arrivalLink.disabled
    ? '仅在主舰自由飞行时可进入；请先退出环轨观光、俯冲或其他航行模式。'
    : '从环外远景开始一条独立的引导进近航线';
}

function enterHomeportArrival() {
  if (!scene.prepareHomeportArrival()) return false;
  colonyPanelOpen = false;
  syncColonyPanel(scene.getStatus());
  autoTourScheduler.stop();
  setSettingsPopoverOpen(false);
  return true;
}
arrivalLink?.addEventListener('click', enterHomeportArrival);
walkEntry?.addEventListener('click', () => {
  if (!scene.disembarkHomeport(window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  autoTourScheduler.stop();
  colonyPanelOpen = false;
  setSettingsPopoverOpen(false);
  resetFlightInput();
  updateHomeportArrivalHud(scene.getHomeportArrival());
});
function actOnDeck(button) {
  if (!scene.homeportArrival?.visit) return false;
  if (walkCommand(scene, button.dataset.walk)) {
    if (!scene.homeportArrival?.visit) resetFlightInput();
    updateHomeportArrivalHud(scene.getHomeportArrival(), scene.canDisembark());
  }
  return true;
}
arrivalAction?.addEventListener('click', () => {
  if (actOnDeck(arrivalAction)) return;
  const phase = scene.getHomeportArrival()?.phase ?? (scene.canDisembark() ? 'docked' : null);
  if (phase === 'holding' || phase === 'docked') toggleDock();
  else scene.launchHomeportArrival();
});
arrivalStop?.addEventListener('click', () => { if (!actOnDeck(arrivalStop)) scene.stopHomeportArrival(); });
for (const button of extraWalkActions) button.addEventListener('click', () => actOnDeck(button));

function toggleShuttle() {
  showPortMessage(scene.toggleLandingShuttle());
}

function toggleDock() {
  showPortMessage(scene.togglePortDock());
  renderStatus(scene.getStatus());
}

function showDiveControls(st) {
  const compact = window.innerWidth < 680;
  const name = st.wonderDiveActive ? (st.wonderDiveName || '奇观俯冲') : (st.ringDiveName || '天穹俯冲');
  const metric = st.wonderDiveActive ? (st.wonderDiveSubtitle || '电影广角掠影') : st.ringDiveMetricLabel;
  const controls = st.journeyProgress != null ? ' · [C] 换机位' : st.wonderDiveActive ? '' : ' · [Shift+P] 切换航线';
  const text = compact
    ? `${st.wonderDiveActive ? name : metric} · 接管驾驶`
    : `${name} · ${metric}${controls} · [Esc] 接管驾驶`;
  if (cinematicDiveHudEl.textContent !== text) cinematicDiveHudEl.textContent = text;
  if (cinematicDiveHudEl.hidden) cinematicDiveHudEl.hidden = false;
  if (cinematicDiveHudEl.disabled) cinematicDiveHudEl.disabled = false;
}

function showPortApproach(pa) {
  const port = pa.port === 'twin-arc' ? '双弧港' : '母港';
  const canDock = pa.docked || (pa.inRange && pa.speedOk);
  const text = pa.docked ? port + ' · 离泊 [H]' : canDock ? port + ' · 对接 [H]'
    : port + ' · ' + (pa.inRange ? '已到泊位' : '距泊位 ' + Math.round(pa.dist * 10) + ' km')
      + (!pa.speedOk ? '　减速至 ' + pa.maxSpeed * 10 + ' km/s [K]' : '　靠近至 ' + pa.radius * 10 + ' km');
  cinematicDiveHudEl.hidden = false;
  if (cinematicDiveHudEl.textContent !== text) cinematicDiveHudEl.textContent = text;
  cinematicDiveHudEl.disabled = !canDock;
}
cinematicDiveHudEl?.addEventListener('click', () => {
  if (scene.ringDive?.active || scene.wonderDive?.active) scene.stopWonderDive();
  else toggleDock();
});

document.getElementById('btn-landing-shuttle')?.addEventListener('click', toggleShuttle);
document.querySelectorAll('[data-imp]').forEach((btn) => {
  btn.addEventListener('click', () => scene.setImpulse(Number(btn.dataset.imp)));
});

document.querySelectorAll('[data-scale]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.scale;
    if (mode) scene.setCameraMode(mode);
  });
});

document.querySelectorAll('[data-timescale]').forEach((btn) => {
  btn.addEventListener('click', () => {
    scene.setTimeScale(Number(btn.dataset.timescale));
  });
});

colonyBtn?.addEventListener('click', () => {
  colonyPanelOpen = !colonyPanelOpen;
  syncColonyPanel(scene.getStatus());
});
ringEntryBtn?.addEventListener('click', () => {
  const on = scene.toggleRingEntryView();
  if (scanToastEl) {
    document.getElementById('scan-kind').textContent = '镜头特效选项';
    document.getElementById('scan-title').textContent = on ? '入环震撼视角 · 已开启' : '入环震撼视角 · 已关闭';
    document.getElementById('scan-dist').textContent = '快捷键 [J]';
    document.getElementById('scan-desc').textContent = on
      ? '靠近 28,000 × 2,800 km 旋转母港时将柔和切入广角入环视角并保留机头方向感（右键拖拽可随时临时接管）。'
      : '已切回标准自由巡航机位，靠近母港时不再自动切换震撼广角。';
    if (choicesEl) choicesEl.hidden = true;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 4200);
  }
});
function toggleDive(e) {
  const st = scene.getStatus();
  if (st.activeDiveActive) {
    if (st.ringDiveActive && e.shiftKey) scene.cycleRingDiveMode();
    else scene.stopWonderDive();
    return;
  }
  if (st.systemId === 'imperial-core') {
    if (e.shiftKey) {
      scene.cycleRingDiveMode();
    } else if (st.lockedWonderId && !['imp-station', 'homeport-ring'].includes(st.lockedWonderId)) {
      scene.startBodyShowcase(st.lockedWonderId);
    } else {
      scene.startRingDive('high-to-low');
    }
  } else if (st.lockedWonderId && (e.shiftKey || st.lockedWonderId !== st.journeySubject)) {
    scene.startBodyShowcase(st.lockedWonderId);
  } else {
    scene.startWonderDive();
  }
}
ringDiveBtn?.addEventListener('click', toggleDive);

function toggleRingRailTour() {
  const st = scene.getStatus?.();
  if (st?.ringRailTour?.active) {
    scene.stopRingRailTour?.();
  } else {
    setSettingsPopoverOpen(false);
    if (drawerEl.open) voyageChart.close();
    colonyPanelOpen = false;
    if (colonyPanelEl) colonyPanelEl.hidden = true;
    scene.startRingRailTour?.();
  }
  syncRingRailHud(scene.getStatus?.());
}

ringRailBtn?.addEventListener('click', toggleRingRailTour);
ringRailMenuBtn?.addEventListener('click', toggleRingRailTour);
railRouteBtn?.addEventListener('click', () => {
  scene.cycleRingRailRoute?.();
  syncRingRailHud(scene.getStatus?.());
});
railCraftBtn?.addEventListener('click', () => {
  scene.toggleRingRailCraft?.();
  syncRingRailHud(scene.getStatus?.());
});
railViewBtn?.addEventListener('click', () => {
  scene.cycleRingRailView?.();
  syncRingRailHud(scene.getStatus?.());
});
railSpeedBtn?.addEventListener('click', () => {
  const cur = Number(scene.getStatus?.()?.ringRailTour?.speedMul) || 1;
  let curIdx = RING_RAIL_SPEEDS.findIndex((s) => Math.abs(s - cur) < 0.05);
  if (curIdx < 0) curIdx = 0;
  const nextSpeed = RING_RAIL_SPEEDS[(curIdx + 1) % RING_RAIL_SPEEDS.length];
  scene.setRingRailSpeed?.(nextSpeed);
  syncRingRailHud(scene.getStatus?.());
});
railNextBtn?.addEventListener('click', () => {
  scene.jumpNextRingRailLandmark?.();
  syncRingRailHud(scene.getStatus?.());
});
railPauseBtn?.addEventListener('click', () => {
  scene.toggleRingRailPause?.();
  syncRingRailHud(scene.getStatus?.());
});
railTodBtn?.addEventListener('click', () => {
  scene.cycleRingRailTimeOfDay?.();
  syncRingRailHud(scene.getStatus?.());
});
railFocusBtn?.addEventListener('click', () => {
  scene.focusRingRailLandmark?.();
  syncRingRailHud(scene.getStatus?.());
});
railExitBtn?.addEventListener('click', () => {
  scene.stopRingRailTour?.();
  syncRingRailHud(scene.getStatus?.());
});

const sightseeingArchive = new SightseeingArchive({ ledger });
const postcards = createPostcardStore(sightseeingArchive.maxPhotos);
let albumStorage = '正在读取照片';
postcards.load().then(photos => {
  sightseeingArchive.restorePhotos(photos);
  albumStorage = '本机保留最近 ' + sightseeingArchive.maxPhotos + ' 张';
  renderSightseeingAlbum();
}, () => {
  albumStorage = '照片仅本次有效，请下载留存';
  renderSightseeingAlbum();
});
let postcardToastTimer = null;
let lastCloseInspectUiKey = '';
let lastLoopPerfMs = performance.now();

function showPostcardToast(msg, link = false) {
  if (!postcardToastEl) return;
  postcardToastEl.textContent = msg;
  if (link && albumDrawerEl.hidden) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '查看相册 →';
    button.onclick = () => {
      postcardToastEl.hidden = true;
      tabAlbumPhotosBtn.click();
      setSightseeingAlbumOpen(true);
    };
    postcardToastEl.append(button);
  }
  postcardToastEl.hidden = false;
  clearTimeout(postcardToastTimer);
  postcardToastTimer = setTimeout(() => {
    if (postcardToastEl) postcardToastEl.hidden = true;
  }, 3200);
}

function syncCloseInspectUi(st) {
  const on = Boolean(st?.shipCloseInspect);
  const preset = st?.closeInspectPreset || 'ribbon';
  const key = `${on ? 1 : 0}:${preset}`;
  if (key === lastCloseInspectUiKey) return;
  lastCloseInspectUiKey = key;
  if (closeInspectToggleBtn) {
    closeInspectToggleBtn.classList.toggle('is-active', on);
    closeInspectToggleBtn.setAttribute('aria-pressed', String(on));
    closeInspectToggleBtn.textContent = on ? '退出靠近 [I]' : '开启 [I]';
  }
  if (closeInspectMenuBtn) {
    closeInspectMenuBtn.classList.toggle('btn-colony-on', on);
    closeInspectMenuBtn.textContent = on ? '退出完全靠近 [I]' : '完全靠近 [I]';
  }
  for (const btn of closeInspectPresetBtns) {
    btn.classList.toggle('is-active', btn.dataset.closePreset === preset);
  }
}

closeInspectToggleBtn?.addEventListener('click', () => {
  const activePreset = document.querySelector('[data-close-preset].is-active')?.dataset.closePreset || 'ribbon';
  scene.toggleShipCloseInspect?.(activePreset);
  syncCloseInspectUi(scene.getStatus?.());
});
closeInspectMenuBtn?.addEventListener('click', () => {
  scene.toggleShipCloseInspect?.('ribbon');
  syncCloseInspectUi(scene.getStatus?.());
});
for (const btn of closeInspectPresetBtns) {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.closePreset || 'ribbon';
    scene.setShipCloseInspect?.(true, { preset });
    syncCloseInspectUi(scene.getStatus?.());
  });
}

function renderSightseeingAlbum() {
  const stats = sightseeingArchive.getStats();
  const photos = sightseeingArchive.getPhotos();
  const stamps = sightseeingArchive.getStamps();
  if (sightseeingAlbumBtn) sightseeingAlbumBtn.textContent = `观光相册 · ${stats.unlockedCount}/${stats.totalCount}`;
  if (albumStampSummaryEl) albumStampSummaryEl.textContent = `已点亮 ${stats.unlockedCount} / ${stats.totalCount} 枚奇观印章`
    + (stats.unlockedCount && !sightseeingArchive.persistent ? ' · 印章仅本次会话' : '') + ' · ' + albumStorage;
  if (tabAlbumPhotosBtn) tabAlbumPhotosBtn.textContent = `明信片相册 (${photos.length})`;
  if (tabAlbumStampsBtn) tabAlbumStampsBtn.textContent = `奇观印章 (${stats.unlockedCount}/${stats.totalCount})`;

  if (albumPhotosPaneEl) {
    if (photos.length === 0) {
      albumPhotosPaneEl.innerHTML = '<div class="album-empty">尚未拍摄宇宙明信片。<br/>在环轨观光、星系巡礼或自由飞行时点击「打卡拍照」或按 [Shift+K] 留念。</div>';
    } else {
      albumPhotosPaneEl.replaceChildren(...photos.map(ph => {
        const card = document.createElement('article');
        card.className = 'photo-card';
        card.innerHTML = '<img loading="lazy"><div class="photo-card-bar"><div><strong></strong><small></small></div>'
          + '<div class="photo-card-btns"><button type="button" class="btn-guide-mini" data-photo-dl>下载</button>'
          + '<button type="button" class="btn-guide-mini" data-photo-del>删除</button></div></div>';
        const img = card.querySelector('img');
        img.alt = ph.title;
        img.src = ph.dataUrl;
        card.querySelector('strong').textContent = ph.title;
        card.querySelector('small').textContent = ph.systemName + ' · ' + new Date(ph.createdAt).toLocaleString('zh-CN',{hour12:false});
        const save = card.querySelector('[data-photo-dl]'), remove = card.querySelector('[data-photo-del]');
        save.dataset.photoDl = remove.dataset.photoDel = ph.id;
        save.onclick = () => sightseeingArchive.downloadPhoto(ph.id);
        remove.onclick = () => {
          sightseeingArchive.deletePhoto(ph.id);
          postcards.remove(ph.id).catch(() => showPostcardToast('仅从当前相册移除，本机存储不可用。'));
          renderSightseeingAlbum();
        };
        return card;
      }));
    }
  }

  if (albumStampsPaneEl) {
    albumStampsPaneEl.innerHTML = `<div class="stamp-grid">${stamps.map((s) => `
      <div class="stamp-item ${s.unlocked ? 'is-unlocked' : ''}">
        <strong>${s.unlocked ? '✦ ' : '○ '}${s.title}</strong>
        <small>${s.category === 'ring' ? '帝国母港环轨' : '银河星系'} · ${s.unlocked ? '已点亮' : '未打卡'}</small>
      </div>
    `).join('')}</div>`;
  }
}

function setSightseeingAlbumOpen(open) {
  if (!albumDrawerEl) return;
  albumDrawerEl.hidden = !open;
  if (open) {
    resetFlightInput();
    setSettingsPopoverOpen(false);
    renderSightseeingAlbum();
  }
}

function captureSightseeingPostcard() {
  const st = scene.getStatus?.() || {};
  const tour = st.ringRailTour;
  const isRail = Boolean(tour?.active);
  const overview = st.cameraMode === 'galaxy' ? '银河系总览' : st.cameraMode === 'system' ? '恒星系全景' : '';
  let title = st.systemName || '深空奇观';
  let subtitle = st.spectral || 'ATLAS DRIFT 深空探索';
  if (overview) {
    title = overview;
    subtitle = '科幻航线示意';
  } else if (st.freeDrift) {
    title=st.freeDrift.name;
    subtitle='深空远征 · 自由探索';
  } else if (st.skyPass) {
    title = scene.skyPass.item.spec.name + ' · ' + st.skyPass.title;
    subtitle = st.skyPass.names.join(' · ');
  } else if (isRail) {
    title = tour.landmarkTitle || '帝国母港环轨';
    subtitle = `${tour.routeName || '环上观光'} · ${tour.timeOfDayName || '正午晴空'}`;
  } else if (st.activeDiveActive) title = st.activeDiveName;
  else if (st.shipCloseInspect) title = 'ELYSANTHEM 旗舰微距';
  const stampId = isRail ? (tour.landmarkId || st.systemId) : st.systemId;
  let res;
  try {
    if (scene.renderSnapshotFrame()) {
      res = sightseeingArchive.capturePostcard(canvas, {
        title, subtitle, systemName: st.systemName || 'ATLAS 星域',
        coordText: overview ? '' : Math.round((st.speed || 0) * 10) + ' km/s', stampId,
      });
    }
  } catch { /* A lost drawing buffer or blocked canvas export can fail here. */ }
  if (!res?.photo) {
    showPostcardToast('未能拍摄，等画面恢复后再试。');
    return null;
  }
  postcards.put(res.photo).catch(() => {
    albumStorage = '有照片仅本次有效，请下载留存';
    renderSightseeingAlbum();
    showPostcardToast('照片仅本次有效，请打开相册下载留存。',true);
  });
  if (shutterFlashEl) {
    shutterFlashEl.classList.add('is-flashing');
    setTimeout(() => shutterFlashEl.classList.remove('is-flashing'), 90);
  }
  renderSightseeingAlbum();
  const stampMsg = res?.stampResult?.newlyUnlocked ? ` · 点亮印章「${res.stampResult.stamp.title}」` : '';
  showPostcardToast(`已拍摄「${title}」${stampMsg}`,true);
  return res;
}

railPhotoBtn?.addEventListener('click', captureSightseeingPostcard);
railGuidePhotoBtn?.addEventListener('click', captureSightseeingPostcard);
tourPhotoBtn?.addEventListener('click', captureSightseeingPostcard);
albumSnapBtn?.addEventListener('click', captureSightseeingPostcard);
sightseeingAlbumBtn?.addEventListener('click', () => setSightseeingAlbumOpen(albumDrawerEl?.hidden));
tourAlbumBtn?.addEventListener('click', () => setSightseeingAlbumOpen(albumDrawerEl?.hidden));
closeAlbumBtn?.addEventListener('click', () => setSightseeingAlbumOpen(false));
tabAlbumPhotosBtn?.addEventListener('click', () => {
  tabAlbumPhotosBtn.classList.add('is-active');
  tabAlbumStampsBtn?.classList.remove('is-active');
  if (albumPhotosPaneEl) albumPhotosPaneEl.hidden = false;
  if (albumStampsPaneEl) albumStampsPaneEl.hidden = true;
});
tabAlbumStampsBtn?.addEventListener('click', () => {
  tabAlbumStampsBtn.classList.add('is-active');
  tabAlbumPhotosBtn?.classList.remove('is-active');
  if (albumStampsPaneEl) albumStampsPaneEl.hidden = false;
  if (albumPhotosPaneEl) albumPhotosPaneEl.hidden = true;
});

function syncAutoTourHud(ts) {
  const active = Boolean(ts?.active);
  if (autoTourHudEl) autoTourHudEl.hidden = !active;
  if (autoTourBtn) {
    autoTourBtn.classList.toggle('btn-colony-on', active);
    autoTourBtn.textContent = active ? '结束自动巡礼' : '星系自动巡礼';
  }
  if (!active) return;
  if (autoTourTitleEl) autoTourTitleEl.textContent = ts.currentTarget?.name || '星系自动巡礼';
  if (autoTourMetaEl) {
    const pauseTag = ts.paused ? ' · 已暂停' : ` · ${Math.ceil(ts.remainingSec || 0)}s 后下一站`;
    autoTourMetaEl.textContent = `第 ${ts.index + 1} / ${ts.total} 站${pauseTag}`;
  }
  if (tourPauseBtn) tourPauseBtn.textContent = ts.paused ? '继续' : '暂停';
}

const autoTourScheduler = new AutoTourScheduler({
  getTargets: () => (scene.wonderMeshes || []).map((w) => w.spec),
  onVisitTarget: (target) => {
    if (!target?.id || scene.homeportArrival) return;
    if (scene.ringRailTour?.active) scene.stopRingRailTour();
    if (scene.shipCloseInspect) scene.setShipCloseInspect(false);
    scene.startBodyShowcase?.(target.id);
    const _scanToast = document.getElementById('scan-toast');
    const _scanKind = document.getElementById('scan-kind');
    const _scanDist = document.getElementById('scan-dist');
    const _scanTitle = document.getElementById('scan-title');
    const _scanDesc = document.getElementById('scan-desc');
    const _encChoices = document.getElementById('encounter-choices');
    if (_scanToast && _scanTitle && _scanDesc) {
      if (_scanKind) _scanKind.textContent = `星系自动巡礼 · ${target.kind || '天体奇观'}`;
      if (_scanDist) _scanDist.textContent = scene.getStatus?.()?.systemName || '';
      _scanTitle.textContent = target.name || target.id;
      _scanDesc.textContent = target.desc || '正在以电影环绕视角自动巡游当前天体。';
      if (_encChoices) _encChoices.hidden = true;
      _scanToast.hidden = false;
    }
  },
  onStatusChange: syncAutoTourHud,
  durationSec: 12,
});

function startAutoTour() {
  return scene.homeportArrival ? autoTourScheduler.getState() : autoTourScheduler.start();
}

autoTourBtn?.addEventListener('click', () => {
  if (autoTourScheduler.getState().active) {
    autoTourScheduler.stop();
    scene.stopWonderDive?.();
  } else {
    startAutoTour();
  }
});
tourPrevBtn?.addEventListener('click', () => autoTourScheduler.prev());
tourNextBtn?.addEventListener('click', () => autoTourScheduler.next());
tourPauseBtn?.addEventListener('click', () => autoTourScheduler.togglePause());
tourExitBtn?.addEventListener('click', () => {
  autoTourScheduler.stop();
  scene.stopWonderDive?.();
});
const warpTargetsPopoverEl = document.getElementById('warp-targets-popover');
const warpTargetsListEl = document.getElementById('warp-targets-list');
const warpPopTitleEl = document.getElementById('warp-pop-title');
const intraWarpBtnEl = document.getElementById('btn-intra-warp');

function setWarpTargetsPopoverOpen(open) {
  if (!warpTargetsPopoverEl) return;
  const next = Boolean(open);
  warpTargetsPopoverEl.hidden = !next;
  if (intraWarpBtnEl) intraWarpBtnEl.setAttribute('aria-expanded', next ? 'true' : 'false');
  if (next) renderWarpTargetsPopover();
}

function renderWarpTargetsPopover() {
  if (!warpTargetsListEl) return;
  const targets = scene.getIntraWarpTargets?.() || [];
  const curSys = STAR_SYSTEMS.find((s) => s.id === scene.currentSystemId);
  if (warpPopTitleEl) {
    warpPopTitleEl.textContent = `${curSys?.name?.split('·')[0]?.trim() || '当前星系'} · ${targets.length} 个跃迁目标`;
  }
  warpTargetsListEl.innerHTML = '';
  for (const t of targets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `warp-target-item${t.locked ? ' is-locked' : ''}`;
    const distLabel = t.distKm >= 10000
      ? `${(t.distKm / 10000).toFixed(1)} 万 km`
      : `${t.distKm.toLocaleString()} km`;
    btn.innerHTML = `<span class="wt-main"><strong>${t.name}</strong><small>${t.kind}</small></span><span class="wt-dist">${distLabel}</span>`;
    btn.addEventListener('click', () => {
      setWarpTargetsPopoverOpen(false);
      scene.warpToWonder?.(t.id);
    });
    warpTargetsListEl.appendChild(btn);
  }
}

intraWarpBtnEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = Boolean(warpTargetsPopoverEl?.hidden);
  setSettingsPopoverOpen(false);
  setWarpTargetsPopoverOpen(willOpen);
});
document.getElementById('btn-intra-cycle')?.addEventListener('click', () => {
  setWarpTargetsPopoverOpen(false);
  scene.warpToWonder?.(null, { cycleNext: true });
});
document.getElementById('btn-warp-pop-next')?.addEventListener('click', () => {
  setWarpTargetsPopoverOpen(false);
  warpToNextSystem();
});
function openStarMapFromMenu() {
  setSettingsPopoverOpen(false);
  setWarpTargetsPopoverOpen(false);
  scene.openInteractiveStarMap();
}
document.getElementById('btn-warp-pop-map')?.addEventListener('click', openStarMapFromMenu);
document.getElementById('btn-interactive-starmap')?.addEventListener('click', openStarMapFromMenu);
document.addEventListener('pointerdown', (e) => {
  if (!warpTargetsPopoverEl || warpTargetsPopoverEl.hidden) return;
  if (warpTargetsPopoverEl.contains(e.target) || intraWarpBtnEl?.contains(e.target)) return;
  setWarpTargetsPopoverOpen(false);
});
renderSightseeingAlbum();

deepSpaceBtn?.addEventListener('click', () => {
  if (scene.telescopeTarget) {
    scene.exitTelescope();
    if (scanToastEl) scanToastEl.hidden = true;
  } else {
    scene.toggleDeepSpace();
  }
});

const resetWalkInput = bindWalkLook(canvas, scene);
let flightPointer = null;
let lastX = 0;
let lastY = 0;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (scene.homeportArrival || flightPointer || (e.button !== 0 && e.button !== 2)) return;
  if (e.button===0 && !e.altKey && scene.warpState==='idle' && scene.sysIntro.active && scene.sysIntro.pilot?.ready) {
    scene.beginManualFlight();
  }
  if (e.button === 0 && scene.wonderDive?.active && scene.wonderDive.journey) scene.stopWonderDive();
  flightPointer = {
    id: e.pointerId,
    button: e.button,
    // Bind the gesture at press time so a map drag never becomes a helm input.
    steer: e.button === 0 && !e.altKey && scene.canSteerShip(),
    downX: e.clientX,
    downY: e.clientY,
    maxMove: 0,
  };
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== flightPointer?.id) return;
  const moveDist = Math.hypot(e.clientX - flightPointer.downX, e.clientY - flightPointer.downY);
  flightPointer.maxMove = Math.max(moveDist, flightPointer.maxMove);
  if (flightPointer.maxMove < 4) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  if (dx === 0 && dy === 0) return;
  if (flightPointer.steer) {
    if (scene.steerShip(dx, dy, input.fine || e.shiftKey)) translation.dismissHint();
  } else if (scene.warpState === 'idle' && !scene.intraWarp?.active) {
    scene.handleOrbitDrag(dx, dy);
  }
});
function releaseFlightPointer(e) {
  if (e.pointerId !== flightPointer?.id) return;
  const pointer = flightPointer;
  flightPointer = null;
  if (e.type !== 'pointerup' || pointer.button !== 0) return;
  const releaseDist = Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY);
  if (releaseDist >= 6 || pointer.maxMove >= 6) return;
  if (driftHelm.pick(e.clientX,e.clientY)) return;
  if (scene.cameraMode !== 'system' && scene.cameraMode !== 'galaxy') return;
  const hit = scene.pickAtScreen?.(e.clientX, e.clientY);
  if (!hit) return;
  if (hit.type === 'system') {
    scene.focusWonder(hit.id);
  } else if (hit.type === 'galaxy') {
    if (hit.id === scene.currentSystemId) {
      scene.setCameraMode('system');
    } else {
      scene.startWarp(hit.id);
    }
  }
}
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(eventName, releaseFlightPointer);
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!scene.homeportArrival) scene.handleWheel(e.deltaY);
}, { passive: false });

const nativeSixFlight = createNativeSixFlight(document, scene, canvas, resetFlightInput);
const flightLensControl=bindFlightLens(scene.flightLens);
const arrivalHelm = document.getElementById('arrival-helm');
arrivalHelm.onclick = () => {
  arrivalHelm.blur();
  if (scene.sysIntro.active && scene.sysIntro.pilot?.ready) scene.beginManualFlight();
};
window.addEventListener('keydown', (e) => {
  if (drawerEl.open) {
    if (e.target instanceof HTMLInputElement || e.isComposing) return;
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) voyageChart.close();
    if (e.code === 'Slash' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (drawerEl.classList.contains('show-expedition')) document.getElementById('exp-back').click();
      document.getElementById('chart-query').focus();
    }
    return;
  }
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing &&
      !e.target.closest?.('input,textarea,select,[contenteditable="true"]')) {
    if (scene.warpState==='exit' && flightKeys[e.code] && e.code!=='ShiftLeft'
        && !scene.warpPass && scene.warpTargetId!=='homeport-interior') {
      e.preventDefault();
      setFlightKey(flightKeys[e.code],true);
      return;
    }
    if (scene.sysIntro.active && scene.sysIntro.pilot?.ready && scene.warpState==='idle'
        && (e.code==='Escape' || (flightKeys[e.code] && e.code!=='ShiftLeft'))) {
      scene.beginManualFlight();
      if (e.code==='Escape') { e.preventDefault(); return; }
    }
  }
  if ((scene.intraWarp?.active || scene.warpState !== 'idle') && e.code !== 'KeyU') return;
  if (scene.canFrameFlight() && flightLensControl.key(e)) return;
  if (nativeSixFlight.handleKey(e)) return;
  if (scene.homeportArrival?.visit) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(e.code)) {
      e.preventDefault();
      if (e.code === 'Escape') resetWalkInput();
      else if (!e.repeat) scene.homeportArrival.visit.walker.key(e.code, true);
    }
    return;
  }
  if (scene.homeportArrival) {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) scene.stopHomeportArrival();
      return;
    }
    if (e.code === 'KeyH') {
      const phase = scene.getHomeportArrival()?.phase;
      if (!e.repeat && (phase === 'holding' || phase === 'docked')) toggleDock();
      return;
    }
    // Held steering keys become real flight input from the current pose.
    // Ignore unrelated camera, warp, and tour hotkeys until handoff.
    if (!flightKeys[e.code] || e.code === 'ShiftLeft'
        || (e.code === 'Space' && arrivalHud?.contains(e.target))) return;
  }
  if (e.target.id === 'sky-pick' && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code)) return;
  // Resolve the chord before the single K brake binding consumes it.
  if ((e.code === 'KeyK' && e.shiftKey) || e.code === 'F9') {
    e.preventDefault();
    if (!e.repeat) captureSightseeingPostcard();
    return;
  }
  if (flightKeys[e.code]) {
    e.preventDefault();
    if (!e.repeat) setFlightKey(flightKeys[e.code], true);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'KeyL') toggleShuttle();
  if (e.code === 'KeyH') toggleDock();
  if (e.code === 'KeyE') doScan();
  if (e.code === 'KeyN' && e.shiftKey) {
    scene.warpToWonder?.();
    return;
  }
  if (e.code === 'KeyN') {
    const tel = scene.getFlightTelemetry();
    if (tel?.autopilotActive) scene.stopApproach();
    else {
      const aim = scene.getAimTarget();
      scene.approachWonder(aim?.item?.spec?.id ?? null);
    }
  }
  if (e.code === 'KeyV') {
    const tel = scene.getOrbitalTelemetry();
    if (tel?.slingshotReady) scene.triggerGravitySlingshot();
    else warpToNextSystem();
  }
  if (e.code === 'KeyQ') { bridgeAudio.shield(); scene.toggleShield(); }
  if (e.code === 'KeyI') {
    const activePreset = document.querySelector('[data-close-preset].is-active')?.dataset.closePreset || 'ribbon';
    scene.toggleShipCloseInspect?.(activePreset);
    syncCloseInspectUi(scene.getStatus?.());
  }
  if (e.code === 'KeyF') {
    if (scene.getStatus?.()?.ringRailTour?.active) {
      scene.focusRingRailLandmark?.();
      syncRingRailHud(scene.getStatus?.());
    } else if (scene.orbitalController?.state !== 'FREE') scene.disengageOrbit();
    else fireActiveWeapon();
  }
  if (e.code === 'KeyX') {
    const tel = scene.getOrbitalTelemetry();
    if (tel?.metricSurfReady || tel?.state === 'TRANSFER_CRUISE') scene.triggerMetricSurf();
    else scene.toggleWeaponMode();
  }
  if (e.code === 'KeyB') { scene.setCameraMode(scene.cameraMode === 'bridge' ? 'chase' : 'bridge'); }
  if (e.code === 'KeyC') scene.cycleCameraMode();
  if (e.code === 'KeyU') setHudHidden(!hudHidden);
  if (e.code === 'KeyT') scene.cycleTimeScale();
  if (e.code === 'KeyO') {
    if (e.shiftKey) scene.toggleDeepSpace();
    else scene.enterOrbit();
  }
  if (e.code === 'KeyG') {
    if (!e.shiftKey && scene.orbitalController?.state !== 'FREE') {
      scene.startEscapeBurn();
    } else {
      colonyPanelOpen = !colonyPanelOpen;
      syncColonyPanel(scene.getStatus());
    }
  }
  if (e.code === 'KeyJ') {
    scene.toggleRingEntryView();
  }
  if (e.code === 'KeyP') toggleDive(e);
  if (e.code === 'Digit1') scene.setCameraMode('chase');
  if (e.code === 'Digit2') scene.setCameraMode('system');
  if (e.code === 'Digit3') scene.openAtlasScale('galaxy');
  if (e.code === 'Escape') {
    if (albumDrawerEl && !albumDrawerEl.hidden) {
      setSightseeingAlbumOpen(false);
      return;
    }
    if (scene.skyPass && !colonyPanelOpen && settingsPopoverEl?.hidden) {
      if (scene.cameraMode === 'system' || scene.cameraMode === 'galaxy') scene.setCameraMode('chase');
      else endPass(scene);
      return;
    }
    if (autoTourScheduler.getState().active) {
      autoTourScheduler.stop();
      scene.stopWonderDive?.();
      return;
    }
    if (scene.getStatus?.()?.shipCloseInspect) {
      scene.setShipCloseInspect?.(false);
      syncCloseInspectUi(scene.getStatus?.());
      return;
    }
    if (scene.getStatus?.()?.ringRailTour?.active) {
      scene.stopRingRailTour?.();
      syncRingRailHud(scene.getStatus?.());
    } else if (scene.getStatus?.()?.openingActive) {
      scene.skipOpening?.();
    } else if (settingsPopoverEl && !settingsPopoverEl.hidden) {
      setSettingsPopoverOpen(false);
    } else if (scene.ringDive?.active || scene.wonderDive?.active) {
      scene.stopWonderDive();
    } else if (scene.telescopeTarget) {
      scene.exitTelescope();
      if (scanToastEl) scanToastEl.hidden = true;
    } else if (scene.cameraMode === 'scenic' || scene.cameraMode === 'galaxy' || scene.cameraMode === 'system') {
      scene.setCameraMode('chase');
    }
  }
  if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.shiftKey) scene.cycleSpacetimeGridMode();
    else voyageChart.open();
  }
});
window.addEventListener('keyup', (e) => {
  scene.homeportArrival?.visit?.walker.key(e.code, false);
  if (flightKeys[e.code]) setFlightKey(flightKeys[e.code], false);
});
function resetFlightInput() {
  resetWalkInput();
  flightPointer = null;
  scene.clearSteeringRates();
  for (const key of Object.keys(input)) input[key] = false;
  translation.reset();
}
window.addEventListener('blur', resetFlightInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetFlightInput();
});

// 开启「深空观测 [O]」后浮现的迷你河外深空天体快捷凝视目录
let deepPanelEl = null;
function openDeepTelescope(id) {
  const ds = scene.focusDeepSpace(id);
  if (ds && scanToastEl) {
    bridgeAudio.scan();
    document.getElementById('scan-kind').textContent = `深空望远镜 · ${ds.kind}`;
    document.getElementById('scan-title').textContent = ds.name;
    document.getElementById('scan-dist').textContent = ds.distance;
    document.getElementById('scan-desc').textContent = ds.desc;
    if (choicesEl) {
      choicesEl.hidden = false;
      choicesEl.innerHTML = '';
      if (id === 'obs-cartwheel') addCartwheelObservation(ds, choicesEl, document.getElementById('scan-desc'));
      if (id === 'obs-m104') addM104Observation(ds, choicesEl, document.getElementById('scan-desc'));
      const desc = document.getElementById('scan-desc');
      addGalaxyObservation(ds, choicesEl, desc);
      addStellarTriadObservation(ds, choicesEl, desc);
      addCrabTelescopeObservation(ds, choicesEl, desc);
      addQuintetCenaObservation(ds, choicesEl, desc);
      const exitBtn = document.createElement('button');
      exitBtn.className = 'btn-ghost';
      exitBtn.textContent = '退出望远镜凝视 [Esc]';
      exitBtn.addEventListener('click', () => {
        scene.exitTelescope();
        scanToastEl.hidden = true;
      });
      choicesEl.appendChild(exitBtn);
    }
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
  }
}

function syncDeepPanel(st) {
  resetGalaxyObservation(st.telescopeTargetId);
  syncStellarTriadObservation(st.telescopeTargetId);
  syncCrabTelescopeObservation(st.telescopeTargetId);
  syncQuintetCenaObservation(st.telescopeTargetId);
  if (st.telescopeTargetId !== 'obs-cartwheel') resetCartwheelObservation();
  if (st.telescopeTargetId !== 'obs-m104') resetM104Observation();
  if (!st.showDeepSpace || st.cameraMode === 'scenic' || typeof scene === 'undefined' || !scene?.deepSpaceObjects) {
    if (deepPanelEl) deepPanelEl.hidden = true;
    return;
  }
  if (!deepPanelEl) {
    deepPanelEl = document.createElement('aside');
    deepPanelEl.className = 'deep-panel deep-space-panel';
    deepPanelEl.innerHTML = `<div class="deep-panel-head"><span>可观测深空宇宙 (${scene.deepSpaceObjects.length})</span><small>点击望远镜凝视</small></div><div class="deep-panel-list"></div>`;
    const listWrap = deepPanelEl.querySelector('.deep-panel-list');
    for (const ds of scene.deepSpaceObjects) {
      const b = document.createElement('button');
      b.dataset.deepId = ds.id;
      b.innerHTML = `<strong>${ds.name}</strong><small>${ds.kind} · ${ds.distance}</small>`;
      b.addEventListener('click', () => openDeepTelescope(ds.id));
      listWrap.appendChild(b);
    }
    document.body.appendChild(deepPanelEl);
  }
  deepPanelEl.hidden = false;
  deepPanelEl.querySelectorAll('[data-deep-id]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.deepId === st.telescopeTargetId);
  });
}

// 零抖动 3D 悬浮交互标牌渲染（带屏幕空间防重叠自动避让 + SVG 细引线指向天体锚点）
const markerPool = new Map();
const compactTelescopeTargets = new Set(['obs-m1', 'obs-m31', 'obs-m104', 'obs-3c273', 'obs-cartwheel', 'obs-m51', 'obs-m87', 'obs-m33', 'obs-lmc', 'obs-m13', 'obs-m16', 'obs-m57', 'obs-stephan', 'obs-cena']);
let markerSvg = null;
let lastMarkerLines = '';
function ensureMarkerSvg() {
  if (!markersEl) return null;
  if (!markerSvg) {
    markerSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    markerSvg.setAttribute('class', 'space-marker-lines');
    markersEl.prepend(markerSvg);
  }
  return markerSvg;
}

function layoutNonOverlappingMarkers(list) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const items = list.map((m) => {
    const bw = Math.min(185, Math.max(76, m.name.length * 13 + 32));
    const bh = 28;
    return {
      ...m,
      ax: m.ax ?? m.x,
      ay: m.ay ?? m.y,
      x: m.x,
      y: (m.y ?? 0) - 20,
      bw,
      bh,
      priority: m.priority ?? 1,
    };
  });
  // 高优先级标牌尽量贴近自身天体，低优先级卫星/小行星自动错位避让
  items.sort((a, b) => b.priority - a.priority || a.ay - b.ay);
  const padX = 10;
  const padY = 8;
  for (let iter = 0; iter < 10; iter += 1) {
    let moved = false;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDx = (a.bw + b.bw) * 0.5 + padX;
        const minDy = (a.bh + b.bh) * 0.5 + padY;
        const ox = minDx - Math.abs(dx);
        const oy = minDy - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          moved = true;
          const wa = a.priority > b.priority ? 0.22 : (a.priority < b.priority ? 0.78 : 0.5);
          const wb = 1 - wa;
          if (oy <= ox * 0.75) {
            const dir = dy === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dy);
            a.y -= dir * oy * wa;
            b.y += dir * oy * wb;
          } else {
            const dir = dx === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dx);
            a.x -= dir * ox * wa * 0.65;
            b.x += dir * ox * wb * 0.65;
            const vDir = dy === 0 ? -1 : Math.sign(dy);
            a.y -= vDir * Math.min(14, oy * 0.4) * wa;
            b.y += vDir * Math.min(14, oy * 0.4) * wb;
          }
        }
      }
    }
    for (const it of items) {
      it.x = Math.max(it.bw * 0.5 + 14, Math.min(W - it.bw * 0.5 - 14, it.x));
      it.y = Math.max(66, Math.min(H - 68, it.y));
    }
    if (!moved) break;
  }
  return items;
}

function activateOverlayMarker(el) {
  const t = el.dataset.mType;
  const id = el.dataset.mId;
  if (t === 'galaxy') {
    if (id === scene.currentSystemId) {
      scene.setCameraMode('system');
    } else {
      scene.startWarp(id);
    }
  } else if (t === 'system') {
    scene.focusWonder(id);
  } else if (t === 'ship-beacon') {
    scene.setCameraMode('chase');
  } else if (t === 'deep') {
    openDeepTelescope(id);
  }
}

function syncOverlayMarkers() {
  if (!markersEl) return;
  const svg = ensureMarkerSvg();
  const rawList = scene.getOverlayMarkers();
  const list = scene.cameraMode === 'system'
    ? layoutSystemMarkers(rawList, window.innerWidth, window.innerHeight)
    : layoutNonOverlappingMarkers(rawList);
  const activeKeys = new Set();
  const svgParts = [];
  for (const m of list) {
    const key = `${m.type}:${m.id}`;
    let el = markerPool.get(key);
    // Keep the layout slot and keyboard focus, but don't cover the bright core
    // with a duplicate label and leader while the detail card names the target.
    if (m.type === 'deep' && m.current && compactTelescopeTargets.has(m.id)
      && scanToastEl && !scanToastEl.hidden && document.getElementById('scan-title')?.textContent === m.name
      && el !== document.activeElement) continue;
    activeKeys.add(key);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'space-marker';
      el.innerHTML = `<span class="dot"></span><span class="lbl"></span><small></small>`;
      el._lblEl = el.querySelector('.lbl');
      el._subEl = el.querySelector('small');
      el._lastPointerActivateAt = 0;
      el.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        ev.preventDefault();
        el._lastPointerActivateAt = performance.now();
        activateOverlayMarker(el);
      });
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (performance.now() - el._lastPointerActivateAt < 400) return;
        activateOverlayMarker(el);
      });
      markersEl.appendChild(el);
      markerPool.set(key, el);
    }
    if (el.dataset.mType !== m.type) el.dataset.mType = m.type;
    if (el.dataset.mId !== m.id) el.dataset.mId = m.id;
    el.classList.toggle('is-current', Boolean(m.current));
    el.classList.toggle('is-deep', Boolean(m.isDeep));
    el.classList.toggle('is-beacon', Boolean(m.isBeacon));
    el.classList.toggle('beacon-ship', m.beaconKind === 'ship');
    const lblEl = el._lblEl;
    const subEl = el._subEl;
    const nextName = m.name ?? '';
    const nextSub = m.sub ?? '';
    if (lblEl && lblEl.textContent !== nextName) lblEl.textContent = nextName;
    if (subEl && subEl.textContent !== nextSub) subEl.textContent = nextSub;
    const leftStr = `${m.x.toFixed(1)}px`;
    const topStr = `${m.y.toFixed(1)}px`;
    if (el.style.left !== leftStr) el.style.left = leftStr;
    if (el.style.top !== topStr) el.style.top = topStr;
    if (el.hidden) el.hidden = false;

    const dist = Math.hypot(m.x - m.ax, m.y - m.ay);
    if (dist > 14 && !m.keepClearRadius) {
      const stroke = m.current ? 'rgba(251,191,36,0.52)' : 'rgba(56,189,248,0.42)';
      const dotFill = m.current ? '#fbbf24' : '#38bdf8';
      const ly = m.y + (m.ay > m.y ? 12 : -12);
      svgParts.push(
        `<line x1="${m.ax.toFixed(1)}" y1="${m.ay.toFixed(1)}" x2="${m.x.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${stroke}" stroke-width="1" stroke-dasharray="2 2"/>` +
        `<circle cx="${m.ax.toFixed(1)}" cy="${m.ay.toFixed(1)}" r="2.6" fill="${dotFill}" opacity="0.82"/>`,
      );
    }
  }
  const lines = svgParts.join('');
  if (svg && lines !== lastMarkerLines) {
    svg.innerHTML = lines;
    lastMarkerLines = lines;
  }
  for (const [key, el] of markerPool.entries()) {
    if (!activeKeys.has(key)) el.hidden = true;
  }
}

let _bootVeilHidden = false;
const skyPanel = bindSkyPanel(scene,{
  audio:bridgeAudio,
  thrust:down=>{ input.touchThrust=down; },
  beforeJump(){
    autoTourScheduler.stop();
    colonyPanelOpen=false;
    if(colonyPanelEl) colonyPanelEl.hidden=true;
    scanToastEl.hidden=true;
  },
  photo:captureSightseeingPostcard,
});
const voyageChart = bindVoyageChart({
  scene, systems: STAR_SYSTEMS, launchPass: skyPanel.launch, audio: bridgeAudio,
  stopTour: () => autoTourScheduler.stop(),
  prepare() {
    resetFlightInput();
    setSettingsPopoverOpen(false);
    setWarpTargetsPopoverOpen(false);
    if (!albumDrawerEl.hidden) setSightseeingAlbumOpen(false);
    colonyPanelOpen = false;
    syncColonyPanel(scene.getStatus());
    scanToastEl.hidden = true;
  },
});
const carBeltGuide = bindCarBeltGuide(scene, resetFlightInput);
const carToxicBridge = createCarToxicBridge(scene, resetFlightInput);
const tidalInstrument = bindTidalSurvey({ scene, resetFlight: resetFlightInput });
const session = bindAtlasSession({
  drift:voyageChart.drift,
  openChart:()=>voyageChart.open('near'),
  host, ledger, ship: scene, audio: bridgeAudio, resetFlight: resetFlightInput,
  stopTour: () => { autoTourScheduler.stop(); setSettingsPopoverOpen(false); },
});
const driftHelm=bindDriftHelm({scene,input,ledger,session});
const navigation = bindStarNavigation({
  drawer: document.getElementById('atlas-navigation-drawer'), list: document.getElementById('atlas-navigation-list'), scene, session, ledger, audio: bridgeAudio,
  resetFlight: resetFlightInput, closeSettings: () => setSettingsPopoverOpen(false),
});
scene.openNavigation = () => navigation.open(document.getElementById('btn-atlas-navigation'));
scene.openAtlasScale = mode => {
  if (scene.undockState?.active) scene.skipOpening();
  return session.openDestination(mode === 'galaxy'
    ? { scale:5, systemId:scene.currentSystemId }
    : { scale:7, systemId:atlasSystemId(scene.currentSystemId) });
};

function loop() {
  if (suspendCarCometFrame(scene)) {
    lastLoopPerfMs = performance.now();
    requestAnimationFrame(loop);
    return;
  }
  const pausePass = scene.skyPass && (drawerEl.open || !navigationDrawerEl.hidden || !albumDrawerEl.hidden);
  const helm = pausePass ? {pausePass:true} : input.driftBrake ? {...input,brake:true,forward:false}
    : input.touchThrust || input.driftForward ? {...input, forward:true} : input;
  if (carToxicBridge.sync(hudHidden) || carBeltGuide.paused() || tidalInstrument.sync() || session.frame(helm)) {
    nativeSixFlight.sync(0, true);
    skyPanel.hide();
    lastLoopPerfMs = performance.now();
    requestAnimationFrame(loop);
    return;
  }
  if (!_bootVeilHidden && !scene.intraWarp?.aligning) {
    _bootVeilHidden = true;
    const bv = document.getElementById('atlas-boot-veil');
    if (bv) bv.classList.add('is-done');
  }
  syncOverlayMarkers();
  syncOrbitalHud();
  const intro = scene.sysIntro;
  const arriving = Boolean(intro?.active && intro.pilot && scene.warpState==='idle');
  document.body.classList.toggle('arrival-detail',arriving);
  arrivalHelm.hidden = !arriving || hudHidden || drawerEl.open;
  flightLensControl.sync(!hudHidden && !drawerEl.open && navigationDrawerEl.hidden && scene.canFrameFlight());
  translation.show(!hudHidden && orbitalHudEl.hidden && scene.canSteerShip());
  const liveSt = scene.getStatus?.();
  const concealedSignal = voyageChart.sync(liveSt);
  driftHelm.sync(liveSt);
  syncDysonComet(document,scene,resetFlightInput);
  syncPilgrimComet(document,scene,resetFlightInput);
  syncRiftLake(document,scene,resetFlightInput);
  syncAshIsland(document,scene,resetFlightInput);
  syncMesaLights(document,scene,resetFlightInput);
  syncHephaistos(document,scene,resetFlightInput);
  syncDustFan(document,scene,resetFlightInput);
  syncTwinTransit(THREE,document,scene,resetFlightInput);
  syncOuterShape(THREE,document,scene,resetFlightInput);
  syncBeltSurvey(THREE,document,scene,resetFlightInput);
  syncRedSand(document,scene,resetFlightInput);
  syncIronBasin(document,scene,resetFlightInput);
  syncPaleMoon(document,scene,resetFlightInput);
  syncDarkDeposit(document,scene,resetFlightInput);
  syncLavaTour(document,scene,resetFlightInput);
  syncCryoVeil(document,scene,resetFlightInput);
  syncFrostRebound(document,scene,resetFlightInput);
  syncHeliosSpokes(document,scene,resetFlightInput);
  syncSlideRunout(document,scene,resetFlightInput);
  syncMareBreach(document,scene,resetFlightInput);
  syncTidalOffset(document,scene,resetFlightInput);
  syncCassiniAsh(document,scene,resetFlightInput);
  syncOlympus(document,scene,resetFlightInput);
  syncOlympusTerraces(document,scene,resetFlightInput);
  syncUmbraRing(document,scene,resetFlightInput);
  syncCarinaRing(document,scene,resetFlightInput);
  syncCarinaWedge(document,scene,resetFlightInput);
  syncOuterAzure(document,scene,resetFlightInput);
  syncBinaryFront(document,scene,resetFlightInput);
  syncAmberClouds(document,scene,resetFlightInput);
  syncCloudRelief(document,scene,resetFlightInput);
  syncCarinaPolar(document,scene,resetFlightInput);
  updateHomeportArrivalHud(liveSt?.homeportArrival, liveSt?.canDisembark);
  skyPanel.sync(liveSt, liveSt?.homeportArrival || hudHidden || colonyPanelOpen || !drawerEl.hidden || !navigationDrawerEl.hidden || !albumDrawerEl.hidden ||
    autoTourScheduler.getState().active || scene.voyagerTour?.isActive() || scene.diveState?.active, concealedSignal);
  const nowLoopMs = performance.now();
  const loopDt = Math.min(0.1, Math.max(0, (nowLoopMs - lastLoopPerfMs) / 1000));
  lastLoopPerfMs = nowLoopMs;
  nativeSixFlight.sync(loopDt, hudHidden || colonyPanelOpen || !drawerEl.hidden || !navigationDrawerEl.hidden || !albumDrawerEl.hidden || settingsPopoverEl?.hidden === false);
  if (autoTourScheduler.getState().active) {
    if (liveSt?.homeportArrival) autoTourScheduler.stop();
    else autoTourScheduler.tick(loopDt);
  }
  if (liveSt) {
    syncHomeportArrivalEntry(liveSt);
    syncOpeningBanner(liveSt);
    syncScaleGateHint(liveSt.scaleGateHint ?? null);
    syncRingRailHud(liveSt);
    syncCloseInspectUi(liveSt);
  }
  if (bridgeReticleEl && !bridgeReticleEl.hidden && reticleTargetEl) {
    const aim = scene.getAimTarget();
    const tel = scene.getFlightTelemetry();
    bridgeReticleEl.classList.toggle('is-locked', Boolean(aim || tel?.autopilotActive));
    if (tel?.autopilotActive) {
      reticleTargetEl.textContent = `自动巡航 · ${tel.autopilotTargetName} (${Math.round((tel.autopilotDistance || 0) * 10)} km)`;
    } else {
      reticleTargetEl.textContent = aim ? `锁定 · ${aim.name} (${Math.round(aim.dist * 10)} km)` : '自由空域 · 左键操舵 / 右键环顾';
    }
    if (reticleFlightEl && tel) {
      const regimeLabel = tel.cruiseRegime === 'precision' ? '微操' : (tel.cruiseRegime === 'orbital' ? '轨道' : '亚光速');
      const altKm = scene.ringDive?.active
        ? Math.max(0, Math.round((1390 - (scene.ringDive.r ?? 1390)) * 10))
        : Math.round((tel.nearestClearance ?? 0) * 10);
      reticleFlightEl.textContent = `${scene.flightSpeed.toFixed(1)} u/s · ${tel.adaptiveScale.toFixed(1)}× ${regimeLabel} · 净空 ${altKm} km`;
    }
  }
  if (cinematicDiveHudEl) {
    const cinematic = scene.ringDive?.active || scene.wonderDive?.active || liveSt?.intraWarp?.active;
    const approach = !cinematic && scene.cameraMode !== 'scenic' && liveSt?.portApproach;
    if (liveSt?.activeDiveActive && scene.cameraMode !== 'scenic') showDiveControls(liveSt);
    else if (approach) showPortApproach(approach);
    else {
      cinematicDiveHudEl.disabled = true;
      if (!cinematic) cinematicDiveHudEl.hidden = true;
    }
  }
  requestAnimationFrame(loop);
}
// A deep link should render its own system on the first frame. No query keeps the opening.
if (initialSystemId) {
  const params = startParams;
  const passId = params.get('pass');
  if (initialSystemId === HOMEPORT_SYSTEM && !passId && params.get('arrival') === 'homeport') {
    // The optional test flight prioritizes cadence, including on software
    // WebGL. Keep the original defaults everywhere outside this deep link.
    scene.setQualityMode(params.get('quality') === 'high' ? 'high' : 'perf');
    enterHomeportArrival();
  } else {
    if (initialSystemId === HOMEPORT_SYSTEM) scene.skipOpening();
    scene.setCameraMode('system', { reveal: true });
    if (params.get('join')==='atlas') session.join();
    else if (passId) skyPanel.launch(passId);
    else if (driftSector) voyageChart.drift(driftId);
    else if (initialSystemId===HOMEPORT_SYSTEM && params.get('approach')==='homeport-ring') {
      const status = document.getElementById('atlas-boot-status');
      if (status) status.textContent = '正在锁定母港巨环…';
      scene.setCameraMode('chase', {smoothFromCurrent:false});
      scene.warpToWonder('homeport-ring',{fromRingChart:true});
    }
    else if (params.get('journey') === '1' && initialSystemId !== HOMEPORT_SYSTEM) {
      scene.startWonderDive('journey');
    }
    else if (params.has('approach') && STAR_SYSTEMS.find(s=>s.id===initialSystemId)?.wonders.some(w=>w.id===params.get('approach'))) {
      scene.warpToWonder(params.get('approach'));
    }
    else if (params.has('expedition')) voyageChart.open('routes',params.get('expedition'));

  }
}
if (chartTarget) navigation.openTarget(chartTarget);
if (session.status().active) {
  document.getElementById('atlas-boot-veil')?.classList.add('is-done');
}
loop();

window.__ATLAS_EXPLORE__ = {
  getSessionStatus: session.status,
  getSaveSummary: () => ({ ...buildUnifiedSaveSummary(ledger), migration: { ...migration } }),
  getStatus: () => scene.getStatus(),
  setShipCloseInspect: (enabled, opts) => scene.setShipCloseInspect?.(enabled, opts) ?? false,
  toggleShipCloseInspect: (preset) => scene.toggleShipCloseInspect?.(preset) ?? false,
  cycleRingRailTimeOfDay: () => scene.cycleRingRailTimeOfDay?.() ?? null,
  setRingRailTimeOfDay: (id) => scene.setRingRailTimeOfDay?.(id) ?? null,
  focusRingRailLandmark: () => scene.focusRingRailLandmark?.() ?? null,
  capturePostcard: () => captureSightseeingPostcard(),
  getSightseeingStats: () => ({ ...sightseeingArchive.getStats(), photoCount: sightseeingArchive.getPhotos().length }),
  openSightseeingAlbum: (open) => setSightseeingAlbumOpen(Boolean(open)),
  startAutoTour,
  stopAutoTour: () => { autoTourScheduler.stop(); scene.stopWonderDive?.(); },
  getAutoTourState: () => autoTourScheduler.getState(),
  skipOpening: () => scene.skipOpening?.(),
  replayOpening: () => scene.replayOpening?.(),
  seekOpening: (seconds) => scene.seekOpening?.(seconds),
  scan: () => doScan(),
  warpTo: (id) => scene.startWarp(id),
  warpToWonder: (id, opts) => scene.warpToWonder?.(id, opts) ?? false,
  getIntraWarpTargets: () => scene.getIntraWarpTargets?.() ?? [],
  startVoyagerTour: (opts) => scene.startVoyagerGrandTour?.(opts) ?? false,
  stopVoyagerTour: () => scene.stopVoyagerGrandTour?.() ?? false,
  skipVoyagerLeg: () => scene.skipVoyagerLeg?.() ?? false,
  getVoyagerTourState: () => scene.getVoyagerTourState?.() ?? null,
  openInteractiveStarMap: () => scene.openInteractiveStarMap?.() ?? false,
  openWarpConfirm: (id, opts) => scene.openWarpConfirm?.(id, opts) ?? false,
  startCinematicWarp: (id) => scene.startCinematicWarp?.(id) ?? false,
  getWarpCinemaState: () => scene.getWarpCinemaState?.() ?? null,
  cycleCamera: () => scene.cycleCameraMode(),
  setCameraMode: (mode) => scene.setCameraMode(mode),
  setWeaponMode: (mode) => scene.setWeaponMode(mode),
  fireWeapon: () => fireActiveWeapon(),
  repairPlanets: () => scene.repairPlanets(),
  getAimTarget: () => scene.getAimTarget(),
  focusColonyDistrict: (id, opts) => scene.focusColonyDistrict(id, opts),
  getColonyDistricts: () => scene.colonyDistricts.map((d) => ({ id: d.id, name: d.name, kind: d.kind })),
  setImpulse: (lv) => scene.setImpulse(lv),
  setTimeScale: (sc) => scene.setTimeScale(sc),
  toggleDeepSpace: (f) => scene.toggleDeepSpace(f),
  focusDeepSpace: (id) => scene.focusDeepSpace(id),
  exitTelescope: () => scene.exitTelescope(),
  setQuality: (mode) => scene.setQualityMode(mode),
  getTwinTransitProbe: () => getTwinTransitProbe(THREE,scene),
  getOuterShapeProbe: () => getOuterShapeProbe(THREE,scene),
  getUmbraRingProbe: () => getUmbraRingProbe(scene),
  getImperialBeltSurveyProbe: () => getBeltSurveyProbe(THREE,scene),
  getParallaxProbe: () => {
    const proj = (v) => {
      const p = v.clone().project(scene.camera);
      return { x: Number(((p.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)), y: Number(((-p.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)) };
    };
    const ship = proj(scene.shipGroup.position);
    const depth = -scene.shipGroup.position.clone().applyMatrix4(scene.camera.matrixWorldInverse).z;
    const stItem = scene.wonderMeshes.find((w) => w.spec.isStation);
    const plItem = scene.wonderMeshes.find((w) => w.spec.planetType === 'ecumenopolis');
    const station = stItem ? proj(stItem.mesh.position) : null;
    const planetLimb = plItem ? proj(plItem.mesh.position.clone().add(new THREE.Vector3(-(plItem.spec.radius || 0), 0, 0))) : null;
    const field=scene.flypast;
    return { ship, station, planetLimb, depth, fov: scene.camera.fov, shipVisible: scene.shipGroup.visible,
      passField:field?.root.visible ? { kind:field.kind,objects:field.visible,passes:field.passes,segments:field.segments } : null };
  },
  getTrafficProbe: () => scene.getTrafficProbe?.() ?? null,
  pickAtScreen: (x, y) => scene.pickAtScreen?.(x, y) ?? null,
  focusWonder: (id) => scene.focusWonder?.(id) ?? false,
  setColonyShot: (shot, opts) => scene.setColonyShot?.(shot, opts) ?? false,
  setCameraOrbit: (yawOffset = 0, pitch = 0.16, dist = 16.5, focus = false) => {
    scene.camYawOffset = yawOffset;
    scene.camPitch = pitch;
    scene.camDist = dist;
    scene.setFocusMode(focus);
  },
  flyCloseTo: (wonderIndex = 0) => {
    const w = scene.wonderMeshes[wonderIndex];
    if (!w) return false;
    scene.undockState.active = false;
    scene.sysIntro.active = false;
    if (scene.cameraMode !== 'cruise') scene.setCameraMode('cruise');
    const p = w.mesh.position;
    const r = w.spec.radius || 12;
    const standOff = w.spec.isStation ? 48 : (w.spec.isElysanthem ? 142 : r + 48);
    const dirToShip = new THREE.Vector3(0 - p.x, 0 - p.y, 22 - p.z).normalize();
    scene.shipPos.set(p.x + dirToShip.x * standOff, p.y + (w.spec.isStation ? 10 : r * 0.42), p.z + dirToShip.z * standOff);
    scene.shipYaw = Math.atan2(scene.shipPos.x - p.x, scene.shipPos.z - p.z);
    scene.camYawOffset = 0;
    scene.camPitch = 0.16;
    scene.camDist = 16.5;
    scene.setFocusMode(true);
    scene.setImpulse(0);
    return true;
  },
  toggleRingEntryView: (f) => scene.toggleRingEntryView(f),
  startRingDive: (m) => scene.startRingDive(m),
  stopRingDive: () => scene.stopRingDive(),
  seekRingDive: (m, u) => scene.seekRingDive(m, u),
  cycleRingDiveMode: () => scene.cycleRingDiveMode(),
  startRingRailTour: (opts) => scene.startRingRailTour?.(opts),
  stopRingRailTour: () => scene.stopRingRailTour?.(),
  cycleRingRailRoute: () => scene.cycleRingRailRoute?.(),
  setRingRailRoute: (routeId) => scene.setRingRailRoute?.(routeId),
  toggleRingRailCraft: () => scene.toggleRingRailCraft?.(),
  setRingRailCraft: (mode) => scene.setRingRailCraft?.(mode),
  cycleRingRailView: () => scene.cycleRingRailView?.(),
  setRingRailSpeed: (mul) => scene.setRingRailSpeed?.(mul),
  toggleRingRailPause: () => scene.toggleRingRailPause?.(),
  jumpNextRingRailLandmark: () => scene.jumpNextRingRailLandmark?.(),
  startWonderDive: (m) => scene.startWonderDive(m),
  startBodyShowcase: (id) => scene.startBodyShowcase(id),
  getExplorationCatalog: () => scene.getExplorationCatalog(),
  stopWonderDive: () => scene.stopWonderDive(),
  seekWonderDive: (sysId, mode, u) => scene.seekWonderDive(sysId, mode, u),
  triggerResonanceBeacon: (id) => scene.triggerResonanceBeacon(id),
  getArchiveSummary: () => scene.archiveStore?.getSummary() ?? null,
  getStargateAlignment: () => scene.stargateAlignment ?? null,
  enterOrbit: (bodyId, opts) => scene.enterOrbit(bodyId, opts),
  launchFromPlanet: (bodyId) => scene.launchFromPlanet(bodyId),
  startEscapeBurn: (targetId) => scene.startEscapeBurn(targetId),
  triggerGravitySlingshot: () => scene.triggerGravitySlingshot(),
  triggerMetricSurf: () => scene.triggerMetricSurf(),
  disengageOrbit: () => scene.disengageOrbit(),
  setSpacetimeGridMode: (mode) => scene.setSpacetimeGridMode(mode),
  getOrbitalTelemetry: () => scene.getOrbitalTelemetry(),
  startRingHighToLowDive: () => scene.startRingHighToLowDive(),
  stopRingHighToLowDive: () => scene.stopRingHighToLowDive(),
  seekRingHighToLowDive: (u) => scene.seekRingHighToLowDive(u),
  zoomScenic: (deltaY) => { scene.handleWheel(deltaY); return Number((scene.scenicDist || 4.6).toFixed(2)); },
  dragScenic: (dx, dy) => { scene.handleOrbitDrag(dx, dy); return { yaw: Number(scene.scenicYaw.toFixed(3)), pitch: Number(scene.scenicPitch.toFixed(3)) }; },
  enterRingCinematicEntry: () => scene.enterRingCinematicEntry(),
  warpToHomeportInterior: () => scene.warpToHomeportInterior(),
  getRingEntryProbe: () => {
    const p = scene.quasicrystalCoreParts || {};
    return {
      ringCount: scene.starshipRibbons ? scene.starshipRibbons.length : 0,
      ribbonProfiles: scene.ribbonThicknessMeshes?.map((mesh) =>
        mesh.morphTargetInfluences[mesh.morphTargetDictionary.WideRibbon]).filter(Number.isFinite) ?? [],
      ribbonWeights: scene.ribbonThicknessMeshes?.map((mesh) =>
        mesh.morphTargetInfluences[mesh.morphTargetDictionary.ThickerSection]) ?? [],
      ribbonColor: scene.starshipRibbonMats?.[0]?.color.getHexString(),
      ribbonSpeed: scene.ribbonSpeed ?? 1.5,
      ribbonPattern: scene.ribbonPatternUniform?.value ?? 0,
      ringRotX: scene.starshipRingPivot?.rotation.x ?? null,
      ringRotZ: scene.starshipRingPivot?.rotation.z ?? null,
      crystalOpacity: p.crystal?.material.opacity,
      crystalColor: p.crystal?.material.color.getHexString(),
      coreOuterVisible: p.outer?.visible,
      coreGimbalVisible: p.gimbalA?.visible,
      coreTraceryVisible: p.tracery?.visible,
      corePearlVisible: p.pearlStar?.visible,
      coreSculptedVisible: p.sculptedStar?.visible,
      coreFiligreeVisible: p.filigreeStar?.visible,
      coreDiamondVisible: p.diamondStar?.visible,
      coreRefractiveVisible: p.refractiveStar?.visible,
      ribbonSculpted: scene.ribbonThicknessMeshes?.map((mesh) =>
        mesh.morphTargetInfluences[mesh.morphTargetDictionary.SculptedRibbon]).filter(Number.isFinite) ?? [],
      coreLatticeLayers: [p.mid?.visible, p.inner?.visible],
      ringRotY: scene.starshipRingPivot ? Number(scene.starshipRingPivot.rotation.y.toFixed(4)) : null,
      coreOuterY: p.outer ? Number(p.outer.rotation.y.toFixed(4)) : null,
      coreMidY: p.mid ? Number(p.mid.rotation.y.toFixed(4)) : null,
      coreInnerX: p.inner ? Number(p.inner.rotation.x.toFixed(4)) : null,
      coreRaysZ: p.rays ? Number(p.rays.rotation.z.toFixed(4)) : null,
      fov: Number(scene.camera.fov.toFixed(1)),
      ringEntryAssist: scene.ringEntryAssist,
      ringEntryBlend: Number((scene.ringEntryBlend || 0).toFixed(2)),
      ringEntryInAir: Boolean(scene.ringEntryInAir),
    };
  },
  approachWonder: (id) => scene.approachWonder(id),
  stopApproach: () => scene.stopApproach(),
  getFlightTelemetry: () => scene.getFlightTelemetry(),
  getFlightVector: () => ({ position: scene.shipPos.toArray(), velocity: scene.flightVelocity.toArray() }),
  getBridgeMetrics: () => scene.getBridgeMetrics(),
  getCelestialAssetReport: () => scene.celestialAssetReport,
  toggleLandingShuttle: () => scene.toggleLandingShuttle(),
  loadSystemImmediate: (id) => { scene.loadSystem(id); return scene.getStatus(); },
  stepFlightForTest: (frames = 60, fakeInput = {}) => {
    for (let i = 0; i < frames; i += 1) {
      scene.advanceFlight(1 / 60, fakeInput, {
        yaw: (fakeInput.yawLeft ? 1 : 0) - (fakeInput.yawRight ? 1 : 0),
        pitch: (fakeInput.pitchUp ? 1 : 0) - (fakeInput.pitchDown ? 1 : 0),
        roll: (fakeInput.rollRight ? 1 : 0) - (fakeInput.rollLeft ? 1 : 0),
        forward: (fakeInput.forward ? 1 : 0) - (fakeInput.back ? 1 : 0),
        right: (fakeInput.right ? 1 : 0) - (fakeInput.left ? 1 : 0),
        up: (fakeInput.up ? 1 : 0) - (fakeInput.down ? 1 : 0),
        braking: Boolean(fakeInput.brake),
      });
      scene.flightSpeed = scene.flightVelocity.length();
      scene.shipGroup.position.copy(scene.shipPos);
      scene.shipGroup.rotation.set(scene.shipPitch, scene.shipYaw, scene.shipRoll, 'YXZ');
    }
    return {
      speed: Number(scene.flightSpeed.toFixed(2)),
      telemetry: scene.getFlightTelemetry(),
      attitude: {
        yaw: Number(scene.shipYaw.toFixed(3)),
        pitch: Number(scene.shipPitch.toFixed(3)),
        roll: Number(scene.shipRoll.toFixed(3)),
      },
    };
  },
  placeShipInRingAir: () => {
    if (!scene.homeportRingRoot) return false;
    scene.homeportRingRoot.updateMatrixWorld(true);
    const wPos = new THREE.Vector3(1352, -10, -68).applyMatrix4(scene.homeportRingRoot.matrixWorld);
    scene.shipPos.copy(wPos);
    scene.shipGroup.position.copy(wPos);
    scene.ringEntryAssist = true;
    scene.ringEntryManualHold = 0;
    scene.ringEntryBlend = 1.0;
    scene.ringEntryCrossFlash = 0.72;
    scene.setImpulse(1);
    return true;
  },
};
