import {replacesAutomaticSky as orionStormIsActive} from '../celestial-observers/ori-icegiant/native.mjs';
import {drawHeldCloudFrame} from '../celestial-observers/ori-icegiant/hold.mjs';
import {renderHeldVela} from '../celestial-observers/vela-belt/hold.mjs';
import {drawHeldPackFrame} from '../celestial-observers/ori-ice/hold.mjs';
import { drawHeldWakeFrame } from '../celestial-observers/bet-hotjup/hold.mjs';
import {drawHeldCometFrame} from '../celestial-observers/bin-comet/hold.mjs';
import {drawHeldArrMoonFrame} from '../celestial-observers/arr-moon/hold.mjs';
import { drawHeldArcFrame } from '../celestial-observers/kep-icegiant/hold.mjs';
import {exact as isDarkDeposit, META as DARK_DEPOSIT_META} from '../celestial-observers/dys-ice/model.js';
import {buildDarkDeposit} from '../celestial-observers/dys-ice/globe.js';
import {exact as isCryoVeil, META as CRYO_VEIL_META, TAG as CRYO_VEIL_TAG} from '../celestial-observers/dys-gas-moon/model.js';
import {buildCryoVeil} from '../celestial-observers/dys-gas-moon/globe.js';
import {exact as isMesaLights} from '../celestial-observers/bin-desert/model.js';
import {makeMesa} from '../celestial-observers/bin-desert/globe.js';
import {exact as isUmbraRing, META as UMBRA_RING_META, TAG as UMBRA_RING_TAG} from '../celestial-observers/bh-gas/model.js';
import {buildUmbraRing} from '../celestial-observers/bh-gas/globe.js';
import {exact as isRiftLake} from '../celestial-observers/dys-lava/model.js';
import {buildRiftLake} from '../celestial-observers/dys-lava/globe.js';
import {exact as isCarinaRing, META as CARINA_RING_META, TAG as CARINA_RING_TAG} from '../celestial-observers/car-gas/model.js';
import {buildCarinaGas} from '../celestial-observers/car-gas/globe.js';
import {exact as isCarinaWedge} from '../celestial-observers/car-ice-moon/model.js';
import {buildCarinaWedge} from '../celestial-observers/car-ice-moon/globe.js';
import {exact as isOlympusTerraces} from '../celestial-observers/imp-gas-moon/model.js';
import {buildOlympusMoon} from '../celestial-observers/imp-gas-moon/globe.js';
import { frostBraidGLSL, hullLightGLSL } from '../scene/frost-inlay.js';
import { createOuterMaterial, resolveOuterSurface } from '../scene/outer-worlds.js';
import { createWorldMaterial, resolveWorldSurface } from '../scene/exoplanet-surfaces.js';
import { createMilkyWayDisk } from '../scene.js';
import { buildStarCatalog } from '../star-catalog.js';
import { createElysanthemGatePortalMaterial } from './stargate-portal-shader.js';
import { createCenaTelescopeMaterial } from './cena-telescope.js';
import { createQuintetTelescopeMaterial } from './quintet-telescope.js';
import { createStellarSphereMaterial } from '../scene/extreme-wonders.js';
import { harbourHalfWidth, harbourPoint, harbourScale, pierAngles } from './harbour.js';
import * as THREE from 'three';
import { createShipWarpEffects } from '../scene/ship-warp-effects.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createOrbitalSpaceEnv,
  createFresnelGlazingMaterial,
  installPortLights,
  buildPortCityBatches,
} from './orbital-port-city.js';
import { createRefractiveStarCore } from './refractive-star-core.js';
import { createDiamondStarCore } from './diamond-star-core.js';
import { createFiligreeStarCore } from './filigree-star-core.js';
import { StarshipInteriorBridge } from './starship-interior-bridge.js';
import { FlightController } from './flight-controller.js';
import { advancePass, endPass, passCamera, passScale, planPass, pointShip, updateSkyLayer, releaseDormantHomeportAurora } from './sky-navigation.js';
import { updateDrift, driftStatus } from './free-drift.js';
import { echoHeading } from './echo-bearing.js';
import { skyFamily } from './sky-pass.js';
import { resumePass } from './pass-resume.js';
import { getStoredGpuPowerPreference } from '../utils/gpu-preference.js';
import {
  DIVE_MODES,
  getSystemDefaultDive,
  listSystemDiveModes,
  captureWonderDiveLaunch,
  sampleWonderDive,
  getBodyShowcaseMeta,
  sampleBodyShowcase,
} from './cinematic-dives.js';
import { createWonderJourney, journeySubject } from './wonder-journey.js';
import { advanceRibbons } from '../scene/ribbon-drive.js';
import {
  approachDistance, arrivalDistance, BRAKE_EXPONENT, OPEN_APPROACH, RING_APPROACH, STREAK_SECONDS, WarpFraming,
} from './warp-framing.js';
import { advanceWarpDust, createWarpDust, stellarDrive } from '../scene/warp-dust.js';
import { createRibbonFlow } from '../scene/ribbon-flow.js';
import { applySignature, createSignatureUniforms, warpSignature } from '../scene/warp-signatures.js';
import { sectorShot } from '../scene/arrival-shots.js';
import { ArrivalPilot } from '../scene/arrival-pilot.js';
import { followLimb, frameLimb, skimArrivalBody } from './arrival-clearance.js';
import { FlightLens } from '../scene/flight-lens.js';
import { FlypastField } from '../scene/flypast-field.js';
import { DESCENT_SECONDS, RING_FLIGHT_SECONDS, lowPass } from './ring-flyby.js';
import { createWarpExitRing, advanceExitRing } from '../scene/warp-exit-ring.js';
import { systemView, SYSTEM_REVEAL_SECONDS } from '../scene/system-views.js';
import { createElysanthemDysonArray } from './dyson-array-elysanthem.js';
import { applyPearlShellDetail } from './pearl-shell.js';
import { createInnerWarpBeacon } from './elysanthem-transit.js';
import { createShuttleFallback, finishServiceModel, portMaterial } from './elysanthem-design.js';
import { createHomeportVisit } from './homeport-visit.js';
import { createBrowserRainArchive } from './h02-archive.js';
import { ARRIVAL_SECONDS, HOMEPORT_BERTH, HOMEPORT_SYSTEM, arrivalStage, createHomeportApproach } from './homeport-approach.js';
import { WarpCosmosField } from './warp-cosmos.js';
import {
  attachExploreCelestialPhenomena,
  applyMathematicalMoonRelief,
  getCelestialPhenomenonTag,
  getExplorationCategory,
} from './celestial-phenomena.js';
import { RESONANCE_BEACON_SPECS, buildHomeportResonanceBeacons, ExploreArchiveStore } from './resonance-beacons.js';
import { ORBITAL_STATES, STATE_LABELS, OrbitalMechanicsController } from './orbital-mechanics.js';
import { SpacetimeGridVisual } from './spacetime-grid.js';
import {
  createDynamicCloudShell,
  createAtmosphereLimbShell,
  createPolarAuroraShell,
  getAnimatedPlanetUniformsPatch,
} from './planetary-atmosphere.js';
import { createHarmonicInnerWallMaterial, prepareRingTerrain } from './ring-biosphere-layout.js';
import { buildSpaceportTraffic } from './spaceport-traffic.js';
import { VoyagerGrandTour, WarpCoordinateModal } from './voyager-grand-tour.js';
import { RingRailTourController } from './ring-rail-tour.js';
import { buildRingWondersPhenomena } from './ring-wonders-phenomena.js';

let _sharedGltfLoader = null;
function getSharedGLTFLoader() {
  if (_sharedGltfLoader) return _sharedGltfLoader;
  const manager = new THREE.LoadingManager();
  const inlineDraco = typeof window !== 'undefined' ? window.__ATLAS_DRACO_DECODER__ : null;
  if (inlineDraco) {
    manager.setURLModifier((url) => {
      if (url.endsWith('draco_wasm_wrapper.js')) return inlineDraco.wrapperUrl;
      if (url.endsWith('draco_decoder.wasm')) return inlineDraco.wasmUrl;
      return url;
    });
  }
  const dracoLoader = new DRACOLoader(manager);
  dracoLoader.setDecoderPath(inlineDraco ? 'draco-inline/' : './node_modules/three/examples/jsm/libs/draco/gltf/');
  const gltfLoader = new GLTFLoader(manager);
  gltfLoader.setDRACOLoader(dracoLoader);
  _sharedGltfLoader = gltfLoader;
  return _sharedGltfLoader;
}

import { STAR_SYSTEMS } from './explore-systems-catalog.js';
import { LMC_TELESCOPE_PROFILE, createLmcTelescopeMaterial } from './lmc-telescope.js';
import { create3C273TelescopeMaterial } from './3c273-telescope.js';
import { createCartwheelTelescopeMaterial } from './cartwheel-telescope.js';
import { createM51TelescopeMaterial } from './m51-telescope.js';
import { createM31TelescopeMaterial } from './m31-telescope.js';
import { createM104TelescopeMaterial } from './m104-telescope.js';
import { createM33TelescopeMaterial } from './m33-telescope.js';
import { createM87TelescopeMaterial } from './m87-telescope.js';
import { exact as isImperialBelt, PHENOMENON as IMPERIAL_BELT_TAG } from '../celestial-observers/imp-belt/model.js';
import { exact as isOuterShape, PHENOMENON as OUTER_SHAPE_TAG, META as OUTER_SHAPE_META } from '../celestial-observers/bh-outer-belt/model.js';
import { exact as isTwinTransit, PHENOMENON as TWIN_TRANSIT_TAG, META as TWIN_TRANSIT_META } from '../celestial-observers/bin-belt/model.js';
import { exact as isDustFan, PHENOMENON as DUST_FAN_TAG, META as DUST_FAN_META } from '../celestial-observers/dys-belt/model.js';
import { attachDustFan } from '../celestial-observers/dys-belt/art.js';
import { attachTwinTransit } from '../celestial-observers/bin-belt/art.js';
import { attachOuterShape } from '../celestial-observers/bh-outer-belt/art.js';
import { attachBeltSurvey } from '../celestial-observers/imp-belt/art.js';
import { exact as isAshIsland, META as ASH_ISLAND_META, TAG as ASH_ISLAND_TAG } from '../celestial-observers/bin-lava/model.js';
import { buildAshIsland } from '../celestial-observers/bin-lava/globe.js';
import { exact as isHephaistos } from '../celestial-observers/imp-inner-lava/model.js';
import { buildLava as buildHephaistos } from '../celestial-observers/imp-inner-lava/globe.js';
import {exact as isIronBasin,META as IRON_BASIN_META,GUIDE_KIND as IRON_GUIDE_KIND,GUIDE_PHENOMENON as IRON_GUIDE_PHENOMENON} from '../celestial-observers/car-desert-far/model.mjs';
import {buildIronBasin} from '../celestial-observers/car-desert-far/globe.mjs';
import { exact as isRedSand,META as RED_SAND_META,GUIDE_KIND as RED_SAND_KIND,GUIDE_PHENOMENON as RED_SAND_PHENOMENON } from '../celestial-observers/imp-desert/model.mjs';
import { buildRedSand } from '../celestial-observers/imp-desert/globe.mjs';
import { exact as isOlympus, META as OLYMPUS_META, OBLATE as OLYMPUS_OBLATE } from '../celestial-observers/imp-gas/model.js';
import { createOlympusGlobeMaterial } from '../celestial-observers/imp-gas/globe.js';
import { exact as isDysonComet, META as DYSON_COMET_META } from '../celestial-observers/dys-comet/model.js';
import { buildDysonComet } from '../celestial-observers/dys-comet/globe.js';
import { exact as isPilgrimComet, META as PILGRIM_COMET_META } from '../celestial-observers/imp-comet/model.js';
import { exact as isPaleMoon, META as PALE_MOON_META } from '../celestial-observers/imp-moon/model.js';
import { exact as isFrostRebound, META as FROST_REBOUND_META, TAG as FROST_REBOUND_TAG } from '../celestial-observers/dys-moon/model.js';
import { buildFrostRebound } from '../celestial-observers/dys-moon/globe.js';
import { exact as isHeliosSpokes, META as HELIOS_META, TAG as HELIOS_TAG } from '../celestial-observers/dys-gas/model.js';
import { buildHeliosSpokes } from '../celestial-observers/dys-gas/globe.js';
import { exact as isSlideRunout, META as RUNOUT_META, TAG as RUNOUT_TAG } from '../celestial-observers/dys-desert/model.js';
import { buildSlideRunout } from '../celestial-observers/dys-desert/globe.js';
import { exact as isMareBreach, META as MARE_BREACH_META } from '../celestial-observers/bin-moon/model.js';
import { buildMareBreach } from '../celestial-observers/bin-moon/globe.js';
import { exact as isTidalOffset, META as TIDAL_OFFSET_META } from '../celestial-observers/bh-moon/model.js';
import { buildTidalOffset } from '../celestial-observers/bh-moon/globe.js';
import { exact as isCassiniAsh, META as CASSINI_ASH_META } from '../celestial-observers/car-rock-moon/model.js';
import { buildCassiniAsh } from '../celestial-observers/car-rock-moon/globe.js';
import { buildPaleMoon } from '../celestial-observers/imp-moon/globe.js';
import { buildComet as buildPilgrimComet } from '../celestial-observers/imp-comet/globe.js';
import { exact as isOuterAzure, META as OUTER_AZURE_META } from '../celestial-observers/imp-icegiant/model.js';
import { buildAzure } from '../celestial-observers/imp-icegiant/globe.js';
import { exact as isBinaryFront, META as FRONT_META, TAG as FRONT_TAG } from '../celestial-observers/bin-toxic/model.js';
import { buildBinaryFront } from '../celestial-observers/bin-toxic/globe.js';
import { exact as isAmberClouds,META as AMBER_CLOUD_META,TAG as AMBER_CLOUD_TAG } from '../celestial-observers/bh-toxic-far/model.js';
import { buildAmber } from '../celestial-observers/bh-toxic-far/globe.js';
import { exact as isCloudRelief, META as CLOUD_RELIEF_META, TAG as CLOUD_RELIEF_TAG } from '../celestial-observers/dys-icegiant/model.js';
import { buildCloudRelief } from '../celestial-observers/dys-icegiant/globe.js';
import { exact as isCarinaPolar, META as CARINA_POLAR_META } from '../celestial-observers/car-icegiant/model.js';
import { buildCarinaPolar } from '../celestial-observers/car-icegiant/globe.js';

export { STAR_SYSTEMS };

export function createCygnusBridgeCurve(starPos) {
  const bluePos = starPos.clone().add(new THREE.Vector3(142, -16, 48));
  const redPos = starPos.clone().add(new THREE.Vector3(-186, 26, -62));
  const impactPt = bluePos.clone().add(new THREE.Vector3(-126, 12, -26));
  const source = redPos.clone().lerp(bluePos, 0.34);
  // 以盘面热斑而非蓝星中心为终点拉出弧顶，避免流束穿入蓝星再折返。
  const crest = source.clone().lerp(impactPt, 0.5).add(new THREE.Vector3(0, 46, 34));
  return { bluePos, redPos, impactPt, curve: new THREE.QuadraticBezierCurve3(source, crest, impactPt) };
}

export class ExploreScene {
  constructor(canvas, { renderer, ledger, initialSystemId, starshipUrl = null, shuttleUrl = null, stationUrl = null, stargateUrl = null, frigateUrl = null, colonyFleetUrl = null, outpostUrl = null, colonyComplexUrl = null, elysanthemUrl = null, onStateChange = null } = {}) {
    this.canvas = canvas;
    this.starshipUrl = starshipUrl;
    this.carrierPending = Boolean(starshipUrl);
    this.shuttleUrl = shuttleUrl;
    this.stationUrl = stationUrl;
    this.stargateUrl = stargateUrl;
    this.frigateUrl = frigateUrl;
    this.colonyFleetUrl = colonyFleetUrl;
    this.outpostUrl = outpostUrl;
    this.colonyComplexUrl = colonyComplexUrl;
    this.elysanthemUrl = elysanthemUrl;
    this.onStateChange = onStateChange;

    this.renderer = renderer ?? new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: getStoredGpuPowerPreference() });
    this._webglContextLost = false;
    this._diveExitTransition = null;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this._webglContextLost = true;
      releaseDormantHomeportAurora(this);
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      this._webglContextLost = false;
      this.resize();
    }, false);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000103);

    // Camera modes: 'chase' (fixed third-person behind ship), 'cruise' (offset cinematic), 'bridge', 'flyby', 'system', 'galaxy', 'scenic'
    this.cameraMode = 'chase';
    this.chaseDist = 19.5;
    this.flightLens = new FlightLens();
    this.lensMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.chaseLookYaw = 0;
    this.chaseLookPitch = 0;
    this._chaseLookIdle = 0;
    this._scaleGateTicks = 0;
    this._scaleGateDir = null;
    this._scaleGateTarget = null;
    this._scaleGateLastMs = 0;
    this.scaleGateHint = null;
    this.scenicDist = 6.8;
    this.scenicYaw = -0.48;
    this.scenicPitch = 1.49;
    this.scenicAutoPhase = 0;
    this.intraWarp = null;
    this.shipCloseInspect = false;
    this.closeInspectPreset = 'ribbon';
    this.closeInspectDist = 1.55;
    this.closeInspectYaw = 0.52;
    this.closeInspectPitch = 0.24;
    this._ringMegaKeyLight = null;
    this._ringMegaBounceLight = null;
    this._ringMegaWarmRim = null;
    this._ringTodColorTmp = new THREE.Color();
    this.qualityMode = (window.innerWidth <= 720) ? 'perf' : 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualityMode === 'perf' ? 1.0 : 1.5));

    this.baseFov = 40;
    this.focusMode = false;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, window.innerWidth / window.innerHeight, 0.35, 55000);
    this.clock = new THREE.Clock();

    // 严格线性 HDR 管线：RenderPass -> 半分辨率 UnrealBloomPass（杜绝显存尖峰与大黑块）-> OutputPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(window.innerWidth * 0.5)),
        Math.max(1, Math.floor(window.innerHeight * 0.5)),
      ),
      0.24, // 电影级柔和辉光，点亮准晶星核、金丝电路与珍珠金边
      0.42, // 柔顺光晕半径，避免发白过曝
      1.15, // 精准 HDR 阈值，仅高光/星芒与万家灯火触发泛光
    );
    this.composer.addPass(this.bloomPass);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 旗舰与轨道殖民地交通体系
    this.shipGroup = new THREE.Group();
    this.shipScale = 0.46;
    this.hullLight = {
      ...createSignatureUniforms(),
      uHullStar: {value:new THREE.Vector3(-.7,.6,.38).normalize()},
      uHullDrive: {value:0}, uHullTime: {value:0},
      uRibbonPulse: {value:new THREE.Vector2()},
    };
    this.shipGroup.scale.setScalar(this.shipScale);
    this.backWasHeld = false;
    this.keyboardYawRate = 0;
    this.keyboardPitchRate = 0;
    this.keyboardRollRate = 0;
    this.brakeUntilBackRelease = false;
    this.escortShips = [];
    this.colonyFleetTemplates = null;
    this.patrolTemplate = null;
    this.colonyStationSpinGroup = null;
    this.trafficGroup = null;
    this.trafficAgents = [];
    this.trafficTime = 0;
    this.spaceportTraffic = null;
    this.ringRailTour = new RingRailTourController(THREE);
    this.voyagerTour = new VoyagerGrandTour(THREE).attach(this.scene);
    this.warpCinema = new WarpCoordinateModal();
    this.ringWondersPhenomena = null;
    this.ringAirMotes = null;
    this.systemDetailNodes = [];
    this.starfieldOpacityUniform = { value: 1.0 };
    this._spaceportAnchor = new THREE.Vector3(-12, 5, -152);
    this.colonyShotOverride = null;
    const gateOrigin = new THREE.Vector3(120, 42, 165);
    const transitHub = new THREE.Vector3(-12, 5, -152);
    const gateFwd = transitHub.clone().sub(gateOrigin).normalize();
    const gateRight = new THREE.Vector3().crossVectors(gateFwd, new THREE.Vector3(0, 1, 0)).normalize();
    const gateUp = new THREE.Vector3().crossVectors(gateRight, gateFwd).normalize();
    this.undockState = {
      active: false,
      t: 0,
      dur: 11.5,
      stage: null,
      berthOrigin: gateOrigin.clone(),
      berthFwd: gateFwd.clone(),
      berthRight: gateRight.clone(),
      berthUp: gateUp.clone(),
      gateOrigin,
      transitHub,
      gateFwd,
      gateRight,
      gateUp,
      endPos: gateOrigin.clone().addScaledVector(gateFwd, 124.0),
      endYaw: Math.atan2(-gateFwd.x, -gateFwd.z),
      endPitch: Math.asin(THREE.MathUtils.clamp(gateFwd.y, -0.5, 0.5)),
    };
    this.exhaustMotes = null;
    this.exhaustMoteData = [];
    this.parallaxDust = null;
    this.parallaxDustBase = null;
    this.shipPos = new THREE.Vector3(0, 0, 22);
    this.shipYaw = 0;
    this.shipPitch = 0;
    this.flightEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.flightAttitude = new THREE.Quaternion();
    this.flightVelocity = new THREE.Vector3();
    this.chaseStep = new THREE.Vector3();
    this.flightRemainder = 0;
    this.previousFlightPos = new THREE.Vector3();
    this.flightRenderOffset = new THREE.Vector3();
    this.worldUp = new THREE.Vector3(0, 1, 0);
    this.shipForward = new THREE.Vector3(0, 0, -1);
    this.flightSpeed = 0;
    this.dockedAtPort = false;
    this.shipRoll = 0;
    this.shipManualRoll = 0;
    this.impulseLevel = 0;
    this.impulseSpeeds = [0, 8, 18, 34];
    this.flightController = new FlightController({ baseImpulseSpeeds: this.impulseSpeeds });
    this.lastFlightResult = null;
    this.interiorBridge = null;
    this.orbitalController = new OrbitalMechanicsController();
    this.spacetimeGrid = new SpacetimeGridVisual(THREE);
    this.scene.add(this.spacetimeGrid.group);
    this.lastOrbitalTelemetry = null;
    this.onOrbitalEvent = null;
    this._orbitalThrustBoost = 0;
    this.planetAtmoUpdaters = [];
    this.planetAtmoDisposables = [];
    this.harmonicInnerWall = null;
    this.ringBearingMeshes = [];
    this.ringLodState = { tier: 'micro', camDist: 0, mesoVisible: true, microVisible: true, bearingVisible: true, bearingOpacity: 0.24 };
    this.celestialAssetReport = {
      atlasStation: { loaded: false, meshes: 0, hasTwinArcs: false },
      ancientStargate: { loaded: false, meshes: 0, hasInnerGoldRing: false, hasOuterGoldRing: false },
      researchOutpost: { loaded: false, meshes: 0 },
      colonyFleet: { loaded: false, meshes: 0, parts: [] },
      escortFrigate: { loaded: false, meshes: 0 },
      elysanthemShuttle: { loaded: false, meshes: 0, hasOuterRing: false },
    };

    this.camYawOffset = 0;
    this.camPitch = 0.16;
    this.camDist = 16.5;
    this.flybyTime = 0;
    this.flybyManual = false;
    this._camLookTarget = new THREE.Vector3(0, 0.6, 14);

    // 靠近 6,000 km 母港巨环时的电影级「入环震撼视角」可开关选项
    this.ringEntryAssist = true;
    this.ringEntryBlend = 0;
    this.ringEntryManualHold = 0;
    this.ringEntryInAir = false;
    this.ringEntryCrossFlash = 0;
    this.ringEntryNotice = null;
    this._prevShipRingY = null;
    this.ringShieldUniforms = null;
    this.ringAirUniforms = null;
    this.starshipRingPivot = null;
    this.starshipRibbons = [];
    this.ringDive = { active: false, u: 0, dur: 28.0, paused: false };
    this.wonderDive = { active: false, systemId: null, mode: null, name: '', u: 0, dur: 17.0, paused: false, fov: 56 };

    this.warpState = 'idle';
    this.warpTimer = 0;
    this.warpTargetId = null;
    this.warpFrame = new WarpFraming();
    this.warpAnchor = null;
    this.warpOffset = new THREE.Vector3();

    this.scanTimer = 0;
    this.archiveStore = new ExploreArchiveStore(undefined, null, ledger);
    this.discoveredIds = new Set(this.archiveStore.getDiscoveredWonders());
    this.resonanceController = null;
    this.onResonanceTrigger = null;
    this.lastResonanceEvent = null;
    this.stargateAlignment = { gateRotXDeg: 90, portalRotXDeg: 0, ringSpinAxis: 'Y', portalRadius: 35.4, alignedCoplanar: true };
    this.shieldActive = false;
    this.shieldPulseTimer = 0;
    this.shieldMesh = null;
    this.phaserBeam = null;
    this.phaserTimer = 0;

    this.systemGroup = new THREE.Group();
    this.scene.add(this.systemGroup);
    this.scene.add(this.shipGroup);

    // 三尺度宏观漫游状态（星系全景 system + 银河系 galaxy）
    this.orbitGuideGroup = null;
    this.sysOrbitCenter = new THREE.Vector3(0, 0, -240);
    this.sysOrbitYaw = 0.36;
    this.sysOrbitPitch = 0.56;
    this.sysOrbitDist = 560;
    this.sysIntro = { active: false, t: 0, dur: 2.2, fromYaw: 0, fromPitch: 0.5, fromDist: 860, toYaw: 0, toPitch: 0.5, toDist: 700 };
    this.diveState = null;
    this.cruiseRigIndex = 0;
    this.cruiseSideBias = 2.6;
    this.galaxyGroup = new THREE.Group();
    this.galaxyRoutes = new THREE.Group();
    this.galaxyGroup.visible = false;
    this.galaxyNodes = [];
    this.galaxySpinGroup = null;
    this.galOrbitYaw = 0.42;
    this.galOrbitPitch = 0.62;
    this.galOrbitDist = 295;
    this.scene.add(this.galaxyGroup);

    // 真实开普勒轨道公转、时间流速、动态天文现象与可观测深空宇宙
    this.timeScale = 1;
    this.orbitBodies = [];
    this.lockedWonderId = null;
    this.meteorTracks = [];
    this.deepUniverseGroup = new THREE.Group();
    this.deepSpaceObjects = [];
    this.showDeepSpace = false;
    this.telescopeTarget = null;
    this.scene.add(this.deepUniverseGroup);

    this.currentSystemId = initialSystemId ?? STAR_SYSTEMS[0].id;
    this.wonderMeshes = [];
    this.animatedObjects = [];
    this.shuttleTracks = [];
    this.warpGlowMats = [];
    this.plumeUniforms = null;
    this.plumeMeshes = [];
    this.navStrobes = [];
    this.warpFlashTimer = 0;

    // 第 2 期：3D 真实舰桥内部第一人称视角 + 双武器星球轨道打击
    this.bridgeGroup = null;
    this.bridgeYawOffset = 0;
    this.bridgePitchOffset = 0.02;
    this.bridgeHoloSpin = null;
    this.bridgeConsoleUniforms = null;
    this.weaponMode = 'beam'; // 'beam' (高能轨道光束) | 'kinetic' (动能投射弹头)
    this.weaponEffectGroup = new THREE.Group();
    this.scene.add(this.weaponEffectGroup);
    this.orbitalBeams = [];
    this.kineticProjectiles = [];
    this.impactEffects = [];
    this.planetCraters = [];
    this.craterCount = 0;
    this.lastStrikeInfo = null;

    // 第 3 期：帝国核心巨型复合太空殖民地（6 大功能区 + 直连都市星太空电梯与往返轿厢）
    this.colonyDistricts = [];
    this.elevatorCars = [];
    this.colonyStationGroup = null;

    this.#setupLights();
    // The port supplies its own environment before the first draw. Avoid
    // generating and immediately discarding another full prefiltered map.
    if (this.currentSystemId !== 'imperial-core') this.#setupSpaceIBL();
    this.#setupHullAtlas();
    this.#setupDeepSpace();
    this.#setupDeepUniverse();
    this._galaxyMapReady = false;
    this.#setupAtmoDiveFx();
    const prepareDisk = () => {
      if (!this._galaxyMapReady) {
        this.#setupGalaxyMap();
        this._galaxyMapReady = true;
        this.#updateGalaxyCurrentHighlight();
      }
    };
    if (window.requestIdleCallback) window.requestIdleCallback(prepareDisk, { timeout: 2400 });
    else setTimeout(prepareDisk, 900);
    this.#setupShipTools();
    this.#setupBridgeInterior();
    this.#loadFleetAssets();
    this.loadSystem(this.currentSystemId);
    // A direct link can receive V before the carrier GLB has decoded.
    const launchFx = [
      this.warpCosmos.group, this.warpRift, this.warpBolts,
      this.warpBowShock, this.atmoDiveFx.group, this.parallaxDust, this.exhaustMotes,
    ];
    this.#primeShaders([...launchFx, this.hyperspaceTunnel, this.starfield, this.warpExitRing], false);
    // Even unlit shaders get distinct program keys for the port light count.
    if (this.currentSystemId === 'imperial-core') this.#primeShaders(launchFx, true);
    else this.#primeShaders(this.wonderMeshes.map(({ mesh }) => mesh.userData.rockInst).filter(Boolean), true);

    window.addEventListener('resize', () => this.resize());
  }

  #setupLights() {
    // True Hard Vacuum Two-Tone Film Lighting: Warm Amber Sun Key + Grazing Rim vs Deep Cold Planet Bounce
    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.03);
    this.scene.add(this.ambientLight);
    this.hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x060b14, 0.05);
    this.scene.add(this.hemiLight);

    this.sunKeyLight = new THREE.DirectionalLight(0xffdfb0, 2.05);
    this.sunKeyLight.position.set(-190, 98, -230);
    this.scene.add(this.sunKeyLight);

    this.grazingRimLight = new THREE.DirectionalLight(0xffc978, 2.25);
    this.grazingRimLight.position.set(-240, 130, -350);
    this.scene.add(this.grazingRimLight);

    this.planetBounceLight = new THREE.DirectionalLight(0x3b82f6, 0.24);
    this.planetBounceLight.position.set(262, -26, -295);
    this.scene.add(this.planetBounceLight);
  }

  #setupSpaceIBL() {
    // 电影级双调色软箱太空环境光场（Softbox Strip + 行星散射冷弧 + 暖金恒星高光），彻底摆脱无反射塑料感
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x02050c);

    // 半球冷蓝渐变深空微天幕，确保金属倒角处处有柔和天光扫过
    const skyShell = new THREE.Mesh(
      new THREE.SphereGeometry(42, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec3 vDir;
          void main(){
            float up = vDir.y * 0.5 + 0.5;
            float side = vDir.x * 0.5 + 0.5;
            vec3 zenith = vec3(0.06, 0.12, 0.24);
            vec3 nadir = vec3(0.015, 0.025, 0.05);
            vec3 bounce = vec3(0.08, 0.22, 0.45) * smoothstep(0.35, 0.95, side) * (1.0 - abs(vDir.y));
            vec3 warmGlow = vec3(0.45, 0.28, 0.12) * pow(max(0.0, dot(vDir, normalize(vec3(-0.7, 0.45, -0.55)))), 4.0);
            gl_FragColor = vec4(mix(nadir, zenith, up) + bounce + warmGlow, 1.0);
          }
        `,
      }),
    );
    envScene.add(skyShell);

    // 电影感细长柔和矩形灯带（Anamorphic Strip Softbox），在舰体弧面与钛金属边缘扫出长条丝滑高光
    const stripGeo = new THREE.PlaneGeometry(26, 2.2);
    const stripWarm = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 1.25), side: THREE.DoubleSide }));
    stripWarm.position.set(-22, 16, -20);
    stripWarm.lookAt(0, 0, 0);
    stripWarm.rotateZ(0.38);
    envScene.add(stripWarm);

    const stripCool = new THREE.Mesh(new THREE.PlaneGeometry(28, 3.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.92, 1.65), side: THREE.DoubleSide }));
    stripCool.position.set(24, -8, -14);
    stripCool.lookAt(0, 0, 0);
    stripCool.rotateZ(-0.28);
    envScene.add(stripCool);

    const keyPin = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 12, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.55, 1.75) }),
    );
    keyPin.position.set(-26, 15, -24);
    envScene.add(keyPin);

    const rt = pmrem.fromScene(envScene, 0.032);
    this.scene.environment = rt.texture;
    // Reuse the compiled blur passes and the scratch cube at the same
    // resolution. Recreating them in the middle of a return blocks the GPU.
    this._orbitalSpaceEnv = createOrbitalSpaceEnv(THREE, this.renderer, pmrem);
    pmrem.dispose();
  }

  #setupHullAtlas() {
    // 精密工业服役微纹理图集：细密拉丝金属颗粒 + 精细1px接缝倒角 + 检修盖板/铆钉 + 局部氧化做旧（告别粗方格塑料感）
    const size = 1024;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    const cRgh = document.createElement('canvas');
    cCol.width = cBmp.width = cRgh.width = size;
    cCol.height = cBmp.height = cRgh.height = size;
    const xCol = cCol.getContext('2d');
    const xBmp = cBmp.getContext('2d');
    const xRgh = cRgh.getContext('2d');

    xCol.fillStyle = '#d0d5dd';
    xCol.fillRect(0, 0, size, size);
    xBmp.fillStyle = '#808080';
    xBmp.fillRect(0, 0, size, size);
    xRgh.fillStyle = '#a8a8a8';
    xRgh.fillRect(0, 0, size, size);

    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 1) 微米级横向/纵向各向异性金属拉丝刷纹（真实钛合金与喷涂装甲基底质感）
    for (let i = 0; i < 6500; i++) {
      const lx = Math.floor(rnd() * size);
      const ly = Math.floor(rnd() * size);
      const lw = 12 + Math.floor(rnd() * 88);
      const bright = rnd() > 0.5;
      xCol.fillStyle = bright ? 'rgba(255,255,255,0.035)' : 'rgba(18,24,36,0.042)';
      xCol.fillRect(lx, ly, lw, 1);
      xRgh.fillStyle = bright ? 'rgba(220,220,220,0.09)' : 'rgba(95,95,95,0.09)';
      xRgh.fillRect(lx, ly, lw, 1);
      xBmp.fillStyle = bright ? 'rgba(146,146,146,0.12)' : 'rgba(110,110,110,0.12)';
      xBmp.fillRect(lx, ly, lw, 1);
    }

    // 2) 多尺度精密装配面板（细腻灰阶层次 210..234，清晰 1px 刻缝与高光倒角）
    for (const step of [64, 128, 256]) {
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          if (rnd() > 0.55) continue;
          const pw = step * (rnd() > 0.45 ? 1 : 0.5);
          const ph = step * (rnd() > 0.45 ? 1 : 0.5);
          const vCol = Math.floor(206 + rnd() * 24);
          const vRgh = Math.floor(118 + rnd() * 78);
          const vBmp = Math.floor(122 + rnd() * 14);
          xCol.fillStyle = `rgba(${vCol},${vCol + 1},${Math.min(238, vCol + 4)},0.78)`;
          xCol.fillRect(x + 1, y + 1, pw - 2, ph - 2);
          xRgh.fillStyle = `rgb(${vRgh},${vRgh},${vRgh})`;
          xRgh.fillRect(x + 1, y + 1, pw - 2, ph - 2);
          xBmp.fillStyle = `rgb(${vBmp},${vBmp},${vBmp})`;
          xBmp.fillRect(x + 1, y + 1, pw - 2, ph - 2);

          // 边缘服役风化积灰过渡（只沿着边缘 4px 轻扫）
          const grime = xCol.createLinearGradient(x, y, x, y + Math.min(8, ph));
          grime.addColorStop(0, 'rgba(26, 32, 44, 0.12)');
          grime.addColorStop(1, 'rgba(26, 32, 44, 0)');
          xCol.fillStyle = grime;
          xCol.fillRect(x + 1, y + 1, pw - 2, Math.min(8, ph - 2));

          xCol.strokeStyle = 'rgba(20, 26, 36, 0.34)';
          xCol.lineWidth = 1.0;
          xCol.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
          xCol.strokeStyle = 'rgba(246, 250, 255, 0.25)';
          xCol.lineWidth = 0.6;
          xCol.strokeRect(x + 1.8, y + 1.8, pw - 3.6, ph - 3.6);

          xBmp.strokeStyle = '#525252';
          xBmp.lineWidth = 1.0;
          xBmp.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);

          // 柔化铆钉凹凸与微百叶孔（只作用于细微高度与粗糙度，避免远距缩成杂黑斑点）
          if (pw >= 64 && ph >= 64 && rnd() > 0.72) {
            xBmp.fillStyle = '#686868';
            xRgh.fillStyle = '#d4d4d4';
            for (let rx = x + 6; rx < x + pw - 4; rx += 10) {
              xBmp.fillRect(rx, y + 4, 1.5, 1.5);
              xBmp.fillRect(rx, y + ph - 5.5, 1.5, 1.5);
            }
            if (rnd() > 0.45) {
              for (let ly = y + 10; ly < y + ph - 10; ly += 5) {
                xBmp.fillRect(x + 9, ly, pw - 18, 1.6);
                xRgh.fillRect(x + 9, ly, pw - 18, 1.6);
              }
            }
          }
        }
      }
    }

    // 3) 独立生态林冠景观贴图（BioPark / BioDome，消除大块纯绿塑料盘）
    const cBio = document.createElement('canvas');
    const cBioB = document.createElement('canvas');
    cBio.width = cBioB.width = 512;
    cBio.height = cBioB.height = 512;
    const xBio = cBio.getContext('2d');
    const xBioB = cBioB.getContext('2d');
    xBio.fillStyle = '#2d4b2d';
    xBio.fillRect(0, 0, 512, 512);
    xBioB.fillStyle = '#686868';
    xBioB.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2200; i++) {
      const bx = rnd() * 512;
      const by = rnd() * 512;
      const br = 2 + rnd() * 7;
      const pal = ['#254126', '#335931', '#3f6a37', '#4e7741', '#5a7048', '#203620'];
      xBio.fillStyle = pal[Math.floor(rnd() * pal.length)];
      xBio.beginPath();
      xBio.arc(bx, by, br, 0, Math.PI * 2);
      xBio.fill();
      const bLum = Math.floor(95 + rnd() * 110);
      xBioB.fillStyle = `rgb(${bLum},${bLum},${bLum})`;
      xBioB.beginPath();
      xBioB.arc(bx, by, br * 0.9, 0, Math.PI * 2);
      xBioB.fill();
    }
    // 园林碎石步径纹
    xBio.strokeStyle = 'rgba(178, 182, 174, 0.35)';
    xBio.lineWidth = 2.0;
    for (let p = 0; p < 12; p++) {
      xBio.beginPath();
      xBio.moveTo(0, p * 44);
      xBio.quadraticCurveTo(256, p * 44 + (rnd() - 0.5) * 40, 512, p * 44);
      xBio.stroke();
    }

    const makeTex = (c, isColor, rep = 4.2) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rep, rep);
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    this.hullAtlas = {
      map: makeTex(cCol, true, 4.2),
      bumpMap: makeTex(cBmp, false, 4.2),
      roughnessMap: makeTex(cRgh, false, 4.2),
      stationMap: makeTex(cCol, true, 10.5),
      stationBump: makeTex(cBmp, false, 10.5),
      stationRgh: makeTex(cRgh, false, 10.5),
      bioMap: makeTex(cBio, true, 3.0),
      bioBump: makeTex(cBioB, false, 3.0),
    };
  }

  /**
   * 统一为 ELYSANTHEM 体系的新人造天体/舰队 GLB 注入白玉金丝运行时 Shader 与 PBR 材质方言。
   * 不再覆盖旧暗灰铁壳图集，严格按 PearlSilk / GoldFrame / CoreGlow / AzureGlass / EcoWater / EcoFoliage 增强。
   * @param {THREE.Object3D} root
   * @param {object} [opts]
   */
  #applyElysanthemDialect(root, { pearlEmissive = 1.15, pearlEnv = 1.50 } = {}) {
    let meshCount = 0;
    const matchedMaterials = new Set();
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      meshCount += 1;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const mName = m.name || '';
        if (mName.includes('PearlSilk')) {
          matchedMaterials.add('PearlSilk');
          if (m.color) m.color.lerp(new THREE.Color(0xfcf7eb), 0.25);
          if ('roughness' in m) m.roughness = 0.22;
          if ('metalness' in m) m.metalness = 0.14;
          if ('envMapIntensity' in m) m.envMapIntensity = pearlEnv;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xffe1a8);
            m.emissiveIntensity = pearlEmissive;
          }
          if (!m.userData?._elysanthemPearlInjected) {
            m.userData = { ...(m.userData || {}), _elysanthemPearlInjected: true };
            m.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `
                  vec3 elN = normalize(vNormal);
                  vec3 elV = normalize(vViewPosition);
                  float elRim = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.1);
                  float elTri = 0.5 + 0.5 * (abs(elN.x) * 0.34 + abs(elN.y) * 0.42 + abs(elN.z) * 0.24);
                  gl_FragColor.rgb += vec3(1.0, 0.91, 0.70) * elRim * elTri * 0.44;
                  #include <dithering_fragment>
                `,
              );
            };
            m.customProgramCacheKey = () => 'Elysanthem_PearlSilk_Rim_v1';
            m.needsUpdate = true;
          }
        } else if (mName.includes('GoldFrame')) {
          matchedMaterials.add('GoldFrame');
          if (m.color) m.color.lerp(new THREE.Color(0xf5cf7a), 0.35);
          if ('metalness' in m) m.metalness = 0.88;
          if ('roughness' in m) m.roughness = 0.18;
          if ('envMapIntensity' in m) m.envMapIntensity = 1.38;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xf5c869);
            m.emissiveIntensity = 0.92;
          }
        } else if (mName.includes('CoreGlow')) {
          matchedMaterials.add('CoreGlow');
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xffe29a);
            m.emissiveIntensity = 2.18;
          }
        } else if (mName.includes('AzureGlass')) {
          matchedMaterials.add('AzureGlass');
          if ('metalness' in m) m.metalness = 0.24;
          if ('roughness' in m) m.roughness = 0.08;
          if ('envMapIntensity' in m) m.envMapIntensity = 1.65;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0x0ea5e9);
            m.emissiveIntensity = 0.24;
          }
        } else if (mName.includes('EcoWater')) {
          matchedMaterials.add('EcoWater');
          if ('metalness' in m) m.metalness = 0.18;
          if ('roughness' in m) m.roughness = 0.06;
          if ('envMapIntensity' in m) m.envMapIntensity = 1.75;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0x0284c7);
            m.emissiveIntensity = 0.28;
          }
        } else if (mName.includes('EcoFoliage')) {
          matchedMaterials.add('EcoFoliage');
          if ('metalness' in m) m.metalness = 0.0;
          if ('roughness' in m) m.roughness = 0.82;
          if ('envMapIntensity' in m) m.envMapIntensity = 0.22;
        }
      }
    });
    return { meshCount, materials: [...matchedMaterials] };
  }

  #applyHullAtlas(root, { envIntensity = 0.54, bumpScale = 0.022, ceramicFleet = false, largeStation = false } = {}) {
    const texMap = largeStation ? this.hullAtlas?.stationMap : this.hullAtlas?.map;
    const texBmp = largeStation ? this.hullAtlas?.stationBump : this.hullAtlas?.bumpMap;
    const texRgh = largeStation ? this.hullAtlas?.stationRgh : this.hullAtlas?.roughnessMap;
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material;
      const name = m.name || '';
      const isGlowing = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.08) && (m.emissiveIntensity ?? 1) > 0.5;
      if (name.includes('BioPark') || name.includes('BioDome')) {
        // 真实植冠林荫纹理 + 高漫射微凸质感，绝不发塑料绿光
        m.map = this.hullAtlas?.bioMap || null;
        m.bumpMap = this.hullAtlas?.bioBump || null;
        m.bumpScale = 0.055;
        m.color?.setHex(0xffffff);
        if ('metalness' in m) m.metalness = 0.0;
        if ('roughness' in m) m.roughness = 0.88;
        if (m.emissive) {
          m.emissive.setHex(0x0b160d);
          m.emissiveIntensity = 0.14;
        }
        m.needsUpdate = true;
      } else if (name.includes('BioWater')) {
        m.color?.setHex(0x0ea5e9);
        if ('metalness' in m) m.metalness = 0.22;
        if ('roughness' in m) m.roughness = 0.10;
        if (m.emissive) {
          m.emissive.setHex(0x0284c7);
          m.emissiveIntensity = 0.65;
        }
        if ('envMapIntensity' in m) m.envMapIntensity = 0.90;
        m.needsUpdate = true;
      } else if (name.includes('Solar')) {
        m.color?.setHex(0x102a52);
        if ('metalness' in m) m.metalness = 0.88;
        if ('roughness' in m) m.roughness = 0.18;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.90;
        m.needsUpdate = true;
      } else if (name.includes('Gold') || name.includes('Amber')) {
        m.color?.setHex(0xe8be68);
        if ('metalness' in m) m.metalness = 0.86;
        if ('roughness' in m) m.roughness = 0.24;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.88;
        m.needsUpdate = true;
      } else if (!isGlowing && this.hullAtlas) {
        m.bumpMap = texBmp;
        m.bumpScale = bumpScale;
        m.roughnessMap = texRgh;
        if (ceramicFleet) {
          if (name.includes('Charcoal') || name.includes('Truss') || name.includes('InnerTruss') || name.includes('Obsidian')) {
            m.color?.setHex(0x121621);
            if ('metalness' in m) m.metalness = 0.84;
            if ('roughness' in m) m.roughness = 0.28;
          } else if (name.includes('Slate') || name.includes('Trim')) {
            m.map = texMap;
            m.color?.setHex(0x9aa6b8);
            if ('metalness' in m) m.metalness = 0.56;
            if ('roughness' in m) m.roughness = 0.30;
          } else {
            // 纯净神堡陶瓷钛白主装甲，半哑光温润漫散防镜面白斑
            m.map = texMap;
            m.color?.setHex(0xeef3f9);
            if ('metalness' in m) m.metalness = 0.14;
            if ('roughness' in m) m.roughness = 0.44;
          }
        } else {
          m.map = texMap;
          if ('metalness' in m) m.metalness = Math.max(0.45, m.metalness ?? 0.55);
          if ('roughness' in m) m.roughness = Math.max(0.32, Math.min(0.55, m.roughness ?? 0.38));
        }
        m.needsUpdate = true;
      }
      if ('envMapIntensity' in m && !name.includes('Solar') && !name.includes('Gold') && !name.includes('BioWater')) {
        if (name.includes('BioPark') || name.includes('BioDome')) m.envMapIntensity = 0.16;
        else if (name.includes('Charcoal') || name.includes('Truss')) m.envMapIntensity = 0.50;
        else if (name.includes('Slate') || name.includes('Trim')) m.envMapIntensity = 0.72;
        else m.envMapIntensity = envIntensity;
      }
    });
  }

  #setupDeepSpace() {
    // 1. 高饱和太空歌剧双色体积星云天幕（约 68% 丝绒流光星云覆盖 + 32% 深邃暗蓝夜空衬托纯白舰体与神堡剪影）
    this.skyUniforms = {
      uColorA: { value: new THREE.Color(0.035, 0.20, 0.72) },   // 主星云色（如皇家钴蓝）
      uColorB: { value: new THREE.Color(0.045, 0.68, 0.76) },   // 副星云色（如流金青）
      uAccent: { value: new THREE.Color(0.88, 0.58, 0.16) },    // 星尘边缘金辉
      uAxis: { value: new THREE.Vector3(0.32, 0.74, -0.58).normalize() },
      uIntensity: { value: 1.0 },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(26000, 56, 40),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uAccent; uniform vec3 uAxis; uniform float uIntensity;
          varying vec3 vDir;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float noise(vec3 p){
            vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
          }
          float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.12;a*=0.5;} return v; }
          void main(){
            vec3 d = normalize(vDir);
            // 轻量化 3 阶域扭曲体积星云（大幅降低全屏像素开销，防 Windows TDR 卡死）
            float qx = fbm(d * 2.3);
            float qy = fbm(d * 2.3 + vec3(3.1, 1.7, 5.2));
            vec3 q = vec3(qx, qy, 0.5 * (qx + qy));
            float cloudMacro = fbm(d * 3.2 + q * 1.65);
            float cloudFine = fbm(d * 7.2 + q * 2.1);
            // Procedural sky: separate the broad stellar halo from the narrow dust lane.
            float latitude = dot(d, uAxis) + (q.x - 0.5) * 0.24;
            float planeDist = abs(latitude);
            float galacticBand = exp(-pow(planeDist / 0.22, 2.0));
            float greatRift = exp(-pow(abs(latitude - 0.025 + (q.y - 0.5) * 0.08) / 0.059, 2.0)) * smoothstep(0.32, 0.76, fbm(d * 9.5 + q * 1.8));
            float dustFilaments = smoothstep(0.46, 0.82, fbm(d * 10.2 - q * 1.6));
            float cloudMask = galacticBand * smoothstep(0.26, 0.78, cloudMacro * 0.82 + cloudFine * 0.35);

            vec3 deepNight = vec3(0.0005, 0.0008, 0.0018);
            vec3 milkWarm = mix(vec3(0.055, 0.068, 0.098), vec3(0.115, 0.096, 0.078), smoothstep(0.32, 0.78, cloudFine));
            vec3 dustColor = mix(uColorA, uColorB, smoothstep(0.28, 0.68, cloudFine));
            vec3 nebCol = mix(milkWarm, dustColor * 0.21, 0.42);
            nebCol += uAccent * smoothstep(0.58, 0.88, cloudFine) * galacticBand * 0.085;
            float ridge = smoothstep(.49, .72, cloudFine) * (1.0 - smoothstep(.02, .16, planeDist));
            nebCol += vec3(.024, .036, .060) * ridge;
            vec3 opticalDepth = vec3(.86, 1.08, 1.36) * (1.95 * greatRift + .85 * dustFilaments);
            nebCol *= exp(-opticalDepth);

            // 极克制的银心暖微光与微弱星团雾
            float coreGlow = pow(max(0.0, cloudMacro * galacticBand), 3.8) * (1.0 - greatRift * 0.8) * 0.11;
            float wisps = noise(d * 78.0 + q * 15.0 + cloudFine * 12.0);
            nebCol *= 0.91 + 0.18 * wisps;
            float veil = smoothstep(.27,.79,cloudMacro+.17*wisps-.11*dustFilaments);
            float strands = pow(1.-abs(2.*cloudFine-1.),4.)*(.23+.77*wisps);
            vec3 airglow = mix(uColorA,uColorB,cloudFine)*veil*(.014+.032*strands);
            vec3 finalSky = deepNight + (nebCol * cloudMask + airglow + mix(vec3(0.14, 0.12, 0.09), uColorB, 0.35) * coreGlow) * min(1.0, .23 + uIntensity * .92);
            gl_FragColor = vec4(finalSky, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.skyDome = skyDome;
    this.scene.add(skyDome);

    // 2. NASA 真实天文摄影级黑体光谱星场（8600 颗幂律星等针尖星 + 银道面微聚密 + 极少数亮星细锐光学衍射芒）
    const count = 8600;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const mags = new Float32Array(count);
    // 真实 O/B/A/F/G/K/M 黑体辐射恒星色温谱
    const palette = [
      [0.64, 0.79, 1.00], // B 蓝白
      [0.82, 0.90, 1.00], // A 冰白
      [0.98, 0.98, 1.00], // F 纯白
      [1.00, 0.95, 0.86], // G 暖白
      [1.00, 0.85, 0.66], // K 琥珀
      [1.00, 0.70, 0.52], // M 橙红
    ];
    for (let i = 0; i < count; i += 1) {
      const r = 15000 + Math.random() * 8500;
      const th = Math.random() * Math.PI * 2;
      // 约 38% 恒星轻微聚集于倾斜银道面，模拟真实深空背景星密度分布
      let cosPh = 2 * Math.random() - 1;
      if (i % 5 < 2) {
        const gSpread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.28;
        cosPh = THREE.MathUtils.clamp(gSpread, -0.98, 0.98);
      }
      const sinPh = Math.sqrt(Math.max(0, 1 - cosPh * cosPh));
      let sx = r * sinPh * Math.cos(th);
      let sy = r * cosPh;
      let sz = r * sinPh * Math.sin(th);
      if (i % 5 < 2) {
        // 银道面倾角旋转约 58°
        const tilt = 1.02;
        const ny = sy * Math.cos(tilt) - sz * Math.sin(tilt);
        const nz = sy * Math.sin(tilt) + sz * Math.cos(tilt);
        sy = ny; sz = nz;
      }
      positions[i * 3] = sx;
      positions[i * 3 + 1] = sy;
      positions[i * 3 + 2] = sz;
      const c = palette[Math.floor(Math.random() * palette.length)];
      // 幂律星等：绝大多数是极暗极细的针尖星，仅 ~1.8% 为高亮主星
      const uMag = Math.pow(Math.random(), 3.6);
      const isHeroStar = uMag > 0.94;
      const br = isHeroStar ? (0.92 + uMag * 0.25) : (0.14 + uMag * 0.68);
      colors[i * 3] = c[0] * br; colors[i * 3 + 1] = c[1] * br; colors[i * 3 + 2] = c[2] * br;
      sizes[i] = isHeroStar ? (4.8 + (uMag - 0.94) * 48.0) : (1.2 + uMag * 2.35);
      mags[i] = uMag;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aMag', new THREE.BufferAttribute(mags, 1));
    this.starfield = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { uOpacity: this.starfieldOpacityUniform },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float aSize; attribute float aMag; varying vec3 vColor; varying float vMag; void main(){ vColor = color; vMag = aMag; gl_PointSize = aSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vMag;
        void main(){
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p) * 2.0;
          if (d > 1.0) discard;
          float core = exp(-d * d * (vMag > 0.94 ? 18.0 : 6.8));
          float spikes = 0.0;
          if (vMag > 0.94) {
            float sx = exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 4.2);
            float sy = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 4.2);
            spikes = (sx + sy) * 0.42 * smoothstep(0.86, 0.99, vMag);
          }
          float alpha = clamp(core + spikes, 0.0, 1.0) * uOpacity;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(vColor, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }));
    this.scene.add(this.starfield);

    this.warpBolts = createWarpDust(THREE);
    this.warpBoltUniforms = this.warpBolts.material.uniforms;
    this.warpBolts.visible = false;
    this.scene.add(this.warpBolts);

    // 银灰空间折叠折射波隧道（暗底银灰纹理，杜绝炫光白雾）
    this.hyperspaceUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
    this.hyperspaceTunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(44, 5.5, 250, 64, 1, true),
      new THREE.ShaderMaterial({
        uniforms: this.hyperspaceUniforms,
        transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; varying vec2 vUv;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float noise(vec3 p){
            vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
          }
          float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.05;a*=0.5;} return v; }
          void main(){
            float ang = vUv.x * 6.2831853 + uTime * 0.28;
            vec3 c1 = vec3(cos(ang) * 2.2, sin(ang) * 2.2, vUv.y * 10.0 - uTime * 6.0);
            float w = fbm(c1);
            float clouds = fbm(c1 * 1.5 + vec3(w * 2.0, -w * 1.4, -uTime * 2.8));
            float silk = smoothstep(0.42, 0.86, clouds);
            float ribbons = pow(smoothstep(0.60, 0.92, fbm(c1 * 2.8 + vec3(clouds * 2.2, 0.0, -uTime * 4.5))), 2.0);
            float depthFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
            vec3 shadowSlate = vec3(0.035, 0.045, 0.068);
            vec3 silverMist = vec3(0.24, 0.30, 0.38);
            vec3 silverEdge = vec3(0.72, 0.78, 0.88);
            vec3 col = mix(shadowSlate, silverMist, silk);
            col = mix(col, silverEdge, ribbons * 0.65);
            float alpha = clamp((0.14 + silk * 0.28 + ribbons * 0.42) * depthFade * uOpacity, 0.0, 0.62);
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.hyperspaceTunnel.rotation.x = Math.PI / 2;
    this.hyperspaceTunnel.visible = false;
    this.scene.add(this.hyperspaceTunnel);

    // 舰首银灰微折射激波壳
    this.warpBowUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
    this.warpBowShock = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.ShaderMaterial({
        uniforms: this.warpBowUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec3 vN; varying vec2 vUv; void main(){ vN=normalize(normalMatrix*normal); vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; varying vec3 vN; varying vec2 vUv;
          void main(){
            float vd = abs(dot(vN, vec3(0.0, 0.0, 1.0)));
            float rim = pow(1.0 - vd, 3.2);
            float ripple = 0.75 + 0.25 * sin(vUv.y * 24.0 - uTime * 14.0);
            float fadeTail = smoothstep(0.0, 0.45, vUv.y);
            vec3 col = mix(vec3(0.32, 0.44, 0.58), vec3(0.82, 0.88, 0.95), rim);
            gl_FragColor = vec4(col, clamp(rim * ripple * fadeTail * uOpacity * 0.42, 0.0, 0.48));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.warpBowShock.rotation.x = -Math.PI / 2;
    this.warpBowShock.scale.set(3.5, 4.6, 1.65);
    this.warpBowShock.position.set(0, 0.22, -0.4);
    this.warpBowShock.visible = false;
    this.shipGroup.add(this.warpBowShock);

    this.warpRimLight = new THREE.PointLight(0x94a3b8, 0, 48);
    // Keep the same light slots in the overview and at launch. Changing the
    // count forces a new program for every lit material in the departure shot.
    this.scene.add(this.warpRimLight);

    this.warpRiftUniforms = { uTime: { value: 0 }, uCharge: { value: 0 } };
    this.warpRift = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 22),
      new THREE.ShaderMaterial({
        uniforms: this.warpRiftUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uCharge; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float ang = atan(vUv.y, vUv.x) + uTime * 3.0;
            float targetR = mix(0.65, 0.16, uCharge);
            float ring = exp(-abs(r - targetR) * 30.0) * (0.72 + 0.28 * sin(ang * 5.0));
            float subRing = exp(-abs(r - targetR * 1.38) * 38.0) * 0.45;
            float core = exp(-r * 16.0) * uCharge * 0.55;
            vec3 col = mix(vec3(0.32, 0.42, 0.56), vec3(0.86, 0.90, 0.96), clamp(ring + core, 0.0, 1.0));
            gl_FragColor = vec4(col, clamp((ring + subRing + core) * uCharge * 0.72, 0.0, 0.76));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.warpRift.visible = false;
    this.scene.add(this.warpRift);

    // 跃迁退出：向外扩散的银灰折射波纹面（中央率先通透露出受光巨星边缘与星环，外圈保留克制折射棱）
    this.warpExitRing = createWarpExitRing();
    this.scene.add(this.warpExitRing);

    // 宏观外界宇宙超高速视差窗景场（高铁窗外大尺度河外星系 / 星云 / 恒星系平稳掠过）
    this.warpCosmos = new WarpCosmosField(THREE);
    this.scene.add(this.warpCosmos.group);
  }

  #setupShipTools() {
    // 1px Razor-Sharp Pulse Ring for Scientific Sensor Scan (no solid cyan pizza wedge!)
    const segs = 96;
    const pts = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.scanRing = new THREE.LineLoop(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 }),
    );
    this.scanRing.visible = false;
    this.scene.add(this.scanRing);

    // Conformal Deflector Shield Ripple (invisible unless triggered; thin rim only)
    this.shieldUniforms = { uPulse: { value: 0 }, uAmbientRim: { value: 0 }, uTime: { value: 0 } };
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 44, 32),
      new THREE.ShaderMaterial({
        uniforms: this.shieldUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
        vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normalMatrix*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uPulse; uniform float uAmbientRim; uniform float uTime; varying vec3 vN; varying vec3 vP;
          void main(){
            float vd = max(0.0, dot(vN, vec3(0.0, 0.0, 1.0)));
            float rim = pow(1.0 - vd, 4.5);
            float wave = exp(-abs(vP.z + 1.0 - (1.0 - uPulse) * 2.2) * 6.0) * step(0.01, uPulse);
            float hex = smoothstep(0.86, 0.98, abs(sin(vP.x*14.0) * sin(vP.y*14.0) * sin(vP.z*14.0 + uTime*2.0)));
            float a = rim * uAmbientRim * 0.08 + (wave * (0.4 + hex * 0.6) + rim * uPulse * 0.3) * uPulse;
            gl_FragColor = vec4(vec3(1.20, 0.59, 0.22), clamp(a, 0.0, 0.5));
          }
        `,
      }),
    );
    this.shieldMesh.scale.set(3.2, 1.35, 4.4);
    this.shieldMesh.position.set(0, 0.15, 0.35);
    this.shieldMesh.visible = false;
    this.shipGroup.add(this.shieldMesh);

    // 淡冰蓝短尾焰（外层羽流 + 紧凑高亮核，加入统一色调映射与色彩空间）
    this.plumeUniforms = { uPower: { value: 0.42 }, uTime: { value: 0 } };
    const outerPlumeMat = new THREE.ShaderMaterial({
      uniforms: this.plumeUniforms,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uPower; uniform float uTime; varying vec2 vUv;
        void main(){
          float along = vUv.y;
          float radial = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 1.8);
          float pulse = 0.88 + 0.12 * sin(uTime * 28.0 - along * 16.0);
          float lenFade = pow(max(0.0, 1.0 - along), 2.1);
          float a = lenFade * radial * uPower * pulse * 0.44;
          vec3 col = mix(vec3(0.24, 0.60, 0.92), vec3(0.70, 0.88, 1.08), 1.0 - along);
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.52));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const corePlumeMat = new THREE.ShaderMaterial({
      uniforms: this.plumeUniforms,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uPower; uniform float uTime; varying vec2 vUv;
        void main(){
          float along = vUv.y;
          float flicker = 0.90 + 0.10 * cos(uTime * 36.0 - along * 20.0);
          float core = exp(-abs(vUv.x - 0.5) * 7.2);
          float a = pow(max(0.0, 1.0 - along), 2.4) * core * uPower * flicker * 0.85;
          gl_FragColor = vec4(vec3(1.45, 0.91, 0.46), clamp(a, 0.0, 0.86));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const outerGeo = new THREE.ConeGeometry(0.24, 2.35, 16, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.scale(1.38, 0.52, 1.0);
    outerGeo.translate(0, 0, 1.18);
    const coreGeo = new THREE.ConeGeometry(0.11, 1.65, 12, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.scale(1.42, 0.48, 1.0);
    coreGeo.translate(0, 0, 0.82);
    // 对齐新旗舰：左右翼尖上下双层四联扁平磁流体推进舱 + 舰尾中央双联主推进喷口（共 6 束向后喷射尾焰）
    const nozzleCoords = [
      [-1.748, 0.115, 4.18, 1.0],
      [1.748, 0.115, 4.18, 1.0],
    ];
    for (const [nx, ny, nz, nScale] of nozzleCoords) {
      const pOuter = new THREE.Mesh(outerGeo, outerPlumeMat);
      pOuter.position.set(nx, ny, nz);
      pOuter.scale.set(nScale, nScale, nScale);
      pOuter.visible = false;
      const pCore = new THREE.Mesh(coreGeo, corePlumeMat);
      pCore.position.set(nx, ny, nz);
      pCore.scale.set(nScale, nScale, nScale);
      pCore.visible = false;
      this.shipGroup.add(pOuter, pCore);
      this.plumeMeshes.push(pOuter, pCore);
    }

    // 尾焰向后逸散等离子微粒（对齐翼尖四联与中央双喷口）
    const moteCount = 48;
    const motePos = new Float32Array(moteCount * 3);
    const moteAlpha = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i += 1) {
      const nSpec = nozzleCoords[i % nozzleCoords.length];
      const phase = (i / moteCount);
      motePos[i * 3] = nSpec[0] + (Math.random() - 0.5) * 0.22;
      motePos[i * 3 + 1] = nSpec[1] + (Math.random() - 0.5) * 0.12;
      motePos[i * 3 + 2] = nSpec[2] + 0.15 + phase * 4.4;
      moteAlpha[i] = 1 - phase;
      this.exhaustMoteData.push({
        side: nSpec[0],
        baseY: nSpec[1],
        baseZ: nSpec[2] + 0.15,
        phase,
        jitterX: (Math.random() - 0.5) * 0.20,
        jitterY: (Math.random() - 0.5) * 0.12,
        speed: 0.65 + Math.random() * 0.65,
      });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute('aLife', new THREE.BufferAttribute(moteAlpha, 1));
    this.exhaustMotes = new THREE.Points(
      moteGeo,
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `attribute float aLife; varying float vLife; void main(){ vLife=aLife; gl_PointSize=mix(1.0, 2.5, aLife); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          varying float vLife;
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            gl_FragColor = vec4(0.55, 0.94, 1.35, exp(-d * d * 4.5) * vLife * 0.58);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.shipGroup.add(this.exhaustMotes);

    // 稀疏有组织的微缩航行灯：对齐分叉剑尖、翼端折翼与尾喷管上方
    const strobeSpecs = [
      { pos: [-3.08, -0.36, 2.75], color: new THREE.Color(1.55, 0.36, 0.28), phase: 0.0, size: 0.034 },
      { pos: [3.08, -0.36, 2.75], color: new THREE.Color(0.45, 1.45, 0.82), phase: 0.0, size: 0.034 },
      { pos: [-0.22, 0.05, -5.55], color: new THREE.Color(0.65, 1.38, 1.65), phase: 1.5, size: 0.026 },
      { pos: [0.22, 0.05, -5.55], color: new THREE.Color(0.65, 1.38, 1.65), phase: 1.5, size: 0.026 },
      { pos: [0.0, 1.02, 1.12], color: new THREE.Color(1.45, 1.50, 1.60), phase: 3.14, size: 0.032 },
      { pos: [-2.85, 0.34, 2.90], color: new THREE.Color(1.05, 1.28, 1.55), phase: 0.8, size: 0.024 },
      { pos: [2.85, 0.34, 2.90], color: new THREE.Color(1.05, 1.28, 1.55), phase: 0.8, size: 0.024 },
    ];
    for (const st of strobeSpecs) {
      const mat = new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.78 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(st.size, 8, 8), mat);
      bulb.position.set(...st.pos);
      this.shipGroup.add(bulb);
      this.navStrobes.push({ mat, phase: st.phase, steady: st.size < 0.03 });
    }

    // 近景与中景视差微尘（极其克制稀疏，为移动镜头提供空间深浅参考）
    const pDustCount = 110;
    const pDustPos = new Float32Array(pDustCount * 3);
    const pDustSizes = new Float32Array(pDustCount);
    this.parallaxDustBase = [];
    for (let i = 0; i < pDustCount; i += 1) {
      const x = (Math.random() - 0.5) * 140;
      const y = (Math.random() - 0.5) * 76;
      const z = -120 + Math.random() * 170;
      pDustPos[i * 3] = x;
      pDustPos[i * 3 + 1] = y;
      pDustPos[i * 3 + 2] = z;
      pDustSizes[i] = 0.9 + Math.random() * 1.4;
      this.parallaxDustBase.push({ x, y, z, drift: 0.15 + Math.random() * 0.35 });
    }
    const pDustGeo = new THREE.BufferGeometry();
    pDustGeo.setAttribute('position', new THREE.BufferAttribute(pDustPos, 3));
    pDustGeo.setAttribute('aSize', new THREE.BufferAttribute(pDustSizes, 1));
    this.parallaxDust = new THREE.Points(
      pDustGeo,
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `attribute float aSize; void main(){ gl_PointSize = aSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            gl_FragColor = vec4(0.58, 0.66, 0.78, exp(-d * d * 5.2) * 0.24);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.scene.add(this.parallaxDust);

    // Phaser Beam
    const pGeo = new THREE.CylinderGeometry(0.07, 0.12, 140, 12);
    pGeo.rotateX(Math.PI / 2);
    pGeo.translate(0, 0, -72);
    this.phaserBeam = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.85, 0.25), transparent: true, opacity: 0 }));
    this.phaserBeam.visible = false;
    this.shipGroup.add(this.phaserBeam);
  }

  #loadFleetAssets() {
    const loader = getSharedGLTFLoader();
    if (this.starshipUrl) {
      loader.load(this.starshipUrl, (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.22);
        this.quasicrystalCoreParts = {};
        this.starshipCoreGlowMats = [];
        this.starshipRibbonMats = [];
        this.starshipRibbons = [];
        const ribbonPivot = new THREE.Group();
        ribbonPivot.name = 'Starship_RibbonPivot';
        model.add(ribbonPivot);
        this.starshipRingPivot = ribbonPivot;
        model.traverse((o) => {
          if (o.name === 'Core_CrystalFacets' && o.isMesh) {
            o.material = new THREE.MeshPhysicalMaterial({
              color: 0x98bccd,
              transparent: true,
              opacity: 0.16,
              depthWrite: false,
              roughness: 0.21,
              flatShading: true,
              clearcoat: 0.7,
            });
            o.renderOrder = 1;
            this.quasicrystalCoreParts.crystal = o;
          }
          if (o.name && o.name.startsWith('Starship_Ribbon_')) {
            this.starshipRibbons.push(o);
          } else if (o.name === 'Core_Shell_Outer') this.quasicrystalCoreParts.outer = o;
          else if (o.name === 'Core_Star_Mid') this.quasicrystalCoreParts.mid = o;
          else if (o.name === 'Core_Star_Inner') this.quasicrystalCoreParts.inner = o;
          else if (o.name === 'Core_Singularity') this.quasicrystalCoreParts.singularity = o;
          else if (o.name === 'Core_HaloRing') this.quasicrystalCoreParts.halo = o;
          else if (o.name === 'Core_Rays') this.quasicrystalCoreParts.rays = o;
          else if (o.name === 'Core_IonGimbal_A') this.quasicrystalCoreParts.gimbalA = o;
          else if (o.name === 'Core_IonGimbal_B') this.quasicrystalCoreParts.gimbalB = o;

          if (o.isMesh && o.material) {
            const mName = o.material.name || '';
            const oName = o.name || '';
            const isRibbonMesh = oName.startsWith('Starship_Ribbon_');
            const isCoreMesh = oName.startsWith('Core_');

            // 隐藏多余的零散装饰/窗口短条子网格，确保缎带 100% 纯净无白色 dash 杂点
            if (!isRibbonMesh && !isCoreMesh && !mName.includes('Starship_PearlSilk') && !mName.includes('CoreGlow') && !mName.includes('RayGlow') && !mName.includes('GoldFrame')) {
              o.visible = false;
              return;
            }
            // 星核对称化：隐藏过密交错的内层杂线与陀螺环，仅保留干净对称的外层星芒 + 1 层内嵌星 + 12 尖端星点 + 纯净核点
            if (oName === 'Core_Star_Inner' || oName === 'Core_IonGimbal_A' || oName === 'Core_IonGimbal_B') {
              o.visible = false;
              return;
            }

            if (isRibbonMesh || mName.includes('Starship_PearlSilk')) {
              // V3 终极雕塑版：纯净拉丝香槟铂金（零白色短条 dash）+ 3 处清晰尖梭金丝花簇（~75% 留白）+ 单条极细暖金逆光边
              const mat = o.material.clone();
              mat.color = new THREE.Color(0xe9e0d3);
              mat.metalness = 0.46;
              mat.roughness = 0.36;
              mat.envMapIntensity = 1.17;
              // 彻底清空 GLB 自带的所有贴图通道，根除缎带表面/边缘的白色短条 dash 噪点
              mat.map = null;
              mat.bumpMap = null;
              mat.normalMap = null;
              mat.roughnessMap = null;
              mat.metalnessMap = null;
              mat.emissiveMap = null;
              mat.emissive = new THREE.Color(0x000000);
              mat.emissiveIntensity = 0.0;
              mat.onBeforeCompile = (shader) => {
                Object.assign(shader.uniforms,this.hullLight);
                shader.uniforms.uRibbonPattern = this.ribbonPatternUniform ??= { value: 0 };
                shader.uniforms.uRibbonAccent = this.ribbonAccentUniform;
                shader.uniforms.uHyperScifi = this.ribbonHyperScifiUniform ??= { value: 0 };
                shader.vertexShader = shader.vertexShader
                  .replace(
                    '#include <common>',
                    `#include <common>
                    varying vec2 vRibbonUv;`,
                  )
                  .replace(
                    '#include <uv_vertex>',
                    `#include <uv_vertex>
                    vRibbonUv = uv;`,
                  );
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    `#include <common>
                    ${frostBraidGLSL}
                    ${hullLightGLSL}
                    uniform vec3 uHullStar;
                    uniform float uHullDrive, uHullTime;
                    uniform float uRibbonPattern;
                    uniform vec3 uRibbonAccent;
                    uniform float uHyperScifi;
                    varying vec2 vRibbonUv;`,
                  )
                  .replace('#include <opaque_fragment>',`
                    outgoingLight = lightFlightHull(outgoingLight,normal,normalize(vViewPosition),
                      uHullStar,vRibbonUv,uHullDrive,uHullTime);
                    #include <opaque_fragment>
                  `)
                  .replace(
                    '#include <dithering_fragment>',
                    `
                    // 1) 极柔和环向拉丝铂金微纹（零短条、零斑点）
                    float brush = sin(vRibbonUv.y * 210.0) * 0.5 + 0.5;
                    gl_FragColor.rgb *= mix(0.97, 1.03, brush);

                    // Two continuous, interlaced arcs open into a pointed medallion.
                    float angle = 6.2831853 * vRibbonUv.x;
                    float across = vRibbonUv.y - 0.5;
                    float opening = 0.12 + 0.19 * pow(0.5 + 0.5 * cos(angle), 7.0);
                    float arc = abs(abs(across - 0.065 * sin(angle)) - abs(opening * cos(angle * 2.0)));
                    float aa = max(fwidth(across), 0.004);
                    float engraving = 1.0 - smoothstep(0.009, 0.009 + aa, arc);
                    float border = 1.0 - smoothstep(0.003, 0.003 + aa, abs(abs(across) - 0.405));
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.58, 0.45, 0.32),
                                           0.74 * max(engraving, 0.48 * border) * (1.0 - step(3.5, uRibbonPattern)));

                    // Crossing filaments taper into the pearl surface at each end.
                    float along = fract(vRibbonUv.x + 0.5) - 0.5;
                    float envelope = max(0.0, 1.0 - abs(along) / 0.145);
                    float inset = envelope * (1.0 - smoothstep(0.0, 0.07, abs(across) - 0.36 * envelope));
                    vec2 weave = vec2(
                      along * (22.0 + 17.0 * envelope),
                      across * (1.35 + 2.8 * envelope) + 0.24 * sin(angle * 4.0)
                    );
                    vec2 phases = vec2(weave.x + weave.y, weave.x - weave.y);
                    vec2 lineDist = abs(fract(phases + 0.5) - 0.5);
                    vec2 feather = max(fwidth(phases), vec2(0.008));
                    vec2 lines = 1.0 - smoothstep(vec2(0.012), vec2(0.012) + feather, lineDist);
                    vec2 medallion = vec2(along / 0.053, across / 0.36);
                    float radius = length(medallion);
                    float bearing = atan(medallion.y, medallion.x + 0.00001);
                    float outline = abs(radius - (0.68 + 0.25 * cos(bearing * 8.0)));
                    float rosette = 1.0 - smoothstep(0.013, 0.013 + max(fwidth(outline), 0.01), outline);
                    float spokes = 1.0 - smoothstep(0.02, 0.11, abs(sin(bearing * 4.0)));
                    spokes *= 1.0 - smoothstep(0.48, 0.92, radius);
                    float filigree = max(max(lines.x, lines.y) * inset * 0.63, max(rosette * 0.9, 0.74 * spokes));
                    float branchWidth = 0.05 + 0.27 * pow(envelope, 1.35);
                    float branchDistance = abs(abs(across - 0.025 * sin(along * 28.0)) - branchWidth);
                    float branchAA = max(fwidth(branchDistance), 0.007);
                    float branch = (1.0 - smoothstep(0.006, 0.006 + branchAA, branchDistance))
                                 * (1.0 - smoothstep(0.065, 0.18, abs(along)));
                    filigree = max(filigree, branch * 0.78);
                    float patternLight = 1.0;
                    if (uRibbonPattern > 6.5) {
                      gl_FragColor.rgb = frostBraid(gl_FragColor.rgb, vRibbonUv);
                      filigree *= 0.78 * (1.0 - smoothstep(0.04, 0.19, aa));
                    } else if (uRibbonPattern > 5.5) {
                      float silkFlow = across * 11.0 + 1.65 * sin(angle * 2.0 + across * 2.6);
                      float silkDistance = abs(fract(silkFlow + 0.5) - 0.5);
                      filigree = (1.0 - smoothstep(0.021, 0.021 + max(fwidth(silkFlow), 0.012), silkDistance)) * 0.46;
                      patternLight = 0.0;
                    } else if (uRibbonPattern > 4.5) {
                      float cell = fract(vRibbonUv.x * 9.0 + 0.5) - 0.5;
                      float fan = abs(across) * 1.35;
                      float branches = abs(abs(cell) - fan * fan);
                      float branchInk = 1.0 - smoothstep(0.014, 0.014 + max(fwidth(branches), 0.012), branches);
                      float edgeFade = 1.0 - smoothstep(0.32, 0.48, abs(across));
                      filigree = max(filigree * 0.56, branchInk * edgeFade * 0.75);
                      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.36, 0.42, 0.27),
                                             0.23 * edgeFade * smoothstep(0.03, 0.36, abs(cell)));
                    } else if (uRibbonPattern > 3.5 || (uRibbonPattern > 0.5 && uRibbonPattern < 1.5)) {
                      filigree = 0.0;
                      patternLight = 0.0;
                    } else if (uRibbonPattern < 2.5 && uRibbonPattern > 1.5) {
                      vec2 grid = vec2(vRibbonUv.x * 30.0) + vec2(across, -across) * 3.0;
                      vec2 distanceToLine = abs(fract(grid + 0.5) - 0.5);
                      vec2 gridAA = max(fwidth(grid), vec2(0.01));
                      vec2 gridLine = 1.0 - smoothstep(vec2(0.018), vec2(0.018) + gridAA, distanceToLine);
                      filigree = max(gridLine.x, gridLine.y) * (1.0 - smoothstep(0.32, 0.46, abs(across))) * 0.48;
                      patternLight = 0.0;
                    } else if (uRibbonPattern > 2.5) {
                      float cell = fract(vRibbonUv.x * 3.0 + 0.5) - 0.5;
                      vec2 star = vec2(cell / 0.16, across / 0.36);
                      float polar = atan(star.y, star.x + 0.00001);
                      float starLine = abs(length(star) - (0.56 + 0.27 * cos(polar * 6.0)));
                      filigree = 1.0 - smoothstep(0.018, 0.018 + max(fwidth(starLine), 0.01), starLine);
                      patternLight = 0.0;
                    }
                    gl_FragColor.rgb *= 1.0 - 0.14 * inset * patternLight;
                    float surfaceLight = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
                    float engravingContrast = smoothstep(0.46, 0.76, surfaceLight);
                    vec3 brightInlay = uRibbonAccent * 0.96;
                    vec3 shadedInlay = uRibbonAccent * 0.50;
                    vec3 inlayColor = mix(brightInlay, shadedInlay, engravingContrast);
                    // Stop the reference filigree from washing out on the broad face.
                    float referencePattern = 1.0 - step(0.5, uRibbonPattern);
                    float highlightInk = referencePattern * smoothstep(0.63, 0.94, surfaceLight);
                    vec3 copperRecess = uRibbonAccent * vec3(0.48, 0.40, 0.33);
                    inlayColor = mix(inlayColor, copperRecess, highlightInk * 0.55);
                    float inkCoverage = mix(filigree, sqrt(filigree), highlightInk * 0.54);
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, inlayColor, inkCoverage * 0.86);
                    float jewel = exp(-abs(along) * 250.0 - abs(across) * 22.0);
                    float satellites = exp(-abs(abs(along) - 0.040) * 420.0 - abs(across) * 30.0);
                    gl_FragColor.rgb += uRibbonAccent * 0.36 * (jewel + 0.28 * satellites) * patternLight;
                    // 3) 暗部深空冷蓝反射 + 单条极细锐利暖金逆光边缘线（超未来模式增强双色星云流光边）
                    vec3 ribN = normalize(vNormal);
                    vec3 ribV = normalize(vViewPosition);
                    float ndv = clamp(abs(dot(ribN, ribV)), 0.0, 1.0);
                    float fineGoldRim = pow(1.0 - ndv, 5.2);
                    vec3 coolMetalRefl = vec3(0.10, 0.20, 0.34) * pow(1.0 - ndv, 2.0) * 0.22;
                    vec3 warmGoldRim = uRibbonAccent * fineGoldRim * 0.28;
                    if (uHyperScifi > 0.5) {
                      float hyperF = pow(1.0 - ndv, 2.6);
                      vec3 hyperCyan = vec3(0.32, 0.78, 1.0) * hyperF * 0.42;
                      vec3 hyperViolet = vec3(0.76, 0.52, 1.0) * pow(1.0 - ndv, 3.8) * 0.30 * smoothstep(-0.2, 0.7, ribN.y);
                      vec3 hyperGold = vec3(1.0, 0.84, 0.50) * pow(1.0 - ndv, 4.4) * 0.55;
                      gl_FragColor.rgb += hyperCyan + hyperViolet + hyperGold;
                    } else {
                      gl_FragColor.rgb += coolMetalRefl + warmGoldRim;
                    }
                    #include <dithering_fragment>
                    `,
                  );
              };
              mat.customProgramCacheKey = () => 'Starship_PearlInlay_V16';
              o.material = mat;
              this.starshipRibbonMats.push(mat);
              this.warpGlowMats.push(mat);
            } else if (mName.includes('CoreGlow') || mName.includes('RayGlow') || mName.includes('IonGlow')) {
              const isSingularity = oName === 'Core_Singularity';
              o.material.emissiveIntensity = isSingularity ? 1.25 : 1.45;
              this.starshipCoreGlowMats.push(o.material);
              this.warpGlowMats.push(o.material);
            } else if (mName.includes('GoldFrame') || oName === 'Core_Shell_Outer' || oName === 'Core_Star_Mid') {
              o.material.color = new THREE.Color(0xffe6b0);
              o.material.emissive = new THREE.Color(0xffd070);
              o.material.emissiveIntensity = oName === 'Core_Shell_Outer' ? 1.75 : oName === 'Core_Star_Mid' ? 0.72 : 1.35;
              o.material.metalness = 0.74;
              o.material.roughness = 0.18;
              this.starshipCoreGlowMats.push(o.material);
            }
          }
        });
        const astrolabeHoop = new THREE.TorusGeometry(0.78, 0.012, 8, 72);
        const astrolabeGold = new THREE.MeshStandardMaterial({
          color: 0xf5bd68, metalness: 0.64, roughness: 0.24,
          emissive: 0xbd7435, emissiveIntensity: 0.85,
        });
        const hoopA = new THREE.Mesh(astrolabeHoop, astrolabeGold);
        const hoopB = new THREE.Mesh(astrolabeHoop, astrolabeGold);
        hoopA.rotation.set(0.95, 0.45, 0);
        hoopB.rotation.set(0.95, -0.90, 0);
        model.add(hoopA, hoopB);
        this.quasicrystalCoreParts.gimbalA = hoopA;
        this.quasicrystalCoreParts.gimbalB = hoopB;
        // Curved gold ribs trace the open eight-point core in the second concept.
        const tracery = new THREE.Group();
        const ribMaterial = new THREE.MeshStandardMaterial({
          color: 0xf4c383, metalness: 0.58, roughness: 0.31,
          emissive: 0xb77a3d, emissiveIntensity: 0.58,
        });
        for (let i = 0; i < 8; i += 1) {
          const angle = i * Math.PI / 4;
          for (const hand of [-1, 1]) {
            const samples = [[0.19, 0, -0.20], [0.39, hand * 0.28, 0.15], [0.59, hand * 0.18, 0.23], [0.86, 0, 0]];
            const points = samples.map(([radius, offset, height]) => new THREE.Vector3(
              radius * Math.cos(angle + offset), height, radius * Math.sin(angle + offset),
            ));
            const curve = new THREE.CatmullRomCurve3(points);
            tracery.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.009, 5), ribMaterial));
          }
        }
        model.add(tracery);
        this.quasicrystalCoreParts.tracery = tracery;
        const pearlStar = new THREE.Group();
        const ivory = new THREE.MeshStandardMaterial({
          color: 0xf0e5d6, roughness: 0.32, metalness: 0.24,
          emissive: 0xdacabd, emissiveIntensity: 0.66,
        });
        const innerIvory = ivory.clone();
        innerIvory.emissiveIntensity = 0.36;
        const outerLattice = this.quasicrystalCoreParts.outer?.clone();
        if (outerLattice) {
          outerLattice.traverse((part) => { if (part.isMesh) part.material = ivory; });
          outerLattice.scale.multiplyScalar(0.88);
          pearlStar.add(outerLattice);
        }
        const rosette = tracery.clone();
        rosette.traverse((part) => { if (part.isMesh) part.material = innerIvory; });
        rosette.scale.set(0.60, 0.44, 0.60);
        rosette.rotation.y = Math.PI / 8;
        pearlStar.add(rosette);
        model.add(pearlStar);
        this.quasicrystalCoreParts.pearlStar = pearlStar;
        const sculptedStar = new THREE.Group();
        const tips = [];
        const valleys = [];
        const crown = [];
        const facetPositions = [];
        const crystalStrut = (curve, radius, material, segments = 1) => {
          sculptedStar.add(new THREE.Mesh(
            new THREE.TubeGeometry(curve, segments, radius, 6), material,
          ));
        };
        for (let i = 0; i < 8; i += 1) {
          const angle = i * Math.PI / 4;
          tips.push(new THREE.Vector3(0.86 * Math.cos(angle), 0, 0.86 * Math.sin(angle)));
          valleys.push(new THREE.Vector3(0.53 * Math.cos(angle + Math.PI / 8), 0, 0.53 * Math.sin(angle + Math.PI / 8)));
          crown.push(new THREE.Vector3(0.44 * Math.cos(angle), 0.19, 0.44 * Math.sin(angle)));
        }
        for (let i = 0; i < tips.length; i += 1) {
          const next = (i + 1) % tips.length;
          crystalStrut(new THREE.LineCurve3(tips[i], valleys[i]), 0.014, ivory);
          crystalStrut(new THREE.LineCurve3(valleys[i], tips[next]), 0.014, ivory);
          for (const side of [1, -1]) {
            const crest = crown[i].clone();
            const nextCrest = crown[next].clone();
            crest.y *= side;
            nextCrest.y *= side;
            for (const [p0, p1, p2] of [
              [tips[i], valleys[i], crest],
              [valleys[i], nextCrest, crest],
              [valleys[i], tips[next], nextCrest],
            ]) {
              facetPositions.push(...p0.toArray(), ...p1.toArray(), ...p2.toArray());
            }
            crystalStrut(new THREE.LineCurve3(tips[i], crest), 0.009, ivory);
            crystalStrut(new THREE.LineCurve3(crest, valleys[i]), 0.007, innerIvory);
            const inner = crest.clone().lerp(nextCrest, 0.5).multiplyScalar(0.60);
            inner.y = side * 0.13;
            const petal = new THREE.CatmullRomCurve3([crest, inner, nextCrest]);
            crystalStrut(petal, 0.011, ivory, 16);
          }
        }
        const facetGeometry = new THREE.BufferGeometry();
        facetGeometry.setAttribute('position', new THREE.Float32BufferAttribute(facetPositions, 3));
        facetGeometry.computeVertexNormals();
        const starFacets = new THREE.Mesh(facetGeometry, new THREE.MeshPhysicalMaterial({
          color: 0xadc4de, transparent: true, opacity: 0.25, depthWrite: false,
          roughness: 0.28, metalness: 0.04, clearcoat: 0.65, side: THREE.DoubleSide,
          forceSinglePass: true,
        }));
        starFacets.renderOrder = 1;
        sculptedStar.add(starFacets);
        model.add(sculptedStar);
        this.quasicrystalCoreParts.sculptedStar = sculptedStar;
        const diamondStar = createDiamondStarCore();
        model.add(diamondStar);
        this.quasicrystalCoreParts.diamondStar = diamondStar;
        const refractiveStar = createRefractiveStarCore();
        model.add(refractiveStar);
        this.quasicrystalCoreParts.refractiveStar = refractiveStar;
        const filigreeStar = createFiligreeStarCore();
        model.add(filigreeStar);
        this.quasicrystalCoreParts.filigreeStar = filigreeStar;
        this.setRibbonCore(this.ribbonCore ?? "quasicrystal");
        this.setRibbonLighting(this.ribbonLighting ?? "pearl");
        this.ribbonThicknessMeshes = [];
        this.starshipRibbons.forEach((ribbon) => ribbon.traverse((object) => {
          if (object.morphTargetDictionary?.ThickerSection !== undefined) {
            object.morphTargetInfluences[object.morphTargetDictionary.ThickerSection] = this.ribbonThicknessWeight ?? 0;
            this.ribbonThicknessMeshes.push(object);
          }
        }));
        this.setRibbonProfile(this.ribbonProfileWeight ?? 0);
        for (const rib of this.starshipRibbons) {
          ribbonPivot.add(rib);
        }
        this.ribbonFlow = createRibbonFlow(ribbonPivot, 1, this.hullLight);

        // Radiant 8-point golden starflare at the center of the quasicrystal starship (matches reference 7)
        const sfCanv = document.createElement('canvas');
        sfCanv.width = 256;
        sfCanv.height = 256;
        const sctx = sfCanv.getContext('2d');
        const sg = sctx.createRadialGradient(128, 128, 2, 128, 128, 92);
        sg.addColorStop(0.0, 'rgba(255,255,248,1.0)');
        sg.addColorStop(0.16, 'rgba(255,232,168,0.86)');
        sg.addColorStop(0.44, 'rgba(255,190,92,0.22)');
        sg.addColorStop(0.76, 'rgba(255,160,50,0.03)');
        sg.addColorStop(1.0, 'rgba(255,160,50,0.0)');
        sctx.fillStyle = sg;
        sctx.fillRect(0, 0, 256, 256);
        sctx.save();
        sctx.translate(128, 128);
        for (let k = 0; k < 4; k += 1) {
          sctx.rotate(Math.PI / 4);
          const lg = sctx.createLinearGradient(-104, 0, 104, 0);
          lg.addColorStop(0.0, 'rgba(255,220,140,0)');
          lg.addColorStop(0.46, 'rgba(255,242,195,0.68)');
          lg.addColorStop(0.5, 'rgba(255,255,250,0.98)');
          lg.addColorStop(0.54, 'rgba(255,242,195,0.68)');
          lg.addColorStop(1.0, 'rgba(255,220,140,0)');
          sctx.fillStyle = lg;
          sctx.fillRect(-104, k % 2 === 0 ? -2.2 : -1.1, 208, k % 2 === 0 ? 4.4 : 2.2);
        }
        sctx.restore();
        const sfTex = new THREE.CanvasTexture(sfCanv);
        sfTex.colorSpace = THREE.SRGBColorSpace;
        const coreFlare = new THREE.Sprite(new THREE.SpriteMaterial({
          map: sfTex,
          color: 0xffe8b2,
          transparent: true,
          opacity: 0.64,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        coreFlare.scale.set(0.72, 0.72, 1);
        model.add(coreFlare);
        this.starshipCoreFlare = coreFlare;
        coreFlare.visible = this.ribbonCore !== "refractive-star";

        // 移除与星核尖端错位的漂浮橙色光斑精灵，仅由 GLB 精准贴合的 12 芒尖端星点表现干净对称的星芒
        this.starshipVertexFlares = [];

        // 细腻金色星尘流光尾迹（替代生硬锥刺，静止/低速自动隐去，保持三叶对称完美轮廓）
        const wakeCount = 36;
        const wakePos = new Float32Array(wakeCount * 3);
        const wakeData = [];
        for (let wi = 0; wi < wakeCount; wi += 1) {
          const ph = wi / wakeCount;
          wakeData.push({ phase: ph, rad: 0.25 + (wi % 3) * 0.35, ang: (wi * 2.39996) });
          wakePos[wi * 3] = Math.cos(wi * 2.4) * 0.25;
          wakePos[wi * 3 + 1] = Math.sin(wi * 2.4) * 0.25;
          wakePos[wi * 3 + 2] = 1.0 + ph * 3.4;
        }
        const wakeGeo = new THREE.BufferGeometry();
        wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3));
        const wakeMat = new THREE.PointsMaterial({
          size: 0.16,
          map: sfTex,
          color: 0xffe09a,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        this.starshipDustWake = new THREE.Points(wakeGeo, wakeMat);
        this.starshipDustWakeData = wakeData;
        model.add(this.starshipDustWake);
        this.starshipWakeCone = null;

        this.carrierModel = model;
        this.shipGroup.add(model);
        this.#prepareFirstWarp();
        this.carrierPending = false;
      }, undefined, (error) => {
        this.carrierPending = false;
        console.warn('旗舰模型载入失败', error);
      });
    }
    if (this.colonyFleetUrl) {
      loader.load(this.colonyFleetUrl, (gltf) => {
        const sceneRoot = gltf.scene;
        const info = finishServiceModel(sceneRoot);
        this.colonyFleetTemplates = {
          shuttle: sceneRoot.getObjectByName('Fleet_Shuttle'),
          cargo: sceneRoot.getObjectByName('Fleet_Cargo'),
          tug: sceneRoot.getObjectByName('Fleet_Tug'),
        };
        this.celestialAssetReport.colonyFleet = {
          loaded: true,
          meshes: info.meshCount,
          materials: info.materials,
          parts: Object.entries(this.colonyFleetTemplates).filter(([, v]) => Boolean(v)).map(([k]) => k),
        };
        this.#populateColonyTraffic();
      });
    }
    if (this.frigateUrl) {
      loader.load(this.frigateUrl, (gltf) => {
        const patrol = gltf.scene;
        const info = finishServiceModel(patrol);
        this.celestialAssetReport.escortFrigate = {
          loaded: true,
          meshes: info.meshCount,
          materials: info.materials,
        };
        this.patrolTemplate = patrol;
        this.#populateColonyTraffic();
      });
    }
  }

  #createRestrainedNebula(pos, tintA, tintB, scale = [340, 210]) {
    const uTime = { value: 0 };
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(scale[0], scale[1]),
      new THREE.ShaderMaterial({
        uniforms: { uTime, uA: { value: new THREE.Color(tintA) }, uB: { value: new THREE.Color(tintB) } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.08;a*=0.5;} return v; }
          void main(){
            vec2 p = (vUv - 0.5) * 3.6;
            vec2 q = vec2(fbm(p + uTime * 0.01), fbm(p + vec2(5.2, 1.3)));
            vec2 r = vec2(fbm(p + 2.8 * q + vec2(1.7, 9.2)), q.y);
            float f = fbm(p + 2.4 * r);
            float edgeFade = smoothstep(1.0, 0.28, length(vUv - 0.5) * 2.0);
            float ridge = smoothstep(0.42, 0.86, f) * (1.0 - smoothstep(0.55, 0.90, q.x) * 0.65);
            vec3 col = mix(uA, uB, clamp(r.x * 1.1, 0.0, 1.0));
            gl_FragColor = vec4(col * 0.45, clamp(ridge * edgeFade * 0.42, 0.0, 0.45));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    mesh.position.set(...pos);
    this.systemGroup.add(mesh);
    this.animatedObjects.push({ uniformTime: uTime });
  }

  #createSubtleDustLane() {
    // 极低对比斜向深空星尘带（仅作氛围衬托，保留纯黑空域，绝不发灰洗白）
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 145),
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.08;a*=0.5;} return v; }
          void main(){
            vec2 p = (vUv - 0.5) * vec2(4.2, 1.6);
            float coreBand = exp(-pow((vUv.y - 0.5) * 4.2, 2.0));
            float dust = fbm(p * 1.8 + vec2(fbm(p * 0.9) * 1.4, 0.0));
            float rift = 1.0 - smoothstep(0.42, 0.68, fbm(p * 3.1 + vec2(2.4, 1.1))) * 0.65;
            float fadeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float lum = coreBand * fadeX * smoothstep(0.28, 0.82, dust) * rift;
            vec3 col = mix(vec3(0.032, 0.044, 0.072), vec3(0.11, 0.14, 0.20), lum);
            gl_FragColor = vec4(col * 0.28, clamp(lum * 0.30, 0.0, 0.26));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    mesh.position.set(-45, 22, -410);
    mesh.rotation.z = 0.34;
    this.systemGroup.add(mesh);
  }

  #buildStarMesh(radius, starColorHex, coronaColorHex, pos, opticalOnly = false, starMode = 'standard') {
    if (opticalOnly) {
      // 克制光学眩光 + 真实 3D 对流米粒光球本体与柔和日冕壳（远看不冲淡都市星/星港，近飞清晰可见太阳对流米粒、黑子与暖金临边昏暗）
      const opticalBodyR = Math.max(26, radius * 0.56);
      const optU = {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(starColorHex) },
        uColorB: { value: new THREE.Color(coronaColorHex) },
      };
      const opticalSphere = new THREE.Mesh(
        new THREE.SphereGeometry(opticalBodyR, 64, 48),
        new THREE.ShaderMaterial({
          uniforms: optU,
          vertexShader: `varying vec3 vN; varying vec3 vPos; void main(){ vN=normalize(normalMatrix*normal); vPos=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; varying vec3 vN; varying vec3 vPos;
            float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
            float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
            float fbm(vec3 p){ float v=0.0,a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.25;a*=0.5;} return v; }
            void main(){
              float vd = max(0.0, dot(vN, vec3(0.0, 0.0, 1.0)));
              float g1 = fbm(vPos * 10.5 + vec3(uTime * 0.032, -uTime * 0.022, uTime * 0.018));
              float g2 = fbm(vPos * 28.0 - vec3(uTime * 0.055, uTime * 0.038, -uTime * 0.03));
              float spots = smoothstep(0.66, 0.80, fbm(vPos * 5.2 + vec3(0.0, uTime * 0.008, 0.0)));
              float gran = clamp(0.62 + 0.34 * g1 + 0.16 * g2 - 0.36 * spots, 0.36, 1.12);
              float limb = pow(vd, 0.56);
              vec3 cCore = pow(max(uColorA, vec3(0.0)), vec3(1.15)) * vec3(1.06, 0.98, 0.88);
              vec3 cEdge = pow(max(uColorB, vec3(0.0)), vec3(1.25)) * vec3(1.18, 0.62, 0.24);
              vec3 col = mix(cEdge, cCore, limb) * gran;
              col += cEdge * pow(1.0 - vd, 3.2) * 0.55;
              float cells = fbm(vPos*91.+g1*5.+g2*3.+uTime*.12);
              float network = smoothstep(.4,.71,cells+.11*g2);
              col *= .51+.76*network;
              col += cEdge * (.42*network + .14);
              gl_FragColor = vec4(col, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      opticalSphere.position.copy(pos);
      this.systemGroup.add(opticalSphere);
      this.animatedObjects.push({ uniformTime: optU.uTime });

      // 柔和立体日冕大气外晕壳（内紧贴光球面明亮、向外缘按 pow(vdn, 3.4) 指数淡出至 0，彻底避免玻璃泡硬外轮廓）
      const coronaShell = new THREE.Mesh(
        new THREE.SphereGeometry(opticalBodyR * 1.42, 48, 32),
        new THREE.ShaderMaterial({
          uniforms: { uEdge: { value: new THREE.Color(coronaColorHex) } },
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
          vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
          fragmentShader: `
            uniform vec3 uEdge; varying vec3 vN; varying vec3 vV;
            void main(){
              float vdn = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
              float glow = pow(vdn, 3.4) * 0.62;
              if (glow < 0.003) discard;
              vec3 col = mix(vec3(1.0, 0.78, 0.42), uEdge, 0.45);
              gl_FragColor = vec4(col, clamp(glow, 0.0, 0.56));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      coronaShell.position.copy(pos);
      this.systemGroup.add(coronaShell);

      const glare = new THREE.Mesh(
        new THREE.PlaneGeometry(110, 110),
        new THREE.ShaderMaterial({
          uniforms: { uWarm: { value: new THREE.Color(coronaColorHex) }, uCore: { value: new THREE.Color(starColorHex) } },
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform vec3 uWarm; uniform vec3 uCore; varying vec2 vUv;
            void main(){
              float d = length(vUv);
              float core = exp(-d * 18.0) * 0.72;
              float halo = exp(-d * 5.8) * 0.34;
              float diag = exp(-abs(vUv.y + vUv.x * 0.42) * 20.0) * exp(-d * 4.2) * 0.14;
              float veil = exp(-d * 3.8) * 0.008;
              float fade = smoothstep(1.0, 0.22, d);
              vec3 warmGold = pow(uWarm, vec3(1.35)) * vec3(1.18, 0.88, 0.52);
              vec3 coreCol = pow(uCore, vec3(1.15)) * 1.15;
              vec3 col = warmGold * (halo + diag + veil) + coreCol * core;
              gl_FragColor = vec4(col * fade, clamp((core + halo + diag + veil) * fade, 0.0, 0.72));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      glare.position.copy(pos);
      this.systemGroup.add(glare);
      this.animatedObjects.push({ obj: glare, billboard: true });
      if (!this.primaryStarCoronas) this.primaryStarCoronas = [];
      this.primaryStarCoronas.push({ mesh: glare, pos: pos.clone(), baseSize: 110, isOptical: true });
      return;
    }

    // 对流米粒与黑子细节 + 物理级临边昏暗（补齐统一 ToneMapping 与 sRGB，支持红超巨星/红巨星巨型沸腾对流斑、蓝超巨星电光色球与红矮星耀斑）
    const isRedSupergiant = starMode === 'redSupergiant';
    const isRedGiant = starMode === 'redGiant';
    const isRedDwarf = starMode === 'redDwarf';
    const starModeVal = (isRedSupergiant || isRedGiant) ? 1.0 : (isRedDwarf ? 2.0 : 0.0);
    const starU = {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(starColorHex) },
      uColorB: { value: new THREE.Color(coronaColorHex) },
      uMode: { value: starModeVal },
    };
    const starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: starU,
        vertexShader: `varying vec3 vN; varying vec3 vPos; void main(){ vN=normalize(normalMatrix*normal); vPos=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uMode; varying vec3 vN; varying vec3 vPos;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float fbm(vec3 p){ float v=0.0,a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.22;a*=0.5;} return v; }
          void main(){
            float vd = max(0.0, dot(vN, vec3(0, 0, 1)));
            vec3 cA = pow(max(uColorA, vec3(0.0)), vec3(1.5));
            vec3 cB = pow(max(uColorB, vec3(0.0)), vec3(1.65));
            vec3 col;
            if (uMode > 0.5 && uMode < 1.5) {
              // 参宿四红超巨星：行星尺度的巨型沸腾对流细胞 + 深暗冷却壳斑 + 炽金热羽流裂隙
              float boilWarp = fbm(vPos * 2.2 + vec3(uTime * 0.018, -uTime * 0.012, uTime * 0.015));
              float giantCell = fbm(vPos * 2.85 + vec3(boilWarp * 1.65) - vec3(0.0, uTime * 0.022, 0.0));
              float finePlume = noise(vPos * 14.0 + vec3(boilWarp * 2.8) + uTime * 0.04);
              float coolPatch = smoothstep(0.42, 0.72, fbm(vPos * 2.1 - vec3(uTime * 0.01)));
              float hotVent = smoothstep(0.62, 0.86, giantCell * 0.75 + finePlume * 0.25);
              vec3 darkCrimson = vec3(0.22, 0.028, 0.008);
              vec3 deepEmber = vec3(0.76, 0.14, 0.022);
              vec3 brightOrange = vec3(1.22, 0.44, 0.075);
              vec3 hotGold = vec3(1.58, 0.96, 0.42);
              col = mix(darkCrimson, deepEmber, smoothstep(0.18, 0.55, giantCell));
              col = mix(col, brightOrange, smoothstep(0.46, 0.78, giantCell));
              col = mix(col, hotGold, hotVent * (0.45 + 0.55 * vd));
              // Smaller convection ridges are tied to the rotating surface, never to screen UV.
              vec3 cellPos = normalize(vPos) * 52.0 + vec3(giantCell, finePlume, boilWarp) * 3.6;
              float ember = noise(cellPos + vec3(0.0, uTime * 0.09, 0.0));
              float granules = noise(cellPos * 3.3 - uTime * 0.12);
              float fracture = smoothstep(0.5, 0.83, 0.65 * ember + 0.35 * granules);
              col *= mix(0.58, 1.32, ember) * (0.78 + 0.44 * granules);
              col += hotGold * fracture * (0.05 + 0.4 * giantCell);
              col *= mix(1.0, 0.42, coolPatch * 0.65);
              float limbDark = mix(0.32, 1.12, pow(vd, 0.68));
              col *= limbDark;
              // 外缘暗红炽热尘埃色球辉边
              col += vec3(0.55, 0.08, 0.015) * pow(1.0 - vd, 3.0) * (0.65 + 0.35 * finePlume);
            } else if (uMode >= 1.5) {
              // M8V 超冷红矮星：深红暗星斑 + 局部磁暴耀斑亮斑
              vec3 qPos = vPos * 6.0 + vec3(fbm(vPos * 8.5 + uTime * 0.035) * 1.35);
              float plasma = fbm(qPos) * 0.65 + noise(vPos * 26.0 - uTime * 0.06) * 0.35;
              float darkSpot = smoothstep(0.54, 0.76, fbm(vPos * 4.2 - uTime * 0.018));
              float flareKnot = smoothstep(0.76, 0.92, fbm(vPos * 7.5 + vec3(uTime * 0.05)));
              vec3 cDeep = vec3(0.38, 0.045, 0.018);
              vec3 cWarm = mix(cB * 1.15, cA * 1.05, 0.55);
              vec3 cHot = vec3(1.42, 0.72, 0.38);
              col = mix(cDeep, cWarm, smoothstep(0.0, 0.55, vd)) * (0.58 + 0.72 * plasma);
              col *= (1.0 - darkSpot * 0.58);
              col += cHot * flareKnot * (0.45 + 0.55 * vd) * 0.85;
            } else {
              vec3 qPos = vPos * 7.2 + vec3(fbm(vPos * 10.5 + uTime * 0.03) * 1.25);
              float plasma = fbm(qPos) * 0.68 + noise(vPos * 34.0 - uTime * 0.06) * 0.32;
              float spots = smoothstep(0.60, 0.80, fbm(vPos * 4.8 - uTime * 0.015));
              // 高温 O/B 型蓝超巨星独立电光青蓝临边色球，避免中心灰白平淡
              float isHotBlue = step(uColorA.r * 0.96, uColorA.b);
              vec3 hotBlueCore = vec3(0.92, 0.97, 1.15) * 1.12;
              vec3 hotBlueMid = vec3(0.38, 0.78, 1.25);
              vec3 hotBlueLimb = vec3(0.06, 0.32, 0.78);
              vec3 hdrCore = mix(mix(cA, vec3(1.0, 0.94, 0.80), 0.32) * 1.24, hotBlueCore, isHotBlue);
              vec3 midFlame = mix(mix(cB * 1.15, cA * 0.92, 0.52), hotBlueMid, isHotBlue);
              vec3 limb = mix(cB * 0.42, hotBlueLimb, isHotBlue);
              float centerWeight = pow(vd, mix(1.35, 1.08, isHotBlue));
              vec3 baseSolar = mix(limb, midFlame, smoothstep(0.0, 0.48, vd));
              baseSolar = mix(baseSolar, hdrCore, centerWeight);
              col = baseSolar * (0.62 + 0.64 * plasma) * (1.0 - spots * mix(0.64, 0.42, isHotBlue));
              col += hotBlueMid * pow(1.0 - vd, 2.8) * 0.55 * isHotBlue;
            }
            float swirl = noise(vPos*12.+uTime*.032);
            float cells = fbm(vPos*70.+swirl*4.5+uTime*.12);
            float micro = noise(vPos*212.+cells*6.-uTime*.23);
            float facula = smoothstep(.34,.69,cells+.135*micro);
            float exposure = 1.-smoothstep(.012,.045,length(fwidth(vPos)));
            vec3 amber = mix(cB, cA, .27);
            vec3 granulation = mix(amber*.36,col*1.37,facula)*(.81+micro*.32);
            col = mix(col,granulation,exposure*(uMode>.5?.42:.71));
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    starMesh.position.copy(pos);
    this.systemGroup.add(starMesh);
    this.animatedObjects.push({ uniformTime: starU.uTime });

    // 参宿四专属：非对称红巨星抛射尘埃星风壳层（内浓外按 pow(facing, 2.8) 指数平滑归零，彻底消灭玻璃泡硬外轮廓）
    if (isRedSupergiant) {
      const shellU = { uTime: { value: 0 } };
      const dustShell = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.82, 48, 36),
        new THREE.ShaderMaterial({
          uniforms: shellU,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.BackSide,
          vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vPos; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); vPos = normalize(position); gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `
            uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vPos;
            float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
            float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
            void main(){
              float vdn = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
              // 外缘 vdn -> 0 指数衰减为绝对零，光球近旁尘云丰盈绵密
              float radialFade = pow(vdn, 2.85);
              float plume = noise(vPos * 3.8 + vec3(uTime * 0.022, -uTime * 0.014, 0.0)) * 0.62
                + noise(vPos * 8.6 - vec3(0.0, uTime * 0.036, uTime * 0.02)) * 0.38;
              float asym = 0.45 + 0.55 * smoothstep(-0.35, 0.72, dot(vPos, normalize(vec3(0.62, 0.38, -0.68))));
              vec3 col = mix(vec3(0.58, 0.10, 0.022), vec3(1.12, 0.42, 0.09), plume);
              float filaments = noise(vPos * 28.0 + plume * 5.2 - uTime * 0.05);
              float alpha = radialFade * smoothstep(0.24, 0.88, plume + filaments * 0.22) * asym * 0.52;
              if (alpha < 0.003) discard;
              gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.48));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      dustShell.position.copy(pos);
      dustShell.scale.set(1.14, 0.96, 1.08);
      this.systemGroup.add(dustShell);
      this.animatedObjects.push({ obj: dustShell, rotY: 0.012, uniformTime: shellU.uTime });
    }

    // 动态太阳耀斑磁拱（视角法线 Fresnel 柔边等离子拱弧，按恒星色温染色，消除白铁丝硬环感）
    const flareU = { uTime: { value: 0 }, uColor: { value: new THREE.Color(coronaColorHex) }, uCore: { value: new THREE.Color(starColorHex) } };
    const flareMat = new THREE.ShaderMaterial({
      uniforms: flareU,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uColor; uniform vec3 uCore; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float archFade = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.1415926), 1.35);
          float viewSoft = pow(abs(dot(normalize(vN), normalize(vV))), 1.55);
          float pulse = 0.62 + 0.38 * sin(uTime * 1.45 + vUv.x * 9.0);
          float filament = 0.52 + 0.48 * sin(vUv.x * 46.0 - uTime * 1.8 + vUv.y * 19.0);
          vec3 col = mix(uColor * 1.25, uCore * 1.05, viewSoft * 0.48);
          float a = clamp(archFade * viewSoft * (0.65 + 0.35 * filament) * pulse * 0.56, 0.0, 0.68);
          if (a < 0.003) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const flarePivot = new THREE.Group();
    flarePivot.position.copy(pos);
    const flareAngles = [
      { az: 0.4, el: 0.25, tilt: 0.3, scale: 0.36 },
      { az: 2.55, el: -0.35, tilt: -0.4, scale: 0.42 },
      { az: 4.5, el: 0.18, tilt: 0.55, scale: 0.32 },
    ];
    for (const fa of flareAngles) {
      const loopMesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius * fa.scale, radius * 0.032, 14, 48, Math.PI),
        flareMat,
      );
      const holder = new THREE.Group();
      holder.rotation.set(fa.el, fa.az, fa.tilt);
      loopMesh.position.set(radius * 0.94, 0, 0);
      loopMesh.rotation.z = -Math.PI * 0.5;
      holder.add(loopMesh);
      flarePivot.add(holder);
    }
    this.systemGroup.add(flarePivot);
    this.animatedObjects.push({ obj: flarePivot, rotY: 0.045, uniformTime: flareU.uTime });

    // 柔顺日冕耀晕与克制光学衍射条纹（收紧背景衰减，保留星体近旁璀璨日冕同时还深空纯净星海）
    const coronaSize = radius * 5.2;
    const corona = new THREE.Mesh(
      new THREE.PlaneGeometry(coronaSize, coronaSize),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(coronaColorHex) }, uCore: { value: new THREE.Color(starColorHex) } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uColor; uniform vec3 uCore; varying vec2 vUv;
          void main(){
            float d = length(vUv);
            float radial = exp(-d * 6.8) * 0.54 + exp(-d * 3.8) * 0.14;
            float spikeH = exp(-abs(vUv.y) * 115.0) * exp(-abs(vUv.x) * 5.8) * 0.42;
            float spikeV = exp(-abs(vUv.x) * 125.0) * exp(-abs(vUv.y) * 7.2) * 0.24;
            float fade = smoothstep(0.95, 0.22, d);
            vec3 cWarm = pow(max(uColor, vec3(0.0)), vec3(1.4));
            vec3 cCore = pow(max(uCore, vec3(0.0)), vec3(1.2));
            vec3 col = mix(cWarm, cCore, exp(-d * 6.0));
            float a = clamp((radial * 0.68 + spikeH + spikeV) * fade, 0.0, 0.72);
            if (a < 0.003) discard;
            gl_FragColor = vec4(col * 0.88, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    corona.position.copy(pos);
    this.systemGroup.add(corona);
    if (!this.primaryStarCoronas) this.primaryStarCoronas = [];
    this.primaryStarCoronas.push({ mesh: corona, pos: pos.clone(), baseSize: coronaSize });
  }

  #buildMegaStation(spec) {
    const group = new THREE.Group();
    const spinGroup = new THREE.Group();
    const isColonyCity = spec.id === 'imp-station';
    const isOutpost = Boolean(spec.isOutpost);
    if (isColonyCity) {
      // 沿进港方向布置开放航道，保持追尾视角可见两侧甲板
      spinGroup.rotation.set(0.46, Math.atan2(this.undockState.gateFwd.x, this.undockState.gateFwd.z) + Math.PI, 0, 'YXZ');
      this.colonyStationSpinGroup = spinGroup;
    } else if (isOutpost) {
      spinGroup.rotation.set(0.18, 0.42, -0.14);
    } else {
      spinGroup.rotation.set(0.14, 0.16, -0.04);
    }
    group.add(spinGroup);

    const cityScale = isColonyCity ? harbourScale : (isOutpost ? 2.55 : 2.8);
    const assetUrl = isOutpost && this.outpostUrl ? this.outpostUrl : this.stationUrl;

    if (assetUrl) {
      getSharedGLTFLoader().load(assetUrl, (gltf) => {
        if (group.parent !== this.systemGroup) return;
        gltf.scene.scale.setScalar(cityScale);
        const info = isOutpost ? finishServiceModel(gltf.scene) : this.#applyElysanthemDialect(gltf.scene, {
          pearlEmissive: isColonyCity ? 0.92 : 1.16,
          pearlEnv: 1.52,
        });
        spinGroup.add(gltf.scene);
        this.#primeShaders([gltf.scene], !isOutpost);
        if (isOutpost) {
          this.celestialAssetReport.researchOutpost = {
            loaded: true,
            meshes: info.meshCount,
            materials: info.materials,
          };
        } else {
          this.celestialAssetReport.atlasStation = {
            loaded: true,
            meshes: info.meshCount,
            materials: info.materials,
            hasTwinArcs: Boolean(gltf.scene.getObjectByName('Upper_Arc') && gltf.scene.getObjectByName('Lower_Arc')),
          };
        }
      });
    }

    if (isColonyCity) {
      // 局部工作照明灯（不洗白深空，仅按功能照亮深空泊位内部结构、外缘货港作业台与中心广场暗侧）
      const berthWorkLight = new THREE.PointLight(0xffedd5, 2.8, 125, 1.4);
      berthWorkLight.position.set(0, -14.5, 42.0);
      spinGroup.add(berthWorkLight);

      const cargoWorkLight = new THREE.PointLight(0xfef3c7, 2.4, 105, 1.4);
      cargoWorkLight.position.set(48.0, 14.0, -8.0);
      spinGroup.add(cargoWorkLight);

      const plazaRimLight = new THREE.PointLight(0x38bdf8, 2.2, 150, 1.3);
      plazaRimLight.position.set(0.0, 22.0, 18.0);
      spinGroup.add(plazaRimLight);

      // 交通群组直接挂载到 spinGroup 下（缩放为 cityScale，保证航线坐标与各接口开口 100% 精准咬合）
      this.trafficGroup = new THREE.Group();
      this.trafficGroup.scale.setScalar(cityScale);
      spinGroup.add(this.trafficGroup);
      // A travelling pair of low guide lights on each gallery. These are
      // self-lit markers, so no additional light slots or shader variants.
      const guides = new THREE.InstancedMesh(
        new THREE.SphereGeometry(.052, 8, 6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.8, .62) }), 4,
      );
      guides.frustumCulled = false;
      const matrix = new THREE.Matrix4();
      const guidePoint = new THREE.Vector3();
      let elapsed = 0;
      this.animatedObjects.push({ update(dt) {
        elapsed += dt;
        for (let i = 0; i < 4; i++) {
          const side = i < 2 ? -1 : 1;
          const phase = (elapsed / 22 + (i % 2) * .5) % 1;
          const angle = (phase - .5) * 128;
          const scale = Math.min(1, phase * 16, (1 - phase) * 16);
          harbourPoint(side, angle, -.98 * harbourHalfWidth(angle), .24, guidePoint);
          guides.setMatrixAt(i, matrix.makeScale(scale, scale, scale).setPosition(guidePoint));
        }
        guides.instanceMatrix.needsUpdate = true;
      } });
      guides.scale.setScalar(cityScale);
      spinGroup.add(guides);

      // 根据城市实际世界变换矩阵计算旗舰深空泊位坐标与出港净空矢量
      group.position.set(...spec.pos);
      group.updateMatrixWorld(true);
      const localBerthOrigin = new THREE.Vector3(0, -6.4 * cityScale, 12.6 * cityScale);
      const localBerthFwd = new THREE.Vector3(0, 0, 1);
      const localBerthUp = new THREE.Vector3(0, 1, 0);
      const localBerthRight = new THREE.Vector3(1, 0, 0);
      spinGroup.updateMatrixWorld(true);
      const worldMat = spinGroup.matrixWorld;
      const normalMat = new THREE.Matrix3().getNormalMatrix(worldMat);

      this.undockState.berthOrigin.copy(localBerthOrigin).applyMatrix4(worldMat);
      this.undockState.berthFwd.copy(localBerthFwd).applyMatrix3(normalMat).normalize();
      this.undockState.berthUp.copy(localBerthUp).applyMatrix3(normalMat).normalize();
      this.undockState.berthRight.copy(localBerthRight).applyMatrix3(normalMat).normalize();

      this.#populateColonyTraffic();
    } else if (spec.showHoloGates !== false) {
      // Holographic Docking Approach Gates flanking Station Drydock Bays
      const gateFramePts = [
        new THREE.Vector3(-1.4, -0.75, 0),
        new THREE.Vector3(1.4, -0.75, 0),
        new THREE.Vector3(1.4, 0.75, 0),
        new THREE.Vector3(-1.4, 0.75, 0),
      ];
      const holoGeo = new THREE.BufferGeometry().setFromPoints(gateFramePts);
      for (let g = 0; g < 6; g += 1) {
        const holoMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 - g * 0.05 });
        const gateL = new THREE.LineLoop(holoGeo, holoMat);
        gateL.position.set(16 + g * 5.8, -1.5, 16 + g * 4.2);
        gateL.lookAt(36, -5, 34);
        spinGroup.add(gateL);
      }

      // Dual-Lane High-Density Shuttle Traffic Streamlights (36 inbound Cyan + outbound Warm Gold crafts)
      const shuttleGeo = new THREE.SphereGeometry(0.14, 6, 6);
      const matOut = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.45, 0.65) });
      const matIn = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.6, 2.1) });
      for (let i = 0; i < 36; i += 1) {
        const inbound = i % 2 === 0;
        const s = new THREE.Mesh(shuttleGeo, inbound ? matIn : matOut);
        spinGroup.add(s);
        this.shuttleTracks.push({
          mesh: s,
          phase: i / 36,
          speed: (inbound ? -1 : 1) * (0.14 + (i % 5) * 0.025),
          laneOffset: (inbound ? 1.05 : -1.05) + ((i % 3) - 1) * 0.35,
        });
      }
    }

    group.position.set(...spec.pos);
    if (isColonyCity) {
      this.colonyStationGroup = group;
      this.#attachColonyComplex(group);
    }
    return group;
  }

  // 电影级超巨构专属 2048px 程序化暗钛装甲 + 微米暖金灯海 PBR 图集（1:40 世界尺度，彻底告别过密糊噪点）
  #getMegastructureAtlas() {
    if (this._megaAtlas) return this._megaAtlas;
    const size = 2048;
    const cMap = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    const cEmi = document.createElement('canvas');
    cMap.width = cBmp.width = cEmi.width = size;
    cMap.height = cBmp.height = cEmi.height = size;
    const mCtx = cMap.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    const eCtx = cEmi.getContext('2d');

    // 1. 电影冷峻钛银×暗钛底色与凹凸基准
    mCtx.fillStyle = '#384454';
    mCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);

    let seed = 4099;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 2. 多尺度钛金属装甲镶嵌板块（大→中→小层次，清冷金属质感+锐利接缝）
    for (let i = 0; i < 680; i += 1) {
      const w = 24 + Math.floor(rnd() * 140);
      const h = 16 + Math.floor(rnd() * 88);
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const lum = 44 + Math.floor(rnd() * 48);
      const bVal = 92 + Math.floor(rnd() * 96);
      mCtx.fillStyle = `rgb(${lum}, ${lum + 8}, ${lum + 18})`;
      mCtx.fillRect(x, y, w, h);
      mCtx.strokeStyle = '#141a24';
      mCtx.lineWidth = 2;
      mCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x, y, w, h);
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x, y, w, h);
    }

    // 3. 精细工程甲板分隔线与散热百叶格栅带
    mCtx.strokeStyle = 'rgba(12, 18, 28, 0.78)';
    bCtx.strokeStyle = '#1a1a1a';
    for (let y = 0; y < size; y += 32) {
      const major = y % 128 === 0;
      mCtx.lineWidth = major ? 3.5 : 1.2;
      mCtx.beginPath(); mCtx.moveTo(0, y); mCtx.lineTo(size, y); mCtx.stroke();
      bCtx.lineWidth = major ? 4 : 1.5;
      bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(size, y); bCtx.stroke();
    }

    // 4. 像素级微米暖金/冷白城市灯窗集群（按建筑群疏密节奏成行闪烁，真正在远近景建立 50km 尺度感！）
    for (let row = 8; row < size; row += 32) {
      if (rnd() < 0.28) continue;
      let x = Math.floor(rnd() * 32);
      while (x < size - 24) {
        const clusterW = 24 + Math.floor(rnd() * 110);
        if (rnd() < 0.62) {
          for (let px = x; px < Math.min(size - 4, x + clusterW); px += 6) {
            if (rnd() < 0.25) continue;
            const cPick = rnd();
            eCtx.fillStyle = cPick < 0.78
              ? '#ffd68a'
              : (cPick < 0.94 ? '#dbeeff' : '#ff8c42');
            eCtx.fillRect(px, row + 6, 3, 2);
            if (rnd() < 0.55) eCtx.fillRect(px, row + 13, 3, 2);
            if (rnd() < 0.30) eCtx.fillRect(px, row + 20, 2, 2);
          }
        }
        x += clusterW + 24 + Math.floor(rnd() * 90);
      }
    }

    const wrap = (canvas, isSRGB) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 1); // 配合 Blender uv_scale=0.025 -> 每 40 世界单位精准平铺 1 次！
      tex.anisotropy = 8;
      if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    this._megaAtlas = {
      map: wrap(cMap, true),
      bumpMap: wrap(cBmp, false),
      emissiveMap: wrap(cEmi, true),
    };
    return this._megaAtlas;
  }

  // 28,000 × 2,800 km 旋转母港（1 单位 = 10 km，半径 1400，半宽 140）
  #attachColonyComplex(stationGroup) {
    this.colonyDistricts = [];
    this.elevatorCars = [];

    const complex = new THREE.Group();
    stationGroup.add(complex);
    this.portComplex = complex;

    if (!this._orbitalSpaceEnv && this.renderer) {
      this._orbitalSpaceEnv = createOrbitalSpaceEnv(THREE, this.renderer);
    }
    if (this._orbitalSpaceEnv) {
      this.scene.environment = this._orbitalSpaceEnv;
    }

    // 母港中心与轴向（与都市星 (260,-23,-163), R=195 保持 >820 单位净空）
    const oc = new THREE.Vector3(-2150, 140, -320);
    const axThree = new THREE.Vector3(0.38, 0.16, -0.91).normalize();
    const ringQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axThree);
    const ringRoot = new THREE.Group();
    ringRoot.position.copy(oc);
    ringRoot.quaternion.copy(ringQuat);
    complex.add(ringRoot);
    this.homeportRingRoot = ringRoot;
    this.homeportCityFailed = !this.colonyComplexUrl;
    this.ringRailTour?.attachToRing(ringRoot);
    this.ringWondersPhenomena = buildRingWondersPhenomena(THREE, ringRoot);
    this.homeportCenterLocal = oc.clone();
    this.homeportAxisLocal = axThree.clone();
    this.resonanceController = buildHomeportResonanceBeacons(THREE, ringRoot, {
      archive: this.archiveStore,
      onResonate: (beacon, newlyDiscovered) => {
        this.lastResonanceEvent = { id: beacon.id, name: beacon.name, desc: beacon.desc, newlyDiscovered, ts: Date.now() };
        this.onResonanceTrigger?.(beacon, newlyDiscovered);
        this.onStateChange?.(this.getStatus());
      },
    });

    const planetLocalC = new THREE.Vector3(260, -23, -163);
    const megaKeyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    megaKeyLight.position.set(-2200, 900, 1200);
    complex.add(megaKeyLight);
    this._ringMegaKeyLight = megaKeyLight;

    const megaPlanetBounce = new THREE.DirectionalLight(0x4b94e0, 0.52);
    megaPlanetBounce.position.copy(planetLocalC);
    complex.add(megaPlanetBounce);
    this._ringMegaBounceLight = megaPlanetBounce;

    const megaWarmRim = new THREE.DirectionalLight(0xffcb78, 0.92);
    megaWarmRim.position.set(800, 600, 900);
    complex.add(megaWarmRim);
    this._ringMegaWarmRim = megaWarmRim;

    if (this.colonyComplexUrl) {
      installPortLights(THREE, ringRoot);
      const terrain = prepareRingTerrain();
      getSharedGLTFLoader().load(this.colonyComplexUrl, async (gltf) => {
        const layers = await terrain;
        if (this.homeportRingRoot !== ringRoot || !stationGroup.parent) return;
        const model = gltf.scene;
        model.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          const mName = o.material.name || o.name || '';
          if (mName.includes('Ring_PearlShell')) {
            o.material.metalness = 0.14;
            o.material.roughness = 0.22;
            o.material.emissiveIntensity = 1.32;
            o.material.envMapIntensity = 1.55;
            for (const tex of [o.material.map, o.material.emissiveMap]) {
              if (tex) {
                tex.wrapS = THREE.RepeatWrapping;
                tex.anisotropy = 16;
                tex.repeat.set(3, 1);
                tex.needsUpdate = true;
              }
            }
            applyPearlShellDetail(o.material);
          } else if (mName.includes('Ring_InnerMasterplan')) {
            if (!this.harmonicInnerWall) {
              this.harmonicInnerWall = createHarmonicInnerWallMaterial(THREE, layers);
            }
            o.material = this.harmonicInnerWall.material;
            o.material.needsUpdate = true;
          } else if (mName.includes('Port_Glazing')) {
            if (o.name === 'Ring_Fresnel_Shield') {
              // 移除冗余的内壁整圈毛玻璃遮罩，确保环内空气腔体视野完全清澈
              o.visible = false;
            } else {
              if (!this._fresnelGlazingMat) {
                this._fresnelGlazingMat = createFresnelGlazingMaterial(THREE);
              }
              o.material = this._fresnelGlazingMat;
            }
          } else if (mName.includes('Port_BearingField')) {
            o.material.color.setHex(0x88dcff);
            o.material.emissive.setHex(0x4bc0ff);
            o.material.transparent = true;
            o.material.opacity = 0.24;
            o.material.blending = THREE.AdditiveBlending;
            o.material.side = THREE.DoubleSide;
            o.material.depthWrite = false;
            o.material.emissiveIntensity = 0.92;
            o.material.needsUpdate = true;
            this.ringBearingMeshes.push({ mesh: o, mat: o.material, baseOpacity: 0.24 });
            // Golden-ratio harmonic counter-rotation for coaxial bearing rings
            if (o.name.includes('Ring_Bearing_Coax')) {
              const tier = o.name.endsWith('_0') ? 0 : (o.name.endsWith('_1') ? 1 : 2);
              const omega = [0.06, -0.06 / 1.618, 0.06 / (1.618 * 1.618)][tier];
              this.animatedObjects.push({ update(dt) { o.rotation.y += omega * dt; } });
            }
          } else if (mName.includes('Port_HangarWarm')) {
            o.material.emissiveIntensity = 1.95;
            o.material.needsUpdate = true;
          }
        });

        // Queue shell programs together, before building the city, instead of
        // waiting on a separate first draw for each material.
        this.#primeShaders([model], true);
        const city = buildPortCityBatches({
          THREE,
          ringRoot,
          model,
          animatedObjects: this.animatedObjects,
        });
        ringRoot.add(model);
        const stage = this.stagedSystem;
        const assemble = () => {
          if (this.homeportRingRoot !== ringRoot || !stationGroup.parent) return;
          const deadline = performance.now() + 5;
          do {
            const step = city.next();
            if (step.done) {
              this.cityStats = step.value;
              if (stage) stage.cityPending = false;
              return;
            }
          } while (!stage || performance.now() < deadline);
          requestAnimationFrame(assemble);
        };
        if (stage) requestAnimationFrame(assemble);
        else assemble();
      }, undefined, (error) => {
        if (this.homeportRingRoot === ringRoot && this.stagedSystem) this.stagedSystem.cityPending = false;
        if (this.homeportRingRoot === ringRoot) this.homeportCityFailed = true;
        console.warn('母港模型载入失败', error);
      });
    }

    // 1. 双圆形切面透明防护罩（y = +35 与 y = -35 两个直径 28,000 km 端面切口，留出中心同轴轴承通道）
    this.ringShieldUniforms = {
      uTime: { value: 0 },
      uShipLocalPos: { value: new THREE.Vector3(0, 9999, 0) },
      uCrossFlash: { value: 0 },
    };
    const endShieldMat = new THREE.ShaderMaterial({
      uniforms: this.ringShieldUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uShipLocalPos;
        uniform float uCrossFlash;
        varying vec3 vLocalPos;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          // 双圆形切面防护罩：100% 透明不反光，仅极细外缘边界和飞船贴近穿盾瞬间产生微弱能量涟漪
          float r = length(vLocalPos.xy);
          float rNorm = clamp(r / 1390.0, 0.0, 1.0);
          float outerSeal = exp(-pow((1.0 - rNorm) / 0.0018, 2.0));
          float innerSeal = exp(-pow(rNorm / 0.0035, 2.0));

          vec2 shipXZ = vec2(uShipLocalPos.x, -uShipLocalPos.z);
          float planeDist = abs(abs(uShipLocalPos.y) - 140.0);
          float prox = exp(-planeDist / 4.8);
          float dShip = length(vLocalPos.xy - shipXZ);
          float ripple = sin(dShip * 0.25 - uTime * 6.5) * 0.5 + 0.5;
          float shipGlow = (prox * 0.35 + uCrossFlash) * exp(-dShip / 36.0) * (0.4 + 0.6 * ripple);

          vec3 iceBlue = vec3(0.55, 0.85, 1.0);
          vec3 warmGold = vec3(1.0, 0.88, 0.62);
          vec3 col = mix(iceBlue, warmGold, outerSeal * 0.65 + shipGlow * 0.35);

          float alpha = clamp(outerSeal * 0.10 + innerSeal * 0.08 + shipGlow * 0.38, 0.0, 0.38);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const shieldGeo = new THREE.RingGeometry(5.8, 1390.2, 144, 6);
    for (const [sName, yPos] of [['Ring_EndShield_Pos', 140.0], ['Ring_EndShield_Neg', -140.0]]) {
      const shieldMesh = new THREE.Mesh(shieldGeo, endShieldMat);
      shieldMesh.name = sName;
      shieldMesh.rotation.x = -Math.PI / 2;
      shieldMesh.position.y = yPos;
      shieldMesh.renderOrder = 6;
      ringRoot.add(shieldMesh);
    }

    // 1.5 低空微气候丝绸薄云带（悬浮于内壁 R=1384.8，覆盖 y ∈ [-130, +130]，远景 d>1400 自动隐退，绝不发白遮挡）
    this.ringLowCloudUniforms = {
      uTime: { value: 0 },
      uLodAlpha: { value: 1.0 },
    };
    const lowCloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: this.ringLowCloudUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uLodAlpha;
        varying vec2 vUv;
        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }
        float fbm3(vec2 p) {
          float v = 0.0;
          float amp = 0.55;
          for (int i = 0; i < 3; i++) {
            v += amp * vnoise(p);
            p = p * 2.07 + vec2(11.3, 7.1);
            amp *= 0.5;
          }
          return v;
        }
        void main() {
          if (uLodAlpha < 0.004) discard;
          // 周期绕环 UV，沿切向极缓慢飘移
          vec2 p = vec2(vUv.x * 48.0 + uTime * 0.008, vUv.y * 10.0);
          float n1 = fbm3(p);
          float n2 = fbm3(p * 1.9 + vec2(-uTime * 0.012, 3.7));
          float wisps = smoothstep(0.54, 0.84, n1 * 0.68 + n2 * 0.32);
          float edgeFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float alpha = wisps * edgeFade * 0.24 * uLodAlpha;
          if (alpha < 0.004) discard;
          vec3 cloudCol = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.97, 0.92), n2);
          gl_FragColor = vec4(cloudCol, alpha);
        }
      `,
    });
    const lowCloudGeo = new THREE.CylinderGeometry(1384.8, 1384.8, 260.0, 128, 1, true);
    const lowCloudMesh = new THREE.Mesh(lowCloudGeo, lowCloudMat);
    lowCloudMesh.name = 'Ring_LowClimate_SilkClouds';
    lowCloudMesh.renderOrder = 5;
    ringRoot.add(lowCloudMesh);
    this.ringLowCloudMesh = lowCloudMesh;

    // 2. 全空间悬浮空气星尘（零雾墙、零反光、深空透亮，覆盖 2,800 km 全腔体空气）
    this.ringAirUniforms = {
      uTime: { value: 0 },
      uInAirBoost: { value: 0 },
    };
    const airMoteCount = 3500;
    const airMotePos = new Float32Array(airMoteCount * 3);
    const airMoteCol = new Float32Array(airMoteCount * 3);
    let mSeed = 42071;
    const mRand = () => {
      mSeed = (mSeed * 16807) % 2147483647;
      return (mSeed - 1) / 2147483646;
    };
    for (let i = 0; i < airMoteCount; i += 1) {
      const a = mRand() * Math.PI * 2;
      const r = Math.sqrt(mRand()) * 1370.0 + 10.0;
      const y = (mRand() - 0.5) * 268.0;
      airMotePos[i * 3] = Math.cos(a) * r;
      airMotePos[i * 3 + 1] = y;
      airMotePos[i * 3 + 2] = Math.sin(a) * r;
      const nearWall = r > 1080;
      airMoteCol[i * 3] = nearWall ? 0.98 : 0.62;
      airMoteCol[i * 3 + 1] = nearWall ? 0.88 : 0.86;
      airMoteCol[i * 3 + 2] = nearWall ? 0.68 : 1.0;
    }
    const airMoteGeo = new THREE.BufferGeometry();
    airMoteGeo.setAttribute('position', new THREE.BufferAttribute(airMotePos, 3));
    airMoteGeo.setAttribute('color', new THREE.BufferAttribute(airMoteCol, 3));
    // 柔和圆形径向辉光贴图，彻底杜绝默认 WebGL 方形点像素块
    const moteCanv = document.createElement('canvas');
    moteCanv.width = 64;
    moteCanv.height = 64;
    const mctx = moteCanv.getContext('2d');
    const mg = mctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    mg.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    mg.addColorStop(0.32, 'rgba(220,242,255,0.45)');
    mg.addColorStop(0.72, 'rgba(160,215,255,0.08)');
    mg.addColorStop(1.0, 'rgba(160,215,255,0.0)');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCanv);
    moteTex.colorSpace = THREE.SRGBColorSpace;
    const airMotePts = new THREE.Points(airMoteGeo, new THREE.PointsMaterial({
      size: 2.6,
      map: moteTex,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    airMotePts.name = 'Ring_VolumeAir_Motes';
    ringRoot.add(airMotePts);
    this.ringAirMotes = airMotePts;
    this.animatedObjects.push({
      update(dt) {
        airMotePts.rotation.y += dt * 0.0025;
      },
    });

    // 3. 环内专属亚空间跃迁信标（位于环内低空观景航道侧方，r ≈ 1340，紧邻 2,800 km 辽阔都市天际线）
    const warpBeaconLocal = new THREE.Vector3(1342.0, -14.0, -92.0);
    const beacon = createInnerWarpBeacon();
    beacon.group.position.copy(warpBeaconLocal);
    ringRoot.add(beacon.group);
    this.ringInnerWarpBeacon = beacon.group;
    this.animatedObjects.push({ update: beacon.update });

    const toLocalWorld = (localVec) => localVec.clone().applyQuaternion(ringQuat).add(oc);
    const localDirToWorld = (dirVec) => dirVec.clone().applyQuaternion(ringQuat).normalize();

    const landmarkPos = toLocalWorld(new THREE.Vector3(1388.0, -12.41, 0.0));
    const landmarkInward = localDirToWorld(new THREE.Vector3(-1, 0, 0));
    const landmarkTangent = localDirToWorld(new THREE.Vector3(0, 0, 1));
    const berthPos = toLocalWorld(new THREE.Vector3(1386.5, -21.05, 0.0));
    this.drydockBerth = berthPos.clone();

    const overviewCamDir = localDirToWorld(new THREE.Vector3(0.45, 0.28, 0.85)).normalize();
    const overviewUp = axThree.clone();

    const entryStartLocal = new THREE.Vector3(1245.0, -165.0, -130.0);
    const entryStartWorld = toLocalWorld(entryStartLocal);

    // Below the lower arc, clear of both tiers of scheduled traffic.
    this.arcBerth = harbourPoint(1, 0, -.85, -3.2)
      .multiplyScalar(harbourScale).applyQuaternion(this.colonyStationSpinGroup.quaternion);
    this.colonyDistricts = [
      {
        id: 'col-high-to-low-dive',
        name: '✦ 天穹俯冲 2.0 · 环内黄金螺线航线',
        kind: '导演航线 [1/4]（环心俯瞰 → 黄金螺线俯冲 → 掠过主地标与碧蓝生态环）',
        localPos: toLocalWorld(new THREE.Vector3(240.0, -4.0, -100.0)),
        diveMode: 'high-to-low',
        desc: '24 秒电影级环内天穹俯冲：从 28,000 km 环心高空启幕，沿黄金螺线加速俯冲扑向 2,800 km 阔幅生态环大地，低空压坡拉平后掠过双弧交通中心、港区进近光廊与碧蓝生态海湾。',
      },
      {
        id: 'col-portal-entry-dive',
        name: '✦ 穿盾破界 · 外空滑行穿越端面护盾',
        kind: '导演航线 [2/4]（珍珠外壁 → 穿盾实时涟漪 → 2,800 km 倒悬生态环）',
        localPos: entryStartWorld.clone(),
        diveMode: 'portal-entry',
        desc: '16 秒震撼穿盾入环：掠过珍珠象牙白谐波外壁与冰蓝护盾边缘，切入透明圆形端面护盾瞬间激起光波涟漪，广角迎面展现 2,800 km 倒悬生态内壁、双弧交通中心与港区进近光廊。',
      },
      {
        id: 'col-canyon-skim-dive',
        name: '✦ 峡谷掠影 · 超低空蛇形压坡穿塔',
        kind: '导演航线 [3/4]（130 km 超低空 · ±22° S形压坡 · 三翼摩天塔林）',
        localPos: toLocalWorld(new THREE.Vector3(1375.0, -12.4, -80.0)),
        diveMode: 'canyon-skim',
        desc: '16 秒超低空贴地疾驰：以 ±22° S 形蛇形压坡高速穿行在 4.5:1 修长三翼流体摩天塔林、三层流光交通与碧蓝生态湖环之间，最后绕圣殿优雅拉起。',
      },
      {
        id: 'col-spire-ascent-dive',
        name: '✦ 圣殿升空 · 反向螺旋回望 28,000 km 巨环',
        kind: '导演航线 [4/4]（低空圣殿 → 螺旋爬升穿盾 → 回望新科洛桑与巨环）',
        localPos: landmarkPos.clone(),
        diveMode: 'spire-ascent',
        desc: '16 秒反向尺度震撼：从 225.9 km 交通中心低空螺旋爬升穿出母港端面，镜头缓缓抬头回望整座 28,000 km 珍珠巨环与蔚蓝新科洛桑都市星。',
      },
      {
        id: 'col-inner-warp',
        name: '✦ 跃迁直达 · 母港环内跃迁信标',
        kind: '环内空域超空间锚点（出曲速直抵 28,000 km 环形天穹）',
        localPos: toLocalWorld(new THREE.Vector3(1080.0, -8.0, -150.0)),
        isInnerWarp: true,
        desc: '启动超空间跃迁并直接空降在母港 28,000 × 2,800 km 环内空气空域的跃迁信标旁，迎面仰望拔地而起的黄金都市巨环天桥。',
      },
      {
        id: 'col-cinematic-entry',
        name: '入环震撼体验 · 初入 28,000 km 人造巨环',
        kind: '电影级广角入环 · 穿盾入气 · 2,800 km 倒悬黄金都市',
        localPos: entryStartWorld.clone(),
        isCinematicEntry: true,
        desc: '从母港圆形切面防护罩外侧切入最佳电影广角机位，驾驶星舰穿过透明能量端面、滑入漫天稀薄空气的 28,000 × 2,800 km 宏伟人造世界。',
      },
      {
        id: 'col-biosphere',
        name: '28,000 × 2,800 km 人类活体世界环母港',
        kind: '宽径比 1:10 珍珠象牙白数学谐波巨环 · 透明同轴轴承',
        localPos: oc.clone(),
        standOff: 4850,
        viewOffset: overviewCamDir.clone().multiplyScalar(4850),
        overview: {
          cameraOffset: overviewCamDir.clone().multiplyScalar(4850).toArray(),
          aimOffset: [0, 0, 0],
          shipOffset: overviewCamDir.clone().multiplyScalar(4940).addScaledVector(landmarkTangent, -50).toArray(),
          up: overviewUp,
        },
        desc: '严格按 D=28,000 km、L=2,800 km（宽径比 1:10）尺度构筑的奥尼尔人类活体世界环母港：光滑连续珍珠象牙白数学谐波外壁、两端 ±140 透明端面护盾、环内呈现真实大洋海岸线、南北雪顶山脉、多色森林、陶土田园村舍、阳台滨海都市与跨海悬索大桥。',
      },
      {
        id: 'col-city-closeup',
        name: '内壁 225.9 km 中央主地标与港站',
        kind: '双弧交通中心 + 139.5 km 内壁飞船港站',
        localPos: landmarkPos.clone(),
        standOff: 15,
        viewOffset: landmarkInward.clone().multiplyScalar(6.5).addScaledVector(axThree, -11.5).addScaledVector(landmarkTangent, 8.5),
        overview: {
          cameraOffset: landmarkInward.clone().multiplyScalar(6.5).addScaledVector(axThree, -11.5).addScaledVector(landmarkTangent, 8.5).toArray(),
          aimOffset: landmarkInward.clone().multiplyScalar(1.6).toArray(),
          shipOffset: landmarkInward.clone().multiplyScalar(14.0).addScaledVector(axThree, -16.0).toArray(),
          up: landmarkInward,
        },
        desc: '近距离审视 225.9 km 处的双弧交通中心（错层珠白廊桥与内凹深蓝舷窗）及相邻 139.5 km 内壁飞船港站，两侧保留低矮着陆缓冲带与有边界生态公园。',
      },
      {
        id: 'col-tunnel',
        name: '飞船入港 · 中央净空腔与内壁泊位',
        kind: '无辐条中央净空腔（可直飞靠泊 139.5 km 港站）',
        localPos: berthPos.clone(),
        viewOffset: landmarkInward.clone().multiplyScalar(2.5),
        desc: '中央空腔完全净空，飞船可自由穿行环内并低速靠近 139.5 km 内壁飞船港站（按 [H] 锁定对接）。',
      },
      {
        id: 'col-supply',
        name: '双弧港 · 补给泊位',
        kind: '下层货运码头 · 运往母港',
        localPos: this.arcBerth.clone(),
        viewOffset: new THREE.Vector3(-4, -2, 4).applyQuaternion(this.colonyStationSpinGroup.quaternion),
        desc: '停稳后点按对接，领取补给箱。离泊后选择「飞船入港」送达母港内壁泊位。',
      },
      {
        id: 'col-city',
        name: '阿特拉斯中转基地',
        kind: '双弧港 · 开放航道',
        localPos: new THREE.Vector3(0, 5, 0),
        viewOffset: new THREE.Vector3(-68, 32, 145),
        overview: {
          shipOffset: [-82, 40, 172],
          cameraOffset: [-68, 32, 145],
          aimOffset: [0, 0, 0],
        },
        desc: '上层停靠客运穿梭艇，下层接驳货船。两道长弧之间留出贯通的进港航道。',
      },
    ];
  }

  // 平滑俯冲飞近帝国核心复合太空殖民地的指定功能分区进行近景参观
  focusColonyDistrict(districtId, { instant = false } = {}) {
    if (this.homeportArrival) return null;
    if (this.currentSystemId !== 'imperial-core' || !this.colonyStationGroup) return null;
    if (this.carrierAtBerth) return null;
    const d = this.colonyDistricts.find((x) => x.id === districtId);
    if (!d) return null;

    if (d.diveMode) {
      this.startRingDive(d.diveMode);
      return d;
    }
    if (d.isInnerWarp) {
      this.warpToHomeportInterior();
      return d;
    }
    if (d.isCinematicEntry) {
      this.enterRingCinematicEntry();
      return d;
    }

    this.colonyStationGroup.updateMatrixWorld(true);
    const targetWorld = d.localPos.clone().applyMatrix4(this.colonyStationGroup.matrixWorld);
    const endShipPos = targetWorld.clone().add(d.overview ? new THREE.Vector3(...d.overview.shipOffset) : d.viewOffset);
    const heading = targetWorld.clone().sub(endShipPos);
    const endShipYaw = Math.atan2(-heading.x, -heading.z);
    const endShipPitch = Math.atan2(heading.y, Math.hypot(heading.x, heading.z));
    // 电影级超巨物构图：旗舰退至左下极精致配角位，让 85%+ 银幕留给遮天蔽日的暗钛巨构与生态巨筒！
    const rig = { yaw: 0.14, pitch: 0.08, dist: 26.5, side: 5.2 };
    const totalYaw = endShipYaw + rig.yaw;
    const fwdX = -Math.sin(totalYaw);
    const fwdZ = -Math.cos(totalYaw);
    const rightX = Math.cos(totalYaw);
    const rightZ = -Math.sin(totalYaw);
    const endCamPos = new THREE.Vector3(
      endShipPos.x - fwdX * Math.cos(rig.pitch) * rig.dist + rightX * rig.side,
      endShipPos.y + Math.sin(rig.pitch) * rig.dist + 1.6,
      endShipPos.z - fwdZ * Math.cos(rig.pitch) * rig.dist + rightZ * rig.side,
    );
    const endLook = targetWorld.clone();
    this.colonyView = null;
    this.dockedAtPort = false;
    if (d.overview) {
      endCamPos.copy(targetWorld).add(new THREE.Vector3(...d.overview.cameraOffset));
      endLook.add(new THREE.Vector3(...d.overview.aimOffset));
    }

    this.sysIntro.active = false;
    this.telescopeTarget = null;
    this.undockState.active = false;
    this.lockedWonderId = 'imp-station';
    this.setImpulse(0);
    this.shipGroup.visible = true;
    if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;

    if (instant) {
      this.diveState = null;
      this.shipPos.copy(endShipPos);
      this.shipYaw = endShipYaw;
      this.shipPitch = endShipPitch;
      this.shipRoll = 0;
      this.flightVelocity.set(0, 0, 0);
      this.flightSpeed = 0;
      this.camera.position.copy(endCamPos);
      this._camLookTarget.copy(endLook);
      this.colonyView = d.overview ? { position: endCamPos, target: endLook, up: d.overview.up } : null;
      this.camera.up.copy(d.overview?.up || this.worldUp);
      this.camera.lookAt(this._camLookTarget);
      this.#updateRingSurfaceLod(this.clock.elapsedTime || 0);
    } else {
      this.diveState = {
        active: true,
        t: 0,
        dur: 1.25,
        startShipPos: this.shipPos.clone(),
        endShipPos,
        startShipYaw: this.shipYaw,
        endShipYaw,
        startCamPos: this.camera.position.clone(),
        endCamPos,
        startLook: this._camLookTarget.clone(),
        endLook,
        endShipPitch,
        colonyView: d.overview ? { position: endCamPos, target: endLook, up: d.overview.up } : null,
        rig,
        sideSign: 1,
      };
    }
    this.#syncSystemScaleVisuals();
    return d;
  }

  #populateColonyTraffic() {
    if (!this.trafficGroup || !this.colonyFleetTemplates || !this.patrolTemplate) return;
    while (this.trafficGroup.children.length > 0) {
      this.trafficGroup.remove(this.trafficGroup.children[0]);
    }
    this.trafficAgents = [];

    // 确定性分段路径采样器（进场减速 -> 对正泊位 -> 停泊装卸/上下客 -> 平滑倒离后加速）
    const makeDockRoute = ({ approachPts, dockPos, dockLookTarget, backoutPos, departPts, waitFrac = 0.22 }) => {
      const appCurve = new THREE.CatmullRomCurve3([...approachPts, dockPos], false, 'catmullrom', 0.4);
      const depCurve = new THREE.CatmullRomCurve3([backoutPos, ...departPts], false, 'catmullrom', 0.4);
      const tAppEnd = 0.44;
      const tDockEnd = tAppEnd + waitFrac;
      const tBackEnd = tDockEnd + 0.08;
      return {
        appCurve,
        depCurve,
        dockPos: dockPos.clone(),
        dockLook: dockLookTarget.clone(),
        backoutPos: backoutPos.clone(),
        tAppEnd,
        tDockEnd,
        tBackEnd,
      };
    };

    // Each return leg closes at the inbound waypoint, away from the central lane.
    const serviceRoute = (side, pier, waitFrac) => {
      const angle = pierAngles[pier];
      const at = (distance, height = 0, offset = 0) =>
        harbourPoint(side, angle + offset, -distance, -side * height);
      const start = at(8, 20);
      return makeDockRoute({
        approachPts: [start, at(9, 12, -9), at(8, 4, -5), at(6)],
        dockPos: at(3.35), dockLookTarget: at(0), backoutPos: at(6),
        departPts: [at(8, 3, 6), at(9, 13, 13), at(8, 20, 8), start],
        waitFrac,
      });
    };
    const shuttleRoute1 = serviceRoute(-1, 0, .22);
    const shuttleRoute2 = serviceRoute(-1, 1, .22);
    const cargoRoute1 = serviceRoute(1, 1, .30);
    const cargoRoute2 = serviceRoute(1, 2, .30);
    const tugRoute1 = serviceRoute(1, 0, .24);
    const tugRoute2 = serviceRoute(-1, 2, .24);

    // 4. 外圈巡逻舰闭环椭圆航线
    const makeOrbitCurve = (rx, ry, rz, tiltX, tiltZ) => {
      const pts = [];
      const rot = new THREE.Euler(tiltX, 0, tiltZ);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, Math.sin(a * 2) * rz).applyEuler(rot));
      }
      return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    };
    const patrolCurve1 = makeOrbitCurve(24, 24, 6, 0.42, 0.25);
    const patrolCurve2 = makeOrbitCurve(27, 27, 5, -0.35, -0.30);

    const specs = [
      { id: 'shuttle-1', role: '客运穿梭艇', berth: '客运枢纽 1 号廊桥', kind: 'shuttle', tpl: this.colonyFleetTemplates.shuttle, scale: 0.62, route: shuttleRoute1, cycleSec: 26, phase: 0.36, primary: true },
      { id: 'shuttle-2', role: '客运穿梭艇', berth: '客运枢纽 2 号廊桥', kind: 'shuttle', tpl: this.colonyFleetTemplates.shuttle, scale: 0.62, route: shuttleRoute2, cycleSec: 28, phase: 0.88, primary: false },
      { id: 'cargo-1', role: '模块货船', berth: '外缘货港 A 龙门泊位', kind: 'cargo', tpl: this.colonyFleetTemplates.cargo, scale: 0.68, route: cargoRoute1, cycleSec: 38, phase: 0.26, primary: true },
      { id: 'cargo-2', role: '模块货船', berth: '外缘货港 B 龙门泊位', kind: 'cargo', tpl: this.colonyFleetTemplates.cargo, scale: 0.68, route: cargoRoute2, cycleSec: 42, phase: 0.78, primary: false },
      { id: 'tug-1', role: '工程拖船', berth: '深空泊位外修区', kind: 'tug', tpl: this.colonyFleetTemplates.tug, scale: 0.72, route: tugRoute1, cycleSec: 32, phase: 0.45, primary: true },
      { id: 'tug-2', role: '工程拖船', berth: '客运廊桥维护位', kind: 'tug', tpl: this.colonyFleetTemplates.tug, scale: 0.72, route: tugRoute2, cycleSec: 34, phase: 0.05, primary: false },
      { id: 'patrol-1', role: '巡逻舰', berth: '外圈护航轨道', kind: 'patrol', tpl: this.patrolTemplate, scale: 0.68, orbitCurve: patrolCurve1, cycleSec: 36, phase: 0.14, primary: true },
      { id: 'patrol-2', role: '巡逻舰', berth: '外圈高空航道', kind: 'patrol', tpl: this.patrolTemplate, scale: 0.68, orbitCurve: patrolCurve2, cycleSec: 40, phase: 0.64, primary: false },
    ];

    for (const s of specs) {
      if (!s.tpl) continue;
      const mesh = s.tpl.clone(true);
      mesh.scale.setScalar(s.scale * 0.78);
      // 统一校准各模型内局部朝向：Blender +Y 船头导出 glTF 后指向局部 -Z，所以 Three lookAt 需先绕 Y 转 PI 或用 -Z 对齐目标
      this.trafficGroup.add(mesh);
      this.trafficAgents.push({
        ...s,
        mesh,
        state: 'inbound',
        worldPos: new THREE.Vector3(),
      });
    }
    this.#updateColonyTraffic(0);
  }

  #evalAgentTransform(agent, uRaw) {
    const u = ((uRaw % 1.0) + 1.0) % 1.0;
    const pos = new THREE.Vector3();
    const lookDir = new THREE.Vector3(0, 0, -1);

    if (agent.orbitCurve) {
      agent.orbitCurve.getPointAt(u, pos);
      const tangent = agent.orbitCurve.getTangentAt(u).normalize();
      lookDir.copy(tangent);
      return { pos, lookDir, state: 'patrol' };
    }

    const r = agent.route;
    // 缓动函数实现真实的进站减速停靠与平稳离港加速
    const easeInOut = (x) => x * x * (3 - 2 * x);
    const easeOut = (x) => 1 - Math.pow(1 - x, 2.2);
    const easeIn = (x) => Math.pow(x, 2.0);
    const dockDir = r.dockLook.clone().sub(r.dockPos).normalize();

    if (u < r.tAppEnd) {
      const k = u / r.tAppEnd;
      const ks = easeOut(k); // 进场逐渐减速对正！
      r.appCurve.getPointAt(ks, pos);
      const tan = r.appCurve.getTangentAt(Math.min(0.999, ks)).normalize();
      const blendDock = THREE.MathUtils.smoothstep(k, 0.72, 1.0);
      lookDir.copy(tan).lerp(dockDir, blendDock).normalize();
      return { pos, lookDir, state: k > 0.70 ? 'docking' : 'inbound' };
    }
    if (u < r.tDockEnd) {
      pos.copy(r.dockPos);
      lookDir.copy(dockDir);
      return { pos, lookDir, state: agent.kind === 'tug' ? 'working' : 'docked' };
    }
    if (u < r.tBackEnd) {
      const k = easeInOut((u - r.tDockEnd) / (r.tBackEnd - r.tDockEnd));
      pos.lerpVectors(r.dockPos, r.backoutPos, k);
      lookDir.copy(dockDir); // 倒退出泊位时保持车头对准泊位，绝不原地甩尾穿模！
      return { pos, lookDir, state: 'undocking' };
    }
    const kDep = easeIn((u - r.tBackEnd) / (1.0 - r.tBackEnd));
    r.depCurve.getPointAt(kDep, pos);
    const tan = r.depCurve.getTangentAt(Math.min(0.999, kDep)).normalize();
    const blendTurn = THREE.MathUtils.smoothstep(kDep, 0.0, 0.25);
    lookDir.copy(dockDir).lerp(tan, blendTurn).normalize();
    return { pos, lookDir, state: 'outbound' };
  }

  #updateColonyTraffic(dt) {
    if (!this.trafficAgents || this.trafficAgents.length === 0) return;
    this.trafficTime += dt;
    const isPerf = this.qualityMode === 'perf';
    const up = new THREE.Vector3(0, 1, 0);
    const targetMat = new THREE.Matrix4();

    for (const a of this.trafficAgents) {
      a.mesh.visible = this.currentSystemId === 'imperial-core' && (!isPerf || a.primary);
      if (!a.mesh.visible) continue;
      const u = a.phase + this.trafficTime / a.cycleSec;
      const res = this.#evalAgentTransform(a, u);
      a.state = res.state;
      a.mesh.position.copy(res.pos);

      // 注意所有舰船 GLB 本地船首指向 -Z，所以 Three.Matrix4.lookAt(eye, eye - lookDir, up) 使 -Z 指向 +lookDir
      const lookDest = res.pos.clone().sub(res.lookDir);
      targetMat.lookAt(res.pos, lookDest, up);
      a.mesh.quaternion.setFromRotationMatrix(targetMat);
      a.mesh.getWorldPosition(a.worldPos);
    }
  }

  getTrafficProbe() {
    const proj = (v) => {
      const p = v.clone().project(this.camera);
      return {
        x: Number(((p.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)),
        y: Number(((-p.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)),
        inView: p.z > -1 && p.z < 1 && Math.abs(p.x) <= 1.05 && Math.abs(p.y) <= 1.05,
      };
    };
    return {
      systemId: this.currentSystemId,
      cameraMode: this.cameraMode,
      shotOverride: this.colonyShotOverride,
      undock: { active: this.undockState.active, t: Number(this.undockState.t.toFixed(2)), dur: this.undockState.dur },
      trafficTime: Number(this.trafficTime.toFixed(2)),
      agents: this.trafficAgents.map((a) => ({
        id: a.id,
        role: a.role,
        kind: a.kind,
        berth: a.berth,
        state: a.state,
        visible: a.mesh.visible,
        screen: proj(a.worldPos),
      })),
    };
  }

  setColonyShot(shot, { time = null, trafficTime = null } = {}) {
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (typeof trafficTime === 'number') {
      this.trafficTime = trafficTime;
      this.#updateColonyTraffic(0);
    }
    this.flybyManual = false;
    this.focusMode = false;
    this.camYawOffset = 0;
    if (shot === 'auto') {
      this.colonyShotOverride = null;
      return true;
    }
    if (shot === 'wide') {
      this.colonyShotOverride = 'wide';
      this.cameraMode = 'cruise';
      this.undockState.active = false;
      this.undockState.t = this.undockState.dur;
      this.shipPos.set(-22.0, -3.2, -16.0);
      this.shipYaw = -0.28;
      this.shipRoll = 0.05;
      this.camera.position.set(-52, 26, 54);
      this._camLookTarget.set(12, 16, -152);
      this.camera.lookAt(this._camLookTarget);
      this.onStateChange?.(this.getStatus());
      return true;
    }
    if (shot === 'flyby') {
      this.colonyShotOverride = null;
      this.cameraMode = 'flyby';
      this.flybyTime = typeof time === 'number' ? time : 1.2;
      this.undockState.active = false;
      const pT = Math.min(this.flybyTime, 8.0) / 8.0;
      this.camera.position.set(-90 + pT * 46, 22 + pT * 5, -72 - pT * 10);
      this._camLookTarget.set(-42 + pT * 34, 18 - pT * 1.0, -148);
      this.camera.lookAt(this._camLookTarget);
      this.onStateChange?.(this.getStatus());
      return true;
    }
    if (shot === 'undock-start' || shot === 'undock-mid' || shot === 'undock-exit') {
      this.colonyShotOverride = null;
      this.cameraMode = 'chase';
      this.undockState.active = true;
      this.undockState.t = shot === 'undock-start' ? 0.8 : (shot === 'undock-mid' ? 5.2 : 9.0);
      if (typeof time === 'number') this.undockState.t = time;
      this.#applyUndockPose(0, true);
      this.onStateChange?.(this.getStatus());
      return true;
    }
    return false;
  }

  #applySystemLighting(spec, starPos) {
    this.primaryStarPos = starPos;
    for (const esc of this.escortShips) esc.visible = spec.id !== 'carina-pillars';
    // 电影级双调色均衡光源（压低尖峰防止白瓷材质泛白塑料化，赋予不同星系契合的环境回光）
    this.sunKeyLight.position.set(...(spec.keyLightPos ?? starPos));
    this.sunKeyLight.color.setHex(spec.starColor);
    this.sunKeyLight.intensity = spec.isBlackHole ? 1.38 : (spec.id === 'carina-pillars' ? 1.82 : 1.92);
    if (this.grazingRimLight) {
      const kp = this.sunKeyLight.position;
      this.grazingRimLight.position.set(kp.x - 30, kp.y + 24, spec.id === 'carina-pillars' ? -60 : kp.z - 110);
      this.grazingRimLight.intensity = spec.isBlackHole ? 0.65 : (spec.id === 'carina-pillars' ? 0.88 : 0.96);
    }
    if (this.ambientLight) this.ambientLight.intensity = spec.id === 'carina-pillars' ? 0.052 : (spec.id === 'imperial-core' ? 0.068 : 0.058);
    if (this.hemiLight) this.hemiLight.intensity = spec.id === 'carina-pillars' ? 0.088 : (spec.id === 'imperial-core' ? 0.115 : 0.095);

    const primaryPlanet = spec.wonders.find((w) => w.planetType);
    if (primaryPlanet) {
      this.planetBounceLight.position.set(...primaryPlanet.pos);
      const isLavaBounce = primaryPlanet.planetType === 'lava';
      const bounceColor = isLavaBounce ? 0xd97742 : (spec.id === 'carina-pillars' ? 0x7aa2e0 : (spec.id === 'imperial-core' ? 0x60a5fa : 0x5292d8));
      this.planetBounceLight.color.setHex(bounceColor);
      this.planetBounceLight.intensity = isLavaBounce ? 0.44 : (spec.id === 'carina-pillars' ? 0.52 : (spec.id === 'imperial-core' ? 0.62 : 0.40));
    }

    // 按星系实时注入专属高饱和太空歌剧双色体积星云（约 68% 覆盖度 + 保留局部深邃夜空）
    if (this.skyUniforms) {
      const nebMap = {
        'imperial-core': { a: [0.035, 0.22, 0.78], b: [0.04, 0.72, 0.78], acc: [0.92, 0.62, 0.18], ax: [0.34, 0.72, -0.58], int: 0.06 },
        'carina-pillars': { a: [0.58, 0.06, 0.34], b: [0.04, 0.46, 0.68], acc: [0.82, 0.44, 0.16], ax: [-0.42, 0.68, -0.58], int: 0.62 },
        'gargantua-bh': { a: [0.68, 0.22, 0.04], b: [0.28, 0.06, 0.52], acc: [0.95, 0.58, 0.14], ax: [0.48, 0.56, -0.66], int: 0.96 },
        'dyson-horizon': { a: [0.04, 0.58, 0.52], b: [0.76, 0.46, 0.08], acc: [0.38, 0.88, 0.92], ax: [-0.36, 0.64, -0.68], int: 1.02 },
        'cygnus-binary': { a: [0.72, 0.08, 0.18], b: [0.06, 0.40, 0.88], acc: [0.94, 0.48, 0.22], ax: [0.38, -0.58, -0.72], int: 1.04 },
        'ancient-gate': { a: [0.44, 0.10, 0.76], b: [0.06, 0.72, 0.82], acc: [0.88, 0.56, 0.96], ax: [-0.46, 0.62, -0.64], int: 1.06 },
        'arrakis-dune': { a: [0.74, 0.32, 0.06], b: [0.08, 0.34, 0.72], acc: [0.96, 0.68, 0.24], ax: [0.44, 0.58, -0.68], int: 1.04 },
        'vela-pulsar': { a: [0.06, 0.62, 0.58], b: [0.34, 0.08, 0.78], acc: [0.42, 0.92, 0.98], ax: [-0.38, 0.66, -0.64], int: 1.08 },
        'betelgeuse-supergiant': { a: [0.68, 0.14, 0.04], b: [0.22, 0.06, 0.18], acc: [0.98, 0.48, 0.12], ax: [0.52, 0.42, -0.74], int: 0.94 },
        'trappist-seven': { a: [0.46, 0.08, 0.14], b: [0.05, 0.22, 0.52], acc: [0.92, 0.44, 0.32], ax: [-0.40, 0.54, -0.74], int: 0.78 },
        'kepler-oceanica': { a: [0.04, 0.38, 0.76], b: [0.06, 0.62, 0.66], acc: [0.92, 0.76, 0.42], ax: [0.36, 0.68, -0.64], int: 0.72 },
      };
      const nb = nebMap[spec.id] ?? nebMap['imperial-core'];
      this.skyUniforms.uColorA.value.setRGB(...nb.a);
      this.skyUniforms.uColorB.value.setRGB(...nb.b);
      this.skyUniforms.uAccent.value.setRGB(...nb.acc);
      this.skyUniforms.uAxis.value.set(...nb.ax).normalize();
      this.skyUniforms.uIntensity.value = nb.int;
    }
  }

  loadSystem(systemId, { stage = false } = {}) {
    if (this.wonderDive?.journey) {
      this.wonderDive.active = false;
      this.wonderDive.journey = null;
    }
    const spec = STAR_SYSTEMS.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
    const starPos = new THREE.Vector3(...(spec.starPos ?? [-225, 82, -320]));
    this.stagedSystem = stage ? {
      spec, starPos,
      cityPending: spec.id === 'imperial-core' && Boolean(this.colonyComplexUrl),
      programs: new Set(),
      deadline: performance.now() + 5000,
    } : null;
    if (!stage) {
      this.currentSystemId = spec.id;
      this.archiveStore.ledger?.visit('explore-system:' + spec.id);
    }

    const disposeSubtree = (root) => {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      const disposedTex = new Set();
      const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'aoMap'];
      root.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose();
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose?.();
        }
        const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
        for (const m of mats) {
          if (!m || disposedMats.has(m)) continue;
          disposedMats.add(m);
          for (const k of texKeys) {
            const tex = m[k];
            if (tex && !disposedTex.has(tex) && tex !== this.envTex) {
              disposedTex.add(tex);
              tex.dispose?.();
            }
          }
          m.dispose?.();
        }
      });
    };
    this.homeportArrival?.visit?.dispose();
    this.homeportArrival = null;
    this.dockedPortId = null;
    endPass(this);
    this.skyLayer?.dispose();
    this.skyLayer = null;
    this.endFlypast();
    // Detach before generic traversal: all eight arcs share their materials.
    if (this.dysonArray) {
      this.dysonArray.group.removeFromParent();
      this.dysonArray.dispose();
      this.dysonArray = null;
    }
    while (this.systemGroup.children.length > 0) {
      const child = this.systemGroup.children[0];
      this.systemGroup.remove(child);
      disposeSubtree(child);
    }
    this.#disposePlanetAtmospheres();
    if (this.harmonicInnerWall) {
      this.harmonicInnerWall.dispose?.();
      this.harmonicInnerWall = null;
    }
    this.ringBearingMeshes = [];
    this.cityStats = null;
    this.celestialAssetReport.researchOutpost = { loaded: false, meshes: 0 };
    this.celestialAssetReport.ancientStargate = { loaded: false, meshes: 0, hasInnerGoldRing: false, hasOuterGoldRing: false };
    this.homeportRingRoot = null;
    this.arcBerth = null;
    this.colonyStationSpinGroup = null;
    this.trafficGroup = null;
    this.trafficAgents = [];
    this._elysanthemHaloRef = null;
    this.orbitalController?.disengage();
    this.#clearWeaponEffects();
    this.wonderMeshes = [];
    this.animatedObjects = [];
    this.shuttleTracks = [];
    this.systemDetailNodes = [];
    this.ringAirMotes = null;
    this.primaryStarCoronas = [];

    // Leave the sky, key lights and escort formation in the departure system
    // until the approach camera actually reveals the staged destination.
    if (!stage) this.#applySystemLighting(spec, starPos);

    if (spec.hasNebula) {
      this.#createRestrainedNebula([-70, 28, -360], 0x7c1c46, 0x1e5c8a, [360, 220]);
    } else if (spec.hasSupernova) {
      this.#createRestrainedNebula([-40, 24, -360], 0x8a1834, 0x1e5c8a, [360, 220]);
    } else if (spec.hasBottomNebula) {
      this.#createRestrainedNebula([-140, -110, -290], 0x062c54, 0x0c4a6e, [280, 110]);
      this.#createRestrainedNebula([140, -110, -290], 0x0c4a6e, 0x062c54, [280, 110]);
    } else if (spec.hasDustLane) {
      this.#createSubtleDustLane();
    }

    if (spec.isBlackHole) {
      const bhU = { uTime: { value: 0 } };
      const gargantua = new THREE.Mesh(
        new THREE.PlaneGeometry(960, 960),
        new THREE.ShaderMaterial({
          uniforms: bhU,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){
              vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
            }
            float fbm2(vec2 p){ float v = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.15; a *= 0.5; } return v; }
            float diskFilaments(float r, float ang, float dir) {
              float spin = ang + dir * uTime * (1.25 / (0.25 + r)) - r * 5.2;
              vec2 pRot = vec2(cos(spin), sin(spin)) * r;
              float shear = fbm2(pRot * 14.0 + vec2(r * 18.0, -uTime * 0.25));
              float fineStream = 0.5 + 0.5 * sin(r * 64.0 + shear * 7.5 - ang * 3.0 - uTime * 1.4);
              float dustStreak = smoothstep(0.28, 0.88, fbm2(pRot * 28.0 + vec2(shear * 2.2)));
              return clamp(fineStream * (0.45 + 0.55 * dustStreak) + shear * 0.25, 0.0, 1.0);
            }
            void main() {
              float ca = cos(-0.11), sa = sin(-0.11);
              vec2 p = vec2(vUv.x * ca - vUv.y * sa, vUv.x * sa + vUv.y * ca);
              float R_s = 0.225;
              float r = length(p);
              float doppler = clamp(1.0 - p.x * 1.45, 0.24, 1.95);

              vec2 dp = vec2(p.x, p.y * 5.2);
              float rd = length(dp);
              float angD = atan(dp.y, dp.x);
              float diskMask = smoothstep(R_s * 0.96, R_s * 1.18, rd) * smoothstep(0.92, 0.28, rd);
              float frontCross = smoothstep(0.06, -0.04, p.y) + smoothstep(R_s * 0.94, R_s * 1.08, r);
              float dTex = diskFilaments(rd, angD, 1.0);
              float mainDisk = diskMask * clamp(frontCross, 0.0, 1.0) * dTex * (0.65 + 0.35 * exp(-abs(rd - 0.38) * 6.0));

              vec2 lp = vec2(p.x * 0.94, (abs(p.y) - 0.015) * 1.08);
              float rl = length(lp);
              float lensedMask = smoothstep(R_s * 0.96, R_s * 1.04, rl) * exp(-max(0.0, rl - R_s * 1.02) * 10.5);
              float archWeight = smoothstep(0.04, 0.22, abs(p.y)) * smoothstep(0.75, 0.18, abs(p.x));
              float lTex = diskFilaments(rl * 1.35, atan(lp.y, lp.x), -1.0);
              float lensedArch = lensedMask * archWeight * (0.45 + 0.55 * lTex) * 0.95;

              float photonRing = exp(-abs(r - R_s) * 95.0) * 1.25;
              float totalLight = (mainDisk + lensedArch) * doppler + photonRing * mix(0.65, 1.35, clamp(-p.x * 1.2 + 0.5, 0.0, 1.0));
              vec3 hotCore = vec3(1.18, 0.98, 0.76);
              vec3 warmOrange = vec3(0.82, 0.18, 0.02);
              vec3 darkCrimson = vec3(0.18, 0.014, 0.003);
              vec3 col = mix(darkCrimson, warmOrange, smoothstep(0.05, 0.55, totalLight));
              col = mix(col, hotCore, smoothstep(0.55, 1.45, totalLight));
              if (p.x < 0.0) col = mix(col, vec3(0.82, 1.05, 1.42), clamp(-p.x * 0.35, 0.0, 0.28) * smoothstep(0.4, 1.4, totalLight));

              float frontCrossMask = smoothstep(0.015, -0.035, p.y) * diskMask;
              float insideShadow = smoothstep(R_s + 0.012, R_s - 0.008, r) * (1.0 - clamp(frontCrossMask * (0.4 + 0.8 * mainDisk), 0.0, 1.0));
              float lumAlpha = clamp(totalLight * 1.15, 0.0, 0.98);
              float finalAlpha = clamp(max(insideShadow, lumAlpha), 0.0, 1.0);
              vec3 crossGlow = col * (mainDisk * doppler) * frontCrossMask * 1.08;
              vec3 outCol = col * totalLight * (1.0 - insideShadow * 0.98) + crossGlow;

              gl_FragColor = vec4(outCol, finalAlpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      gargantua.position.copy(starPos);
      gargantua.renderOrder = 2;
      this.systemGroup.add(gargantua);
      this.animatedObjects.push({ obj: gargantua, billboard: true, uniformTime: bhU.uTime });

      // 叠加 3D 空间倾斜吸积流尘环与微弱双极喷流，让绕飞黑洞上下/侧面时具备真实三维立体视差
      const bh3d = new THREE.Group();
      bh3d.position.copy(starPos);
      const bhDustCount = 320;
      const bhPos = new Float32Array(bhDustCount * 3);
      const bhCol = new Float32Array(bhDustCount * 3);
      const cWarm = new THREE.Color('#ffb86b');
      const cBlue = new THREE.Color('#9cd8ff');
      for (let i = 0; i < bhDustCount; i += 1) {
        const a = i * 2.3999632;
        const r = 160 + ((i * 29) % 100) / 100 * 290;
        bhPos[i * 3] = Math.cos(a) * r;
        bhPos[i * 3 + 1] = (((i * 13) % 100) / 100 - 0.5) * 14;
        bhPos[i * 3 + 2] = Math.sin(a) * r;
        const mixT = Math.max(0, Math.min(1, (260 - r) / 160));
        const cc = cWarm.clone().lerp(cBlue, mixT * 0.45);
        bhCol[i * 3] = cc.r;
        bhCol[i * 3 + 1] = cc.g;
        bhCol[i * 3 + 2] = cc.b;
      }
      const bhDustGeo = new THREE.BufferGeometry();
      bhDustGeo.setAttribute('position', new THREE.BufferAttribute(bhPos, 3));
      bhDustGeo.setAttribute('color', new THREE.BufferAttribute(bhCol, 3));
      const bhDustMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        vertexShader: `
          varying vec3 vCol;
          void main() {
            vCol = color;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(2400.0 / max(40.0, -mv.z), 1.8, 6.0);
          }
        `,
        fragmentShader: `
          varying vec3 vCol;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
            if (d > 1.0) discard;
            gl_FragColor = vec4(vCol * 1.1, exp(-d * d * 4.5) * 0.62);
          }
        `,
      });
      const bhDust = new THREE.Points(bhDustGeo, bhDustMat);
      bhDust.rotation.set(0.18, 0.12, -0.11);
      bh3d.add(bhDust);
      this.systemGroup.add(bh3d);
      this.animatedObjects.push({ obj: bhDust, rotY: 0.18 });
    } else if (spec.isBinaryAccretion) {
      const { bluePos, redPos, impactPt, curve } = createCygnusBridgeCurve(starPos);
      this.#buildStarMesh(96, 0xd8f3ff, 0x0ea5e9, bluePos, false, 'standard');
      this.#buildStarMesh(142, 0xff7a3c, 0xdc2626, redPos, false, 'redGiant');

      // 双层磁约束洛希瓣等离子体吸积流束（视图法线真 Fresnel 羽化 + 落盘撞击热点 + 螺旋蓝白吸积盘）
      const streamU = { uTime: { value: 0 } };
      const makeStreamMat = (opacityMul, hotBoost) => new THREE.ShaderMaterial({
        uniforms: streamU,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vUv; varying vec3 vNormalView; varying vec3 vView;
          void main(){
            vUv = uv;
            vNormalView = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv; varying vec3 vNormalView; varying vec3 vView;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
          void main(){
            float swirl = noise(vec2(vUv.x * 11.0 - uTime * 2.1, vUv.y * 10.0 + vUv.x * 8.0));
            float fil = (0.48 + 0.52 * smoothstep(0.18, 0.84, swirl)) * (0.68 + 0.32 * sin(vUv.y * 18.85 + vUv.x * 26.0 - uTime * 3.8));
            float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
            float viewSoft = pow(abs(dot(normalize(vNormalView), normalize(vView))), 1.35);
            vec3 hotRed = vec3(1.35, 0.38, 0.08);
            vec3 hotGold = vec3(1.45, 0.86, 0.32);
            vec3 hotBlue = vec3(0.45, 0.96, 1.55);
            vec3 col = mix(hotRed, hotGold, smoothstep(0.08, 0.56, vUv.x));
            col = mix(col, hotBlue, smoothstep(0.48, 0.96, vUv.x));
            float alpha = clamp(fil * endFade * viewSoft * ${opacityMul}, 0.0, 0.92);
            if (alpha < 0.003) discard;
            gl_FragColor = vec4(col * (${hotBoost} + fil * 0.55), alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const bridgeCore = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 13.5, 20, false), makeStreamMat('0.88', '1.05'));
      const bridgeHalo = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 28.0, 20, false), makeStreamMat('0.36', '0.78'));
      this.systemGroup.add(bridgeCore, bridgeHalo);

      // 吸积流撞击蓝巨星吸积盘外缘的高能撞击热点（Hot Spot）
      const hotSpot = new THREE.Mesh(
        new THREE.PlaneGeometry(92, 92),
        new THREE.ShaderMaterial({
          uniforms: streamU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vUv;
            void main(){
              float d = length(vUv);
              float pulse = 0.88 + 0.12 * sin(uTime * 4.5);
              float core = exp(-d * d * 10.5) * 1.15 * pulse;
              float ring = exp(-d * 3.8) * 0.42;
              vec3 col = mix(vec3(0.42, 0.88, 1.48), vec3(1.0, 0.97, 0.88), clamp(core, 0.0, 1.0));
              float a = clamp((core + ring) * smoothstep(1.0, 0.18, d), 0.0, 0.92);
              if (a < 0.003) discard;
              gl_FragColor = vec4(col, a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      hotSpot.position.copy(impactPt);
      this.systemGroup.add(hotSpot);
      this.animatedObjects.push({ obj: hotSpot, billboard: true });

      const diskMesh = new THREE.Mesh(
        new THREE.RingGeometry(114, 268, 112),
        new THREE.ShaderMaterial({
          uniforms: streamU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vP;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
            void main(){
              float r = (length(vP) - 114.0) / 154.0;
              float ang = atan(vP.y, vP.x);
              float sp1 = noise(vec2(r * 16.0, ang * 3.0 + r * 10.0 - uTime * 1.6));
              float sp2 = 0.5 + 0.5 * sin(ang * 2.0 + r * 22.0 - uTime * 2.4);
              float spiral = sp1 * 0.65 + sp2 * 0.35;
              float edge = smoothstep(0.0, 0.16, r) * smoothstep(1.0, 0.16, r);
              vec3 innerHot = vec3(1.18, 1.38, 1.68);
              vec3 midBlue = vec3(0.32, 0.74, 1.32);
              vec3 outerWarm = vec3(0.86, 0.44, 0.28);
              vec3 col = mix(innerHot, midBlue, smoothstep(0.0, 0.55, r));
              col = mix(col, outerWarm, smoothstep(0.58, 0.96, r) * 0.55);
              float a = clamp(edge * (0.34 + spiral * 0.58), 0.0, 0.84);
              if (a < 0.003) discard;
              gl_FragColor = vec4(col * (0.68 + spiral * 0.65), a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      diskMesh.position.copy(bluePos);
      diskMesh.rotation.set(Math.PI * 0.36, -0.22, 0.14);
      this.systemGroup.add(diskMesh);
      this.animatedObjects.push({ uniformTime: streamU.uTime });
    } else if (!spec.isPulsarSystem) {
      const starR = spec.starRadius ?? (spec.hasDyson ? 56 : 54);
      this.#buildStarMesh(starR, spec.starColor, spec.coronaColor, starPos, Boolean(spec.opticalStar), spec.starMode || 'standard');

      if (spec.hasDyson) {
        const array = createElysanthemDysonArray(THREE, { baseRadius: 230, beamHeight: 680 });
        array.group.position.copy(starPos);
        this.systemGroup.add(array.group);
        this.dysonArray = array;
        this.animatedObjects.push(array);
      }
    }

    // Wonders
    for (const w of spec.wonders) {
      let mesh;
      if (w.isDysonAnchor || w.isStarAnchor) {
        mesh = new THREE.Object3D();
        if (spec.opticalStar && w.isStarAnchor) mesh.userData.skyRadius = Math.max(26, spec.starRadius*.56);
        mesh.position.set(...w.pos);
        this.systemGroup.add(mesh);
      } else if (w.isGate) {
        const group = new THREE.Group();
        const portalFx = createElysanthemGatePortalMaterial(THREE);
        const portalU = portalFx.uniforms;
        const portal = new THREE.Mesh(new THREE.CircleGeometry(35.4, 80), portalFx.material);
        group.add(portal);

        if (this.stargateUrl) {
          getSharedGLTFLoader().load(this.stargateUrl, (gltf) => {
            if (group.parent !== this.systemGroup) return;
            gltf.scene.scale.setScalar(2.64);
            // ancient-stargate.glb 门环建模在 XZ 平面（法线 +Y），绕 X 轴旋转 90° 使其严格落入 XY 平面与虫洞圆盘完全共面同轴！
            gltf.scene.rotation.x = Math.PI * 0.5;
            const info = this.#applyElysanthemDialect(gltf.scene, { pearlEmissive: 1.18, pearlEnv: 1.54 });
            // 为双同心金环注入黄金比例 φ 差速反旋动画（节点自身局部法线为 Y 轴）
            const innerRing = gltf.scene.getObjectByName('Gate_InnerGoldRing');
            const outerRing = gltf.scene.getObjectByName('Gate_OuterGoldRing');
            const phiRate = 1.61803398875;
            if (innerRing) {
              this.animatedObjects.push({ obj: innerRing, rotY: 0.24 * phiRate });
            }
            if (outerRing) {
              this.animatedObjects.push({ obj: outerRing, rotY: -0.24 });
            }
            this.celestialAssetReport.ancientStargate = {
              loaded: true,
              meshes: info.meshCount,
              materials: info.materials,
              hasInnerGoldRing: Boolean(innerRing),
              hasOuterGoldRing: Boolean(outerRing),
              alignedCoplanar: true,
            };
            this.#primeShaders([gltf.scene], !this.stagedSystem || this.stagedSystem.spec.id === 'imperial-core');
            group.add(gltf.scene);
          });
        }
        group.position.set(...w.pos);
        group.rotation.set(0.16, 0.34, 0.08);
        mesh = group;
        this.animatedObjects.push({ uniformTime: portalU.uTime });
        this.systemGroup.add(mesh);
      } else if (w.isElysanthem) {
        const group = new THREE.Group();
        const nucGlowU = { uTime: { value: 0 } };
        // 轴心晶体的柔光晕
        const haloMat = new THREE.ShaderMaterial({
          uniforms: nucGlowU,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vUv;
            void main(){
              float r = length(vUv);
              if (r > 1.0) discard;
              float ang = atan(vUv.y, vUv.x);
              float core = exp(-r * r * 14.0) * 0.95;
              float mid = exp(-r * 4.5) * 0.34 * (1.0 - smoothstep(0.65, 1.0, r));
              float rays = pow(abs(cos(ang * 3.0 + uTime * 0.08)), 16.0) * exp(-r * 3.2) * 0.38;
              float alpha = clamp(core + mid + rays, 0.0, 0.96);
              vec3 col = mix(vec3(1.0, 0.68, 0.24), vec3(1.0, 0.96, 0.84), clamp(core * 1.1, 0.0, 1.0));
              gl_FragColor = vec4(col, alpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        });
        const haloBillboard = new THREE.Mesh(new THREE.PlaneGeometry(31, 31), haloMat);
        group.add(haloBillboard);
        this.systemDetailNodes.push(haloBillboard);
        this.animatedObjects.push({ obj: haloBillboard, billboard: true, uniformTime: nucGlowU.uTime });

        const coreLight = new THREE.PointLight(0xffb85c, 2.2, 180, 1.4);
        group.add(coreLight);
        // Keep the light registered in the overview. Set its intensity to zero there.
        this._elysanthemHaloRef = { halo: haloBillboard, light: coreLight, anchor: new THREE.Vector3(...w.pos) };

        if (this.elysanthemUrl) {
          getSharedGLTFLoader().load(this.elysanthemUrl, (gltf) => {
            if (group.parent !== this.systemGroup) return;
            const habitat = gltf.scene;
            habitat.scale.setScalar(8.4);
            // 将 Blender Z-up 轻微倾角旋转至深空最佳俯仰视角展示三叶互锁层次
            habitat.rotation.set(-Math.PI * 0.36, 0.28, 0.14);
            // The temple is separate from the inhabited homeport ring.
            // Keep the three interlocking galleries and one faceted lens.
            const shell = portMaterial('PearlSilk');
            for (const part of [...habitat.children]) {
              if (part.name.startsWith('Elysanthem_GeodesicLoop')) {
                part.material = shell;
              } else {
                habitat.remove(part);
              }
            }
            const lens = new THREE.Group();
            lens.name = 'Elysanthem_AxialLens';
            const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.26), portMaterial('AzureGlass'));
            crystal.scale.y = 1.618;
            const rim = new THREE.Mesh(new THREE.TorusGeometry(1.31, .033, 8, 80), portMaterial('GoldFrame'));
            rim.rotation.x = Math.PI / 2;
            lens.add(crystal, rim);
            habitat.add(lens);
            this.animatedObjects.push({ obj: lens, rotY: .095 });
            this.#primeShaders([habitat], true);
            group.add(habitat);
          });
        }
        group.position.set(...w.pos);
        mesh = group;
        this.systemGroup.add(mesh);
      } else if (w.isStation) {
        mesh = this.#buildMegaStation(w);
        this.systemGroup.add(mesh);
      } else if (w.isAsteroidBelt) {
        mesh = this.#buildAsteroidBelt(w);
        this.systemGroup.add(mesh);
      } else if (w.isComet) {
        mesh = this.#buildComet(w, starPos);
        this.systemGroup.add(mesh);
      } else if (w.isPulsar) {
        mesh = this.#buildPulsar(w);
        this.systemGroup.add(mesh);
      } else {
        const pStarPos = w.planetStarPos ? new THREE.Vector3(...w.planetStarPos) : starPos;
        mesh = this.#buildPhysicalPlanet(w, pStarPos);
        this.systemGroup.add(mesh);
      }
      this.wonderMeshes.push({ spec: w, mesh });
    }

    this.colonyShotOverride = null;

    // 真实开普勒椭圆轨道引擎（行星绕恒星 + 伴生卫星绕母行星，按真实椭圆倾角绘制轨道环）
    this.orbitGuideGroup = new THREE.Group();
    this.orbitGuideGroup.visible = this.cameraMode === 'system';
    this.orbitBodies = [];
    this.lockedWonderId = null;
    this.meteorTracks = [];
    const sysCenter = starPos.clone();
    const byId = new Map(this.wonderMeshes.map((it) => [it.spec.id, it]));

    const keplerLocalPos = (a, e, inc, node, M) => {
      // 两步牛顿迭代解开普勒方程 E - e*sin(E) = M
      let E = M + e * Math.sin(M);
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      const xOrb = a * (Math.cos(E) - e);
      const zOrb = a * Math.sqrt(Math.max(0.05, 1 - e * e)) * Math.sin(E);
      const ci = Math.cos(inc);
      const si = Math.sin(inc);
      const cn = Math.cos(node);
      const sn = Math.sin(node);
      return new THREE.Vector3(
        xOrb * cn - zOrb * ci * sn,
        zOrb * si,
        xOrb * sn + zOrb * ci * cn,
      );
    };

    for (const item of this.wonderMeshes) {
      if (item.spec.staticAnchor || item.spec.isAsteroidBelt || item.spec.isDysonAnchor || item.spec.isStarAnchor || item.spec.isPulsar) continue;
      const wp = item.mesh.position;
      const parentItem = item.spec.parentId ? byId.get(item.spec.parentId) : null;
      const center = parentItem ? parentItem.mesh.position : sysCenter;
      const rel = wp.clone().sub(center);
      const r0 = rel.length();
      if (r0 < 16) continue;
      const e = item.spec.isComet ? 0.36 : (parentItem ? 0.035 : (item.spec.isStation || item.spec.isGate || item.spec.isElysanthem ? 0.015 : 0.048));
      const a = r0 / (1 - e * 0.25);
      const horiz = Math.max(1, Math.hypot(rel.x, rel.z));
      const inc = THREE.MathUtils.clamp(Math.atan2(rel.y, horiz), -0.26, 0.26);
      const node = Math.atan2(rel.z, rel.x);
      const M0 = 0;
      // 开普勒第三定律：内轨快、外轨慢，卫星绕母行星更快（适配广域压缩轨道跨度）
      const omega = parentItem
        ? (140 / Math.pow(Math.max(36, a), 1.5))
        : (1080 / Math.pow(Math.max(380, a), 1.5));

      // 构建精确开普勒椭圆轨道参考线
      const pts = [];
      const segs = parentItem ? 64 : 128;
      for (let i = 0; i <= segs; i += 1) {
        const ang = (i / segs) * Math.PI * 2;
        const pLocal = keplerLocalPos(a, e, inc, node, ang);
        if (parentItem) {
          pts.push(pLocal);
        } else {
          pts.push(pLocal.add(sysCenter));
        }
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const isKey = item.spec.isStation || item.spec.isGate || item.spec.isElysanthem;
      const lineMat = new THREE.LineBasicMaterial({
        color: isKey ? 0xfbbf24 : (item.spec.isComet ? 0x7dd3fc : (parentItem ? 0x94a3b8 : 0x38bdf8)),
        transparent: true,
        opacity: isKey ? 0.42 : (parentItem ? 0.30 : 0.23),
      });
      const orbitLine = new THREE.Line(lineGeo, lineMat);
      if (parentItem) {
        orbitLine.position.copy(parentItem.mesh.position);
      }
      this.orbitGuideGroup.add(orbitLine);

      // 保持初始位置与椭圆相位精准吻合
      const initPos = keplerLocalPos(a, e, inc, node, M0).add(center);
      const holdStart = spec.id === 'imperial-core' && (item.spec.id === 'imp-station' || item.spec.id === 'imp-ecum');
      if (!holdStart) {
        item.mesh.position.copy(initPos);
      }
      this.orbitBodies.push({
        item,
        parentItem,
        center: sysCenter.clone(),
        a,
        e,
        inc,
        node,
        M: M0,
        omega,
        orbitLine: parentItem ? orbitLine : null,
        holdStart,
      });
    }

    // 动态天文现象：14 条深空流星雨 / 掠星火球尾迹（适配广域星系尺度）
    const meteorGeo = new THREE.CylinderGeometry(0.32, 3.4, 96, 6, 1, true);
    meteorGeo.rotateX(Math.PI * 0.5);
    for (let mi = 0; mi < 14; mi += 1) {
      const mMat = new THREE.MeshBasicMaterial({
        color: mi % 3 === 0 ? 0xfef3c7 : 0xbae6fd,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mMesh = new THREE.Mesh(meteorGeo, mMat);
      const dir = new THREE.Vector3(
        Math.cos(mi * 1.9) * 0.8 + 0.25,
        -0.25 - (mi % 4) * 0.12,
        Math.sin(mi * 2.3) * 0.8,
      ).normalize();
      const origin = sysCenter.clone().add(new THREE.Vector3(
        (Math.sin(mi * 7.3) * 0.5) * 2800,
        360 + (mi % 5) * 165,
        (Math.cos(mi * 5.1) * 0.5) * 2800,
      ));
      mMesh.position.copy(origin);
      mMesh.lookAt(origin.clone().add(dir));
      this.systemGroup.add(mMesh);
      this.meteorTracks.push({
        mesh: mMesh,
        mat: mMat,
        origin,
        dir,
        phase: (mi / 14),
        speed: 0.16 + (mi % 4) * 0.045,
        travel: 1550 + (mi % 3) * 420,
      });
    }

    this.sysOrbitCenter.copy(sysCenter);
    this.systemGroup.add(this.orbitGuideGroup);
    this.#syncOrbitalBodies(spec, starPos);
    this.#updateGalaxyCurrentHighlight();
    this.#syncSystemScaleVisuals();

    this.ringRailTour?.stop();
    this.spaceportTraffic = null;
    if (spec.id === 'imperial-core') {
      this.spaceportTraffic = buildSpaceportTraffic(THREE, {
        orientation: this.colonyStationSpinGroup.quaternion,
        stationPos: [-12, 5, -152],
        stargatePos: [120, 42, 165],
        ringCenter: [-2150, 140, -320],
        ecumPos: [365.3, -142.0, -461.6],
      });
      this.systemGroup.add(this.spaceportTraffic.group);
      // Keep the outbound flight pose and public system ID until the approach.
      if (stage) {
        this.#preparePortArrival(this.stagedSystem);
        return;
      }
      this.cameraMode = 'chase';
      this.chaseDist = 19.5;
      this.chaseLookYaw = 0;
      this.chaseLookPitch = 0;
      this._chaseLookIdle = 0;
      this.undockState.active = true;
      this.undockState.t = 0;
      this.undockState.stage = 'galaxy_overview';
      this.camDist = 22.0;
      this.camPitch = 0.14;
      this.camYawOffset = 0.0;
      this.#applyUndockPose(0, true);
    } else if (stage) {
      this.#primeShaders([this.systemGroup], false);
      return;
    } else if (spec.id === 'carina-pillars') {
      this.undockState.active = false;
      this.shipPos.set(-6.2, -3.4, 24.0);
      this.shipYaw = -0.34;
      this.shipRoll = -0.08;
      this.camDist = 23.0;
      this.camPitch = 0.12;
      this.camYawOffset = 0.0;
      this.camera.position.set(-3.4, -1.2, 47.0);
      this._camLookTarget.set(20.3, 0.8, -81.0);
    } else {
      // 默认巡航采用左下黄金分割位偏轴电影跟拍（飞船完整悬于左下 HUD 上方，左右双奇观与星云完整同框不切边）
      this.undockState.active = false;
      this.shipPos.set(-4.8, -1.35, 25.5);
      this.shipYaw = 0.08;
      this.shipRoll = -0.05;
      this.camYawOffset = 0;
      this.camPitch = 0.11;
      this.camDist = 19.5;
      this.camera.position.set(-3.7, 2.4, 45.0);
      this._camLookTarget.set(-6.1, 2.5, -20.2);
    }
    this.flybyTime = 0;
    this.flybyManual = false;
    this.focusMode = false;
    this.camera.fov = spec.id === 'carina-pillars' ? 38 : this.baseFov;
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
  }

  #buildPhysicalPlanet(w, starPos) {
    if (isIronBasin(this.currentSystemId,w)) {
      const optic=buildIronBasin(THREE,w,starPos);
      this.planetAtmoDisposables.push(...optic.disposables);
      this.planetAtmoUpdaters.push({group:optic.group,starPos:starPos.clone(),updaters:[optic.update]});
      return optic.group;
    }
    if (isCarinaWedge(this.currentSystemId,w)) {
      const out=buildCarinaWedge(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isBinaryFront(this.currentSystemId,w)) {
      const front=buildBinaryFront(THREE,w,starPos);
      this.planetAtmoDisposables.push(...front.disposables);
      this.planetAtmoUpdaters.push({group:front.group,starPos:starPos.clone(),updaters:[front.update]});
      return front.group;
    }
    if (isAmberClouds(this.currentSystemId,w)) {
      const target=buildAmber(THREE,w,starPos);
      this.planetAtmoDisposables.push(...target.disposables);
      this.planetAtmoUpdaters.push({group:target.group,starPos:starPos.clone(),updaters:[target.update]});
      return target.group;
    }
    if (isCloudRelief(this.currentSystemId,w)) {
      const target=buildCloudRelief(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:target.group,starPos:starPos.clone(),updaters:[target.update]});
      return target.group;
    }
    if (isCarinaPolar(this.currentSystemId,w)) {
      const target=buildCarinaPolar(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:target.group,starPos:starPos.clone(),updaters:[target.update]});
      return target.group;
    }
    if (isMesaLights(this.currentSystemId,w)) {
      const mesa=makeMesa(THREE,w,createCygnusBridgeCurve(starPos));
      this.planetAtmoDisposables.push(...mesa.disposables);
      this.planetAtmoUpdaters.push({group:mesa.group,starPos:starPos.clone(),updaters:[mesa.update]});
      return mesa.group;
    }
    if (isRiftLake(this.currentSystemId,w)) {
      const out=buildRiftLake(THREE,w,starPos);
      this.planetAtmoDisposables.push(...out.disposables);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isAshIsland(this.currentSystemId,w)) {
      const ash=buildAshIsland(THREE,w,starPos,createCygnusBridgeCurve(starPos));
      this.planetAtmoDisposables.push(...ash.disposables);
      this.planetAtmoUpdaters.push({group:ash.group,starPos:starPos.clone(),updaters:[ash.update]});
      return ash.group;
    }
    if (isHephaistos(this.currentSystemId,w)) {
      const p=buildHephaistos(THREE,w,starPos);
      this.planetAtmoDisposables.push(...p.disposables);
      this.planetAtmoUpdaters.push({group:p.group,starPos:starPos.clone(),updaters:[p.update]});
      return p.group;
    }
    if (isRedSand(this.currentSystemId,w)) {
      const optic=buildRedSand(THREE,w,starPos);
      this.planetAtmoDisposables.push(...optic.disposables);
      this.planetAtmoUpdaters.push({group:optic.group,starPos:starPos.clone(),updaters:[optic.update]});
      return optic.group;
    }
    if (isDarkDeposit(this.currentSystemId,w)) {
      const out=buildDarkDeposit(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isCryoVeil(this.currentSystemId,w)) {
      const out=buildCryoVeil(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isFrostRebound(this.currentSystemId,w)) {
      const out=buildFrostRebound(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isSlideRunout(this.currentSystemId,w)) {
      const out=buildSlideRunout(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isMareBreach(this.currentSystemId,w)) {
      const out=buildMareBreach(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isTidalOffset(this.currentSystemId,w)) {
      const out=buildTidalOffset(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isCassiniAsh(this.currentSystemId,w)) {
      const out=buildCassiniAsh(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isPaleMoon(this.currentSystemId,w)) {
      const out=buildPaleMoon(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isHeliosSpokes(this.currentSystemId,w)) {
      const out=buildHeliosSpokes(THREE,w,starPos);
      this.planetAtmoDisposables.push(...out.disposables);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isUmbraRing(this.currentSystemId,w)) {
      const out=buildUmbraRing(THREE,w,starPos);
      this.planetAtmoDisposables.push(...out.disposables);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isCarinaRing(this.currentSystemId,w)) {
      const out=buildCarinaGas(THREE,w,starPos);
      this.planetAtmoDisposables.push(...out.disposables);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isOlympusTerraces(this.currentSystemId,w)) {
      const out=buildOlympusMoon(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isOuterAzure(this.currentSystemId,w)) {
      const a=buildAzure(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:a.group,starPos:starPos.clone(),updaters:[a.update]});
      return a.group;
    }
    const group = new THREE.Group();
    const planetPos = new THREE.Vector3(...w.pos);
    // True Physical Sun Direction from planet center to actual star position!
    const sunDir = starPos.clone().sub(planetPos).normalize();
    const ringTilt = Array.isArray(w.ringTilt)
      ? new THREE.Euler(w.ringTilt[0], w.ringTilt[1], w.ringTilt[2], w.ringTilt[3] || 'XYZ')
      : new THREE.Euler(Math.PI * 0.42, 0.18, 0.0);
    const atmoPatch = getAnimatedPlanetUniformsPatch(THREE, sunDir);
    const surface = resolveWorldSurface(w);
    const outer = surface ? null : resolveOuterSurface(w);
    const olympus = isOlympus(this.currentSystemId,w);
    const material = olympus ? createOlympusGlobeMaterial(THREE,w,sunDir) : surface ? createWorldMaterial(surface)
      : createOuterMaterial(outer ?? { type: 'rock', seed: 0, color: w.color ?? 0x969eab, variant: 0 });
    material.uniforms.uLight = atmoPatch.uniforms.uAtmoSunDir;
    material.uniforms.uWeatherTime = atmoPatch.uniforms.uAtmoTime;
    const small = w.radius < 6;
    const bodyGeo = new THREE.SphereGeometry(w.radius, olympus ? 120 : small ? 56 : 80, olympus ? 78 : small ? 36 : 52);
    if (olympus) bodyGeo.scale(1,OLYMPUS_OBLATE,1);
    if (w.planetType === 'moon') {
      let seedHash = 0;
      const idStr = String(w.id || w.name || 'moon');
      for (let ci = 0; ci < idStr.length; ci += 1) seedHash = ((seedHash * 31) + idStr.charCodeAt(ci)) % 997;
      applyMathematicalMoonRelief(THREE, bodyGeo, w.radius, (seedHash % 19) * 0.37 + 0.5);
    }
    const body = new THREE.Mesh(bodyGeo, material);
    // Wind, cloud shell and aurora rotate inside a fixed equatorial frame.
    const equator = w.ring ? new THREE.Group() : group;
    if (w.ring) {
      equator.rotation.copy(ringTilt);
      equator.rotateX(Math.PI / 2);
      group.add(equator);
      material.uniforms.uRingSpan.value.set(1.32, 1.10);
      material.uniforms.uRingDepth.value = w.ringShadowStrength ?? .48;
    }
    equator.add(body);
    group.userData.planetBody = body;
    if (olympus) group.userData.olympusFlow=material.userData.olympus;
    else this.animatedObjects.push({ obj: body, rotY: 0.008 });

    // Layer 2 & 3: Phase D 活体动态大气（差速纬向急流动态云层 + 瑞利/米氏地平线薄纱散射晕 + 磁极流动极光）
    const pTypeName = w.planetType || (w.ring ? 'gas' : 'terrestrial');
    const isIcyMoon = pTypeName === 'ice' && Boolean(w.parentId);
    const hasLivingClouds = ['terrestrial', 'ecumenopolis', 'ocean', 'eyeball', 'gas', 'iceGiant', 'toxic', 'ice'].includes(pTypeName) && !(pTypeName === 'ice' && ((w.planetVariant ?? 0) === 0 || isIcyMoon));
    // 真空碳晶岩星 (obsidian)、伴生小冰卫星与已有专属光化学霾外层的毒雾星 (toxic) 不重复叠加通用大气壳
    const hasLivingLimb = ['terrestrial', 'ecumenopolis', 'ocean', 'eyeball', 'gas', 'iceGiant', 'ice'].includes(pTypeName) && !isIcyMoon;
    const hasPolarAurora = ['terrestrial', 'ecumenopolis', 'ocean', 'eyeball', 'gas', 'iceGiant'].includes(pTypeName);

    const updaters = [(elapsed, nextSun) => atmoPatch.update(elapsed, nextSun)];
    if (hasLivingClouds && !olympus) {
      const cloudShell = createDynamicCloudShell(THREE, {
        radius: w.radius,
        sunDir,
        planetType: pTypeName,
        variant: w.planetVariant ?? 0,
        baseColor: w.color,
      });
      equator.add(cloudShell.mesh);
      this.planetAtmoDisposables.push(cloudShell.mesh.geometry, cloudShell.material);
      updaters.push((elapsed, nextSun) => cloudShell.update(elapsed, nextSun));
    }
    if (hasLivingLimb && !olympus) {
      const limbShell = createAtmosphereLimbShell(THREE, {
        radius: w.radius,
        sunDir,
        planetType: pTypeName,
        variant: w.planetVariant ?? 0,
        baseColor: w.color,
      });
      equator.add(limbShell.mesh);
      this.planetAtmoDisposables.push(limbShell.mesh.geometry, limbShell.material);
      updaters.push((elapsed, nextSun) => limbShell.update(elapsed, nextSun));
    }
    if (hasPolarAurora && !olympus) {
      const auroraShell = createPolarAuroraShell(THREE, {
        radius: w.radius,
        sunDir,
        planetType: pTypeName,
      });
      equator.add(auroraShell.mesh);
      this.planetAtmoDisposables.push(auroraShell.mesh.geometry, auroraShell.material);
      updaters.push((elapsed, nextSun) => auroraShell.update(elapsed, nextSun));
    }
    // Solar-Atlas 数学天文现象层（活火山硫磺喷羽 / 冰火山南极喷流 / 气态巨星等离子环与 E 环 / 偏心磁极极光 / 瑞利黄昏红移 / 泰坦光化学霾）
    const phenom = olympus ? {} : attachExploreCelestialPhenomena(THREE, equator, body, w, sunDir);
    if (phenom.disposables?.length) this.planetAtmoDisposables.push(...phenom.disposables);
    if (phenom.updaters?.length) updaters.push(...phenom.updaters);
    this.planetAtmoUpdaters.push({ group, starPos: starPos.clone(), updaters });

    // 第四层：多尺度宽窄丝绸颗粒星环（按行星类型与色相差异化配色 + fwidth 抗闪烁 + 动态公转本影同步）
    if (w.ring) {
      const ringBaseTint = pTypeName === 'iceGiant'
        ? new THREE.Color('#7cc8f0').lerp(new THREE.Color(w.color || 0x4ca8e8), 0.38)
        : pTypeName === 'desert'
          ? new THREE.Color('#c88254')
          : new THREE.Color('#bfa892').lerp(new THREE.Color(w.color || 0xc8b498), 0.34);
      const ringMat = new THREE.ShaderMaterial({
        uniforms: {
          uInner: { value: w.radius * 1.32 },
          uOuter: { value: w.radius * 2.42 },
          uPlanetR: { value: w.radius },
          uSunDir: { value: sunDir.clone() },
          uRingTint: { value: ringBaseTint },
        },
        transparent: true, side: THREE.DoubleSide, depthWrite: false,
        vertexShader: `
          varying vec3 vLocal; varying vec3 vWorldRel;
          void main(){
            vLocal = position;
            vWorldRel = (modelMatrix * vec4(position, 1.0)).xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uInner; uniform float uOuter; uniform float uPlanetR; uniform vec3 uSunDir; uniform vec3 uRingTint;
          varying vec3 vLocal; varying vec3 vWorldRel;
          float hash1(float p){ return fract(sin(p * 127.1) * 43758.5453); }
          float noise1(float p){ float i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(hash1(i), hash1(i+1.0), f); }
          float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
          void main(){
            float r = (length(vLocal.xy) - uInner) / (uOuter - uInner);
            float ang = atan(vLocal.y, vLocal.x);
            float dr = max(fwidth(r), 0.0004);
            // 屏幕空间导数自适应抗闪烁过滤：保留细腻径向环纹与切向碎冰微粒肌理
            float aaMid = 1.0 - smoothstep(0.003, 0.065, dr * 16.0);
            float aaFine = 1.0 - smoothstep(0.002, 0.032, dr * 40.0);
            float macroZones = 0.34 + 0.66 * noise1(r * 22.0 + 0.7);
            float subZones = 0.5 + 0.5 * noise1(r * 52.0 + 3.1);
            float midRinglets = (0.5 + 0.5 * sin(r * 135.0 + noise1(r * 15.0) * 2.8)) * aaMid + 0.5 * (1.0 - aaMid);
            float microGrain = (noise2(vec2(r * 240.0, cos(ang) * 14.0 + sin(ang) * 14.0)) * 0.6 + noise1(r * 320.0) * 0.4) * aaFine + 0.5 * (1.0 - aaFine);
            float bands = clamp(0.18 + 0.82 * (macroZones * 0.38 + subZones * 0.24 + midRinglets * 0.24 + microGrain * 0.14), 0.0, 1.0);

            // 多层级宽窄间隙（暗淡 C 内纱、B 主环精细暗纹、卡西尼主缝、恩克窄缝）
            float innerCRing = mix(0.24, 1.0, smoothstep(0.04, 0.22, r));
            float innerDivision = smoothstep(0.005, 0.014, abs(r - 0.19));
            float secondaryGap = smoothstep(0.007, 0.017, abs(r - 0.36));
            float cassiniMain = smoothstep(0.018, 0.042, abs(r - 0.58));
            float outerDivision = smoothstep(0.004, 0.012, abs(r - 0.73));
            float enckeGap = smoothstep(0.006, 0.016, abs(r - 0.86));
            float edge = smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.88, 1.0, r));

            // 解析射线-球体本影相交（实时随开普勒公转方向刷新）
            vec3 sunN = normalize(uSunDir);
            float b = dot(vWorldRel, sunN);
            float c = dot(vWorldRel, vWorldRel) - uPlanetR * uPlanetR;
            float disc = b * b - c;
            float shadow = 1.0;
            if (b < 0.0 && disc > 0.0) {
              float penumbra = 1.0 - smoothstep(0.0, uPlanetR * uPlanetR * 0.09, disc);
              shadow = mix(0.018, 1.0, penumbra);
            }

            vec3 dustShadowTone = uRingTint * 0.16;
            vec3 ringLitTone = mix(uRingTint * 0.58, uRingTint * 0.96, macroZones);
            ringLitTone = mix(ringLitTone, vec3(0.56, 0.64, 0.72), smoothstep(0.60, 0.90, r) * 0.28);
            // Solar-Atlas 冰环微粒结晶闪耀（近距离掠过冰环时呈现细腻碎冰高光）
            float iceSparkle = pow(noise2(vec2(r * 420.0, ang * 92.0)), 6.0) * aaFine * 0.55;
            vec3 col = (mix(dustShadowTone, ringLitTone, bands) + vec3(0.88, 0.94, 1.0) * iceSparkle) * shadow;
            float gaps = innerCRing * innerDivision * secondaryGap * cassiniMain * outerDivision * enckeGap;
            float ticks = .53 + .19*sin(834.*r + 2.5*sin(70.*r)) + .13*sin(2114.*r) + .14*sin(384.*r);
            float density = mix(1., .64 + .65*ticks, 1.-smoothstep(.001,.006,fwidth(r)));
            col *= density * 1.22;
            float alpha = bands * gaps * edge * density * mix(0.92, 0.80, 1.0 - shadow);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(w.radius * 1.32, w.radius * 2.42, 160),
        ringMat,
      );
      pRing.rotation.copy(ringTilt);
      group.add(pRing);
      this.planetAtmoDisposables.push(pRing.geometry, ringMat);
      updaters.push((_elapsed, nextSun) => {
        if (nextSun) ringMat.uniforms.uSunDir.value.copy(nextSun);
      });
    }

    // Self-Illuminated Orbital Ring with Pinpoint Beacons (refined slim tether, zero edge clipping)
    if (w.hasOrbitalRing) {
      const rHolder = new THREE.Group();
      const ringRad = w.radius * 1.13;
      const oRing = new THREE.Mesh(
        new THREE.TorusGeometry(ringRad, 0.42, 8, 128),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.30, emissive: 0x0f172a, emissiveIntensity: 0.7 }),
      );
      const oGlowGold = new THREE.Mesh(
        new THREE.TorusGeometry(ringRad - 0.42, 0.14, 6, 128),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.0, 0.35) }),
      );
      const navCount = 120;
      const navInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.3, 0.65) }), navCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < navCount; i += 1) {
        const a = (i / navCount) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * ringRad, Math.sin(a) * ringRad, 0.6);
        dummy.updateMatrix();
        navInst.setMatrixAt(i, dummy.matrix);
      }
      rHolder.add(oRing, oGlowGold, navInst);
      this.systemDetailNodes.push(oGlowGold, navInst);
      rHolder.rotation.set(Math.PI * 0.41, 0.22, -0.18);
      group.add(rHolder);
      this.animatedObjects.push({ obj: rHolder, rotZ: 0.02 });
    }

    // 挂载实时太阳光方向向量，供开普勒公转时每帧更新真实昼夜晨昏线与环影
    group.userData.sunDir = sunDir;
    group.userData.fixedSun = Boolean(w.planetStarPos);

    group.position.copy(planetPos);
    return group;
  }

  // 3D 小行星/碎岩环带（InstancedMesh 真实受光不规则碎岩，整环缓慢公转）
  #buildAsteroidBelt(w) {
    const group = new THREE.Group();
    const count = w.count ?? 220;
    const innerR = w.innerR ?? 95;
    const outerR = w.outerR ?? 145;
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const posAttr = rockGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const n = 0.78 + 0.36 * Math.sin(vx * 5.2 + vy * 3.7) * Math.cos(vz * 4.3);
      posAttr.setXYZ(i, vx * n, vy * (n * 0.86), vz * n);
    }
    rockGeo.computeVertexNormals();
    const rockMat = new THREE.MeshStandardMaterial({
      color: w.color ?? 0x767068,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    });
    const inst = new THREE.InstancedMesh(rockGeo, rockMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      // 确定性伪随机分布，画面稳定可复现
      const s1 = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
      const s2 = Math.abs(Math.sin(i * 78.233 + 1.7182) * 24634.6345) % 1;
      const s3 = Math.abs(Math.sin(i * 39.425 + 9.2131) * 19532.3123) % 1;
      const ang = (i / count) * Math.PI * 2 + (s1 - 0.5) * 0.25;
      const r = innerR + s2 * (outerR - innerR);
      const isWideBelt = innerR > 600;
      const yOff = (s3 - 0.5) * (isWideBelt ? Math.max(28, (outerR - innerR) * 0.16) : 12.0);
      const scale = isWideBelt
        ? (2.1 + Math.pow(s1, 2.2) * 8.2)
        : (0.55 + Math.pow(s1, 2.2) * 2.4);
      dummy.position.set(Math.cos(ang) * r, yOff, Math.sin(ang) * r);
      dummy.rotation.set(s1 * 6.28, s2 * 6.28, s3 * 6.28);
      dummy.scale.set(scale * (0.8 + s2 * 0.5), scale * (0.7 + s3 * 0.4), scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
    const dustRingGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
    dustRingGeo.rotateX(-Math.PI / 2);
    const dustRingMat = new THREE.ShaderMaterial({
      uniforms: {
        uInnerR: { value: innerR },
        uOuterR: { value: outerR },
        uColor: { value: new THREE.Color(w.color ?? 0x8ea0b8) },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vLocal; void main(){ vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uInnerR; uniform float uOuterR; uniform vec3 uColor;
        varying vec3 vLocal;
        void main() {
          float t = clamp((length(vLocal.xz) - uInnerR) / max(1.0, uOuterR - uInnerR), 0.0, 1.0);
          vec2 dir = normalize(vLocal.xz);
          float sweep = 0.5 + 0.5 * dot(dir, vec2(-0.8, 0.6));
          float bands = 0.58 + 0.26 * sin(t * 39.0 + dir.y * 1.8) + 0.16 * sin(t * 82.0 + dir.x);
          vec2 cell = floor(vLocal.xz * 0.24);
          float grit = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float dust = pow(max(0.0, sin(t * 3.14159265)), 1.35);
          float alpha = dust * (0.045 + 0.15 * bands + 0.26 * pow(grit, 9.0)) * (0.55 + sweep);
          gl_FragColor = vec4(mix(uColor, vec3(0.53, 0.42, 0.32), sweep * 0.32), alpha);
        }
      `,
    });
    const beltDustRing = new THREE.Mesh(dustRingGeo, dustRingMat);
    beltDustRing.visible = false;
    group.add(beltDustRing);
    group.userData.rockInst = inst;
    if (isDustFan(this.currentSystemId,w)) this.planetAtmoDisposables.push(...attachDustFan(THREE,group,inst));
    if (isTwinTransit(this.currentSystemId,w)) this.planetAtmoDisposables.push(...attachTwinTransit(THREE,group,inst));
    if(isOuterShape(this.currentSystemId,w))this.planetAtmoDisposables.push(...attachOuterShape(THREE,group,inst,w));
    if(isImperialBelt(this.currentSystemId,w))this.planetAtmoDisposables.push(...attachBeltSurvey(THREE,group,inst,w));
    group.userData.beltDustRing = beltDustRing;
    group.position.set(...w.pos);
    if (Array.isArray(w.tilt)) {
      group.rotation.set(w.tilt[0], w.tilt[1], w.tilt[2]);
    }
    this.animatedObjects.push({ obj: group, rotY: 0.014 });
    return group;
  }

  // 双尾活跃冰彗星（程序化冰晶彗核 + 全向朝向彗发 + 动态离子/尘埃双尾实时背离恒星）
  #buildComet(w, starPos) {
    if (isDysonComet(this.currentSystemId,w)) {
      const out=buildDysonComet(THREE,w,starPos);
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    if (isPilgrimComet(this.currentSystemId,w)) {
      const out=buildPilgrimComet(THREE,w,starPos);
      this.animatedObjects.push({obj:out.halo,billboard:true});
      this.planetAtmoUpdaters.push({group:out.group,starPos:starPos.clone(),updaters:[out.update]});
      return out.group;
    }
    const group = new THREE.Group();
    const pos = new THREE.Vector3(...w.pos);
    const awayDir = pos.clone().sub(starPos).normalize();
    const tailLen = w.tailLen ?? 46;
    const cometTime = { value: 0 };

    // The compact nucleus is reflected light. Keep the luminous gas in a
    // separate coma so the uneven, rotating surface survives a close pass.
    const coreGeo = new THREE.IcosahedronGeometry(1, 13);
    const vertices = coreGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i=0;i<vertices.count;i++) {
      v.fromBufferAttribute(vertices,i);
      const radius = w.radius*(.32 + .045*Math.sin(7*v.x+2*v.z)*Math.cos(4*v.y)
        + .016*Math.sin(17*v.z+6*v.x)*Math.cos(15*v.y));
      vertices.setXYZ(i, v.x*radius*1.32, v.y*radius*.82, v.z*radius);
    }
    coreGeo.computeVertexNormals();
    const coreMat = createOuterMaterial({type:'rock',seed:w.radius,color:0x899eae,variant:0});
    coreMat.uniforms.uLight.value.copy(awayDir).negate();
    const core = new THREE.Mesh(coreGeo,coreMat);
    const coma = new THREE.Mesh(
      new THREE.PlaneGeometry(w.radius * 4.2, w.radius * 4.2),
      new THREE.ShaderMaterial({
        uniforms: { uTime: cometTime },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float pulse = 0.90 + 0.10 * sin(uTime * 3.2 - r * 5.0);
            float g = (exp(-r * r * 5.8) * 0.85 + exp(-r * 2.8) * 0.28) * pulse;
            gl_FragColor = vec4(0.48, 0.81, 1.15, g * (1.0-smoothstep(0.15,1.0,r)) * .46);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    group.add(core, coma);
    this.animatedObjects.push({ obj: coma, billboard: true, uniformTime: cometTime });
    this.animatedObjects.push({ obj: core, rotY:.12, rotZ:.04 });

    const makeTail = (len, width, colRGB, alphaScale, flowSpeed) => {
      // 彗头细窄融入彗发、向深空尾端自然张开的空心散射锥，结合视图空间法线 Fresnel 羽化，彻底消除硬直筒轮廓边
      const geo = new THREE.CylinderGeometry(width * 1.85, width * 0.22, len, 32, 16, true);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, len * 0.5);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: cometTime },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main(){
            vUv = uv;
            vNormalView = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main(){
            // vUv.y = 0 在彗头，vUv.y = 1 在尾端
            float along = vUv.y;
            // 视角无关的径向柔和羽化：管壁轮廓边缘平滑衰减到 0，消除生硬直边
            float edgeSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);
            float filament = 0.68 + 0.22 * sin(vUv.x * 37.699 + along * 8.0 - uTime * ${flowSpeed})
              + 0.14 * sin(vUv.x * 62.832 - along * 14.0 + uTime * (${flowSpeed} * 0.7));
            float headIn = smoothstep(0.0, 0.12, along);
            float tailOut = pow(max(0.0, 1.0 - along), 1.85);
            float a = clamp(headIn * tailOut * edgeSoft * filament * ${alphaScale}, 0.0, 0.72);
            if (a < 0.003) discard;
            gl_FragColor = vec4(${colRGB}, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      return new THREE.Mesh(geo, mat);
    };

    // 1) 笔直纤长的电光冰蓝离子尾（随公转实时严格背离恒星方向）
    const ionTail = makeTail(tailLen, w.radius * 0.85, 'vec3(0.32, 0.78, 1.25)', '0.58', '5.5');
    const unitZ = new THREE.Vector3(0, 0, 1);
    const tmpAway = new THREE.Vector3();
    const tmpDust = new THREE.Vector3();
    ionTail.quaternion.setFromUnitVectors(unitZ, awayDir);
    // 2) 微偏角度的暖白尘埃尾
    const dustDir = awayDir.clone().add(new THREE.Vector3(0.16, -0.14, 0.05)).normalize();
    const dustTail = makeTail(tailLen * 0.78, w.radius * 1.45, 'vec3(0.95, 0.84, 0.65)', '0.36', '2.8');
    dustTail.quaternion.setFromUnitVectors(unitZ, dustDir);

    group.add(ionTail, dustTail);
    group.position.copy(pos);
    // 开普勒公转时实时重指彗尾背向恒星（避免沿轨道运行半圈后彗尾倒指恒星）
    this.planetAtmoUpdaters.push({
      group,
      starPos: starPos.clone(),
      updaters: [(_elapsed, nextSun) => {
        if (!nextSun) return;
        coreMat.uniforms.uLight.value.copy(nextSun);
        tmpAway.copy(nextSun).negate().normalize();
        ionTail.quaternion.setFromUnitVectors(unitZ, tmpAway);
        tmpDust.copy(tmpAway).add(new THREE.Vector3(0.16, -0.14, 0.05)).normalize();
        dustTail.quaternion.setFromUnitVectors(unitZ, tmpDust);
      }],
    });
    return group;
  }

  // 高速旋转脉冲中子星（电光沸腾中子星核 + 全向电离晕 + 双极相对论等离子喷流 + 柔和赤道电离盘）
  #buildPulsar(w) {
    const group = new THREE.Group();
    const spinPivot = new THREE.Group();
    const uTime = { value: 0 };

    // 致密高能蓝白电光沸腾中子星核与全向朝向电离晕（修补 billboard 消除侧看纸片缝）
    const coreFx = createStellarSphereMaterial('#ffffff', '#7ce8ff', '#1b64c8', 2.6);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(w.radius * 0.24, 36, 28),
      coreFx.mat,
    );
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(w.radius * 2.6, w.radius * 2.6),
      new THREE.ShaderMaterial({
        uniforms: { uTime },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float pulse = 0.88 + 0.12 * sin(uTime * 10.0);
            float g = (exp(-r * r * 7.5) * 0.95 + exp(-r * 2.6) * 0.34) * pulse;
            gl_FragColor = vec4(vec3(0.32, 0.88, 1.28) * g, clamp(g * smoothstep(1.0, 0.12, r), 0.0, 0.95));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    // 柔和赤道电离粒子盘（径向无硬边）
    const eqDisk = new THREE.Mesh(
      new THREE.PlaneGeometry(w.radius * 3.0, w.radius * 3.0),
      new THREE.ShaderMaterial({
        uniforms: { uTime },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float a = atan(vUv.y, vUv.x);
            float ring = smoothstep(0.24, 0.44, r) * (1.0 - smoothstep(0.58, 0.98, r));
            float wave = 0.68 + 0.32 * sin(a * 4.0 + r * 12.0 - uTime * 3.0);
            vec3 col = mix(vec3(0.56, 0.90, 1.0), vec3(0.22, 0.56, 0.94), smoothstep(0.30, 0.92, r));
            gl_FragColor = vec4(col, ring * wave * 0.30);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    eqDisk.rotation.x = Math.PI * 0.46;
    group.add(core, halo, eqDisk);
    this.animatedObjects.push({ obj: halo, billboard: true, uniformTime: coreFx.uniforms.uTime });

    // 双极相对论等离子喷流锥（基于视角法线柔化边缘，消除硬圆锥轮廓线）
    const jetLen = w.radius * 4.6;
    const jetMat = new THREE.ShaderMaterial({
      uniforms: { uTime },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv; varying vec3 vVN; varying vec3 vEye;
        void main(){
          vUv = uv;
          vVN = normalize(normalMatrix * normal);
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          vEye = -view.xyz;
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: `
        uniform float uTime; varying vec2 vUv; varying vec3 vVN; varying vec3 vEye;
        void main(){
          float along = vUv.y;
          float wave = 0.78 + 0.22 * sin(along * 28.0 - uTime * 14.0);
          // Close, banked flybys see the beam obliquely at the frame edge.
          float facing = abs(dot(normalize(vVN),normalize(vEye)));
          float edgeSoft = pow(facing, 3.4);
          float coreBeam = pow(facing, 14.0);
          float fade = pow(max(0.0, 1.0 - along), 1.55) * smoothstep(0.0, 0.06, along);
          vec3 col = mix(vec3(0.18, 0.72, 1.25), vec3(0.88, 1.02, 1.38), coreBeam * 0.75 + (1.0 - along) * 0.35);
          float a = fade * (edgeSoft * 0.31 + coreBeam * 0.54) * wave;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    for (const dir of [1, -1]) {
      const jGeo = new THREE.ConeGeometry(w.radius * 0.44, jetLen, 28, 1, true);
      if (dir < 0) jGeo.rotateX(Math.PI);
      jGeo.translate(0, dir * jetLen * 0.5, 0);
      const jMesh = new THREE.Mesh(jGeo, jetMat);
      spinPivot.add(jMesh);
    }

    // 柔和电离磁力线微晕环（纤细半透明，不做硬原子符号线条）
    for (let mi = 0; mi < 2; mi += 1) {
      const mRing = new THREE.Mesh(
        new THREE.TorusGeometry(w.radius * (0.78 + mi * 0.32), 0.14, 8, 56),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 0.82, 1.18), transparent: true, opacity: 0.18 - mi * 0.05 }),
      );
      mRing.rotation.set(Math.PI * 0.5, mi * (Math.PI * 0.5), 0.18);
      spinPivot.add(mRing);
    }
    spinPivot.rotation.set(0.32, 0.15, -0.42);
    group.add(spinPivot);
    group.position.set(...w.pos);

    this.animatedObjects.push({ uniformTime: uTime });
    this.animatedObjects.push({ obj: spinPivot, rotY: 0.85 });
    return group;
  }

  #advanceWarpBolts(position, dt, drive) {
    this.warpBolts.position.copy(position);
    this.warpBolts.rotation.set(this.shipPitch,this.shipYaw,0,'YXZ');
    advanceWarpDust(this.warpBolts, dt, drive);
  }

  #startWarpFlight(targetId, color, signalId = null, resumeSeen = 0, free = false) {
    if (this.homeportArrival || this.intraWarp?.active) return false;
    this.endFlypast();
    if (this.voyagerTour?.isActive()) this.voyagerTour.stop();
    if (this.ringDive) this.ringDive.active = false;
    if (this.wonderDive) this.wonderDive.active = false;
    if (this.ringRailTour?.active) this.stopRingRailTour?.();
    this.intraWarp = null;
    endPass(this);
    this.warpFrame.begin(this.camera, this.shipPos);
    this._diveExitTransition = null;
    this.undockState.active = false;
    this.shipCloseInspect = false;
    this.dockedAtPort = false;
    this.warpTargetId = targetId;
    applySignature(this.warpBoltUniforms,warpSignature(targetId,true));
    this.warpBoltUniforms.uRelease.value = 0;
    this.warpBoltUniforms.uTravel.value = 0;
    this.warpSignalId = signalId;
    this.warpFree = free;
    this.warpResumeSeen = resumeSeen;
    this.warpPass = null;
    this.warpCosmos?.setDestinationProfile(targetId, color, this.camera.aspect);
    this.warpBoltUniforms.uAccent.value.set(color ?? 0x92ccff);
    this.warpPath = targetId === 'homeport-interior' ? RING_APPROACH : OPEN_APPROACH;
    this.warpApproaching = false;
    const aligning = this.carrierPending || this.#stillCompiling(this.carrierPrograms);
    this.warpState = aligning ? 'aligning' : 'charging';
    this.alignDeadline = performance.now() + 4000;
    this.warpTimer = 0;
    this.warpLaunchRoll = this.shipRoll;
    this.warpLaunchPitch = this.shipPitch;
    this.setCameraMode('cruise');
    this.systemGroup.visible = true;
    return true;
  }

  #prepareFirstWarp() {
    const closeUp = [this.carrierModel];
    for (const { mesh } of this.wonderMeshes) {
      if (mesh.userData.rockInst) closeUp.push(mesh.userData.rockInst);
    }
    if (this.currentSystemId === 'imperial-core') {
      if (this.ringLowCloudMesh) closeUp.push(this.ringLowCloudMesh);
      if (this.spaceportTraffic) closeUp.push(this.spaceportTraffic.group);
    }
    // compile() submits links without polling for completion, including on
    // drivers that don't expose KHR_parallel_shader_compile.
    this.carrierPrograms = new Set();
    this.#primeShaders(closeUp, true, this.carrierPrograms);
    if (this.currentSystemId === 'imperial-core' || this.stagedSystem?.spec.id === 'imperial-core') {
      this.#primeShaders([this.carrierModel], false);
    }
  }

  #preparePortArrival(stage) {
    // Keep the live sky and ship on their transit programs. Three's compile()
    // changes currentProgram even on shared materials already being drawn.
    const transit = [
      this.skyDome, this.starfield, this.carrierModel, this.warpCosmos.group,
      this.parallaxDust, this.atmoDiveFx.group, this.warpBolts, this.warpBowShock,
      this.warpExitRing, this.hyperspaceTunnel, this.exhaustMotes,
    ].filter(Boolean);
    const roots = [...transit, ...this.systemGroup.children];
    const lights = new Map();
    this.scene.traverseVisible(node => { if (node.isLight) lights.set(node, null); });
    for (const root of this.systemGroup.children) {
      root.traverseVisible(node => { if (node.isLight) lights.set(node, root); });
    }
    const lighting = new THREE.Scene();
    lighting.environment = this.scene.environment;
    stage.linking = true;
    let index = 0;
    const submit = () => {
      if (this.stagedSystem !== stage) return;
      const deadline = performance.now() + 5;
      do {
        const root = roots[index++];
        // compile(root, camera, lighting) gathers lights from both arguments.
        lighting.children = [...lights.keys()].filter(light => lights.get(light) !== root);
        this.#primeShaders([root], true, stage.programs, lighting);
        if (index <= transit.length) this.#primeShaders([root], false, null);
      } while (index < roots.length && performance.now() < deadline);
      stage.linking = index < roots.length;
      if (stage.linking) requestAnimationFrame(submit);
    };
    requestAnimationFrame(submit);
  }

  #stillCompiling(programs) {
    if (!programs?.size) return false;
    for (const program of programs) {
      if (program.program && !program.isReady()) return true;
      programs.delete(program);
    }
    return false;
  }

  #primeShaders(roots, showSystem, programs = this.stagedSystem?.programs, lighting = this.scene) {
    // Match the render pass's output and lights without displaying a frame.
    const target = this.renderer.getRenderTarget();
    const visible = this.systemGroup.visible;
    try {
      this.systemGroup.visible = showSystem;
      if (this.qualityMode !== 'perf') this.renderer.setRenderTarget(this.composer.readBuffer);
      for (const root of roots) {
        const materials = this.renderer.compile(root, this.camera, lighting);
        if (!programs || !this.renderer.extensions.has('KHR_parallel_shader_compile')) continue;
        // Capture the actual linked variant now. The same material can be
        // drawn under a different light count before we show the port.
        for (const material of materials) {
          const program = this.renderer.properties.get(material).currentProgram;
          if (program?.isReady) programs.add(program);
        }
      }
    } finally {
      this.renderer.setRenderTarget(target);
      this.systemGroup.visible = visible;
    }
  }

  #placeWarpArrival() {
    this.warpAnchor = null;
    if (this.stagedSystem) {
      const { spec, starPos } = this.stagedSystem;
      this.currentSystemId = spec.id;
      this.archiveStore.ledger?.visit('explore-system:' + spec.id);
      this.#applySystemLighting(spec, starPos);
      this.stagedSystem = null;
      this.#updateGalaxyCurrentHighlight();
      this.#syncSystemScaleVisuals();
    }
    if (this.warpTargetId === 'homeport-interior') {
      if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
      this.#placeShipAtRingInteriorWarp({ instantCam: true });
      return;
    }
    if (this.currentSystemId !== this.warpTargetId) this.loadSystem(this.warpTargetId);
    // Only resolve the bearing after staging. The anchor can be a moving moon
    // and its visual radius and orientation belong to the destination scene.
    if (this.warpSignalId) {
      const body = this.wonderMeshes.find(w => w.spec.id === this.warpSignalId);
      const system = STAR_SYSTEMS.find(s => s.id === this.currentSystemId);
      const pass = body && planPass(body,system.starPos);
      if (pass) {
        pass.free = this.warpFree;
        if (!pass.free) resumePass(pass, this.warpResumeSeen);
        this.warpPass = pass;
        this.warpAnchor = body.mesh;
        this.warpOffset.subVectors(pass.startedAt,body.mesh.position);
        this.shipPos.copy(pass.startedAt);
        this.undockState.active = false;
        this.disengageOrbit();
        pointShip(this,pass.free ? pass.aim : echoHeading(pass,this.camera.aspect));
        this.#syncFlightStateAfterScriptedPose();
        return;
      }
    }
    if (this.currentSystemId === 'imperial-core') {
      // Use the outbound traffic axis, without restarting the 11.5 s first launch.
      this.skipOpening();
    } else {
      const spec = STAR_SYSTEMS.find(s => s.id === this.currentSystemId);
      const portraitRange = THREE.MathUtils.clamp(1 / this.camera.aspect, 1, 1.85);
      const shot = sectorShot(spec.id);
      const landmark = shot?.subject;
      const body = landmark && this.wonderMeshes.find(w => w.spec.id === landmark);
      this.shipPitch = 0;
      if (body) {
        // Approach the sunlit limb. Follow the moving anchor even at 50x time.
        this.warpAnchor = body.mesh;
        const sun = this.primaryStarPos;
        const pos = body.mesh.position;
        this.shipYaw = body.spec.isGate ? 0 : Math.atan2(sun.x - pos.x, sun.z - pos.z) + shot.bearing;
        const range = body.spec.radius * (body.spec.ring ? 3.65 : 2.6) * portraitRange;
        this.warpOffset.set(Math.sin(this.shipYaw) * range, -body.spec.radius * 0.26, Math.cos(this.shipYaw) * range);
        this.shipPos.copy(pos).add(this.warpOffset);
      } else {
        const range = arrivalDistance(spec) * portraitRange;
        this.shipYaw = shot?.bearing ?? this.#getSystemViewPreset(spec.id).yaw * 0.18;
        this.shipPos.copy(this.primaryStarPos);
        this.shipPos.x += Math.sin(this.shipYaw) * range;
        this.shipPos.y -= range * 0.045;
        this.shipPos.z += Math.cos(this.shipYaw) * range;
      }
    }
    this.#syncFlightStateAfterScriptedPose();
  }

  #revealSystem() {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      this.setCameraMode('system',{smoothFromCurrent:false,withIntro:false});
      return;
    }
    const anchor = this.warpAnchor?.position ?? (this.currentSystemId === 'imperial-core'
      ? this.undockState.transitHub : this.sysOrbitCenter);
    this.setCameraMode('system', { smoothFromCurrent: true, withIntro: true, reveal: true });
    this.sysIntro.anchor = anchor;
    this.sysIntro.shot = sectorShot(this.currentSystemId);
    const subject = this.wonderMeshes.find(item=>item.spec.id===this.sysIntro.shot?.subject);
    this.sysIntro.nativeFlight = true;
    this.sysIntro.bodyRadius = subject?.spec.planetType ? subject.spec.radius*subject.mesh.scale.x : 0;
    this.arrivalBodyId=null;
    this.sysIntro.dur = this.sysIntro.shot?.seconds ?? SYSTEM_REVEAL_SECONDS;
    this.sysIntro.pilot = new ArrivalPilot(this.camera,this.shipGroup);
    this.sysIntro.pilot.berth.sub(anchor);
    this.sysIntro.startFov = this.camera.fov;
    this.warpFrame.beginReveal(this.camera, this._camLookTarget, anchor, this.sysOrbitCenter, this.sysIntro);
  }

  startWarp(targetSystemId, signalId = null, resumeSeen = 0, { free = false } = {}) {
    if (this.homeportArrival || this.carrierAtBerth) return false;
    if (this.warpState !== 'idle' || targetSystemId === this.currentSystemId) return false;
    const target = STAR_SYSTEMS.find((s) => s.id === targetSystemId);
    if (!target) return false;
    if (signalId && !target.wonders.some(w => w.id === signalId && skyFamily(w))) return false;
    return this.#startWarpFlight(targetSystemId, target.starColor || 0xf5e2bc, signalId, resumeSeen, free);
  }

  startVoyagerGrandTour(opts = {}) {
    if (this.homeportArrival || !this.voyagerTour) return false;
    if (this.cameraMode === 'galaxy' || this.cameraMode === 'system') {
      this.cameraMode = 'chase';
      if (this.galaxyGroup) this.galaxyGroup.visible = false;
      if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;
      this.systemGroup.visible = true;
    }
    if (this.ringDive) this.ringDive.active = false;
    if (this.wonderDive) this.wonderDive.active = false;
    if (this.ringRailTour?.active) this.stopRingRailTour?.();
    if (this.intraWarp) this.intraWarp = null;
    if (this.shipCloseInspect) this.setShipCloseInspect?.(false);
    this.dockedAtPort = false;
    this.shipGroup.visible = true;
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) || STAR_SYSTEMS[0];
    const ok = this.voyagerTour.start(sys, this.wonderMeshes, {
      ...opts,
      onPhaseChange: (st) => {
        opts.onPhaseChange?.(st);
        this.onStateChange?.(this.getStatus());
      },
      onComplete: (st) => {
        this.#syncFlightStateAfterScriptedPose?.();
        opts.onComplete?.(st);
        this.onStateChange?.(this.getStatus());
      },
    });
    this.onStateChange?.(this.getStatus());
    return ok;
  }

  stopVoyagerGrandTour() {
    if (!this.voyagerTour?.isActive()) return false;
    this.voyagerTour.stop();
    this.#syncFlightStateAfterScriptedPose?.();
    this.onStateChange?.(this.getStatus());
    return true;
  }

  skipVoyagerLeg() {
    if (!this.voyagerTour?.isActive()) return false;
    const ok = this.voyagerTour.skipLeg();
    this.onStateChange?.(this.getStatus());
    return ok;
  }

  getVoyagerTourState() {
    return this.voyagerTour?.getState() ?? null;
  }

  startCinematicWarp(targetSystemId) {
    return this.startWarp(targetSystemId);
  }

  openWarpConfirm(targetSystemId, { autoConfirm = false } = {}) {
    if (!this.warpCinema) return false;
    const fromSys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) || STAR_SYSTEMS[0];
    const toSys = STAR_SYSTEMS.find((s) => s.id === targetSystemId)
      || STAR_SYSTEMS[(STAR_SYSTEMS.indexOf(fromSys) + 1) % STAR_SYSTEMS.length];
    return this.warpCinema.openConfirm({
      from: fromSys,
      to: toSys,
      systems: STAR_SYSTEMS,
      autoConfirm,
      onConfirm: (chosen) => {
        this.startWarp(chosen?.id || toSys.id);
      },
    });
  }

  openInteractiveStarMap() {
    if (!this.warpCinema) return false;
    return this.warpCinema.openStarMap({
      systems: STAR_SYSTEMS,
      currentId: this.currentSystemId,
      onConfirm: (targetSys) => {
        if (targetSys?.id) this.startWarp(targetSys.id);
      },
    });
  }

  getWarpCinemaState() {
    return {
      active: this.warpState !== 'idle',
      phase: this.warpState,
      modalOpen: Boolean(this.warpCinema?.isOpen?.()),
    };
  }

  // 一键超空间跃迁直达 28,000 × 2,800 km 母港环内空气跃迁信标
  warpToHomeportInterior() {
    if (this.homeportArrival) return false;
    if (this.carrierAtBerth || this.warpState !== 'idle') return false;
    return this.#startWarpFlight('homeport-interior', 0xfff2dc);
  }

  #placeShipAtRingInteriorWarp({ instantCam = false } = {}) {
    if (this.currentSystemId !== 'imperial-core' || !this.homeportRingRoot) return false;
    this.colonyStationGroup?.updateMatrixWorld(true);
    this.homeportRingRoot.updateMatrixWorld(true);
    // 空降在距地面仅 38 单位（~380 km）的低空观景航道，2,800 km 宽阔都市铺满左右视野，正前方主地标巍峨耸立！
    const spawnLocal = new THREE.Vector3(1352.0, -10.0, -68.0);
    const lookLocal = new THREE.Vector3(1366.0, -12.0, 75.0);
    const spawnWorld = spawnLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);
    const lookWorld = lookLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);

    this.ringEntryAssist = true;
    this.ringEntryManualHold = 0;
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.lockedWonderId = 'imp-station';

    this.shipPos.copy(spawnWorld);
    this.shipGroup.position.copy(spawnWorld);
    const dir = lookWorld.clone().sub(spawnWorld).normalize();
    this.shipForward.copy(dir);
    this.shipYaw = Math.atan2(-dir.x, -dir.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.85, 0.85));
    this.shipRoll = 0;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.setCameraMode('cruise');
    this.camYawOffset = 0;
    this.camPitch = 0.08;
    this.camDist = 14.5;
    this.setImpulse(1);
    this.ringEntryBlend = 1.0;
    this.ringEntryInAir = true;
    if (instantCam) {
      this._camLookTarget.copy(lookWorld);
    }
    this.onStateChange?.(this.getStatus());
    return true;
  }

  triggerScan() {
    this.scanTimer = 0.001;
    this.scanRing.visible = true;
    this.scanRing.position.copy(this.shipPos);
    this.scanRing.scale.setScalar(1);

    // 若位于母港环内，优先检测扫描命中的准晶共鸣信标
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot && this.resonanceController) {
      this.homeportRingRoot.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(this.homeportRingRoot.matrixWorld).invert();
      const localShip = this.shipPos.clone().applyMatrix4(inv);
      let nearBeacon = null;
      let nearBeaconDist = Infinity;
      for (const b of this.resonanceController.beacons) {
        const d = localShip.distanceTo(b.localPos);
        if (d < nearBeaconDist) { nearBeaconDist = d; nearBeacon = b; }
      }
      if (nearBeacon && nearBeaconDist <= Math.max(48, nearBeacon.triggerRadius * 2.0)) {
        const res = this.resonanceController.triggerResonance(nearBeacon.id);
        return {
          hit: true,
          distance: Math.round(nearBeaconDist),
          wonder: { id: nearBeacon.id, name: nearBeacon.name, kind: '准晶共鸣信标', desc: nearBeacon.desc },
          resonance: res,
        };
      }
    }

    let closest = null;
    let minD = Infinity;
    for (const item of this.wonderMeshes) {
      const d = Math.max(1, this.shipPos.distanceTo(item.mesh.position) - (item.spec.radius || 0));
      if (d < minD) { minD = d; closest = item.spec; }
    }
    if (closest && minD < 260) {
      this.discoveredIds.add(closest.id);
      this.archiveStore?.markWonderDiscovered(closest.id, closest.name);
      this.onStateChange?.(this.getStatus());
      return { hit: true, distance: Math.round(minD), wonder: closest };
    }
    return { hit: false, distance: null, wonder: null };
  }

  toggleShield() {
    this.shieldActive = !this.shieldActive;
    if (this.shieldActive) this.shieldPulseTimer = 0.85;
    this.onStateChange?.(this.getStatus());
    return this.shieldActive;
  }

  // ELYSANTHEM 准晶星核内部 360° 全景控制舱（珍珠白玉流线弧形操控台 + 发丝级暖金测地线全息星盘仪）
  #setupBridgeInterior() {
    this.interiorBridge = new StarshipInteriorBridge({
      starFlareTexture: this.starshipCoreFlare?.material?.map ?? null,
    });
    this.bridgeGroup = this.interiorBridge.group;
    this.bridgeConsoleUniforms = this.interiorBridge.uniforms;
    this.bridgeHoloSpin = this.interiorBridge.astrolabeGimbal;
    this.shipGroup.add(this.bridgeGroup);
  }

  #clearWeaponEffects() {
    while (this.weaponEffectGroup.children.length > 0) {
      this.weaponEffectGroup.remove(this.weaponEffectGroup.children[0]);
    }
    this.orbitalBeams = [];
    this.kineticProjectiles = [];
    this.impactEffects = [];
    for (const c of this.planetCraters) {
      c.mesh.parent?.remove(c.mesh);
    }
    this.planetCraters = [];
    this.craterCount = 0;
    this.lastStrikeInfo = null;
  }

  setWeaponMode(mode) {
    this.weaponMode = mode === 'kinetic' ? 'kinetic' : 'beam';
    if (this.bridgeConsoleUniforms) {
      this.bridgeConsoleUniforms.uWeaponMode.value = this.weaponMode === 'kinetic' ? 1.0 : 0.0;
    }
    this.onStateChange?.(this.getStatus());
    return this.weaponMode;
  }

  toggleWeaponMode() {
    return this.setWeaponMode(this.weaponMode === 'beam' ? 'kinetic' : 'beam');
  }

  repairPlanets() {
    for (const c of this.planetCraters) {
      c.mesh.parent?.remove(c.mesh);
    }
    this.planetCraters = [];
    this.craterCount = 0;
    this.lastStrikeInfo = null;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  // 解析计算当前视野正前方最近可打击行星/卫星球面交点（精确射线求交 + 30° 锥角智能锁定）
  getAimTarget() {
    if (this.cameraMode === 'galaxy' || this.warpState !== 'idle') return null;
    const rayOrigin = this.camera.position.clone();
    const rayDir = new THREE.Vector3();
    this.camera.getWorldDirection(rayDir).normalize();

    let exactBest = null;
    let assistBest = null;
    const center = new THREE.Vector3();

    for (const item of this.wonderMeshes) {
      if (!item.spec.planetType) continue;
      item.mesh.getWorldPosition(center);
      const effScale = item.mesh.scale?.x ?? 1;
      const r = (item.spec.radius || 14) * effScale;
      const oc = center.clone().sub(rayOrigin);
      const proj = oc.dot(rayDir);
      if (proj <= 0) continue;

      const distSq = oc.lengthSq();
      const perpSq = distSq - proj * proj;
      if (perpSq <= r * r) {
        const thc = Math.sqrt(Math.max(0, r * r - perpSq));
        const tHit = proj - thc;
        if (tHit > 1.0 && (!exactBest || tHit < exactBest.dist)) {
          const hitPoint = rayOrigin.clone().addScaledVector(rayDir, tHit);
          const hitNormal = hitPoint.clone().sub(center).normalize();
          exactBest = { item, hitPoint, hitNormal, dist: tHit, radius: r, name: item.spec.name };
        }
      } else {
        const dist = Math.sqrt(distSq);
        const cosAng = proj / Math.max(0.001, dist);
        // 视场前方 30° 锥角内智能辅助锁定（优先已锁定天体）
        if (cosAng > 0.866) {
          const score = (item.spec.id === this.lockedWonderId ? 0.45 : 1.0) * (1 - cosAng) * dist;
          if (!assistBest || score < assistBest.score) {
            // 取面向舰船/相机的球面正面交点并附加轻微随机散布
            const toCam = rayOrigin.clone().sub(center).normalize();
            const hitPoint = center.clone().addScaledVector(toCam, r);
            assistBest = {
              item,
              hitPoint,
              hitNormal: toCam,
              dist: Math.max(1, dist - r),
              radius: r,
              name: item.spec.name,
              score,
            };
          }
        }
      }
    }
    return exactBest ?? assistBest;
  }

  #getMuzzlePositions() {
    this.shipGroup.updateMatrixWorld(true);
    const leftLocal = this.cameraMode === 'bridge'
      ? new THREE.Vector3(-1.95, 0.18, -5.8)
      : new THREE.Vector3(-1.75, -0.05, -4.6);
    const rightLocal = this.cameraMode === 'bridge'
      ? new THREE.Vector3(1.95, 0.18, -5.8)
      : new THREE.Vector3(1.75, -0.05, -4.6);
    return [
      leftLocal.applyMatrix4(this.shipGroup.matrixWorld),
      rightLocal.applyMatrix4(this.shipGroup.matrixWorld),
    ];
  }

  #spawnOrbitalBeam(startPos, endPos, isRight) {
    const dir = endPos.clone().sub(startPos);
    const len = Math.max(4, dir.length());
    const uTime = { value: isRight ? 0.5 : 0.0 };
    const uAlpha = { value: 1.0 };
    const geo = new THREE.CylinderGeometry(0.055, 0.13, len, 12, 1, true);
    geo.translate(0, len * 0.5, 0);
    geo.rotateX(Math.PI * 0.5);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uAlpha },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uAlpha; varying vec2 vUv;
        void main(){
          float pulse = 0.72 + 0.28 * sin(vUv.y * 42.0 - uTime * 36.0);
          float edge = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 1.8);
          float endFade = smoothstep(0.0, 0.03, vUv.y);
          vec3 col = mix(vec3(0.12, 0.72, 1.45), vec3(1.45, 1.08, 0.65), pow(edge, 2.4));
          gl_FragColor = vec4(col * (0.85 + pulse * 0.75), clamp(edge * endFade * uAlpha * 0.92, 0.0, 0.96));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startPos);
    mesh.lookAt(endPos);
    this.weaponEffectGroup.add(mesh);
    this.orbitalBeams.push({ mesh, uTime, uAlpha, age: 0, dur: 0.78 });
  }

  #spawnKineticRound(startPos, targetInfo, fallbackEnd) {
    const endPos = targetInfo ? targetInfo.hitPoint.clone() : fallbackEnd.clone();
    const totalDist = Math.max(10, startPos.distanceTo(endPos));
    const speed = Math.max(140, totalDist / 0.42);
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.45, 0.85) }),
    );
    const trailGeo = new THREE.ConeGeometry(0.38, 10.5, 10, 1, true);
    trailGeo.rotateX(-Math.PI * 0.5);
    trailGeo.translate(0, 0, -5.25);
    const trail = new THREE.Mesh(
      trailGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.45, 0.72, 0.22),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    group.add(core, trail);
    group.position.copy(startPos);
    group.lookAt(endPos);
    this.weaponEffectGroup.add(group);
    this.kineticProjectiles.push({
      mesh: group,
      startPos: startPos.clone(),
      endPos,
      dir: endPos.clone().sub(startPos).normalize(),
      speed,
      traveled: 0,
      totalDist,
      targetInfo,
    });
  }

  // 命中星球表面：大气电离炽白爆闪 + 贴合球面扩散冲击波环 + 等离子碎屑火花 + 持久灼热发光弹坑（随行星自转）
  #triggerPlanetImpact(targetInfo, mode = 'beam') {
    const { item, hitPoint, hitNormal, radius } = targetInfo;
    const isKinetic = mode === 'kinetic';
    const scaleFactor = Math.max(0.65, Math.min(3.2, radius / 15.0)) * (isKinetic ? 1.38 : 1.0);

    // 1. 大气电离炽白爆闪球
    const flashMat = new THREE.MeshBasicMaterial({
      color: isKinetic ? new THREE.Color(1.85, 1.15, 0.45) : new THREE.Color(0.65, 1.45, 1.85),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 14), flashMat);
    flash.position.copy(hitPoint).addScaledVector(hitNormal, 0.22 * scaleFactor);
    flash.scale.setScalar(1.1 * scaleFactor);
    this.weaponEffectGroup.add(flash);

    // 2. 贴合球面法线的扩散冲击波光环
    const ringMat = new THREE.MeshBasicMaterial({
      color: isKinetic ? new THREE.Color(1.65, 0.72, 0.24) : new THREE.Color(0.38, 0.92, 1.55),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 1.0, 40), ringMat);
    shockRing.position.copy(hitPoint).addScaledVector(hitNormal, 0.28 * scaleFactor);
    const up = new THREE.Vector3(0, 0, 1);
    shockRing.quaternion.setFromUnitVectors(up, hitNormal);
    shockRing.scale.setScalar(0.9 * scaleFactor);
    this.weaponEffectGroup.add(shockRing);

    // 3. 18 颗高速飞溅等离子火花
    const sparkCount = 18;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVel = [];
    const tangentA = new THREE.Vector3(1, 0, 0);
    if (Math.abs(hitNormal.dot(tangentA)) > 0.9) tangentA.set(0, 1, 0);
    tangentA.crossVectors(hitNormal, tangentA).normalize();
    const tangentB = new THREE.Vector3().crossVectors(hitNormal, tangentA).normalize();
    for (let i = 0; i < sparkCount; i += 1) {
      const ang = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (5.5 + Math.random() * 9.5) * scaleFactor;
      const elev = 0.35 + Math.random() * 0.75;
      const v = hitNormal.clone().multiplyScalar(elev)
        .addScaledVector(tangentA, Math.cos(ang))
        .addScaledVector(tangentB, Math.sin(ang))
        .normalize()
        .multiplyScalar(spd);
      sparkVel.push(v);
      sparkPos[i * 3] = hitPoint.x;
      sparkPos[i * 3 + 1] = hitPoint.y;
      sparkPos[i * 3 + 2] = hitPoint.z;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkU = {
      uOpacity: { value: 0.95 },
      uSize: { value: 11.5 * scaleFactor },
      uColor: { value: new THREE.Color(isKinetic ? 0xfdba74 : 0x7dd3fc) },
    };
    const sparkMat = new THREE.ShaderMaterial({
      uniforms: sparkU,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `uniform float uSize; void main(){ gl_PointSize = uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uOpacity; uniform vec3 uColor;
        void main(){
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float glow = exp(-r2 * 22.0);
          gl_FragColor = vec4(uColor * (0.9 + glow * 0.9), glow * uOpacity);
        }
      `,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    this.weaponEffectGroup.add(sparks);

    this.impactEffects.push({
      flash,
      flashMat,
      shockRing,
      ringMat,
      sparks,
      sparkGeo,
      sparkMat,
      sparkU,
      sparkVel,
      scaleFactor,
      age: 0,
      dur: isKinetic ? 1.45 : 1.15,
    });

    // 4. 在星球自转球体 planetBody 上烙印持久炽热发光弹坑（自动随行星自转！）
    const planetBody = item.mesh.userData?.planetBody ?? item.mesh;
    planetBody.updateMatrixWorld(true);
    const localPos = planetBody.worldToLocal(hitPoint.clone());
    const localNormal = localPos.clone().normalize();
    const craterR = Math.max(0.95, Math.min(radius * 0.24, (isKinetic ? 2.5 : 1.75) * scaleFactor));
    // 微凸球冠面片贴合球面曲率，零 Z-fighting
    const craterGeo = new THREE.CircleGeometry(craterR, 28);
    const posAttr = craterGeo.attributes.position;
    const baseR = item.spec.radius || radius;
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const d2 = vx * vx + vy * vy;
      const sag = Math.sqrt(Math.max(0.01, baseR * baseR - d2)) - baseR;
      posAttr.setZ(i, sag + Math.max(0.08, baseR * 0.008));
    }
    craterGeo.computeVertexNormals();

    const craterU = { uTime: { value: 0 }, uSeed: { value: Math.random() * 100 } };
    const craterMat = new THREE.ShaderMaterial({
      uniforms: craterU,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uSeed; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main(){
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x);
          float rays = noise(vec2(ang * 5.0, r * 4.0));
          float n = noise(vUv * 6.5) * 0.65 + noise(vUv * 14.0) * 0.35;
          float scorch = smoothstep(1.0, 0.32, r + (rays - 0.5) * 0.24);
          float pulse = 0.84 + 0.16 * sin(uTime * 3.2 + uSeed);
          float magmaCore = smoothstep(0.54, 0.05, r + (n - 0.5) * 0.22);
          float cracks = smoothstep(0.62, 0.86, noise(vec2(ang * 8.0 + n * 2.0, r * 6.0))) * smoothstep(0.78, 0.22, r);
          vec3 darkAsh = vec3(0.03, 0.025, 0.028);
          vec3 hotLava = mix(vec3(1.15, 0.26, 0.04), vec3(1.55, 0.88, 0.32), magmaCore) * pulse;
          vec3 col = mix(darkAsh, hotLava, clamp(magmaCore * 0.92 + cracks * 0.78, 0.0, 1.0));
          float alpha = clamp(scorch * 0.94 + magmaCore * 0.5, 0.0, 0.96);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const craterMesh = new THREE.Mesh(craterGeo, craterMat);
    craterMesh.position.copy(localNormal).multiplyScalar(baseR);
    craterMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
    planetBody.add(craterMesh);

    this.planetCraters.push({ mesh: craterMesh, uTime: craterU.uTime });
    // 上限 36 枚弹坑防无限堆积
    if (this.planetCraters.length > 36) {
      const oldest = this.planetCraters.shift();
      oldest.mesh.parent?.remove(oldest.mesh);
    }
    this.craterCount = this.planetCraters.length;
    this.lastStrikeInfo = {
      targetName: item.spec.name,
      mode,
      craterCount: this.craterCount,
    };
    this.onStateChange?.(this.getStatus());
  }

  #updateWeaponEffects(dt) {
    // 1. 高能轨道光束淡出与能量流动
    for (let i = this.orbitalBeams.length - 1; i >= 0; i -= 1) {
      const b = this.orbitalBeams[i];
      b.age += dt;
      b.uTime.value += dt;
      const p = b.age / b.dur;
      b.uAlpha.value = p < 0.14 ? (p / 0.14) : Math.max(0, 1 - (p - 0.14) / 0.86);
      if (b.age >= b.dur) {
        this.weaponEffectGroup.remove(b.mesh);
        this.orbitalBeams.splice(i, 1);
      }
    }

    // 2. 动能投射弹头飞行与命中引爆
    for (let i = this.kineticProjectiles.length - 1; i >= 0; i -= 1) {
      const k = this.kineticProjectiles[i];
      const step = k.speed * dt;
      k.traveled += step;
      if (k.traveled >= k.totalDist) {
        this.weaponEffectGroup.remove(k.mesh);
        this.kineticProjectiles.splice(i, 1);
        if (k.targetInfo) {
          this.#triggerPlanetImpact(k.targetInfo, 'kinetic');
        }
      } else {
        k.mesh.position.copy(k.startPos).addScaledVector(k.dir, k.traveled);
      }
    }

    // 3. 大气电离爆闪、冲击波扩散环与等离子火花
    for (let i = this.impactEffects.length - 1; i >= 0; i -= 1) {
      const ef = this.impactEffects[i];
      ef.age += dt;
      const p = Math.min(1, ef.age / ef.dur);
      ef.flash.scale.setScalar(ef.scaleFactor * (1.2 + p * 3.8));
      ef.flashMat.opacity = Math.pow(1 - p, 2.2) * 0.95;

      ef.shockRing.scale.setScalar(ef.scaleFactor * (0.9 + p * 6.8));
      ef.ringMat.opacity = Math.pow(1 - p, 1.5) * 0.92;

      const posAttr = ef.sparkGeo.getAttribute('position');
      for (let si = 0; si < ef.sparkVel.length; si += 1) {
        const v = ef.sparkVel[si];
        posAttr.setXYZ(
          si,
          posAttr.getX(si) + v.x * dt,
          posAttr.getY(si) + v.y * dt,
          posAttr.getZ(si) + v.z * dt,
        );
      }
      posAttr.needsUpdate = true;
      if (ef.sparkU) ef.sparkU.uOpacity.value = Math.max(0, 1 - p * 1.15);

      if (ef.age >= ef.dur) {
        this.weaponEffectGroup.remove(ef.flash, ef.shockRing, ef.sparks);
        this.impactEffects.splice(i, 1);
      }
    }

    // 4. 持久灼热弹坑岩浆呼吸脉动
    for (const c of this.planetCraters) {
      c.uTime.value += dt;
    }
  }

  firePhaser() {
    if (this.cameraMode === 'galaxy' || this.warpState !== 'idle') return null;
    const target = this.getAimTarget();
    const [leftMuzzle, rightMuzzle] = this.#getMuzzlePositions();
    const rayDir = new THREE.Vector3();
    this.camera.getWorldDirection(rayDir).normalize();
    const fallbackEnd = this.camera.position.clone().addScaledVector(rayDir, 220);

    // 稍微为连射加入随机球面落点偏移，避免多次打击完全叠死在同一点
    let strikeTarget = target;
    if (target) {
      const center = new THREE.Vector3();
      target.item.mesh.getWorldPosition(center);
      const jitter = new THREE.Vector3(
        (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.14,
      );
      const nrm = target.hitNormal.clone().add(jitter).normalize();
      const pt = center.clone().addScaledVector(nrm, target.radius);
      strikeTarget = { ...target, hitPoint: pt, hitNormal: nrm };
    }

    if (this.weaponMode === 'kinetic') {
      const centerMuzzle = leftMuzzle.clone().add(rightMuzzle).multiplyScalar(0.5);
      this.#spawnKineticRound(centerMuzzle, strikeTarget, fallbackEnd);
    } else {
      const endPos = strikeTarget ? strikeTarget.hitPoint : fallbackEnd;
      this.#spawnOrbitalBeam(leftMuzzle, endPos, false);
      this.#spawnOrbitalBeam(rightMuzzle, endPos, true);
      if (strikeTarget) {
        this.#triggerPlanetImpact(strikeTarget, 'beam');
      }
    }

    // 兼容旧相位束瞬闪计时
    this.phaserTimer = 0.22;
    return {
      mode: this.weaponMode,
      hit: Boolean(strikeTarget),
      targetName: strikeTarget?.name ?? null,
    };
  }

  setImpulse(level) {
    if (this.homeportArrival?.visit) return false;
    this.impulseLevel = THREE.MathUtils.clamp(level, 0, 3);
    this.flightController?.setImpulseLevel(this.impulseLevel);
    if (this.impulseLevel > 0 && this.warpState === 'idle') this.beginManualFlight();
    this.onStateChange?.(this.getStatus());
  }

  setTimeScale(scale) {
    const allowed = [0, .25, .5, 1, 2, 5, 10, 20, 50];
    // The atlas also supports quarter steps from the keyboard and wheel.
    const atlasRate = scale >= 0 && scale <= 8 && Number.isInteger(scale * 4);
    this.timeScale = allowed.includes(scale) || (typeof scale === 'number' && atlasRate) ? scale : 1;
    this.onStateChange?.(this.getStatus());
    return this.timeScale;
  }

  cycleTimeScale() {
    const order = [1, 10, 50, 0];
    const next = order[(order.indexOf(this.timeScale) + 1) % order.length];
    return this.setTimeScale(next);
  }

  toggleDeepSpace(force) {
    this.showDeepSpace = typeof force === 'boolean' ? force : !this.showDeepSpace;
    if (!this.showDeepSpace && this.telescopeTarget) {
      this.telescopeTarget = null;
    }
    this.onStateChange?.(this.getStatus());
    return this.showDeepSpace;
  }

  focusDeepSpace(objId) {
    if (this.homeportArrival) return null;
    const obj = this.deepSpaceObjects.find((d) => d.id === objId);
    if (!obj) return null;
    this.showDeepSpace = true;
    this.telescopeTarget = obj;
    this.sysIntro.active = false;
    this.diveState = null;
    // 立即将望远镜主轴对准目标河外天体，确保天体稳稳居中视场
    this._camLookTarget.copy(this.camera.position).addScaledVector(obj.dir, 1200);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return obj;
  }

  exitTelescope() {
    if (!this.telescopeTarget) return false;
    this.telescopeTarget = null;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  setFocusMode(enabled) {
    this.focusMode = Boolean(enabled);
  }

  // 可观测深空宇宙（无限远天球上的 5 大河外星系/球状星团/类星体/星云柱，支持肉眼观测与望远镜凝视）
  #setupDeepUniverse() {
    const specs = [
      {
        id: 'obs-m31',
        name: '仙女座大星系 · M31',
        kind: 'Sb 巨型旋涡星系',
        distance: '254 万光年',
        dir: new THREE.Vector3(-0.52, 0.36, -0.77).normalize(),
        size: 310,
        shaderKind: 0,
        desc: '星盘倾斜约 77°。沿暖色核球旁的暗尘带寻找成串的年轻蓝星。光学示意，尘环布局另参考赫歇尔远红外观测，颜色和位置为推演。',
      },
      {
        id: 'obs-m104',
        name: '草帽星系 · M104',
        kind: 'Sa 侧视尘埃环星系',
        distance: '2,930 万光年',
        dir: new THREE.Vector3(0.58, 0.32, -0.75).normalize(),
        size: 270,
        shaderKind: 1,
        desc: '可见光示意：前缘暗尘带遮住明亮的球状星光，后缘隐在星光中。韦布 MIRI 中红外下，团块状尘埃环更亮，中央则以平滑内盘为主。配色与亮度为示意。',
      },
      {
        id: 'obs-m13',
        name: '武仙座球状星团 · M13',
        kind: '致密古老球状星团',
        distance: '2.5 万光年',
        dir: new THREE.Vector3(0.18, 0.62, -0.76).normalize(),
        size: 220,
        shaderKind: 2,
        desc: '由超过 30 万颗古老蓝白与金黄恒星在 145 光年直径内极高密度聚集而成的璀璨星团，年龄约 116 亿年。',
      },
      {
        id: 'obs-3c273',
        name: '类星体 · 3C 273',
        kind: '超亮活动星系核 (AGN)',
        distance: '约 25 亿光年',
        dir: new THREE.Vector3(-0.74, 0.24, 0.62).normalize(),
        size: 240,
        shaderKind: 3,
        desc: '光学示意：压低核光可沿单侧喷流分辨亮结和较暗的连接带。参考哈勃观测，亮度、颜色与角尺度经过调整。',
      },
      {
        id: 'obs-m16',
        name: '创生之柱 · 鹰状星云 M16',
        kind: '电离氢恒星诞生区',
        distance: '6,500 光年',
        dir: new THREE.Vector3(0.72, 0.22, 0.66).normalize(),
        size: 290,
        shaderKind: 4,
        desc: '由星际冷氢分子与宇宙尘埃雕琢出的数光年高巍峨星云柱，柱顶在新生蓝巨星强紫外风吹拂下闪烁金青电离辉光。',
      },
      {
        id: 'obs-m51',
        name: '涡状星系 · M51',
        kind: 'SA(s)bc 宏伟设计双旋涡星系',
        distance: '2,350 万光年',
        dir: new THREE.Vector3(-0.22, 0.54, 0.81).normalize(),
        size: 285,
        shaderKind: 5,
        desc: '沿主旋臂由内向外，可辨暗尘带、粉红的电离氢区与蓝色星团。NGC 5195 部分遮在旋臂之后。参考哈勃可见光观测，投影与配色为示意。',
      },
      {
        id: 'obs-cartwheel',
        name: '车轮星系 · Cartwheel Galaxy',
        kind: '罕见碰撞环状星暴星系',
        distance: '5 亿光年',
        dir: new THREE.Vector3(0.46, -0.34, -0.82).normalize(),
        size: 265,
        shaderKind: 6,
        desc: '碰撞形成的亮内环与扩张外环之间分布不规则尘埃辐条。画面参考韦布近红外与中红外合成图；色彩和星团位置为示意。',
      },
      {
        id: 'obs-m87',
        name: '室女座巨椭圆星系 · M87',
        kind: 'E0 巨椭圆星系与黑洞喷流',
        distance: '5,350 万光年',
        dir: new THREE.Vector3(-0.84, -0.22, -0.49).normalize(),
        size: 260,
        shaderKind: 13,
        desc: 'M87* 是首个获得影像的黑洞，质量约为太阳的 65 亿倍。图为光学示意：暖黄星光中的蓝色喷流可见段长约 5,000 光年。',
      },
      {
        id: 'obs-cena',
        name: '半人马座 A · Centaurus A',
        kind: 'S0pec 活跃射电尘带星系',
        distance: '1,240 万光年',
        dir: new THREE.Vector3(0.86, -0.24, 0.45).normalize(),
        size: 270,
        shaderKind: 12,
        desc: '半人马座 A（NGC 5128）的厚重尘带斜穿近圆形星晕，遮住星系核心。扭曲的气体和尘埃盘可能源于星系并合。方向、配色和星团位置为示意。',
      },
      {
        id: 'obs-m33',
        name: '三角座星系 · M33',
        kind: 'SA(s)cd 蓝旋臂星系',
        distance: '273 万光年',
        dir: new THREE.Vector3(-0.34, -0.46, 0.82).normalize(),
        size: 255,
        shaderKind: 11,
        desc: '本星系群第三大星系。与仙女座星系相比，中心没有明亮的核球，疏朗的蓝色旋臂间散布着粉红的电离氢区。颜色和星云位置为示意。',
      },
      {
        id: 'obs-lmc',
        name: '大麦哲伦星云 · LMC',
        kind: 'SB(s)m 银河系不规则伴星系',
        distance: '16.3 万光年',
        dir: new THREE.Vector3(0.18, -0.68, -0.71).normalize(),
        size: 320,
        shaderKind: LMC_TELESCOPE_PROFILE,
        desc: '银河系的矮伴星系。偏斜的恒星长棒之外，蜘蛛星云（30 Doradus）标示活跃的恒星形成区。画面参考 ESA Gaia 与 NASA Roman 观测，视角、位置和配色为示意。',
      },
      {
        id: 'obs-m57',
        name: '环状星云 · M57',
        kind: '天琴座行星状星云与白矮星',
        distance: '2,570 光年',
        dir: new THREE.Vector3(-0.62, 0.66, -0.42).normalize(),
        size: 215,
        shaderKind: 8,
        desc: '类太阳恒星晚年抛射出的发光电离气体壳层，呈现青蓝内环、金绿中环与橘红外缘，中心静卧高温白矮星。',
      },
      {
        id: 'obs-m1',
        name: '蟹状星云 · M1',
        kind: 'SN 1054 超新星遗迹与脉冲星风',
        distance: '6,500 光年',
        dir: new THREE.Vector3(0.64, 0.56, -0.52).normalize(),
        size: 230,
        shaderKind: 7,
        desc: '合成示意：1054 年记录的超新星遗迹。暖色细丝是抛射物，中央脉冲星驱动同步辐射。颜色、比例与细丝位置不是原始观测数据。',
      },
      {
        id: 'obs-stephan',
        name: '斯蒂芬五重星系 · Stephan\'s Quintet',
        // NASA Webb: https://science.nasa.gov/asset/webb/stephans-quintet-nircam-and-miri-composite-image/
        kind: '星系群与前景星系',
        distance: '主群约 2.9 亿光年',
        dir: new THREE.Vector3(-0.16, -0.58, 0.80).normalize(),
        size: 255,
        shaderKind: 9,
        desc: '五个星系中，只有四个彼此靠近、相互作用。NGC 7318B 高速穿过星系群，激起巨大的冲击波。NGC 7320 则是前景星系，距地球约 4000 万光年。',
      },
    ];

    const distR = 22000;
    const sizeScale = 1.55 * (distR / 2350);
    for (const sp of specs) {
      sp.size = Math.round(sp.size * sizeScale);
      const vertexShader = `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
      const mat = sp.shaderKind === LMC_TELESCOPE_PROFILE ? createLmcTelescopeMaterial(vertexShader)
        : sp.shaderKind === 11 ? createM33TelescopeMaterial(vertexShader)
        : sp.shaderKind === 13 ? createM87TelescopeMaterial(vertexShader)
        : sp.shaderKind === 0 ? createM31TelescopeMaterial(vertexShader)
        : sp.shaderKind === 1 ? createM104TelescopeMaterial(vertexShader)
        : sp.shaderKind === 3 ? create3C273TelescopeMaterial()
        : sp.shaderKind === 5 ? createM51TelescopeMaterial(vertexShader)
        : sp.shaderKind === 6 ? createCartwheelTelescopeMaterial(vertexShader)
        : sp.shaderKind === 12 ? createCenaTelescopeMaterial(vertexShader)
        : sp.shaderKind === 9 ? createQuintetTelescopeMaterial(vertexShader)
        : new THREE.ShaderMaterial({
        uniforms: { uKind: { value: sp.shaderKind } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader,
        fragmentShader: `
          uniform int uKind; varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.1;a*=0.5;} return v; }
          void main(){
            vec2 p = vUv;
            float r = length(p);
            if (r > 1.0) discard;
            vec3 col = vec3(0.0);
            float alpha = 0.0;
            if (uKind == 2) {
              // M13: jitter stars independently instead of raising a regular noise lattice to a power.
              float pixel = max(length(dFdx(p)), length(dFdy(p)));
              float core = 1.32 * exp(-9.4 * r * r / (r + 0.10));
              col = vec3(1.05, 0.92, 0.72) * core;
              vec2 sky = p;
              for (int i = 0; i < 3; i++) {
                sky = mat2(0.8, 0.6, -0.6, 0.8) * sky;
                float freq = 25.0 + 18.0 * float(i);
                vec2 grid = sky * freq + 0.72 * sin(sky.yx * 7.5);
                vec2 cell = floor(grid) + float(i) * 11.7;
                vec2 center = 0.18 + 0.64 * vec2(hash(cell + 4.5), hash(cell - 6.2));
                vec2 offset = fract(grid) - center;
                float light = hash(cell + 3.1);
                float width = 0.068 + 0.055 * light;
                // Conserve spot energy as the lens pulls back, fading unresolved layers.
                float footprint = pixel * freq;
                float area = width * width + 0.16 * footprint * footprint;
                float spot = exp(-dot(offset, offset) / area) * width * width / area;
                float fade = 1.0 - smoothstep(0.36, 0.85, footprint);
                vec3 tint = mix(vec3(0.67, 0.83, 1.24), vec3(1.18, 0.78, 0.39), pow(hash(cell - 2.6), 3.0));
                col += tint * exp(-3.25 * r) * 3.6 * light * light * light * spot * fade;
              }
              alpha = 1.0 - smoothstep(0.42, 0.98, r);
            } else if (uKind == 4) {
              // M16: staggered, eroded dust heads; a stylized gold/teal interpretation, not a survey image.
              float n = fbm(p * 4.2 + vec2(0.6, 1.2));
              float grain = fbm(vec2(p.x * 21.0 + n, p.y * 17.0 - n)) - 0.46;
              float drift = 0.18 * (n - 0.46) - 0.034 * grain;
              float roots = smoothstep(0.0, 0.56, -p.y);
              float shelf = smoothstep(0.14, 0.29, p.y);
              vec3 dx = p.x + drift - vec3(-0.267, 0.035, 0.313) + vec3(0.21, 0.30, 0.35) * p.y;
              vec3 dy = max(p.y + drift * 0.48 + dx * vec3(0.69, -0.22, 0.32) - vec3(0.292, 0.184, 0.036), 0.0);
              vec3 radius = vec3(0.086, 0.056, 0.051) + vec3(0.216, 0.079, 0.068) * roots + vec3(0.055, 0.0, 0.0) * shelf;
              vec3 shape = sqrt(dx * dx + dy * dy) - radius - grain * 0.095;
              float edge = min(shape.x, min(shape.y, shape.z));
              float dust = 1.0 - smoothstep(-0.025, 0.026, edge);
              float rim = exp(-abs(edge) * 45.0) * smoothstep(-0.39, 0.34, p.y);
              float halo = exp(-r * r * 3.8) * (0.45 + n * 0.50 + grain * 0.19);
              vec3 gas = vec3(0.12, 0.62, 0.76) * (0.135 + 0.20 * n + grain * 0.12);
              vec3 cloud = vec3(0.95, 0.56, 0.22) * max(0.055, 0.04 + n * 0.27 + grain * 0.31);
              col = mix(gas, cloud, dust) + vec3(1.06, 0.82, 0.48) * rim * (1.12 + grain);
              alpha = halo * (0.60 + 0.22 * dust) * (1.0 - smoothstep(0.41, 0.88, r));
            } else if (uKind == 7) {
              // 不规则星系/超新星丝状遗迹（LMC / M1 蟹状星云）
              float n1 = fbm(p * 4.6 + vec2(1.1, -0.7));
              float n2 = fbm(p * 9.5 + vec2(n1 * 2.2, -n1 * 1.6));
              float fil = smoothstep(0.35, 0.82, n2) * exp(-r * 2.3);
              float body = exp(-r * 2.6) * (0.35 + 0.65 * n1);
              col = mix(vec3(0.32, 0.74, 1.18), vec3(1.02, 0.58, 0.34), smoothstep(0.42, 0.78, n2)) * (body * 0.85 + fil * 0.95);
              alpha = clamp((body * 0.7 + fil * 0.75) * smoothstep(1.0, 0.15, r), 0.0, 0.92);
            } else if (uKind == 8) {
              // M57: knotted ionized shell over a dim blue cavity. The remnant is a point, not a bulge.
              vec2 q = p * vec2(1.05, 1.28);
              float rq = length(q);
              vec2 radial = q / max(rq, 0.01);
              float pixel = max(length(dFdx(p)), length(dFdy(p)));
              float detail = 1.0 - smoothstep(0.28, 0.95, pixel * 52.0);
              float arc = noise(q * 6.3 + 5.2) - 0.5;
              float folds = noise(radial * 8.0 + q * 4.0 + arc) - 0.5;
              float threads = (noise(radial * 24.0 + q * 6.0 + folds) - 0.5) * detail;
              float shell = rq + 0.060 * arc + 0.044 * folds + 0.026 * threads;
              float d = (shell - 0.44) / 0.102;
              float ring = exp(-d * d) * (0.84 + 0.48 * folds + 0.69 * threads);
              float knots = smoothstep(0.58, 0.88, noise(q * 39.0 + 2.7) + threads * 0.32) * detail;
              ring *= 1.0 - 0.73 * knots * (1.0 - smoothstep(0.4, 0.48, shell));
              vec3 gas = mix(vec3(0.035, 0.55, 0.89), vec3(0.56, 0.85, 0.37), smoothstep(0.35, 0.46, shell));
              gas = mix(gas, vec3(1.18, 0.17, 0.056), smoothstep(0.43, 0.53, shell));
              float veil = (1.0 - smoothstep(0.26, 0.46, shell)) * (0.78 + 0.4 * arc);
              float psf = 0.000036 + 0.25 * pixel * pixel;
              float dwarf = 2.7 * exp(-r * r / psf) * 0.000036 / psf;
              col = gas * ring + vec3(0.012, 0.046, 0.102) * veil + vec3(0.89, 0.96, 1.11) * dwarf;
              alpha = 1.0 - smoothstep(0.56, 0.74, rq);
            } else {
              // 斯蒂芬五重星系：多核相互作用致密星系群
              float g1 = exp(-length(p - vec2(-0.28, 0.18)) * 7.5) * 1.3;
              float g2 = exp(-length(p - vec2(0.06, 0.12)) * 8.2) * 1.4;
              float g3 = exp(-length(p - vec2(0.16, -0.06)) * 8.5) * 1.25;
              float g4 = exp(-length(p - vec2(-0.08, -0.26)) * 7.8) * 1.15;
              float g5 = exp(-length(p - vec2(0.34, 0.26)) * 9.0) * 1.05;
              float halo = exp(-r * 2.8) * (0.28 + 0.35 * fbm(p * 5.5));
              col = vec3(1.06, 0.86, 0.56) * (g1 + g2 + g4) + vec3(0.52, 0.80, 1.22) * (g3 + g5) + vec3(0.88, 0.64, 0.36) * halo;
              alpha = clamp((g1 + g2 + g3 + g4 + g5 + halo) * smoothstep(1.0, 0.18, r), 0.0, 0.94);
            }
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sp.size, sp.size), mat);
      mesh.position.copy(sp.dir).multiplyScalar(distR);
      mesh.lookAt(0, 0, 0);
      this.deepUniverseGroup.add(mesh);
      this.deepSpaceObjects.push({ ...sp, mesh });
    }
  }

  // 竖屏退远，给银盘边缘和十一处航标留出空间。
  #galaxyFraming() {
    return Math.max(1, 1.16 / Math.max(.28, this.camera.aspect));
  }

  setGalaxyOverlayVisible(visible) {
    this.galaxyRoutes.visible = visible;
  }

  #setupGalaxyMap() {
    const spinGroup = new THREE.Group();
    this.galaxySpinGroup = spinGroup;
    this.galaxyGroup.add(spinGroup);

    // Same disk, stellar populations and volumetric dust as atlas scale 05.
    // The eleven destinations below are a fictional navigation overlay.
    const seed = 'ATLAS-7';
    const disk = createMilkyWayDisk(buildStarCatalog(seed, 6200), seed, this.renderer.getPixelRatio());
    disk.galaxyStructure.name = 'atlas-milky-way';
    disk.dustVolume.userData.update(1, this.qualityMode === 'perf' ? 'low' : 'high');
    disk.diffuseBed.material.uniforms.uOpacity.value = .91;
    disk.nebulaLayer.material.uniforms.uOpacity.value = .64;
    spinGroup.add(disk.galaxyStructure, this.galaxyRoutes);
    spinGroup.rotation.x = -.16;

    const layoutCoords = {
      'imperial-core': [24, 2.5, 16],
      'cygnus-binary': [56, 4.0, -24],
      'dyson-horizon': [-42, 3.0, 44],
      'carina-pillars': [72, -3.5, 58],
      'arrakis-dune': [-78, 2.0, -28],
      'ancient-gate': [-18, 6.0, -96],
      'gargantua-bh': [98, -5.0, -68],
      'vela-pulsar': [-104, -4.0, 62],
      'betelgeuse-supergiant': [124, 5.5, 18],
      'trappist-seven': [-28, -3.5, -52],
      'kepler-oceanica': [68, 7.0, -86],
    };
    const nodePosMap = new Map();
    for (const sys of STAR_SYSTEMS) {
      const p = new THREE.Vector3(...(layoutCoords[sys.id] ?? [40, 0, 40]));
      nodePosMap.set(sys.id, p);
      const beacon = new THREE.Group();
      beacon.position.copy(p);
      const coreOrb = new THREE.Mesh(
        new THREE.SphereGeometry(1.35, 16, 12),
        new THREE.MeshBasicMaterial({ color: sys.starColor ?? 0x7dd3fc }),
      );
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const beaconRing = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.06, 48), ringMat);
      beaconRing.rotation.x = -Math.PI / 2;
      beacon.add(coreOrb, beaconRing);
      this.galaxyRoutes.add(beacon);
      this.galaxyNodes.push({ id: sys.id, spec: sys, group: beacon, ringMat, coreOrb });
    }

    // 超空间航道连线网
    const lanes = [
      ['imperial-core', 'cygnus-binary'],
      ['imperial-core', 'dyson-horizon'],
      ['imperial-core', 'carina-pillars'],
      ['cygnus-binary', 'gargantua-bh'],
      ['cygnus-binary', 'ancient-gate'],
      ['dyson-horizon', 'arrakis-dune'],
      ['dyson-horizon', 'vela-pulsar'],
      ['arrakis-dune', 'ancient-gate'],
      ['carina-pillars', 'vela-pulsar'],
      ['ancient-gate', 'gargantua-bh'],
      ['carina-pillars', 'betelgeuse-supergiant'],
      ['imperial-core', 'trappist-seven'],
      ['trappist-seven', 'ancient-gate'],
      ['cygnus-binary', 'kepler-oceanica'],
      ['kepler-oceanica', 'gargantua-bh'],
    ];
    for (const [a, b] of lanes) {
      const pa = nodePosMap.get(a);
      const pb = nodePosMap.get(b);
      if (!pa || !pb) continue;
      const mid = pa.clone().add(pb).multiplyScalar(0.5);
      mid.y += 4.5;
      const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb);
      const lGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
      const lMat = new THREE.LineBasicMaterial({ color: 0x91c8eb, transparent: true, opacity: 0.23, depthWrite: false });
      this.galaxyRoutes.add(new THREE.Line(lGeo, lMat));
    }
  }

  #updateGalaxyCurrentHighlight() {
    for (const n of this.galaxyNodes) {
      const isCur = n.id === this.currentSystemId;
      n.ringMat.color.setHex(isCur ? 0xfbbf24 : 0x38bdf8);
      n.ringMat.opacity = isCur ? 0.96 : 0.62;
      n.group.scale.setScalar(isCur ? 1.42 : 1.0);
    }
  }

  #getSystemViewPreset(systemId) {
    return systemView(systemId) ?? systemView('dyson-horizon');
  }

  // 全景模式下人造物按尺度微缩、剔除近景高亮细节与噪点碎岩，近景/俯冲时恢复 1:1 宏伟实体
  #syncSystemScaleVisuals() {
    const inSystem = this.cameraMode === 'system' && !this.diveState?.active;
    const isMacroView = inSystem || this.cameraMode === 'galaxy';
    for (const item of this.wonderMeshes) {
      if (item.spec.isStation) {
        item.mesh.scale.setScalar(inSystem ? 0.08 : 1.0);
      } else if (item.spec.isGate) {
        item.mesh.scale.setScalar(inSystem ? 0.24 : 1.0);
      } else if (item.spec.isElysanthem) {
        item.mesh.scale.setScalar(inSystem ? 0.20 : 1.0);
      } else if (typeof item.spec.systemScale === 'number') {
        item.mesh.scale.setScalar(inSystem ? item.spec.systemScale : 1.0);
      }
      if (item.spec.isAsteroidBelt && item.mesh.userData) {
        if (item.mesh.userData.rockInst) item.mesh.userData.rockInst.visible = !inSystem;
        if (item.mesh.userData.beltDustRing) item.mesh.userData.beltDustRing.visible = inSystem;
      }
    }
    for (const node of this.systemDetailNodes ?? []) {
      node.visible = !isMacroView;
    }
    if (this.parallaxDust) this.parallaxDust.visible = !isMacroView;
    if (this.ringWondersPhenomena?.group) this.ringWondersPhenomena.group.visible = !isMacroView;
    if (this.ringAirMotes) this.ringAirMotes.visible = !isMacroView;
    if (this.ringInnerWarpBeacon) this.ringInnerWarpBeacon.visible = !isMacroView;
    if (this.resonanceController?.group) this.resonanceController.group.visible = !isMacroView;
    if (this.spaceportTraffic?.group) this.spaceportTraffic.group.visible = !isMacroView;
    for (const esc of this.escortShips ?? []) {
      esc.visible = !isMacroView && this.currentSystemId !== 'carina-pillars';
    }
    if (isMacroView) {
      for (const mt of this.meteorTracks ?? []) mt.mesh.visible = false;
      for (const sh of this.shuttleTracks ?? []) if (sh.mesh) sh.mesh.visible = false;
      for (const a of this.trafficAgents ?? []) if (a.mesh) a.mesh.visible = false;
    } else {
      for (const sh of this.shuttleTracks ?? []) if (sh.mesh) sh.mesh.visible = true;
    }
    if (this.starfieldOpacityUniform) {
      this.starfieldOpacityUniform.value = this.cameraMode === 'galaxy' ? .26 : inSystem ? .78 : 1;
    }
  }

  #getNextCruiseRig(advance = true) {
    const rigs = [
      { yaw: 0.22, pitch: 0.13, dist: 19.5, side: 2.6 },
      { yaw: -0.36, pitch: 0.08, dist: 17.5, side: -2.8 },
      { yaw: 0.48, pitch: 0.19, dist: 21.5, side: 3.1 },
      { yaw: -0.20, pitch: 0.23, dist: 20.5, side: -2.2 },
    ];
    if (advance) this.cruiseRigIndex = (this.cruiseRigIndex + 1) % rigs.length;
    return rigs[this.cruiseRigIndex % rigs.length];
  }

  setRibbonThickness(weight) {
    this.ribbonThicknessWeight = THREE.MathUtils.clamp(weight, 0, 3.5);
    for (const mesh of this.ribbonThicknessMeshes ?? []) {
      mesh.morphTargetInfluences[mesh.morphTargetDictionary.ThickerSection] = this.ribbonThicknessWeight;
    }
    this.ribbonFlow?.resample();
  }

  setRibbonProfile(weight) {
    this.ribbonProfileWeight = weight;
    for (const mesh of this.ribbonThicknessMeshes ?? []) {
      const { WideRibbon, SculptedRibbon } = mesh.morphTargetDictionary;
      if (WideRibbon !== undefined) mesh.morphTargetInfluences[WideRibbon] = Number(weight === 1);
      if (SculptedRibbon !== undefined) mesh.morphTargetInfluences[SculptedRibbon] = Number(weight === 2);
    }
    this.ribbonFlow?.resample();
  }
  setRibbonPattern(pattern) {
    this.ribbonPatternUniform ??= { value: 0 };
    this.ribbonPatternUniform.value = pattern;
  }
  setRibbonLighting(style) {
    const styles = {
      pearl: { color: 0xe9e0d3, roughness: 0.36, metalness: 0.46, reflection: 1.17 },
      gold: { color: 0xdca75e, roughness: 0.25, metalness: 0.62, reflection: 1.38 },
      silver: { color: 0xb7d1e4, roughness: 0.44, metalness: 0.48, reflection: 1.03 },
      graphite: { color: 0x554e49, roughness: 0.52, metalness: 0.32, reflection: 0.82 },
      rose: { color: 0xdfa9a4, roughness: 0.36, metalness: 0.50, reflection: 1.16 },
      jade: { color: 0x7fb7a4, roughness: 0.40, metalness: 0.42, reflection: 1.08 },
      indigo: { color: 0x596cb1, roughness: 0.31, metalness: 0.58, reflection: 1.27 },
      ivory: { color: 0xf5e8ce, roughness: 0.62, metalness: 0.18, reflection: 0.75 },
      reference: { color: 0xeee7db, roughness: 0.49, metalness: 0.34, reflection: 0.92, accent: [1, 0.85, 0.65] },
      cyan: { color: 0xb8cbd0, roughness: 0.49, metalness: 0.34, reflection: 0.96, accent: [0.69, 0.92, 0.95] },
      ultraviolet: { color: 0xc3bbce, roughness: 0.51, metalness: 0.32, reflection: 0.92, accent: [0.86, 0.76, 0.96] },
      solar: { color: 0xe1cdb2, roughness: 0.50, metalness: 0.35, reflection: 0.94, accent: [1, 0.82, 0.61] },
      ghost: { color: 0xcadbe8, roughness: 0.54, metalness: 0.28, reflection: 0.90, accent: [0.71, 0.89, 1] },
      garden: { color: 0xe5dcc4, roughness: 0.51, metalness: 0.35, reflection: 0.94, accent: [1, 0.81, 0.53] },
      silk: { color: 0xd5dce5, roughness: 0.46, metalness: 0.37, reflection: 1.0, accent: [1, 0.84, 0.63] },
      'pearl-star': { color: 0xd5dde8, roughness: 0.51, metalness: 0.29, reflection: 0.87, accent: [1, 0.88, 0.72] },
      'hyper-scifi': { color: 0xeae7e2, roughness: 0.24, metalness: 0.56, reflection: 1.48, accent: [0.68, 0.88, 1.0], hyperScifi: 1 },
    };
    this.ribbonLighting = style;
    const finish = styles[style] ?? styles.pearl;
    this.ribbonAccentUniform ??= { value: new THREE.Vector3() };
    this.ribbonAccentUniform.value.set(...(finish.accent ?? [1, 0.80, 0.55]));
    this.ribbonHyperScifiUniform ??= { value: 0 };
    this.ribbonHyperScifiUniform.value = finish.hyperScifi ?? 0;
    for (const material of this.starshipRibbonMats ?? []) {
      material.color.setHex(finish.color);
      material.roughness = finish.roughness;
      material.metalness = finish.metalness;
      material.envMapIntensity = finish.reflection;
    }
  }
  setRibbonCore(style) {
    const styles = {
      reference: { color: 0xb7c2c8, opacity: 0.24, scale: [1.13, 0.89, 1.13], outer: true, mid: false, rays: true, glow: 0.70 },
      quasicrystal: { color: 0x98bccd, opacity: 0.16, scale: [1, 1, 1], outer: true, mid: true, rays: true, glow: 1 },
      glacier: { color: 0xa4e5ff, opacity: 0.34, scale: [0.96, 1.18, 0.96], outer: true, mid: false, rays: true, glow: 0.62 },
      amber: { color: 0xffa342, opacity: 0.40, scale: [1.12, 0.69, 1.12], outer: true, mid: false, rays: false, glow: 0.70 },
      jade: { color: 0x60d8a1, opacity: 0.39, scale: [0.88, 1.22, 0.88], outer: false, mid: true, rays: false, glow: 0.60 },
      violet: { color: 0xa88af6, opacity: 0.43, scale: [1.03, 1.14, 0.83], outer: true, mid: false, rays: false, glow: 0.65 },
      wire: { color: 0x98bccd, opacity: 0, scale: [1, 1, 1], outer: true, mid: true, rays: false, glow: 0.77 },
      astrolabe: { color: 0xfcc983, opacity: 0.21, scale: [0.65, 0.65, 0.65], outer: false, mid: true, rays: false, gimbals: true, glow: 0.70 },
      minimal: { color: 0xf1f5ff, opacity: 0.48, scale: [0.69, 1.25, 0.69], outer: false, mid: false, rays: false, glow: 0.48 },
      cathedral: { color: 0xc9c3a4, opacity: 0.28, scale: [0.79, 1.42, 0.79], outer: true, mid: true, rays: false, glow: 0.72 },
      hybrid: { color: 0xd4cdc3, opacity: 0.12, scale: [0.70, 0.70, 0.70], outer: false, mid: true, inner: true, rays: false, glow: 0.61, tracery: true },
      tracery: { color: 0xc4d0d8, opacity: 0.09, scale: [0.91, 1.02, 0.91], outer: false, mid: false, rays: false, glow: 0.77, tracery: true },
      'pearl-star': { color: 0xa8c0db, opacity: 0.21, scale: [1.16, 0.83, 1.16], outer: false, mid: false, rays: false, glow: 0.56, pearlStar: true },
      'sculpted-star': { color: 0xaebfd6, opacity: 0.16, scale: [1.21, 0.86, 1.21], outer: false, mid: false, rays: false, glow: 0.54, sculptedStar: true },
      'diamond-star': { color: 0xd4deee, opacity: 0, scale: [1, 1, 1], outer: false, mid: false, rays: false, glow: 0.58, diamondStar: true },
      'refractive-star': { color: 0xaebfd6, opacity: 0, scale: [1, 1, 1], outer: false, mid: false, rays: false, glow: 0, refractiveStar: true },
      'filigree-star': { color: 0xe6ecf4, opacity: 0, scale: [1, 1, 1], outer: false, mid: false, rays: false, glow: 0.52, filigreeStar: true },
    };
    this.ribbonCore = style;
    const parts = this.quasicrystalCoreParts;
    if (!parts?.crystal) return;
    const finish = styles[style] ?? styles.quasicrystal;
    parts.crystal.visible = finish.opacity > 0 && !finish.sculptedStar;
    parts.crystal.material.opacity = finish.opacity;
    parts.crystal.material.color.setHex(finish.color);
    parts.crystal.scale.set(...finish.scale);
    if (parts.outer) parts.outer.visible = finish.outer;
    if (parts.mid) parts.mid.visible = finish.mid;
    if (parts.inner) parts.inner.visible = Boolean(finish.inner);
    if (parts.rays) parts.rays.visible = finish.rays;
    if (parts.halo) parts.halo.visible = !finish.sculptedStar && !finish.diamondStar && !finish.refractiveStar && !finish.filigreeStar;
    if (parts.gimbalA) parts.gimbalA.visible = Boolean(finish.gimbals);
    if (parts.gimbalB) parts.gimbalB.visible = Boolean(finish.gimbals);
    if (parts.tracery) parts.tracery.visible = Boolean(finish.tracery);
    if (parts.pearlStar) parts.pearlStar.visible = Boolean(finish.pearlStar);
    if (parts.sculptedStar) parts.sculptedStar.visible = Boolean(finish.sculptedStar);
    if (parts.diamondStar) parts.diamondStar.visible = Boolean(finish.diamondStar);
    if (parts.refractiveStar) parts.refractiveStar.visible = Boolean(finish.refractiveStar);
    if (parts.filigreeStar) parts.filigreeStar.visible = Boolean(finish.filigreeStar);
    if (this.starshipCoreFlare) this.starshipCoreFlare.visible = !finish.refractiveStar;
    if (parts.singularity) parts.singularity.visible = !finish.refractiveStar && !finish.filigreeStar;
    this.ribbonCoreGlow = finish.glow;
  }
  setCameraMode(mode, opts = {}) {
    if (this.homeportArrival?.visit) return this.cameraMode;
    if (this.wonderDive?.active && this.wonderDive.journey && ['system','galaxy','scenic'].includes(mode)) {
      this.stopWonderDive();
    }
    if (!['chase', 'cruise', 'bridge', 'flyby', 'system', 'galaxy', 'scenic'].includes(mode)) return this.cameraMode;
    this.cameraMode = mode;
    this.flightLens.reset();
    if (!['chase', 'cruise', 'scenic'].includes(mode)) {
      this.shipCloseInspect = false;
    }
    this.#clearScaleGate(false);
    this.colonyShotOverride = null;
    this.flybyTime = 0;
    this.flybyManual = false;
    this.diveState = null;
    this.sysIntro.active = false;
    this.telescopeTarget = null;
    if (this.bridgeGroup) {
      this.bridgeGroup.visible = mode === 'bridge' && !this.carrierAtBerth;
    }
    if (this.carrierModel) {
      this.carrierModel.visible = mode !== 'bridge' && !this.carrierAtBerth;
    }
    if (mode === 'chase') {
      const baseChaseDist = (opts.dist == null && (this.chaseDist || 19.5) > 42) ? 19.5 : (opts.dist ?? this.chaseDist ?? 19.5);
      this.chaseDist = THREE.MathUtils.clamp(baseChaseDist, 0.72, 140.0);
      this.chaseLookYaw = 0;
      this.chaseLookPitch = 0;
      this._chaseLookIdle = 0;
    }
    if (mode === 'bridge') {
      this.bridgeYawOffset = 0;
      this.bridgePitchOffset = this.orbitalController?.state === ORBITAL_STATES.PARKING_ORBIT ? -0.22 : 0.02;
    }
    if (mode !== 'chase' && mode !== 'cruise' && mode !== 'bridge' && this.undockState?.active) {
      this.undockState.active = false;
      this.undockState.stage = null;
    }
    if (this.orbitGuideGroup) {
      this.orbitGuideGroup.visible = mode === 'system';
    }
    this.galaxyGroup.visible = mode === 'galaxy';
    if (this.warpState === 'idle') {
      this.systemGroup.visible = mode !== 'galaxy';
    }
    if (mode === 'flyby') {
      this.camYawOffset = 0.62;
      this.camPitch = 0.12;
      this.camDist = 13.5;
    } else if (mode === 'system') {
      const preset = this.#getSystemViewPreset(this.currentSystemId);
      const useIntro = opts.withIntro !== false;
      this.sysOrbitPitch = preset.pitch;
      if (useIntro) {
        this.sysOrbitYaw = preset.yaw + preset.introYaw;
        this.sysOrbitDist = preset.dist + preset.introDist;
        this.sysIntro = {
          active: true,
          t: 0,
          dur: 2.15,
          fromYaw: this.sysOrbitYaw,
          fromPitch: preset.pitch + 0.06,
          fromDist: this.sysOrbitDist,
          toYaw: preset.yaw,
          toPitch: preset.pitch,
          toDist: preset.dist,
        };
      } else {
        this.sysOrbitYaw = preset.yaw;
        this.sysOrbitDist = preset.dist;
      }
      if (!opts.smoothFromCurrent) {
        const c = this.sysOrbitCenter;
        const cp = Math.cos(this.sysOrbitPitch);
        this.camera.position.set(
          c.x + Math.sin(this.sysOrbitYaw) * cp * this.sysOrbitDist,
          c.y + Math.sin(this.sysOrbitPitch) * this.sysOrbitDist,
          c.z + Math.cos(this.sysOrbitYaw) * cp * this.sysOrbitDist,
        );
        this._camLookTarget.copy(c);
        this.camera.lookAt(this._camLookTarget);
      }
    } else if (mode === 'galaxy') {
      if (!this._galaxyMapReady) {
        this.#setupGalaxyMap();
        this._galaxyMapReady = true;
      }
      this.galOrbitYaw = 0.68;
      this.galOrbitPitch = 1.02;
      this.galOrbitDist = 295;
      this.#updateGalaxyCurrentHighlight();
      const cp = Math.cos(this.galOrbitPitch);
      this.camera.position.set(
        Math.sin(this.galOrbitYaw) * cp * this.galOrbitDist * this.#galaxyFraming(),
        Math.sin(this.galOrbitPitch) * this.galOrbitDist * this.#galaxyFraming(),
        Math.cos(this.galOrbitYaw) * cp * this.galOrbitDist * this.#galaxyFraming(),
      );
      this._camLookTarget.set(0, 0, 0);
      this.camera.lookAt(this._camLookTarget);
    } else if (mode === 'cruise') {
      if (opts.rig) {
        this.camYawOffset = opts.rig.yaw;
        this.camPitch = opts.rig.pitch;
        this.camDist = opts.rig.dist;
        this.cruiseSideBias = opts.rig.side;
      } else if (this.currentSystemId === 'imperial-core' && this.undockState?.active) {
        this.camYawOffset = 0.36;
        this.camPitch = 0.14;
        this.camDist = 24.0;
        this.cruiseSideBias = 2.6;
      } else {
        // 每次切回星舰巡航自动轮换不同电影机位（右后黄金位 / 左后低角仰拍 / 右翼斜掠 / 左翼高角护航）
        const rig = this.#getNextCruiseRig(true);
        this.camYawOffset = rig.yaw;
        this.camPitch = rig.pitch;
        this.camDist = rig.dist;
        this.cruiseSideBias = rig.side;
      }
    } else if (mode === 'scenic') {
      // 清除 colonyView / ringDive 避免远景视角抢占，立即贴近至白玉金丝星舰纯享摄影机位 (默认 dist=4.6, FOV=38°)
      this.colonyView = null;
      this.ringDive = null;
      this.scenicDist = THREE.MathUtils.clamp(this.scenicDist || 6.8, 0.38, 28.0);
      const orbitA = this.shipYaw + this.scenicYaw + this.scenicAutoPhase;
      const dist = this.scenicDist;
      const cp = Math.cos(this.scenicPitch);
      this.camera.position.set(
        this.shipPos.x + Math.sin(orbitA) * cp * dist,
        this.shipPos.y + Math.sin(this.scenicPitch) * dist,
        this.shipPos.z + Math.cos(orbitA) * cp * dist,
      );
      this._camLookTarget.set(
        this.shipPos.x - Math.sin(orbitA) * 0.22,
        this.shipPos.y + 0.12,
        this.shipPos.z - Math.cos(orbitA) * 0.22,
      );
      this.camera.up.copy(this.worldUp);
      this.camera.lookAt(this._camLookTarget);
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
    }
    if (opts.reveal) {
      this.orbitGuideGroup.visible = false;
      this.revealPending = true;
    } else {
      this.revealPending = false;
      this.#syncSystemScaleVisuals();
    }
    this.onStateChange?.(this.getStatus());
    return this.cameraMode;
  }

  cycleCameraMode() {
    if (this.wonderDive?.active && this.wonderDive.journey) {
      const next = this.cameraMode === 'cruise' ? 'chase' : this.cameraMode === 'chase' ? 'bridge' : 'cruise';
      return this.setCameraMode(next);
    }
    const order = ['chase', 'cruise', 'bridge', 'flyby', 'system', 'galaxy', 'scenic'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    return this.setCameraMode(next);
  }

  // 三尺度统一鼠标拖拽环绕（舰桥内部自由环顾 / 追尾临时环顾自动回正 / 星舰自由环绕 / 星系全景俯瞰 / 河系 360° 旋转）
  handleOrbitDrag(dx, dy) {
    if (this.homeportArrival?.visit) return false;
    if (this.cameraMode==='chase') this.flightLens.setMode(0);
    if (this.ringRailTour?.active) {
      this.ringRailTour.handleLookDrag(dx, dy);
      return;
    }
    if (this.telescopeTarget) this.exitTelescope();
    if (this.diveState?.active) this.diveState = null;
    if (this.shipCloseInspect) {
      this.closeInspectYaw -= dx * 0.0062;
      this.closeInspectPitch = THREE.MathUtils.clamp(this.closeInspectPitch + dy * 0.0052, -1.46, 1.46);
      return;
    }
    if (this.cameraMode === 'chase') {
      if (this.undockState?.active) this.skipOpening();
      this.chaseLookYaw = THREE.MathUtils.clamp((this.chaseLookYaw || 0) - dx * 0.0045, -1.65, 1.65);
      this.chaseLookPitch = THREE.MathUtils.clamp((this.chaseLookPitch || 0) + dy * 0.0036, -0.35, 0.72);
      this._chaseLookIdle = 0;
      return;
    }
    if (this.cameraMode === 'bridge') {
      this.bridgeYawOffset = THREE.MathUtils.clamp(this.bridgeYawOffset - dx * 0.0045, -2.2, 2.2);
      this.bridgePitchOffset = THREE.MathUtils.clamp(this.bridgePitchOffset - dy * 0.0038, -0.52, 0.92);
      return;
    }
    if (this.cameraMode === 'system') {
      this.sysIntro.active = false;
      this.sysOrbitYaw -= dx * 0.0055;
      this.sysOrbitPitch = THREE.MathUtils.clamp(this.sysOrbitPitch + dy * 0.0045, 0.12, 1.38);
      return;
    }
    if (this.cameraMode === 'galaxy') {
      this.galOrbitYaw -= dx * 0.0055;
      this.galOrbitPitch = THREE.MathUtils.clamp(this.galOrbitPitch + dy * 0.0045, 0.15, 1.42);
      return;
    }
    if (this.cameraMode === 'scenic') {
      this.scenicYaw -= dx * 0.006;
      this.scenicPitch = THREE.MathUtils.clamp(this.scenicPitch + dy * 0.005, -0.55, 1.53);
      return;
    }
    this.handoffManualOrbit?.();
    this.camYawOffset -= dx * 0.005;
    this.camPitch = Math.max(-0.35, Math.min(0.85, this.camPitch + dy * 0.004));
    this.ringEntryManualHold = 5.5;
    if (this.ringDive?.active) this.stopRingDive();
    if (this.wonderDive?.active) this.stopWonderDive();
  }

  toggleRingEntryView(force) {
    this.ringEntryAssist = typeof force === 'boolean' ? force : !this.ringEntryAssist;
    if (!this.ringEntryAssist) {
      this.ringEntryBlend = 0;
    } else {
      this.ringEntryManualHold = 0;
    }
    this.onStateChange?.(this.getStatus());
    return this.ringEntryAssist;
  }

  // 一键切入「外界飞船初入 28,000 × 2,800 km 宏伟人造巨环」的最佳电影震撼航道
  enterRingCinematicEntry() {
    if (this.homeportArrival) return false;
    if (this.currentSystemId !== 'imperial-core' || !this.homeportRingRoot) return false;
    this.colonyStationGroup?.updateMatrixWorld(true);
    this.homeportRingRoot.updateMatrixWorld(true);
    const startLocal = new THREE.Vector3(1265.0, -128.0, -115.0);
    const aimLocal = new THREE.Vector3(1388.0, -12.41, 20.0);
    const startWorld = startLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);
    const aimWorld = aimLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);

    this.ringEntryAssist = true;
    this.ringEntryManualHold = 0;
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.lockedWonderId = 'imp-station';

    this.shipPos.copy(startWorld);
    this.shipGroup.position.copy(startWorld);
    const dir = aimWorld.clone().sub(startWorld).normalize();
    this.shipYaw = Math.atan2(-dir.x, -dir.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.85, 0.85));
    this.shipRoll = 0;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.setCameraMode('cruise');
    this.camYawOffset = 0;
    this.camPitch = 0.14;
    this.camDist = 14.5;
    this.setImpulse(2); // 优雅中速巡航穿越圆形切面防护罩并进入满腔空气
    this.ringEntryBlend = 0.88;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  #getRingDiveSpec(mode = 'high-to-low') {
    const valid = ['high-to-low', 'portal-entry', 'canyon-skim', 'spire-ascent'];
    const id = valid.includes(mode) ? mode : 'high-to-low';
    this._ringDiveCurves = this._ringDiveCurves || {};
    const polar = (r, y, th) => new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);

    const specs = {
      'high-to-low': {
        id: 'high-to-low',
        name: '天穹俯冲 2.0',
        dur: RING_FLIGHT_SECONDS,
        pts: [
          polar(240, -4.0, -0.44),
          polar(390, -6.2, -0.39),
          polar(560, -8.2, -0.32),
          polar(880, -9.8, -0.21),
          polar(1180, -11.2, -0.11),
          polar(1330, -12.1, -0.045),
          polar(1372, -12.4, 0.005),
          polar(1372, -12.4, 0.075),
          polar(1372, -12.2, 0.145),
          polar(1372, -12.0, 0.215),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const diveBell = Math.exp(-Math.pow((u - 0.36) / 0.22, 2.0));
          const fov = 56.0 + 14.0 * diveBell + 5.0 * THREE.MathUtils.smoothstep(u, 0.42, 0.88);
          const bank = 0.24 * Math.exp(-Math.pow((u - 0.52) / 0.18, 2.0));
          const thrustBoost = 0.42 + 0.52 * Math.exp(-Math.pow((u - 0.42) / 0.28, 2.0));
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const axialLocal = new THREE.Vector3(0, 1, 0);
          // 拉长上方向过渡区间 [0.22, 0.86]，彻底消除中段 90° 猛翻感
          const lowBlend = THREE.MathUtils.smoothstep(u, 0.22, 0.86);
          const camUpLocal = axialLocal.clone().lerp(inwardLocal, lowBlend).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, camUpLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -THREE.MathUtils.lerp(13.2, 11.2, lowBlend))
            .addScaledVector(camUpLocal, THREE.MathUtils.lerp(3.0, 1.35, lowBlend))
            .addScaledVector(sideLocal, THREE.MathUtils.lerp(1.5, 2.1, lowBlend));
          const leveling = THREE.MathUtils.smoothstep(u, 0.55, 0.83);
          const lookLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, THREE.MathUtils.lerp(165.0, 108.0, leveling))
            .addScaledVector(camUpLocal, THREE.MathUtils.lerp(3.0, -3.5, leveling));
          // Reveal the landmark on approach, then release it before it moves behind the ship.
          const reveal = THREE.MathUtils.smoothstep(u, 0.50, 0.68)
            * (1.0 - THREE.MathUtils.smoothstep(theta, -0.040, 0.012));
          const landmark = new THREE.Vector3(1386.0, -12.41, 0.0);
          lookLocal.lerp(landmark, reveal * 0.28);
          return { fov, bank, thrustBoost, camUpLocal, camLocal, lookLocal };
        },
      },
      'portal-entry': {
        id: 'portal-entry',
        name: '穿盾破界',
        dur: 16.0,
        pts: [
          polar(1598, -210.0, -0.175),
          polar(1475, -165.0, -0.125),
          polar(1372, -118.0, -0.075),
          polar(1348, -56.0, -0.042),
          polar(1352, -26.0, -0.018),
          polar(1366, -21.05, 0.014),
          polar(1372, -16.0, 0.068),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const fov = THREE.MathUtils.lerp(52.0, 68.0, THREE.MathUtils.smoothstep(u, 0.28, 0.75));
          const bank = -0.22 * Math.sin(u * Math.PI * 1.4);
          const thrustBoost = 0.55 + 0.45 * Math.sin(u * Math.PI);
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const axialLocal = new THREE.Vector3(0, 1, 0);
          const inBlend = THREE.MathUtils.smoothstep(u, 0.35, 0.75);
          const camUpLocal = axialLocal.clone().lerp(inwardLocal, inBlend).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, camUpLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -11.5)
            .addScaledVector(camUpLocal, THREE.MathUtils.lerp(2.2, 0.6, inBlend))
            .addScaledVector(sideLocal, 1.8);
          const landmarkLocal = new THREE.Vector3(1386.0, -12.41, 0.0);
          const lookFwd = shipLocal.clone().addScaledVector(fwdLocal, 165.0);
          const lookLocal = lookFwd.lerp(landmarkLocal, THREE.MathUtils.smoothstep(u, 0.48, 0.82) * 0.52);
          return { fov, bank, thrustBoost, camUpLocal, camLocal, lookLocal };
        },
      },
      'canyon-skim': {
        id: 'canyon-skim',
        name: '峡谷蛇形掠影',
        dur: 16.0,
        pts: [
          polar(1376, -18.5, -0.095),
          polar(1375, -6.2, -0.055),
          polar(1377, -17.2, -0.020),
          polar(1374, -12.4, 0.012),
          polar(1376, -7.8, 0.048),
          polar(1374, -16.2, 0.088),
          polar(1356, -12.0, 0.132),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const fov = 66.0 + 4.0 * Math.sin(u * Math.PI);
          const bank = 0.385 * Math.sin(u * Math.PI * 3.0); // ±22 deg serpentine bank
          const thrustBoost = 0.78 + 0.22 * Math.sin(u * Math.PI * 2.0);
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, inwardLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -9.8)
            .addScaledVector(inwardLocal, 1.45)
            .addScaledVector(sideLocal, -Math.sin(u * Math.PI * 3.0) * 1.4);
          const lookLocal = shipLocal.clone().addScaledVector(fwdLocal, 130.0).addScaledVector(inwardLocal, 2.0);
          return { fov, bank, thrustBoost, camUpLocal: inwardLocal, camLocal, lookLocal };
        },
      },
      'spire-ascent': {
        id: 'spire-ascent',
        name: '圣殿螺旋升空',
        dur: 16.0,
        pts: [
          polar(1376, -12.4, -0.022),
          polar(1240, -6.0, 0.065),
          polar(980, 14.0, 0.22),
          polar(740, 48.0, 0.45),
          polar(560, 96.0, 0.70),
          polar(520, 145.0, 0.92),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const fov = THREE.MathUtils.lerp(58.0, 46.0, THREE.MathUtils.smoothstep(u, 0.25, 0.90));
          const bank = -0.26 * Math.sin(u * Math.PI);
          const thrustBoost = 0.65;
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const axialLocal = new THREE.Vector3(0, 1, 0);
          const outBlend = THREE.MathUtils.smoothstep(u, 0.25, 0.72);
          const camUpLocal = inwardLocal.clone().lerp(axialLocal, outBlend).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, camUpLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -11.8)
            .addScaledVector(camUpLocal, 2.6)
            .addScaledVector(sideLocal, 2.0);
          const landmarkLocal = new THREE.Vector3(1386.0, -12.41, 0.0);
          const ringCenterLocal = new THREE.Vector3(0, 0, 0);
          const lookBack = landmarkLocal.clone().lerp(ringCenterLocal, THREE.MathUtils.smoothstep(u, 0.45, 0.95));
          const lookFwd = shipLocal.clone().addScaledVector(fwdLocal, 140.0);
          const lookLocal = lookFwd.lerp(lookBack, THREE.MathUtils.smoothstep(u, 0.18, 0.78) * 0.82);
          return { fov, bank, thrustBoost, camUpLocal, camLocal, lookLocal };
        },
      },
    };

    const spec = specs[id];
    if (!this._ringDiveCurves[id]) {
      this._ringDiveCurves[id] = new THREE.CatmullRomCurve3(spec.pts, false, 'centripetal', 0.5);
    }
    return { ...spec, curve: this._ringDiveCurves[id] };
  }

  #evalRingDive(mode, uRaw) {
    const u = THREE.MathUtils.clamp(uRaw, 0, 1);
    const spec = this.#getRingDiveSpec(mode);
    const elapsed = u * spec.dur;
    const longFlight = spec.id === 'high-to-low';
    const descent = longFlight ? Math.min(1,elapsed / DESCENT_SECONDS) : u;
    const flyby = longFlight && elapsed > DESCENT_SECONDS ? lowPass(elapsed-DESCENT_SECONDS,this.camera.aspect) : null;
    const shipLocal = flyby?.shipLocal ?? spec.curve.getPointAt(descent);
    const fwdLocal = flyby?.fwdLocal ?? spec.curve.getTangentAt(descent).normalize();
    const theta = Math.atan2(shipLocal.z, shipLocal.x);
    const r = Math.hypot(shipLocal.x, shipLocal.z);

    const camEval = flyby ?? spec.evalCam(descent, shipLocal, fwdLocal, r, theta);

    this.colonyStationGroup?.updateMatrixWorld(true);
    this.homeportRingRoot.updateMatrixWorld(true);
    const mW = this.homeportRingRoot.matrixWorld;

    const shipWorld = shipLocal.clone().applyMatrix4(mW);
    const fwdWorld = fwdLocal.clone().transformDirection(mW).normalize();
    const camUpWorld = camEval.camUpLocal.clone().transformDirection(mW).normalize();
    const camWorld = camEval.camLocal.clone().applyMatrix4(mW);
    const lookWorld = camEval.lookLocal.clone().applyMatrix4(mW);

    return {
      mode: spec.id,
      name: spec.name,
      u,
      descent,
      level: flyby ? THREE.MathUtils.smootherstep(elapsed-DESCENT_SECONDS,0,3) : 0,
      fov: camEval.fov,
      bank: camEval.bank,
      thrustBoost: camEval.thrustBoost,
      shipWorld,
      fwdWorld,
      camWorld,
      lookWorld,
      camUpWorld,
      r,
      y: shipLocal.y,
      theta,
    };
  }

  #setupAtmoDiveFx() {
    this.atmoDiveFx = createShipWarpEffects();
    this.shipGroup.add(this.atmoDiveFx.group);
  }

  #syncFlightStateAfterScriptedPose() {
    this.flightRemainder = 0;
    this.flightRenderOffset.set(0, 0, 0);
    this.previousFlightPos.copy(this.shipPos);
    this.flightVelocity.set(0, 0, 0);
    this.flightSpeed = 0;
    this.shipRoll = 0;
    this.shipManualRoll = 0;
    this.flightEuler.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.flightAttitude.setFromEuler(this.flightEuler);
    this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude).normalize();
    this.flightController?.disengageApproach?.();
    this.clearSteeringRates?.();
    this.setImpulse(0);
    if (this.atmoDiveFx) {
      this.atmoDiveFx.group.visible = false;
      this.atmoDiveFx.shockU.uIntensity.value = 0;
      this.atmoDiveFx.trailU.uIntensity.value = 0;
    }
  }

  #applyRingDivePose(pose) {
    this.shipPos.copy(pose.shipWorld);
    this.shipGroup.position.copy(pose.shipWorld);
    this.previousFlightPos.copy(pose.shipWorld);
    this.flightRenderOffset.set(0, 0, 0);
    this.shipYaw = Math.atan2(-pose.fwdWorld.x, -pose.fwdWorld.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(pose.fwdWorld.y, -0.85, 0.85));
    // 高空大气层俯冲切入段叠加丝滑 360° 电影级桶滚机动 + 动感压坡
    const u = pose.descent ?? pose.u ?? 0;
    const rollEnv = THREE.MathUtils.smoothstep(u, 0.07, 0.34);
    const barrelRoll = (rollEnv > 0 && rollEnv < 1)
      ? (Math.PI * 2 * (rollEnv * rollEnv * (3.0 - 2.0 * rollEnv)))
      : 0;
    this.shipRoll = (pose.bank || 0) + barrelRoll;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.flightAttitude.setFromEuler(this.flightEuler);
    this.shipForward.copy(pose.fwdWorld).normalize();
    if (pose.level > 0) {
      // Follow local gravity around the rotating habitat, including the
      // final handoff to the rail camera. The hull looks down its -Z axis.
      const basis = new THREE.Matrix4().lookAt(pose.shipWorld,pose.shipWorld.clone().add(pose.fwdWorld),pose.camUpWorld);
      const flight = new THREE.Quaternion().setFromRotationMatrix(basis);
      flight.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),pose.bank));
      this.flightAttitude.slerp(flight,pose.level);
      this.shipGroup.quaternion.copy(this.flightAttitude);
      this.flightEuler.setFromQuaternion(this.flightAttitude,'YXZ');
      this.shipPitch = this.flightEuler.x;
      this.shipYaw = this.flightEuler.y;
      this.shipRoll = this.flightEuler.z;
    }
    // 驱动大气俯冲激波锥与双翼拉烟特效：高空加速点燃 -> 穿云最强 -> 贴地平飞后柔和消散
    if (this.atmoDiveFx) {
      const shockIntensity = Math.sin(THREE.MathUtils.clamp((u - 0.06) / 0.56, 0, 1) * Math.PI);
      const trailIntensity = THREE.MathUtils.smoothstep(u, 0.04, 0.16) * (1.0 - THREE.MathUtils.smoothstep(u, 0.82, 0.99));
      const tNow = this.clock.elapsedTime || 0;
      this.atmoDiveFx.shockU.uTime.value = tNow;
      this.atmoDiveFx.trailU.uTime.value = tNow;
      this.atmoDiveFx.shockU.uIntensity.value = shockIntensity;
      this.atmoDiveFx.trailU.uIntensity.value = Math.max(shockIntensity * 0.9, trailIntensity * 0.82);
      this.atmoDiveFx.group.visible = (shockIntensity > 0.02 || trailIntensity > 0.02) && this.cameraMode !== 'bridge';
    }
    this.camera.fov = pose.fov;
    this.camera.updateProjectionMatrix();
    if (pose.mode === 'portal-entry' && pose.u >= 0.30 && pose.u <= 0.62) {
      const flashEnv = Math.sin(((pose.u - 0.30) / 0.32) * Math.PI);
      if (flashEnv > 0.35 && !this._portalAudioPlayed) {
        this._portalAudioPlayed = true;
        this.onPortalCross?.();
      }
      this.ringEntryCrossFlash = Math.max(this.ringEntryCrossFlash || 0, flashEnv);
    } else if (pose.u < 0.25) {
      this._portalAudioPlayed = false;
    }
  }

  startRingDive(mode = 'high-to-low') {
    if (this.homeportArrival) return false;
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (!this.homeportRingRoot) return false;
    if (this.ringRailTour?.active) this.stopRingRailTour();
    const spec = this.#getRingDiveSpec(mode);
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this._portalAudioPlayed = false;
    this.lockedWonderId = 'imp-station';
    this.setCameraMode('cruise');
    this.setImpulse(0);
    this.ringDive = { active: true, mode: spec.id, name: spec.name, u: 0, dur: spec.dur, paused: false, r: 240, y: 0 };
    const pose = this.#evalRingDive(spec.id, 0);
    this.ringDive.r = pose.r;
    this.ringDive.y = pose.y ?? 0;
    this.#applyRingDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  cycleRingDiveMode() {
    const order = ['high-to-low', 'portal-entry', 'canyon-skim', 'spire-ascent'];
    const cur = this.ringDive?.active ? this.ringDive.mode : null;
    const next = cur ? order[(order.indexOf(cur) + 1) % order.length] : order[0];
    return this.startRingDive(next);
  }

  #beginDiveExitTransition(dur = 2.2) {
    this._diveExitTransition = {
      active: true,
      elapsed: 0,
      dur,
      startCamPos: this.camera.position.clone(),
      startLook: this._camLookTarget.clone(),
      startUp: this.camera.up.clone().normalize(),
      startFov: this.camera.fov,
    };
  }

  stopRingDive() {
    if (!this.ringDive?.active) return false;
    if (this.ringDive) {
      this.ringDive.active = false;
      this.ringDive.paused = false;
    }
    this.#syncFlightStateAfterScriptedPose();
    if (this.cameraMode !== 'bridge') this.setCameraMode('chase', { dist: 16.5 });
    this.#beginDiveExitTransition(1.25);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  seekRingDive(mode, u) {
    if (this.homeportArrival) return null;
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (!this.homeportRingRoot) return null;
    if (this.ringRailTour?.active) this.stopRingRailTour();
    const spec = this.#getRingDiveSpec(mode);
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.setCameraMode('cruise');
    this.setImpulse(0);
    const clamped = THREE.MathUtils.clamp(Number(u) || 0, 0, 1);
    const pose = this.#evalRingDive(spec.id, clamped);
    this.ringDive = { active: true, mode: spec.id, name: spec.name, u: clamped, dur: spec.dur, paused: true, r: pose.r, y: pose.y ?? 0 };
    this.#applyRingDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return {
      mode: pose.mode,
      name: pose.name,
      u: pose.u,
      r: Number(pose.r.toFixed(1)),
      altKm: Math.max(0, Math.round((1390 - pose.r) * 10)),
      y: Number(pose.y.toFixed(2)),
      theta: Number(pose.theta.toFixed(3)),
      fov: Number(pose.fov.toFixed(1)),
      bankDeg: Number(THREE.MathUtils.radToDeg(pose.bank).toFixed(1)),
    };
  }

  startRingHighToLowDive() { return this.startRingDive('high-to-low'); }
  stopRingHighToLowDive() { return this.stopRingDive(); }
  seekRingHighToLowDive(u) { return this.seekRingDive('high-to-low', u); }

  #getWonderDiveContext() {
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    return {
      THREE,
      systemId: this.currentSystemId,
      dysonYaw: this.dysonArray?.group.rotation.y ?? 0,
      aspect: this.camera.aspect,
      starPos: sys?.starPos || [0, 16, -260],
      wonders: this.wonderMeshes.map((w) => ({
        ...w.spec,
        mesh: w.mesh,
      })),
    };
  }

  /**
   * 返回当前星系全部可探索天体的环式视角导览目录（覆盖 8 大星系每一颗天体）。
   */
  getExplorationCatalog() {
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    return (sys?.wonders || []).map((w) => {
      const isHomeportRing = this.currentSystemId === 'imperial-core' && w.id === 'imp-station';
      const ironBasin=isIronBasin(this.currentSystemId,w);
      const redSand=isRedSand(this.currentSystemId,w);
      const meta = isHomeportRing
        ? { name: '阿特拉斯巨环 · 天穹俯冲 2.0', subtitle: '28,000 km 环城天际线 · 立体未来交通网' }
        : isAshIsland(this.currentSystemId,w) ? ASH_ISLAND_META
        : ironBasin ? IRON_BASIN_META
        : redSand ? RED_SAND_META
        : isCloudRelief(this.currentSystemId,w) ? CLOUD_RELIEF_META
        : isBinaryFront(this.currentSystemId,w) ? FRONT_META
        : isAmberClouds(this.currentSystemId,w) ? AMBER_CLOUD_META
        : isDarkDeposit(this.currentSystemId,w) ? DARK_DEPOSIT_META
        : isCryoVeil(this.currentSystemId,w) ? CRYO_VEIL_META
        : isFrostRebound(this.currentSystemId,w) ? FROST_REBOUND_META
        : isSlideRunout(this.currentSystemId,w) ? RUNOUT_META
        : isMareBreach(this.currentSystemId,w) ? MARE_BREACH_META
        : isTidalOffset(this.currentSystemId,w) ? TIDAL_OFFSET_META
        : isCassiniAsh(this.currentSystemId,w) ? CASSINI_ASH_META
        : isHeliosSpokes(this.currentSystemId,w) ? HELIOS_META
        : isUmbraRing(this.currentSystemId,w) ? UMBRA_RING_META
        : isPaleMoon(this.currentSystemId,w) ? PALE_MOON_META
        : isDustFan(this.currentSystemId,w) ? DUST_FAN_META
        : isTwinTransit(this.currentSystemId,w) ? TWIN_TRANSIT_META
        : isOuterShape(this.currentSystemId,w) ? OUTER_SHAPE_META
        : getBodyShowcaseMeta(w);
      return {
        id: w.id,
        name: w.name,
        kind: ironBasin ? IRON_GUIDE_KIND : redSand ? RED_SAND_KIND : w.kind || '',
        category: getExplorationCategory(w),
        phenomenonTag: isHomeportRing ? '人造巨环城 · 立体交通' : ironBasin ? IRON_GUIDE_PHENOMENON : redSand ? RED_SAND_PHENOMENON : isImperialBelt(this.currentSystemId,w) ? IMPERIAL_BELT_TAG : isHeliosSpokes(this.currentSystemId,w) ? HELIOS_TAG : isUmbraRing(this.currentSystemId,w) ? UMBRA_RING_TAG : isCarinaRing(this.currentSystemId,w) ? CARINA_RING_TAG : isOuterShape(this.currentSystemId,w) ? OUTER_SHAPE_TAG : isAmberClouds(this.currentSystemId,w) ? AMBER_CLOUD_TAG : isAshIsland(this.currentSystemId,w) ? ASH_ISLAND_TAG : isCloudRelief(this.currentSystemId,w) ? CLOUD_RELIEF_TAG : isBinaryFront(this.currentSystemId,w) ? FRONT_TAG : isFrostRebound(this.currentSystemId,w) ? FROST_REBOUND_TAG : isSlideRunout(this.currentSystemId,w) ? RUNOUT_TAG : isCryoVeil(this.currentSystemId,w) ? CRYO_VEIL_TAG : isDustFan(this.currentSystemId,w) ? DUST_FAN_TAG : isTwinTransit(this.currentSystemId,w) ? TWIN_TRANSIT_TAG : getCelestialPhenomenonTag(w),
        showcaseName: meta?.name || `${w.name} · 环式探索视角`,
        subtitle: meta?.subtitle || w.kind || '',
        desc: w.desc || '',
        isHomeportRing,
      };
    });
  }

  #applyWonderDivePose(pose) {
    if (!pose) return;
    this.shipPos.copy(pose.shipWorld);
    this.shipGroup.position.copy(this.shipPos);
    const fwd = pose.fwdWorld;
    this.shipYaw = Math.atan2(-fwd.x, -fwd.z);
    this.shipPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(fwd.y, -0.95, 0.95)), -1.25, 1.25);
    this.shipRoll = pose.bank || 0;
    this.shipManualRoll = 0;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.shipForward.copy(fwd);
    this.camera.fov = pose.fov || 58;
    this.camera.updateProjectionMatrix();
  }

  /**
   * 为任意天体启动「环式电影探索视角」：贴近其代表性天文奇观进行 16 秒平滑轨道巡礼。
   */
  startBodyShowcase(wonderId) {
    if (this.homeportArrival || !wonderId) return null;
    if (this.currentSystemId === 'imperial-core' && wonderId === 'imp-station') {
      this.startRingDive('high-to-low');
      return {
        id: 'imp-station',
        name: '阿特拉斯巨环 · 天穹俯冲 2.0',
        subtitle: '28,000 km 环城天际线 · 立体未来交通网',
        desc: '正在穿越 28,000 × 2,800 km 超级生态环天穹、磁浮环脊与空中立体交通航道。',
      };
    }
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    const spec = sys?.wonders?.find((w) => w.id === wonderId);
    if (!spec) return null;

    const ctx = this.#getWonderDiveContext();
    const meta = isIronBasin(this.currentSystemId,spec) ? IRON_BASIN_META
      : isAshIsland(this.currentSystemId,spec) ? ASH_ISLAND_META
      : isRedSand(this.currentSystemId,spec) ? RED_SAND_META
      : isBinaryFront(this.currentSystemId,spec) ? FRONT_META
      : isAmberClouds(this.currentSystemId,spec) ? AMBER_CLOUD_META
      : isDarkDeposit(this.currentSystemId,spec) ? DARK_DEPOSIT_META
      : isCryoVeil(this.currentSystemId,spec) ? CRYO_VEIL_META
      : isFrostRebound(this.currentSystemId,spec) ? FROST_REBOUND_META
      : isSlideRunout(this.currentSystemId,spec) ? RUNOUT_META
      : isMareBreach(this.currentSystemId,spec) ? MARE_BREACH_META
      : isTidalOffset(this.currentSystemId,spec) ? TIDAL_OFFSET_META
      : isCassiniAsh(this.currentSystemId,spec) ? CASSINI_ASH_META
      : isPaleMoon(this.currentSystemId,spec) ? PALE_MOON_META
      : isHeliosSpokes(this.currentSystemId,spec) ? HELIOS_META
      : isUmbraRing(this.currentSystemId,spec) ? UMBRA_RING_META
      : isCarinaRing(this.currentSystemId,spec) ? CARINA_RING_META
      : isOlympus(this.currentSystemId,spec) ? OLYMPUS_META
      : isCloudRelief(this.currentSystemId,spec) ? CLOUD_RELIEF_META
      : isCarinaPolar(this.currentSystemId,spec) ? CARINA_POLAR_META
      : isOuterAzure(this.currentSystemId,spec) ? OUTER_AZURE_META
      : isDustFan(this.currentSystemId,spec) ? DUST_FAN_META
      : isTwinTransit(this.currentSystemId,spec) ? TWIN_TRANSIT_META
      : isOuterShape(this.currentSystemId,spec) ? OUTER_SHAPE_META
      : isDysonComet(this.currentSystemId,spec) ? DYSON_COMET_META
      : isPilgrimComet(this.currentSystemId,spec) ? PILGRIM_COMET_META : getBodyShowcaseMeta(spec);
    const pose = sampleBodyShowcase(spec, 0, ctx);
    if (!meta || !pose) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    if (this.ringDive) this.ringDive.active = false;
    this.lockedWonderId = spec.id;
    this.discoveredIds.add(spec.id);
    this.flightController?.disengageApproach();
    this.setCameraMode('cruise');
    this.setImpulse(0);

    this.wonderDive = {
      active: true,
      systemId: this.currentSystemId,
      mode: meta.id,
      bodyId: spec.id,
      name: meta.name,
      subtitle: meta.subtitle,
      u: 0,
      dur: meta.dur || 16.5,
      paused: false,
      fov: pose.fov || 54,
    };
    this.#applyWonderDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld || this.worldUp);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return {
      id: spec.id,
      name: meta.name,
      subtitle: meta.subtitle,
      phenomenonTag: isIronBasin(this.currentSystemId,spec) ? IRON_GUIDE_PHENOMENON : isRedSand(this.currentSystemId,spec) ? RED_SAND_PHENOMENON : isImperialBelt(this.currentSystemId,spec) ? IMPERIAL_BELT_TAG : isHeliosSpokes(this.currentSystemId,spec) ? HELIOS_TAG : isUmbraRing(this.currentSystemId,spec) ? UMBRA_RING_TAG : isCarinaRing(this.currentSystemId,spec) ? CARINA_RING_TAG : isOuterShape(this.currentSystemId,spec) ? OUTER_SHAPE_TAG : isAmberClouds(this.currentSystemId,spec) ? AMBER_CLOUD_TAG : isAshIsland(this.currentSystemId,spec) ? ASH_ISLAND_TAG : isCloudRelief(this.currentSystemId,spec) ? CLOUD_RELIEF_TAG : isBinaryFront(this.currentSystemId,spec) ? FRONT_TAG : isFrostRebound(this.currentSystemId,spec) ? FROST_REBOUND_TAG : isSlideRunout(this.currentSystemId,spec) ? RUNOUT_TAG : isCryoVeil(this.currentSystemId,spec) ? CRYO_VEIL_TAG : isDustFan(this.currentSystemId,spec) ? DUST_FAN_TAG : isTwinTransit(this.currentSystemId,spec) ? TWIN_TRANSIT_TAG : getCelestialPhenomenonTag(spec),
      desc: isIronBasin(this.currentSystemId,spec) ? '飞越虚构的阶壁盆地，固定视角区分凹沟、凸脊与底色。' : isRedSand(this.currentSystemId,spec) ? '在虚构自然行星的深空巡礼中比较风蚀脊与沟槽。' : spec.desc || '',
    };
  }

  startWonderDive(mode = null, parkedAt = null) {
    if (this.homeportArrival || this.intraWarp?.active || this.warpState !== 'idle') return false;
    if (this.currentSystemId === 'imperial-core') {
      return this.startRingDive(mode || 'high-to-low');
    }
    const resolved = mode && DIVE_MODES[mode]?.systemId === this.currentSystemId
      ? mode
      : getSystemDefaultDive(this.currentSystemId);
    if (!resolved) return false;
    const meta = DIVE_MODES[resolved];
    const ctx = this.#getWonderDiveContext();
    const journey = (!mode || mode === 'journey') ? createWonderJourney(ctx) : null;
    const launch = !journey && captureWonderDiveLaunch(resolved, ctx);
    const u = THREE.MathUtils.clamp(Number(parkedAt) || 0,0,1);
    const pose = journey ? journey.sample(u,ctx.aspect,ctx.dysonYaw)
      : sampleWonderDive(this.currentSystemId, resolved, 0, launch ?? ctx);
    if (!pose) return false;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    if (this.ringDive) this.ringDive.active = false;
    this.flightController?.disengageApproach();
    this.setCameraMode('cruise');
    this.setImpulse(0);

    this.wonderDive = {
      active: true,
      systemId: this.currentSystemId,
      mode: journey ? 'journey' : meta.id,
      journey,
      bodyId: null,
      name: journey?.name ?? meta.name,
      subtitle: pose.subtitle ?? '',
      u,
      dur: journey?.duration ?? meta.dur ?? 17,
      paused: parkedAt != null,
      fov: pose.fov || 56,
    };
    if (journey) this.lockedWonderId = journey.id;
    if (launch) this.wonderDive.launch = launch;
    this.#applyWonderDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld || this.worldUp);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  stopWonderDive() {
    const stoppedRing = this.stopRingDive();
    if (!this.wonderDive?.active) return stoppedRing;
    this.wonderDive.active = false;
    this.wonderDive.paused = false;
    this.wonderDive.bodyId = null;
    this.#syncFlightStateAfterScriptedPose();
    if (this.cameraMode !== 'bridge') this.setCameraMode('chase', { dist: 16.5 });
    this.#beginDiveExitTransition(1.25);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  seekWonderDive(systemId, mode, u) {
    if (this.homeportArrival) return null;
    const targetSys = systemId || this.currentSystemId;
    if (targetSys === 'imperial-core') {
      return this.seekRingDive(mode || 'high-to-low', u);
    }
    if (this.currentSystemId !== targetSys) {
      this.loadSystem(targetSys);
    }
    if (mode === 'journey') {
      if (!this.startWonderDive(mode,u)) return null;
      const {name,fov} = this.wonderDive;
      return {systemId:targetSys, mode, name, u:this.wonderDive.u, fov};
    }
    const resolved = mode && DIVE_MODES[mode]?.systemId === targetSys
      ? mode
      : getSystemDefaultDive(targetSys);
    if (!resolved) return null;
    const meta = DIVE_MODES[resolved];
    const clamped = THREE.MathUtils.clamp(Number(u) || 0, 0, 1);
    const ctx = this.#getWonderDiveContext();
    const launch = captureWonderDiveLaunch(resolved, ctx);
    const pose = sampleWonderDive(targetSys, resolved, clamped, launch ?? ctx);
    if (!pose) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    if (this.ringDive) this.ringDive.active = false;
    this.flightController?.disengageApproach();
    this.setCameraMode('cruise');
    this.setImpulse(0);

    this.wonderDive = {
      active: true,
      systemId: targetSys,
      mode: meta.id,
      name: meta.name,
      u: clamped,
      dur: meta.dur || 17.0,
      paused: true,
      fov: pose.fov || 58,
    };
    if (launch) this.wonderDive.launch = launch;
    this.#applyWonderDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld || this.worldUp);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return {
      systemId: targetSys,
      mode: meta.id,
      name: meta.name,
      u: clamped,
      fov: Number((pose.fov || 58).toFixed(1)),
      bankDeg: Number(THREE.MathUtils.radToDeg(pose.bank || 0).toFixed(1)),
    };
  }

  /**
   * 获取当前星系全部支持星内超光速跃迁的目标（含所有行星、卫星、恒星、奇观与帝国核心 28,000 km 生态母港巨环）
   */
  getIntraWarpTargets() {
    const out = [];
    const tmpPos = new THREE.Vector3();
    for (const w of this.wonderMeshes) {
      if (!w?.mesh || w.spec?.isAsteroidBelt) continue;
      w.mesh.getWorldPosition(tmpPos);
      const dist = this.shipPos.distanceTo(tmpPos);
      out.push({
        id: w.spec.id,
        name: w.spec.name,
        kind: w.spec.kind || '星际天体',
        isStar: Boolean(w.spec.isStarAnchor || w.spec.isDysonAnchor || w.spec.isBlackHole || w.spec.isPulsar),
        distKm: Math.round(dist * 10),
        locked: this.lockedWonderId === w.spec.id,
      });
    }
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot) {
      this.homeportRingRoot.getWorldPosition(tmpPos);
      const dist = this.shipPos.distanceTo(tmpPos);
      out.splice(Math.min(1, out.length), 0, {
        id: 'homeport-ring',
        name: '28,000 km 生态母港巨环',
        kind: '超级旋转居住环',
        isStar: false,
        distKm: Math.round(dist * 10),
        locked: this.lockedWonderId === 'homeport-ring',
      });
    }
    return out;
  }

  warpToWonder(wonderId = null, { cycleNext = false, free = false, passage = free, resumeSeen = 0, fromRingChart = false } = {}) {
    if (this.homeportArrival) return false;
    if (this.warpState !== 'idle' || this.intraWarp?.active || this.carrierAtBerth) return false;
    const targets = this.getIntraWarpTargets();
    if (!targets.length) return false;

    const resolveTarget = (id) => {
      if (id === 'homeport-ring' && this.homeportRingRoot) {
        const p = new THREE.Vector3();
        this.homeportRingRoot.getWorldPosition(p);
        return {
          id: 'homeport-ring',
          name: '28,000 km 生态母港巨环',
          targetPos: p,
          standOff: 1680,
          isHomeportRing: true,
        };
      }
      const item = this.wonderMeshes.find((w) => w.spec.id === id && w.mesh);
      if (!item) return null;
      const p = new THREE.Vector3();
      const isBetBelt = id === 'bet-belt';
      if (id === 'imp-belt' || id === 'car-belt' || isBetBelt) {
        // The belt's origin is inside the star. Aim along the inclined annulus,
        // one full layer thickness off the plane, on the approach side.
        const { innerR, outerR } = item.spec;
        const width = outerR - innerR;
        const from = item.mesh.worldToLocal(this.shipPos.clone());
        // Approach Betelgeuse's inner rim obliquely, looking through the rocks
        // instead of out of the belt. Inside the planet orbits, stay on the
        // departure side of their plane; near the belt, use its own tilted plane.
        const fromBetInterior = isBetBelt && from.length() < innerR - width * 0.5;
        const turn = isBetBelt ? (fromBetInterior ? 0.86 : 0.75) : 0.35;
        const angle = Math.atan2(from.z, from.x) + turn;
        const radius = innerR + width * (isBetBelt ? 0.05 : 0.4);
        const departureY = fromBetInterior
          ? this.shipPos.y - item.mesh.getWorldPosition(p).y : from.y;
        const height = (departureY < 0 ? -1 : 1) * width * 0.16;
        item.mesh.localToWorld(p.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius));
        // The usual upward arc can cut through the rocks when approaching Carina from below.
        const approachSide = id === 'imp-belt' ? 1 : Math.sign(height);
        return { id, name: item.spec.name, targetPos: p, standOff: 0, fixedBeltPoint: true, approachSide };
      }
      item.mesh.getWorldPosition(p);
      const r = item.spec.radius || 18;
      const isGiant = item.spec.planetType === 'gas' || item.spec.planetType === 'iceGiant' || item.spec.planetType === 'ecumenopolis';
      const standOff = item.spec.isStation
        ? 38
        : (item.spec.isElysanthem
          ? 92
          : (item.spec.isGate ? 52 : (item.spec.isStarAnchor || item.spec.isDysonAnchor || item.spec.isBlackHole || item.spec.isPulsar ? r * 2.1 + 120 : (isGiant ? r * 1.48 + 42 : Math.max(16, r * 1.65 + 14)))));
      return { id: item.spec.id, name: item.spec.name, targetPos: p, standOff, isHomeportRing: false };
    };

    let chosenId = wonderId || this.lockedWonderId || this.getAimTarget()?.item?.spec?.id || targets[0].id;
    let resolved = resolveTarget(chosenId);
    if (passage && !resolved) return false;
    if (!resolved) {
      chosenId = targets[0].id;
      resolved = resolveTarget(chosenId);
    }
    if (!resolved) return false;

    // 若未指定具体目标，且已在当前锁定目标附近（或显式 cycleNext），自动顺次切往星系内下一个天体，彻底解决只能跳一个目标的问题
    const startPos = this.shipPos.clone();
    if (!wonderId && (cycleNext || startPos.distanceTo(resolved.targetPos) < resolved.standOff + 26)) {
      const curIdx = targets.findIndex((t) => t.id === resolved.id);
      for (let step = 1; step <= targets.length; step += 1) {
        const cand = resolveTarget(targets[(curIdx + step) % targets.length].id);
        if (cand && startPos.distanceTo(cand.targetPos) >= cand.standOff + 18) {
          resolved = cand;
          break;
        }
      }
    }

    // A stationary waypoint must not be corrected back to its group's center.
    const anchor = resolved.fixedBeltPoint ? null : this.wonderMeshes.find(w => w.spec.id === resolved.id);
    const pass = passage && anchor ? planPass(anchor, STAR_SYSTEMS.find(s => s.id === this.currentSystemId).starPos) : null;
    if (passage && !pass) return false;
    if (free && pass) pass.free = true;
    else if (pass) resumePass(pass, resumeSeen);
    endPass(this);
    const { targetPos, standOff } = resolved;
    // A radial stop 280 units off the skin shows only a wall. Approach on
    // the open side of the actual moving habitat, with portrait clearance.
    let portStop = null;
    if (resolved.isHomeportRing) {
      const axis = new THREE.Vector3().setFromMatrixColumn(this.homeportRingRoot.matrixWorld,1).normalize();
      if (axis.dot(startPos.clone().sub(targetPos))<0) axis.negate();
      const tangent = new THREE.Vector3().crossVectors(this.worldUp,axis).normalize();
      const out = axis.addScaledVector(tangent,0.88).normalize();
      const range = 4450 * Math.max(1,0.94/this.camera.aspect);
      portStop = targetPos.clone().addScaledVector(out,range);
      if (fromRingChart) {
        // The chart has no live ship pose to preserve. Start above the
        // shipping lane and fly in from a three-quarter view of the rim.
        startPos.copy(portStop).addScaledVector(out,range*.52).addScaledVector(tangent,range*.24);
        this.shipPos.copy(startPos);
        this.shipGroup.position.copy(startPos);
        const forward = targetPos.clone().sub(startPos).normalize();
        pointShip(this,forward);
        this.camera.position.copy(startPos).addScaledVector(forward,-16.5).addScaledVector(this.worldUp,2.8);
        this.camera.lookAt(targetPos);
        this._camLookTarget.copy(targetPos);
      }
    }
    const toTarget = targetPos.clone().sub(startPos);
    const totalDist = toTarget.length();
    if (!pass && !portStop && totalDist < standOff + 6) {
      this.lockedWonderId = resolved.id;
      this.onStateChange?.(this.getStatus());
      return true;
    }

    const dir = toTarget.clone().normalize();
    const endPos = portStop ?? (pass ? pass.startedAt : targetPos.clone().addScaledVector(dir, -standOff));
    // 构造略带弧度的真实 3D 跃迁曲线（穿越星系并让沿途行星、恒星、巨环从舰体两侧震撼掠过，同时避开直穿中心恒星）
    const midPos = startPos.clone().lerp(endPos, 0.5);
    const side = new THREE.Vector3().crossVectors(dir, this.worldUp);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    else side.normalize();
    const arcOffset = Math.min(260, Math.max(24, totalDist * 0.085));
    midPos.addScaledVector(side, arcOffset);
    // Clear Betelgeuse's inner orbits and descend toward the belt on arrival.
    const rise = resolved.id === 'bet-belt' ? Math.min(200, totalDist * 0.16) : Math.min(95, totalDist * 0.03);
    midPos.addScaledVector(this.worldUp, (resolved.approachSide ?? 1) * rise);

    const curve = new THREE.CatmullRomCurve3(pass
      ? [startPos, midPos, endPos.clone().addScaledVector(pass.aim,-pass.radius*.8), endPos]
      : [startPos, midPos, endPos], false, 'centripetal');
    const dur = THREE.MathUtils.clamp(1.85 + Math.log10(Math.max(10, totalDist)) * 0.42, 2.0, 3.2);
    this.warpFrame.begin(this.camera, this.shipPos);

    if (this.ringRailTour?.active) this.stopRingRailTour();
    if (this.ringDive?.active) this.stopRingDive();
    if (this.wonderDive?.active) this.stopWonderDive();
    if (this.voyagerTour?.isActive()) this.voyagerTour.stop();
    if (this.shipCloseInspect) this.setShipCloseInspect(false);
    this.undockState.active = false;
    this.diveState = null;
    this.colonyView = null;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.dockedAtPort = false;
    this.flightController?.disengageApproach?.();
    this.setImpulse(0);
    if (this.cameraMode !== 'chase' && this.cameraMode !== 'bridge') {
      this.setCameraMode('chase', { dist: 16.5 });
    }
    this.lockedWonderId = resolved.id;
    if (pass) this.disengageOrbit();
    if (!pass) this.discoveredIds.add(resolved.id);
    this.endFlypast();
    this.intraWarp = {
      pass, anchor, port:portStop ? this.homeportRingRoot : null, fromRingChart,
      aligning: fromRingChart && Boolean(portStop),
      launchAttitude: this.shipGroup.quaternion.clone(),
      active: true,
      targetId: resolved.id,
      targetName: resolved.name,
      curve,
      t: 0,
      dur,
      totalDist,
      targetPos,
    };
    this.warpBoltUniforms.uTravel.value = 0;
    this.warpBoltUniforms.uAccent.value.set(resolved.color ?? 0x92ccff);
    applySignature(this.warpBoltUniforms,warpSignature(this.currentSystemId,true));
    this.warpBoltUniforms.uRelease.value = 0;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  triggerResonanceBeacon(id = null) {
    if (!this.resonanceController) return null;
    const targetId = id || RESONANCE_BEACON_SPECS[0]?.id;
    return this.resonanceController.triggerResonance(targetId);
  }

  #clearScaleGate(notify = true) {
    const hadHint = Boolean(this.scaleGateHint);
    this._scaleGateTicks = 0;
    this._scaleGateDir = null;
    this._scaleGateTarget = null;
    this._scaleGateLastMs = 0;
    this.scaleGateHint = null;
    if (notify && hadHint) this.onStateChange?.(this.getStatus());
  }

  #advanceScaleGate(dir, target, needed) {
    const now = performance.now();
    if (this._scaleGateDir !== dir || this._scaleGateTarget !== target || (now - this._scaleGateLastMs) > 1600) {
      this._scaleGateTicks = 1;
      this._scaleGateDir = dir;
      this._scaleGateTarget = target;
    } else {
      this._scaleGateTicks += 1;
    }
    this._scaleGateLastMs = now;
    if (this._scaleGateTicks >= needed) {
      this.#clearScaleGate(false);
      return true;
    }
    this.scaleGateHint = { dir, target, progress: this._scaleGateTicks, needed };
    this.onStateChange?.(this.getStatus());
    return false;
  }

  // 跨尺度滚轮升降维（大幅放宽星舰自由缩放区间 + 边界连续蓄力防误跳级）
  handleWheel(deltaY) {
    if (this.homeportArrival?.visit) return false;
    if (this.warpState !== 'idle') return;
    if (this.ringRailTour?.active) {
      this.ringRailTour.handleZoom(deltaY);
      return;
    }
    if (this.shipCloseInspect) {
      const factor = deltaY > 0 ? 1.09 : 0.91;
      this.closeInspectDist = THREE.MathUtils.clamp((this.closeInspectDist || 1.08) * factor, 0.32, 12.0);
      this.closeInspectPreset = this.closeInspectDist <= 1.0 ? 'core' : (this.closeInspectDist <= 2.1 ? 'ribbon' : 'hull');
      return;
    }
    if (this.cameraMode === 'scenic') {
      const factor = deltaY > 0 ? 1.10 : 0.90;
      this.scenicDist = THREE.MathUtils.clamp((this.scenicDist || 6.8) * factor, 0.38, 28.0);
      return;
    }
    if (this.diveState?.active) this.diveState = null;
    if (this.cameraMode === 'bridge') {
      if (deltaY > 0) {
        if (this.#advanceScaleGate('out', 'chase', 3)) {
          this.setCameraMode('chase', { dist: 19.5 });
        }
      } else {
        this.#clearScaleGate();
      }
      return;
    }
    const zoomOut = deltaY > 0;
    const zoomFactor = zoomOut ? 1.10 : 0.91;
    if (this.cameraMode === 'galaxy') {
      const nextDist = this.galOrbitDist * zoomFactor;
      if (!zoomOut && nextDist < 132) {
        this.galOrbitDist = 132;
        if (this.#advanceScaleGate('in', 'system', 4)) {
          this.setCameraMode('system', { withIntro: false });
          this.sysOrbitDist = 4450;
        }
      } else {
        this.#clearScaleGate();
        this.galOrbitDist = THREE.MathUtils.clamp(nextDist, 132, 560);
      }
      return;
    }
    if (this.cameraMode === 'system') {
      this.sysIntro.active = false;
      const nextDist = this.sysOrbitDist * zoomFactor;
      if (zoomOut && nextDist > 6800) {
        this.sysOrbitDist = 6800;
        if (this.#advanceScaleGate('out', 'galaxy', 4)) {
          this.setCameraMode('galaxy');
          this.galOrbitDist = 215;
        }
      } else if (!zoomOut && nextDist < 460) {
        this.sysOrbitDist = 460;
        if (this.#advanceScaleGate('in', 'chase', 4)) {
          this.setCameraMode('chase', { dist: 38.0 });
        }
      } else {
        this.#clearScaleGate();
        this.sysOrbitDist = THREE.MathUtils.clamp(nextDist, 460, 6800);
      }
      return;
    }
    if (this.cameraMode === 'chase') {
      if (this.undockState?.active) this.skipOpening();
      this.flightLens.setMode(0);
      const nextDist = (this.chaseDist || 19.5) * zoomFactor;
      if (zoomOut && nextDist > 140) {
        this.chaseDist = 140;
        if (this.#advanceScaleGate('out', 'system', 5)) {
          this.setCameraMode('system', { withIntro: false, smoothFromCurrent: true });
          this.sysOrbitDist = 1150;
        }
      } else {
        this.#clearScaleGate();
        this.chaseDist = THREE.MathUtils.clamp(nextDist, 0.72, 140.0);
      }
      return;
    }
    this.handoffManualOrbit?.();
    const nextCamDist = this.camDist * zoomFactor;
    if (zoomOut && nextCamDist > 165) {
      this.camDist = 165;
      if (this.#advanceScaleGate('out', 'system', 5)) {
        this.setCameraMode('system', { withIntro: false, smoothFromCurrent: true });
        this.sysOrbitDist = 1150;
      }
    } else {
      this.#clearScaleGate();
      this.camDist = THREE.MathUtils.clamp(nextCamDist, 0.72, 165.0);
    }
  }

  // 在星系全景中点击任意天体：星舰与镜头同步平滑俯冲至该天体旁，并自动切入轮换后的星舰近景机位
  focusWonder(wonderId) {
    if (this.homeportArrival) return false;
    const item = this.wonderMeshes.find((w) => w.spec.id === wonderId);
    if (!item) return false;
    const p = item.mesh.position.clone();
    const r = item.spec.radius || 18;
    const isGiant = item.spec.planetType === 'gas' || item.spec.planetType === 'iceGiant';
    const isMoon = Boolean(item.spec.parentId);
    let standOff = item.spec.isStation
      ? (item.spec.isOutpost ? 38 : 44)
      : (item.spec.isElysanthem
        ? 92
        : (item.spec.isGate
          ? 56
          : (item.spec.isStarAnchor || item.spec.isDysonAnchor || item.spec.isPulsar
            ? r * 1.85 + 72
            : (isGiant
              ? r * 1.68 + 10
              : (isMoon ? Math.max(10, r * 2.2 + 4) : Math.max(16, r * 1.48 + 6))))));
    // 按天体方位与当前机位轮换选择不遮挡天体的最佳侧翼停泊点
    // Off-axis flybys can put the full collector or narrow tower outside
    // the frustum. Aim back along the approach and retain the side berth.
    const isCollector = item.spec.id === 'dys-ring';
    const movingFacility = item.spec.isOutpost || item.spec.isElysanthem;
    if (isCollector || movingFacility) {
      const radius = isCollector ? 348 : item.spec.isOutpost ? 14 : r;
      const halfFov = THREE.MathUtils.degToRad(this.baseFov / 2);
      const narrowFov = Math.atan(Math.tan(halfFov) * Math.min(this.camera.aspect, 1));
      standOff = Math.max(standOff, radius / Math.sin(narrowFov * .79) - 13.5);
    }
    const rig = isCollector || movingFacility
      ? { yaw: .14, pitch: .19, dist: 13.5, side: 3.2 }
      : this.#getNextCruiseRig(true);
    const sideSign = rig.side >= 0 ? 1 : -1;
    const bearing = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z);
    // Keep the separated vertical arms legible even from an edge-on approach.
    const approachAng = item.spec.isOutpost
      ? .42 + Math.round((bearing - .42) / Math.PI) * Math.PI + (this.lockedWonderId === wonderId ? -.67 : .42)
      : item.spec.isElysanthem ? -.32 : bearing + sideSign * .28;
    const endShipPos = new THREE.Vector3(
      p.x + Math.sin(approachAng) * standOff,
      p.y + (item.spec.isOutpost ? -3.8 : (rig.pitch - .14) * standOff * .32),
      p.z + Math.cos(approachAng) * standOff,
    );
    const endShipYaw = Math.atan2(endShipPos.x - p.x, endShipPos.z - p.z) - sideSign * 0.14;
    const totalYaw = endShipYaw + rig.yaw;
    const fwdX = -Math.sin(totalYaw);
    const fwdZ = -Math.cos(totalYaw);
    const rightX = Math.cos(totalYaw);
    const rightZ = -Math.sin(totalYaw);
    const endCamPos = new THREE.Vector3(
      endShipPos.x - fwdX * Math.cos(rig.pitch) * rig.dist + rightX * rig.side,
      endShipPos.y + Math.sin(rig.pitch) * rig.dist + 1.65,
      endShipPos.z - fwdZ * Math.cos(rig.pitch) * rig.dist + rightZ * rig.side,
    );
    const endLook = new THREE.Vector3(
      endShipPos.x + fwdX * 46.0 + rightX * (rig.side * 0.9),
      endShipPos.y + 3.6,
      endShipPos.z + fwdZ * 46.0 + rightZ * (rig.side * 0.9),
    );
    const startShipPos = endShipPos.clone().add(new THREE.Vector3(-fwdX * 145, 34, -fwdZ * 145));
    // The temple shares the port's overview controls. Its moving centre
    // must take precedence over any retained docking / ring camera preset.
    if (item.spec.isElysanthem) endLook.copy(p);

    // These three independent orbits share the moving endpoint with Cygnus.
    // Other approaches can intersect a neighbor or the outer comet.
    const trackTrappist = this.currentSystemId === 'trappist-seven'
      && ['tr1-b', 'tr1-d', 'tr1-g'].includes(wonderId)
      && this.cameraMode === 'system' && this.warpState === 'idle'
      && !this.dockedAtPort && !this.carrierAtBerth && !this.skyPass
      && !this.intraWarp?.active && !this.ringDive?.active && !this.wonderDive?.active
      && !this.ringRailTour?.active && !this.voyagerTour?.isActive()
      && !this.flightController?.autopilot?.active
      && (!this.orbitalController || this.orbitalController.state === ORBITAL_STATES.FREE);
    const orbit = trackTrappist && this.orbitBodies?.find(ob => ob.item === item && !ob.holdStart);
    const primary = orbit && this.wonderMeshes.find(w => w.spec.isStarAnchor);
    let followTrappist = null;
    if (primary) {
      // At a shallow angle the eye can cross the star. Bound the interval
      // where even a moving endpoint could put the eye over its disc, then
      // clear both edges. Cap the arc above the disc plus orbital tilt.
      const start = this.camera.position.clone().sub(this.sysOrbitCenter);
      const eye = endCamPos.clone().sub(p);
      const safe = primary.spec.radius + 20;
      const from = Math.hypot(start.x, start.z);
      const near = orbit.a * (1 - orbit.e) * Math.cos(orbit.inc) - eye.length();
      const far = orbit.a * (1 + orbit.e) + eye.length();
      const floor = eye.y - orbit.a * Math.abs(Math.sin(orbit.inc));
      const rise = t => t > 0 && t < 1 ? (safe - THREE.MathUtils.lerp(start.y, floor, t)) / (4 * t * (1 - t)) : 0;
      const eyeLift = Math.max(0, rise((from - safe) / (from + far)), rise((from + safe) / (from + near)));
      followTrappist = { mesh: item.mesh, drift: new THREE.Vector3(), eyeLift, firstTime: null };
    }

    this.sysIntro.active = false;
    this.telescopeTarget = null;
    this.undockState.active = false;
    this.lockedWonderId = wonderId;
    this.setImpulse(0);
    this.shipPos.copy(startShipPos);
    this.shipYaw = endShipYaw;
    this.shipPitch = 0;
    this.shipRoll = sideSign * 0.22;
    this.shipGroup.visible = true;
    if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;

    this.diveState = {
      active: true,
      t: 0,
      dur: 1.42,
      startShipPos,
      endShipPos,
      startShipYaw: endShipYaw,
      endShipYaw,
      startCamPos: this.camera.position.clone(),
      endCamPos,
      startLook: this._camLookTarget.clone(),
      endLook,
      followFacility: movingFacility ? item.mesh : null,
      followBody: this.currentSystemId === 'cygnus-binary' && (item.spec.planetType || item.spec.isComet)
        ? { mesh: item.mesh, drift: new THREE.Vector3(), paired: wonderId === 'bin-lava' || wonderId === 'bin-moon' }
        : followTrappist,
      colonyView: item.spec.isElysanthem
        ? { position: endCamPos, target: endLook, followId: wonderId }
        : null,
      rig,
      sideSign,
    };
    this.#syncSystemScaleVisuals();
    return true;
  }

  // 在星系/河系层级直接点击 3D 天体或星系节点进行精准拾取（支持点天体球体本身，不局限于文字标牌）
  pickAtScreen(clientX, clientY) {
    if (this.warpState !== 'idle' || this.diveState?.active) return null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const tmp = new THREE.Vector3();
    const edge = new THREE.Vector3();
    let best = null;
    let bestDist = Infinity;

    if (this.cameraMode === 'galaxy') {
      if (!this.galaxyRoutes.visible) return null;
      this.galaxyGroup.updateMatrixWorld(true);
      for (const n of this.galaxyNodes) {
        n.group.getWorldPosition(tmp);
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        const d = Math.hypot(clientX - sx, clientY - sy);
        if (d <= 36 && d < bestDist) {
          bestDist = d;
          best = { type: 'galaxy', id: n.id, name: n.spec.name };
        }
      }
      return best;
    }

    if (this.cameraMode === 'system') {
      this.systemGroup.updateMatrixWorld(true);
      const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
      for (const item of this.wonderMeshes) {
        if (item.spec.isAsteroidBelt) continue;
        item.mesh.getWorldPosition(tmp);
        const effR = item.spec.isStation
          ? 24
          : (typeof item.spec.systemScale === 'number' ? (item.spec.radius || 16) * item.spec.systemScale : (item.spec.radius || 16));
        edge.copy(tmp).addScaledVector(camRight, Math.max(12, effR));
        tmp.project(this.camera);
        edge.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        const ex = (edge.x * 0.5 + 0.5) * w;
        const ey = (-edge.y * 0.5 + 0.5) * h;
        const screenR = Math.hypot(ex - sx, ey - sy);
        const hitR = Math.max(28, Math.min(120, screenR + 14));
        const d = Math.hypot(clientX - sx, clientY - sy);
        if (d <= hitR && d < bestDist) {
          bestDist = d;
          best = { type: 'system', id: item.spec.id, name: item.spec.name };
        }
      }
      return best;
    }
    return null;
  }

  // 返回当前视角下需在屏幕上叠加渲染的 3D 天体/星系交互标牌坐标（含真实锚点与避让优先级）
  getOverlayMarkers() {
    if (this.warpState !== 'idle' || this.diveState?.active) return [];
    if (this.sysIntro.active && this.sysIntro.anchor && this.sysIntro.t < this.sysIntro.dur*.84) return [];
    const w = window.innerWidth;
    const h = window.innerHeight;
    const out = [];
    const tmp = new THREE.Vector3();

    if (this.cameraMode === 'galaxy') {
      this.galaxyGroup.updateMatrixWorld(true);
      for (const n of this.galaxyNodes) {
        n.group.getWorldPosition(tmp);
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx < -40 || sx > w + 40 || sy < 52 || sy > h - 48) continue;
        out.push({
          type: 'galaxy',
          id: n.id,
          name: n.spec.name.split('·')[0].trim(),
          sub: n.spec.distanceLy,
          current: n.id === this.currentSystemId,
          priority: n.id === this.currentSystemId ? 3 : 2,
          ax: sx,
          ay: sy,
          x: sx,
          y: sy,
        });
      }
      return out;
    }

    if (this.cameraMode === 'system') {
      this.systemGroup.updateMatrixWorld(true);
      for (const item of this.wonderMeshes) {
        if (item.spec.isAsteroidBelt) continue;
        item.mesh.getWorldPosition(tmp);
        const effR = item.spec.isStation
          ? 2
          : (typeof item.spec.systemScale === 'number' ? (item.spec.radius || 16) * item.spec.systemScale : (item.spec.radius || 16));
        const central = item.spec.isStarAnchor || item.spec.isDysonAnchor || item.spec.isPulsar;
        const clearance = central ? Math.min(h * 0.17, effR * h * this.camera.projectionMatrix.elements[5]
          / (2 * Math.max(1, this.camera.position.distanceTo(tmp)))) + 8 : 0;
        if (!central) tmp.y += effR * 0.45;
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx < -40 || sx > w + 40 || sy < 56 || sy > h - 56) continue;
        const isPrimary = Boolean(item.spec.isStarAnchor || item.spec.isDysonAnchor || item.spec.isPulsar || item.spec.isStation || item.spec.isGate || item.spec.isElysanthem);
        const isGiant = item.spec.planetType === 'gas' || item.spec.planetType === 'iceGiant' || item.spec.planetType === 'ecumenopolis';
        const isBeacon = Boolean(item.spec.isStation || item.spec.isGate || item.spec.isElysanthem);
        const beaconKind = (item.spec.isGate || item.spec.isElysanthem) ? 'gate' : (item.spec.isStation ? 'station' : '');
        out.push({
          type: 'system',
          id: item.spec.id,
          name: item.spec.name,
          sub: item.spec.kind,
          current: isPrimary,
          isBeacon,
          beaconKind,
          priority: central ? 4 : (isPrimary ? 3 : (isGiant ? 2 : 1)),
          keepClearRadius: clearance,
          ax: sx,
          ay: sy,
          x: sx,
          y: sy,
        });
      }
      // 玩家探索旗舰在星系全景中按真实比例极渺小，改以青金菱形战术信标标识，点击可一键切回星舰视角
      tmp.copy(this.shipPos).project(this.camera);
      if (tmp.z <= 1 && tmp.z >= -1) {
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx >= 24 && sx <= w - 24 && sy >= 56 && sy <= h - 56) {
          out.push({
            type: 'ship-beacon',
            id: 'flagship',
            name: '阿特拉斯旗舰 · 所在坐标',
            sub: '点击切回星舰视角',
            current: false,
            isBeacon: true,
            beaconKind: 'ship',
            priority: 2,
            ax: sx,
            ay: sy,
            x: sx,
            y: sy,
          });
        }
      }
    }

    // 开启「可观测深空宇宙」后，在任何视角下均叠加河外星系/星团/类星体观测标牌
    if (this.showDeepSpace && this.cameraMode !== 'scenic' && this.cameraMode !== 'galaxy') {
      this.deepUniverseGroup.updateMatrixWorld(true);
      for (const ds of this.deepSpaceObjects) {
        ds.mesh.getWorldPosition(tmp);
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx < 18 || sx > w - 18 || sy < 60 || sy > h - 60) continue;
        out.push({
          type: 'deep',
          id: ds.id,
          name: ds.name,
          sub: `${ds.kind} · ${ds.distance}`,
          current: this.telescopeTarget?.id === ds.id,
          isDeep: true,
          priority: this.telescopeTarget?.id === ds.id ? 3 : 1,
          ax: sx,
          ay: sy,
          x: sx,
          y: sy,
        });
      }
    }
    return out;
  }

  skipOpening() {
    if (this.homeportArrival) return false;
    const u = this.undockState;
    if (!u || this.currentSystemId !== 'imperial-core') return false;
    u.active = false;
    u.t = u.dur;
    u.stage = null;
    if (this.orbitGuideGroup) this.orbitGuideGroup.visible = this.cameraMode === 'system';
    this.shipPos.copy(u.endPos);
    this.shipYaw = u.endYaw;
    this.shipPitch = u.endPitch ?? 0;
    this.shipRoll = 0;
    this.flightEuler.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.flightAttitude.setFromEuler(this.flightEuler);
    this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude);
    this.shipGroup.position.copy(this.shipPos);
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.chaseDist = 19.5;
    this.chaseLookYaw = 0;
    this.chaseLookPitch = 0;
    this.cameraMode = 'chase';
    const camGoalPos = this.shipPos.clone()
      .addScaledVector(u.gateFwd, -this.chaseDist)
      .addScaledVector(this.worldUp, 4.1);
    const camGoalLook = this.shipPos.clone()
      .addScaledVector(u.gateFwd, 58.0)
      .addScaledVector(this.worldUp, 1.4);
    this.camera.position.copy(camGoalPos);
    this._camLookTarget.copy(camGoalLook);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  seekOpening(seconds = 0) {
    if (this.homeportArrival) return false;
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    this.ringRailTour?.stop();
    this.colonyShotOverride = null;
    this.colonyView = null;
    this.ringDive = null;
    this.wonderDive = null;
    this.cameraMode = 'chase';
    this.undockState.active = true;
    this.undockState.t = THREE.MathUtils.clamp(Number(seconds) || 0, 0, this.undockState.dur - 0.01);
    this.#applyUndockPose(0, true);
    this.onStateChange?.(this.getStatus());
    return this.getStatus();
  }

  startRingRailTour(opts = {}) {
    if (this.homeportArrival) return false;
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (!this.homeportRingRoot || !this.ringRailTour) return false;
    this.undockState.active = false;
    this.undockState.stage = null;
    this.colonyShotOverride = null;
    this.colonyView = null;
    this.ringDive = null;
    this.wonderDive = null;
    this.diveState = null;
    this.telescopeTarget = null;
    this.setImpulse(0);
    this.flightVelocity.set(0, 0, 0);
    if (this.cameraMode === 'galaxy' || this.cameraMode === 'system' || this.cameraMode === 'scenic') {
      this.setCameraMode('chase');
    }
    this.ringRailTour.start(opts);
    // 确保环内微观建筑与车流立即全开可见
    if (this.ringCityGroup) this.ringCityGroup.visible = true;
    if (this.ringTrafficGroup) this.ringTrafficGroup.visible = true;
    this.ringLodState = 'micro';
    this.onStateChange?.(this.getStatus());
    return true;
  }

  stopRingRailTour() {
    if (!this.ringRailTour?.active) return false;
    const wasShip = this.ringRailTour.craftMode === 'ship';
    this.ringRailTour.stop();
    if (wasShip) {
      // 若正在飞船直飞模式，下车即地把当前飞船位置与航向无缝交还给玩家自由驾驶
      const e = new THREE.Euler().setFromQuaternion(this.shipGroup.quaternion, 'YXZ');
      this.shipYaw = e.y;
      this.shipPitch = THREE.MathUtils.clamp(e.x, -0.7, 0.7);
      this.shipRoll = 0;
      this.flightEuler.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
      this.flightAttitude.setFromEuler(this.flightEuler);
      this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude);
    }
    this.shipGroup.visible = true;
    this.setCameraMode('chase', { dist: 19.5 });
    this.onStateChange?.(this.getStatus());
    return true;
  }

  cycleRingRailRoute() {
    if (!this.ringRailTour?.active) return null;
    const r = this.ringRailTour.cycleRoute();
    this.onStateChange?.(this.getStatus());
    return r;
  }

  setRingRailRoute(routeId) {
    if (!this.ringRailTour?.active) return null;
    const r = this.ringRailTour.setRoute(routeId);
    this.onStateChange?.(this.getStatus());
    return r;
  }

  toggleRingRailCraft() {
    if (!this.ringRailTour?.active) return null;
    const m = this.ringRailTour.toggleCraftMode();
    this.onStateChange?.(this.getStatus());
    return m;
  }

  setRingRailCraft(mode) {
    if (!this.ringRailTour?.active) return null;
    const m = this.ringRailTour.setCraftMode(mode);
    this.onStateChange?.(this.getStatus());
    return m;
  }

  cycleRingRailView() {
    if (!this.ringRailTour?.active) return null;
    const mode = this.ringRailTour.cycleViewMode();
    this.onStateChange?.(this.getStatus());
    return mode;
  }

  setRingRailSpeed(mul) {
    if (!this.ringRailTour?.active) return 1;
    const v = this.ringRailTour.setSpeedMul(mul);
    this.onStateChange?.(this.getStatus());
    return v;
  }

  toggleRingRailPause() {
    if (!this.ringRailTour?.active) return false;
    const p = this.ringRailTour.togglePause();
    this.onStateChange?.(this.getStatus());
    return p;
  }

  jumpNextRingRailLandmark() {
    if (!this.ringRailTour?.active) return null;
    const lm = this.ringRailTour.jumpNextLandmark();
    this.onStateChange?.(this.getStatus());
    return lm;
  }

  cycleRingRailTimeOfDay() {
    if (!this.ringRailTour?.active) return null;
    const tod = this.ringRailTour.cycleTimeOfDay?.() ?? null;
    this.onStateChange?.(this.getStatus());
    return tod;
  }

  setRingRailTimeOfDay(id) {
    if (!this.ringRailTour?.active) return null;
    const tod = this.ringRailTour.setTimeOfDay?.(id) ?? null;
    this.onStateChange?.(this.getStatus());
    return tod;
  }

  focusRingRailLandmark() {
    if (!this.ringRailTour?.active) return null;
    const lm = this.ringRailTour.focusCurrentLandmark?.() ?? null;
    this.onStateChange?.(this.getStatus());
    return lm;
  }

  setShipCloseInspect(enabled, opts = {}) {
    const next = Boolean(enabled);
    if (next) {
      if (this.ringRailTour?.active) this.stopRingRailTour();
      if (this.undockState?.active) this.skipOpening();
      if (this.ringDive?.active) this.stopRingDive();
      if (this.wonderDive?.active) this.stopWonderDive();
      if (this.telescopeTarget) this.exitTelescope();
      if (this.cameraMode === 'system' || this.cameraMode === 'galaxy' || this.cameraMode === 'bridge') {
        this.setCameraMode('chase', { dist: 6.0 });
      }
      this.setImpulse(0);
      this.flightVelocity.set(0, 0, 0);
      const presetDists = { hull: 2.85, ribbon: 1.55, core: 0.78 };
      const preset = opts.preset && presetDists[opts.preset] ? opts.preset : (this.closeInspectPreset || 'ribbon');
      this.closeInspectPreset = preset;
      this.closeInspectDist = THREE.MathUtils.clamp(
        typeof opts.dist === 'number' ? opts.dist : presetDists[preset],
        0.32,
        12.0,
      );
      if (typeof opts.yaw === 'number') this.closeInspectYaw = opts.yaw;
      if (typeof opts.pitch === 'number') this.closeInspectPitch = THREE.MathUtils.clamp(opts.pitch, -1.46, 1.46);
      this.shipCloseInspect = true;
    } else {
      this.shipCloseInspect = false;
    }
    this.onStateChange?.(this.getStatus());
    return this.shipCloseInspect;
  }

  toggleShipCloseInspect(preset = 'ribbon') {
    if (this.shipCloseInspect && (!preset || preset === this.closeInspectPreset)) {
      return this.setShipCloseInspect(false);
    }
    return this.setShipCloseInspect(true, { preset });
  }

  renderSnapshotFrame() {
    if (this._webglContextLost) return false;
    if (this.qualityMode === 'perf') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
    this.homeportArrival?.visit?.draw(this.renderer);
    return true;
  }

  replayOpening() {
    if (this.homeportArrival || this.currentSystemId !== 'imperial-core') return false;
    this.colonyShotOverride = null;
    this.colonyView = null;
    this.ringDive = null;
    this.wonderDive = null;
    this.diveState = null;
    this.dockedAtPort = false;
    this.setImpulse(0);
    this.flightVelocity.set(0, 0, 0);
    this.cameraMode = 'chase';
    this.chaseDist = 19.5;
    this.chaseLookYaw = 0;
    this.chaseLookPitch = 0;
    this.undockState.active = true;
    this.undockState.t = 0;
    this.undockState.stage = 'galaxy_overview';
    this.#applyUndockPose(0, true);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  #applyUndockPose(dt, snapCam = false) {
    const u = this.undockState;
    const prevStage = u.stage;
    u.t = Math.min(u.dur, u.t + dt);
    const t = u.t;
    const smooth = (a, b, x) => {
      const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
      return k * k * (3 - 2 * k);
    };

    const gOrigin = u.gateOrigin;
    const gFwd = u.gateFwd;
    const gRight = u.gateRight;
    const gUp = u.gateUp;

    const pEnd = u.endPos;
    const baseYaw = u.endYaw;
    const basePitch = u.endPitch ?? 0;

    // 预缓存四幕三级尺度一镜到底曲线（星系全景 -> 28,000 km 超级巨物掠影 -> 进入航道 -> 追尾自身，每帧 0 GC）
    if (!u._cinemaCamCurve) {
      const chaseGoalPos = pEnd.clone()
        .addScaledVector(gFwd, -19.5)
        .addScaledVector(this.worldUp, 4.1);
      const chaseGoalLook = pEnd.clone()
        .addScaledVector(gFwd, 58.0)
        .addScaledVector(this.worldUp, 1.4);

      u._cinemaCamCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1220, 1180, 2060),  // 0.0: 帝国核心星系高空全景
        new THREE.Vector3(580, 660, 1260),    // 0.2: 俯冲切入恒星系内圈
        new THREE.Vector3(-280, 265, 580),    // 0.45: 28,000 km 活体生态巨环 + 都市星 + 太空城宏伟压迫感
        new THREE.Vector3(165, 86, 285),      // 0.65: 掠过巨构转向双弧港航道
        new THREE.Vector3(96, 41, 112),       // 0.84: 侧后广角跟拍破门而出的三叶准晶星舰
        chaseGoalPos,                         // 1.0: 无缝落位正后上方 chase 追尾机位
      ], false, 'centripetal', 0.5);

      u._cinemaLookCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-720, 60, -560),    // 0.0: 俯瞰整片帝国核心星系
        new THREE.Vector3(-820, 95, -360),    // 0.2: 聚焦 28,000 km 巨环与主恒星
        new THREE.Vector3(-480, 65, -210),    // 0.45: 巨环生态内壁 + 阿特拉斯太空城同框
        new THREE.Vector3(24, 24, -55),       // 0.65: 锁定航道出口和阿特拉斯中转基地
        new THREE.Vector3(44, 24, -18),       // 0.84: 随旗舰航向望向太空城与深空
        chaseGoalLook,                        // 1.0: 与 chase 追尾注视点严格重合
      ], false, 'centripetal', 0.5);

      const pStart = gOrigin.clone().addScaledVector(gFwd, 6.0);
      const pMid = gOrigin.clone()
        .addScaledVector(gFwd, 68.0)
        .addScaledVector(gRight, -5.0)
        .addScaledVector(gUp, 1.8);
      u._shipEmergeCurve = new THREE.CatmullRomCurve3([pStart, pMid, pEnd], false, 'centripetal', 0.5);
      u._tmpCamPos = new THREE.Vector3();
      u._tmpCamLook = new THREE.Vector3();
      u._tmpTan = new THREE.Vector3();
    }

    // 全局非线性电影节奏曲线（开场稳重展示星系 -> 中段巨物俯冲极具速度感 -> 末段丝滑收敛至自身）
    const pNorm = THREE.MathUtils.clamp(t / u.dur, 0, 1);
    const camU = pNorm * pNorm * (3 - 2 * pNorm) * 0.35 + pNorm * 0.65;
    const camGoalPos = u._cinemaCamCurve.getPoint(camU, u._tmpCamPos);
    const camGoalLook = u._cinemaLookCurve.getPoint(camU, u._tmpCamLook);

    let nextStage = 'galaxy_overview';
    if (t < 3.4) {
      nextStage = 'galaxy_overview';
    } else if (t < 7.2) {
      nextStage = 'megastructure';
    } else if (t < 9.6) {
      nextStage = 'emerge';
    } else {
      nextStage = 'handoff';
    }

    // 第 1 幕星系全景柔和展示开普勒轨道参考线，俯冲至巨构时收起保持画面纯净
    if (this.orbitGuideGroup) {
      this.orbitGuideGroup.visible = t < 3.6;
    }

    // 玩家三叶准晶星舰在镜头俯冲至进港航道时（t >= 6.4s）优雅破界而出并滑行至追尾落位点
    if (t < 6.4) {
      u._shipEmergeCurve.getPoint(0, this.shipPos);
      this.shipYaw = baseYaw;
      this.shipPitch = basePitch;
      this.shipRoll = 0;
    } else {
      const shipK = smooth(6.4, u.dur, t);
      u._shipEmergeCurve.getPoint(shipK, this.shipPos);
      u._shipEmergeCurve.getTangent(Math.min(0.998, shipK), u._tmpTan).normalize();
      const tanYaw = Math.atan2(-u._tmpTan.x, -u._tmpTan.z);
      const tanPitch = Math.asin(THREE.MathUtils.clamp(u._tmpTan.y, -0.5, 0.5));
      const settleK = smooth(9.6, u.dur, t);
      this.shipYaw = THREE.MathUtils.lerp(tanYaw, baseYaw, settleK);
      this.shipPitch = THREE.MathUtils.lerp(tanPitch, basePitch, settleK);
      this.shipRoll = -0.12 * Math.sin(shipK * Math.PI) * (1 - settleK);
    }

    u.stage = nextStage;
    this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.flightAttitude.setFromEuler(this.flightEuler);
    this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude);

    if (snapCam) {
      this.camera.position.copy(camGoalPos);
      this._camLookTarget.copy(camGoalLook);
      this.camera.lookAt(this._camLookTarget);
      this.shipGroup.position.copy(this.shipPos);
      this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    }
    if (t >= u.dur) {
      u.active = false;
      u.stage = null;
      if (this.orbitGuideGroup) this.orbitGuideGroup.visible = this.cameraMode === 'system';
      this.shipYaw = baseYaw;
      this.shipPitch = basePitch;
      this.shipRoll = 0;
      this.chaseLookYaw = 0;
      this.chaseLookPitch = 0;
      this.onStateChange?.(this.getStatus());
    } else if (prevStage !== nextStage && !snapCam) {
      this.onStateChange?.(this.getStatus());
    }
    return { camGoalPos, camGoalLook };
  }

  // One owner for the ship/camera during a scripted port approach. Use
  // this same gate in the bridge UI and at the action boundary.
  #isHomeportFlightBusy() {
    return Boolean(this.intraWarp || this.ringRailTour?.active || this.ringDive?.active
      || this.wonderDive?.active || this.diveState?.active || this.voyagerTour?.isActive());
  }

  canPrepareHomeportArrival() {
    return this.currentSystemId === HOMEPORT_SYSTEM && this.warpState === 'idle'
      && Boolean(this.homeportRingRoot && this.colonyStationGroup)
      && !this.carrierAtBerth && !this.dockedAtPort && !this.homeportArrival && !this.#isHomeportFlightBusy();
  }

  // The preview starts at a marked rehearsal position. Once started
  // every frame, including the held docking pose, uses the same path.
  prepareHomeportArrival() {
    if (!this.canPrepareHomeportArrival()) return false;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.undockState.stage = null;
    this.colonyView = null;
    this.dockedAtPort = false;
    this.setCameraMode('chase');
    this.shipCloseInspect = false;
    this.lockedWonderId = null;
    this.orbitalController.disengage();
    this.#syncFlightStateAfterScriptedPose();
    this.homeportArrival = { curve: createHomeportApproach(), t: 0, started: false,
      worldEye: new THREE.Vector3(), worldAim: new THREE.Vector3(), worldUp: new THREE.Vector3(),
      worldForward: new THREE.Vector3() };
    this._prevShipRingY = null;
    this.#sampleHomeportArrival(0);
    this.camera.position.copy(this.homeportArrival.worldEye);
    this.camera.up.copy(this.homeportArrival.worldUp);
    this._camLookTarget.copy(this.homeportArrival.worldAim);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  launchHomeportArrival() {
    const state = this.homeportArrival;
    if (!state || this.#isHomeportFlightBusy() || this.homeportCityFailed || this.carrierPending || !this.cityStats || state.started) return false;
    state.started = true;
    this.onStateChange?.(this.getStatus());
    return true;
  }


  // A berth lock comes from togglePortDock, never from camera proximity.
  // The carrier, drydock shuttle and twin-arc freight port are distinct.
  canDisembark() {
    if (!this.dockedAtPort || this.dockedPortId !== 'homeport' || this.carrierAtBerth
      || this.currentSystemId !== HOMEPORT_SYSTEM || this.homeportArrival?.visit
      || this.warpState !== 'idle' || this.undockState?.active || this.#isHomeportFlightBusy()
      || !this.homeportRingRoot || !this.colonyStationGroup || this.carrierPending
      || this.homeportCityFailed || !this.cityStats || this.sessionSuspended
      || !['chase', 'cruise', 'bridge', 'flyby'].includes(this.cameraMode)) return false;
    return this.shipPos.distanceToSquared(this.getServiceBerth()) < .01 && this.flightSpeed < .001;
  }

  disembarkHomeport(reduced = false) {
    if (!this.canDisembark()) return false;
    releaseDormantHomeportAurora(this);
    const activeLedger=this.archiveStore?.ledger;
    const visit = createHomeportVisit(reduced,activeLedger?.storage ? createBrowserRainArchive(activeLedger) : null);
    // Own the existing arrival lock, even for pilots who docked manually.
    // Do not synthesise another approach, replay the lock or move the ship.
    const route = this.homeportArrival ?? {
      direct: true, started: true, t: ARRIVAL_SECONDS, distance: 0,
      worldEye: new THREE.Vector3(), worldAim: new THREE.Vector3(), worldUp: new THREE.Vector3(),
    };
    route.savedView = {
      position: this.camera.position.clone(), up: this.camera.up.clone(), aim: this._camLookTarget.clone(),
      orientation: this.camera.quaternion.clone(), fov: this.camera.fov, near: this.camera.near,
    };
    route.visit = visit;
    this.homeportArrival = route;
    this.flightController?.disengageApproach?.();
    this.orbitalController.disengage();
    this.clearSteeringRates?.();
    this.#sampleHomeportArrival(0);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  reboardHomeport() {
    const route = this.homeportArrival;
    const deck = route?.visit?.read();
    if (!deck?.atGate || deck.guide || deck.rail.aboard || !this.dockedAtPort) return false;
    const view = route.savedView;
    route.visit.dispose();
    delete route.visit;
    delete route.savedView;
    if (route.direct) this.homeportArrival = null;
    else this.#sampleHomeportArrival(0);
    this.camera.position.copy(view.position);
    this.camera.up.copy(view.up);
    this.camera.quaternion.copy(view.orientation);
    this._camLookTarget.copy(view.aim);
    this.camera.fov = view.fov;
    this.camera.near = view.near;
    this.camera.updateProjectionMatrix();
    this.onStateChange?.(this.getStatus());
    return true;
  }

  stopHomeportArrival() {
    if (!this.homeportArrival || this.homeportArrival.visit) return false;
    releaseDormantHomeportAurora(this);
    this.homeportArrival = null;
    this.#syncFlightStateAfterScriptedPose();
    this.#beginDiveExitTransition(1.1);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  #sampleHomeportArrival(rawDt) {
    const state = this.homeportArrival;
    if (state.visit) {
      this.homeportRingRoot.updateWorldMatrix(true, false);
      state.visit.pose(rawDt, this.camera.aspect, this.homeportRingRoot.matrixWorld, state);
      return;
    }
    if (state.started) state.t = Math.min(ARRIVAL_SECONDS, state.t + Math.min(.18, rawDt));
    const pose = state.curve.sample(state.t, this.camera.aspect);
    this.homeportRingRoot.updateWorldMatrix(true, false);
    const frame = this.homeportRingRoot.matrixWorld;
    const m3 = this._arrivalBasis ??= new THREE.Matrix3();
    m3.setFromMatrix4(frame);
    this.shipPos.copy(pose.point).applyMatrix4(frame);
    this.shipGroup.position.copy(this.shipPos);
    this.previousFlightPos.copy(this.shipPos);
    this.flightVelocity.copy(pose.velocity).applyMatrix3(m3);
    this.flightSpeed = this.flightVelocity.length();
    pointShip(this, state.worldForward.copy(pose.fwd).transformDirection(frame));
    state.worldEye.copy(pose.eye).applyMatrix4(frame);
    state.worldAim.copy(pose.aim).applyMatrix4(frame);
    state.worldUp.copy(pose.up).transformDirection(frame);
    state.fov = pose.fov;
    state.distance = pose.distance;
  }

  getHomeportArrival() {
    const route = this.homeportArrival;
    if (!route) return null;
    const phase = this.homeportCityFailed ? 'blocked'
      : this.carrierPending || !this.cityStats ? 'loading'
      : !route.started ? 'ready' : route.t < ARRIVAL_SECONDS ? 'approach'
      : this.dockedAtPort ? 'docked' : 'holding';
    return {
      phase, t: route.t, duration: ARRIVAL_SECONDS, stage: arrivalStage(route.t),
      distance: route.distance, visit: route.visit?.read() ?? null,
    };
  }

  #nearestPort() {
    if (this.currentSystemId !== HOMEPORT_SYSTEM || this.warpState !== 'idle'
      || !this.homeportRingRoot || !this.colonyStationGroup || this.undockState.active
      || this.#isHomeportFlightBusy()
      || (this.homeportArrival && this.homeportArrival.t < ARRIVAL_SECONDS)) return null;
    const shuttle = Boolean(this.carrierAtBerth);
    let berth = this.getServiceBerth(shuttle);
    let port = 'homeport';
    const local = shuttle ? this.drydockBerth : this.arcBerth;
    if (local) {
      const point = local.clone().applyMatrix4(this.colonyStationGroup.matrixWorld);
      if (this.shipPos.distanceToSquared(point) < this.shipPos.distanceToSquared(berth)) {
        berth = point;
        if (!shuttle) port = 'twin-arc';
      }
    }
    const distance = this.shipPos.distanceTo(berth);
    const radius = shuttle ? 4.5 : port === 'twin-arc' ? 8 : 18;
    const maxSpeed = shuttle ? 2.5 : 6;
    return { berth, port, distance, radius, maxSpeed };
  }

  togglePortDock() {
    if (this.homeportArrival?.visit) return '请先返回 A03 舰门登舰';
    if (this.dockedAtPort) {
      this.dockedAtPort = false;
      this.dockedPortId = null;
      this.stopHomeportArrival();
      return '已释放对接锁';
    }
    const approach = this.#nearestPort();
    if (!approach) return '';
    const { berth, port, radius, maxSpeed, distance } = approach;
    if (distance > radius || this.flightSpeed > maxSpeed) {
      return `对接需距泊位 ${radius} 单位以内、速度低于 ${maxSpeed}。当前距离 ${distance.toFixed(1)}`;
    }
    this.setImpulse(0);
    this.flightVelocity.set(0, 0, 0);
    this.shipPos.copy(berth);
    this.flightRemainder = 0;
    this.flightRenderOffset.set(0, 0, 0);
    this.flightSpeed = 0;
    this.dockedAtPort = true;
    this.dockedPortId = this.carrierAtBerth ? null : port;
    releaseDormantHomeportAurora(this);
    const result = !this.carrierAtBerth && this.archiveStore.serviceDock(port);
    if (!result) return '对接锁定 · [H] 释放';
    const message = result.delivery === 'loaded'
      ? `第 ${result.completedCount + 1} 单补给箱已装船，离泊后选择「飞船入港」送达母港`
      : `母港已签收第 ${result.completedCount} 单 · +${result.reward} 信用点 · 可回双弧港再接单`;
    return message + (result.saved ? '' : ' · 仅本次会话有效');
  }

  getServiceBerth(shuttle = false) {
    if (this.homeportRingRoot) {
      this.homeportRingRoot.updateWorldMatrix(true, false);
      const localBerth = new THREE.Vector3(...HOMEPORT_BERTH);
      if (shuttle) localBerth.x = 1386.8;
      return localBerth.applyMatrix4(this.homeportRingRoot.matrixWorld);
    }
    const axis = new THREE.Vector3(0.38, 0.16, -0.91).normalize();
    const berth = new THREE.Vector3(-2150, 140, -320).addScaledVector(axis, -21.05);
    this.colonyStationGroup.updateWorldMatrix(true, false);
    return berth.applyMatrix4(this.colonyStationGroup.matrixWorld);
  }

  getPortApproachTelemetry() {
    const approach = this.#nearestPort();
    if (!approach) return null;
    const { distance, port, radius, maxSpeed } = approach;
    if (!this.dockedAtPort && distance > (port === 'twin-arc' ? 38 : 260)) return null;
    return {
      port, dist: Number(distance.toFixed(1)), speed: Number(this.flightSpeed.toFixed(1)),
      radius, maxSpeed, inRange: distance <= radius, speedOk: this.flightSpeed <= maxSpeed,
      docked: this.dockedAtPort,
    };
  }

  toggleLandingShuttle() {
    if (this.dockedAtPort) return '请先释放对接锁';
    if (this.currentSystemId !== 'imperial-core' || this.warpState !== 'idle' || !this.carrierModel) {
      return '登陆艇可在帝国核心的主舰上放飞';
    }
    if (this.carrierAtBerth) {
      const distance = this.shipPos.distanceTo(this.carrierAtBerth.position);
      if (distance > 14 || this.flightSpeed > 2) return `回收需距主舰 14 单位以内、速度低于 2。距离 ${distance.toFixed(1)}`;
      this.shipPos.copy(this.carrierAtBerth.position);
      this.shipYaw = this.carrierAtBerth.rotation.y;
      this.shipPitch = this.carrierAtBerth.rotation.x;
      this.shipRoll = this.carrierAtBerth.rotation.z;
      this.scene.remove(this.carrierAtBerth);
      this.carrierAtBerth = null;
      this.setShuttleGuides(false);
      this.landingShuttle.visible = false;
      this.carrierModel.visible = true;
      this.setCameraMode('cruise', { rig: { yaw: 0.14, pitch: 0.12, dist: 12, side: 1.5 } });
      this.flightVelocity.set(0, 0, 0);
      this.flightSpeed = 0;
      this.setImpulse(0);
      return '登陆艇已回收 · 主舰接管';
    }
    if (this.flightSpeed > 2 || this.impulseLevel > 0) return '先刹停主舰，再放飞登陆艇';
    this.beginManualFlight();
    if (this.shieldActive) this.toggleShield();
    const parked = new THREE.Group();
    parked.position.copy(this.shipPos);
    parked.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    parked.scale.setScalar(this.shipScale);
    parked.add(this.carrierModel.clone(true));
    this.scene.add(parked);
    this.carrierAtBerth = parked;
    this.carrierModel.visible = false;
    if (!this.landingShuttle) this.createLandingShuttle();
    this.landingShuttle.visible = true;
    this.setShuttleGuides(true);
    this.flightVelocity.set(0, 0, 0);
    this.shipPos.add(new THREE.Vector3(0, -1.6, -4.0).applyQuaternion(parked.quaternion));
    this.setCameraMode('cruise', { rig: { yaw: 0.10, pitch: 0.10, dist: 6.0, side: 0.66 } });
    this.onStateChange?.(this.getStatus());
    return '登陆艇已放飞 · 航道右侧金标泊位 [H] 对接 · 靠近主舰 [L] 回收';
  }

  setShuttleGuides(visible) {
    for (const object of this.portComplex?.children ?? []) {
      if (object.userData.shuttleGuide) object.visible = visible;
    }
  }

  createLandingShuttle() {
    const shuttle = new THREE.Group();
    const fallback = createShuttleFallback();
    shuttle.add(fallback);
    this.landingShuttle = shuttle;
    this.shipGroup.add(shuttle);
    if (this.shuttleUrl) getSharedGLTFLoader().load(this.shuttleUrl, ({ scene: detail }) => {
      const info = finishServiceModel(detail);
      const bounds = new THREE.Box3().setFromObject(detail);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(maxDim) || maxDim <= 0) return;
      const scale = 2.45 / maxDim;
      detail.scale.multiplyScalar(scale);
      detail.position.addScaledVector(center, -scale);
      shuttle.clear();
      shuttle.add(detail);
      shuttle.userData.detailed = true;

      // 为白玉水滴登陆梭独立旋转外环添加优雅自转动画
      const outerRing = detail.getObjectByName('Shuttle_OuterRing');
      if (outerRing) {
        let phase = 0;
        this.animatedObjects.push({
          update(dt) {
            phase += dt;
            outerRing.rotation.y += dt * 0.95;
            outerRing.rotation.x = Math.sin(phase * 1.1) * 0.09;
          },
        });
      }
      this.celestialAssetReport.elysanthemShuttle = {
        loaded: true,
        meshes: info.meshCount,
        materials: info.materials,
        hasOuterRing: Boolean(outerRing),
      };

      // The two wings share a geometry, the body has its own finish.
      for (const geometry of new Set(fallback.children.map(m => m.geometry))) geometry.dispose();
      for (const material of new Set(fallback.children.map(m => m.material))) material.dispose();
    }, undefined, () => {
      // Keep the procedural shuttle available when a GLB cannot be loaded.
    });
  }

  clearSteeringRates() {
    this.keyboardYawRate = 0;
    this.keyboardPitchRate = 0;
    this.keyboardRollRate = 0;
    this.flightController?.clearSteeringRates();
  }

  canSteerShip() {
    return this.warpState === 'idle' && !this.intraWarp?.active && !this.homeportArrival
      && !this.shipCloseInspect && !this.telescopeTarget && !this.undockState?.active
      && !this.ringDive?.active && !this.wonderDive?.active && !this.diveState?.active
      && !this.ringRailTour?.active && !this.voyagerTour?.isActive()
      && this.orbitalController.state === ORBITAL_STATES.FREE
      && ['chase', 'cruise', 'bridge', 'flyby'].includes(this.cameraMode);
  }

  canFrameFlight() {
    return this.cameraMode==='chase' && !this._diveExitTransition?.active && !this.carrierAtBerth
      && !this.dockedAtPort && !this.focusMode && !this.flightController?.autopilot.active
      && (!this.skyPass || this.skyPass.free) && this.canSteerShip();
  }

  steerShip(dx, dy, fine = false) {
    if (!this.canSteerShip()) return false;
    this.helmOverride=.7;
    this.beginManualFlight();
    // Keep pointer displacement independent of the number of pointermove events.
    // Clearing all rates here also erased the bank from the previous event.
    this.flightController.yawRate = 0;
    this.flightController.pitchRate = 0;
    const att = { yaw: this.shipYaw, pitch: this.shipPitch };
    const gain = THREE.MathUtils.clamp(3.6 / this.canvas.clientHeight, 0.0035, 0.007);
    this.flightController.applyPointerSteer(dx, dy, att, gain * (fine ? 0.36 : 1));
    this.shipYaw = att.yaw;
    this.shipPitch = att.pitch;
    this._chaseLookIdle = 2;
    this.ringEntryManualHold = 5.5;
    return true;
  }

  /**
   * 启动全星系目标自动对齐与平滑巡航飞近（Autopilot / Approach Assist）。
   * 支持在外部巡航视角（cruise）与内部全景控制视角（bridge）下无缝运行。
   * @param {string} [wonderId] 若省略，自动选取当前锁定目标或最近的下一个奇观
   */
  approachWonder(wonderId = null) {
    if (this.homeportArrival?.visit) return null;
    if (this.warpState !== 'idle' || !this.wonderMeshes.length) return null;
    let item = wonderId ? this.wonderMeshes.find((w) => w.spec.id === wonderId) : null;
    if (!item && this.lockedWonderId) {
      item = this.wonderMeshes.find((w) => w.spec.id === this.lockedWonderId);
    }
    if (!item) {
      // 选取视野前方或距离适中的下一个星系奇观
      let best = null;
      let bestScore = Infinity;
      const wp = new THREE.Vector3();
      for (const w of this.wonderMeshes) {
        w.mesh.getWorldPosition(wp);
        const d = wp.distanceTo(this.shipPos);
        if (d < 28) continue;
        if (d < bestScore) {
          bestScore = d;
          best = w;
        }
      }
      item = best ?? this.wonderMeshes[0];
    }
    if (!item) return null;
    const wp = new THREE.Vector3();
    item.mesh.getWorldPosition(wp);
    const r = item.spec.radius || 18;
    const standOff = item.spec.isStation
      ? (item.spec.isOutpost ? 24 : 44)
      : (item.spec.isElysanthem ? 92 : Math.max(16, r * 1.48 + 8));

    this.dockedAtPort = false;
    this.colonyView = null;
    this.diveState = null;
    this.undockState.active = false;
    if (this.ringDive?.active) this.ringDive.active = false;
    if (this.telescopeTarget) this.exitTelescope();
    if (!['chase', 'cruise', 'bridge', 'flyby'].includes(this.cameraMode)) this.setCameraMode('chase');

    this.lockedWonderId = item.spec.id;
    this.flightController.engageApproach({
      id: item.spec.id,
      name: item.spec.name,
      position: { x: wp.x, y: wp.y, z: wp.z },
      radius: r,
      standOff,
    });
    this.onStateChange?.(this.getStatus());
    return { id: item.spec.id, name: item.spec.name, standOff };
  }

  stopApproach() {
    const stopped = Boolean(this.flightController?.disengageApproach());
    if (stopped) this.onStateChange?.(this.getStatus());
    return stopped;
  }

  getFlightTelemetry() {
    return this.flightController?.getTelemetry() ?? null;
  }

  #disposePlanetAtmospheres() {
    for (const d of this.planetAtmoDisposables || []) {
      d?.dispose?.();
    }
    this.planetAtmoDisposables = [];
    this.planetAtmoUpdaters = [];
  }

  #syncOrbitalBodies(spec, starPos) {
    const bodies = [];
    const seen = new Set();
    const wp = new THREE.Vector3();

    for (const item of this.wonderMeshes) {
      const s = item.spec;
      if (!s || s.isAsteroidBelt || s.isComet || seen.has(s.id)) continue;
      seen.add(s.id);
      item.mesh.getWorldPosition(wp);
      const effScale = item.mesh.scale?.x ?? 1;
      const effRadius = Math.max(4, (s.radius || 14) * effScale);
      bodies.push({
        id: s.id,
        name: s.name || s.id,
        pos: { x: wp.x, y: wp.y, z: wp.z },
        radius: effRadius,
        planetType: s.planetType || null,
        isBlackHole: Boolean(s.isBlackHole || spec.isBlackHole && s.id === 'bh-core'),
        isStarAnchor: Boolean(s.isStarAnchor || s.isDysonAnchor),
        isPulsar: Boolean(s.isPulsar),
        isStation: Boolean(s.isStation),
        isElysanthem: Boolean(s.isElysanthem),
        mesh: item.mesh,
      });
    }

    // 确保中心主恒星/黑洞在重力井列表中
    if (!bodies.some((b) => b.isStarAnchor || b.isBlackHole)) {
      bodies.unshift({
        id: `${spec.id}-star`,
        name: spec.name,
        pos: { x: starPos.x, y: starPos.y, z: starPos.z },
        radius: spec.starRadius || 54,
        isStarAnchor: !spec.isBlackHole,
        isBlackHole: Boolean(spec.isBlackHole),
      });
    }

    this.orbitalController.setBodies(bodies);
    this.spacetimeGrid.configureSystem(bodies, starPos);
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
  }

  #findNearestOrbitBody(preferNonHost = false) {
    const bodies = this.orbitalController?.bodies || [];
    if (!bodies.length) return null;
    const hostId = this.orbitalController.hostBody?.id;
    let best = null;
    let bestScore = Infinity;
    for (const b of bodies) {
      if (preferNonHost && b.id === hostId) continue;
      if (!b.planetType && !b.isBlackHole && !b.isStarAnchor && !b.isElysanthem && !b.isStation) continue;
      const d = Math.hypot(this.shipPos.x - b.pos.x, this.shipPos.y - b.pos.y, this.shipPos.z - b.pos.z) - b.radius;
      const bias = b.planetType ? 0.65 : 1.0;
      const score = Math.max(1, d) * bias;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best || bodies[0];
  }

  enterOrbit(bodyId = null, options = {}) {
    if (this.homeportArrival?.visit) return null;
    if (this.warpState !== 'idle') return null;
    const target = bodyId
      ? (this.orbitalController.bodies.find((b) => b.id === bodyId) || this.#findNearestOrbitBody(false))
      : this.#findNearestOrbitBody(false);
    if (!target) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    if (this.ringDive) this.ringDive.active = false;
    this.wonderDive.active = false;
    this.ringEntryAssist = false;
    this.ringEntryBlend = 0;
    this.flightController?.disengageApproach();
    if (this.telescopeTarget) this.exitTelescope();
    if (!['cruise', 'bridge'].includes(this.cameraMode)) this.setCameraMode('cruise');

    const targetPos = new THREE.Vector3(target.pos.x, target.pos.y, target.pos.z);
    // 将默认入轨点置于行星晨昏线略偏夜侧 3/4 侧后方，使行星晨昏大气弧面与远方主星自然同框
    if (!options.preservePosition) {
      const starAnchor = this.primaryStarPos || this.sunKeyLight.position;
      const sunDir = starAnchor.clone().sub(targetPos).normalize();
      const upRef = new THREE.Vector3(0, 1, 0);
      const sideDir = new THREE.Vector3().crossVectors(sunDir, upRef);
      if (sideDir.lengthSq() < 1e-4) sideDir.set(1, 0, 0);
      sideDir.normalize();
      const preferredDir = sunDir.clone().multiplyScalar(0.10).addScaledVector(sideDir, 0.94).addScaledVector(upRef, 0.32).normalize();
      const rInit = target.radius * (options.altitudeRatio ?? 1.28);
      this.shipPos.copy(targetPos).addScaledVector(preferredDir, rInit);
      this.camYawOffset = 0;
      this.camPitch = 0.06;
      this._snapOrbitCamFrames = 2;
    }

    const shipState = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipRoll,
    };
    const ok = this.orbitalController.enterParkingOrbit(target.id, shipState, {
      altitudeRatio: options.altitudeRatio ?? 1.28,
      ...options,
    });
    if (!ok) return null;
    this.shipYaw = shipState.yaw;
    this.shipPitch = shipState.pitch;
    this.shipRoll = shipState.roll;
    this.shipGroup.position.copy(this.shipPos);
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.lockedWonderId = target.id;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry(shipState);
    this.onOrbitalEvent?.({ type: 'enter-orbit', body: target, telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  launchFromPlanet(bodyId = null) {
    if (this.homeportArrival?.visit) return null;
    if (this.warpState !== 'idle') return null;
    const target = bodyId
      ? (this.orbitalController.bodies.find((b) => b.id === bodyId) || this.#findNearestOrbitBody(false))
      : this.#findNearestOrbitBody(false);
    if (!target) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    if (this.ringDive) this.ringDive.active = false;
    this.wonderDive.active = false;
    this.ringEntryAssist = false;
    this.ringEntryBlend = 0;
    this.flightController?.disengageApproach();
    if (!['cruise', 'bridge'].includes(this.cameraMode)) this.setCameraMode('cruise');

    const shipState = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipRoll,
    };
    const ok = this.orbitalController.launchFromPlanet(target.id, shipState);
    if (!ok) return null;
    this.shipYaw = shipState.yaw;
    this.shipPitch = shipState.pitch;
    this.shipRoll = shipState.roll;
    this.lockedWonderId = target.id;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry(shipState);
    this.onOrbitalEvent?.({ type: 'launch', body: target, telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  startEscapeBurn(targetId = null) {
    if (this.homeportArrival?.visit) return null;
    if (this.warpState !== 'idle') return null;
    const shipState = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipRoll,
    };
    if (this.orbitalController.state === ORBITAL_STATES.FREE) {
      this.enterOrbit(null);
    }
    const target = targetId
      ? this.orbitalController.bodies.find((b) => b.id === targetId)
      : this.#findNearestOrbitBody(true);
    if (!target) return null;

    const ok = this.orbitalController.startEscapeBurn(target.id, shipState);
    if (!ok) return null;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry(shipState);
    this.onOrbitalEvent?.({ type: 'escape-burn', body: target, telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  triggerGravitySlingshot() {
    if (this.homeportArrival?.visit) return null;
    if (this.warpState !== 'idle') return null;
    const ok = this.orbitalController.triggerGravitySlingshot();
    if (!ok) return null;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
    this.onOrbitalEvent?.({ type: 'slingshot', telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  triggerMetricSurf() {
    if (this.homeportArrival?.visit) return null;
    if (this.warpState !== 'idle') return null;
    const ok = this.orbitalController.triggerMetricSurf();
    if (!ok) return null;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
    this.onOrbitalEvent?.({ type: 'metric-surf', telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  disengageOrbit() {
    if (this.orbitalController.state === ORBITAL_STATES.FREE) return false;
    this.orbitalController.disengage();
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
    this.onOrbitalEvent?.({ type: 'disengage', telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return true;
  }

  setSpacetimeGridMode(mode) {
    this.spacetimeGrid.setVisibilityMode(mode);
    this.onStateChange?.(this.getStatus());
    return this.spacetimeGrid.visibilityMode;
  }

  cycleSpacetimeGridMode() {
    const order = ['off', 'on', 'auto'];
    const idx = order.indexOf(this.spacetimeGrid.visibilityMode);
    return this.setSpacetimeGridMode(order[(idx + 1) % order.length]);
  }

  getOrbitalTelemetry() {
    return this.lastOrbitalTelemetry || this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
  }

  getBridgeMetrics() {
    return this.interiorBridge?.getMetrics() ?? null;
  }

  endFlypast() {
    this.flypast?.dispose();
    this.flypast=null;
    this.manualArrival=false;
    this.helmOverride=0;
  }

  beginManualFlight() {
    if (this.homeportArrival?.visit) return false;
    const intro = this.sysIntro;
    if (intro.active && intro.pilot?.ready && this.cameraMode==='system') {
      const pilot = intro.pilot;
      this.shipPos.copy(pilot.position);
      this.previousFlightPos.copy(this.shipPos);
      this.flightRenderOffset.set(0,0,0);
      this.flightRemainder=0;
      this.flightAttitude.copy(pilot.attitude);
      this.flightEuler.setFromQuaternion(pilot.attitude,'YXZ');
      this.shipYaw=this.flightEuler.y;
      this.shipPitch=this.flightEuler.x;
      this.shipManualRoll=this.shipRoll=this.flightEuler.z;
      this.shipForward.set(0,0,-1).applyQuaternion(pilot.attitude);
      this.flightVelocity.copy(pilot.velocity);
      this.manualArrival=true;
      // Match the cut to a forward coast rather than inheriting the orbit
      // camera's lateral velocity. A brake input still wins on this frame.
      this.flightVelocity.lerp(this.shipForward.clone().multiplyScalar(13),.72);
      this.flightSpeed=this.flightVelocity.length();
      this.arrivalBodyId=this.lockedWonderId=intro.shot?.subject ?? null;
      intro.active=false;
      intro.pilot=null;
      const range=this.camera.position.distanceTo(this.shipPos);
      this.#beginDiveExitTransition(.58 + .75*THREE.MathUtils.smoothstep(range,28,480));
      this._diveExitTransition.startUp.set(0,1,0).applyQuaternion(this.camera.quaternion);
      this._diveExitTransition.followShip=this.shipPos.clone();
      this.setCameraMode('chase',{dist:Math.min(17,range)});
    }
    if (this.wonderDive?.active && this.wonderDive.journey) this.stopWonderDive();
    this.stopHomeportArrival();
    this.dockedAtPort = false;
    if (this.ringDive?.active) this.ringDive.active = false;
    if (this.wonderDive?.active) this.wonderDive.active = false;
    this.flightController?.disengageApproach();
    this.handoffManualOrbit();
    this.diveState = null;
    if (this.skyPass) this.skyPass.assist = false;
    // Preserve only the local reference frame, never the autopilot. A
    // moving planet must not slide out from under a pilot taking the helm.
    const localId = this.arrivalBodyId ?? this.wonderDive?.journey?.id;
    const nearby = localId && this.lockedWonderId === localId &&
      this.wonderMeshes.find(w=>w.spec.id===localId);
    const inRange = nearby && this.shipPos.distanceTo(nearby.mesh.position) < Math.max(320,nearby.spec.radius*7);
    this.lockedWonderId = this.skyPass?.id ?? (inRange ? localId : null);
    if (this.lockedWonderId!==this.arrivalBodyId) this.arrivalBodyId=null;
    if (this.telescopeTarget) this.exitTelescope();
    if (!['chase', 'cruise', 'bridge', 'flyby'].includes(this.cameraMode)) this.setCameraMode('chase');
  }

  handoffManualOrbit() {
    this.colonyShotOverride = null;
    if (this.colonyView) {
      // Keep the current camera position as the smoothing origin on handoff.
      const offset = this.camera.position.clone().sub(this.shipPos);
      this.camYawOffset = Math.atan2(offset.x, offset.z) - this.shipYaw;
      this.camPitch = Math.atan2(offset.y - 1.65, Math.hypot(offset.x, offset.z));
      this.camDist = Math.min(42, offset.length());
    }
    this.colonyView = null;
    if (this.undockState?.active) {
      this.undockState.active = false;
      this.undockState.stage = null;
      const dx = this.camera.position.x - this.shipPos.x;
      const dy = this.camera.position.y - (this.shipPos.y + 1.6);
      const dz = this.camera.position.z - this.shipPos.z;
      const dist = Math.max(8, Math.hypot(dx, dy, dz));
      this.camYawOffset = Math.atan2(dx, dz) - this.shipYaw;
      this.camPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dy / dist, -0.95, 0.95)), -0.35, 0.85);
      this.camDist = Math.min(34, dist);
    }
    if (this.cameraMode === 'flyby' && !this.flybyManual) {
      const dx = this.camera.position.x - this.shipPos.x;
      const dy = this.camera.position.y - (this.shipPos.y + 1.6);
      const dz = this.camera.position.z - this.shipPos.z;
      const dist = Math.max(4, Math.hypot(dx, dy, dz));
      const totalYaw = Math.atan2(dx, dz);
      this.camYawOffset = totalYaw - this.shipYaw;
      this.camPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dy / dist, -0.95, 0.95)), -0.35, 0.85);
      this.camDist = dist;
      this.flybyManual = true;
    }
  }

  setQualityMode(mode) {
    this.qualityMode = mode === 'perf' ? 'perf' : 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualityMode === 'perf' ? 1.0 : 1.5));
    this.resize();
    this.onStateChange?.(this.getStatus());
    return this.qualityMode;
  }

  toggleQualityMode() {
    return this.setQualityMode(this.qualityMode === 'high' ? 'perf' : 'high');
  }

  #updateRingSurfaceLod(elapsed = 0) {
    if (this.currentSystemId !== 'imperial-core' || !this.homeportRingRoot || !this.systemGroup.visible) return;
    this.homeportRingRoot.updateMatrixWorld(true);
    const invMat = this._tmpRingInvMat || (this._tmpRingInvMat = new THREE.Matrix4());
    invMat.copy(this.homeportRingRoot.matrixWorld).invert();
    const camInRing = (this._tmpCamInRing || (this._tmpCamInRing = new THREE.Vector3()))
      .copy(this.camera.position)
      .applyMatrix4(invMat);
    const rCam = Math.hypot(camInRing.x, camInRing.z);
    const dRad = Math.abs(rCam - 1390.0);
    const dAx = Math.max(0, Math.abs(camInRing.y) - 140.0);
    const camDistToRingSurface = Math.hypot(dRad, dAx);

    if (this.harmonicInnerWall) {
      this.harmonicInnerWall.update(elapsed, camDistToRingSurface);
    }
    const lodRes = this.cityStats?.updateLod?.(camDistToRingSurface) ?? null;

    // 低空微气候丝绸薄云带按视距平滑衰减（d <= 850 完整显现，850..1400 渐隐，d > 1400 彻底隐藏）
    const cloudAlphaFactor = camDistToRingSurface >= 1400
      ? 0.0
      : (camDistToRingSurface <= 850 ? 1.0 : (1400 - camDistToRingSurface) / 550.0);
    const cloudsVisible = cloudAlphaFactor > 0.005;
    if (this.ringLowCloudMesh && this.ringLowCloudUniforms) {
      this.ringLowCloudMesh.visible = cloudsVisible;
      this.ringLowCloudUniforms.uTime.value = elapsed;
      this.ringLowCloudUniforms.uLodAlpha.value = cloudAlphaFactor;
    }

    // 环中心悬空同轴蓝色轴承环按视距平滑衰减（d > 900 渐隐，d > 1400 彻底隐藏，消除极远景悬浮机械蓝线）
    const bearingAlphaFactor = camDistToRingSurface >= 1400
      ? 0.0
      : (camDistToRingSurface <= 900 ? 1.0 : (1400 - camDistToRingSurface) / 500.0);
    const bearingVisible = bearingAlphaFactor > 0.005;
    for (let bi = 0; bi < this.ringBearingMeshes.length; bi += 1) {
      const bm = this.ringBearingMeshes[bi];
      bm.mesh.visible = bearingVisible;
      if (bearingVisible) {
        bm.mat.opacity = bm.baseOpacity * bearingAlphaFactor;
      }
    }
    this.ringLodState = {
      tier: lodRes?.tier ?? (camDistToRingSurface > 780 ? 'macro' : (camDistToRingSurface > 210 ? 'meso' : 'micro')),
      camDist: Number(camDistToRingSurface.toFixed(1)),
      mesoVisible: lodRes?.mesoVisible ?? (camDistToRingSurface <= 780),
      microVisible: lodRes?.microVisible ?? (camDistToRingSurface <= 210),
      bearingVisible,
      bearingOpacity: Number((0.24 * bearingAlphaFactor).toFixed(3)),
      cloudsVisible,
      cloudAlpha: Number(cloudAlphaFactor.toFixed(3)),
    };
  }

  getStatus() {
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    return {
      systemId: sys.id,
      systemName: sys.name,
      arrivalProgress: this.sysIntro.active && this.sysIntro.pilot ? this.sysIntro.t / this.sysIntro.dur : null,
      spectral: sys.spectral,
      skyPass: this.skyPass?.free ? null : this.skyPass?.status(this.shipPos) ?? null,
      freeDrift: driftStatus(this),
      skyEffect: this.skyLayer?.guidedDormant ? null : this.skyLayer?.item.spec.id ?? null,
      impulseLevel: this.impulseLevel,
      speed: Math.round(this.flightSpeed * 10) / 10,
      dockedAtPort: this.dockedAtPort,
      shuttleActive: Boolean(this.carrierAtBerth),
      shuttleDetailed: Boolean(this.landingShuttle?.userData.detailed),
      carrierDistance: this.carrierAtBerth ? Number(this.shipPos.distanceTo(this.carrierAtBerth.position).toFixed(1)) : null,
      attitude: { yaw: this.shipYaw, pitch: this.shipPitch, roll: this.shipRoll },
      warpState: this.warpState,
      warpProgress: this.warpState === 'charging' ? Math.min(1,this.warpTimer / 0.72)
        : this.warpState === 'streaking' ? Math.min(1,this.warpTimer / STREAK_SECONDS)
        : this.warpState === 'exit' ? Math.min(1,this.warpTimer / this.warpPath.brakeSeconds) : 0,
      intraWarp: this.intraWarp?.active ? {
        active: true,
        targetId: this.intraWarp.targetId,
        targetName: this.intraWarp.targetName,
        progress: Number((this.intraWarp.t / Math.max(0.1, this.intraWarp.dur)).toFixed(3)),
        remainingKm: Math.max(0, Math.round(this.shipPos.distanceTo(this.intraWarp.targetPos) * 10)),
      } : null,
      shieldActive: this.shieldActive,
      cameraMode: this.cameraMode,
      shipCloseInspect: Boolean(this.shipCloseInspect),
      closeInspectPreset: this.closeInspectPreset || 'ribbon',
      closeInspectDist: Number((this.closeInspectDist || 1.08).toFixed(2)),
      cameraNear: Number((this.camera?.near || 0.35).toFixed(3)),
      openingActive: Boolean(this.undockState?.active),
      openingStage: this.undockState?.active ? (this.undockState.stage || 'portal') : null,
      openingProgress: this.undockState?.dur ? Number(THREE.MathUtils.clamp(this.undockState.t / this.undockState.dur, 0, 1).toFixed(3)) : 0,
      scaleGateHint: this.scaleGateHint,
      ringRailTour: this.ringRailTour?.getState() ?? null,
      voyagerTour: this.voyagerTour?.getState() ?? null,
      warpCinema: this.getWarpCinemaState(),
      spaceportTrafficStats: this.spaceportTraffic?.stats ?? null,
      qualityMode: this.qualityMode,
      ringEntryAssist: this.ringEntryAssist,
      ringEntryBlend: Number(this.ringEntryBlend.toFixed(2)),
      ringEntryInAir: this.ringEntryInAir,
      ringDiveActive: Boolean(this.ringDive?.active),
      ringDiveMode: this.ringDive?.mode || 'high-to-low',
      ringDiveName: this.ringDive?.name || '天穹俯冲 2.0',
      ringDivePhase: Number((this.ringDive?.u || 0).toFixed(3)),
      ringDiveAltitudeKm: Math.max(0, Math.round((1390 - (this.ringDive?.r ?? 1390)) * 10)),
      ringDiveMetricLabel: (() => {
        const r = this.ringDive?.r ?? 1390;
        const y = this.ringDive?.y ?? 0;
        if (r >= 1390 || Math.abs(y) > 140) {
          const shieldDistKm = Math.round(Math.hypot(Math.max(0, r - 1390), Math.max(0, Math.abs(y) - 140)) * 10);
          return shieldDistKm < 30 ? '穿越端面护盾' : `距端面护盾 ${shieldDistKm} km`;
        }
        return `离地 ${Math.max(0, Math.round((1390 - r) * 10))} km`;
      })(),
      portApproach: this.getPortApproachTelemetry(),
      homeportArrival: this.getHomeportArrival(),
      homeportArrivalAvailable: this.canPrepareHomeportArrival(),
      canDisembark: this.canDisembark(),
      wonderDiveActive: Boolean(this.wonderDive?.active),
      wonderDiveMode: this.wonderDive?.mode || null,
      journeySubject: journeySubject(this.currentSystemId) ?? null,
      journeyProgress: this.wonderDive?.active && this.wonderDive.journey ? this.wonderDive.u : null,
      wonderDiveBodyId: this.wonderDive?.bodyId || null,
      wonderDiveName: this.wonderDive?.name || '',
      wonderDiveSubtitle: this.wonderDive?.subtitle || '',
      lockedWonderId: this.lockedWonderId || null,
      hasSystemDive: Boolean(getSystemDefaultDive(this.currentSystemId)),
      activeDiveActive: Boolean(this.ringDive?.active || this.wonderDive?.active),
      activeDiveName: this.wonderDive?.active ? this.wonderDive.name : (this.ringDive?.name || '天穹俯冲 2.0'),
      timeScale: this.timeScale,
      showDeepSpace: this.showDeepSpace,
      telescopeTargetId: this.telescopeTarget?.id ?? null,
      orbitCount: this.orbitBodies.length,
      discoveredCount: this.discoveredIds.size,
      archiveSummary: this.archiveStore?.getSummary() ?? { discoveredWonders: this.discoveredIds.size, resonatedBeacons: 0, totalBeacons: 5 },
      weaponMode: this.weaponMode,
      craterCount: this.craterCount,
      lastStrikeTarget: this.lastStrikeInfo?.targetName ?? null,
      flightTelemetry: this.flightController?.getTelemetry() ?? null,
      bridgeMetrics: this.interiorBridge?.getMetrics() ?? null,
      orbitalState: this.orbitalController?.state ?? ORBITAL_STATES.FREE,
      orbitalTelemetry: this.getOrbitalTelemetry(),
      spacetimeGridMode: this.spacetimeGrid?.visibilityMode ?? 'off',
      ringLodState: this.ringLodState,
      ringCitySummary: this.cityStats ? {
        buildings: this.cityStats.buildings,
        alpineRidges: this.cityStats.alpineRidges ?? 0,
        forestClusters: this.cityStats.forestClusters ?? 0,
        floatingSanctuaries: this.cityStats.floatingSanctuaries ?? 0,
        monolithSpires: this.cityStats.monolithSpires ?? 0,
        suspensionBridges: this.cityStats.suspensionBridges ?? 0,
        pastoralVillages: this.cityStats.pastoralVillages ?? 0,
        terracedFarms: this.cityStats.terracedFarms ?? 0,
        balconyResidences: this.cityStats.balconyResidences ?? 0,
        oceanCruisers: this.cityStats.oceanCruisers ?? 0,
        condensationTowers: this.cityStats.condensationTowers ?? 0,
        thermalFinArrays: this.cityStats.thermalFinArrays ?? 0,
        botanicalTerraces: this.cityStats.botanicalTerraces ?? 0,
        hydroCanalGates: this.cityStats.hydroCanalGates ?? 0,
        waterOverlapCount: this.cityStats.waterOverlapCount ?? 0,
      } : null,
      pos: { x: Number(this.shipPos.x.toFixed(1)), y: Number(this.shipPos.y.toFixed(1)), z: Number(this.shipPos.z.toFixed(1)) },
    };
  }

  resize() {
    if (this.sessionSuspended) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
  }

  #sampleFlightEnvironment() {
    const bodies = [];
    const wp = new THREE.Vector3();
    for (let i = 0; i < this.wonderMeshes.length; i += 1) {
      const item = this.wonderMeshes[i];
      if (!item?.mesh) continue;
      item.mesh.getWorldPosition(wp);
      const effScale = item.mesh.scale?.x ?? 1;
      bodies.push({
        name: item.spec?.name || item.spec?.id || null,
        landmark: !item.spec?.planetType,
        id: item.spec?.id,
        // Physics samples before the Kepler step. The lens uses the same
        // body's live position after the step, including parent motion.
        position: item.mesh.position,
        x: wp.x,
        y: wp.y,
        z: wp.z,
        radius: (item.spec?.radius || 14) * effScale,
      });
    }

    let homeportWallDist = null;
    let homeportLabel = null;
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot && this.systemGroup.visible) {
      this.homeportRingRoot.updateMatrixWorld(true);
      const invMat = this._tmpInvRingMat || (this._tmpInvRingMat = new THREE.Matrix4());
      invMat.copy(this.homeportRingRoot.matrixWorld).invert();
      const localShip = this._tmpLocalShip || (this._tmpLocalShip = new THREE.Vector3());
      localShip.copy(this.shipPos).applyMatrix4(invMat);
      const rShip = Math.hypot(localShip.x, localShip.z);
      const absY = Math.abs(localShip.y);
      if (rShip < 1450 && absY < 195) {
        homeportWallDist = Math.max(0, 1390 - rShip);
        homeportLabel = '28,000 × 2,800 km 巨环内壁';
      } else if (rShip < 1850 && absY < 420) {
        const dr = Math.max(0, rShip - 1400);
        const dy = Math.max(0, absY - 140);
        homeportWallDist = Math.hypot(dr, dy);
        homeportLabel = '28,000 × 2,800 km 巨环端面';
      }
    }
    this.lensBodies=bodies;
    return { bodies, homeportWallDist, homeportLabel };
  }

  advanceFlight(elapsed, input, { yaw, pitch, roll, forward, right, up, braking }) {
    // 若正在自动对齐飞近，动态同步目标天体最新公转坐标
    if (this.flightController.autopilot.active && this.flightController.autopilot.targetId) {
      const apItem = this.wonderMeshes.find((w) => w.spec.id === this.flightController.autopilot.targetId);
      if (apItem?.mesh) {
        const wp = new THREE.Vector3();
        apItem.mesh.getWorldPosition(wp);
        this.flightController.updateApproachTargetPosition({ x: wp.x, y: wp.y, z: wp.z });
      }
    }

    const env = this.#sampleFlightEnvironment();
    env.passage=this.manualArrival && !this.skyPass && !this.flightController.autopilot.active
      && !this.carrierAtBerth && !this.dockedAtPort;
    if (env.passage && this.arrivalBodyId) {
      const ref=env.bodies.find(b=>b.id===this.arrivalBodyId);
      if (!ref || this.shipPos.distanceTo(ref.position)>Math.max(320,7*ref.radius)) {
        if(this.lockedWonderId===this.arrivalBodyId)this.lockedWonderId=null;
        this.arrivalBodyId=null;
      }
    }
    const arrivalBody = this.arrivalBodyId && this.lockedWonderId===this.arrivalBodyId
      && !this.skyPass && !this.flightController.autopilot.active && !this.carrierAtBerth
      && env.bodies.find(b=>!b.landmark && b.id===this.arrivalBodyId);
    const state = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipManualRoll,
    };
    if(yaw || pitch || roll || right || up || braking || input.fine)this.helmOverride=.7;
    else this.helmOverride=Math.max(0,(this.helmOverride||0)-elapsed);
    if (arrivalBody && env.passage && !this.helmOverride && forward>0) {
      followLimb(state,this.shipForward,arrivalBody,elapsed);
    }
    const res = this.flightController.step(elapsed, state, {
      yaw,
      pitch,
      roll,
      forward,
      right,
      up,
      braking,
      fine: Boolean(input.fine),
      shuttleMode: Boolean(this.carrierAtBerth),
    }, env);

    if (arrivalBody) skimArrivalBody(this.shipPos,this.flightVelocity,arrivalBody,this.shipScale*3.27);
    this.shipYaw = state.yaw;
    this.shipPitch = state.pitch;
    this.shipManualRoll = state.roll;
    this.shipRoll = res.visualRoll;
    this.impulseLevel = this.flightController.impulseLevel;
    this.keyboardYawRate = this.flightController.yawRate;
    this.keyboardPitchRate = this.flightController.pitchRate;
    this.keyboardRollRate = this.flightController.rollRate;
    this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll);
    this.flightAttitude.setFromEuler(this.flightEuler);
    this.shipForward.set(res.forward.x, res.forward.y, res.forward.z);
    this.previousFlightPos.set(res.prevPosition.x, res.prevPosition.y, res.prevPosition.z);
    this.flightRenderOffset.copy(this.previousFlightPos).sub(this.shipPos).multiplyScalar(res.alpha);
    this.lastFlightResult = res;

    if (res.autopilotArrived) {
      this.onStateChange?.(this.getStatus());
    }
  }

  update(input = {}) {
    if (this._webglContextLost || drawHeldCloudFrame(this) || drawHeldPackFrame(this) || drawHeldArcFrame(this) || drawHeldWakeFrame(this) || drawHeldCometFrame(this) || drawHeldArrMoonFrame(this) || renderHeldVela(this)) return;
    // Looking at the large-scale map is a pause, not a new flight. Retain
    // the offset from a moving moon while the pilot is away from the helm.
    const surveying = this.skyPass && (input.pausePass || ['system','galaxy'].includes(this.cameraMode))
      && this.warpState === 'idle' && !this.intraWarp && !this.diveState?.active && !this.telescopeTarget;
    if (this.skyPass && ((!surveying && !this.canSteerShip()) || this.lockedWonderId !== this.skyPass.id ||
      this.flightController.autopilot.active)) endPass(this);
    const rawDt = this.clock.getDelta();
    this.flightRenderOffset.set(0, 0, 0);
    this.chaseStep.set(0, 0, 0);
    const inScriptedTour = Boolean(this.ringDive?.active || this.wonderDive?.active || this.ringRailTour?.active || this.intraWarp?.active || this.voyagerTour?.isActive());
    if (this.warpState !== 'idle' || this.diveState?.active || this.undockState?.active || this.dockedAtPort || inScriptedTour) {
      this.flightRemainder = 0;
    }
    const dt = Math.min(0.05, rawDt);
    // A shader compile on the destination's first frame should not consume the braking shot.
    const warpDt = Math.min(this.warpState === 'exit' ? 0.065 : 0.1, rawDt);

    let undockCam = null;
    if (this.warpState === 'idle') {
      // Keyboard/buttons are digital. The translation stick retains its fractional travel.
      const axis = (positive, negative) => (input[positive] || 0) - (input[negative] || 0);
      const yaw = axis('yawLeft', 'yawRight');
      const pitch = axis('pitchUp', 'pitchDown');
      const roll = axis('rollRight', 'rollLeft');
      const forward = axis('forward', 'back');
      const right = axis('right', 'left');
      const up = axis('up', 'down');
      if (yaw || pitch || roll || forward || right || up || input.brake) this.beginManualFlight();
      if (this.cameraMode === 'cruise' && (yaw || pitch || right || up)) this.ringEntryManualHold = 5.5;
      if (this.diveState?.active || this.undockState?.active || this.dockedAtPort) this.clearSteeringRates();
      const backDown = Boolean(input.back);
      if (!backDown) this.brakeUntilBackRelease = false;
      if (backDown && !this.backWasHeld && this.impulseLevel > 0 && !input.forward) {
        this.brakeUntilBackRelease = true;
        this.setImpulse(0);
      }
      if (input.brake && this.impulseLevel > 0) this.setImpulse(0);
      this.backWasHeld = backDown;
      const braking = input.brake || this.brakeUntilBackRelease;
      const inOrbitalMode = this.orbitalController.state !== ORBITAL_STATES.FREE
        && !this.ringDive?.active
        && !this.wonderDive?.active
        && !this.diveState?.active
        && !this.undockState?.active
        && !this.dockedAtPort;

      if (braking && inOrbitalMode) {
        this.disengageOrbit();
      }

      if (this.scaleGateHint && (performance.now() - this._scaleGateLastMs) > 1600) {
        this.#clearScaleGate(true);
      }
      if (this.homeportArrival) {
        this.flightRemainder = 0;
        this.#sampleHomeportArrival(rawDt);
      } else if (this.currentSystemId === 'imperial-core' && this.undockState?.active && (this.cameraMode === 'chase' || this.cameraMode === 'cruise')) {
        this.flightVelocity.set(0, 0, 0);
        undockCam = this.#applyUndockPose(dt, false);
      } else if (surveying && this.skyPass) {
        const pass = this.skyPass;
        pass.mapOffset ??= this.shipPos.clone().sub(pass.item.mesh.position);
        this.shipPos.copy(pass.item.mesh.position).add(pass.mapOffset);
        this.previousFlightPos.copy(this.shipPos);
        this.flightRemainder = 0;
      } else if (this.diveState?.active || this.dockedAtPort || inScriptedTour ||
                 (this.sysIntro.active && this.sysIntro.pilot)) {
        this.flightVelocity.set(0, 0, 0);
        this.flightSpeed = 0;
        this.flightRenderOffset.set(0, 0, 0);
      } else if (this.orbitalController.state !== ORBITAL_STATES.FREE && !this.ringDive?.active && !this.wonderDive?.active) {
        // 同步动态公转星体坐标至轨道力学引擎
        for (const b of this.orbitalController.bodies) {
          if (b.mesh) {
            b.pos.x = b.mesh.position.x;
            b.pos.y = b.mesh.position.y;
            b.pos.z = b.mesh.position.z;
          }
        }
        const shipState = {
          position: this.shipPos,
          velocity: this.flightVelocity,
          yaw: this.shipYaw,
          pitch: this.shipPitch,
          roll: this.shipRoll,
        };
        const orbTel = this.orbitalController.step(dt, shipState, { forward, right, up, yaw, pitch, roll });
        this.shipYaw = shipState.yaw;
        this.shipPitch = shipState.pitch;
        this.shipRoll = shipState.roll;
        this.shipManualRoll = shipState.roll;
        this.flightSpeed = this.flightVelocity.length();
        this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll);
        this.flightAttitude.setFromEuler(this.flightEuler);
        this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude);
        this.lastOrbitalTelemetry = orbTel;
        this._orbitalThrustBoost = (orbTel.state === ORBITAL_STATES.ESCAPE_BURN || orbTel.state === ORBITAL_STATES.LAUNCH_ASCENT)
          ? 0.92
          : ((orbTel.state === ORBITAL_STATES.GRAVITY_SLINGSHOT || orbTel.state === ORBITAL_STATES.METRIC_SURF) ? 1.0 : 0.25);
        if (orbTel.arrivedEvent) {
          this.onOrbitalEvent?.({ type: 'arrived', event: orbTel.arrivedEvent, telemetry: orbTel });
          this.onStateChange?.(this.getStatus());
        }
      } else {
        this._orbitalThrustBoost = 0;
        this.chaseStep.copy(this.shipPos);
        if (!this.skyPass?.assist) this.advanceFlight(rawDt, input, { yaw, pitch, roll, forward, right, up, braking });
        if (this.skyPass) {
          this.skyPass.mapOffset = null;
          advancePass(this,rawDt,this.chaseStep);
        }
        this.chaseStep.subVectors(this.shipPos, this.chaseStep);
        this.flightSpeed = this.skyPass?.assist ? this.chaseStep.length()/Math.max(.001,Math.min(.16,rawDt)) : this.flightVelocity.length();
        this.lastOrbitalTelemetry = this.orbitalController.step(dt, {
          position: this.shipPos,
          velocity: this.flightVelocity,
          yaw: this.shipYaw,
          pitch: this.shipPitch,
          roll: this.shipRoll,
        }, {});
      }
    }

    if (this.plumeUniforms) {
      this.plumeUniforms.uTime.value += dt;
      const undockBoost = this.undockState?.active ? (this.undockState.t > 3.6 ? 0.92 : 0.52)
        : THREE.MathUtils.clamp(this.flightVelocity.dot(this.shipForward) / 34, 0, 1.0);
      const targetP = this.carrierAtBerth ? 0 : this.warpState === 'streaking' ? 1.35 : undockBoost;
      this.plumeUniforms.uPower.value = THREE.MathUtils.lerp(this.plumeUniforms.uPower.value, targetP, 1 - Math.exp(-dt * 6));
      const stretch = this.warpState === 'streaking' ? 2.25 : (this.undockState?.active && this.undockState.t > 3.6 ? 1.38 : (0.68 + this.impulseLevel * 0.38));
      for (const pm of this.plumeMeshes) {
        pm.visible = false;
      }
    }

    if (this.exhaustMotes) this.exhaustMotes.visible = this.plumeUniforms.uPower.value > 0.05;
    if (this.exhaustMotes && this.exhaustMoteData.length > 0) {
      const posAttr = this.exhaustMotes.geometry.getAttribute('position');
      const lifeAttr = this.exhaustMotes.geometry.getAttribute('aLife');
      const spdMul = this.warpState === 'streaking' ? 2.8 : (0.70 + this.impulseLevel * 0.55);
      for (let i = 0; i < this.exhaustMoteData.length; i += 1) {
        const md = this.exhaustMoteData[i];
        md.phase = (md.phase + md.speed * spdMul * dt) % 1.0;
        posAttr.setXYZ(
          i,
          md.side + md.jitterX * (0.4 + md.phase * 1.4),
          (md.baseY ?? 0.12) + md.jitterY * (0.4 + md.phase * 1.4),
          (md.baseZ ?? 4.0) + md.phase * 4.5,
        );
        lifeAttr.setX(i, (1 - md.phase) * (this.cameraMode === 'scenic' ? 0 : 1));
      }
      posAttr.needsUpdate = true;
      lifeAttr.needsUpdate = true;
    }

    if (this.revealPending && (!this.sysIntro.active || this.sysIntro.t >= this.sysIntro.dur*.89)) {
      this.revealPending = false;
      this.orbitGuideGroup.visible = this.cameraMode === 'system';
      this.#syncSystemScaleVisuals();
    }
    const isMacroView = (this.cameraMode === 'system' && !this.diveState?.active && !this.revealPending) || this.cameraMode === 'galaxy';
    const olympusClean = this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'imperial-core' && this.wonderDive.bodyId === 'imp-gas-moon'
      && this.wonderDive.olympusQuiet === true;
    const carinaWedgeClean = this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'carina-pillars' && this.wonderDive.bodyId === 'car-ice-moon'
      && this.wonderDive.carinaWedgeQuiet === true;
    if (this.parallaxDust) this.parallaxDust.visible = !isMacroView && !olympusClean && !carinaWedgeClean && !this.flypast?.root.visible;
    if (this.parallaxDust && this.parallaxDust.visible && this.parallaxDustBase) {
      const posAttr = this.parallaxDust.geometry.getAttribute('position');
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const t = this.clock.elapsedTime;
      for (let i = 0; i < this.parallaxDustBase.length; i += 1) {
        const b = this.parallaxDustBase[i];
        const rx = cx + (((b.x - cx + t * b.drift) % 140 + 210) % 140 - 70);
        const ry = cy + (((b.y - cy) % 76 + 114) % 76 - 38);
        const rz = cz - 14 - (((cz - 14 - b.z) % 150 + 150) % 150);
        posAttr.setXYZ(i, rx, ry, rz);
      }
      posAttr.needsUpdate = true;
    }

    if (this.navStrobes.length > 0) {
      const nowT = this.clock.elapsedTime;
      for (const st of this.navStrobes) {
        if (st.steady) {
          st.mat.opacity = 0.62 + 0.14 * Math.sin(nowT * 1.8 + st.phase);
        } else {
          const pulse = Math.pow(Math.max(0, Math.sin(nowT * 2.8 + st.phase)), 12);
          st.mat.opacity = 0.18 + pulse * 0.72;
        }
      }
    }

    this.shipGroup.visible = (
      this.cameraMode !== 'galaxy'
      && (this.cameraMode !== 'system' || Boolean(this.diveState?.active)
        || (this.sysIntro.active && this.sysIntro.pilot))
    ) || this.warpState !== 'idle';
    if (this.warpState === 'idle' && this.wonderDive?.active && this.currentSystemId === 'dyson-horizon'
      && this.wonderDive.bodyId === 'dys-comet'
      && (this.wonderDive.dysonCometQuiet || this.wonderDive.paused)) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'imperial-core' && this.wonderDive.bodyId === 'imp-comet'
      && this.wonderDive.pilgrimCometQuiet === true) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'imperial-core' && this.wonderDive.bodyId === 'imp-inner-lava'
      && this.wonderDive.hephaistosQuiet === true) this.shipGroup.visible = false;
    const dustFanObserving = this.wonderDive?.active && !this.skyPass && this.currentSystemId === 'dyson-horizon'
      && this.wonderDive.systemId === 'dyson-horizon' && this.wonderDive.bodyId === 'dys-belt';
    if (this.warpState === 'idle' && dustFanObserving && (this.wonderDive.dustFanQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible = false;
      if (this.parallaxDust) this.parallaxDust.visible = false;
    }
    if (this.warpState === 'idle' && this.wonderDive?.active && this.currentSystemId === 'cygnus-binary'
      && this.wonderDive.systemId === 'cygnus-binary' && this.wonderDive.bodyId === 'bin-belt'
      && (this.wonderDive.twinTransitQuiet || this.wonderDive.paused)) this.shipGroup.visible = false;
    if(this.warpState==='idle'&&this.wonderDive?.active&&this.currentSystemId==='gargantua-bh'
      &&this.wonderDive.bodyId==='bh-outer-belt'&&(this.wonderDive.outerShapeQuiet===true||this.wonderDive.paused))this.shipGroup.visible=false;
    if(this.warpState==='idle'&&this.wonderDive?.active&&this.currentSystemId==='imperial-core'
      &&this.wonderDive.bodyId==='imp-belt'&&this.wonderDive.beltSurveyQuiet===true)this.shipGroup.visible=false;
    if (this.warpState === 'idle' && this.wonderDive?.active && this.currentSystemId === 'imperial-core'
      && this.wonderDive.bodyId === 'imp-desert' && this.wonderDive.redSandQuiet === true) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'imperial-core' && this.wonderDive.bodyId === 'imp-moon'
      && this.wonderDive.paleMoonQuiet === true) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'imperial-core' && this.wonderDive.bodyId === 'imp-gas'
      && this.wonderDive.olympusQuiet === true) this.shipGroup.visible = false;
    if (this.currentSystemId==='dyson-horizon' && this.warpState==='idle' && this.wonderDive?.active
      && this.wonderDive.bodyId==='dys-lava' && this.wonderDive.riftLakeQuiet===true) {
      this.shipGroup.visible=false;
      if (this.parallaxDust) this.parallaxDust.visible=false;
    }
    if (olympusClean || carinaWedgeClean) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'gargantua-bh' && this.wonderDive.bodyId === 'bh-moon'
      && this.wonderDive.tidalOffsetQuiet === true) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active
      && this.currentSystemId === 'carina-pillars' && this.wonderDive.bodyId === 'car-rock-moon'
      && this.wonderDive.cassiniAshQuiet === true) this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active && this.currentSystemId === 'carina-pillars'
      && this.wonderDive.bodyId === 'car-gas' && this.wonderDive.carinaRingQuiet === true) this.shipGroup.visible = false;
    const darkDepositObserving = this.wonderDive?.active && !this.skyPass
      && this.currentSystemId === 'dyson-horizon' && this.wonderDive.systemId === 'dyson-horizon'
      && this.wonderDive.bodyId === 'dys-ice';
    if (this.warpState === 'idle' && darkDepositObserving && (this.wonderDive.darkDepositQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible = false;
      if (this.parallaxDust) this.parallaxDust.visible = false;
    }
    // Suppress only the automatic, unrelated generic ice spray during this comparison.
    const cryoVeilObserving=this.wonderDive?.active && !this.skyPass && this.currentSystemId==='dyson-horizon'
      && this.wonderDive.systemId==='dyson-horizon' && this.wonderDive.bodyId==='dys-gas-moon';
    if (this.warpState==='idle' && cryoVeilObserving && (this.wonderDive.cryoVeilQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible=false;
      if(this.parallaxDust)this.parallaxDust.visible=false;
    }
    const ashIslandObserving=this.wonderDive?.active && !this.skyPass
      && this.currentSystemId==='cygnus-binary' && this.wonderDive.systemId==='cygnus-binary'
      && this.wonderDive.bodyId==='bin-lava';
    if (this.warpState==='idle' && ashIslandObserving && (this.wonderDive.ashIslandQuiet || this.wonderDive.paused))
      this.shipGroup.visible=false;
    const binaryFrontObserving = this.wonderDive?.active && !this.skyPass && this.currentSystemId === 'cygnus-binary'
      && this.wonderDive.systemId === 'cygnus-binary' && this.wonderDive.bodyId === 'bin-toxic';
    if (this.warpState === 'idle' && binaryFrontObserving && (this.wonderDive.binaryFrontQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible=false;
      if(this.parallaxDust)this.parallaxDust.visible=false;
    }
    const amberObserving = this.wonderDive?.active && this.currentSystemId === 'gargantua-bh'
      && this.wonderDive.bodyId === 'bh-toxic-far';
    if (this.warpState === 'idle' && amberObserving && this.wonderDive.amberQuiet)
      this.shipGroup.visible=false;
    const slideRunoutObserving = this.wonderDive?.active && !this.skyPass
      && this.currentSystemId === 'dyson-horizon' && this.wonderDive.systemId === 'dyson-horizon'
      && this.wonderDive.bodyId === 'dys-desert';
    if (this.warpState === 'idle' && slideRunoutObserving && (this.wonderDive.slideRunoutQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible = false;
      if (this.parallaxDust) this.parallaxDust.visible = false;
    }
    // Remove only the automatic ejecta overlay for the survey; manual sky passes still work.
    // Keep manual sky passes and other moons; no foreground dust in the fixed-camera comparison.
    const frostReboundObserving = this.wonderDive?.active && !this.skyPass
      && this.currentSystemId === 'dyson-horizon' && this.wonderDive.systemId === 'dyson-horizon'
      && this.wonderDive.bodyId === 'dys-moon';
    if (this.warpState === 'idle' && frostReboundObserving && (this.wonderDive.frostReboundQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible = false;
      if (this.parallaxDust) this.parallaxDust.visible = false;
    }
    const mareBreachObserving = this.wonderDive?.active && !this.skyPass
      && this.currentSystemId === 'cygnus-binary' && this.wonderDive.systemId === 'cygnus-binary'
      && this.wonderDive.bodyId === 'bin-moon';
    if (this.warpState === 'idle' && mareBreachObserving && this.wonderDive.mareBreachQuiet)
      this.shipGroup.visible = false;
    const mesaObserving=this.wonderDive?.active&&!this.skyPass&&this.currentSystemId==='cygnus-binary'
      &&this.wonderDive.systemId==='cygnus-binary'&&this.wonderDive.bodyId==='bin-desert';
    if (this.warpState==='idle' && mesaObserving && this.wonderDive.mesaLightsQuiet) {
      this.shipGroup.visible=false;
      if (this.parallaxDust) this.parallaxDust.visible=false;
    }
    const heliosObserving=this.wonderDive?.active && !this.skyPass && this.currentSystemId==='dyson-horizon'
      && this.wonderDive.systemId==='dyson-horizon' && this.wonderDive.bodyId==='dys-gas';
    if (this.warpState==='idle' && heliosObserving && (this.wonderDive.heliosSpokesQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible=false;
      if (this.parallaxDust) this.parallaxDust.visible=false;
    }
    const umbraRingObserving = this.wonderDive?.active && this.currentSystemId === 'gargantua-bh'
      && this.wonderDive.systemId === 'gargantua-bh' && this.wonderDive.bodyId === 'bh-gas';
    if (this.warpState === 'idle' && umbraRingObserving && this.wonderDive.umbraRingQuiet === true)
      this.shipGroup.visible = false;
    // Only the authored ice giant's own showcase: no generic polar overlay.
    // Manual 星象/磁极长夜 and ordinary flight keep the stock sky layer.
    const cloudReliefObserving = this.wonderDive?.active && !this.skyPass
      && this.currentSystemId === 'dyson-horizon' && this.wonderDive.systemId === 'dyson-horizon'
      && this.wonderDive.bodyId === 'dys-icegiant';
    if (this.warpState === 'idle' && cloudReliefObserving && (this.wonderDive.cloudReliefQuiet || this.wonderDive.paused)) {
      this.shipGroup.visible = false;
      if (this.parallaxDust) this.parallaxDust.visible = false;
    }
    const carinaPolarObserving = this.wonderDive?.active && this.currentSystemId === 'carina-pillars'
      && this.wonderDive.bodyId === 'car-icegiant';
    if (this.warpState === 'idle' && carinaPolarObserving && this.wonderDive.carinaPolarQuiet)
      this.shipGroup.visible = false;
    const outerAzureObserving = this.wonderDive?.active && this.currentSystemId === 'imperial-core'
      && this.wonderDive.bodyId === 'imp-icegiant';
    if (this.warpState === 'idle' && outerAzureObserving && this.wonderDive.outerAzureQuiet === true)
      this.shipGroup.visible = false;
    if (this.warpState === 'idle' && this.wonderDive?.active && this.currentSystemId === 'carina-pillars'
      && this.wonderDive.bodyId === 'car-desert-far' && this.wonderDive.ironBasinQuiet === true) this.shipGroup.visible = false;
    const overviewBlend = this.lastOrbitalTelemetry?.overviewFactor ?? 0;
    const cruiseBaseFov = this.currentSystemId === 'carina-pillars'
      ? 38
      : THREE.MathUtils.lerp(this.baseFov, 60.5, overviewBlend);
    const cruiseFov = THREE.MathUtils.lerp(cruiseBaseFov, 68, this.ringEntryBlend || 0);
    const chaseSpeedRatio = THREE.MathUtils.clamp(this.flightSpeed / 28, 0, 1);
    const openingFov = (() => {
      if (!this.undockState?.active) return 46.5;
      const ot = this.undockState.t;
      if (ot < 3.4) return THREE.MathUtils.lerp(46.0, 52.0, ot / 3.4);
      if (ot < 7.2) return THREE.MathUtils.lerp(52.0, 58.5, Math.sin(((ot - 3.4) / 3.8) * Math.PI * 0.5));
      if (ot < 9.6) return THREE.MathUtils.lerp(58.5, 50.0, (ot - 7.2) / 2.4);
      return THREE.MathUtils.lerp(50.0, 46.5, Math.min(1, (ot - 9.6) / 1.9));
    })();
    const chaseFov = this.undockState?.active
      ? openingFov
      : THREE.MathUtils.lerp(46.5, this.manualArrival && !this.lensMotion?.matches ? 65 : 55, chaseSpeedRatio);
    const modeFov = this.cameraMode === 'bridge'
      ? 68
      : (this.cameraMode === 'chase'
        ? chaseFov
        : (this.cameraMode === 'flyby'
          ? 36
          : (this.cameraMode === 'scenic' ? 38 : (this.cameraMode === 'system' ? 46 : (this.cameraMode === 'galaxy' ? 45 : cruiseFov)))));
    const targetFov = this.homeportArrival?.fov ?? (this.ringRailTour?.active
      ? (this._lastRailTourFov || 62)
      : (this.shipCloseInspect ? 34 : (this.telescopeTarget ? 15 : (this.focusMode ? 34 : modeFov))));

    let warpBank = 0;
    if (this.warpState === 'aligning') {
      this.camera.fov = this.warpFrame.departure(this.shipPos, this.shipYaw, this.camera.aspect, 0, 0);
      if ((!this.carrierPending && !this.#stillCompiling(this.carrierPrograms)) || performance.now() >= this.alignDeadline) {
        this.carrierPrograms?.clear();
        this.warpState = 'charging';
        this.onStateChange?.(this.getStatus());
      }
    }
    if (this.warpState === 'charging') {
      this.warpTimer += warpDt;
      const chargeDur = 0.72;
      const chargeP = Math.min(1, this.warpTimer / chargeDur);
      const launchEase = chargeP * chargeP;
      const level = 1 - THREE.MathUtils.smoothstep(chargeP, 0, 1);
      this.shipRoll = this.warpLaunchRoll * level;
      this.shipPitch = this.warpLaunchPitch * level;
      for (const m of this.warpGlowMats) m.emissiveIntensity = 1.45 + chargeP * 2.4;
      this.warpSpin = chargeP;

      // 融合星内跃迁起跳动感：保持出发星系实景可见，沿航向加速前冲 + 舰首激波锥与尾流点亮 + FOV 蓄力拉伸
      const fwdX = -Math.sin(this.shipYaw);
      const fwdZ = -Math.cos(this.shipYaw);
      const rushStep = launchEase * 32.0 * warpDt;
      this.shipPos.x += fwdX * rushStep;
      this.shipPos.z += fwdZ * rushStep;
      this.camera.fov = this.warpFrame.departure(this.shipPos, this.shipYaw, this.camera.aspect, chargeP, 0);
      const cShake = 0.035 * chargeP;
      this.shipGroup.position.set(this.shipPos.x + (Math.random() - 0.5) * cShake, this.shipPos.y + (Math.random() - 0.5) * cShake, this.shipPos.z);
      warpBank = Math.sin(chargeP * Math.PI) * 0.07;

      if (this.atmoDiveFx) {
        this.atmoDiveFx.group.visible = chargeP > 0.14 && this.cameraMode !== 'bridge';
        this.atmoDiveFx.shockU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.trailU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.shockU.uIntensity.value = chargeP * 0.48;
        this.atmoDiveFx.trailU.uIntensity.value = chargeP * 0.82;
      }

      this.warpRift.visible = true;
      this.warpRift.position.set(this.shipPos.x + fwdX * 18, this.shipPos.y + 0.4, this.shipPos.z + fwdZ * 18);
      this.warpRift.lookAt(this.camera.position);
      this.warpRiftUniforms.uTime.value += dt;
      this.warpRiftUniforms.uCharge.value = chargeP;

      this.warpBowShock.visible = chargeP > 0.22;
      this.warpBowUniforms.uTime.value += dt;
      this.warpBowUniforms.uOpacity.value = Math.max(0, (chargeP - 0.22) * 0.72);
      this.warpRimLight.intensity = chargeP * 2.2;

      this.#advanceWarpBolts(this.shipPos,warpDt,stellarDrive('charging',chargeP));

      // 充能阶段开始浮现外界宏观宇宙景深层，随着提速平稳向前流动
      this.warpCosmos?.update(warpDt, this.shipPos, this.shipYaw, 0.16 + chargeP * 0.84, chargeP * 0.90);

      if (this.warpTimer >= chargeDur) {
        this.warpRift.visible = false;
        this.warpState = 'streaking';
        this.warpTimer = 0;
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.warpState === 'streaking') {
      this.warpTimer += warpDt;
      // Keep the moving deep-space shot at cruise speed until the destination
      // can actually be drawn. Never consume the approach or braking segment.
      const stage = this.stagedSystem;
      const cruise = STREAK_SECONDS * 0.5;
      if (stage && this.warpTimer >= cruise && performance.now() < stage.deadline
        && (stage.linking || stage.cityPending || this.#stillCompiling(stage.programs))) {
        this.warpTimer = cruise;
      }
      const sp = Math.min(1, this.warpTimer / STREAK_SECONDS);
      const envOp = Math.sin(sp * Math.PI);
      const peakBoost = Math.pow(envOp, 0.65);
      this.warpRift.visible = false;
      // Start the final approach in the actual destination scene. Continue along the
      // same axis through braking, with the anchor following the planet's orbit.
      if (!this.warpApproaching && sp >= this.warpPath.start) {
        this.#placeWarpArrival();
        this.warpApproaching = true;
      }
      this.systemGroup.visible = this.warpApproaching;
      const nextSystem = this.warpTargetId === 'homeport-interior' ? 'imperial-core' : this.warpTargetId;
      if (!this.warpApproaching && this.currentSystemId !== nextSystem && !this.stagedSystem) {
        this.loadSystem(nextSystem, { stage: true });
      }
      for (const m of this.warpGlowMats) m.emissiveIntensity = 2.4 + peakBoost * 2.1;
      this.warpSpin = .74 + peakBoost*.26;
      if (this.warpApproaching && this.warpAnchor) {
        this.shipPos.copy(this.warpAnchor.position).add(this.warpOffset);
      }
      const flight = this.shipGroup.position.copy(this.shipPos);
      if (this.warpApproaching) {
        flight.addScaledVector(this.shipForward, -approachDistance(this.warpPath, sp));
      }
      this.camera.fov = this.warpFrame.departure(flight, this.shipYaw, this.camera.aspect, 1, sp,
        this.warpPass ? this.shipPitch : 0);
      flight.x += (Math.random() - 0.5) * 0.042 * peakBoost;
      flight.y += (Math.random() - 0.5) * 0.032 * peakBoost;
      warpBank = Math.sin(sp * Math.PI * 2.0) * 0.12 * peakBoost;

      // 同步全开星内跃迁同款舰首高能激波锥 + 拖曳流光尾焰
      if (this.atmoDiveFx) {
        this.atmoDiveFx.group.visible = this.cameraMode !== 'bridge';
        this.atmoDiveFx.shockU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.trailU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.shockU.uIntensity.value = 0.22 + peakBoost * 0.44;
        this.atmoDiveFx.trailU.uIntensity.value = 0.45 + peakBoost * 0.55;
      }

      this.warpBowShock.visible = true;
      this.warpBowUniforms.uTime.value += dt;
      this.warpBowUniforms.uOpacity.value = 0.46 * peakBoost;
      this.warpRimLight.intensity = 2.7 * peakBoost;

      // 彻底压净残留灰白雾膜，仅在极外环保留微弱深空冷色折射丝，保持深空星系群澄澈漆黑
      this.hyperspaceTunnel.visible = true;
      this.hyperspaceUniforms.uTime.value += dt * 1.15;
      this.hyperspaceUniforms.uOpacity.value = 0.008 + 0.024 * peakBoost;
      this.hyperspaceTunnel.position.set(
        flight.x - Math.sin(this.shipYaw) * 85,
        flight.y,
        flight.z - Math.cos(this.shipYaw) * 85,
      );
      this.hyperspaceTunnel.rotation.set(Math.PI / 2, 0, -this.shipYaw);

      this.warpCosmos?.update(
        warpDt,
        flight,
        this.shipYaw,
        1 + 0.1 * peakBoost - 0.08 * sp,
        0.9 + 0.1 * peakBoost - 0.28 * THREE.MathUtils.smoothstep(sp, 0.62, 1),
      );

      this.#advanceWarpBolts(flight,warpDt,stellarDrive('streaking',sp));

      if (sp >= 1) {
        this.hyperspaceTunnel.visible = false;
        this.hyperspaceUniforms.uOpacity.value = 0;
        this.warpBowShock.visible = false;
        this.warpRimLight.intensity = 0;
        this.warpState = 'exit';
        this.warpTimer = 0;
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.warpState === 'exit') {
      this.warpTimer += warpDt;
    }

    // Evaluate t=0 on the final approach frame, without an extra frame of drift.
    if (this.warpState === 'exit') {
      const interior = this.warpTargetId === 'homeport-interior';
      const ep = Math.min(1, this.warpTimer / this.warpPath.brakeSeconds);
      const decelEnv = Math.pow(1 - ep, BRAKE_EXPONENT);
      const slide = decelEnv * this.warpPath.slide;
      if (this.warpAnchor) this.shipPos.copy(this.warpAnchor.position).add(this.warpOffset);
      this.shipGroup.position.copy(this.shipPos).addScaledVector(this.shipForward, -slide);
      warpBank = Math.sin(ep * Math.PI * 2) * 0.09 * (1 - ep);
      this.warpSpin = decelEnv;
      for (const m of this.warpGlowMats) m.emissiveIntensity = 1.45 + decelEnv * 1.8;
      this.warpRimLight.intensity = decelEnv * 1.6;
      const scale = this.warpPass ? passScale(this.warpPass,ep) : 1;
      if (this.warpPass) this.shipGroup.scale.setScalar(this.shipScale * scale);
      this.camera.fov = this.warpFrame.arrival(this.shipGroup.position, this.shipYaw, this.shipPitch, this.camera.aspect, ep, interior, scale);

      // 骤停阶段残余激波与流线平滑收尾
      if (this.atmoDiveFx) {
        this.atmoDiveFx.group.visible = decelEnv > 0.06 && this.cameraMode !== 'bridge';
        this.atmoDiveFx.shockU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.trailU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.shockU.uIntensity.value = decelEnv * 0.42;
        this.atmoDiveFx.trailU.uIntensity.value = decelEnv * 0.72;
      }
      this.#advanceWarpBolts(this.shipGroup.position,warpDt,stellarDrive('exit',ep));

      // 减速退出阶段：窗外大尺度深空星幕平滑降速淡出，自然过渡到目标星系实景
      this.warpCosmos?.update(
        warpDt,
        this.shipGroup.position,
        this.shipYaw,
        Math.max(0.06, decelEnv * 0.92),
        decelEnv * 0.62,
      );

      advanceExitRing(this.warpExitRing,ep,this.camera.aspect,this.warpBoltUniforms);

      if (ep >= 1) {
        this.warpExitRing.visible = false;
        this.warpBolts.visible = false;
        this.warpBoltUniforms.uOpacity.value = 0;
        if (this.atmoDiveFx) this.atmoDiveFx.group.visible = false;
        this.warpCosmos?.hide();
        this.warpRimLight.intensity = 0;
        this.warpState = 'idle';
        for (const m of this.warpGlowMats) m.emissiveIntensity = 0.72;
        this.shipGroup.position.copy(this.shipPos);
        this.shipGroup.rotation.z = 0;
        if (this.warpPass) {
          // Keep the exit heading. Only crossing a sample identifies the echo.
          this.skyPass = this.warpPass;
          this.lockedWonderId = this.skyPass.id;
          this.warpPass = null;
          this.warpAnchor = null;
          this.#syncFlightStateAfterScriptedPose();
          this.setCameraMode('chase', { dist: 16.5 });
          this.#beginDiveExitTransition(0.8);
        } else if (interior) {
          this.setCameraMode('cruise', { rig: { yaw: 0, pitch: 0.08, dist: 14.5, side: 1.5 } });
          this.ringEntryBlend = 1.0;
        } else {
          this.#syncFlightStateAfterScriptedPose();
          this.#revealSystem();
          this.warpAnchor = null;
        }
      }
    } else if (this.warpState === 'idle') {
      this.systemGroup.visible = this.cameraMode !== 'galaxy';
      this.warpRift.visible = false;
      this.warpExitRing.visible = false;
      this.warpBolts.visible = false;
      this.hyperspaceTunnel.visible = false;
      this.warpBowShock.visible = false;
      this.warpCosmos?.hide();
      this.warpRimLight.intensity = 0;
      for (const m of this.warpGlowMats) m.emissiveIntensity = 0.72;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 6));
      this.shipGroup.position.copy(this.shipPos).add(this.flightRenderOffset);
    }

    this.camera.updateProjectionMatrix();
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll + warpBank, 'YXZ');
    if (this.warpRimLight.intensity > 0) {
      this.shipGroup.localToWorld(this.warpRimLight.position.set(0, 3.5, -5.5));
    }

    if (this.shieldUniforms) {
      this.shieldUniforms.uTime.value += dt;
      if (this.shieldPulseTimer > 0) {
        this.shieldPulseTimer = Math.max(0, this.shieldPulseTimer - dt);
        this.shieldUniforms.uPulse.value = this.shieldPulseTimer / 0.85;
      } else {
        this.shieldUniforms.uPulse.value = 0;
      }
      this.shieldUniforms.uAmbientRim.value = THREE.MathUtils.lerp(this.shieldUniforms.uAmbientRim.value, this.shieldActive ? 1.0 : 0.0, 1 - Math.exp(-dt * 8));
      this.shieldMesh.visible = this.shieldUniforms.uAmbientRim.value > 0.01 || this.shieldUniforms.uPulse.value > 0.01;
    }

    if (this.atmoDiveFx && this.warpState === 'idle' && !this.ringDive?.active) {
      this.atmoDiveFx.group.visible = false;
    }
    this.#updateWeaponEffects(dt);
    const ashore = Boolean(this.homeportArrival?.visit);
    const showShip = (ashore || this.cameraMode !== 'bridge') && !this.carrierAtBerth;
    if (this.carrierModel) {
      this.carrierModel.visible = showShip && !this.#stillCompiling(this.carrierPrograms);
    }
    if (this.interiorBridge) {
      const bridgeActive = !ashore && this.cameraMode === 'bridge' && !this.carrierAtBerth;
      this.interiorBridge.setVisible(bridgeActive);
      if (bridgeActive) {
        const tel = this.flightController?.getTelemetry();
        const altKm = this.ringDive?.active
          ? Math.max(0, Math.round((1390 - (this.ringDive.r ?? 1390)) * 10))
          : (tel?.nearestClearance != null ? Math.round(tel.nearestClearance * 10) : null);
        this.interiorBridge.update(dt, {
          time: this.clock.elapsedTime || 0,
          speed: this.flightSpeed,
          maxSpeed: this.lastFlightResult?.maxSpeed ?? 34,
          adaptiveScale: tel?.adaptiveScale ?? 1.0,
          impulseLevel: this.impulseLevel,
          yawRate: this.keyboardYawRate || 0,
          pitchRate: this.keyboardPitchRate || 0,
          roll: this.shipRoll || 0,
          pitch: this.shipPitch || 0,
          lookYaw: this.bridgeYawOffset || 0,
          lookPitch: this.bridgePitchOffset || 0,
          weaponMode: this.weaponMode,
          altitudeKm: altKm,
          targetLocked: Boolean(this.lockedWonderId || this.flightController?.autopilot?.active),
          ringDiveActive: Boolean(this.ringDive?.active),
          ringDiveBoost: this._ringDiveThrustBoost ?? 0,
          orbitalState: this.orbitalController?.state ?? ORBITAL_STATES.FREE,
          timeDilation: this.lastOrbitalTelemetry?.timeDilation ?? 1.0,
          burnProgress: this.lastOrbitalTelemetry?.burnProgress ?? 0,
          overviewFactor: this.lastOrbitalTelemetry?.overviewFactor ?? 0,
        });
      }
    }

    if (this.phaserBeam) {
      if (this.phaserTimer > 0) {
        this.phaserTimer = Math.max(0, this.phaserTimer - dt);
        this.phaserBeam.material.opacity = (this.phaserTimer / 0.38) * 0.92;
      } else {
        this.phaserBeam.visible = false;
        this.phaserBeam.material.opacity = 0;
      }
    }

    if (this.scanTimer > 0) {
      this.scanTimer += dt;
      const p = this.scanTimer / 1.1;
      if (p >= 1) {
        this.scanTimer = 0;
        this.scanRing.visible = false;
        this.scanRing.material.opacity = 0;
      } else {
        this.scanRing.scale.setScalar(1 + p * 56);
        this.scanRing.material.opacity = (1 - p) * 0.85;
      }
    }

    // 驱动三叶准晶星舰：外围三条互锁珍珠白环带优雅动态旋转，中间黄金准晶星核保持静止不动！
    if (this.carrierModel?.visible) {
      const diveThrust = (this.ringDive?.active || this.wonderDive?.active) ? (this._ringDiveThrustBoost ?? 0.65) : 0;
      const thrustNorm = Math.min(1.0, Math.max(diveThrust, this._orbitalThrustBoost || 0, (Math.abs(this.flightSpeed) / 14.0) + (this.impulseLevel || 0) * 0.15));
      const tNow = this.clock.elapsedTime || 0;
      if (this.primaryStarPos) {
        const key = this.hullLight.uHullStar.value.subVectors(this.primaryStarPos,this.shipPos);
        if (key.lengthSq()<1e-6) key.set(-.7,.6,.38);
        key.transformDirection(this.camera.matrixWorldInverse);
      }
      const burn = this.warpState==='streaking' ? 1 : this.intraWarp?.active
        ? Math.sin(Math.PI*this.intraWarp.t/this.intraWarp.dur) : 0;
      this.hullLight.uHullDrive.value = Math.max(thrustNorm,burn);
      this.hullLight.uHullTime.value = tNow;
      if (this.starshipRingPivot) {
        const rotation = this.starshipRingPivot.rotation;
        const motion = this.ribbonMotion ?? 'readable';
        const motionDt = dt * (this.ribbonSpeed ?? 1.5);
        this.ribbonMotionPhase = ((this.ribbonMotionPhase ?? 0) + motionDt) % (Math.PI * 40);
        const phase = this.ribbonMotionPhase;
        let spin = 0;
        let tilt = 0;
        if (motion === 'thrust') {
          spin = 0.42 + thrustNorm * 0.95;
          tilt = 0.09;
        } else if (motion === 'cruise') spin = 0.32;
        else if (motion === 'reverse') spin = -0.30;
        else if (motion === 'oscillate') spin = 0.63 * Math.cos(phase * 0.9);
        else if (motion === 'gyro') tilt = 0.23;
        let pitch = Math.sin(phase * 0.85) * tilt;
        let roll = Math.cos(phase * 0.85) * tilt;
        const torque = this.warpState === 'idle' ? burn : this.warpSpin ?? 0;
        const motor = advanceRibbons(this.starshipRingPivot,dt,thrustNorm,torque,this.ribbonSpeed ?? 1.5,motion==='readable');
        if (motion === 'readable') {
          const pivot = this.starshipRingPivot;
          this.ribbonViewDirection ??= new THREE.Vector3();
          const view = pivot.parent.worldToLocal(this.ribbonViewDirection.copy(this.camera.position))
            .sub(pivot.position).normalize();
          const edgeOn = 1 - THREE.MathUtils.smoothstep(Math.abs(view.y), 0.20, 0.62);
          if (Math.abs(view.y) > .21 || !this.ribbonFaceSign) this.ribbonFaceSign = view.y < 0 ? -1 : 1;
          const cant = .068 + motor.drive*.12;
          pitch = view.z * this.ribbonFaceSign * edgeOn * .47 + Math.sin(motor.phase*.75)*cant;
          roll = -view.x * this.ribbonFaceSign * edgeOn * .47 + Math.cos(motor.phase*.75)*cant - this.shipRoll*.38;
        }
        const blend = 1 - Math.exp(-dt * 4);
        rotation.y += motionDt * spin;
        rotation.x = THREE.MathUtils.lerp(rotation.x, pitch, blend);
        rotation.z = THREE.MathUtils.lerp(rotation.z, roll, blend);
        this.ribbonFlow?.update(this.warpState === 'idle' ? burn : this.warpBolts.visible ? torque : 0,
          this.warpBoltUniforms);
      }
      if (this.quasicrystalCoreParts?.filigreeStar?.visible) {
        this.quasicrystalCoreParts.filigreeStar.rotation.y -= dt * (0.09 + thrustNorm * 0.16);
        this.quasicrystalCoreParts.filigreeStar.userData?.updateThrust?.(thrustNorm, tNow);
      }
      if (this.quasicrystalCoreParts?.singularity) {
        const sPulse = 1.0 + 0.12 * Math.sin(tNow * (3.2 + thrustNorm * 3.8));
        this.quasicrystalCoreParts.singularity.scale.setScalar(sPulse);
      }
      if (this.starshipCoreGlowMats) {
        for (const m of this.starshipCoreGlowMats) {
          m.emissiveIntensity = (1.85 + thrustNorm * 0.95) * (this.ribbonCoreGlow ?? 1);
        }
      }
      if (this.starshipVertexFlares) {
        for (const vf of this.starshipVertexFlares) {
          const twinkle = 0.55 + 0.45 * Math.sin(tNow * 2.6 + vf.phase);
          vf.sprite.material.opacity = (0.42 + twinkle * 0.46) * (this.quasicrystalCoreParts?.outer?.visible === false ? 0 : 1);
          const sc = 0.24 + twinkle * 0.10;
          vf.sprite.scale.set(sc, sc, 1);
        }
      }
      if (this.starshipDustWake && this.starshipDustWakeData) {
        const posAttr = this.starshipDustWake.geometry.attributes.position;
        const speedMul = 0.55 + thrustNorm * 2.2;
        for (let wi = 0; wi < this.starshipDustWakeData.length; wi += 1) {
          const wd = this.starshipDustWakeData[wi];
          wd.phase = (wd.phase + dt * speedMul * 0.65) % 1.0;
          const fadeR = wd.rad * (1.0 - wd.phase * 0.55);
          const a = wd.ang + wd.phase * 1.8;
          posAttr.setXYZ(wi, Math.cos(a) * fadeR, Math.sin(a) * fadeR, 0.9 + wd.phase * (1.6 + thrustNorm * 2.8));
        }
        posAttr.needsUpdate = true;
        // 静止与极低速时完全隐去尾迹，还原纯净对称三叶神圣几何轮廓
        this.starshipDustWake.material.opacity = thrustNorm < 0.08 ? 0 : Math.min(0.68, (thrustNorm - 0.08) * 0.85);
      }
    }

    // 更新母港双圆形切面防护罩与全腔体空气散射状态 + 计算「靠近母港入环震撼视角」权重
    let ringEntryAimWorld = null;
    let ringEntryUpWorld = null;
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot && this.systemGroup.visible) {
      this.homeportRingRoot.updateMatrixWorld(true);
      const invMat = this._tmpRingInvMat || (this._tmpRingInvMat = new THREE.Matrix4());
      invMat.copy(this.homeportRingRoot.matrixWorld).invert();
      const shipInRing = (this._tmpShipInRing || (this._tmpShipInRing = new THREE.Vector3())).copy(this.shipPos).applyMatrix4(invMat);
      const rShip = Math.hypot(shipInRing.x, shipInRing.z);
      const absY = Math.abs(shipInRing.y);
      this.#updateRingSurfaceLod(this.clock.elapsedTime || 0);
      if (this.resonanceController) {
        this.resonanceController.update(dt);
        if (this.warpState === 'idle') {
          this.resonanceController.checkProximity(shipInRing);
        }
      }

      // 检测飞船穿越 y = +/-140 圆形切面防护罩，触发能量涟漪闪光
      if (this._prevShipRingY !== null && rShip < 1390) {
        const crossedPos = (this._prevShipRingY - 140) * (shipInRing.y - 140) <= 0 && Math.abs(this._prevShipRingY - shipInRing.y) < 180;
        const crossedNeg = (this._prevShipRingY + 140) * (shipInRing.y + 140) <= 0 && Math.abs(this._prevShipRingY - shipInRing.y) < 180;
        if (crossedPos || crossedNeg) {
          this.ringEntryCrossFlash = 1.0;
          this.onPortalCross?.();
        }
      }
      this._prevShipRingY = shipInRing.y;
      this.ringEntryCrossFlash = Math.max(0, this.ringEntryCrossFlash - dt * 1.1);

      const inAirNow = rShip < 1390 && absY <= 140.0;
      if (inAirNow !== this.ringEntryInAir) {
        this.ringEntryInAir = inAirNow;
        this.onStateChange?.(this.getStatus());
      }

      if (this.ringShieldUniforms) {
        this.ringShieldUniforms.uTime.value += dt;
        this.ringShieldUniforms.uShipLocalPos.value.copy(shipInRing);
        this.ringShieldUniforms.uCrossFlash.value = this.ringEntryCrossFlash;
      }
      if (this.ringAirUniforms) {
        this.ringAirUniforms.uTime.value += dt;
        const targetAirBoost = inAirNow ? 1.0 : 0.0;
        this.ringAirUniforms.uInAirBoost.value = THREE.MathUtils.lerp(this.ringAirUniforms.uInAirBoost.value, targetAirBoost, 1 - Math.exp(-dt * 3.0));
      }

      if (this.ringEntryManualHold > 0) this.ringEntryManualHold = Math.max(0, this.ringEntryManualHold - dt);
      const allowEntryCam = this.ringEntryAssist
        && this.ringEntryManualHold <= 0
        && this.cameraMode === 'cruise'
        && !this.colonyView
        && !this.diveState?.active
        && !this.dockedAtPort
        && !this.undockState?.active
        && this.warpState === 'idle';
      let targetEntryBlend = 0;
      if (allowEntryCam && rShip < 2050 && absY < 760) {
        // 修正 smoothstep(x, min, max) 参数顺序：由远及近平滑渐入，消除跨界瞬间跳变
        const axialFactor = 1.0 - THREE.MathUtils.smoothstep(absY, 155, 760);
        const radialFactor = 1.0 - THREE.MathUtils.smoothstep(rShip, 1480, 2050);
        targetEntryBlend = Math.min(1, axialFactor * radialFactor);
        // 环外逼近时柔顺引导望向主地标与港区方向；进入环内后以玩家机头朝向为主导，不强抢方向感
        const landmarkLocal = new THREE.Vector3(1388.0, -16.5, 0.0);
        let inwardLookLocal = landmarkLocal;
        if (inAirNow) {
          const theta = Math.atan2(shipInRing.z, shipInRing.x);
          const lookTheta = theta + 0.08;
          inwardLookLocal = new THREE.Vector3(
            Math.cos(lookTheta) * 1368.0,
            shipInRing.y * 0.75,
            Math.sin(lookTheta) * 1368.0,
          );
        }
        ringEntryAimWorld = inwardLookLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);
        ringEntryUpWorld = new THREE.Vector3(0, 1, 0).transformDirection(this.homeportRingRoot.matrixWorld).normalize();
      }
      this.ringEntryBlend = THREE.MathUtils.lerp(this.ringEntryBlend, targetEntryBlend, 1 - Math.exp(-dt * 2.4));
    } else {
      this.ringEntryBlend = THREE.MathUtils.lerp(this.ringEntryBlend, 0, 1 - Math.exp(-dt * 3.5));
      this._prevShipRingY = null;
    }

    // A held observation changes only its actual render mode, not orbit,
    // rotation, or atmospheric time. The main renderer still draws every frame.
    const nativeFrameHold = this.nativeObservationHold?.dive === this.wonderDive
      && this.wonderDive?.active && this.warpState === 'idle'
      ? this.nativeObservationHold : null;
    if (this.homeportRingRoot) {
      const dive = this.ringDive;
      this.homeportRingRoot.userData.flybySeconds = dive?.active && dive.mode === 'high-to-low'
        ? (dive.u*dive.dur - DESCENT_SECONDS + (dive.paused ? 0 : Math.min(.12,rawDt))) : null;
    }
    for (const item of nativeFrameHold ? [] : this.animatedObjects) {
      if (item.rotY) item.obj.rotation.y += item.rotY * dt;
      if (item.rotZ) item.obj.rotation.z += item.rotZ * dt;
      if (item.billboard) item.obj.quaternion.copy(this.camera.quaternion);
      if (item.uniformTime) item.uniformTime.value += dt;
      if (item.update) item.update(dt);
    }

    // 帝国核心太空电梯 6 台高速穿梭轿厢往返升降
    if (this.systemGroup.visible && this.elevatorCars.length > 0) {
      for (const ec of this.elevatorCars) {
        ec.phase = (ec.phase + ec.speed * dt + 1.0) % 1.0;
        ec.mesh.position.lerpVectors(ec.start, ec.end, ec.phase);
      }
    }

    // 真实开普勒椭圆公转（行星绕恒星 + 伴生卫星绕母行星 + 动态昼夜光照 + 旗舰同步伴飞）
    if (!nativeFrameHold && this.systemGroup.visible && this.orbitBodies.length > 0 && this.timeScale > 0) {
      const orbitDt = dt * this.timeScale;
      const lockedDelta = new THREE.Vector3();
      // Stopping N keeps its selected planet. During an arrival or a manual
      // mother-port lock only the moving station may carry the ship.
      const followBerth = !!this.homeportArrival || (this.dockedAtPort && this.dockedPortId === 'homeport');
      const solveKepler = (ob) => {
        let E = ob.M + ob.e * Math.sin(ob.M);
        E -= (E - ob.e * Math.sin(E) - ob.M) / (1 - ob.e * Math.cos(E));
        E -= (E - ob.e * Math.sin(E) - ob.M) / (1 - ob.e * Math.cos(E));
        const xOrb = ob.a * (Math.cos(E) - ob.e);
        const zOrb = ob.a * Math.sqrt(Math.max(0.05, 1 - ob.e * ob.e)) * Math.sin(E);
        const ci = Math.cos(ob.inc);
        const si = Math.sin(ob.inc);
        const cn = Math.cos(ob.node);
        const sn = Math.sin(ob.node);
        const base = ob.parentItem ? ob.parentItem.mesh.position : ob.center;
        return new THREE.Vector3(
          base.x + xOrb * cn - zOrb * ci * sn,
          base.y + zOrb * si,
          base.z + xOrb * sn + zOrb * ci * cn,
        );
      };
      // 第一遍更新绕恒星公转的主行星/巨构，第二遍更新绕母行星公转的伴生卫星
      for (let pass = 0; pass < 2; pass += 1) {
        for (const ob of this.orbitBodies) {
          const isMoon = Boolean(ob.parentItem);
          if ((pass === 0 && isMoon) || (pass === 1 && !isMoon)) continue;
          if (ob.holdStart && !isMacroView && this.timeScale <= 1) continue;
          const prevPos = ob.item.mesh.position.clone();
          ob.M = (ob.M + ob.omega * orbitDt) % (Math.PI * 2);
          const nextPos = solveKepler(ob);
          ob.item.mesh.position.copy(nextPos);
          if (ob.orbitLine && ob.parentItem) {
            ob.orbitLine.position.copy(ob.parentItem.mesh.position);
          }
          // 实时更新行星太阳光方向向量，公转时自然呈现真实昼夜晨昏线流转
          if (ob.item.mesh.userData?.sunDir && !ob.item.mesh.userData.fixedSun) {
            ob.item.mesh.userData.sunDir.copy(ob.center).sub(nextPos).normalize();
          }
          // During the approach the normal tracking path is suspended. Carry
          // the moving berth, camera and aim together until cruise takes over.
          const dive = this.diveState;
          if (dive?.active && (dive.followFacility ?? dive.followBody?.mesh) === ob.item.mesh) {
            const delta = prevPos.subVectors(nextPos, prevPos);
            dive.followBody?.drift.add(delta);
            dive.endShipPos.add(delta);
            dive.endCamPos.add(delta);
            dive.endLook.add(delta);
          } else if (this.warpState === 'idle' && !dive?.active &&
            (followBerth ? ob.item.mesh === this.colonyStationGroup : this.lockedWonderId === ob.item.spec.id)) {
            lockedDelta.copy(nextPos).sub(prevPos);
          }
        }
      }
      if (lockedDelta.lengthSq() > 0 && (followBerth || (this.cameraMode !== 'system' && this.cameraMode !== 'galaxy'))) {
        if (followBerth) {
          this.previousFlightPos.add(lockedDelta);
          // The visit camera and the view restored on reboarding are world-space.
          const route = this.homeportArrival;
          route?.worldEye.add(lockedDelta);
          route?.worldAim.add(lockedDelta);
          route?.savedView?.position.add(lockedDelta);
          route?.savedView?.aim.add(lockedDelta);
        }
        this.shipPos.add(lockedDelta);
        this.flightLens.followAnchor(lockedDelta);
        this.flypast?.followAnchor(lockedDelta);
        this.shipGroup.position.copy(this.shipPos);
        if (!isMacroView) {
          this.camera.position.add(lockedDelta);
          this._camLookTarget.add(lockedDelta);
        }
        if (!followBerth && this.colonyView?.followId && this.colonyView.followId === this.lockedWonderId) {
          this.colonyView.position.add(lockedDelta);
          this.colonyView.target.add(lockedDelta);
        }
      }
    }

    // 动态天文现象：深空流星雨 / 掠星火球尾迹（仅近景显示，星系全景隐藏防杂乱白线）
    if (this.systemGroup.visible && !isMacroView && this.meteorTracks.length > 0) {
      const mScale = Math.max(0.4, Math.min(4.0, this.timeScale || 1));
      for (const mt of this.meteorTracks) {
        mt.phase = (mt.phase + mt.speed * dt * mScale) % 1.0;
        const active = mt.phase < 0.24 ? (mt.phase / 0.24) : -1;
        if (active >= 0) {
          mt.mesh.visible = true;
          mt.mesh.position.copy(mt.origin).addScaledVector(mt.dir, active * mt.travel);
          mt.mat.opacity = Math.sin(active * Math.PI) * 0.72;
        } else {
          mt.mesh.visible = false;
        }
      }
    } else if (this.meteorTracks.length > 0) {
      for (const mt of this.meteorTracks) mt.mesh.visible = false;
    }

    if (!isMacroView && this.systemGroup.visible) {
      for (const sh of this.shuttleTracks) {
        if (sh.mesh) sh.mesh.visible = true;
        sh.phase = (((sh.phase + sh.speed * dt) % 1.0) + 1.0) % 1.0;
        const t = sh.phase;
        sh.mesh.position.set(14 + t * 44, -1.5 - t * 3.5 + sh.laneOffset * 0.25, 14 + t * 32 + sh.laneOffset);
      }
    } else {
      for (const sh of this.shuttleTracks) if (sh.mesh) sh.mesh.visible = false;
    }

    if (this.currentSystemId === 'imperial-core' && this.systemGroup.visible && !isMacroView) {
      this.#updateColonyTraffic(dt);
    } else if (this.trafficAgents?.length) {
      for (const a of this.trafficAgents) if (a.mesh) a.mesh.visible = false;
    }

    // Phase D：每帧驱动活体动态大气（云层、地平线散射晕、磁极极光、地表云影）与时空凹陷网格
    const elapsedNow = nativeFrameHold?.elapsed ?? (this.clock.elapsedTime || 0);
    if (this.systemGroup.visible && this.planetAtmoUpdaters?.length > 0) {
      const tmpSunDir = this._tmpAtmoSun || (this._tmpAtmoSun = new THREE.Vector3());
      for (let i = 0; i < this.planetAtmoUpdaters.length; i += 1) {
        const pa = this.planetAtmoUpdaters[i];
        tmpSunDir.copy(pa.starPos).sub(pa.group.position).normalize();
        for (let u = 0; u < pa.updaters.length; u += 1) {
          pa.updaters[u](elapsedNow, tmpSunDir);
        }
      }
    }
    if (this.spacetimeGrid) {
      this.spacetimeGrid.group.visible = this.systemGroup.visible && this.cameraMode !== 'galaxy';
      if (this.spacetimeGrid.group.visible) {
        this.spacetimeGrid.update(elapsedNow, this.shipPos, this.lastOrbitalTelemetry);
      }
    }

    if (this.spaceportTraffic) {
      const showPortTraffic = this.systemGroup.visible
        && !isMacroView
        && this.camera.position.distanceTo(this._spaceportAnchor) < 520;
      this.spaceportTraffic.group.visible = showPortTraffic;
      if (showPortTraffic) {
        this.spaceportTraffic.update(dt, this.clock.elapsedTime);
      }
    }
    if (this.ringWondersPhenomena) {
      const ringSurfDist = Number.isFinite(this.ringLodState?.camDist) ? this.ringLodState.camDist : 9999;
      const forceRingShow = Boolean(this.ringRailTour?.active);
      const showRingWonders = this.systemGroup.visible && !isMacroView && (forceRingShow || ringSurfDist <= 680);
      const showRingMicroFx = this.systemGroup.visible && !isMacroView && (forceRingShow || ringSurfDist <= 340);
      this.ringWondersPhenomena.group.visible = showRingWonders;
      if (this.ringAirMotes) this.ringAirMotes.visible = showRingMicroFx;
      if (this.ringInnerWarpBeacon) this.ringInnerWarpBeacon.visible = showRingMicroFx;
      if (this.resonanceController?.group) this.resonanceController.group.visible = showRingMicroFx;
      if (showRingWonders) {
        this.ringWondersPhenomena.update(dt, this.clock.elapsedTime);
      }
    }
    // 远距高光衰减：Elysanthem 准晶核心光晕与点光源按相机距离自然减弱，远处温和克制、近处璀璨
    if (this._elysanthemHaloRef && this.systemGroup.visible) {
      const dEly = this.camera.position.distanceTo(this._elysanthemHaloRef.anchor);
      const atten = THREE.MathUtils.clamp(1.0 - THREE.MathUtils.smoothstep(dEly, 240, 980), 0.0, 1.0);
      this._elysanthemHaloRef.halo.visible = !isMacroView && atten > 0.03;
      this._elysanthemHaloRef.halo.scale.setScalar(0.45 + 0.55 * atten);
      this._elysanthemHaloRef.light.intensity = isMacroView ? 0 : 2.2 * atten;
    }
    if (this._ringMegaKeyLight && this._ringMegaBounceLight && this._ringMegaWarmRim) {
      const tod = this.ringRailTour?.active ? this.ringRailTour.getTimeOfDaySpec?.() : null;
      const todRate = 1 - Math.exp(-Math.min(0.1, rawDt) * 3.8);
      this._ringTodColorTmp.setHex(tod ? tod.keyColor : 0xfff1d6);
      this._ringMegaKeyLight.color.lerp(this._ringTodColorTmp, todRate);
      this._ringMegaKeyLight.intensity = THREE.MathUtils.lerp(this._ringMegaKeyLight.intensity, tod ? tod.keyIntensity : 1.55, todRate);
      this._ringTodColorTmp.setHex(tod ? tod.bounceColor : 0x4b94e0);
      this._ringMegaBounceLight.color.lerp(this._ringTodColorTmp, todRate);
      this._ringMegaBounceLight.intensity = THREE.MathUtils.lerp(this._ringMegaBounceLight.intensity, tod ? tod.bounceIntensity : 0.52, todRate);
      this._ringTodColorTmp.setHex(tod ? tod.rimColor : 0xffcb78);
      this._ringMegaWarmRim.color.lerp(this._ringTodColorTmp, todRate);
      this._ringMegaWarmRim.intensity = THREE.MathUtils.lerp(this._ringMegaWarmRim.intensity, tod ? tod.rimIntensity : 0.92, todRate);
    }
    if (this.galaxyGroup.visible && this.galaxySpinGroup) {
      this.galaxySpinGroup.rotation.y += dt * 0.016;
    }

    let desiredCamPos;
    let desiredLook;
    let snapDive = false;
    let lowPassTracking = 0;
    let ringDiveUp = null;
    let limbUp = null;
    let railTourFov = null;
    if (this.warpState !== 'idle') {
      desiredCamPos = this.warpFrame.eye;
      desiredLook = this.warpFrame.look;
      snapDive = true;
    } else if (this.homeportArrival) {
      const state = this.homeportArrival;
      desiredCamPos = state.worldEye;
      desiredLook = state.worldAim;
      ringDiveUp = state.worldUp;
      this.camera.fov = state.fov;
      this.camera.updateProjectionMatrix();
      snapDive = true;
    } else if (this.telescopeTarget) {
      // 深空望远镜凝视观测：保持当前相机位置，平滑转向选中的河外深空天体并拉近焦距
      desiredCamPos = this.camera.position.clone();
      desiredLook = this.camera.position.clone().addScaledVector(this.telescopeTarget.dir, 1200);
    } else if (this.ringRailTour?.active && this.homeportRingRoot && this.warpState === 'idle') {
      const prevLm = this.ringRailTour.getState().landmarkTitle;
      const railPose = this.ringRailTour.update(Math.min(0.1, rawDt), this.homeportRingRoot);
      if (railPose) {
        desiredCamPos = railPose.camPos;
        desiredLook = railPose.camLook;
        ringDiveUp = railPose.camUp;
        railTourFov = railPose.fov;
        this._lastRailTourFov = railPose.fov;
        snapDive = true;
        if (railPose.craftMode === 'ship' && railPose.shipWorldPos && railPose.shipWorldQuat) {
          this.shipGroup.visible = true;
          this.shipPos.copy(railPose.shipWorldPos);
          this.shipGroup.position.copy(railPose.shipWorldPos);
          this.shipGroup.quaternion.copy(railPose.shipWorldQuat);
          this.flightAttitude.copy(railPose.shipWorldQuat);
          this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude);
        } else {
          this.shipGroup.visible = false;
        }
        if (this.ringCityGroup) this.ringCityGroup.visible = true;
        if (this.ringTrafficGroup) this.ringTrafficGroup.visible = true;
      }
      if (this.ringRailTour.getState().landmarkTitle !== prevLm) {
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.voyagerTour?.isActive() && this.warpState === 'idle') {
      this.systemGroup.visible = true;
      this.shipGroup.visible = true;
      const vt = this.voyagerTour.update(rawDt);
      if (vt && vt.active) {
        this.shipPos.copy(vt.shipPos);
        this.shipGroup.position.copy(vt.shipPos);
        this.shipGroup.quaternion.copy(vt.shipQuaternion);
        this.previousFlightPos.copy(vt.shipPos);
        this.flightRenderOffset.set(0, 0, 0);
        this.shipYaw = vt.shipYaw;
        this.shipPitch = vt.shipPitch;
        this.shipRoll = vt.shipRoll;
        this.shipForward.copy(vt.shipForward);
        desiredCamPos = vt.cameraPos;
        desiredLook = vt.cameraLookAt;
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, vt.cameraFov, 1 - Math.exp(-rawDt * 6));
        this.camera.updateProjectionMatrix();
        snapDive = true;
      }
    } else if (this.intraWarp?.active && this.warpState === 'idle') {
      const iw = this.intraWarp;
      // On a cold chart entry the GLBs load independently. Render the launch
      // pose while they link, with a timeout for slow or unavailable assets.
      if (iw.aligning) {
        const now = performance.now();
        iw.alignDeadline ??= now + 2400;
        const awaitingHull = this.carrierPending || this.carrierModel?.visible === false;
        const awaitingRing = !this.cityStats && !this.homeportCityFailed;
        iw.aligning = now < iw.alignDeadline && (awaitingHull || awaitingRing);
      }
      if (!iw.aligning) iw.t = Math.min(iw.dur, iw.t + Math.min(0.08, rawDt));
      const u = iw.t / iw.dur;
      // S 型超光速加速度曲线：起步蓄力 -> 中段超高速掠过沿途行星/恒星 -> 末端震撼骤停制动
      const ease = u < 0.5
        ? 4 * u * u * u
        : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const speedEnv = Math.sin(u * Math.PI);

      const curPos = iw.curve.getPointAt(ease);
      const tan = iw.curve.getTangentAt(Math.min(0.999, ease)).normalize();
      if (iw.port) {
        const live = iw.port.getWorldPosition(new THREE.Vector3());
        curPos.addScaledVector(live.clone().sub(iw.targetPos),ease);
        const inbound = live.sub(curPos).normalize();
        tan.lerp(inbound,iw.fromRingChart ? 1 : THREE.MathUtils.smoothstep(u,.46,.96)).normalize();
      }
      // Moons and planets keep orbiting during the jump. Track their actual
      // arrival position and ease out of the curve looking at the destination.
      if (iw.anchor) {
        const live = iw.anchor.mesh.position;
        curPos.addScaledVector(live.clone().sub(iw.targetPos), ease);
        const heading = iw.pass?.aim ?? live.clone().sub(curPos).normalize();
        tan.lerp(heading,THREE.MathUtils.smoothstep(u,.72,.995)).normalize();
      }
      this.shipPos.copy(curPos);
      this.shipGroup.position.copy(curPos);
      this.previousFlightPos.copy(curPos);
      this.flightRenderOffset.set(0, 0, 0);
      this.shipYaw = Math.atan2(-tan.x, -tan.z);
      this.shipPitch = Math.asin(THREE.MathUtils.clamp(tan.y, -0.82, 0.82));
      this.shipRoll = Math.sin(u * Math.PI * 2.0) * 0.14 * speedEnv;
      this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
      this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
      this.flightAttitude.setFromEuler(this.flightEuler);
      this.shipForward.copy(tan);
      if (u < .18) {
        this.shipGroup.quaternion.slerpQuaternions(iw.launchAttitude,this.flightAttitude,
          THREE.MathUtils.smoothstep(u,0,.18));
      }

      // 保持 systemGroup 100% 可见，让星系内其他行星、卫星、巨环与恒星以真实 3D 透视从飞船两侧呼啸掠过！
      this.systemGroup.visible = true;
      for (const m of this.warpGlowMats) m.emissiveIntensity = 1.5 + speedEnv * 2.2;
      this.#advanceWarpBolts(curPos,rawDt,speedEnv*speedEnv);
      advanceExitRing(this.warpExitRing,(u-.72)/.28,this.camera.aspect,this.warpBoltUniforms,true);
      if (this.atmoDiveFx) {
        this.atmoDiveFx.group.visible = speedEnv > 0.12 && this.cameraMode !== 'bridge';
        this.atmoDiveFx.shockU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.trailU.uTime.value = this.clock.elapsedTime || 0;
        this.atmoDiveFx.shockU.uIntensity.value = speedEnv * 0.58;
        this.atmoDiveFx.trailU.uIntensity.value = speedEnv * 0.92;
      }

      const scale = iw.pass ? passScale(iw.pass,(u-.65)/.35) : 1;
      if (iw.pass) this.shipGroup.scale.setScalar(this.shipScale * scale);
      const warpCamDist = (iw.port ? 12.8+speedEnv*2.8 : 14.5 + speedEnv * 1.2) * scale;
      const shake = speedEnv * (iw.port ? 0 : 0.045);
      desiredCamPos = curPos.clone()
        .addScaledVector(tan, -warpCamDist)
        .addScaledVector(this.worldUp, (2.2 - speedEnv * 0.5) * scale)
        .add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
      desiredLook = curPos.clone().addScaledVector(tan, 85.0);
      if (iw.port) {
        // Cut across the ship's quarter on approach, without pitching the
        // ring out of the vertical field of view. Settle at the chase mount.
        const arc = speedEnv*speedEnv;
        const side = new THREE.Vector3().crossVectors(tan,this.worldUp).normalize();
        desiredCamPos.addScaledVector(side,arc*4.1).addScaledVector(this.worldUp,.48+arc*2.7);
        desiredLook.addScaledVector(side,-arc*3.2).addScaledVector(this.worldUp,1.4);
      }
      const localFov = THREE.MathUtils.lerp(46.5, iw.port ? 56 : 78, Math.pow(speedEnv, 0.85));
      this.camera.fov = u < 0.24
        ? this.warpFrame.local(curPos,this.camera.aspect,u/0.24,desiredCamPos,desiredLook,localFov)
        : localFov;
      this.camera.updateProjectionMatrix();
      snapDive = true;

      if (iw.t >= iw.dur) {
        this.intraWarp = null;
        if (this.warpBolts) this.warpBolts.visible = false;
        if (this.warpBoltUniforms) this.warpBoltUniforms.uOpacity.value = 0;
        if (this.atmoDiveFx) this.atmoDiveFx.group.visible = false;
        for (const m of this.warpGlowMats) m.emissiveIntensity = 0.72;
        if (iw.pass) {
          this.skyPass = iw.pass;
          this.lockedWonderId = iw.pass.id;
          pointShip(this,iw.pass.aim);
        }
        this.#syncFlightStateAfterScriptedPose();
        if (this.cameraMode !== 'bridge') this.setCameraMode('chase', { dist: iw.port ? 12.8 : 16.5 });
        this.#beginDiveExitTransition(0.95);
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.ringDive?.active && this.homeportRingRoot && this.warpState === 'idle') {
      if (!this.ringDive.paused) {
        this.ringDive.u = Math.min(1.0, this.ringDive.u + Math.min(0.12, rawDt) / this.ringDive.dur);
      }
      const pose = this.#evalRingDive(this.ringDive.mode || 'high-to-low', this.ringDive.u);
      this.ringDive.r = pose.r;
      this.ringDive.y = pose.y ?? 0;
      this._ringDiveThrustBoost = pose.thrustBoost;
      this.#applyRingDivePose(pose);
      if (this.cameraMode === 'bridge') {
        // 支持在内部准晶星核全景控制视角下直接亲历电影俯冲！
        this.shipGroup.updateMatrixWorld(true);
        const eyeLocal = (this.interiorBridge?.eyeLocal ?? new THREE.Vector3(0, 0.06, 0)).clone();
        const lookYaw = this.bridgeYawOffset;
        const lookPitch = this.bridgePitchOffset;
        const lookLocal = new THREE.Vector3(
          eyeLocal.x - Math.sin(lookYaw) * Math.cos(lookPitch) * 60,
          eyeLocal.y + Math.sin(lookPitch) * 60,
          eyeLocal.z - Math.cos(lookYaw) * Math.cos(lookPitch) * 60,
        );
        desiredCamPos = eyeLocal.applyMatrix4(this.shipGroup.matrixWorld);
        desiredLook = lookLocal.applyMatrix4(this.shipGroup.matrixWorld);
        ringDiveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.shipGroup.quaternion).normalize();
        snapDive = true;
      } else {
        desiredCamPos = pose.camWorld;
        desiredLook = pose.lookWorld;
        ringDiveUp = pose.camUpWorld;
        snapDive = this.ringDive.paused;
        lowPassTracking = pose.level;
      }
      if (!this.ringDive.paused && this.ringDive.u >= 1.0) {
        // 天穹俯冲贴地拉平后不再突然停下：无缝衔接环上星舰低空直飞，持续沿着 28,000 km 大地绕环巡航！
        const endTheta = pose.theta ?? 0;
        if (this.ringDive) this.ringDive.active = false;
        this.#syncFlightStateAfterScriptedPose();
        if (this.ringRailTour && this.homeportRingRoot) {
          this.ringRailTour.start({ routeId:'equator-express', craftMode:'ship', theta:endTheta, viewMode:'aerial' });
          this._lastRailTourFov = pose.fov;
        } else {
          if (this.cameraMode !== 'bridge') this.setCameraMode('chase', { dist: 16.5 });
          this.#beginDiveExitTransition(1.25);
        }
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.wonderDive?.active && this.warpState === 'idle') {
      if (!this.wonderDive.paused) {
        this.wonderDive.u = Math.min(1.0, this.wonderDive.u + Math.min(0.12, rawDt) / (this.wonderDive.dur || 17.0));
      }
      const journey = this.wonderDive.journey;
      const diveCtx = journey ? null : this.wonderDive.launch ?? this.#getWonderDiveContext();
      let pose = null;
      if (journey) {
        pose = journey.sample(this.wonderDive.u, this.camera.aspect, this.dysonArray?.group.rotation.y ?? 0);
        this.wonderDive.subtitle = pose.subtitle;
        this.flightRemainder = 0;
      } else if (this.wonderDive.bodyId) {
        const bodySpec = diveCtx.wonders.find((w) => w.id === this.wonderDive.bodyId);
        if (bodySpec) pose = sampleBodyShowcase(bodySpec, this.wonderDive.u, diveCtx);
      } else {
        pose = sampleWonderDive(this.currentSystemId, this.wonderDive.mode, this.wonderDive.u, diveCtx);
      }
      if (pose) {
        this._ringDiveThrustBoost = pose.thrustBoost ?? 0.65;
        this.#applyWonderDivePose(pose);
        if (journey) {
          this.flightAttitude.copy(this.shipGroup.quaternion);
          this.previousFlightPos.copy(this.shipPos);
          this.camera.up.copy(pose.camUpWorld);
          if (this.atmoDiveFx) {
            const fx = this.atmoDiveFx;
            fx.group.visible = this.cameraMode !== 'bridge';
            fx.shockU.uIntensity.value = 0;
            fx.trailU.uTime.value = this.clock.elapsedTime;
            fx.trailU.uIntensity.value = pose.thrustBoost*.61;
          }
        }
        if (journey && this.cameraMode === 'chase') {
          const range = this.camera.aspect < .8 ? 22 : 14;
          desiredCamPos = this.shipPos.clone().addScaledVector(pose.fwdWorld,-range);
          desiredCamPos.y += 2.9;
          desiredLook = this.shipPos.clone().addScaledVector(pose.fwdWorld,24);
          this.camera.up.copy(this.worldUp);
          this.camera.fov = 59;
          this.camera.updateProjectionMatrix();
        } else if (this.cameraMode === 'bridge') {
          if (journey) {
            this.camera.fov = 74;
            this.camera.updateProjectionMatrix();
          }
          this.shipGroup.updateMatrixWorld(true);
          const eyeLocal = (this.interiorBridge?.eyeLocal ?? new THREE.Vector3(0, 0.06, 0)).clone();
          const lookYaw = this.bridgeYawOffset;
          const lookPitch = this.bridgePitchOffset;
          const lookLocal = new THREE.Vector3(
            eyeLocal.x - Math.sin(lookYaw) * Math.cos(lookPitch) * 60,
            eyeLocal.y + Math.sin(lookPitch) * 60,
            eyeLocal.z - Math.cos(lookYaw) * Math.cos(lookPitch) * 60,
          );
          desiredCamPos = eyeLocal.applyMatrix4(this.shipGroup.matrixWorld);
          desiredLook = lookLocal.applyMatrix4(this.shipGroup.matrixWorld);
          ringDiveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.shipGroup.quaternion).normalize();
          snapDive = true;
        } else {
          desiredCamPos = pose.camWorld;
          desiredLook = pose.lookWorld;
          ringDiveUp = pose.camUpWorld;
          // Lock the last remaining roll lag only for paired, parked seasonal exposures.
          if (pose.cloudRelief || pose.oceanica) this.camera.up.copy(pose.camUpWorld);
          if (pose.packLead || pose.heliosSpokes) this.camera.up.copy(pose.camUpWorld);
          if (pose.umbraRing && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.ashIsland) this.camera.up.copy(pose.camUpWorld);
          if (pose.binaryFront && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.darkDeposit && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.cryoVeil && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.frostRebound && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.slideRunout) this.camera.up.copy(pose.camUpWorld);
          if (pose.mareBreach && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.mesaLights && this.wonderDive.paused) this.camera.up.copy(pose.camUpWorld);
          if (pose.dustFan) this.camera.up.copy(pose.camUpWorld);
          if (pose.twinTransit) this.camera.up.copy(pose.camUpWorld);
          snapDive = pose.oceanica === true || this.wonderDive.mode === 'dyson-weave' || Boolean(this.wonderDive.paused) || pose.pilgrimComet === true || pose.hephaistos === true || pose.redSand === true || pose.olympusFlow === true || pose.outerAzure === true || pose.beltSurvey === true || pose.ironBasin === true || pose.cassiniAsh === true || pose.cloudRelief === true || pose.carinaPolar === true || pose.outerShape === true || pose.amberClouds === true || pose.dysonComet === true || pose.heliosSpokes === true || pose.umbraRing === true || pose.riftLake === true || pose.tidalOffset === true || pose.ashIsland === true || pose.binaryFront === true || pose.darkDeposit === true || pose.cryoVeil === true || pose.frostRebound === true || pose.slideRunout === true || pose.mareBreach === true || pose.mesaLights === true || pose.dustFan === true || pose.twinTransit === true;
        }
        if (journey) snapDive = true;
        if (!this.wonderDive.paused && this.wonderDive.u >= 1.0) {
          // 场景跟随结束后彻底同步物理状态并平稳悬停在安全轨道，切回干净追尾视角，彻底根除卡住与闪烁
          this.wonderDive.active = false;
          this.wonderDive.bodyId = null;
          this.#syncFlightStateAfterScriptedPose();
          if (this.cameraMode !== 'bridge') this.setCameraMode('chase', { dist: 16.5 });
          this.#beginDiveExitTransition(1.25);
          this.onStateChange?.(this.getStatus());
        }
      } else {
        this.wonderDive.active = false;
        this.wonderDive.bodyId = null;
      }
    } else if (this.diveState?.active && this.warpState === 'idle') {
      // 点击星系标牌后的「星舰+镜头同步俯冲飞近」平滑过场，结束后无缝落入轮换后的星舰近景机位
      const dv = this.diveState;
      dv.t = Math.min(dv.dur, dv.t + Math.min(0.18, rawDt));
      const u = dv.t / dv.dur;
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.shipPos.lerpVectors(dv.startShipPos, dv.endShipPos, ease);
      if (dv.followBody) {
        // The endpoint already includes ease * drift. Ease in the remainder
        // before the close pass, without moving the initial overview or ship.
        // A long first frame can already pass the normal carry threshold.
        // Preserve the original first step, then bring the ship along.
        const carry = dv.followBody.firstTime !== undefined && dv.t > 0
          ? THREE.MathUtils.smoothstep(dv.t - (dv.followBody.firstTime ??= dv.t), 0, .08) - ease
          : (1 - ease) * THREE.MathUtils.smoothstep(u, .08, .18);
        this.shipPos.addScaledVector(dv.followBody.drift, carry);
        // Clear the companion's orbit at mid-approach; keep both endpoints.
        if (dv.followBody.paired) this.shipPos.y += 20 * 4 * ease * (1 - ease);
      }
      this.shipGroup.position.copy(this.shipPos);
      this.shipYaw = dv.endShipYaw;
      this.shipPitch = dv.endShipPitch ?? 0;
      this.shipRoll = dv.sideSign * Math.sin(u * Math.PI) * 0.28;
      this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
      desiredCamPos = new THREE.Vector3().lerpVectors(dv.startCamPos, dv.endCamPos, ease);
      if (dv.followBody?.eyeLift) desiredCamPos.y += Math.min(168, dv.followBody.eyeLift * 4 * ease * (1 - ease));
      desiredLook = new THREE.Vector3().lerpVectors(dv.startLook, dv.endLook, ease);
      snapDive = true;
      if (dv.t >= dv.dur) {
        const finishedRig = dv.rig;
        this.diveState = null;
        this.shipRoll = 0;
        this.setCameraMode('cruise', { rig: finishedRig });
        this.colonyView = dv.colonyView ?? null;
      }
    } else if (this.cameraMode === 'scenic' && this.warpState === 'idle') {
      // 可交互纯享摄影赏析模式：支持滚轮调距 (2.8..18.0) 与拖拽微调，松手后在玩家角度基础上极轻柔慢速自转
      this.scenicAutoPhase += dt * 0.08;
      const orbitA = this.shipYaw + this.scenicYaw + this.scenicAutoPhase;
      const dist = THREE.MathUtils.clamp(this.scenicDist || 6.8, 1.5, 28.0);
      const cp = Math.cos(this.scenicPitch);
      desiredCamPos = new THREE.Vector3(
        this.shipPos.x + Math.sin(orbitA) * cp * dist,
        this.shipPos.y + Math.sin(this.scenicPitch) * dist,
        this.shipPos.z + Math.cos(orbitA) * cp * dist,
      );
      desiredLook = new THREE.Vector3(
        this.shipPos.x - Math.sin(orbitA) * 0.22,
        this.shipPos.y + 0.12,
        this.shipPos.z - Math.cos(orbitA) * 0.22,
      );
    } else if (this.cameraMode === 'bridge') {
      // ELYSANTHEM 准晶星核 360° 全景控制舱第一人称眼位（严格锚定球心，窗外三叶白玉环带与星芒实时旋转）
      this.shipGroup.updateMatrixWorld(true);
      const eyeLocal = (this.interiorBridge?.eyeLocal ?? new THREE.Vector3(0, 0.06, 0)).clone();
      const lookYaw = this.bridgeYawOffset;
      const lookPitch = this.bridgePitchOffset;
      const lookLocal = new THREE.Vector3(
        eyeLocal.x - Math.sin(lookYaw) * Math.cos(lookPitch) * 60,
        eyeLocal.y + Math.sin(lookPitch) * 60,
        eyeLocal.z - Math.cos(lookYaw) * Math.cos(lookPitch) * 60,
      );
      desiredCamPos = eyeLocal.applyMatrix4(this.shipGroup.matrixWorld);
      desiredLook = lookLocal.applyMatrix4(this.shipGroup.matrixWorld);
      ringDiveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.shipGroup.quaternion).normalize();
      snapDive = true;
    } else if (this.cameraMode === 'galaxy' && this.warpState === 'idle') {
      // 河系宏观 3D 俯瞰（360° 自由环绕棒旋银河系 + 滚轮缩放）
      const r = this.galOrbitDist * this.#galaxyFraming();
      const cp = Math.cos(this.galOrbitPitch);
      desiredCamPos = new THREE.Vector3(
        Math.sin(this.galOrbitYaw) * cp * r,
        Math.sin(this.galOrbitPitch) * r,
        Math.cos(this.galOrbitYaw) * cp * r,
      );
      desiredLook = new THREE.Vector3(0, 0, 0);
    } else if (this.cameraMode === 'system' && this.warpState === 'idle') {
      const si = this.sysIntro;
      const c = this.sysOrbitCenter;
      if (si.active) si.t = Math.min(si.dur, si.t + dt);
      if (si.active && si.anchor) {
        this.warpFrame.reveal(si.t / si.dur, si.anchor, c);
        this.camera.fov = THREE.MathUtils.lerp(si.startFov,46,THREE.MathUtils.smootherstep(si.t,0,2)) + this.warpFrame.lens;
        this.camera.updateProjectionMatrix();
        desiredCamPos = this.warpFrame.eye;
        desiredLook = this.warpFrame.look;
        const orbit = this.warpFrame.orbit;
        this.sysOrbitYaw = orbit.theta;
        this.sysOrbitPitch = Math.PI / 2 - orbit.phi;
        this.sysOrbitDist = orbit.radius;
        snapDive = true;
      } else {
        if (si.active) {
          const ease = 1 - Math.pow(1 - si.t / si.dur, 3);
          this.sysOrbitYaw = THREE.MathUtils.lerp(si.fromYaw, si.toYaw, ease);
          this.sysOrbitPitch = THREE.MathUtils.lerp(si.fromPitch, si.toPitch, ease);
          this.sysOrbitDist = THREE.MathUtils.lerp(si.fromDist, si.toDist, ease);
        }
        desiredCamPos = new THREE.Vector3().setFromSphericalCoords(
          this.sysOrbitDist, Math.PI / 2 - this.sysOrbitPitch, this.sysOrbitYaw,
        ).add(c);
        desiredLook = c;
      }
      if (si.active && si.t >= si.dur) {
        si.active = false;
        if (si.pilot) {
          // The camera has backed out to the system, the ship is still at
          // the end of its flyby with the same heading and local frame.
          this.shipPos.copy(si.anchor).add(si.pilot.berth);
          this.previousFlightPos.copy(this.shipPos);
          this.flightAttitude.copy(si.pilot.attitude);
          this.flightEuler.setFromQuaternion(this.flightAttitude,'YXZ');
          this.shipYaw=this.flightEuler.y;
          this.shipPitch=this.flightEuler.x;
          this.shipRoll=this.shipManualRoll=this.flightEuler.z;
          this.shipForward.set(0,0,-1).applyQuaternion(this.flightAttitude);
          this.flightVelocity.set(0,0,0);
          this.flightSpeed=0;
          this.arrivalBodyId=si.shot?.subject ?? null;
          this.lockedWonderId=this.arrivalBodyId;
          this.shipGroup.visible=false;
          si.pilot=null;
        }
      }
    } else if (this.currentSystemId === 'imperial-core' && this.colonyView && this.cameraMode === 'cruise' && this.warpState === 'idle') {
      desiredCamPos = this.colonyView.position;
      desiredLook = this.colonyView.target;
    } else if (this.currentSystemId === 'imperial-core' && this.colonyShotOverride === 'wide' && this.warpState === 'idle') {
      // 镜头 A：帝国核心中转基地广角全景
      desiredCamPos = new THREE.Vector3(-52, 26, 54);
      desiredLook = new THREE.Vector3(12, 16, -152);
    } else if (this.currentSystemId === 'imperial-core' && undockCam && this.warpState === 'idle') {
      // 帝国核心出航镜头，追尾落位正对中转基地
      desiredCamPos = undockCam.camGoalPos;
      desiredLook = undockCam.camGoalLook;
    } else if (this.shipCloseInspect && this.warpState === 'idle') {
      // 「完全靠近 · 微距鉴赏」模式：严格对心、360° 无回正自由环绕，支持贴近至 0.32u 直视准晶星核；按下推进键自动退出
      if (input.forward || input.back || input.left || input.right || this.impulseLevel > 0) {
        this.shipCloseInspect = false;
        this.onStateChange?.(this.getStatus());
      }
      const d = THREE.MathUtils.clamp(this.closeInspectDist || 1.08, 0.32, 12.0);
      const orbitYaw = this.shipYaw + (this.closeInspectYaw || 0);
      const orbitPitch = THREE.MathUtils.clamp(this.closeInspectPitch || 0.24, -1.46, 1.46);
      const cp = Math.cos(orbitPitch);
      desiredCamPos = new THREE.Vector3(
        this.shipPos.x + Math.sin(orbitYaw) * cp * d,
        this.shipPos.y + Math.sin(orbitPitch) * d,
        this.shipPos.z + Math.cos(orbitYaw) * cp * d,
      ).add(this.flightRenderOffset);
      desiredLook = this.shipPos.clone().add(this.flightRenderOffset);
    } else if (this.cameraMode === 'chase' && this.warpState === 'idle') {
      // 固定第三人称追尾视角：支持超近距平滑对心贴近飞船，中远距稳固锚定在正后上方
      const isSteering = Boolean(input.forward || input.back || input.left || input.right || input.up || input.down
        || input.yawLeft || input.yawRight || input.pitchUp || input.pitchDown);
      this._chaseLookIdle = (this._chaseLookIdle || 0) + dt;
      if (this._chaseLookIdle > (isSteering ? 0.45 : 1.35)) {
        const recenter = 1 - Math.exp(-dt * (isSteering ? 5.5 : 3.2));
        this.chaseLookYaw = THREE.MathUtils.lerp(this.chaseLookYaw || 0, 0, recenter);
        this.chaseLookPitch = THREE.MathUtils.lerp(this.chaseLookPitch || 0, 0, recenter);
        if (Math.abs(this.chaseLookYaw) < 0.002) this.chaseLookYaw = 0;
        if (Math.abs(this.chaseLookPitch) < 0.002) this.chaseLookPitch = 0;
      }
      const shipFwd = this.shipForward.clone().normalize();
      const shipUpLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(this.flightAttitude).lerp(this.worldUp, 0.62).normalize();
      const shipRightLocal = new THREE.Vector3().crossVectors(shipFwd, shipUpLocal);
      if (shipRightLocal.lengthSq() < 1e-4) shipRightLocal.set(1, 0, 0);
      else shipRightLocal.normalize();
      const orthoUp = new THREE.Vector3().crossVectors(shipRightLocal, shipFwd).normalize();

      const lookDir = shipFwd.clone();
      if (this.chaseLookYaw) {
        lookDir.applyAxisAngle(orthoUp, this.chaseLookYaw);
      }
      if (this.chaseLookPitch) {
        const pitchAxis = new THREE.Vector3().crossVectors(lookDir, orthoUp).normalize();
        lookDir.applyAxisAngle(pitchAxis, -this.chaseLookPitch);
      }
      lookDir.normalize();

      const speedPull = chaseSpeedRatio * (this.manualArrival ? 1.35 : 3.8);
      const effDist = (this.chaseDist || 19.5) + speedPull;
      const ultraClose = THREE.MathUtils.smoothstep(effDist, 0.72, 4.8);
      const closeFactor = THREE.MathUtils.smoothstep(effDist, 2.8, 12.0);
      const camHeight = THREE.MathUtils.lerp(0.05, THREE.MathUtils.lerp(0.45, Math.max(2.6, effDist * 0.21), closeFactor), ultraClose);
      const lookAhead = THREE.MathUtils.lerp(0.0, THREE.MathUtils.lerp(4.0, 54.0, closeFactor), ultraClose);
      const lookUp = THREE.MathUtils.lerp(0.0, THREE.MathUtils.lerp(0.18, 1.4, closeFactor), ultraClose);
      desiredCamPos = this.shipPos.clone()
        .addScaledVector(lookDir, -effDist)
        .addScaledVector(orthoUp, camHeight)
        .add(this.flightRenderOffset);
      desiredLook = this.shipPos.clone()
        .addScaledVector(shipFwd, lookAhead)
        .addScaledVector(orthoUp, lookUp)
        .add(this.flightRenderOffset);
      if(this.manualArrival && this.arrivalBodyId && this.lockedWonderId===this.arrivalBodyId &&
          !this.lensMotion?.matches && !this.skyPass && !this.flightController.autopilot.active &&
          !this.carrierAtBerth && !this.focusMode && effDist>6 &&
          Math.abs(this.chaseLookYaw||0)+Math.abs(this.chaseLookPitch||0)<.02){
        const body=this.lensBodies?.find(b=>!b.landmark && b.id===this.arrivalBodyId);
        if(body)limbUp=frameLimb(desiredCamPos,desiredLook,this.shipPos,body,shipFwd,orthoUp);
      }
    } else if (this.cameraMode === 'flyby' && !this.flybyManual && this.warpState === 'idle') {
      this.flybyTime += dt;
      if (this.currentSystemId === 'imperial-core') {
        // 镜头 B：港内侧向横向掠过（近景船队、中景居住环、远景都市星）
        const pT = Math.min(this.flybyTime, 8.0) / 8.0;
        desiredCamPos = new THREE.Vector3(-90 + pT * 46, 22 + pT * 5, -72 - pT * 10);
        desiredLook = new THREE.Vector3(-42 + pT * 34, 18 - pT * 1.0, -148);
      } else {
        const dynYaw = this.shipYaw + 0.62 + this.flybyTime * 0.14;
        desiredCamPos = new THREE.Vector3(
          this.shipPos.x + Math.sin(dynYaw) * Math.cos(0.12) * 13.5,
          this.shipPos.y + Math.sin(0.12) * 13.5 + 1.6,
          this.shipPos.z + Math.cos(dynYaw) * Math.cos(0.12) * 13.5,
        );
        desiredLook = new THREE.Vector3(this.shipPos.x - Math.sin(this.shipYaw) * 10, this.shipPos.y + 0.6, this.shipPos.z - Math.cos(this.shipYaw) * 10);
      }
    } else if (this.currentSystemId === 'imperial-core' && Math.abs(this.camYawOffset - 0.36) < 0.01 && Math.abs(this.shipYaw + 0.20) < 0.02 && this.warpState === 'idle') {
      // 帝国核心默认稳态黄金三角巡航（收纳基地和都市星）
      desiredCamPos = new THREE.Vector3(this.shipPos.x + 6.8, this.shipPos.y + 3.8, this.shipPos.z + 24.5);
      desiredLook = new THREE.Vector3(this.shipPos.x + 8.5, this.shipPos.y + 10.5, this.shipPos.z - 68.0);
    } else if (this.currentSystemId === 'carina-pillars' && Math.abs(this.camYawOffset) < 0.01 && Math.abs(this.shipYaw + 0.34) < 0.01 && this.warpState === 'idle') {
      // 带环巨星长焦抵达构图：侧后视角舰体左下暗空，巨星与斜环占中右侧半幅至三分之二，冰卫星前景右下
      desiredCamPos = new THREE.Vector3(this.shipPos.x + 2.8, this.shipPos.y + 2.2, this.shipPos.z + 23.0);
      desiredLook = new THREE.Vector3(this.shipPos.x + 26.5, this.shipPos.y + 4.2, this.shipPos.z - 105.0);
    } else {
      // 左下黄金分割位电影偏轴跟拍 + 转向惯性侧滑 + 推进档位微震感
      const totalYaw = this.shipYaw + this.camYawOffset;
      const fwdX = -Math.sin(totalYaw);
      const fwdZ = -Math.cos(totalYaw);
      const rightX = Math.cos(totalYaw);
      const rightZ = -Math.sin(totalYaw);
      const precision = input.fine || Boolean(this.carrierAtBerth);
      const bankLag = precision ? 0 : this.shipRoll * 2.8;
      const thrustVib = (!precision && this.warpState === 'idle' && this.impulseLevel >= 2)
        ? Math.sin(this.clock.elapsedTime * 34.0) * 0.018 * (this.impulseLevel - 1)
        : 0;
      const ultraClose = THREE.MathUtils.smoothstep(this.camDist, 0.72, 4.6);
      const closeScale = THREE.MathUtils.smoothstep(this.camDist, 2.6, 11.0);
      const sideBias = (this.cruiseSideBias ?? 2.6) * closeScale * ultraClose;
      const baseH = (this.carrierAtBerth ? 0.73 : 1.65) * THREE.MathUtils.lerp(0.24, 1.0, closeScale) * ultraClose;
      desiredCamPos = new THREE.Vector3(
        this.shipPos.x - fwdX * Math.cos(this.camPitch) * this.camDist + rightX * (sideBias + bankLag * closeScale),
        this.shipPos.y + Math.sin(this.camPitch) * this.camDist + baseH + thrustVib,
        this.shipPos.z - fwdZ * Math.cos(this.camPitch) * this.camDist + rightZ * (sideBias + bankLag * closeScale),
      );
      const lookAhead = (precision ? 14 : THREE.MathUtils.lerp(3.5, 46, closeScale)) * ultraClose;
      const lookYOff = (precision ? 0.38 : 3.8) * THREE.MathUtils.lerp(0.08, 1.0, closeScale) * ultraClose;
      desiredLook = new THREE.Vector3(
        this.shipPos.x + fwdX * lookAhead + rightX * (sideBias * 0.9 - bankLag * 0.6 * closeScale),
        this.shipPos.y + lookYOff + this.shipForward.y * lookAhead,
        this.shipPos.z + fwdZ * lookAhead + rightZ * (sideBias * 0.9 - bankLag * 0.6 * closeScale),
      ).add(this.flightRenderOffset);
      desiredCamPos.add(this.flightRenderOffset);

      // 「入环震撼视角」：以玩家飞船前进方向为主导并让飞船稳居前景，柔和叠加广角巨物构图，绝不强抢驾驶方向感
      if (this.ringEntryBlend > 0.01 && ringEntryAimWorld) {
        const toRing = ringEntryAimWorld.clone().sub(this.shipPos).normalize();
        const refUp = ringEntryUpWorld || this.worldUp;
        const guideWeight = this.ringEntryInAir ? 0.16 : 0.42;
        const blendedDir = this.shipForward.clone().lerp(toRing, guideWeight).normalize();
        const sideDir = new THREE.Vector3().crossVectors(blendedDir, refUp);
        if (sideDir.lengthSq() < 1e-4) sideDir.copy(this.shipRight);
        else sideDir.normalize();
        const localUp = new THREE.Vector3().crossVectors(sideDir, blendedDir).normalize();
        const aweCamPos = this.shipPos.clone()
          .addScaledVector(blendedDir, -11.8)
          .addScaledVector(sideDir, 1.4)
          .addScaledVector(localUp, 1.6);
        const aweLook = this.shipPos.clone()
          .addScaledVector(blendedDir, 145.0)
          .addScaledVector(localUp, 9.0);
        const camBlend = this.ringEntryBlend * (this.ringEntryInAir ? 0.55 : 0.72);
        desiredCamPos.lerp(aweCamPos, camBlend);
        desiredLook.lerp(aweLook, camBlend);
      }

      // 低轨「总观渺小感（Overview Effect）」× 行星晨昏线与远方太阳同框构图
      const orbTel = this.lastOrbitalTelemetry;
      const isParkingOrbit = this.orbitalController?.state === ORBITAL_STATES.PARKING_ORBIT;
      const ovRaw = orbTel?.overviewFactor ?? 0;
      const ov = isParkingOrbit ? Math.max(ovRaw, 0.96) : ovRaw;
      if (ov > 0.05 && orbTel?.hostBody && this.ringEntryBlend < 0.15) {
        const hostCenter = new THREE.Vector3(orbTel.hostBody.pos.x, orbTel.hostBody.pos.y, orbTel.hostBody.pos.z);
        const hostRadius = orbTel.hostBody.radius || 22;
        const starAnchor = this.primaryStarPos || this.sunKeyLight.position;
        const radialUp = this.shipPos.clone().sub(hostCenter).normalize();
        const sunDirFromPlanet = starAnchor.clone().sub(hostCenter).normalize();
        const toSun = starAnchor.clone().sub(this.shipPos).normalize();
        const sunSide = new THREE.Vector3().crossVectors(toSun, radialUp);
        if (sunSide.lengthSq() < 1e-4) {
          sunSide.crossVectors(this.shipForward, radialUp);
        }
        sunSide.normalize();
        const yawRot = new THREE.Quaternion().setFromAxisAngle(radialUp, this.camYawOffset * 0.85);
        const backFromSun = toSun.clone().negate().applyQuaternion(yawRot);
        const sideFromSun = sunSide.clone().applyQuaternion(yawRot);

        const ovCamPos = this.shipPos.clone()
          .addScaledVector(backFromSun, 14.5)
          .addScaledVector(radialUp, 4.6 + this.camPitch * 4.2)
          .addScaledVector(sideFromSun, 3.8);

        // 取行星向阳晨昏大气边缘点与远方主星方向的平衡中间视角，让行星晨昏大气弧面与太阳光芒稳稳同框
        const planetLimb = hostCenter.clone()
          .addScaledVector(radialUp, hostRadius * 0.86)
          .addScaledVector(sunDirFromPlanet, hostRadius * 0.32);
        const dirToLimb = planetLimb.clone().sub(ovCamPos).normalize();
        const dirToStar = starAnchor.clone().sub(ovCamPos).normalize();
        const aimDir = dirToLimb.clone().multiplyScalar(0.42).addScaledVector(dirToStar, 0.58).normalize();
        const ovLook = ovCamPos.clone().addScaledVector(aimDir, 120.0);

        desiredCamPos.lerp(ovCamPos, ov);
        desiredLook.lerp(ovLook, ov);
      }
    }

    if (this.skyPass && this.cameraMode === 'chase') passCamera(this,desiredCamPos,desiredLook);
    else if (this.skyPass) this.shipGroup.scale.setScalar(this.shipScale);
    // Only a pilot in ordinary flight owns this lens. Scripted approaches,
    // observations, visits and the transition after a dive own their poses.
    const lens = this.flightLens;
    if (lens.active && !this.canFrameFlight()) lens.reset();
    const flightShot = lens.active && !snapDive && !nativeFrameHold;
    if (flightShot) {
      this.camera.fov=lens.compose(dt,this.shipGroup.position,this.shipGroup.quaternion,
        this.shipGroup.scale.x*3.27,this.camera.aspect,chaseSpeedRatio,
        desiredCamPos,desiredLook,chaseFov,this.lensMotion?.matches,this.lensBodies,this.flightVelocity);
      this.camera.updateProjectionMatrix();
    }
    const snapOrbitCam = this._snapOrbitCamFrames > 0;
    if (snapOrbitCam) this._snapOrbitCamFrames -= 1;
    const camRate = ringDiveUp ? 11.5 : (this.cameraMode === 'system' ? 4.4 : (input.fine || this.carrierAtBerth ? 12 : 8.5));
    const tracking = flightShot ? Math.max(lens.mix,lowPassTracking) : lowPassTracking;
    const camLerp = (snapDive || snapOrbitCam) ? 1 : (1 - (1-tracking)*Math.exp(-Math.min(0.2, rawDt) * camRate));
    if ((this.cameraMode === 'chase' || this.cameraMode === 'cruise') && this.chaseStep.lengthSq() > 0
      && !this.shipCloseInspect && !this.colonyView && !this.telescopeTarget) {
      // Preserve the existing fore/aft camera response. Carry only transverse
      // motion beyond the damping budget, keeping the ship clear of the mobile HUD.
      const shift = this.chaseStep;
      shift.addScaledVector(this.shipForward, -shift.dot(this.shipForward));
      const halfFrame = desiredCamPos.distanceTo(this.shipPos) * Math.tan(this.camera.fov * Math.PI / 360)
        * Math.min(1, this.camera.aspect);
      const allowedLag = halfFrame * 0.12;
      const lagStep = allowedLag * Math.expm1(Math.min(0.2, rawDt) * camRate);
      const follow = Math.max(0, 1 - lagStep / Math.max(1e-6, shift.length()));
      this.camera.position.addScaledVector(shift, follow);
      this._camLookTarget.addScaledVector(shift, follow);
    }
    const overviewUp = ringDiveUp ?? (this.cameraMode === 'cruise' && this.warpState === 'idle' ? this.colonyView?.up : null);
    const targetUp = overviewUp ?? limbUp ?? this.worldUp;

    // 俯冲结束 2.2s 丝滑无感退出接管缓冲（防止 camera.position / lookAt / up / fov 发生一帧瞬移切轨）
    if (this._diveExitTransition?.active && !this.ringDive?.active && !this.wonderDive?.active && !snapDive && !snapOrbitCam) {
      const tr = this._diveExitTransition;
      if (tr.followShip) {
        tr.startCamPos.sub(tr.followShip).add(this.shipPos);
        tr.startLook.sub(tr.followShip).add(this.shipPos);
        tr.followShip.copy(this.shipPos);
      }
      tr.elapsed += Math.min(0.1, rawDt);
      const tNorm = Math.min(1.0, tr.elapsed / tr.dur);
      const ease = tNorm * tNorm * (3.0 - 2.0 * tNorm);
      this.camera.position.lerpVectors(tr.startCamPos, desiredCamPos, ease);
      this._camLookTarget.lerpVectors(tr.startLook, desiredLook, ease);
      this.camera.up.lerpVectors(tr.startUp, targetUp, ease).normalize();
      this.camera.fov = THREE.MathUtils.lerp(tr.startFov, targetFov, ease);
      this.camera.updateProjectionMatrix();
      if (tNorm >= 1.0) {
        this._diveExitTransition = null;
      }
    } else {
      if (this.ringDive?.active || this.wonderDive?.active || snapDive || snapOrbitCam) {
        this._diveExitTransition = null;
      }
      this.camera.position.lerp(desiredCamPos, camLerp);
      this._camLookTarget.lerp(desiredLook, camLerp);
      this.camera.up.lerp(targetUp, snapOrbitCam || this.homeportArrival || nativeFrameHold ? 1 : (1 - Math.exp(-dt * 6.8))).normalize();
    }
    const camToShipDist = this.camera.position.distanceTo(this.shipPos);
    const isNearShipMode = this.shipCloseInspect || this.cameraMode === 'chase' || this.cameraMode === 'cruise' || this.cameraMode === 'scenic';
    const wantNear = isNearShipMode
      ? (camToShipDist < 2.2 ? 0.025 : (camToShipDist < 5.5 ? 0.06 : (camToShipDist < 10.0 ? 0.12 : 0.35)))
      : 0.35;
    if (Math.abs(this.camera.near - wantNear) > 0.005) {
      this.camera.near = wantNear;
      this.camera.updateProjectionMatrix();
    }
    if (nativeFrameHold && this.camera.fov !== targetFov) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
    if (flightShot) this.camera.up.copy(lens.up);
    this.camera.lookAt(this._camLookTarget);
    if (flightShot) this.camera.up.copy(this.worldUp);

    if(this.manualArrival && !this.lensMotion?.matches && !this.skyPass &&
        !this.flightController.autopilot.active && !this.carrierAtBerth && !this.dockedAtPort &&
        !this.focusMode && this.canSteerShip()) {
      this.flypast ??= new FlypastField(this.scene,this.currentSystemId,this.shipPos,1);
      this.flypast.update(dt,this.shipPos,this.flightAttitude,this.flightVelocity,this.camera,this.primaryStarPos);
    } else if (this.flypast) this.flypast.root.visible=false;

    const arrival=this.sysIntro;
    if (this.warpState==='idle' && this.cameraMode==='system' && arrival.active && arrival.pilot) {
      const bank=this.warpFrame.bank;
      this.camera.rotateZ(bank);
      const pilot=arrival.pilot;
      pilot.update(this.camera,this.camera.position.distanceTo(arrival.anchor),arrival.t/arrival.dur,bank,dt,this.warpFrame);
      this.shipPos.copy(pilot.position);
      this.shipGroup.position.copy(pilot.position);
      this.shipGroup.quaternion.copy(pilot.attitude);
    }

    // 治理星系/河系宏观视角光污染：收敛 Bloom 泛光与主星远距日冕过曝白雾
    if (this.bloomPass) {
      const targetStrength = isMacroView ? 0.10 : 0.24;
      const targetThreshold = isMacroView ? 1.45 : 1.15;
      const bloomRate = 1 - Math.exp(-rawDt * 6.0);
      this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, targetStrength, bloomRate);
      this.bloomPass.threshold = THREE.MathUtils.lerp(this.bloomPass.threshold, targetThreshold, bloomRate);
    }

    // 主星日冕耀斑面向相机并按视角收敛缩放，星系全景下抑制过曝，近景保持璀璨太阳感
    if (this.primaryStarCoronas?.length) {
      for (let i = 0; i < this.primaryStarCoronas.length; i += 1) {
        const sc = this.primaryStarCoronas[i];
        sc.mesh.lookAt(this.camera.position);
        const dStar = this.camera.position.distanceTo(sc.pos);
        const divisor = sc.isOptical ? 180.0 : 240.0;
        const maxScale = isMacroView ? 1.55 : 4.2;
        const floorScale = Math.max(1.0, Math.min(maxScale, dStar / divisor));
        sc.mesh.scale.setScalar(floorScale);
        if (sc.mesh.material && typeof sc.mesh.material.opacity === 'number') {
          if (sc.baseOpacity === undefined) sc.baseOpacity = sc.mesh.material.opacity;
          sc.mesh.material.opacity = isMacroView ? sc.baseOpacity * 0.42 : sc.baseOpacity;
        }
      }
    }
    if (this.skyDome) {
      // The galactic plane belongs to the sky seen from inside the disk.
      this.skyDome.visible = !this.galaxyGroup.visible;
      this.skyDome.position.copy(this.camera.position);
    }
    if (this.starfield) this.starfield.position.copy(this.camera.position);
    if (this.deepUniverseGroup) {
      const hideDeepInSystem = this.cameraMode === 'system' && !this.diveState?.active && !this.telescopeTarget;
      this.deepUniverseGroup.visible = !this.galaxyGroup.visible && !hideDeepInSystem && this.warpState === 'idle';
      this.deepUniverseGroup.position.copy(this.camera.position);
    }

    // During this dedicated scientific view use its own thin rings and two
    // cloud shells, not the automatic nearest-body ice blocks, aurora, or
    // stock storm. Manual sky-pass and every other visual route are unchanged.
    updateSkyLayer(this, STAR_SYSTEMS.find(s=>s.id===this.currentSystemId)?.starPos,
      this.systemGroup.visible && !isMacroView && this.warpState==='idle' && !this.intraWarp?.active && !orionStormIsActive(this) && !outerAzureObserving && !cloudReliefObserving && !carinaPolarObserving && !amberObserving && !heliosObserving && !umbraRingObserving && !darkDepositObserving && !ashIslandObserving && !binaryFrontObserving && !cryoVeilObserving && !frostReboundObserving && !dustFanObserving && !slideRunoutObserving && !mareBreachObserving && !mesaObserving);

    updateDrift(this, surveying ? 0 : Math.min(.1,rawDt), !isMacroView);
    // Optional scoped optics change only this render; never alter flight simulation or the return pose.
    const restoreFlightView = this.nativeFlightView?.();
    try {
      if (this.qualityMode === 'perf') this.renderer.render(this.scene, this.camera);
      else this.composer.render();
    } finally { restoreFlightView?.(); }
    // The metre-scale foreground shares the real city camera; only depth is cleared.
    this.homeportArrival?.visit?.draw(this.renderer);
  }
}
