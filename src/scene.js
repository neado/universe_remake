import { positionShipCamera } from './scene/free-look.js';
import { prewarmCygnusM1 } from './celestial-observers/cygd-i/broken-ice.mjs';
import { prewarmAureliaD } from './celestial-observers/dgarden-i/terrain.mjs';
import { atlas6Identity } from './celestial-observers/_coordinatorAtlas6/identity.mjs';
import { makeRemnantGlobe, frameRemnantOrbit } from './celestial-observers/velad-i/bridge.mjs';
import { makeCygnusM1Globe, frameCygnusM1Orbit, cygnusM1Fov } from './celestial-observers/cygd-i/bridge.mjs';
import { makeAureliaDNativeGlobe, frameAureliaDOrbit } from './celestial-observers/dgarden-i/bridge.mjs';
import { exactShepherd } from './celestial-observers/dyson-shepherd/model.mjs';
import { isEosOrbit, createEosOrbitGlobe } from './celestial-observers/t1e-i/orbit-globe.mjs';
import { isSirius3Orbit, createSirius3OrbitGlobe } from './celestial-observers/sirius-3/orbit-globe.mjs';
import { isSirius2Orbit, createSirius2OrbitGlobe } from './celestial-observers/sirius-2/orbit-globe.mjs';
import { isCanisIOrbit, createCanisIOrbitGlobe } from './celestial-observers/sir3-i/orbit-globe.mjs';
import { isCanisIIOrbit, createCanisIIOrbitGlobe } from './celestial-observers/sir3-ii/orbit-globe.mjs';
import { isCanisIIIOrbit, createCanisIIIOrbitGlobe } from './celestial-observers/sir3-iii/orbit-globe.mjs';
import { isFrostbiteOrbit, createFrostbiteOrbitGlobe } from './celestial-observers/sir4-i/orbit-globe.mjs';
import { isGlaciesOrbit, createGlaciesOrbitGlobe } from './celestial-observers/t1g-i/orbit-globe.mjs';
import { isVegaDOrbit, createVegaDOrbitGlobe } from './celestial-observers/vega-d/orbit-globe.mjs';
import { isLyraIOrbit, createLyraIOrbitGlobe } from './celestial-observers/vegab-i/orbit-globe.mjs';
import { isVegaM1Orbit, createVegaM1OrbitGlobe } from './celestial-observers/vegac-i/orbit-globe.mjs';
import { isVegaM2Orbit, createVegaM2OrbitGlobe } from './celestial-observers/vegac-ii/orbit-globe.mjs';
import { isVegaD1Orbit, createVegaD1OrbitGlobe } from './celestial-observers/vegad-i/orbit-globe.mjs';
import { isCarinaDOrbit, createCarinaDOrbitGlobe } from './celestial-observers/carina-d/orbit-globe.mjs';
import { isKeelIOrbit, createKeelIOrbitGlobe } from './celestial-observers/carc-i/orbit-globe.mjs';
import { isArgosIOrbit, createArgosIOrbitGlobe } from './celestial-observers/card-i/orbit-globe.mjs';
import { isArgosIIOrbit, createArgosIIOrbitGlobe } from './celestial-observers/card-ii/orbit-globe.mjs';
import { isArgosIIIOrbit, createArgosIIIOrbitGlobe } from './celestial-observers/card-iii/orbit-globe.mjs';
import { isKeelIceOrbit, createKeelIceOrbitGlobe } from './celestial-observers/care-i/orbit-globe.mjs';
import { isGargantuaHaloOrbit, createGargantuaHaloOrbitGlobe } from './celestial-observers/gargantua-halo/orbit-globe.mjs';
import { isHorizonIOrbit, createHorizonIOrbitGlobe } from './celestial-observers/ghalo-i/orbit-globe.mjs';
import { isHorizonIIOrbit, createHorizonIIOrbitGlobe } from './celestial-observers/ghalo-ii/orbit-globe.mjs';
import { isMannIOrbit, createMannIOrbitGlobe } from './celestial-observers/mann-i/orbit-globe.mjs';
import { isCrabTitanOrbit, createCrabTitanOrbitGlobe } from './celestial-observers/crab-titan/orbit-globe.mjs';
import { isTaurusIOrbit, createTaurusIOrbitGlobe } from './celestial-observers/cfrost-i/orbit-globe.mjs';
import { isProximaBOrbit, createProximaBOrbitGlobe } from './celestial-observers/proxima-b/orbit-globe.mjs';
import { isProximaCOrbit, createProximaCOrbitGlobe } from './celestial-observers/proxima-c/orbit-globe.mjs';
import { isBoreasOrbit, createBoreasOrbitGlobe } from './celestial-observers/proxima-c-i/orbit-globe.mjs';
import { isCygnusBOrbit, createCygnusBOrbitGlobe } from './celestial-observers/cygnus-b/orbit-globe.mjs';
import { isSwanIOrbit, createSwanIOrbitGlobe } from './celestial-observers/cygc-i/orbit-globe.mjs';
import { isCygnusM2Orbit, createCygnusM2OrbitGlobe } from './celestial-observers/cygd-ii/orbit-globe.mjs';
import { isVelaBOrbit, createVelaBOrbitGlobe } from './celestial-observers/vela-b/orbit-globe.mjs';
import { isVelaCOrbit, createVelaCOrbitGlobe } from './celestial-observers/vela-c/orbit-globe.mjs';
import { isBeaconIOrbit, createBeaconIOrbitGlobe } from './celestial-observers/velac-i/orbit-globe.mjs';
import { isVelaDOrbit, createVelaDOrbitGlobe } from './celestial-observers/vela-d/orbit-globe.mjs';
import { isProximaDOrbit, createProximaDOrbitGlobe } from './celestial-observers/proxima-d/orbit-globe.mjs';
import { isAlphaCenABOrbit, createAlphaCenABOrbitGlobe } from './celestial-observers/alpha-cen-ab/orbit-globe.mjs';
import { isSirius1Orbit, createSirius1OrbitGlobe } from './celestial-observers/sirius-1/orbit-globe.mjs';
import { isSirius4Orbit, createSirius4OrbitGlobe } from './celestial-observers/sirius-4/orbit-globe.mjs';
import { isVegaBOrbit, createVegaBOrbitGlobe } from './celestial-observers/vega-b/orbit-globe.mjs';
import { isVegaCOrbit, createVegaCOrbitGlobe } from './celestial-observers/vega-c/orbit-globe.mjs';
import { isCarinaCOrbit, createCarinaCOrbitGlobe } from './celestial-observers/carina-c/orbit-globe.mjs';
import { isCarinaEOrbit, createCarinaEOrbitGlobe } from './celestial-observers/carina-e/orbit-globe.mjs';
import { isEdmundsOrbit, createEdmundsOrbitGlobe } from './celestial-observers/gargantua-edmunds/orbit-globe.mjs';
import { isAureliaOrbit, createAureliaOrbitGlobe } from './celestial-observers/edmunds-i/orbit-globe.mjs';
import { isCrabAnvilOrbit, createCrabAnvilOrbitGlobe } from './celestial-observers/crab-anvil/orbit-globe.mjs';
import { isCrabFrostOrbit, createCrabFrostOrbitGlobe } from './celestial-observers/crab-frost/orbit-globe.mjs';
import { isDysonRelayInnerOrbit, createDysonRelayInnerOrbitGlobe } from './celestial-observers/dyson-relay-inner/orbit-globe.mjs';
import { isDysonGardenOrbit, createDysonGardenOrbitGlobe } from './celestial-observers/dyson-garden/orbit-globe.mjs';
import { isCarinaFOrbit, createCarinaFOrbitGlobe } from './celestial-observers/carina-f/orbit-globe.mjs';
import { isDysonIceOutpostOrbit, createDysonIceOutpostOrbitGlobe } from './celestial-observers/dyson-ice-outpost/orbit-globe.mjs';
import { isSanctumMirrorOrbit, createSanctumMirrorOrbitGlobe } from './celestial-observers/sanctum-mirror/orbit-globe.mjs';
import { isVegaD2Orbit, createVegaD2OrbitGlobe } from './celestial-observers/vegad-ii/orbit-globe.mjs';
import { isCygnusCOrbit, createCygnusCOrbitGlobe } from './celestial-observers/cygnus-c/orbit-globe.mjs';
import { isCygnusDOrbit, createCygnusDOrbitGlobe } from './celestial-observers/cygnus-d/orbit-globe.mjs';
import { isTrappist1hOrbit, createTrappist1hOrbitGlobe } from './celestial-observers/trappist-1h/orbit-globe.mjs';
import { isSiriusBDwarfOrbit, createSiriusBDwarfOrbitGlobe } from './celestial-observers/sirius-b-dwarf/orbit-globe.mjs';
import { isCarinaBOrbit, createCarinaBOrbitGlobe } from './celestial-observers/carina-b/orbit-globe.mjs';
import { isMillerOrbit, createMillerOrbitGlobe } from './celestial-observers/gargantua-miller/orbit-globe.mjs';
import { isMannOrbit, createMannOrbitGlobe } from './celestial-observers/gargantua-mann/orbit-globe.mjs';
import { isTrappist1bOrbit, createTrappist1bOrbitGlobe } from './celestial-observers/trappist-1b/orbit-globe.mjs';
import { isTrappist1cOrbit, createTrappist1cOrbitGlobe } from './celestial-observers/trappist-1c/orbit-globe.mjs';
import { isTrappist1dOrbit, createTrappist1dOrbitGlobe } from './celestial-observers/trappist-1d/orbit-globe.mjs';
import { isTrappist1eOrbit, createTrappist1eOrbitGlobe } from './celestial-observers/trappist-1e/orbit-globe.mjs';
import { isTrappist1fOrbit, createTrappist1fOrbitGlobe } from './celestial-observers/trappist-1f/orbit-globe.mjs';
import { isTrappist1gOrbit, createTrappist1gOrbitGlobe } from './celestial-observers/trappist-1g/orbit-globe.mjs';
import { createSolarMoonGlobe } from './celestial-observers/sol-moons/moon-globe.mjs';
import { createSolarEuropaGlobe } from './celestial-observers/sol-moons/europa-globe.mjs';
import { createSolarGanymedeGlobe } from './celestial-observers/sol-moons/ganymede-globe.mjs';
import { createSolarCallistoGlobe } from './celestial-observers/sol-moons/callisto-globe.mjs';
import { createSolarMimasGlobe } from './celestial-observers/sol-moons/mimas-globe.mjs';
import { createSolarIapetusGlobe } from './celestial-observers/sol-moons/iapetus-globe.mjs';
import { createSolarPhobosGlobe } from './celestial-observers/sol-moons/phobos-globe.mjs';
import { createSolarDeimosGlobe } from './celestial-observers/sol-moons/deimos-globe.mjs';
import { createSolarProteusGlobe } from './celestial-observers/sol-moons/proteus-globe.mjs';
import { makeShepherdGlobe, frameShepherdOrbit, shepherdFov } from './celestial-observers/dyson-shepherd/globe.mjs';
import { createEmberGlobe, frameEmberOrbit } from './celestial-observers/sanctum-ember/globe.mjs';
import { emberTarget } from './celestial-observers/sanctum-ember/model.mjs';
import { isCrown } from './celestial-observers/sanctum-crown/atmosphere.mjs';
import { makeCrownGlobe, frameCrownOrbit } from './celestial-observers/sanctum-crown/globe.mjs';
import { getSanctumIHost } from './celestial-observers/scrown-i/model.js';
import { createSanctumIGlobe, frameSanctumI, sanctumIFov } from './celestial-observers/scrown-i/globe.js';
import { canonicalCrownFrostHost, CROWN_FROST_SUN } from './celestial-observers/scrown-ii/frost.js';
import { createCrownFrostGlobe, frameCrownFrost, crownFrostFov } from './celestial-observers/scrown-ii/globe.js';
import { exact as exactRelayMoon } from './celestial-observers/dice-i/model.mjs';
import { createRelayMoon, composeRelayMoon } from './celestial-observers/dice-i/globe.mjs';
import { createHeliosGlobe, frameHeliosOrbit } from './celestial-observers/dshep-i/globe.mjs';
import { heliosIdentity } from './celestial-observers/dshep-i/model.mjs';
import { getHeliosM2 } from './celestial-observers/dshep-ii/model.js';
import { createHeliosM2Globe, frameHeliosM2, heliosM2Fov } from './celestial-observers/dshep-ii/globe.js';
import { matchNebulaI } from './celestial-observers/ctitan-i/model.js';
import { makeNebulaIGlobe, frameNebulaIOrbit, nebulaIRidgeFov } from './celestial-observers/ctitan-i/globe.js';
import { createNebulaM2Globe, frameNebulaM2, nebulaM2Fov, resolveNebulaM2Mother } from './celestial-observers/ctitan-ii/globe.js';
import { echoIdentity, ECHO_SUN } from './celestial-observers/smirror-i/terrain.js';
import { createEchoGlobe, frameEchoOrbit, echoFov } from './celestial-observers/smirror-i/globe.js';
import { coordinatorMoon } from './celestial-observers/_coordinator73/identity.js';
import { createNotusGlobe } from './celestial-observers/proxima-c-ii/globe.mjs';
import { createCenMoonGlobe, frameCenMoonOrbit, isCenMoon } from './celestial-observers/proxima-b-i/globe.mjs';
import { BASIN as RIGIL_BASIN, createRigilOrbitGlobe, resolveRigilI } from './celestial-observers/acen-i/rigil-i.mjs';
import { createTolimanIIGlobe, isTolimanIITarget } from './celestial-observers/acen-ii/observer.mjs';
import { createAcenIIIRockGlobe } from './celestial-observers/acen-iii/index.js';
import { frameTolimanIIIOrbit, isTolimanIIIComposition, tolimanIIIFov } from './celestial-observers/acen-iii/composition.js';
import { enableInnerGalileanGuide } from './scene/inner-galilean-observation.js';
import { enableLunarOrbitGuide } from './scene/lunar-orbit-guide.js';
import { enableMimasOrbitGuide } from './scene/mimas-orbit-guide.js';
import { enableIapetusObservation } from './scene/iapetus-observation.js';
import { enableSolarCoronagraph } from './scene/solar-coronagraph.js';
import { enableEarthObservation } from './scene/earth-orbit-guide.js';
import { enableTritonDepositObservation } from './scene/triton-deposit-observation.js';
import { enableMannIceHazeObservation } from './scene/mann-ice-haze-observation.js';
import * as THREE from 'three';
import { usesVenusClouds, makeVenusCloudGlobe } from './scene/venus-cloud-deck.js';
import { makeNaturalTitanGlobe } from './scene/titan-visible-atmosphere.js';
import { makeNaturalDioneGlobe } from './scene/dione-natural-stage.js';
import { makeNaturalRheaGlobe } from './scene/rhea-natural-stage.js';
import { makeNaturalEnceladus } from './scene/enceladus-natural-stage.js';
import { makeNaturalTethysGlobe } from './scene/tethys-natural-stage.js';
import { makeNaturalArielGlobe, makeNaturalUmbrielGlobe } from './scene/ariel-umbriel-natural-stage.js';
import { makeNaturalTitaniaGlobe, makeNaturalOberonGlobe } from './scene/titania-oberon-natural-stage.js';
import { makeNaturalMirandaGlobe } from './scene/miranda-natural-stage.js';
import { makeNaturalTritonGlobe } from './scene/triton-natural-stage.js';
import { shapeProteus } from './scene/proteus-limb.js';
import { installProteusObservation } from './scene/proteus-observation.js';
import { makeNaturalNereidGlobe } from './scene/nereid-natural-stage.js';
import { martianMoonSurfaces } from './scene/martian-moons.js';
import { milonRelief } from './scene/iapetus-milon.js';
import { ioNaturalSurface, isSolarIo } from './scene/io-natural-surface.js';
import { marsSurface, europaSurface, saturnWeather } from './scene/planet-surfaces.js';
import { isMainSaturn, saturnMainRingsGLSL, SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO } from './scene/saturn-main-rings.js';
import { usesMercuryRelief, makeMercuryGlobe } from './scene/mercury-natural-surface.js';
import { callistoSurface } from './scene/callisto-surface.js';
import { enableGalileanGuide } from './scene/galilean-observation.js';
import { createWorldMaterial, resolveWorldSurface } from './scene/exoplanet-surfaces.js';
import { createOuterMaterial, resolveOuterSurface } from './scene/outer-worlds.js';
import { createIntraWarp, createInterstellarWarp, orbitArrivalScale } from './scene/atlas-warp-fx.js';
import { createLunarLink } from './lunar-link.js';
import { coatTerrain, createEjecta } from './scene/regolith.js';
import { createLunarCar, DECK } from './scene/lunar-link.js';
import { createExpeditionStation } from './scene/expedition-station.js';
import { createExpeditionEcology } from './scene/expedition-ecology.js';
import { createExpeditionWeather } from './scene/expedition-weather.js';
import { flightProfile, flightWorld } from './scene/earth-moon-flight.js';
import { addLandingLandscape } from './scene/earth-moon-terrain.js';
import { courtyardTerrain, createFutureGroundAssets } from './scene/future-ground-assets.js';
import { HABITAT_LAYER } from './scene/future-habitat.js';
import { landingPreflight, primeSurface } from './scene/landing-preflight.js';
import { earthSkyResolution, updateSkyBudget } from './scene/earth-sky-resolution.js';
import { estateObstacles } from './scene/earth-estate.js';
import { surfaceSun } from './scene/earth-moon-view.js';
import { worldShader } from './scene/earth-moon-view.js';
import { entryVertex as earthEntryVertex, createEntryDome, earthOrbitMaterial, frameEarthSky, frameOrbitSkiff, orientFlightSun, prepareFlightOrbit, primeOrbitHorizon } from './scene/entry-view.js';
import { approachPose, approachMedium, createPlanetApproach, frameApproach, earthHelmPose } from './scene/planet-approach.js';
import { createGalacticDust } from './scene/galactic-dust.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createGroundCamera } from './scene/ground-camera.js';
import { SERVICE } from './windmill-task.js';
import { createEarthCockpit } from './scene/earth-cockpit.js';
import { createDockFade, createFollowShot, stepFollowShot, frameFollowShot } from './scene/aurora-follow.js';
import { AU_KM, SOLAR_BODIES, SOLAR_ORBIT_ELEMENTS, seededGalaxy, terrainHeight, hashSeed } from './world-data.js';
import {
  COSMIC_WEB_LANDMARKS, SUPERGALACTIC_CLUSTERS,
  localGroupScenePositions, NEARBY_STARS_26LY, SOLAR_J2000_EPOCH, j2000PlanetMeanAnomaly,
} from './data/observational-catalog.js';
import { buildGalaxyLayout } from './galaxy-layout.js';
import { createCosmicGrandeurVeil } from './scene/deep-field-upgrades.js';
import {
  buildDeepFieldComposition, buildDeepNeighborhood, buildDeepOrionArm,
  getAttractorNodes, getBasinNodes, getSuperclusterNodes,
} from './scene/deep-field-scenes.js';
import { ORION_ARM_LANDMARKS } from './scene/orion-arm.js';
import { createRayleighAtmosphere, createSaturnRingMesh, createUranusRingMesh, createHalleyComet, updateMoonOrbitVisibility, createSciFiSolarGrid, createOrbitalPhaseTrail, createPlanetTelemetryPin, createSolarCoronaShell, createStarGlintSprite, createExoDebrisDisk, createEpicSolarProminence, createSolarCoronaStreamers, createSolarWindVeil, createPlanetCloudEnvelope, upgradeEarthWithBlenderGLB, upgradeAsteroidBeltWithBlenderGLB, createDeepSpaceObservatory } from './scene/solar-upgrades.js';
import { createSolarDeepBackdrop } from './scene/solar-deep-backdrop.js';
import { prepareSolarMaterials } from './scene/solar-materials.js';
import { getStarSystemPreset } from './data/star-systems-catalog.js';
import { getAtlasSystem } from './data/atlas-systems.js';
import { createFlightLandmarks } from './scene/flight-landmarks.js';
import { flySystemArrival, updateSystemArrival } from './scene/system-arrival.js';
import { chartPlanetRadius, chartMoonRadius, fitChaseHull, projectedHullScale } from './scene/flight-framing.js';
import { FlightLens } from './scene/flight-lens.js';
import { FlypastField } from './scene/flypast-field.js';
import { systemView } from './scene/system-views.js';
import { resolveExploreRoute } from './data/explore-route-registry.js';
import { createObservableExtragalacticBackdrop, createSolarGalacticOrbitSystem, createMilkyWayOrbitalSystems } from './scene/milky-way-extras.js';
import { createCosmicCruiser } from './scene/cosmic-cruiser.js';
import { applyIrregularMoonGeometry, createIoPlasmaTorus, createSaturnERingMesh, attachSatellitePhenomena } from './scene/satellite-phenomena.js';
import { getRenderQualityConfig, resolveDefaultQualityTier } from './scene/render-quality.js';
import { getStoredGpuPowerPreference } from './utils/gpu-preference.js';
import { createRelativisticBlackHole } from './scene/black-hole.js';
import {
  createSolarProminenceSystem,
  createJupiterAtmosphereMaterial,
  createSaturnRingSystem,
  createRelativisticBlackHole as createShowcaseBlackHole,
} from './scene/celestial-showcase.js';
import { createAtlasFreeFlight } from './scene/atlas-free-flight.js';
import { createScaleWarpTunnel } from './scene/scale-warp-tunnel.js';
import { createGrandOrbitStage, computeGrandOrbitClip } from './scene/grand-orbit.js';
import { createExtremeStarPhenomenon } from './scene/extreme-wonders.js';
import { createRouteLandmark } from './scene/route-landmarks.js';
import { COSMIC_WONDERS_CATALOG } from './data/cosmic-wonders-catalog.js';
import {
  createUranusAtmosphereMaterial,
  createNeptuneAtmosphereMaterial,
  upgradeSatellitePhenomena,
} from './scene/ice-giants-and-moons.js';
import { CombatVFX } from './scene/combat-vfx.js';
import { createAuroraTraveller } from './scene/aurora-traveller.js';
import { samplePose } from './scene/aurora-preview.js';
import { createTerrainDetail } from './scene/aurora-terrain-detail.js';
import { createAuroraField } from './scene/aurora-field.js';
import { createSurfaceWildlife } from './scene/surface-wildlife.js';
import { RING_BERTH_HEIGHT } from './scene/courtyard-dock.js';
import { createFrostStarship } from './scene/frost-starship.js';
import { ATLAS_SPACE_PALETTE } from './scene/space-palette.js';
import { createParkourCourse } from './scene/aurora-course.js';
import { createSurfaceObstacles, padBelow } from './aurora-motion.js';
import { createProceduralEnvMap } from './scene/pbr-materials.js';
import { createMilkyWayPhenomena } from './scene/milky-way-phenomena.js';
import {
  getExpeditionBiome, createExpeditionSky, createExpeditionCloudLayer, createExpeditionTerrain,
  createExpeditionGeology, createExpeditionDust,
  createScanPulseEffect,
} from './scene/surface-expedition.js';

const LUNA_PARENT = SOLAR_BODIES.find(body => body.id === 'earth');
const SOLAR_IO_PARENT = SOLAR_BODIES.find(body => body.id === 'jupiter');
const SOLAR_IO = SOLAR_IO_PARENT.moons.find(moon => moon.id === 'io');
const TITAN_PARENT = SOLAR_BODIES.find(body => body.id === 'saturn');
const SOLAR_TITAN = TITAN_PARENT.moons.find(moon => moon.id === 'titan');
const SOLAR_ENCELADUS = TITAN_PARENT.moons.find(moon => moon.id === 'enceladus');
const SOLAR_MIMAS = TITAN_PARENT.moons.find(moon => moon.id === 'mimas');
const SOLAR_TETHYS = TITAN_PARENT.moons.find(moon => moon.id === 'tethys');
const MIRANDA_PARENT = SOLAR_BODIES.find(body => body.id === 'uranus');
const SOLAR_MIRANDA = MIRANDA_PARENT.moons.find(moon => moon.id === 'miranda');
const TRITON_PARENT = SOLAR_BODIES.find(body => body.id === 'neptune');
const SOLAR_TRITON = TRITON_PARENT.moons.find(moon => moon.id === 'triton');
const SOLAR_PROTEUS = TRITON_PARENT.moons.find(moon => moon.id === 'proteus');

// Only the direct near-orbit view needs these surfaces. A single descriptor
// also distinguishes a prepared real moon from an identically named copy.
const DIRECT_ICE_MOONS = new Map([
  ['ganymede', {
    moon: SOLAR_IO_PARENT.moons.find(moon => moon.id === 'ganymede'), parent: SOLAR_IO_PARENT,
    preserveAir: true,
    makeGlobe(r) { return enableGalileanGuide('ganymede', createSolarGanymedeGlobe(THREE, r)); },
  }],
  ['callisto', {
    moon: SOLAR_IO_PARENT.moons.find(moon => moon.id === 'callisto'), parent: SOLAR_IO_PARENT,
    preserveAir: true,
    makeGlobe(r) { return enableGalileanGuide('callisto', createSolarCallistoGlobe(THREE, r)); },
  }],
  ['europa', {
    moon: SOLAR_IO_PARENT.moons.find(moon => moon.id === 'europa'), parent: SOLAR_IO_PARENT,
    preserveAir: true,
    makeGlobe(r) { return enableInnerGalileanGuide('europa', createSolarEuropaGlobe(THREE, r)); },
  }],
  ...martianMoonSurfaces,
  // Rocky Luna shares the direct-only scope and cache, not an ice shader.
  ['moon', {
    moon: LUNA_PARENT.moons.find(moon => moon.id === 'moon'), parent: LUNA_PARENT,
    makeGlobe(r) { return enableLunarOrbitGuide(createSolarMoonGlobe(THREE, r)); },
  }],
  ['dione', { moon: TITAN_PARENT.moons.find(moon => moon.id === 'dione'), parent: TITAN_PARENT, makeGlobe: makeNaturalDioneGlobe }],
  ['rhea', { moon: TITAN_PARENT.moons.find(moon => moon.id === 'rhea'), parent: TITAN_PARENT, makeGlobe: r => makeNaturalRheaGlobe(r, reliefNormalGLSL) }],
  ['triton', { moon: SOLAR_TRITON, parent: TRITON_PARENT, makeGlobe: makeNaturalTritonGlobe }],
  ['proteus', { moon: SOLAR_PROTEUS, parent: TRITON_PARENT, makeGlobe: r => installProteusObservation(shapeProteus(satelliteMesh(SOLAR_PROTEUS, r))) }],
  ['nereid', { moon: TRITON_PARENT.moons.find(moon => moon.id === 'nereid'), parent: TRITON_PARENT, makeGlobe: makeNaturalNereidGlobe }],
  ['iapetus', {
    moon: TITAN_PARENT.moons.find(moon => moon.id === 'iapetus'), parent: TITAN_PARENT,
    makeGlobe(r) { return enableIapetusObservation(satelliteMesh(this.moon, r, false, false, false, true)); },
  }],
  ['mimas', {
    moon: SOLAR_MIMAS, parent: TITAN_PARENT, makeGlobe: r => enableMimasOrbitGuide(createSolarMimasGlobe(THREE, r)),
    // A presentation pose for the existing Herschel basin, not a measured attitude.
    entryPose: [-1.10, -.55, -.14],
  }],
  ['tethys', { moon: SOLAR_TETHYS, parent: TITAN_PARENT, makeGlobe: makeNaturalTethysGlobe }],
  ['miranda', { moon: SOLAR_MIRANDA, parent: MIRANDA_PARENT, makeGlobe: r => makeNaturalMirandaGlobe(r, reliefNormalGLSL) }],
  ['ariel', { moon: MIRANDA_PARENT.moons.find(moon => moon.id === 'ariel'), parent: MIRANDA_PARENT, makeGlobe: r => makeNaturalArielGlobe(r, reliefNormalGLSL) }],
  ['umbriel', { moon: MIRANDA_PARENT.moons.find(moon => moon.id === 'umbriel'), parent: MIRANDA_PARENT, makeGlobe: r => makeNaturalUmbrielGlobe(r, reliefNormalGLSL) }],
  ['titania', { moon: MIRANDA_PARENT.moons.find(moon => moon.id === 'titania'), parent: MIRANDA_PARENT, makeGlobe: r => makeNaturalTitaniaGlobe(r, reliefNormalGLSL) }],
  ['oberon', { moon: MIRANDA_PARENT.moons.find(moon => moon.id === 'oberon'), parent: MIRANDA_PARENT, makeGlobe: r => makeNaturalOberonGlobe(r, reliefNormalGLSL) }],
]);

function orbitStageTarget(state) {
  return state.orbitBody ?? state.currentPlanetSpec ?? SOLAR_BODIES.find(({ id }) => id === state.selectedPlanet)
    ?? SOLAR_BODIES.find(({ id }) => id === 'mars');
}

function orbitTargetIsMoon(raw, body, state) {
  return Boolean(raw?.isMoon ?? (body?.id === 'io' || body?.id === 'titan' || body?.id === 'enceladus' || DIRECT_ICE_MOONS.has(body?.id) ? body.isMoon : undefined)
    ?? state.selectedMoon ?? (body === SOLAR_IO || body === SOLAR_TITAN || body === SOLAR_ENCELADUS || (body != null && body === DIRECT_ICE_MOONS.get(body.id)?.moon)));
}

// Use the exact accepted moon object for both construction and all cache
// checks, including the Io companion shown when Jupiter itself is targeted.
function orbitNaturalIo(raw, state) {
  const body = raw?.body ?? raw;
  if ((body?.id !== 'io' && body?.id !== 'jupiter') || raw?.isStar || body.isStar) return null;
  const system = state.systemSpec;
  const procedural = raw?.procedural || state.procedural || state.scaleId === 7;
  if (orbitTargetIsMoon(raw, body, state)) {
    if (body.id !== 'io') return null;
    const parentId = raw?.parentId ?? body.parentId ?? state.selectedPlanet ?? state.selectedSystemPlanet;
    return isSolarIo(body, {
      target:raw, system, parentId, procedural,
      canonical:!system?.planets && (body === SOLAR_IO || state.selectedMoon === 'io' && parentId === 'jupiter'),
    }) ? body : null;
  }
  if (body.id !== 'jupiter' || !Array.isArray(body.moons)) return null;
  const scope = {
    system, parent:body, procedural,
    target:raw?.systemId == null ? null : {systemId:raw.systemId},
  };
  // Matches the normal grand-orbit stage's visible companion budget.
  for (let i=0; i<Math.min(3,body.moons.length); i++) {
    const moon=body.moons[i];
    if (moon?.id === 'io' && isSolarIo(moon, {
      ...scope, canonical:!system?.planets && body === SOLAR_IO_PARENT && moon === SOLAR_IO,
    })) return moon;
  }
  return null;
}

function orbitParentId(raw, body, state) {
  return raw?.parentId ?? (body?.id === 'titan' || body?.id === 'enceladus' || DIRECT_ICE_MOONS.has(body?.id) ? body.parentId : undefined)
    ?? state.selectedPlanet ?? state.selectedSystemPlanet;
}

function orbitParentBody(raw, body, state) {
  const planets = state.systemSpec?.planets ?? SOLAR_BODIES;
  const parentId = orbitParentId(raw, body, state);
  return planets.find(p => p.id === parentId)
    ?? planets.find(p => Array.isArray(p.moons) && p.moons.some(m => m.id === body?.id))
    ?? null;
}

function orbitNaturalTitan(raw, state) {
  const body = raw?.body ?? raw;
  if (body?.id !== 'titan' || raw?.isStar || body.isStar || !orbitTargetIsMoon(raw, body, state)
      || (raw?.id != null && raw.id !== body.id)
      || raw?.procedural || body.procedural || state.procedural || state.systemSpec?.procedural
      || state.scaleId === 7) return null;
  const systems = [raw?.systemId, body.systemId, state.systemSpec?.id];
  const parentId = orbitParentId(raw, body, state);
  if (systems.some(id => id != null && id !== 'sol')
      || [raw?.parentId, body.parentId, parentId].some(id => id != null && id !== 'saturn')
      || orbitParentBody(raw, body, state) !== TITAN_PARENT) return null;
  const proven = body === SOLAR_TITAN || parentId === 'saturn'
    && (systems.includes('sol') || state.selectedMoon === 'titan');
  return proven ? body : null;
}

// The same predicate controls both the actual render and cache identity,
// including Enceladus in the real Saturn stage's first three companions.
function orbitNaturalEnceladus(raw, state={}) {
  const body = raw?.body ?? raw;
  if (body?.id !== 'enceladus' && body?.id !== 'saturn') return null;
  if (raw?.isStar || body.isStar || (raw?.id != null && raw.id !== body.id)
      || raw?.procedural || body.procedural || state.procedural || state.systemSpec?.procedural
      || state.scaleId === 7) return null;
  const ids = [raw?.systemId, body.systemId, state.systemSpec?.id];
  if (ids.some(id => id != null && id !== 'sol')) return null;
  if (body.id === 'saturn') {
    if (orbitTargetIsMoon(raw,body,state) || body !== TITAN_PARENT
        || raw?.parentId != null || body.parentId != null
        || state.systemSpec?.planets && !state.systemSpec.planets.includes(TITAN_PARENT)) return null;
    const moon = body.moons.slice(0,3).find(m => m === SOLAR_ENCELADUS);
    return moon && !moon.procedural && !moon.isStar && moon.isMoon !== false
      && (moon.systemId == null || moon.systemId === 'sol')
      && (moon.parentId == null || moon.parentId === 'saturn') ? moon : null;
  }
  if (body.id !== 'enceladus' || !orbitTargetIsMoon(raw,body,state) || body.isMoon === false
      || orbitParentBody(raw,body,state) !== TITAN_PARENT) return null;
  const parent = orbitParentId(raw,body,state);
  if ([raw?.parentId,body.parentId,parent].some(id => id != null && id !== 'saturn')) return null;
  // Direct chart/launch unwraps the catalog record; direct orbit selected
  // from the chart may shallow-copy its four identifying fields.
  const selectedCopy = parent === 'saturn' && (ids.includes('sol') || state.selectedMoon === 'enceladus')
    && ['name','radius','color','phase'].every(k => body[k] === SOLAR_ENCELADUS[k]);
  return body === SOLAR_ENCELADUS || selectedCopy ? body : null;
}

function orbitNaturalIceMoon(raw, state={}) {
  const body = raw?.body ?? raw;
  const surface = DIRECT_ICE_MOONS.get(body?.id);
  if (!surface || (raw?.id != null && raw.id !== body.id)
      || raw?.isStar || body.isStar || !orbitTargetIsMoon(raw,body,state) || body.isMoon === false
      || raw?.procedural || body.procedural || state.procedural || state.systemSpec?.procedural
      || state.scaleId === 7) return null;
  const ids = [raw?.systemId,body.systemId,state.systemSpec?.id];
  const parent = orbitParentId(raw,body,state);
  const expected = surface.parent.id;
  if (ids.some(id => id != null && id !== 'sol')
      || [raw?.parentId,body.parentId,parent].some(id => id != null && id !== expected)
      || orbitParentBody(raw,body,state) !== surface.parent) return null;
  const selectedCopy = parent === expected && (ids.includes('sol') || state.selectedMoon === body.id)
    && ['name','radius','color','phase','retrograde'].every(k => body[k] === surface.moon[k]);
  return body === surface.moon || selectedCopy ? surface : null;
}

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
export const SOLAR_UNITS_PER_AU = 39;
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

function galaxyPopulationLayers(layout, toWorld, pixelRatio, palette = ATLAS_SPACE_PALETTE) {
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
          4.7 + random() * 4.2, knot % 3 === 0 ? palette.nebulaWarm : palette.nebula));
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
        .62 + random() * .65, point % 3 === 0 ? palette.starWarm : palette.star));
    }
  }
  return {
    nebulaLayer: starPoints(nurseries, 3.3, .64, pixelRatio, { cloud: true }),
    clusterLayer: starPoints(haloClusters, 2.10, .65, pixelRatio),
  };
}

function distantStars(seed, pixelRatio, count = 1250, opacity = 0.8, subdued = false, sharp = false, palette = ATLAS_SPACE_PALETTE) {
  const rng = randomFor(seed);
  const colors = subdued
    ? [palette.hullShadow, palette.star, palette.starWarm, palette.nebula, palette.edgeShadow]
    : [palette.star, palette.energyHot, palette.energyDeep, palette.starWarm, palette.edge];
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

function orbitShape(elements, readable, index, preserveReal = false) {
  const eccentricity = preserveReal
    ? clamp(elements.eccentricity, 0, .62)
    : readable
      ? clamp(.015 + elements.eccentricity * 1.12, 0, .58)
      : clamp(elements.eccentricity, 0, .62);
  const rawTilt = preserveReal
    ? elements.inclination
    : readable
      ? (readableOrbitTilts[index] ?? elements.inclination)
      : elements.inclination;
  const inclination = THREE.MathUtils.degToRad(rawTilt);
  const aroundY = angle => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(angle));
  const rotation = aroundY(elements.node)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), inclination))
    .multiply(aroundY(elements.periapsis));
  return { eccentricity, minorScale: Math.sqrt(1 - eccentricity ** 2), rotation };
}

function eccentricAnomaly(mean, eccentricity) {
  const angle = mean % TAU;
  let eccentric = angle;
  for (let step = 0; step < 7; step += 1) {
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

function billboardGlow(color, width, height = width, opacity = 1, localSize = false) {
  const result = mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 center = modelViewMatrix * vec4(0.,0.,0.,1.);
          float size = ${localSize ? 'length(modelViewMatrix[0].xyz)' : '1.'};
          gl_Position = projectionMatrix * (center + vec4(position.xy*size,0.,0.));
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

export function starSurface(color, radius = 7.6, redSupergiant = false) {
  const starColor = color === undefined ? new THREE.Color('#ffd78b') : new THREE.Color(color);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarm: { value: starColor.clone().multiplyScalar(0.72) },
      uGiant: { value: redSupergiant ? 1 : 0 },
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
      uniform float uGiant;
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
        if (uGiant > 0.5) {
          float plume = fbm4(p * 3.2 + q * 1.9 + vec3(0., uTime * .023, 0.));
          vec3 red = mix(vec3(.23,.011,.004),vec3(1.82,.51,.095),smoothstep(.24,.71,plume));
          surfaceCol = mix(red, surfaceCol, .13) * (.62 + .39 * mu);
        }
        gl_FragColor = vec4(surfaceCol * hdrGain, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return mesh(new THREE.SphereGeometry(radius, radius > 8 ? 96 : 56, radius > 8 ? 64 : 40), material);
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

// Screen-space partials of the unit sphere give a world-space surface
// gradient from one height evaluation, without offset samples near the poles.
const reliefNormalGLSL = `
  vec3 reliefNormal(vec3 unitN, float h, float scale) {
    vec3 dx = dFdx(unitN), dy = dFdy(unitN);
    vec3 invX = cross(dy, unitN), invY = cross(unitN, dx);
    float det = dot(dx, invX);
    vec3 gradient = dFdx(h) * invX + dFdy(h) * invY;
    return normalize(unitN - scale * sign(det) * gradient / max(1.e-10, abs(det)));
  }`;

function planetMesh(body, displayRadius) {
  const world = resolveWorldSurface(body);
  if (world) return mesh(new THREE.SphereGeometry(displayRadius, 96, 64), createWorldMaterial(world));
  const outer = resolveOuterSurface(body);
  if (outer) return mesh(new THREE.SphereGeometry(displayRadius, 96, 64), createOuterMaterial(outer));
  const tint = new THREE.Color(body.color);
  const appearance = body.id === 'mars' ? 2 : body.id === 'neptune' ? 7
    : planetAppearances[body.material] ?? 0;
  const banded = body.kind === 'gas-giant' || body.kind === 'ice-giant'
    || ['jupiter', 'saturn', 'uranus', 'neptune'].includes(body.id);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: tint },
      uIce: { value: body.kind === 'ice-giant' && !appearance ? 1 : 0 },
      // Keep noise lattice coordinates small enough for single-precision GPU arithmetic.
      // Ten turns preserve the integer and tenths-frequency trigonometric phases.
      uSeed: { value: (hashSeed(body.id) * .000017) % (20 * Math.PI) },
      uLight: { value: new THREE.Vector3(0, 1, 0) },
      uRingSpan: { value: isMainSaturn(body)
        ? new THREE.Vector2(SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO - SATURN_RING_INNER_RATIO)
        : new THREE.Vector2(1.38 / 1.10, 1.17 / 1.10) },
      uDetailLevel: { value: 1.0 },
      uWeatherTime: { value: 0 },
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
      // Body class is immutable. Let the driver discard other planets' noise,
      // lighting and relief code before it optimizes this fragment program.
      const float uBanded = ${banded ? '1.0' : '0.0'};
      ${reliefNormalGLSL}
      const int uAppearance = ${appearance};
      const float uJovian = ${body.id === 'jupiter' ? '1.0' : '0.0'};
      uniform float uIce;
      uniform float uSeed;
      ${isMainSaturn(body) ? '#define SATURN_MAIN_RING_SHADOW\n' + saturnMainRingsGLSL : ''}
      uniform vec2 uRingSpan;
      uniform float uDetailLevel;
      uniform float uWeatherTime;
      varying vec3 vDirection;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vWorldOffset;
      varying vec3 vRingNormal;
      varying vec3 vEye;
      varying vec3 vWorldT;
      varying vec3 vWorldB;
      float hash3(vec3 p) {
        p = fract(p * vec3(.1031, .11369, .13787));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }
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
      ${appearance === 2 ? '#define MARS_SURFACE\n' + marsSurface : appearance === 5 ? saturnWeather : ''}
      float shelfHeight(vec3 p) {
        float continents = max(dot(p,normalize(vec3(.92,.48,.39))) - .67,
          max(dot(p,normalize(vec3(-.63,.35,.88))) - .78,
            max(dot(p,normalize(vec3(.47,-.42,-.88))) - .73,
              dot(p,normalize(vec3(-.70,-.64,-.80))) - .86)));
        float bays = noise3(p*5.8 + 26.)-.5;
        float coast = noise3(p*16.2 + 12. + bays*2.)-.5;
        return continents + bays*.44 + coast*.17 + (noise3(p*45. + coast*2.)-.5)*.052
          + (noise3(p*115.)-.5)*.016;
      }
      float planetHeight(vec3 p, int app, float seed, float detailLvl) {
        float height = 0.;
        if (app == 1) {
          float macro = fbm4(p * 5.2 + seed);
          float detail = noise3(p * 24.0 + seed * 1.3) * 0.32 + noise3(p * 54.0 + seed * 2.1) * 0.18
            + (detailLvl > 0.75 ? noise3(p * 108.0 + seed) * 0.09 : 0.0);
          float craters = abs(noise3(p * 22.0 + seed * 1.4) - 0.44);
          float rim = exp(-pow(abs(craters - 0.07) / 0.032, 2.0)) * 0.18 - (1.0 - smoothstep(0.0, 0.06, craters)) * 0.15;
          height = macro * 0.48 + detail + rim;
        } else if (app == 4) {
          float shelf = shelfHeight(p);
          float inland = smoothstep(.035, .14, shelf);
          float mtn = noise3(p * 26.0 + 4.1) * 0.55 + noise3(p * 58.0 + 9.2) * 0.30
            + (detailLvl > 0.75 ? noise3(p * 112.0) * 0.15 : 0.0);
          height = inland * (shelf * 0.65 + pow(mtn, 1.8) * 0.45);
        } else {
          height = fbm4(p * 5.0 + seed) * 0.25;
        }
        return height;
      }
      void main() {
        vec3 v = normalize(vDirection);
        vec3 baseN = normalize(vNormal);
        vec3 n = baseN;
        vec3 marsColor = vec3(0.);
        #if defined(MARS_SURFACE)
          float relief;
          marsSurface(v, marsColor, relief);
          n = reliefNormal(baseN, relief, .016 * smoothstep(.20,.65,uDetailLevel));
        #else
          float bumpScale = (uAppearance == 1) ? 1.55 : (uAppearance == 4) ? 0.75 : (uBanded > 0.5 ? 0.0 : 0.85);
          if (bumpScale > 0.01 && uDetailLevel > 0.25) {
            float height = planetHeight(v, uAppearance, uSeed, uDetailLevel);
            n = reliefNormal(baseN, height, 0.022 * bumpScale);
          }
        #endif
        float lon = atan(v.z, v.x);
        float latitude = asin(clamp(v.y, -1., 1.));
        float flow = sin(lon * 2.4 + latitude * 5.7 + uSeed) * .035
          + sin(lon * 5.1 - latitude * 3.2 + uSeed * 1.7) * .018
          + sin(lon * 11. + latitude * 9.) * .006;
        float shearPhase = sin(latitude * 26.0 + 0.6) * uWeatherTime * 0.018;
        float warpedLat = latitude + flow + uBanded * 0.003 * sin(lon * 7.0 + shearPhase + latitude * 35.0);
        float bandField = sin(warpedLat * 22. + sin(lon * 2.3 + uSeed) * .66
          + sin(lon * 5.2 - latitude * 1.7) * .21);
        float fineFlow = sin(warpedLat * 48. + sin(lon * 8. + warpedLat * 7.) * 1.8) * .45
          + sin(warpedLat * 81. + sin(lon * 15. - warpedLat * 4.) * 2.2) * .20;
        float cloudNoise = noise3(v * 18. + vec3(uSeed, 3.1, 8.7)) * .64
          + noise3(v * 43. + vec3(1.8, uSeed * 1.7, 4.2)) * .26
          + noise3(v * 91. + vec3(7.3, 2.2, uSeed)) * .10;
        vec3 jupiterCloud = vec3(0.0);
        if (uJovian > .5) {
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
          jupiterCloud = mix(vec3(.16,.11,.085), vec3(.68,.56,.42), mix(bandGate, jovianBandGate, uJovian));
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
        }

        vec3 L = normalize(uLight);
        vec3 V = normalize(vEye);
        vec3 H = normalize(L + V);
        float rawNdl = dot(baseN, L);
        float bumpNdl = dot(n, L);
        float sphereShadow = smoothstep(-0.08, 0.14, rawNdl);
        float light = max(0.0, bumpNdl) * sphereShadow;
        #ifdef SATURN_MAIN_RING_SHADOW
          // Use the disk's same Saturn-radius profile. Only the direct beam is
          // shadowed; the existing atmospheric and ambient term still fills the bands.
          vec3 ringPole = normalize(vRingNormal);
          float sunElevation = dot(L, ringPole);
          float safeMu = max(abs(sunElevation), .001);
          float hitDistance = -dot(vWorldOffset, ringPole) / (sunElevation < 0.0 ? -safeMu : safeMu);
          vec3 ringHit = vWorldOffset + L * hitDistance;
          float rho = length(ringHit) / max(length(vWorldOffset), .00001);
          // Derivatives stay outside the divergent receiver/shadow branch.
          float ringFilterWidth = min(.021, fwidth(rho) * .55);
          if (abs(sunElevation) > .001 && hitDistance > 0.0 && rawNdl > 0.0) {
            float tau = saturnOpticalDepth(rho, ringFilterWidth);
            light *= exp(-tau / max(.13, abs(sunElevation)));
          }
        #endif
        float sunFacing = smoothstep(-0.16, 0.32, rawNdl);
        float edge = pow(1.0 - max(0.0, dot(baseN, V)), 3.0);

        float terrain = (fbm4(v * 6.5 + uSeed) - 0.5) * 0.72 + (noise3(v * 22.0 + uSeed) - 0.5) * 0.28;
        float genericBands = sin(v.y * 27. + flow * 180.) * .15 + sin(v.y * 10.3 + lon * 1.2) * .06;
        float marks = mix(terrain * .38, genericBands + fineFlow * .045, uBanded);
        vec3 baseTint = uTint * (.76 + marks);
        float spec = 0.0;
        vec3 nightEmissive = vec3(0.0);

        if (uAppearance == 1) {
          float province = fbm4(v * 4.1 + uSeed);
          float region = province * .72 + noise3(v * 11.0 + uSeed + province * 1.6) * .28;
          float grain = noise3(v * 58.0 + uSeed) - .5;
          float craterFloor = (1.0 - smoothstep(.12, .28, abs(noise3(v * 27.0 + uSeed) - .28)));
          float ejecta = pow(max(0.0, 1.0 - abs(noise3(v * 15.0 + uSeed) - .42) * 7.0), 3.0);
          baseTint = mix(vec3(.032,.028,.024), vec3(.28,.25,.21), region) + grain * .065 - craterFloor * .03 + ejecta * .05;
        } else if (uAppearance == 2) {
          baseTint = marsColor;
        } else if (uAppearance == 3) {
          float broadFlow = noise3(v * vec3(2.5, 6.5, 2.5) + vec3(17., 4., 8.));
          float shear = warpedLat + (broadFlow - .5) * .29 + sin(lon * 2.0 + latitude * 5.0) * .035;
          float clouds = noise3(vec3(v.x * 4.2, shear * 34., v.z * 4.2) + vec3(7., 8., 12.));
          float veil = .57 + sin(shear * 23.0 + lon * 1.4) * .13 + (broadFlow - .5) * .32 + (clouds - .5) * .19;
          baseTint = mix(vec3(.28,.17,.075), vec3(.72,.57,.35), clamp(veil, 0.0, 1.0));
        } else if (uAppearance == 4) {
          float continentalShelf = shelfHeight(v);
          float land = smoothstep(-.005, .008, continentalShelf);
          float coast = smoothstep(-.10, -.008, continentalShelf);
          vec3 ocean = mix(vec3(.006,.038,.134), vec3(.018,.112,.205), coast);
          ocean += vec3(.008,.082,.080) * smoothstep(-.040, .002, continentalShelf);
          vec3 ground = mix(vec3(.026,.068,.020), vec3(.19,.115,.046),
            smoothstep(.45,.78,abs(v.y) + noise3(v * 4.0) * .47));
          float ridges = 1.0 - abs(fbm4(v * 19.0 + 2.5) * 2.0 - 1.0);
          ground *= .70 + .45 * ridges + .18 * cloudNoise;
          float snow = smoothstep(.90,.98,abs(v.y) + (cloudNoise - .5) * .082);
          float cloudBend = noise3(v * 3.6 + vec3(21.,5.,3.));
          float weather = noise3(vec3(v.x * 6.0, (latitude + (cloudBend - .5) * .40) * 10.0, v.z * 6.0) + vec3(22.,14.,4.));
          float cloudDetail = uDetailLevel > 0.25 ? noise3(v * 14.0 + vec3(8., 19., 5.)) * 0.14 : 0.0;
          float wisps = noise3(v * vec3(42., 70., 42.) + 2.7 * cloudBend + vec3(.024 * uWeatherTime, 0., 0.));
          float filigree = noise3(v * 105. + cloudBend * 5. + 2. * wisps);
          float cloudCover = smoothstep(.48, .86, weather + cloudDetail + .27 * (wisps - .58) - .05)
            * (.37 + .28 * wisps + .22 * filigree);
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
          float cityBlocks = smoothstep(.45, .86, noise3(v * 325. + 2.));
          nightEmissive = vec3(1.0, 0.58, 0.22) * cityMask * nightMask * (.5 + 1.4 * cityBlocks) * (1. - .82 * cloudCover)
            * ${body.id === 'earth' ? '1.' : '0.'};
        } else if (uAppearance == 5) {
          ${appearance === 5 ? 'baseTint = saturnWeather(v, latitude, uWeatherTime);' : ''}
          float sector = mod(lon + 3.14159265, 1.04719755) - 0.52359878;
          float hexDist = length(v.xz) * cos(sector);
          float hexInterior = (1.0 - smoothstep(.192, .220, hexDist)) * smoothstep(.90, .96, v.y);
          float hexJet = exp(-pow(abs(hexDist - .211) / .014, 2.0)) * smoothstep(.90, .96, v.y);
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
        vec3 lit = mix(baseTint, jupiterCloud, uJovian);
        lit = mix(lit, mix(lit, vec3(.16,.54,.64), .50), uIce);
        // A faint cool fill keeps topography readable at the terminator.
        vec3 fill = vec3(.016, .022, .033) * (.60 + .40 * max(0., baseN.y));
        lit = lit * (fill + light * .98) + vec3(.92, .96, 1.) * spec + nightEmissive;
        if (uAppearance == 4) {
          float twilight = exp(-abs(rawNdl + .015) * 13.);
          lit += vec3(.22, .48, .92) * edge * (.035 + .46 * sunFacing);
          lit += vec3(.11, .047, .018) * twilight * (.18 + edge);
        } else if (uAppearance == 2) {
          lit += vec3(.38, .16, .059) * edge * (.025 + .26 * sunFacing);
        }
        float rimScale = uJovian > 0.5 ? 0.38 : 0.82;
        lit += (uJovian > .5 ? vec3(.16,.12,.09) : uTint) * edge * sunFacing * (.06 + light * .09) * rimScale;
        lit += (uTint + vec3(.10,.16,.26)) * edge * sunFacing * (.06 + light * .09) * rimScale;
        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return mesh(new THREE.SphereGeometry(displayRadius, body.id === 'jupiter' ? 128 : 96, body.id === 'jupiter' ? 88 : 64), material);
}

// Deimos has broad, almost flat facets. Differentiating their normals can
// invert a nearly singular basis. Use the world-space direction of the
// height field instead, but keep the displaced surface normal for lighting.
const deimosReliefGLSL = `
  uniform mat4 modelMatrix;
  vec3 reliefNormal(vec3 unitN, float h, float scale) {
    vec3 radial = normalize(mat3(modelMatrix) * vPoint);
    vec3 dx = dFdx(radial), dy = dFdy(radial);
    float det = dot(unitN, cross(dx, dy));
    vec3 slope = cross(dFdx(h) * dy - dFdy(h) * dx, unitN);
    return normalize(unitN - scale * sign(det) * slope / max(1.e-10, abs(det)));
  }`;

function satelliteMesh(body, displayRadius, trueIo = false, trueTitan = false, trueEnceladus = false, directRelief = false) {
  if (trueEnceladus) return makeNaturalEnceladus(displayRadius);
  if (trueTitan) return makeNaturalTitanGlobe(displayRadius);
  const outer = resolveOuterSurface(body);
  if (outer) return mesh(new THREE.SphereGeometry(displayRadius, 64, 40), createOuterMaterial(outer));
  // 0=Io, 1=Europa, 2=Ganymede, 3=Callisto, 4=Luna/Generic, 5=Enceladus, 6=Titan, 7=Iapetus, 8=Mimas, 9=Triton
  const kindMap = {
    io: 0, europa: 1, ganymede: 2, callisto: 3,
    enceladus: 5, titan: 6, iapetus: 7, mimas: 8, triton: 9,
  };
  const kind = kindMap[body.id] ?? 4;
  const material = new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color(body.color) }, uLunar: { value: body.id === 'moon' }, uKind: { value: kind }, uLight: { value: new THREE.Vector3(1, 0, 0) } },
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
      // @atlas-galilean-shader
      ${body.id === 'deimos' ? deimosReliefGLSL : reliefNormalGLSL}
      uniform bool uLunar;
      // Jittered crater centres in object space, with raised rims and a
      // depressed floor. The two scales fade below a pixel at long range.
      float impact(vec3 p, float frequency) {
        vec3 cell = p * frequency;
        float seed = hash3(floor(cell));
        vec3 centre = .5 + .25 * (fract(vec3(11., 23., 57.) * seed) - .5);
        float r = mix(.10, .32, seed * seed);
        float d = length(fract(cell) - centre) / r;
        ${body.id === 'ganymede' ? `// Filter in crater radii: the narrow rim aliases in the 2x2
        // relief gradients well before the whole noise cell is subpixel.
        float pixel = length(fwidth(cell)) / r;
        // Conserve rim area as it widens; centres stay >= .375 from a cell edge.
        float rimWidth = min(.375 / r - .90, length(vec2(.19, 2. * pixel)));
        float rim = (1. - smoothstep(0., rimWidth, abs(d - .90))) * .19 / rimWidth;
        float bowl = 1. - smoothstep(.38, .88, d);
        float fade = 1. - smoothstep(.11, .43, pixel);` : directRelief && body.id === 'moon' ? `// Lunar relief: measure the least-resolved axis in crater radii.
        // Fade the narrow crest before the wider bowl; preserve resolved depths.
        float span = max(length(dFdx(cell)), length(dFdy(cell))) / r;
        float rim = (1. - smoothstep(0., .19, abs(d - .90))) * (1. - smoothstep(.055, .19, span));
        float bowl = 1. - smoothstep(.38, .88, d);
        float fade = 1. - smoothstep(.10, .36, span);` : `float rim = 1. - smoothstep(.0, .19, abs(d - .90));
        float bowl = 1. - smoothstep(.38, .88, d);
        float fade = 1. - smoothstep(.12, .72, length(fwidth(cell)));`}
        return (rim * .32 - bowl) * fade * r;
      }
      ${europaSurface}
      ${body.id === 'callisto' ? '#define CALLISTO_SURFACE\n' + callistoSurface : ''}
      ${trueIo ? '#define IO_NATURAL_SURFACE\n' + ioNaturalSurface : ''}
      // Shared slope and colour for three icy horizons. Direction-space
      // fields keep the grooves continuous as the moon turns.
      void icyHorizon(vec3 p, out vec3 albedo, out float height) {
        float zone = noise3(p*5.3+uKind);
        float plate = noise3(p*15.2+zone*2.);
        float grit = noise3(p*54.+plate*2.)-.5;
        float fade = 1.-smoothstep(.003,.021,length(fwidth(p)));
        float frost = (noise3(p*187.+grit*1.4)-.5)*fade;
        float province = .64*zone+.36*plate+.11*grit;
        height = .25*zone+.13*plate+.032*grit+.011*frost;
        if (uKind==2.) {
          float bright = smoothstep(.36,.66,province);
          float stripe = p.z+.51*p.x+.085*zone+.024*plate+.005*grit;
          float grooves = (.5+.5*sin(267.*stripe))*fade*bright;
          float craters = impact(p,11.)+.47*impact(p+1.7,31.);
          albedo = mix(vec3(.152,.116,.095),vec3(.69,.67,.61),bright);
          albedo *= .94+.19*grit-.16*grooves+.14*frost+craters;
          height += .66*craters-.016*grooves;
          // @atlas-galilean-ganymede
        } else if (uKind==5.) {
          float south = 1.-smoothstep(-.92,-.55,p.y);
          float seam = abs(plate-.48+.084*grit+.016*frost);
          float cracks = 1.-smoothstep(.002,.022,seam);
          float stripe = 1.-smoothstep(.02,.14,abs(sin(p.x*26.+p.z*14.)));
          float fault = max(cracks*.40,south*stripe);
          albedo = mix(vec3(.78,.87,.91),vec3(.18,.49,.65),fault);
          albedo *= .78+.34*province+.11*frost;
          height -= .029*fault;
        } else {
          float trough = abs(plate-.45+.066*grit+.011*frost);
          float split = 1.-smoothstep(.004,.048,trough);
          albedo = mix(vec3(.48,.31,.265),vec3(.79,.82,.85),smoothstep(.2,.72,province));
          albedo *= 1.-.19*split+.16*frost;
          height -= .041*split;
        }
      }
      float satHeight(vec3 p, float kind) {
        float base = noise3(p * 4.5 + kind) * 0.58 + noise3(p * 11.0 + kind * 1.7) * 0.42;
        float height = base * .78;${directRelief && body.id === 'iapetus' ? milonRelief : ''}
        if (uLunar) {
          height += impact(p, 9.) * 1.35 + impact(p + 2.1, 31.) * .54;
        }
        if (kind > 7.5 && kind < 8.5) {
          // 土卫一赫歇尔巨型撞击坑
          float d = length(p - normalize(vec3(0.45, 0.12, 0.88)));
          float bowl = 1.0 - smoothstep(0.0, 0.44, d);
          height = base * 0.65 - bowl * 0.48;
        }
        return height;
      }
      void main() {
        vec3 p = normalize(vPoint);
        vec3 baseN = normalize(vNormal);
        vec3 iceColor = vec3(0.);
        float h0;
        bool icy = uKind==2. || uKind==5. || uKind==9.;
        #ifdef IO_NATURAL_SURFACE
        float ioHeat;
        ioSurface(p,iceColor,h0,ioHeat);
        #elif defined(CALLISTO_SURFACE)
        callistoSurface(p,iceColor,h0);
        #else
        if (icy) icyHorizon(p,iceColor,h0);
        else if (uKind == 1.) europaSurface(p, iceColor, h0);
        else h0 = satHeight(p, uKind);
        #endif
        vec3 n = reliefNormal(baseN, h0, uLunar ? .033 : .018);
        vec3 L = normalize(uLight);
        float rawNdl = dot(baseN, L);
        float light = max(0., dot(n, L)) * smoothstep(-0.08, 0.14, rawNdl);
        float sunFacing = smoothstep(-0.14, 0.32, rawNdl);
        float limb = pow(1. - max(0., dot(baseN, normalize(vEye))), 2.8);

        vec3 albedo = uTint * (0.82 + h0 * 0.34);
        vec3 emissive = vec3(0.0);

        #ifdef IO_NATURAL_SURFACE
        albedo = iceColor;
        emissive = vec3(.26,.071,.013) * ioHeat * (1.-smoothstep(-.24,.06,rawNdl));
        #elif defined(CALLISTO_SURFACE)
        albedo = iceColor;
        #else
        if (uLunar) {
          float maria = smoothstep(.40, .62, noise3(p * 3.4) * .73 + noise3(p * 12.) * .27);
          albedo = mix(vec3(.27,.26,.255), vec3(.65,.63,.58), maria)
            * (.67 + .53 * h0 + .11 * noise3(p * 97.));
          light *= smoothstep(-.025, .035, dot(n,L));
        } else if (uKind < 0.5) {
          // 木卫一 Io：硫磺黄橙岩浆斑块 + 暗色火山口热点
          float sulfur = noise3(p * 5.2 + 2.1);
          float hotspot = smoothstep(0.76, 0.92, noise3(p * 11.5 + 4.3));
          albedo = mix(vec3(0.86, 0.68, 0.24), vec3(0.56, 0.22, 0.06), sulfur);
          albedo = mix(albedo, vec3(0.16, 0.08, 0.05), hotspot * 0.85);
          emissive = vec3(1.0, 0.36, 0.06) * hotspot * 0.45;
        } else if (uKind < 1.5 || icy) {
          albedo = iceColor;
        } else if (uKind > 5.5 && uKind < 6.5) {
          // 土卫六 Titan：橙色雾霾底色 + 暗甲烷湖泊
          float lake = smoothstep(0.62, 0.78, noise3(p * 4.2 + 3.7)) * smoothstep(0.45, 0.85, abs(p.y));
          albedo = mix(vec3(0.78, 0.54, 0.26), vec3(0.22, 0.14, 0.09), lake * 0.75);
        } else if (uKind > 6.5 && uKind < 7.5) {
          // 土卫八 Iapetus：著名的阴阳双色调
          float darkSide = smoothstep(-0.22, 0.32, p.x);
          albedo = mix(vec3(0.82, 0.80, 0.76), vec3(0.18, 0.15, 0.13), darkSide);
        }

        #endif
        #ifdef IO_NATURAL_SURFACE
        vec3 color = albedo * (vec3(.005,.005,.008) + light*.94) + emissive;
        #else
        vec3 color = albedo * (vec3(.023, .029, .041) + light * .94) + emissive;
        color += albedo * limb * sunFacing * 0.10;
        #endif
        // @atlas-galilean-finish
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const detailed = body.id === 'moon' || displayRadius > 100;
  const geo = new THREE.SphereGeometry(displayRadius, detailed ? 88 : 36, detailed ? 60 : 26);
  applyIrregularMoonGeometry(geo, body.id, displayRadius);
  const m = mesh(geo, material);
  attachSatellitePhenomena(body, m, displayRadius, trueIo);
  upgradeSatellitePhenomena(body, m, displayRadius);
  return m;
}

function craft() {
  const ship = createFrostStarship(ATLAS_SPACE_PALETTE);
  // Space navigation uses +Z forward, local flight uses -Z.
  ship.userData.filigree.rotation.y = Math.PI;
  return ship;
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

// A small contact shadow keeps feet grounded even with real-time shadows off.
// Fit its vertices to the same terrain sampler used by the walking controller.
function groundContact(scene, seed, sample=terrainHeight) {
  const geometry = new THREE.PlaneGeometry(1.7, 1.36, 4, 4).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      opacity: { value: .62 },
      // Local centre and radius of the support disc. Radius zero means terrain.
      support: { value: new THREE.Vector3() },
      projection: { value: 0 },
      ready: { value: 0 },
    },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float opacity;
      uniform vec3 support;
      uniform float projection;
      uniform float ready;
      void main() {
        vec2 offset = coord * vec2(.85, -.68);
        if (support.z > 0. && distance(offset, support.xy) > support.z) discard;
        float r = dot(coord, coord);
        float shadow = opacity * exp(-3.1 * r) * (1. - smoothstep(.42, 1., r));
        float ring = 1. - smoothstep(.018, .037, abs(length(offset) - .39));
        float ticks = (1. - smoothstep(.012,.028,min(abs(offset.x),abs(offset.y))))
                    * smoothstep(.26,.29,length(offset)) * (1. - smoothstep(.47,.5,length(offset)));
        float guide = projection * max(ring, ticks);
        vec3 ink = mix(vec3(1., .77, .38), vec3(.55, 1., .97), ready);
        gl_FragColor = vec4(mix(vec3(.024, .018, .036), ink, guide), max(shadow, guide));
      }`,
  });
  const shadow = new THREE.Mesh(geometry, material);
  shadow.name = 'Surface contact shadow';
  const points = geometry.getAttribute('position');
  shadow.visible = false;
  scene.add(shadow);
  let lastPad = null;
  return (x, z, visible, elevation, pad, projecting, ready=true) => {
    const moved = !shadow.visible || shadow.position.x !== x || shadow.position.z !== z || lastPad !== pad;
    shadow.visible = visible && (elevation < 3 || projecting);
    if (!shadow.visible) return;
    material.uniforms.opacity.value = .62 * Math.max(0, 1 - elevation / 3);
    material.uniforms.projection.value = projecting ? .98 : 0;
    material.uniforms.ready.value = ready ? 1 : 0;
    if (!moved) return;
    lastPad = pad;
    const disc = material.uniforms.support.value;
    if (pad) disc.set(pad.x - x, pad.z - z, pad.r);
    else disc.set(0,0,0);
    const base = pad?.y ?? sample(x, z, seed);
    shadow.position.set(x, base + .035, z);
    for (let i = 0; i < points.count; i++) {
      points.setY(i, pad ? 0 : sample(x + points.getX(i), z + points.getZ(i), seed) - base);
    }
    points.needsUpdate = true;
  };
}

const DEPARTING = Object.freeze({ departing: true });
function usesReflections(root) {
  let required = false;
  root?.traverseVisible(node => {
    const mat = node.material;
    if (mat?.isMeshStandardMaterial || (Array.isArray(mat) && mat.some(m => m?.isMeshStandardMaterial))) required = true;
  });
  return required;
}

function linking(program) {
  return Boolean(program?.program && !program.isReady());
}

function disposeTree(scene, owner) {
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
    if (owner) owner.retireMaterial(material);
    else material.dispose();
  }
  geometries.forEach((geometry) => geometry.dispose());
  // Shared flight rasters outlive a scene switch and have their own owner.
  textures.forEach((texture) => { if (!texture.userData?.shared) texture.dispose(); });
  if (scene.userData?.envTarget) {
    scene.userData.envTarget.dispose();
    scene.userData.envTarget = null;
  }
  scene.environment = null;
  scene.clear();
}

// 00–04 / 06 深空大尺度场景构造群已外置至 ./scene/deep-field-scenes.js

// One procedural disk for the atlas and the flight chart. Navigation and
// selection belong to the caller so fictional ports never enter the star catalog.
export function createMilkyWayDisk(catalog, seed, ratio, selectedSystemId = null) {
  const source = catalog ?? seededGalaxy(seed, 6200);
  const layout = buildGalaxyLayout(source, seed);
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
    const lod = hashSeed(`${seed}:galaxy-lod:${entry.id}`) / 4294967296;
    stars.push({
      ...toWorld(entry.display, entry.display.size, entry.display.color), id: entry.id, lod,
      selected: entry.id === selectedSystemId
    });
  }
  const mainDisk = starPoints(stars, 3.9, .95, ratio, { lod: true });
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
        segment.size, strong ? ATLAS_SPACE_PALETTE.star : ATLAS_SPACE_PALETTE.hullShadow));
      // A few resolved knots sit inside arm fragments, with rare cool young stars.
      if (segment.branch || radius < .23 || radius > .86 || detailRandom() > (strong ? .19 : .10)) continue;
      const cool = detailRandom() < .36;
      const spread = .010 + detailRandom() * .015;
      const population = 9 + Math.floor(detailRandom() * 17);
      if (cool) {
        const glow = .76 + detailRandom() * .24;
        diffuse.push(toWorld({ ...segment, opacity: .14 * glow }, 7.7 * glow, ATLAS_SPACE_PALETTE.energyDeep));
        diffuse.push(toWorld({ ...segment, opacity: .60 * glow }, 2.25 * glow, ATLAS_SPACE_PALETTE.star));
      }
      for (let member = 0; member < population; member += 1) {
        const x = scatter();
        const z = scatter();
        const prominence = (1 - Math.min(1, Math.hypot(x, z) * .56)) * (.55 + detailRandom() * .45);
        diffuse.push(toWorld({
          x: segment.x + x * spread, y: segment.y + scatter() * spread * .48,
          z: segment.z + z * spread, opacity: prominence * ((cool ? .74 : .62) - radius * .18)
        },
          .44 + prominence * (cool ? 1.20 : .79), cool ? ATLAS_SPACE_PALETTE.star : ATLAS_SPACE_PALETTE.starWarm));
      }
    }
  }
  const dust = layout.dust.map(point => toWorld(point, 1.1 + point.size * 32, ATLAS_SPACE_PALETTE.void));
  const armLayer = starPoints(strongArms, 2.05, .54, ratio);
  const secondaryArms = starPoints(weakArms, 1.75, .30, ratio);
  const dustLayer = starPoints(dust, 1.45, .31, ratio, { blending: THREE.NormalBlending });
  const diffuseLayer = starPoints(diffuse, 2.7, .68, ratio);
  const barLayer = starPoints(layout.bar.map(point => toWorld(point, point.size, ATLAS_SPACE_PALETTE.edge)), 2.15, .66, ratio);
  const bulgeLayer = starPoints(layout.bulge.map(point => toWorld(point, point.size, ATLAS_SPACE_PALETTE.starWarm)), 2.05, .77, ratio);
  dustLayer.renderOrder = -.5;
  for (const layer of [armLayer, secondaryArms, dustLayer, diffuseLayer, barLayer, bulgeLayer]) {
    layer.userData.baseOpacity = layer.material.uniforms.uOpacity.value;
  }
  const galaxyStructure = new THREE.Group();
  const diffuseBed = galaxyDiffuseBed(layout.seed);
  const { nebulaLayer, clusterLayer } = galaxyPopulationLayers(layout, toWorld, ratio, ATLAS_SPACE_PALETTE);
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
  galaxyStructure.add(diffuseBed, mainDisk, barLayer, bulgeLayer, armLayer, secondaryArms, diffuseLayer, nebulaLayer, clusterLayer, dustLayer);
  const dustVolume = createGalacticDust(layout, toWorld, seed);
  galaxyStructure.add(dustVolume);
  return {
    galaxyStructure, mainDisk, ids, indexById, driftLayers,
    armLayer, secondaryArms, dustLayer, diffuseLayer, barLayer, bulgeLayer,
    diffuseBed, dustVolume, nebulaLayer, layout, spacePalette: ATLAS_SPACE_PALETTE
  };
}

// Share the atlas fields with the warp camera without changing the active atlas or its selection.
export function createWarpScaleField(parent, scale, ratio) {
  return buildDeepFieldComposition(parent, scale, 'ATLAS-7:scale:' + scale, ratio,
    { randomFor, starPoints, billboardGlow });
}

/**
 * Owns visuals and picking. The app supplies simulation state and handles input
 * and transitions. Yaw zero points along -Z and positive pitch looks upward.
 */
export class AtlasScene {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: getStoredGpuPowerPreference() });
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
    // 主图谱星舰自由驾驶物理控制器与跨尺度星尘流光隧道（0 每帧 GC 预分配）
    this.freeFlight = createAtlasFreeFlight({ chaseDistance: 7.6, chaseHeight: 2.15, lookAhead: 12.0 });
    this._flightQuat = new THREE.Quaternion();
    this._flightFlipY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    this._flightCamPos = new THREE.Vector3();
    this._flightCamLook = new THREE.Vector3();
    this._flightFovBox = { value: 52 };
    this._flightBodies = [];
    this.flightLens = new FlightLens();
    this._flightStar = {x:0,y:0,z:0,radius:0};
    this._flightLastHint = '';
    this.warpTunnel = null;
    this.orbitBodyKey = null;
    this._warpDir = new THREE.Vector3();
    this._orbitShipPos = new THREE.Vector3();
    this._orbitShipQuat = new THREE.Quaternion();
    this._orbitShipEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._lastWarpAccent = '';
    this._nominalFov = 52;
    this._warpFovApplied = false;
    this.orbitSkyTicket = null;
    this.orbitPreview = null;
    this.orbitEnvTask = null;
    this.retiredMaterials = new Set();
    this.retireTimer = null;
    this.envTargetCache = new Map();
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

  // Resolve the rendered position, including drift, before releasing the old scene.
  systemAnchor(id) {
    if (this.scale !== 5) {
      const key = this.scale === 10 ? (id === 'sol' ? 'local-bubble'
        : id === 'betelgeuse-supergiant' ? 'betelgeuse' : resolveExploreRoute(id)?.exploreId ?? id) : id;
      const star = this.picks.find(item => item.userData.hit?.id === key);
      return star?.getWorldPosition(new THREE.Vector3());
    }
    const { solarOrbitSystem, milkyWayOrbitals, galaxyStructure, galaxyIndexById, mainDisk } = this.data;
    const pin = resolveExploreRoute(id)?.exploreId ?? id;
    const position = id === 'sol' ? solarOrbitSystem?.currentSunPos : milkyWayOrbitals?.byId.get(pin)?.currentPos;
    if (position) return galaxyStructure.localToWorld(position.clone());
    const index = galaxyIndexById.get(id);
    if (index === undefined) return null;
    const point = new THREE.Vector3().fromBufferAttribute(mainDisk.geometry.getAttribute('position'), index);
    galaxyDriftPosition(point, this.galaxyClock, mainDisk.material.uniforms.uGalaxyDrift.value);
    return mainDisk.localToWorld(point);
  }

  // Keep only one GPU scene alive. The switch happens under the peak of the glow.
  // Each scale has its own model coordinates. Fly toward the source anchor
  // before switching, with only one GPU scene resident at a time.
  deferVoyage(state) {
    if (!state.voyage.index || state.userReducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (this.transfer) {
      if (this.transfer.phase === 'arrive') return false;
      if (this.transfer.progress < 1) return true;
      Object.assign(this.transfer, { phase: 'arrive', progress: 0, last: null });
      return false;
    }
    if (!this.frameReady || (this.view === state.view && this.scale === state.scaleId)) return false;
    let anchor;
    if (this.view === 'solar') anchor = this.target.clone();
    else if ([5, 6, 10].includes(this.scale)) anchor = this.systemAnchor('sol');
    else {
      const pos = this.scale === 0 ? COSMIC_WEB_LANDMARKS.find(item => item.id === 'local')?.pos
        : this.scale === 2 ? getBasinNodes().milkyWay
        : this.scale === 3 ? getSuperclusterNodes().milkyWay
        : this.scale === 4 ? localGroupScenePositions().milkyWay : null;
      if (pos) anchor = this.data.field.localToWorld(new THREE.Vector3(...pos));
    }
    if (!anchor) return false;
    this.transfer = {
      anchor, phase: 'depart', progress: 0, last: performance.now(), guided: true,
      reach: this.view === 'solar' ? .36 : .96,
      from: this.camera.position.clone(), aim: this.aim.clone(),
    };
    return true;
  }

  deferSystemEntry(state) {
    if (state.voyage) return this.deferVoyage(state);
    if (this.state?.voyage) return false;
    if (!this.transfer && !(this.frameReady && this.view === 'galaxy'
      && [5, 6, 10].includes(this.scale) && state.view === 'solar')) return false;
    const id = state.selectedSystemId;
    const skip = state.view !== 'solar' || !id || state.paused || state.userReducedMotion
      || Boolean(state.atlasWarpFrame?.active)
      || state.cruiserTour || state.interactionActive || state.observationFocused || state.catalogOpen
      || window.__ATLAS_SNAP_CAMERA__ || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (skip || (this.transfer && (this.transfer.id !== id || this.transfer.zoom !== state.observation?.zoom))) {
      if (this.systemPreview?.fromTransfer) this.takeSystemPreview();
      if (this.data?.solarOrbitSystem?.root) this.data.solarOrbitSystem.root.visible = true;
      this.transfer = null;
      this.renderDirty = true;
      return false;
    }
    if (!this.transfer) {
      const anchor = this.systemAnchor(state.systemSpec?.flightSector?.id ?? id);
      if (!anchor) return false;
      this.transfer = {
        id, anchor, zoom: state.observation?.zoom, phase: 'depart', progress: 0,
        reach: this.scale === 5 ? 0.74 : 0.82,
        from: this.camera.position.clone(), aim: this.aim.clone(), last: performance.now()
      };
      this.prepareTransferPreview(id, state);
    }
    if (this.transfer.phase === 'arrive') return false;
    if (this.transfer.progress < 1) return true;
    Object.assign(this.transfer, { phase: 'arrive', progress: 0, last: null });
    return false;
  }

  ensureWarpTunnel() {
    if (!this.scene) return null;
    if (this.warpTunnel && this.warpTunnel.group.parent === this.scene) return this.warpTunnel;
    if (this.warpTunnel) {
      this.warpTunnel.dispose();
      this.warpTunnel = null;
    }
    this.warpTunnel = createScaleWarpTunnel(this.scene, { streakCount: 220 });
    return this.warpTunnel;
  }

  activateFreeFlight() {
    this.flypast?.dispose();
    this.flypast=null;
    if (!this.scene || !this.camera) return false;
    this.flightLens.reset();
    const scaleId = this.scale ?? 8;
    const pos = this.camera.position;
    const look = this.aim ?? this.target;
    const pilot = this.data.arrival?.pilot;
    const takeover = pilot?.ready ? pilot : null;
    this.freeFlight.activate({ position: pos, targetPos: look, scaleId, takeover, camera:this.camera });
    if (takeover) {
      const planet = this.data.arrival.planet;
      if (planet && takeover.position.distanceTo(planet.object.position) <
          7*planet.framingRadius*(planet.spinPivot?.scale.x ?? 1)) {
        this._flightAnchor = {planet, last:planet.object.position.clone(), delta:new THREE.Vector3()};
      }
      this.data.arrival=null;
      this.goal.copy(pos);
      this.freeFlight.computeCameraPose(this.goal,this.target,this._flightFovBox);
      this.aim.copy(this.target);
    }
    this._flightLastHint = '';
    this.renderDirty = true;
    return true;
  }

  deactivateFreeFlight() {
    this.flypast?.dispose();
    this.flypast=null;
    this.freeFlight.deactivate();
    this.pendingLanding = null;
    if (this.view === 'solar' && this.camera.near !== .10) {
      this.camera.near = .10;
      this.camera.updateProjectionMatrix();
    }
    this.flightLens.reset();
    this._flightAnchor=null;
    this._flightLastHint = '';
    this.renderDirty = true;
  }

  stepFreeFlight(dt) {
    if (!this.state?.freeFlight) return false;
    if (!this.freeFlight.state.active) {
      this.activateFreeFlight();
    }
    const bodies = this._flightBodies;
    bodies.length = 0;
    const anchor = this._flightAnchor;
    if (anchor) {
      const pos = anchor.planet.object.position;
      anchor.delta.subVectors(pos,anchor.last);
      this.freeFlight.followAnchor(anchor.delta);
      this.flightLens.followAnchor(anchor.delta);
      this.flypast?.followAnchor(anchor.delta);
      this.camera.position.add(anchor.delta);
      this.aim.add(anchor.delta);
      anchor.last.copy(pos);
      const limit = anchor.planet.framingRadius * (anchor.planet.spinPivot?.scale.x ?? 1) * 7;
      if (this.freeFlight.state.position.distanceTo(pos)>limit) this._flightAnchor=null;
    }
    let starRadius = 0;
    if (this.scale === 7 || this.scale === 8) {
      starRadius = this.data.procedural ? 6.8 : 8.2;
      const planets = this.data.planets ?? [];
      for (let i = 0; i < planets.length; i += 1) {
        const item = planets[i];
        const b = item.body;
        const r = chartPlanetRadius(item);
        const landable = b.kind !== 'gas-giant' && b.kind !== 'ice-giant'
          && !['jupiter', 'saturn', 'uranus', 'neptune'].includes(b.id);
        bodies.push({
          id: b.id,
          name: b.name ?? b.id,
          position: item.object.position,
          radius: r,
          landable,
        });
      }
      const moons = this.data.moonsAll ?? [];
      for (let i = 0; i < moons.length; i += 1) {
        const m = moons[i];
        bodies.push({
          id: m.id,
          name: m.name ?? m.id,
          position: m.model.position,
          radius: chartMoonRadius(m),
          landable: true,
        });
      }
    }
    const event = this.freeFlight.update(dt, {
      shipId: this.state.shipVariant,
      bodies,
      starRadius,
      skimBody: this._flightAnchor?.planet.body.id,
      scaleId: this.scale ?? 8,
    });
    const st = this.freeFlight.state;
    const fov = this.freeFlight.computeCameraPose(this._flightCamPos, this._flightCamLook, this._flightFovBox);
    if (this.view === 'solar') {
      if (!this._flightAnchor && st.nearestBody?.altitudeRatio < 5) {
        const planet = this.data.planets.find(item => item.body.id === st.nearestBody.id);
        if (planet) this._flightAnchor = { planet, last: planet.object.position.clone(), delta: new THREE.Vector3() };
      }
      const clip = Math.min(.10, .36 * st.chaseScale);
      if (Math.abs(this.camera.near - clip) > .06 * clip) {
        this.camera.near = clip;
        this.camera.updateProjectionMatrix();
      }
    }
    const cruiser = this.data.cosmicCruiser;
    if (cruiser) {
      cruiser.setManualPose(st.position, this._flightQuat.copy(st.quaternion).multiply(this._flightFlipY), dt, st.boost, true);
      // Focus lenses deliberately move away from the normal chase framing.
      // Derive their subject size from the unmodified chase camera first.
      const axis = this.direction.subVectors(this._flightCamLook, this._flightCamPos).normalize();
      const depth = this.offset.subVectors(st.position, this._flightCamPos).dot(axis);
      const size = projectedHullScale(clamp(depth, .5*st.chaseScale, 12*st.chaseScale), fov, this.camera.aspect);
      cruiser.root.scale.setScalar(size / cruiser.shipPivot.scale.x);
    }
    this.goal.copy(this._flightCamPos);
    this.target.copy(this._flightCamLook);
    const ship=this.data.cosmicCruiser;
    if (this.flightLens.active && ship && this.view==='solar' && !this.transfer && !this.state.atlasWarpFrame?.active) {
      this._flightStar.radius=starRadius;
      bodies.push(this._flightStar);
      const radius=1.62*ship.shipPivot.scale.x*ship.root.scale.x;
      this.setFov(this.flightLens.compose(this.state.paused ? 0 : dt,st.position,st.quaternion,radius,
        this.camera.aspect,st.speed/(24*st.rigScale),this.goal,this.target,fov,
        this.state.userReducedMotion || this.state.reduceEffects,bodies,st.velocity));
    } else {
      this.setFov(fov);
      if (this.state.flightFirst) {
        this.goal.copy(st.position);
        this.target.set(0,0,-1).applyQuaternion(st.quaternion).add(st.position);
        if (ship) ship.root.visible = ship.trailLine.visible = false;
      } else if (this.state.shipLens && ship) {
        positionShipCamera(this.offset,this.state.shipLens,7.8*st.chaseScale,0,st.quaternion);
        this.goal.copy(st.position).add(this.offset);
        this.target.copy(st.position);
      }
    }
    // 高速加力时轻微点亮星尘速度线
    const tunnel = this.ensureWarpTunnel();
    if (tunnel && !this.transfer) {
      tunnel.setIntensity(st.boost > 0.25 ? (st.boost - 0.25) * 0.48 : 0);
    }
    const hint = st.approachCandidate
      ? `进入 ${st.approachCandidate.name} 进近区 · ${st.fromArrival ? '自由掠飞，按 [L] 降落' : '继续俯冲或按 [L] 连续降落'}`
      : st.altitudeHint;
    if (hint !== this._flightLastHint) {
      this._flightLastHint = hint;
      this.callbacks?.onFreeFlightStatus?.({
        hint,
        speed: st.speed,
        boost: st.boost,
        approachCandidate: st.approachCandidate,
      });
    }
    if (event?.triggerLanding) {
      tunnel?.trigger?.(1, '#7cd8ff');
      this.pendingLanding = event.triggerLanding;
    }
    return true;
  }

  advanceTransfer() {
    const move = this.transfer;
    const now = performance.now();
    const leaving = move.phase === 'depart';
    const dtMs = Math.max(4, now - (move.last ?? now));
    const step = dtMs / (move.guided ? (leaving ? 1050 : 940) : (leaving ? 560 : 680));
    move.last = now;
    move.progress = Math.min(1, move.progress + Math.min(.34, step));
    const t = move.progress;
    const tunnel = this.ensureWarpTunnel();
    if (leaving) {
      const warpIntensity = THREE.MathUtils.smoothstep(t, 0.06, 0.92);
      if (tunnel) {
        if (!move._tunnelTriggered) {
          move._tunnelTriggered = true;
          tunnel.trigger(1, move.guided ? '#8fd8ff' : '#ffd8a4');
        }
        tunnel.setIntensity(warpIntensity);
      }
      // 银河俯冲靠近太阳系锚点时及时收起宏观示意轨道教学小球，避免镜头怼进低模彩球形成模糊大圆块
      if (this.scale === 5 && this.data?.solarOrbitSystem?.root && t > 0.24) {
        this.data.solarOrbitSystem.root.visible = false;
      }
      this.setFov((move.baseFov ?? 50) + 14 * warpIntensity);
      this.aim.lerpVectors(move.aim, move.anchor, THREE.MathUtils.smoothstep(t, 0, .68));
      this.camera.position.lerpVectors(move.from, move.anchor, (move.reach ?? .80) * t * t * (2 - t));
      this.camera.lookAt(this.aim);
      tunnel?.update(Math.min(0.05, dtMs / 1000), this.camera);
      this.renderer.render(this.scene, this.camera);
      this.diagnostics.renderCount++;
      if (this.scale === 5) this.diagnostics.galaxyRenderCount++;
      // 离去冲刺窗口仅预构建场景并预编译首帧轻量预览着色器，绝不堆积重型着色器阻塞 D3D11 首帧
      if (t > 0.06 && this.systemPreview?.fromTransfer && !this.systemPreview.previewWarmed) {
        this.warmSystemFrame();
      }
    } else {
      const fade = (1 - t) * (1 - t);
      if (tunnel) {
        tunnel.setIntensity(fade * 0.92);
        tunnel.update(Math.min(0.05, dtMs / 1000), this.camera);
      }
      this.aim.copy(this.target);
      this.camera.position.copy(this.goal).sub(this.target).multiplyScalar(1 + .85 * fade).add(this.target);
      if (t === 1) {
        tunnel?.setIntensity(0);
        this.transfer = null;
      }
    }
  }

  orbitAngles() {
    const { x, y, z } = this.offset.copy(this.camera.position).sub(this.aim);
    return { yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)) };
  }

  setState(state) {
    if (this.deferSystemEntry(state)) return;
    this.state = state;
    const seed = String(state.view === 'surface' ? (state.surfaceTarget?.seed ?? state.seed ?? 'ATLAS-7') : (state.seed ?? 'ATLAS-7'));
    const view = ['galaxy', 'solar', 'surface', 'orbit'].includes(state.view) ? state.view : 'galaxy';
    const defaultScale = { galaxy: 5, solar: 8, surface: 9, orbit: 8 }[view];
    const scale = view === 'surface' || view === 'orbit'
      ? defaultScale : clamp(Math.round(finite(state.scaleId, defaultScale)), 0, 10);
    const markerSource = state.survey?.sites ?? [];
    const signature = view === 'surface' ? markerSource.map(({ id, type }) => id + ':' + type).join('|') : '';
    const galaxy = view !== 'surface' && view !== 'orbit' && scale === 5 && Array.isArray(state.galaxy)
      ? state.galaxy : null;
    const systemSpec = view !== 'surface' && view !== 'orbit' && scale === 7 && Array.isArray(state.systemSpec?.planets)
      ? state.systemSpec : null;
    const systemPlanets = systemSpec?.planets ?? null;
    const systemKey = systemSpec?.id ?? null;
    const systemStarColor = systemSpec?.star?.color;
    const orbitTarget = view === 'orbit' ? orbitStageTarget(state) : null;
    const iceMoon = orbitTarget && orbitNaturalIceMoon(orbitTarget, state);
    const orbitBodyKey = view === 'orbit'
      ? `${state.orbitBody?.id ?? state.selectedMoon ?? state.selectedPlanet ?? 'mars'}:${state.orbitBody?.isMoon ? 'm' : 'p'}:${state.orbitBody?.isStar ? 's' : 'b'}`
        + (usesVenusClouds(orbitTarget, state) ? ':venus-clouds' : '')
        + (orbitNaturalIo(orbitTarget, state) ? ':natural-io' : '')
        + (orbitNaturalTitan(orbitTarget, state) ? ':natural-titan' : '')
        + (orbitNaturalEnceladus(orbitTarget, state) ? ':natural-enceladus' : '')
        + (usesMercuryRelief(orbitTarget, state) ? ':mercury-relief' : '')
        + (iceMoon ? ':natural-' + iceMoon.moon.id : '')
      : null;
    if (view === this.view && scale === this.scale && seed === this.seed && signature === this.markerSignature
      && galaxy === this.galaxy && systemPlanets === this.systemPlanets
      && systemKey === this.systemKey && systemStarColor === this.systemStarColor
      && orbitBodyKey === this.orbitBodyKey) {
      this.state = state;
      this.setShipVariant(state.shipVariant);
      return;
    }
    const departingHull = this.data?.pilot?.visible ? this.data.pilot
      : this.data?.ship?.visible ? this.data.ship
      : (this.data?.grandCruiser ?? this.data?.cosmicCruiser)?.shipPivot;
    if (this.frontier) { this.frontier.dispose(); this.frontier = null; }
    if (this.vfx) { this.vfx.dispose(); this.vfx = null; }
    if (this.data?.fpsViewModel) this.data.fpsViewModel.dispose();
    // disposeTree below retires linking materials after ANGLE finishes. In
    // particular, switching charts can interrupt the black-hole lens shader.
    this.data?.extremeStarFx?.dispose?.({ sceneOwnsTree:true });
    this.data?.landmarks?.dispose();
    this.data?.routeLandmark?.dispose?.();
    if (this.data?.grandOrbit?.dispose) this.data.grandOrbit.dispose(this.retireMaterial.bind(this));
    const staged = view === 'solar' ? this.takeSystemPreview(systemSpec, seed) : this.takeSystemPreview();
    if (view !== 'orbit') this.discardOrbitPreview();
    this.solarMaterials?.dispose(this.retireMaterial.bind(this));
    this.solarMaterials = null;
    this.flypast?.dispose();
    this.flypast=null;
    this.data?.earthCockpit?.dispose?.();
    this.data?.futureGround?.userData.dispose();
    if (this.scene) disposeTree(this.scene, this);
    if (this.view === 'surface' && this.data.renderScale && this.data.renderScale !== 1) {
      this.renderer.setPixelRatio(this.ratio);
    }
    if (this.view === 'orbit' && view !== 'orbit') {
      this.camera.near = 0.10;
      this.camera.far = 9000;
      this.camera.updateProjectionMatrix();
    }
    this.view = view;
    this.scale = scale;
    this.seed = seed;
    this.markerSignature = signature;
    this.galaxy = galaxy;
    this.systemPlanets = systemPlanets;
    this.systemKey = systemKey;
    this.systemStarColor = systemStarColor;
    this.orbitBodyKey = orbitBodyKey;
    this.frameReady = false;
    this.renderDirty = true;
    this.sceneRevision += 1;
    this.lastRenderedSelection = null;
    this.galaxyTrackedIndex = -1;
    this.scene = staged?.scene ?? new THREE.Scene();
    this.scene.background = new THREE.Color(ATLAS_SPACE_PALETTE.void);
    this.picks = staged?.picks ?? [];
    this.galaxyPickCache = null;
    this.data = {};
    if (view === 'surface') this.buildSurface(markerSource);
    else if (view === 'orbit') this.buildOrbit();
    else if (scale === 5) this.buildGalaxy(galaxy);
    else if (scale === 7 || scale === 8) {
      this.data = staged?.data ?? this.buildSolar(scale === 7, systemSpec);
      this.solarMaterials = staged?.materials ?? prepareSolarMaterials(this.scene, this.data, this.renderer);
    }
    else this.buildDeepField();
    this.setShipVariant(state.shipVariant);
    if (departingHull) {
      const incoming = this.data.pilot ?? this.data.ship ?? this.data.cosmicCruiser?.shipPivot;
      incoming?.userData.inheritSpin?.(departingHull);
      this.data.grandCruiser?.shipPivot.userData.inheritSpin(departingHull);
    }
    this.applyQualityUniforms();
    this.renderer.renderLists.dispose();
  }

  setShipVariant(variant = 'elysanthem') {
    if (!this.data || this.data.shipVariant===variant) return variant;
    this.data.shipVariant=variant;
    const ships = [this.data?.pilot, this.data?.parked, this.data?.ship,
      this.data?.cosmicCruiser, this.data?.grandCruiser];
    for (const ship of ships) {
      if (ship?.setVariant) ship.setVariant(variant);
      else ship?.userData?.setVariant?.(variant);
    }
    return variant;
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
    this.data?.grandOrbit?.frameParent?.(this.camera.aspect);
    this.orbitPreview?.stage?.frameParent?.(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.frameReady = false;
    this.renderDirty = true;
    this.resizeRevision += 1;
    this.galaxyPickCache = null;
    return true;
  }

  buildGalaxy(catalog) {
    const { galaxyStructure, mainDisk, ids, indexById, driftLayers, armLayer, secondaryArms, dustLayer, diffuseLayer, barLayer, bulgeLayer, diffuseBed, dustVolume, nebulaLayer, layout } = createMilkyWayDisk(catalog, this.seed, this.ratio, this.state.selectedSystemId);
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
    const solarOrbitSystem = createSolarGalacticOrbitSystem(galaxyStructure, billboardGlow);
    const milkyWayOrbitals = createMilkyWayOrbitalSystems(galaxyStructure, billboardGlow, starSurface);
    // 银心 Sgr A* 相对论黑洞（拉近银心可观察引力透镜光弧与多普勒红蓝移）
    const sgrABlackHole = createShowcaseBlackHole({
      radius: 0.34,
      diskInner: 0.58,
      diskOuter: 1.95,
      inclination: 0.32,
      quality: this.qualityTier ?? 'high',
    });
    galaxyStructure.add(sgrABlackHole.group);
    const updatePhenomena = createMilkyWayPhenomena(galaxyStructure, this.seed);
    galaxyStructure.rotation.x = -.16;
    const grandeurVeil = createCosmicGrandeurVeil(randomFor(this.seed + ':mw-veil'), this.ratio, 0.42);
    createObservableExtragalacticBackdrop(this.scene);
    const cosmicCruiser = createCosmicCruiser(this.scene, billboardGlow, ATLAS_SPACE_PALETTE);
    cosmicCruiser.configure({ scale: 1.55, orbitRadius: 8.5, speed: 24 });
    this.scene.add(grandeurVeil, distantStars(this.seed, this.ratio, 1450, .28, true, false, ATLAS_SPACE_PALETTE), galaxyStructure);
    this.data = {
      mainDisk, galaxyStructure, galaxyIds: ids, galaxyIndexById: indexById,
      galaxySelection: selection, selectedIndex: -1, armLayer, secondaryArms, dustLayer, diffuseLayer, barLayer, bulgeLayer,
      diffuseBed, dustVolume, sgrABlackHole, nebulaLayer, driftLayers, solarOrbitSystem, milkyWayOrbitals, cosmicCruiser, updatePhenomena, layoutStats: layout.stats, provenance: layout.provenance
    };
  }

  buildDeepField() {
    const scene = this.scene;
    const seed = this.seed + ':scale:' + this.scale;
    const veilIntensity = this.scale === 0 ? 0.24 : 0.38;
    scene.add(
      createCosmicGrandeurVeil(randomFor(seed + ':veil'), this.ratio, veilIntensity),
      distantStars(seed, this.ratio, 1450, .54, false, false, ATLAS_SPACE_PALETTE),
    );
    const deps = { randomFor, starPoints, billboardGlow, starSurface };
    if (this.scale >= 0 && this.scale <= 4) {
      const built = buildDeepFieldComposition(scene, this.scale, seed, this.ratio, deps);
      if (built) this.data = built;
    } else if (this.scale === 6) {
      const built = buildDeepNeighborhood(scene, seed, this.ratio, this.picks, deps);
      if (built) this.data = built;
      const cosmicCruiser = createCosmicCruiser(scene, billboardGlow, ATLAS_SPACE_PALETTE);
      cosmicCruiser.configure({ scale: 1.05, orbitRadius: 9.0, speed: 22 });
      this.data.cosmicCruiser = cosmicCruiser;
    } else if (this.scale === 10) {
      const built = buildDeepOrionArm(scene, seed, this.ratio, this.picks, deps);
      if (built) this.data = built;
      const cosmicCruiser = createCosmicCruiser(scene, billboardGlow, ATLAS_SPACE_PALETTE);
      cosmicCruiser.configure({ scale: 1.35, orbitRadius: 11.0, speed: 26 });
      this.data.cosmicCruiser = cosmicCruiser;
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

  buildSolar(procedural, systemSpec, scene = this.scene, picks = this.picks) {
    const starPhenomenon = procedural ? (systemSpec?.star?.phenomenon || null) : null;
    const isBlackHole = !starPhenomenon && procedural && (systemSpec?.hazard ?? 0) >= 60;
    const isProtostar = !starPhenomenon && !isBlackHole && procedural && systemSpec?.star?.starType === 'protostar';
    const starColor = procedural ? systemSpec?.star?.color ?? '#ffd8a4' : '#ffd78b';
    let sunCore, starClock, solarCorona = null, solarProminence = null, solarStreamers = null, solarWindVeil = null, sunGlint = null;
    let solarShowcase = null, blackHoleShowcase = null, extremeStarFx = null;
    if (starPhenomenon) {
      const fxRadius = starPhenomenon === 'black-hole' ? 11.2 : starPhenomenon === 'dyson-array' ? 10.6 : 10.2;
      extremeStarFx = createExtremeStarPhenomenon(starPhenomenon, fxRadius);
      sunCore = extremeStarFx ? extremeStarFx.group : starSurface(starColor);
      const sunPoint = new THREE.PointLight(starColor, 4.1, 0, 0.08);
      const spaceFill = new THREE.AmbientLight('#5c739c', 0.56);
      sunCore.add(sunPoint, spaceFill);
      starClock = { value: 0 };
    } else if (isBlackHole) {
      blackHoleShowcase = createShowcaseBlackHole({
        radius: 5.4,
        diskInner: 9.2,
        diskOuter: 26.0,
        inclination: 0.24,
        quality: this.qualityTier ?? 'high',
      });
      sunCore = blackHoleShowcase.group;
      starClock = { value: 0 };
    } else {
      sunCore = isProtostar ? protostarVisual(starColor) : starSurface(starColor, 7.6, (systemSpec?.flightSector?.id ?? systemSpec?.id) === 'betelgeuse-supergiant');
      if (systemSpec?.flightSector && !isProtostar) {
        // Retain the catalog hue of blue, red and warm stellar primaries.
        sunCore.material.uniforms.uBright.value.set(starColor).lerp(new THREE.Color('#fff9ee'),0.13);
      }
      starClock = (isProtostar ? sunCore.children[0] : sunCore).material.uniforms.uTime;
      solarCorona = createSolarCoronaShell(8.4, starColor);
      solarProminence = createEpicSolarProminence(7.6, starColor);
      solarStreamers = createSolarCoronaStreamers(7.6, this.seed ?? 'sol');
      solarWindVeil = createSolarWindVeil(8.6, (this.seed ?? 'sol') + ':wind');
      solarShowcase = createSolarProminenceSystem({
        radius: 7.45,
        prominenceCount: 8,
        windParticleCount: 340,
        quality: this.qualityTier ?? 'high',
      });
      const sunPoint = new THREE.PointLight(starColor, 3.8, 0, 0.08);
      const spaceFill = new THREE.AmbientLight('#5c739c', 0.48);
      sunGlint = createStarGlintSprite(starColor, procedural ? 44 : 46);
      sunGlint.userData.baseScale = sunGlint.scale.x;
      sunCore.add(solarCorona, solarProminence, solarStreamers, solarWindVeil, solarShowcase.group, sunPoint, spaceFill, sunGlint);
    }
    const tint = billboardGlow(procedural ? starColor : '#ffa844', procedural ? 26 : 30, procedural ? 26 : 30, .20);
    tint.userData.baseScale = tint.scale.x;
    if (extremeStarFx) tint.visible = false;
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
    const solarBackdrop = this.nextSolarSky ?? createSolarDeepBackdrop({ radius: 4200 });
    this.nextSolarSky = null;
    solarBackdrop.add(
      distantStars(this.seed + ':sol', this.ratio, Math.round(900 * solarBudget), .68, false, true),
    );
    if (procedural && !extremeStarFx) sunCore.scale.setScalar((systemSpec?.flightSector?.id ?? systemSpec?.id) === 'betelgeuse-supergiant' ? 1.58 : .85);
    for (let index = 0; index < bodies.length; index += 1) {
      const body = bodies[index];
      maxOrbit = Math.max(maxOrbit, body.orbit);
      const object = new THREE.Group();
      const sirius3System = procedural && isSirius3Orbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const sirius2System = procedural && isSirius2Orbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const vegaDSystem = procedural && isVegaDOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const carinaDSystem = procedural && isCarinaDOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const gargantuaHaloSystem = procedural && isGargantuaHaloOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const crabTitanSystem = procedural && isCrabTitanOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const proximaBSystem = procedural && isProximaBOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const proximaCSystem = procedural && isProximaCOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const cygnusBSystem = procedural && isCygnusBOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const velaBSystem = procedural && isVelaBOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const velaCSystem = procedural && isVelaCOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const velaDSystem = procedural && isVelaDOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const proximaDSystem = procedural && isProximaDOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const alphaCenABSystem = procedural && isAlphaCenABOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const sirius1System = procedural && isSirius1Orbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const sirius4System = procedural && isSirius4Orbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const vegaBSystem = procedural && isVegaBOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const vegaCSystem = procedural && isVegaCOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const carinaCSystem = procedural && isCarinaCOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const carinaESystem = procedural && isCarinaEOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const edmundsSystem = procedural && isEdmundsOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const crabAnvilSystem = procedural && isCrabAnvilOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const crabFrostSystem = procedural && isCrabFrostOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const dysonRelayInnerSystem = procedural && isDysonRelayInnerOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const dysonGardenSystem = procedural && isDysonGardenOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const carinaFSystem = procedural && isCarinaFOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const dysonIceOutpostSystem = procedural && isDysonIceOutpostOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const sanctumMirrorSystem = procedural && isSanctumMirrorOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const cygnusCSystem = procedural && isCygnusCOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const cygnusDSystem = procedural && isCygnusDOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1hSystem = procedural && isTrappist1hOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const siriusBDwarfSystem = procedural && isSiriusBDwarfOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const carinaBSystem = procedural && isCarinaBOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const millerSystem = procedural && isMillerOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const mannSystem = procedural && isMannOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1bSystem = procedural && isTrappist1bOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1cSystem = procedural && isTrappist1cOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1dSystem = procedural && isTrappist1dOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1eSystem = procedural && isTrappist1eOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1fSystem = procedural && isTrappist1fOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const trappist1gSystem = procedural && isTrappist1gOrbit({ id: body.id, isMoon: false, isStar: false, systemId: systemSpec?.id }, { systemSpec });
      const sysId07 = procedural && systemSpec?.isCatalogPreset === true ? systemSpec.id : null;
      const markTrueForm07 = (obj, skipRings = false) => {
        if (!obj) return obj;
        obj.traverse?.((node) => { node.userData = node.userData || {}; node.userData.nativeTrueFormGlobe = true; });
        obj.userData = obj.userData || {};
        obj.userData.nativeTrueFormGlobe = true;
        if (skipRings) obj.userData.skipBuiltinRings = true;
        return obj;
      };
      const model = sirius3System ? createSirius3OrbitGlobe(THREE, body.radius * 1.10)
        : sirius2System ? createSirius2OrbitGlobe(THREE, body.radius * 1.10)
        : vegaDSystem ? createVegaDOrbitGlobe(THREE, body.radius * 1.10)
        : carinaDSystem ? createCarinaDOrbitGlobe(THREE, body.radius * 1.10)
        : gargantuaHaloSystem ? createGargantuaHaloOrbitGlobe(THREE, body.radius * 1.10)
        : crabTitanSystem ? createCrabTitanOrbitGlobe(THREE, body.radius * 1.10)
        : proximaBSystem ? createProximaBOrbitGlobe(THREE, body.radius * 1.10)
        : proximaCSystem ? createProximaCOrbitGlobe(THREE, body.radius * 1.10)
        : cygnusBSystem ? createCygnusBOrbitGlobe(THREE, body.radius * 1.10)
        : velaBSystem ? createVelaBOrbitGlobe(THREE, body.radius * 1.10)
        : velaCSystem ? createVelaCOrbitGlobe(THREE, body.radius * 1.10)
        : velaDSystem ? createVelaDOrbitGlobe(THREE, body.radius * 1.10)
        : proximaDSystem ? createProximaDOrbitGlobe(THREE, body.radius * 1.10)
        : alphaCenABSystem ? createAlphaCenABOrbitGlobe(THREE, body.radius * 1.10)
        : sirius1System ? createSirius1OrbitGlobe(THREE, body.radius * 1.10)
        : sirius4System ? createSirius4OrbitGlobe(THREE, body.radius * 1.10)
        : vegaBSystem ? createVegaBOrbitGlobe(THREE, body.radius * 1.10)
        : vegaCSystem ? createVegaCOrbitGlobe(THREE, body.radius * 1.10)
        : carinaCSystem ? createCarinaCOrbitGlobe(THREE, body.radius * 1.10)
        : carinaESystem ? createCarinaEOrbitGlobe(THREE, body.radius * 1.10)
        : edmundsSystem ? createEdmundsOrbitGlobe(THREE, body.radius * 1.10)
        : crabAnvilSystem ? createCrabAnvilOrbitGlobe(THREE, body.radius * 1.10)
        : crabFrostSystem ? createCrabFrostOrbitGlobe(THREE, body.radius * 1.10)
        : dysonRelayInnerSystem ? createDysonRelayInnerOrbitGlobe(THREE, body.radius * 1.10)
        : dysonGardenSystem ? createDysonGardenOrbitGlobe(THREE, body.radius * 1.10)
        : carinaFSystem ? createCarinaFOrbitGlobe(THREE, body.radius * 1.10)
        : dysonIceOutpostSystem ? createDysonIceOutpostOrbitGlobe(THREE, body.radius * 1.10)
        : sanctumMirrorSystem ? createSanctumMirrorOrbitGlobe(THREE, body.radius * 1.10)
        : cygnusCSystem ? createCygnusCOrbitGlobe(THREE, body.radius * 1.10)
        : cygnusDSystem ? createCygnusDOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1hSystem ? createTrappist1hOrbitGlobe(THREE, body.radius * 1.10)
        : siriusBDwarfSystem ? createSiriusBDwarfOrbitGlobe(THREE, body.radius * 1.10)
        : carinaBSystem ? createCarinaBOrbitGlobe(THREE, body.radius * 1.10)
        : millerSystem ? createMillerOrbitGlobe(THREE, body.radius * 1.10)
        : mannSystem ? createMannOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1bSystem ? createTrappist1bOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1cSystem ? createTrappist1cOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1dSystem ? createTrappist1dOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1eSystem ? createTrappist1eOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1fSystem ? createTrappist1fOrbitGlobe(THREE, body.radius * 1.10)
        : trappist1gSystem ? createTrappist1gOrbitGlobe(THREE, body.radius * 1.10)
        : sysId07 === 'dyson-horizon' && body.id === 'dyson-shepherd' ? markTrueForm07(makeShepherdGlobe(THREE, body.radius * 1.10), true)
        : sysId07 === 'elysian-sanctum' && body.id === 'sanctum-ember' ? markTrueForm07(createEmberGlobe(THREE, body.radius * 1.10))
        : sysId07 === 'elysian-sanctum' && body.id === 'sanctum-crown' ? markTrueForm07(makeCrownGlobe(THREE, body.radius * 1.10))
        : !procedural && body.id === 'mercury' ? markTrueForm07(makeMercuryGlobe(body.radius * 1.10, reliefNormalGLSL))
        : !procedural && body.id === 'venus' ? markTrueForm07(makeVenusCloudGlobe(body.radius * 1.10))
        : planetMesh(body, body.radius * 1.10);
      if (!procedural && body.id === 'jupiter') {
        const jupShowcase = createJupiterAtmosphereMaterial({ radius: body.radius * 1.10 });
        jupShowcase.group.children[0]?.geometry?.dispose?.();
        model.material?.dispose?.();
        model.material = jupShowcase.material;
        model.userData.jupiterShowcase = jupShowcase;
      } else if (!procedural && (body.id === 'uranus' || body.id === 'neptune')) {
        const iceShowcase = body.id === 'uranus'
          ? createUranusAtmosphereMaterial()
          : createNeptuneAtmosphereMaterial();
        model.material?.dispose?.();
        model.material = iceShowcase.material;
        model.userData.iceGiantShowcase = iceShowcase;
      }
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
          const trueIo = isSolarIo(moon, {
            system:systemSpec, parent:body, procedural,
            canonical:!procedural && body === SOLAR_IO_PARENT && moon === SOLAR_IO,
          });
          const moonSpec = { id: moon.id, isMoon: true, parentId: body.id, systemId: systemSpec?.id };
          const eosSystem = procedural && isEosOrbit(moonSpec, { systemSpec });
          const canisISystem = procedural && isCanisIOrbit(moonSpec, { systemSpec });
          const canisIISystem = procedural && isCanisIIOrbit(moonSpec, { systemSpec });
          const canisIIISystem = procedural && isCanisIIIOrbit(moonSpec, { systemSpec });
          const frostbiteSystem = procedural && isFrostbiteOrbit(moonSpec, { systemSpec });
          const glaciesSystem = procedural && isGlaciesOrbit(moonSpec, { systemSpec });
          const lyraISystem = procedural && isLyraIOrbit(moonSpec, { systemSpec });
          const vegaM1System = procedural && isVegaM1Orbit(moonSpec, { systemSpec });
          const vegaM2System = procedural && isVegaM2Orbit(moonSpec, { systemSpec });
          const vegaD1System = procedural && isVegaD1Orbit(moonSpec, { systemSpec });
          const keelISystem = procedural && isKeelIOrbit(moonSpec, { systemSpec });
          const argosISystem = procedural && isArgosIOrbit(moonSpec, { systemSpec });
          const argosIISystem = procedural && isArgosIIOrbit(moonSpec, { systemSpec });
          const argosIIISystem = procedural && isArgosIIIOrbit(moonSpec, { systemSpec });
          const keelIceSystem = procedural && isKeelIceOrbit(moonSpec, { systemSpec });
          const horizonISystem = procedural && isHorizonIOrbit(moonSpec, { systemSpec });
          const horizonIISystem = procedural && isHorizonIIOrbit(moonSpec, { systemSpec });
          const mannISystem = procedural && isMannIOrbit(moonSpec, { systemSpec });
          const taurusISystem = procedural && isTaurusIOrbit(moonSpec, { systemSpec });
          const boreasSystem = procedural && isBoreasOrbit(moonSpec, { systemSpec });
          const swanISystem = procedural && isSwanIOrbit(moonSpec, { systemSpec });
          const cygnusM2System = procedural && isCygnusM2Orbit(moonSpec, { systemSpec });
          const beaconISystem = procedural && isBeaconIOrbit(moonSpec, { systemSpec });
          const aureliaSystem = procedural && isAureliaOrbit(moonSpec, { systemSpec });
          const vegaD2System = procedural && isVegaD2Orbit(moonSpec, { systemSpec });
          const moonMesh = eosSystem ? createEosOrbitGlobe(THREE, moon.radius)
            : canisISystem ? createCanisIOrbitGlobe(THREE, moon.radius)
            : canisIISystem ? createCanisIIOrbitGlobe(THREE, moon.radius)
            : canisIIISystem ? createCanisIIIOrbitGlobe(THREE, moon.radius)
            : frostbiteSystem ? createFrostbiteOrbitGlobe(THREE, moon.radius)
            : glaciesSystem ? createGlaciesOrbitGlobe(THREE, moon.radius)
            : lyraISystem ? createLyraIOrbitGlobe(THREE, moon.radius)
            : vegaM1System ? createVegaM1OrbitGlobe(THREE, moon.radius)
            : vegaM2System ? createVegaM2OrbitGlobe(THREE, moon.radius)
            : vegaD1System ? createVegaD1OrbitGlobe(THREE, moon.radius)
            : keelISystem ? createKeelIOrbitGlobe(THREE, moon.radius)
            : argosISystem ? createArgosIOrbitGlobe(THREE, moon.radius)
            : argosIISystem ? createArgosIIOrbitGlobe(THREE, moon.radius)
            : argosIIISystem ? createArgosIIIOrbitGlobe(THREE, moon.radius)
            : keelIceSystem ? createKeelIceOrbitGlobe(THREE, moon.radius)
            : horizonISystem ? createHorizonIOrbitGlobe(THREE, moon.radius)
            : horizonIISystem ? createHorizonIIOrbitGlobe(THREE, moon.radius)
            : mannISystem ? createMannIOrbitGlobe(THREE, moon.radius)
            : taurusISystem ? createTaurusIOrbitGlobe(THREE, moon.radius)
            : boreasSystem ? createBoreasOrbitGlobe(THREE, moon.radius)
            : swanISystem ? createSwanIOrbitGlobe(THREE, moon.radius)
            : cygnusM2System ? createCygnusM2OrbitGlobe(THREE, moon.radius)
            : beaconISystem ? createBeaconIOrbitGlobe(THREE, moon.radius)
            : aureliaSystem ? createAureliaOrbitGlobe(THREE, moon.radius)
            : vegaD2System ? createVegaD2OrbitGlobe(THREE, moon.radius)
            : sysId07 === 'alpha-centauri' && moon.id === 'proxima-b-i' ? markTrueForm07(createCenMoonGlobe(THREE, moon.radius))
            : sysId07 === 'alpha-centauri' && moon.id === 'proxima-c-ii' ? markTrueForm07(createNotusGlobe(THREE, moon.radius))
            : sysId07 === 'alpha-centauri' && moon.id === 'acen-i' ? markTrueForm07(createRigilOrbitGlobe(THREE, moon.radius).mesh)
            : sysId07 === 'alpha-centauri' && moon.id === 'acen-ii' ? markTrueForm07(createTolimanIIGlobe(THREE, moon.radius))
            : sysId07 === 'alpha-centauri' && moon.id === 'acen-iii' ? markTrueForm07(createAcenIIIRockGlobe(THREE, moon.radius))
            : sysId07 === 'vela-pulsar' && moon.id === 'velad-i' ? markTrueForm07(makeRemnantGlobe(THREE, moon.radius, this.qualityMode))
            : sysId07 === 'cygnus-binary' && moon.id === 'cygd-i' ? markTrueForm07(makeCygnusM1Globe(THREE, moon.radius, this.qualityMode))
            : sysId07 === 'dyson-horizon' && moon.id === 'dgarden-i' ? markTrueForm07(makeAureliaDNativeGlobe(THREE, moon.radius, this.qualityMode))
            : sysId07 === 'dyson-horizon' && moon.id === 'dice-i' ? markTrueForm07(createRelayMoon(THREE, moon.radius))
            : sysId07 === 'dyson-horizon' && moon.id === 'dshep-i' ? markTrueForm07(createHeliosGlobe(THREE, moon.radius))
            : sysId07 === 'dyson-horizon' && moon.id === 'dshep-ii' ? markTrueForm07(createHeliosM2Globe(moon.radius))
            : sysId07 === 'crab-nebula' && moon.id === 'ctitan-i' ? markTrueForm07(makeNebulaIGlobe(THREE, moon.radius))
            : sysId07 === 'crab-nebula' && moon.id === 'ctitan-ii' ? markTrueForm07(createNebulaM2Globe(THREE, moon.radius))
            : sysId07 === 'elysian-sanctum' && moon.id === 'smirror-i' ? markTrueForm07(createEchoGlobe(THREE, moon.radius))
            : sysId07 === 'elysian-sanctum' && moon.id === 'scrown-i' ? markTrueForm07(createSanctumIGlobe(moon.radius))
            : sysId07 === 'elysian-sanctum' && moon.id === 'scrown-ii' ? markTrueForm07(createCrownFrostGlobe(THREE, moon.radius))
            : !procedural && moon.id === 'moon' ? createSolarMoonGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'europa' ? createSolarEuropaGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'ganymede' ? createSolarGanymedeGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'callisto' ? createSolarCallistoGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'mimas' ? createSolarMimasGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'iapetus' ? createSolarIapetusGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'phobos' ? createSolarPhobosGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'deimos' ? createSolarDeimosGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'proteus' ? createSolarProteusGlobe(THREE, moon.radius)
            : !procedural && moon.id === 'titan' ? markTrueForm07(makeNaturalTitanGlobe(moon.radius))
            : !procedural && moon.id === 'enceladus' ? markTrueForm07(makeNaturalEnceladus(moon.radius))
            : !procedural && moon.id === 'tethys' ? markTrueForm07(makeNaturalTethysGlobe(moon.radius))
            : !procedural && moon.id === 'dione' ? markTrueForm07(makeNaturalDioneGlobe(moon.radius))
            : !procedural && moon.id === 'rhea' ? markTrueForm07(makeNaturalRheaGlobe(moon.radius, reliefNormalGLSL))
            : !procedural && moon.id === 'miranda' ? markTrueForm07(makeNaturalMirandaGlobe(moon.radius, reliefNormalGLSL))
            : !procedural && moon.id === 'ariel' ? markTrueForm07(makeNaturalArielGlobe(moon.radius, reliefNormalGLSL))
            : !procedural && moon.id === 'umbriel' ? markTrueForm07(makeNaturalUmbrielGlobe(moon.radius, reliefNormalGLSL))
            : !procedural && moon.id === 'titania' ? markTrueForm07(makeNaturalTitaniaGlobe(moon.radius, reliefNormalGLSL))
            : !procedural && moon.id === 'oberon' ? markTrueForm07(makeNaturalOberonGlobe(moon.radius, reliefNormalGLSL))
            : !procedural && moon.id === 'triton' ? markTrueForm07(makeNaturalTritonGlobe(moon.radius))
            : !procedural && moon.id === 'nereid' ? markTrueForm07(makeNaturalNereidGlobe(moon.radius))
            : !procedural && trueIo ? markTrueForm07(satelliteMesh(moon, moon.radius, trueIo))
            : satelliteMesh(moon, moon.radius, trueIo);
          moonMesh.userData.hit = { type: 'moon', id: moon.id };
          moonLayer.add(moonMesh);
          picks.push(moonMesh);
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
      } else if (procedural && !model.userData.sirius3NativeOrbit && !model.userData.nativeTrueFormGlobe && (this.qualityConfig?.atmosphereShellsEnabled ?? true)) {
        const aInt = body.kind === 'gas-giant' ? 0.24 : body.kind === 'ice-giant' ? 0.42 : 0.34;
        model.add(createRayleighAtmosphere(body.radius * 1.10 * 1.025, body.color ?? starColor, aInt, 3.6));
      }
      const obliquityRad = !procedural ? THREE.MathUtils.degToRad(SOLAR_J2000_EPOCH[body.id]?.obliquityDeg ?? 0)
        : body.hasRing ? .33 * Math.sin(model.material?.uniforms?.uWorldSeed?.value ?? 1) : 0;
      const spinPivot = new THREE.Group();
      spinPivot.rotation.z = obliquityRad;
      spinPivot.add(model);
      object.add(spinPivot, marker);
      if (model.userData.skipBuiltinRings) {
        const outerRatio = Number.isFinite(body?.ringOuterRatio) ? body.ringOuterRatio : 2.55;
        framingRadius = body.radius * 1.10 * outerRatio;
      } else if (body.id === 'saturn' || (procedural && body.hasRing && (body.kind === 'gas-giant' || body.id === 'arr-desert'))) {
        const innerRatio = !isMainSaturn(body) && Number.isFinite(body?.ringInnerRatio) ? body.ringInnerRatio : 1.38 / 1.10;
        const outerRatio = !isMainSaturn(body) && Number.isFinite(body?.ringOuterRatio) ? body.ringOuterRatio : 2.55 / 1.10;
        const planetR = body.radius * 1.10;
        if (!isMainSaturn(body)) model.material?.uniforms?.uRingSpan?.value.set(innerRatio, outerRatio - innerRatio);
        framingRadius = planetR * outerRatio;
        const saturnSys = createSaturnRingSystem({
          saturnOptics: isMainSaturn(body),
          dustTint: procedural ? (body.ringColor ?? body.color) : undefined,
          innerRadius: planetR * innerRatio,
          outerRadius: planetR * outerRatio,
          planetRadius: planetR,
          particleCount: 600,
          quality: this.qualityTier ?? 'high',
        });
        spinPivot.add(saturnSys.group);
        model.userData.saturnRingShowcase = saturnSys;
      } else if (body.id === 'uranus' || (procedural && body.hasRing)) {
        const innerRatio = Number.isFinite(body?.ringInnerRatio) ? body.ringInnerRatio : 1.32 / 1.10;
        const outerRatio = Number.isFinite(body?.ringOuterRatio) ? body.ringOuterRatio : 1.78 / 1.10;
        const planetR = body.radius * 1.10;
        model.material.uniforms?.uRingSpan?.value.set(innerRatio, outerRatio - innerRatio);
        const minimum = planetR * innerRatio;
        const maximum = planetR * outerRatio;
        framingRadius = maximum;
        const uranusRings = createUranusRingMesh(minimum, maximum, planetR, model.material.uniforms?.uLight?.value);
        if (body?.ringColor && uranusRings?.material?.uniforms?.uColor) {
          uranusRings.material.uniforms.uColor.value.set(body.ringColor);
        }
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
      picks.push(model);
      const phase = procedural ? TAU * phaseRandom() : j2000PlanetMeanAnomaly(body.id);
      const exoElements = body.orbitElements ?? (procedural ? {
        eccentricity: +(0.025 + phaseRandom() * 0.16).toFixed(3),
        inclination: +(0.8 + phaseRandom() * 8.5).toFixed(2),
        node: Math.round(phaseRandom() * 360),
        periapsis: Math.round(phaseRandom() * 360),
      } : null);
      const elements = procedural ? exoElements : (body.orbitElements ?? SOLAR_ORBIT_ELEMENTS[body.id]);
      const useRealElements = Boolean(body.orbitElements || procedural);
      const readableOrbit = elements ? orbitShape(elements, true, index, useRealElements) : null;
      const referenceOrbit = elements ? orbitShape(elements, false, index, useRealElements) : null;
      planets.push({ body, object, spinPivot, model, marker, phase, moons, framingRadius, orbitLine: ring, phaseTrail, telemetryPin, readableOrbit, referenceOrbit });
      disk.add(object);
    }

    const belt = new THREE.Group();
    const sector=systemSpec?.flightSector;
    const retireMaterial = this.retireMaterial.bind(this);
    const landmarks=sector && createFlightLandmarks(THREE,sector,maxOrbit,retireMaterial);
    if (landmarks) {
      scene.add(landmarks.group);
      const port = landmarks.anchors.get('homeport-ring');
      if (port) {
        port.userData.hit = {type:'homeport',id:port.name};
        picks.push(port);
      }
    }
    if (!procedural || (systemSpec?.isCatalogPreset && !sector)) {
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
    } else if (!sector) {
      belt.add(createExoDebrisDisk(maxOrbit, starColor, phaseRandom, this.ratio));
    }
    const updateHalley = procedural ? null : createHalleyComet(scene, ringMesh);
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
    const cosmicCruiser = createCosmicCruiser(scene, billboardGlow, ATLAS_SPACE_PALETTE);
    cosmicCruiser.configure({ scale: 1.15, orbitRadius: 9.5, speed: 28 });
    // Include the normally lazy shock and trail materials in solar compile.
    cosmicCruiser.setWarpEnvelope(0, 0);
    scene.add(solarBackdrop, zodiacalDisk, ringMesh, moonOrbitLayer, belt, sunCore, tint, disk, moonLayer);
    const routeLandmark = createRouteLandmark(sector?.id==='imperial-core' ? sector.id : systemSpec?.id, planets, disk, retireMaterial);
    return { routeLandmark, landmarks, planets, sunCore, starClock, solarCorona, solarProminence, solarStreamers, solarWindVeil, solarShowcase, blackHoleShowcase, extremeStarFx, sunGlint, sunTint: tint, solarBackdrop, zodiacalDisk, ringMesh, sciFiGrid, belt, moonLayer, moonOrbitLayer, moonsAll, procedural, maxOrbit, updateHalley, cosmicCruiser };
  }

  warmMarsEntry(horizon) {
    if (!this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    // The surface shadow and fog flags change Three's program key, even
    // for an unlit sky. Link that variant in orbit, retaining no textures.
    const {vertexShader,fragmentShader}=horizon.material;
    this.marsHorizonLink??=new THREE.ShaderMaterial({
      vertexShader,fragmentShader,side:THREE.BackSide,
      depthWrite:false,transparent:true,toneMapped:false,
    });
    const mesh=new THREE.Mesh(horizon.geometry,this.marsHorizonLink);
    const stage=new THREE.Scene();
    lights(stage,2.45,[-48,46,-86],true);
    stage.fog=new THREE.FogExp2();
    this.renderer.compile(mesh,this.camera,this.scene);
    this.renderer.compile(mesh,this.camera,stage);
    // The skiff gains shadow receivers and an environment in descent.
    // Prepare the actual pilot here, then transfer it once to buildSurface.
    stage.environment=this.scene.environment;
    this.preparedMarsPilot=craft();
    this.renderer.compile(this.preparedMarsPilot,this.camera,stage);
  }

  prepareEarthEntry() {
    if (this.preparedEarthOrbit || !this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    if (this.renderer.info.programs.some(p=>p.name==='EarthOrbit')) return;
    // Match the surface program key and overlap the first link with world
    // generation. No shadow atlas, environment or terrain is rendered here.
    const stage = new THREE.Scene();
    lights(stage,2.45,[-48,46,-86],true);
    stage.fog = new THREE.FogExp2();
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(),earthOrbitMaterial());
    this.preparedEarthOrbit = mesh.material;
    this.renderer.compile(mesh,this.camera,stage);
    this.renderer.getContext().flush();
  }

  buildSurface(markerSource) {
    const target = this.state.surfaceTarget;
    const world = flightWorld(target,target?.isMoon,this.state.systemSpec?.id);
    const isMars = !target?.procedural && !target?.isMoon && (target?.id ?? this.state.selectedPlanet) === 'mars'
      && (target?.systemId ?? this.state.systemSpec?.id ?? 'sol') === 'sol';
    const envTarget = this.getCachedEnvMap(isMars ? 'mars' : 'orbit');
    if (envTarget) {
      this.scene.environment = envTarget.texture;
    }
    const biome = getExpeditionBiome(this.seed, isMars, target?.expeditionSite);
    const colonyBase = createExpeditionStation(this.seed, terrainHeight, biome, { mars: isMars });
    const heightAt = world === 'earth'
      ? courtyardTerrain(terrainHeight, this.seed, colonyBase.userData.stationAnchor) : terrainHeight;
    const terrain = createExpeditionTerrain(this.seed, biome, heightAt, {
      futureOnly: world === 'earth',
    });
    terrain.receiveShadow = true;
    const props = createExpeditionGeology(this.seed, biome, heightAt);
    const { ambient: surfaceAmbient, light: surfaceLight } = lights(this.scene, 2.45, [-48, 46, -86], true);
    const biomeFogColor = new THREE.Color(biome.fog);
    this.scene.fog = new THREE.FogExp2(biomeFogColor, 0.0044);
    const isLuna = target?.id === 'moon' && target.isMoon && !target.procedural
      && (target.systemId ?? this.state.systemSpec?.id ?? 'sol') === 'sol';
    const cygnusSite = this.state.systemSpec === getStarSystemPreset('cygnus-binary')
      && !target?.isMoon && (target?.id === 'cygnus-b' || target?.id === 'cygnus-c')
      && this.seed === `${this.state.seed}:${target.id}`;
    const sky = createExpeditionSky(biome, cygnusSite ? { observerId: target.id } : {
      observerId: isMars ? 'mars' : isLuna ? 'moon' : null,
      lunarObserverSite: isLuna ? target.lunarObserverSite : null,
      lunarEarthFactory: isLuna ? radius => planetMesh(SOLAR_BODIES.find(body => body.id === 'earth'), radius) : null,
    });
    sky.renderOrder = -5;
    const medium = approachMedium(biome);
    const clouds = medium === 'air' && !world ? [
      createExpeditionCloudLayer(36, 2.51, biome),
      createExpeditionCloudLayer(56, 3.82, biome),
      createExpeditionCloudLayer(78, 6.91, biome),
    ] : [];
    // Martian grit comes from weather, not the glowing ambient motes.
    // No suspended particles whatsoever on a vacuum trajectory.
    const spores = !world && medium === 'air' ? createExpeditionDust(this.seed, biome, terrainHeight, this.ratio) : null;
    if (spores) this.scene.add(spores.points);
    const scanPulse = createScanPulseEffect(this.scene);
    const kit = isLuna ? 'lunar' : isMars ? 'martian' : null;
    // Earth uses its own skinned traveller. Never show an EVA stand-in while
    // the GLB loads or allocate an invisible second rig for every frame.
    const player = world === 'earth' ? new THREE.Group() : createAuroraTraveller('#55eeff', 'pioneer', kit);
    if (world === 'earth') {
      player.name = 'Courtyard traveller anchor';
      player.userData.animate = ({ yaw }) => { player.rotation.y = yaw; };
    }
    const grains = kit && createEjecta(kit, (sx,sz)=>terrainHeight(sx,sz,this.seed));
    if (grains) {
      coatTerrain(terrain.material, kit);
      this.scene.add(grains.points);
    }
    // Resolve a crisper silhouette on the existing shadow map, without
    // requesting an extra pass or overriding the player's shadow setting.
    if ((isLuna || isMars || world==='earth') && surfaceLight?.shadow) {
      const shadow = surfaceLight.shadow;
      const span = isMars ? 34 : world==='earth' ? 41 : 19.5;
      Object.assign(shadow.camera,{left:-span,right:span,top:span,bottom:-span});
      shadow.camera.updateProjectionMatrix();
      shadow.normalBias=.018;
      shadow.bias=-.00018;
    }
    const pilot = (isMars && this.preparedMarsPilot) || craft();
    if (isMars) this.preparedMarsPilot=null;
    const course = createParkourCourse();
    this.scene.add(course.group);
    const cabin = cockpit();
    const earthCockpit = createEarthCockpit();
    pilot.visible = false;
    const parked = craft();
    const stars = distantStars(this.seed + ':surface', this.ratio, isMars ? 2300 : 1400);
    stars.visible = false;
    stars.renderOrder = -4;
    // Explore provides an explicit system id; the older main Star Chart
    // retains its canonical Sol selection instead of putting it on targets.
    const legacyMars = target?.systemId==null && !this.state.systemSpec && !this.state.currentPlanetSpec
      && this.state.selectedPlanet==='mars' && target?.visualBody?.id==='mars'
      && target.seed===`${this.state.seed}:mars`;
    const genuineMars = isMars && target?.id==='mars' && (target.systemId==='sol'||legacyMars)
      && target.procedural===false && target.isMoon===false;
    const field = createAuroraField(this.seed, heightAt, markerSource, parked, groundContact, this.scene, {
      mars:isMars, markedPad:Boolean(world), terrain:genuineMars?terrain:null, station:colonyBase.userData,
      courtyard: world === 'earth',
    });
    const fadeDock = createDockFade(parked);
    const wildlife = createSurfaceWildlife(this.seed, biome, heightAt);
    const ecology = createExpeditionEcology(this.seed, biome, heightAt, markerSource, {
      suppressEarthFlora: world === 'earth',
    });
    const weather = createExpeditionWeather(this.seed, biome);
    const groundDetail = createTerrainDetail(this.seed, biome, heightAt);
    this.scene.add(groundDetail.group);
    const globe = this.createApproachGlobe(target);
    const enableShadow = (obj) => obj.traverse((child) => {
      if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
    });
    if (world || isMars) {
      for (const ship of [pilot, parked]) ship.traverse(node => {
        if (node.isMesh && !node.material?.transparent) node.castShadow=true;
      });
    }
    enableShadow(player);
    enableShadow(colonyBase);
    enableShadow(wildlife.group);
    enableShadow(props);
    const skyline=world==='earth' || world==='moon'
      ? addLandingLandscape(props,world,this.seed,heightAt,randomFor(this.seed+':skyline'),terrain,{futureOnly:world==='earth'}) : null;
    // Earth gets an authored future settlement layer. It is independent from
    // the collision grid and loads Blender/rigged EVA assets lazily over a
    // procedural first-frame fallback.
    const futureGround = world === 'earth'
      ? createFutureGroundAssets({ seed: this.seed, terrainHeight: heightAt, dockHeight:field.dockHeight, anchor: colonyBase.userData.stationAnchor,
          warm: this.renderer.extensions.has('KHR_parallel_shader_compile')
            ? model=>Array.from(this.renderer.compile(model,this.camera,this.scene),
                mat=>this.renderer.properties.get(mat).currentProgram)
            : null })
      : null;
    if (futureGround) {
      player.traverse(node => node.layers.enable(HABITAT_LAYER));
      this.scene.add(futureGround);
      futureGround.userData.futureGround.bindPlayer?.(player);
      if (world === 'earth') {
        // The earlier Earth observatory/farm set remains available to mission
        // logic and collision queries, but the future settlement owns the
        // visible landing composition.
        colonyBase.visible = false;
      }
    }
    const approach = createPlanetApproach({ planet: globe, terrain, biome, world,
      preparedOrbit:world==='earth' ? this.preparedEarthOrbit : null,
      site:target?.lunarObserverSite, airless: biome.airless,
      // The Earth landing composition is owned by the future courtyard layer.
      // Excluding the legacy station here prevents approach.update() from
      // turning its visibility back on after the initial build.
      features: world === 'earth' ? [props] : [props, colonyBase] });
    approach.skyline=skyline;
    if (world==='earth') {
      this.preparedEarthOrbit=null; // now owned by the dome
      // The same dome also serves the ground observer when the jets are stowed.
      approach.touchdown=approach.profile.pose(0);
      this.scene.add(approach.entryDome);
    }
    this.scene.add(approach.group, ecology, weather);
    this.scene.add(sky, stars, terrain, props, colonyBase, wildlife.group, field.group, ...clouds, player, pilot, cabin);
    const surfaceObstaclesDocked = createSurfaceObstacles((sx, sz) => heightAt(sx, sz, this.seed), {
      stationAnchor: futureGround ? null : colonyBase.userData.stationAnchor,
      stationObstacles: futureGround ? null : colonyBase.userData.obstacles,
      sites: markerSource,
      shipDocked: true,
    });
    const sample = (x,z) => heightAt(x,z,this.seed);
    if (futureGround) {
      const site = markerSource[2];
      const courtyard = futureGround.userData.futureGround.anchor;
      surfaceObstaclesDocked.push(...futureGround.userData.futureGround.training.solids);
      // The ring motor sweeps a 2.2 m radius in its widest configuration.
      // Keep the walking lane and the lift rim available to pedestrians.
      const pad = markerSource[0];
      const hull = surfaceObstaclesDocked.find(solid=>solid.kind==='skiff-hull');
      if (hull) Object.assign(hull,{r:2.23, yMin:sample(pad.x,pad.z)-.06, yMax:sample(pad.x,pad.z)+4.05});
      for (const [dx,dz,r] of [[-3.68,-5.14,.74],[-5.36,-6.16,.41],[-2,-6.16,.41]]) {
        const x=pad.x+dx,z=pad.z+dz;
        surfaceObstaclesDocked.push({x,z,r,kind:'berth-bay',yMin:sample(x,z)-.12,yMax:sample(x,z)+2.7});
      }
      const cx = courtyard.x + SERVICE.ground.x, cz = courtyard.z + SERVICE.ground.z;
      surfaceObstaclesDocked.push({ x:cx, z:cz, r:.52, kind:'canal-cabinet',
        yMin:sample(cx,cz)-.1, yMax:sample(cx,cz)+1.16 });
      surfaceObstaclesDocked.push({ x:site.x, z:site.z, r:.92, kind:'survey-rover',
        yMin:sample(site.x,site.z)-.1, yMax:sample(site.x,site.z)+1.9 });
    }
    if(world==='earth')surfaceObstaclesDocked.push(...estateObstacles(sample));
    const surfaceObstaclesFlying = surfaceObstaclesDocked.filter((o) => o.kind !== 'skiff-hull');
    const lunarLink = createLunarLink(this.state.surfaceTarget, colonyBase.userData, markerSource, sample, surfaceObstaclesDocked);
    const lunarCar = lunarLink && createLunarCar(lunarLink, sample);
    if (lunarCar) colonyBase.add(lunarCar.root);
    this.data = {
      lunarLink, lunarCar, grains, heightAt, groundCamera:createGroundCamera(),
      terrain, props, sky, clouds, field, course, player, pilot, parked, cabin, earthCockpit, stars, biome, biomeFogColor, fadeDock,
      updateApproachIoPlume:globe.userData.updateIoPlume,
      surfaceAmbient, approach, ecology, weather, wildlife, cloudTint: new THREE.Vector3(...biome.horizon),
      padHeight: heightAt(0, 7, this.seed), contact: groundContact(this.scene, this.seed, heightAt),
      spores, scanPulse, colonyBase, futureGround, groundDetail, surfaceLight, stride: 0, previousX: null, previousZ: null,
      previousYaw: null, surfaceGait: 0, surfaceTurn: 0,
      surfaceObstaclesDocked, surfaceObstaclesFlying,
    };
    if (world==='earth') {
      this.data.earthSky=earthSkyResolution(this.scene,approach.entryDome,surfaceAmbient,surfaceLight);
    }
    if (world && this.state.approach && !this.state.approach.manual && this.renderer?.compile) {
      this.data.prepareLanding=landingPreflight(this.renderer,this.camera,this.scene,[
        approach.group.getObjectByName('Skiff lift jets'),approach.group.getObjectByName('Entry sheath'),
        ...this.scene.children.filter(o=>o.name==='Surface contact shadow'),
        terrain,props,colonyBase,futureGround,field.group,ecology,groundDetail.group,pilot,
        wildlife.group,weather,world==='earth'?null:sky,player,parked,
      ]);
    }
  }

  createApproachGlobe(target) {
    const body = target?.visualBody ?? SOLAR_BODIES.find(item => item.id === 'mars');
    if (!target?.isMoon) return planetMesh(body, 1);
    const system = this.state.systemSpec;
    const parentId = target.parentId ?? body.parentId ?? this.state.selectedPlanet ?? this.state.selectedSystemPlanet;
    const trueIo = isSolarIo(body, {
      target, system, parentId, procedural:this.state.procedural || this.state.scaleId === 7,
      canonical:!system?.planets && (body === SOLAR_IO || this.state.selectedMoon === 'io' && parentId === 'jupiter'),
    });
    return satelliteMesh(body, 1, trueIo);
  }

  createOrbitStage(rawBody, originX, originZ) {
    const body = rawBody?.body ?? rawBody;
    const isStar = Boolean(rawBody?.isStar || body?.isStar || String(body?.id || '').endsWith('-star'));
    const isMoon = !isStar && orbitTargetIsMoon(rawBody, body, this.state);
    const naturalIo = orbitNaturalIo(rawBody, this.state);
    const naturalTitan = orbitNaturalTitan(rawBody, this.state);
    const naturalEnceladus = orbitNaturalEnceladus(rawBody, this.state);
    const iceMoon = orbitNaturalIceMoon(rawBody, this.state);
    const parentBody = isMoon ? orbitParentBody(rawBody, body, this.state) : null;
    const candidateInput = isMoon && rawBody?.isMoon === true ? coordinatorMoon(this.state.systemSpec,rawBody) : null;
    const exactCandidate = candidateInput?.parent === parentBody?.id ? candidateInput : null;
    const candidateIdentity = exactCandidate ? {id:exactCandidate.id, systemId:'alpha-centauri', parentId:exactCandidate.parent, route:exactCandidate.route, isMoon:true} : null;
    const catalogObservation = !this.state.procedural && isMoon ? atlas6Identity(this.state.systemSpec, rawBody) : null;
    const exactObservation = catalogObservation?.parentId === parentBody?.id ? catalogObservation?.id : null;
    const remnant = exactObservation === 'velad-i';
    const cygnusM1 = exactObservation === 'cygd-i';
    const aureliaD = exactObservation === 'dgarden-i';
    const tolimanIII = isTolimanIIIComposition(candidateIdentity);
    const shepherd = !isMoon && !isStar && !this.state.procedural && exactShepherd(this.state.systemSpec, rawBody);
    const ember = !isMoon && !isStar && Boolean(emberTarget(this.state.systemSpec,rawBody));
    const crown = !this.state.procedural && isCrown(this.state.systemSpec?.id,body?.id,isMoon,isStar);
    const sanctumIHost = isMoon ? getSanctumIHost(this.state.systemSpec, rawBody) : null;
    const sanctumI = Boolean(sanctumIHost && sanctumIHost === parentBody);
    const frostHost = isMoon && canonicalCrownFrostHost(this.state.systemSpec, rawBody);
    const crownFrost = Boolean(frostHost && frostHost === parentBody);
    const relay = isMoon && exactRelayMoon(this.state.systemSpec?.id,body?.id,parentBody?.id,rawBody?.isMoon);
    const heliosHost = isMoon ? heliosIdentity(this.state.systemSpec,rawBody) : null;
    const helios = Boolean(heliosHost && heliosHost === parentBody);
    const heliosM2Host = isMoon ? getHeliosM2(this.state.systemSpec, rawBody) : null;
    const heliosM2 = Boolean(heliosM2Host && heliosM2Host === parentBody);
    const nebulaI = isMoon && !this.state.procedural && matchNebulaI(this.state.systemSpec, rawBody, parentBody);
    const nebulaM2Host = isMoon ? resolveNebulaM2Mother(this.state.systemSpec, rawBody) : null;
    const nebulaM2 = Boolean(nebulaM2Host && nebulaM2Host === parentBody);
    const echo = isMoon && echoIdentity(this.state.systemSpec, rawBody);
    const echoMoon = Boolean(echo && echo === parentBody);
    const eosNative = isMoon && isEosOrbit(rawBody, this.state);
    const sirius3Native = !isMoon && !isStar && isSirius3Orbit(rawBody, this.state);
    const sirius2Native = !isMoon && !isStar && isSirius2Orbit(rawBody, this.state);
    const canisINative = isMoon && isCanisIOrbit(rawBody, this.state);
    const canisIINative = isMoon && isCanisIIOrbit(rawBody, this.state);
    const canisIIINative = isMoon && isCanisIIIOrbit(rawBody, this.state);
    const frostbiteNative = isMoon && isFrostbiteOrbit(rawBody, this.state);
    const glaciesNative = isMoon && isGlaciesOrbit(rawBody, this.state);
    const vegaDNative = !isMoon && !isStar && isVegaDOrbit(rawBody, this.state);
    const lyraINative = isMoon && isLyraIOrbit(rawBody, this.state);
    const vegaM1Native = isMoon && isVegaM1Orbit(rawBody, this.state);
    const vegaM2Native = isMoon && isVegaM2Orbit(rawBody, this.state);
    const vegaD1Native = isMoon && isVegaD1Orbit(rawBody, this.state);
    const carinaDNative = !isMoon && !isStar && isCarinaDOrbit(rawBody, this.state);
    const keelINative = isMoon && isKeelIOrbit(rawBody, this.state);
    const argosINative = isMoon && isArgosIOrbit(rawBody, this.state);
    const argosIINative = isMoon && isArgosIIOrbit(rawBody, this.state);
    const argosIIINative = isMoon && isArgosIIIOrbit(rawBody, this.state);
    const keelIceNative = isMoon && isKeelIceOrbit(rawBody, this.state);
    const gargantuaHaloNative = !isMoon && !isStar && isGargantuaHaloOrbit(rawBody, this.state);
    const horizonINative = isMoon && isHorizonIOrbit(rawBody, this.state);
    const horizonIINative = isMoon && isHorizonIIOrbit(rawBody, this.state);
    const mannINative = isMoon && isMannIOrbit(rawBody, this.state);
    const crabTitanNative = !isMoon && !isStar && isCrabTitanOrbit(rawBody, this.state);
    const taurusINative = isMoon && isTaurusIOrbit(rawBody, this.state);
    const proximaBNative = !isMoon && !isStar && isProximaBOrbit(rawBody, this.state);
    const proximaCNative = !isMoon && !isStar && isProximaCOrbit(rawBody, this.state);
    const boreasNative = isMoon && isBoreasOrbit(rawBody, this.state);
    const cygnusBNative = !isMoon && !isStar && isCygnusBOrbit(rawBody, this.state);
    const swanINative = isMoon && isSwanIOrbit(rawBody, this.state);
    const cygnusM2Native = isMoon && isCygnusM2Orbit(rawBody, this.state);
    const velaBNative = !isMoon && !isStar && isVelaBOrbit(rawBody, this.state);
    const velaCNative = !isMoon && !isStar && isVelaCOrbit(rawBody, this.state);
    const beaconINative = isMoon && isBeaconIOrbit(rawBody, this.state);
    const velaDNative = !isMoon && !isStar && isVelaDOrbit(rawBody, this.state);
    const proximaDNative = !isMoon && !isStar && isProximaDOrbit(rawBody, this.state);
    const alphaCenABNative = !isMoon && !isStar && isAlphaCenABOrbit(rawBody, this.state);
    const sirius1Native = !isMoon && !isStar && isSirius1Orbit(rawBody, this.state);
    const sirius4Native = !isMoon && !isStar && isSirius4Orbit(rawBody, this.state);
    const vegaBNative = !isMoon && !isStar && isVegaBOrbit(rawBody, this.state);
    const vegaCNative = !isMoon && !isStar && isVegaCOrbit(rawBody, this.state);
    const carinaCNative = !isMoon && !isStar && isCarinaCOrbit(rawBody, this.state);
    const carinaENative = !isMoon && !isStar && isCarinaEOrbit(rawBody, this.state);
    const edmundsNative = !isMoon && !isStar && isEdmundsOrbit(rawBody, this.state);
    const aureliaNative = isMoon && isAureliaOrbit(rawBody, this.state);
    const crabAnvilNative = !isMoon && !isStar && isCrabAnvilOrbit(rawBody, this.state);
    const crabFrostNative = !isMoon && !isStar && isCrabFrostOrbit(rawBody, this.state);
    const dysonRelayInnerNative = !isMoon && !isStar && isDysonRelayInnerOrbit(rawBody, this.state);
    const dysonGardenNative = !isMoon && !isStar && isDysonGardenOrbit(rawBody, this.state);
    const carinaFNative = !isMoon && !isStar && isCarinaFOrbit(rawBody, this.state);
    const dysonIceOutpostNative = !isMoon && !isStar && isDysonIceOutpostOrbit(rawBody, this.state);
    const sanctumMirrorNative = !isMoon && !isStar && isSanctumMirrorOrbit(rawBody, this.state);
    const vegaD2Native = isMoon && isVegaD2Orbit(rawBody, this.state);
    const cygnusCNative = !isMoon && !isStar && isCygnusCOrbit(rawBody, this.state);
    const cygnusDNative = !isMoon && !isStar && isCygnusDOrbit(rawBody, this.state);
    const trappist1hNative = !isMoon && !isStar && isTrappist1hOrbit(rawBody, this.state);
    const siriusBDwarfNative = !isMoon && !isStar && isSiriusBDwarfOrbit(rawBody, this.state);
    const carinaBNative = !isMoon && !isStar && isCarinaBOrbit(rawBody, this.state);
    const millerNative = !isMoon && !isStar && isMillerOrbit(rawBody, this.state);
    const mannNative = !isMoon && !isStar && isMannOrbit(rawBody, this.state);
    const trappist1bNative = !isMoon && !isStar && isTrappist1bOrbit(rawBody, this.state);
    const trappist1cNative = !isMoon && !isStar && isTrappist1cOrbit(rawBody, this.state);
    const trappist1dNative = !isMoon && !isStar && isTrappist1dOrbit(rawBody, this.state);
    const trappist1eNative = !isMoon && !isStar && isTrappist1eOrbit(rawBody, this.state);
    const trappist1fNative = !isMoon && !isStar && isTrappist1fOrbit(rawBody, this.state);
    const trappist1gNative = !isMoon && !isStar && isTrappist1gOrbit(rawBody, this.state);
    const makeCandidate = !candidateIdentity ? null
      : isCenMoon(candidateIdentity) ? radius => createCenMoonGlobe(THREE,radius)
      : resolveRigilI(candidateIdentity) ? radius => createRigilOrbitGlobe(THREE,radius).mesh
      : isTolimanIITarget(candidateIdentity) ? radius => createTolimanIIGlobe(THREE,radius)
      : candidateIdentity.id==='proxima-c-ii' && candidateIdentity.route==='atlas-orbit:proxima-c-ii' ? radius => createNotusGlobe(THREE,radius)
      : tolimanIII ? radius => createAcenIIIRockGlobe(THREE,radius) : null;
    const moons = !isMoon && !isStar && Array.isArray(body?.moons) ? body.moons : [];
    const bodyId = String(body?.id || 'mars').toLowerCase();
    const orbitWorld = flightWorld(body,isMoon,this.state.systemSpec?.id);
    const marsOrbit = orbitWorld === 'mars';
    const hasRichAtmo = new Set(['earth', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'titan', 'triton']).has(bodyId);
    // Triton retains its physical tenuous atmosphere; the bespoke terrain
    // avoids rendering the generic, many-pixel turquoise Rayleigh shell.
    const airless = remnant || cygnusM1 || aureliaD || shepherd || ember || sanctumI || crownFrost || relay || helios || heliosM2 || nebulaI || nebulaM2 || echoMoon || eosNative || sirius3Native || sirius2Native || canisINative || canisIINative || canisIIINative || frostbiteNative || glaciesNative || vegaDNative || lyraINative || vegaM1Native || vegaM2Native || vegaD1Native || carinaDNative || keelINative || argosINative || argosIINative || argosIIINative || keelIceNative || gargantuaHaloNative || horizonINative || horizonIINative || mannINative || crabTitanNative || taurusINative || proximaBNative || proximaCNative || boreasNative || cygnusBNative || swanINative || cygnusM2Native || velaBNative || velaCNative || beaconINative || velaDNative || proximaDNative || alphaCenABNative || sirius1Native || sirius4Native || vegaBNative || vegaCNative || carinaCNative || carinaENative || edmundsNative || aureliaNative || crabAnvilNative || crabFrostNative || dysonRelayInnerNative || dysonGardenNative || carinaFNative || dysonIceOutpostNative || sanctumMirrorNative || vegaD2Native || cygnusCNative || cygnusDNative || trappist1hNative || siriusBDwarfNative || carinaBNative || millerNative || mannNative || trappist1bNative || trappist1cNative || trappist1dNative || trappist1eNative || trappist1fNative || trappist1gNative || Boolean(makeCandidate) || (isMoon && Boolean(naturalEnceladus || (iceMoon && !iceMoon.preserveAir))) || !isStar && !hasRichAtmo && Boolean(getExpeditionBiome(`${this.state.seed}:${bodyId}`).airless);
    const wonderSysId = String(rawBody?.systemId || this.state.systemSpec?.id || 'sol').toLowerCase();
    const wonderSpec = COSMIC_WONDERS_CATALOG.find((w) => (
      w.systemId === wonderSysId && (isStar ? w.isStar : w.targetId.toLowerCase() === bodyId)
    )) ?? null;

    // 探索级「超级巨无霸」近轨舞台（分级大尺度 + 星环本影 + 瑞利大气 + 云层 + 卫星远景母星 + JWST 深空 + 3D 奇观观测信标）
    const stage = createGrandOrbitStage({
      body,
      isMoon,
      isStar,
      aspect: this.camera.aspect,
      parentBody,
      moons,
      originX,
      originZ,
      airless,
      skipBuiltinRings: shepherd || sirius3Native || vegaDNative || carinaDNative || gargantuaHaloNative || crabTitanNative || proximaCNative || velaCNative || velaDNative || vegaCNative || carinaENative || crabFrostNative || dysonIceOutpostNative || cygnusDNative,
      marsOrbit, flightWorld: orbitWorld,
      surfaceOwner: {
        retireMaterial: material => this.retireMaterial(material),
        disposeSurface: globe => disposeTree(globe, this),
        compileSurface: globe => Array.from(this.renderer.compile(globe, this.camera, this.scene),
          material => this.renderer.properties.get(material).currentProgram),
        ready: programs => !programs.some(linking),
        uploadTexture: texture => this.renderer.initTexture(texture),
        primeMesh: source => primeSurface(this.renderer,this.camera,this.scene)({
          source, material:source.material, variant:'mesh',
        }),
      },
      sunDirection: marsOrbit ? new THREE.Vector3(-.44,.18,-.88) : aureliaD ? new THREE.Vector3(-.7,.4,.72)
        : eosNative ? new THREE.Vector3(-.74,.32,.59)
        : sirius3Native ? new THREE.Vector3(-.76,.28,.58)
        : vegaDNative ? new THREE.Vector3(-.74,.30,.60)
        : carinaDNative ? new THREE.Vector3(-.74,.29,.60)
        : gargantuaHaloNative ? new THREE.Vector3(-.72,.30,.62)
        : crabTitanNative ? new THREE.Vector3(-.74,.28,.60)
        : proximaCNative ? new THREE.Vector3(-.74,.30,.60)
        : velaCNative ? new THREE.Vector3(-.74,.29,.60)
        : velaDNative ? new THREE.Vector3(-.74,.28,.60)
        : vegaCNative ? new THREE.Vector3(-.74,.29,.60)
        : carinaENative ? new THREE.Vector3(-.74,.29,.60)
        : crabFrostNative ? new THREE.Vector3(-.74,.29,.60)
        : dysonIceOutpostNative ? new THREE.Vector3(-.74,.29,.60)
        : cygnusDNative ? new THREE.Vector3(-.74,.28,.60)
        : ember ? new THREE.Vector3(-.56,.48,.69)
        : crown ? new THREE.Vector3(-.80,.36,.51)
        : crownFrost ? new THREE.Vector3(...CROWN_FROST_SUN)
        : relay ? new THREE.Vector3(-.89,.30,.42)
        : echoMoon ? new THREE.Vector3(...ECHO_SUN)
        : tolimanIII ? new THREE.Vector3(-.86,.27,.34)
        : nebulaM2 ? new THREE.Vector3(-.89,.33,.30) : null,
      wonderSpec,
      createPlanetMesh: shepherd ? (_planet, radius) => makeShepherdGlobe(THREE, radius)
        : (p, radius) => {
            if ((sirius3Native && p === body) || (isMoon && parentBody && p === parentBody && isSirius3Orbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createSirius3OrbitGlobe(THREE, radius);
            }
            if ((vegaDNative && p === body) || (isMoon && parentBody && p === parentBody && isVegaDOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createVegaDOrbitGlobe(THREE, radius);
            }
            if ((carinaDNative && p === body) || (isMoon && parentBody && p === parentBody && isCarinaDOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCarinaDOrbitGlobe(THREE, radius);
            }
            if ((gargantuaHaloNative && p === body) || (isMoon && parentBody && p === parentBody && isGargantuaHaloOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createGargantuaHaloOrbitGlobe(THREE, radius);
            }
            if ((crabTitanNative && p === body) || (isMoon && parentBody && p === parentBody && isCrabTitanOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCrabTitanOrbitGlobe(THREE, radius);
            }
            if ((proximaCNative && p === body) || (isMoon && parentBody && p === parentBody && isProximaCOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createProximaCOrbitGlobe(THREE, radius);
            }
            if (proximaBNative && p === body) return createProximaBOrbitGlobe(THREE, radius);
            if (cygnusBNative && p === body) return createCygnusBOrbitGlobe(THREE, radius);
            if (velaBNative && p === body) return createVelaBOrbitGlobe(THREE, radius);
            if ((velaCNative && p === body) || (isMoon && parentBody && p === parentBody && isVelaCOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createVelaCOrbitGlobe(THREE, radius);
            }
            if ((velaDNative && p === body) || (isMoon && parentBody && p === parentBody && isVelaDOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createVelaDOrbitGlobe(THREE, radius);
            }
            if (proximaDNative && p === body) return createProximaDOrbitGlobe(THREE, radius);
            if ((alphaCenABNative && p === body) || (isMoon && parentBody && p === parentBody && isAlphaCenABOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createAlphaCenABOrbitGlobe(THREE, radius);
            }
            if (sirius1Native && p === body) return createSirius1OrbitGlobe(THREE, radius);
            if ((sirius4Native && p === body) || (isMoon && parentBody && p === parentBody && isSirius4Orbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createSirius4OrbitGlobe(THREE, radius);
            }
            if ((vegaBNative && p === body) || (isMoon && parentBody && p === parentBody && isVegaBOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createVegaBOrbitGlobe(THREE, radius);
            }
            if ((vegaCNative && p === body) || (isMoon && parentBody && p === parentBody && isVegaCOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createVegaCOrbitGlobe(THREE, radius);
            }
            if ((carinaCNative && p === body) || (isMoon && parentBody && p === parentBody && isCarinaCOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCarinaCOrbitGlobe(THREE, radius);
            }
            if ((carinaENative && p === body) || (isMoon && parentBody && p === parentBody && isCarinaEOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCarinaEOrbitGlobe(THREE, radius);
            }
            if ((edmundsNative && p === body) || (isMoon && parentBody && p === parentBody && isEdmundsOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createEdmundsOrbitGlobe(THREE, radius);
            }
            if (crabAnvilNative && p === body) return createCrabAnvilOrbitGlobe(THREE, radius);
            if ((crabFrostNative && p === body) || (isMoon && parentBody && p === parentBody && isCrabFrostOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCrabFrostOrbitGlobe(THREE, radius);
            }
            if (dysonRelayInnerNative && p === body) return createDysonRelayInnerOrbitGlobe(THREE, radius);
            if ((dysonGardenNative && p === body) || (isMoon && parentBody && p === parentBody && isDysonGardenOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createDysonGardenOrbitGlobe(THREE, radius);
            }
            if (carinaFNative && p === body) return createCarinaFOrbitGlobe(THREE, radius);
            if ((dysonIceOutpostNative && p === body) || (isMoon && parentBody && p === parentBody && isDysonIceOutpostOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createDysonIceOutpostOrbitGlobe(THREE, radius);
            }
            if ((sanctumMirrorNative && p === body) || (isMoon && parentBody && p === parentBody && isSanctumMirrorOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createSanctumMirrorOrbitGlobe(THREE, radius);
            }
            if ((cygnusCNative && p === body) || (isMoon && parentBody && p === parentBody && isCygnusCOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCygnusCOrbitGlobe(THREE, radius);
            }
            if ((cygnusDNative && p === body) || (isMoon && parentBody && p === parentBody && isCygnusDOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createCygnusDOrbitGlobe(THREE, radius);
            }
            if (trappist1hNative && p === body) return createTrappist1hOrbitGlobe(THREE, radius);
            if (siriusBDwarfNative && p === body) return createSiriusBDwarfOrbitGlobe(THREE, radius);
            if (carinaBNative && p === body) return createCarinaBOrbitGlobe(THREE, radius);
            if (millerNative && p === body) return createMillerOrbitGlobe(THREE, radius);
            if ((mannNative && p === body) || (isMoon && parentBody && p === parentBody && isMannOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createMannOrbitGlobe(THREE, radius);
            }
            if (trappist1bNative && p === body) return createTrappist1bOrbitGlobe(THREE, radius);
            if (trappist1cNative && p === body) return createTrappist1cOrbitGlobe(THREE, radius);
            if (trappist1dNative && p === body) return createTrappist1dOrbitGlobe(THREE, radius);
            if ((trappist1eNative && p === body) || (isMoon && parentBody && p === parentBody && isTrappist1eOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createTrappist1eOrbitGlobe(THREE, radius);
            }
            if (trappist1fNative && p === body) return createTrappist1fOrbitGlobe(THREE, radius);
            if ((trappist1gNative && p === body) || (isMoon && parentBody && p === parentBody && isTrappist1gOrbit({ id: parentBody.id, isMoon: false, isStar: false, systemId: this.state.systemSpec?.id }, this.state))) {
              return createTrappist1gOrbitGlobe(THREE, radius);
            }
            if (sirius2Native && p === body) return createSirius2OrbitGlobe(THREE, radius);
            if (ember && p === body) return createEmberGlobe(THREE, radius);
            if (crown && p === body) return makeCrownGlobe(THREE, radius);
            if (p === body && usesMercuryRelief(rawBody, this.state)) return makeMercuryGlobe(radius, reliefNormalGLSL);
            if (p === body && usesVenusClouds(rawBody, this.state)) return makeVenusCloudGlobe(radius);
            return planetMesh(p, radius);
          },
      createSatelliteMesh: (moon, radius) => remnant && moon === body ? makeRemnantGlobe(THREE,radius,this.qualityMode)
        : cygnusM1 && moon === body ? makeCygnusM1Globe(THREE,radius,this.qualityMode)
        : aureliaD && moon === body ? makeAureliaDNativeGlobe(THREE,radius,this.qualityMode)
        : crownFrost && moon === body ? createCrownFrostGlobe(THREE,radius)
        : relay && moon === body ? createRelayMoon(THREE,radius)
        : helios && moon === body ? createHeliosGlobe(THREE,radius)
        : heliosM2 && moon === body ? createHeliosM2Globe(radius)
        : nebulaI && moon === body ? makeNebulaIGlobe(THREE, radius)
        : nebulaM2 && moon === body ? createNebulaM2Globe(THREE,radius)
        : echoMoon && moon === body ? createEchoGlobe(THREE, radius)
        : eosNative && moon === body ? createEosOrbitGlobe(THREE, radius)
        : canisINative && moon === body ? createCanisIOrbitGlobe(THREE, radius)
        : canisIINative && moon === body ? createCanisIIOrbitGlobe(THREE, radius)
        : canisIIINative && moon === body ? createCanisIIIOrbitGlobe(THREE, radius)
        : frostbiteNative && moon === body ? createFrostbiteOrbitGlobe(THREE, radius)
        : glaciesNative && moon === body ? createGlaciesOrbitGlobe(THREE, radius)
        : lyraINative && moon === body ? createLyraIOrbitGlobe(THREE, radius)
        : vegaM1Native && moon === body ? createVegaM1OrbitGlobe(THREE, radius)
        : vegaM2Native && moon === body ? createVegaM2OrbitGlobe(THREE, radius)
        : vegaD1Native && moon === body ? createVegaD1OrbitGlobe(THREE, radius)
        : keelINative && moon === body ? createKeelIOrbitGlobe(THREE, radius)
        : argosINative && moon === body ? createArgosIOrbitGlobe(THREE, radius)
        : argosIINative && moon === body ? createArgosIIOrbitGlobe(THREE, radius)
        : argosIIINative && moon === body ? createArgosIIIOrbitGlobe(THREE, radius)
        : keelIceNative && moon === body ? createKeelIceOrbitGlobe(THREE, radius)
        : horizonINative && moon === body ? createHorizonIOrbitGlobe(THREE, radius)
        : horizonIINative && moon === body ? createHorizonIIOrbitGlobe(THREE, radius)
        : mannINative && moon === body ? createMannIOrbitGlobe(THREE, radius)
        : taurusINative && moon === body ? createTaurusIOrbitGlobe(THREE, radius)
        : boreasNative && moon === body ? createBoreasOrbitGlobe(THREE, radius)
        : swanINative && moon === body ? createSwanIOrbitGlobe(THREE, radius)
        : cygnusM2Native && moon === body ? createCygnusM2OrbitGlobe(THREE, radius)
        : beaconINative && moon === body ? createBeaconIOrbitGlobe(THREE, radius)
        : aureliaNative && moon === body ? createAureliaOrbitGlobe(THREE, radius)
        : vegaD2Native && moon === body ? createVegaD2OrbitGlobe(THREE, radius)
        : sanctumI && moon === body ? createSanctumIGlobe(radius)
        : makeCandidate && moon === body ? makeCandidate(radius)
        : iceMoon && moon === body ? iceMoon.makeGlobe(radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'moon' ? createSolarMoonGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'europa' ? createSolarEuropaGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'ganymede' ? createSolarGanymedeGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'callisto' ? createSolarCallistoGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'mimas' ? createSolarMimasGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'iapetus' ? createSolarIapetusGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'phobos' ? createSolarPhobosGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'deimos' ? createSolarDeimosGlobe(THREE, radius)
        : !this.state?.procedural && (!rawBody?.systemId || rawBody.systemId === 'sol') && moon === body && moon.id === 'proteus' ? createSolarProteusGlobe(THREE, radius)
        : satelliteMesh(moon, radius, moon === naturalIo, moon === naturalTitan, moon === naturalEnceladus),
    });
    if (remnant) frameRemnantOrbit(THREE,stage,{ originX, originZ, aspect:this.camera.aspect });
    if (cygnusM1) frameCygnusM1Orbit(THREE,stage,{ originX, originZ, aspect:this.camera.aspect });
    if (aureliaD) frameAureliaDOrbit(THREE,stage,{ originX, originZ, aspect:this.camera.aspect });
    if (shepherd) frameShepherdOrbit(THREE, stage, { originX, originZ, aspect: this.camera.aspect });
    if (ember) frameEmberOrbit(stage,{originX,originZ});
    if (eosNative && stage?.primary) stage.primary.rotation.set(-0.85, 0.22, -0.08);
    if (sirius3Native && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.34, 0.22, -0.22)));
    if (vegaDNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.24, -0.20)));
    if (carinaDNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.22, -0.21)));
    if (gargantuaHaloNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.30, 0.24, -0.20)));
    if (crabTitanNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.22, -0.20)));
    if (proximaCNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.22, -0.18)));
    if (velaCNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.22, -0.18)));
    if (velaDNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.22, -0.20)));
    if (vegaCNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.22, -0.18)));
    if (carinaENative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.22, -0.18)));
    if (crabFrostNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.22, -0.18)));
    if (dysonIceOutpostNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.22, -0.18)));
    if (cygnusDNative && stage?.primary) stage.primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.22, -0.20)));
    if (crown) frameCrownOrbit(THREE,stage,originX,originZ);
    if (sanctumI) frameSanctumI(stage, { originX, originZ, aspect: this.camera.aspect });
    if (crownFrost) frameCrownFrost(THREE, stage, {originX,originZ,aspect:this.camera.aspect});
    if (iceMoon?.entryPose) stage.primary.rotation.set(...iceMoon.entryPose);
    if (relay) composeRelayMoon(THREE,stage,originX,originZ,this.camera.aspect);
    if (helios) frameHeliosOrbit(stage,{originX,originZ,aspect:this.camera.aspect});
    if (heliosM2) frameHeliosM2(stage, { originX, originZ, aspect: this.camera.aspect });
    if (nebulaI) frameNebulaIOrbit(THREE, stage, { originX, originZ, aspect: this.camera.aspect });
    if (nebulaM2) frameNebulaM2(THREE, stage, { originX, originZ, aspect: this.camera.aspect });
    if (echoMoon) frameEchoOrbit(THREE, stage, {originX, originZ, aspect:this.camera.aspect});
    if (makeCandidate) {
      stage.primary.userData.coordinatorCandidate = exactCandidate.id;
      if (exactCandidate.id === 'proxima-b-i') frameCenMoonOrbit(stage, { originX, originZ, aspect: this.camera.aspect });
      if (exactCandidate.id === 'acen-i') {
        const distance = stage.primary.position.distanceTo(new THREE.Vector3(originX, 0, originZ));
        const offset = new THREE.Vector3(.10, -.14, -1).setLength(distance);
        stage.primary.position.set(originX + offset.x, offset.y, originZ + offset.z);
        stage.primary.quaternion.setFromUnitVectors(new THREE.Vector3(...RIGIL_BASIN).normalize(),
          new THREE.Vector3(-.31, .23, .93).normalize());
        const parent = stage.group.getObjectByName('grand-orbit-parent:alpha-cen-ab');
        const oldFrameParent = stage.frameParent;
        if (parent && oldFrameParent) {
          parent.scale.setScalar(.43);
          stage.frameParent = aspect => {
            oldFrameParent(aspect);
            const range = parent.position.distanceTo(new THREE.Vector3(originX, 0, originZ));
            const wide = THREE.MathUtils.smoothstep(aspect, .66, 1.38);
            parent.position.x -= range * (.40 + .28 * wide);
            parent.position.y += range * (.22 + .06 * wide);
          };
          stage.frameParent(this.camera.aspect);
        }
      }
      if (tolimanIII) frameTolimanIIIOrbit(THREE, stage, candidateIdentity, { originX, originZ, aspect: this.camera.aspect });
      if (exactCandidate.id === 'proxima-c-ii') stage.primary.rotation.set(-1.05,-.10,-.22);
    }
    if (isMoon && naturalIo === body) enableInnerGalileanGuide('io', stage.primary);
    enableSolarCoronagraph(stage.primary, rawBody, this.state);
    enableEarthObservation(stage.primary, rawBody, this.state);
    enableTritonDepositObservation(stage.primary);
    enableMannIceHazeObservation(stage, rawBody, this.state);
    return stage;
  }

  // ANGLE can still be polling links when the chart is replaced. Retain only
  // those materials, and return all geometry and texture storage immediately.
  retireMaterial(material) {
    const programs = this.renderer.properties.get(material).programs;
    if (programs) {
      for (const program of programs.values()) {
        if (!linking(program)) continue;
        this.retiredMaterials.add(material);
        if (this.retireTimer === null) {
          this.retireTimer = setTimeout(() => {
            this.retireTimer = null;
            if (this.renderer.getContext().isContextLost()) {
              this.flushRetiredMaterials();
              return;
            }
            for (const mat of this.retiredMaterials) this.retireMaterial(mat);
          }, 60);
        }
        return;
      }
    }
    this.retiredMaterials.delete(material);
    material.dispose();
  }

  flushRetiredMaterials() {
    clearTimeout(this.retireTimer);
    this.retireTimer = null;
    for (const material of this.retiredMaterials) material.dispose();
    this.retiredMaterials.clear();
  }

  discardOrbitPreview() {
    const preview = this.orbitPreview;
    if (!preview) return;
    this.orbitPreview = null;
    preview.stage.dispose(this.retireMaterial.bind(this));
    if (preview.horizon) disposeTree(preview.horizon, this);
    if (preview.cruiser) {
      disposeTree(preview.cruiser.root, this);
      disposeTree(preview.cruiser.trailLine, this);
    }
  }

  // A chart may use a linear render target. Submit the real destination
  // to the canvas shader cache during charge, without drawing or blocking.
  prepareOrbitPreview(target) {
    const chase = this.view === 'orbit' ? this.state.player.camera === 'third' : this.state?.warpCamera === 'third';
    const prepared = this.orbitPreview;
    const venusClouds = usesVenusClouds(target, this.state);
    const ioNatural = Boolean(orbitNaturalIo(target, this.state));
    const titanNatural = Boolean(orbitNaturalTitan(target, this.state));
    const mercuryRelief = usesMercuryRelief(target, this.state);
    const enceladusNatural = Boolean(orbitNaturalEnceladus(target, this.state));
    const iceMoon = orbitNaturalIceMoon(target, this.state);
    if (prepared && target && prepared.target.id === target.id && prepared.target.systemId === target.systemId
        && prepared.target.body === target.body && prepared.chase === chase
        && !!prepared.venusClouds === venusClouds && !!prepared.ioNatural === ioNatural
        && !!prepared.mercuryRelief === mercuryRelief
        && !!prepared.titanNatural === titanNatural && !!prepared.enceladusNatural === enceladusNatural && prepared.iceMoon === iceMoon) {
      // The launch command resolves a new destination wrapper around the
      // same catalog body. Keep the program references and transfer once.
      prepared.target = target;
      return;
    }
    this.discardOrbitPreview();
    const renderer = this.renderer;
    if (!target || !renderer?.extensions.has('KHR_parallel_shader_compile')) return;
    const previous = renderer.getRenderTarget();
    try {
      const stage = this.createOrbitStage(target, 0, 0);
      const preview = { target, stage, chase, venusClouds, ioNatural, titanNatural, enceladusNatural, iceMoon, mercuryRelief, programs: [] };
      this.orbitPreview = preview;
      const lighting = new THREE.Scene();
      const sun = stage.sunDir;
      lights(lighting, 2.85, [sun.x * 64, sun.y * 64, sun.z * 64]);
      renderer.setRenderTarget(null);
      const profile = flightProfile(stage.scale?.flightWorld);
      // A guided warp joins the tangent horizon, then a clean observation
      // view. The departure ship already belongs to the current scene.
      // Do not compile hidden companions, a second sky and a duplicate
      // cruiser alongside the arrival program on the flight thread.
      if (profile) {
        preview.horizon = createEntryDome(profile,(target.body ?? target).lunarObserverSite);
        preview.horizon.userData.selectAltitude?.(profile.orbitKm * 1000);
        primeOrbitHorizon(renderer, this.camera, lighting, preview.horizon, profile);
        return;
      }
      // Submit the actual ship, shock and both trails before exit.
      if (chase) {
        preview.cruiser = createCosmicCruiser(lighting, billboardGlow, ATLAS_SPACE_PALETTE);
        preview.cruiser.root.visible = true;
        preview.cruiser.setWarpEnvelope(1, 0);
      }
      preview.reflective = usesReflections(stage.group) || usesReflections(preview.cruiser?.shipPivot);
      lighting.environment = this.envTargetCache.get('orbit')?.texture ?? null;
      if (preview.reflective && !lighting.environment) {
        // Use the same CubeUV layout for compile() before the PMREM draw.
        this.prepareOrbitEnvPrograms();
        lighting.environment = this.orbitEnvLayout?.texture ?? null;
      }
      // A cold launch can otherwise submit the hull, body, sky, companions
      // and beacon to ANGLE in the same frame. Keep light-dependent stages
      // together. For shader-only scenes prime one actual subtree per frame.
      if (this._intraActive && !preview.reflective && stage.group?.children.length > 1) {
        if (chase) renderer.compile(lighting, this.camera);
        preview.lighting = lighting;
        preview.nextChild = 0;
        return;
      }
      if (chase) lighting.add(stage.group);
      const materials = chase ? renderer.compile(lighting, this.camera) : renderer.compile(stage.group, this.camera, lighting);
      if (chase) lighting.remove(stage.group);
      if (preview.reflective && !this.envTargetCache.has('orbit')) {
        for (const material of materials) {
          const program = renderer.properties.get(material).currentProgram;
          if (program) preview.programs.push(program);
        }
      }
    } catch (error) {
      this.discardOrbitPreview();
      console.warn('Orbit precompile unavailable', error);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  warmOrbitSubtree() {
    const preview = this.orbitPreview;
    if (!preview?.lighting) return;
    const children = preview.stage.group.children;
    const previous = this.renderer.getRenderTarget();
    try {
      this.renderer.setRenderTarget(null);
      this.renderer.compile(children[preview.nextChild++], this.camera, preview.lighting);
      if (preview.nextChild >= children.length) preview.lighting = null;
    } catch (error) {
      preview.lighting = null;
      console.warn('Orbit subtree precompile unavailable', error);
    } finally {
      this.renderer.setRenderTarget(previous);
    }
  }

  takeOrbitStage(target, originX, originZ) {
    // A surface launch must preserve its local X/Z, unlike a direct warp.
    const preview = this.orbitPreview;
    if (preview && preview.target === target && originX === 0 && originZ === 0
        && !!preview.venusClouds === usesVenusClouds(target, this.state)
        && !!preview.ioNatural === Boolean(orbitNaturalIo(target, this.state))
        && !!preview.mercuryRelief === usesMercuryRelief(target, this.state)
        && !!preview.titanNatural === Boolean(orbitNaturalTitan(target, this.state))
        && !!preview.enceladusNatural === Boolean(orbitNaturalEnceladus(target, this.state))
        && preview.iceMoon === orbitNaturalIceMoon(target, this.state)) {
      this.orbitPreview = null;
      return preview.stage;
    }
    this.discardOrbitPreview();
    return this.createOrbitStage(target, originX, originZ);
  }

  buildOrbit() {
    this.departureLinks=null;
    const stars = distantStars(this.seed + ':orbit', this.ratio, 2200, 0.78, false, true);
    const rawBody = orbitStageTarget(this.state);
    const coordinates = this.state.player ?? {};
    const originX = finite(coordinates.x);
    const originZ = finite(coordinates.z);
    const preview = this.orbitPreview;
    const grandOrbit = this.takeOrbitStage(rawBody, originX, originZ);
    const cruiser = preview?.stage === grandOrbit ? preview.cruiser : null;
    const isStar = grandOrbit.scale.tier === 'star';
    const initClip = computeGrandOrbitClip(grandOrbit.scale);
    this.camera.near = initClip.near;
    this.camera.far = initClip.far;
    this.camera.updateProjectionMatrix();

    // 远景主恒星光源与 ELYSANTHEM 白玉三叶星舰追尾参照物
    const sunDir = grandOrbit.sunDir;
    const sunPos = grandOrbit.sunWorldPos;
    const sunGroup = new THREE.Group();
    if (!isStar) {
      const sunlight = billboardGlow('#fff2bd', 820, 820, 0.62);
      sunlight.position.copy(sunPos);
      const starCore = mesh(new THREE.SphereGeometry(115, 24, 18), glow('#fff6d6'));
      starCore.position.copy(sunPos);
      sunGroup.add(sunlight, starCore);
    }

    const grandCruiser = cruiser ?? createCosmicCruiser(this.scene, billboardGlow, ATLAS_SPACE_PALETTE);
    const reflectiveShip = usesReflections(grandCruiser.shipPivot);
    // For a local panorama, companions and the temporary globe are hidden.
    // An observer station can still reflect sunlight in the Earth view.
    const lightingSubject = grandOrbit.scale.flightWorld
      ? grandOrbit.group.getObjectByName('grand-orbit-earth-observatory') : grandOrbit.group;
    this.attachOrbitEnvironment(lightingSubject, coordinates.camera, reflectiveShip);
    if (cruiser) {
      this.scene.add(cruiser.root, cruiser.trailLine);
      cruiser.setWarpEnvelope(null);
      cruiser.root.visible = false;
    }
    grandCruiser.configure({ scale: 1.4, orbitRadius: 1, speed: 1 });
    const flightPreview = preview?.stage === grandOrbit ? preview : null;
    const ship = craft();
    ship.visible = false;
    const cabin = cockpit();
    cabin.visible = false;
    const orbitEnemyLayer = new THREE.Group();
    const orbitLights = lights(this.scene, 2.85, [sunDir.x * 64, sunDir.y * 64, sunDir.z * 64]);
    this.scene.add(stars, grandOrbit.group, sunGroup, ship, cabin, orbitEnemyLayer);
    // A direct orbit bypasses the atlas sky warm-up. Compile the dust,
    // transfer wave and departing cruiser before a G-menu launch can use them.
    if (grandOrbit.scale.flightWorld && !this.intraWarp && this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      this.intraWarp = createIntraWarp();
      this.intraWarp.warm(this.renderer);
      grandCruiser.setWarpEnvelope(1,0);
      const warmed=this.renderer.compile(grandCruiser.root,this.camera,this.scene);
      // Warm the reflection variants of the real skiff with the same fog,
      // lights and environment that are used in the first chase draw.
      this.renderer.compile(ship,this.camera,this.scene);
      this.departureLinks=[...new Set(Array.from(warmed,mat=>this.renderer.properties.get(mat).currentProgram).filter(Boolean))];
      // For a direct Earth start, submit the nearest airless horizon before
      // the detailed Earth program. Retain only the linked material, never
      // the moon's textures, globe or scene. Its first actual draw can then
      // reuse the link instead of making the driver finish it under braking.
      if (grandOrbit.scale.flightWorld==='earth' && !this.nearbyHorizon) {
        this.nearbyHorizon = new THREE.ShaderMaterial({
          name:'MoonHorizon', fragmentShader:worldShader(flightProfile('moon')),
          vertexShader:earthEntryVertex, side:THREE.BackSide,
          depthWrite:false,transparent:true,toneMapped:false,
        });
        const ghost=new THREE.Mesh(new THREE.BufferGeometry(),this.nearbyHorizon);
        this.renderer.compile(ghost,this.camera,this.scene);
        ghost.geometry.dispose();
      }
      grandCruiser.setWarpEnvelope(null);
    }
    const dome = !grandOrbit.scale.flightWorld && grandOrbit.group.getObjectByName('solar-deep-galaxy-dome');
    if (dome && this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      this.renderer.compile(dome, this.camera, this.scene);
    }
    if (this.orbitSkyTicket) {
      disposeTree(this.orbitSkyTicket, this);
      this.orbitSkyTicket = null;
    }
    this.vfx = new CombatVFX(this.scene);
    this.data = {
      frameFlightOrbit: prepareFlightOrbit(this.scene, grandOrbit, stars, sunGroup, originX, originZ, orbitLights, (rawBody?.body ?? rawBody)?.lunarObserverSite, flightPreview?.horizon, this.renderer),
      pendingOrbitDome: dome && this.renderer.properties.get(dome.material).currentProgram ? dome : null,
      grandOrbit,
      orbitSky: grandOrbit.group.getObjectByName('grand-orbit-deep-backdrop'),
      grandCruiser,
      reflectiveShip,
      ship,
      planet: grandOrbit.primary,
      stars,
      cabin,
      originX,
      originZ,
      orbitEnemyLayer,
      orbitEnemyMap: new Map(),
    };
  }

  attachOrbitEnvironment(group, camera, reflectiveShip) {
    // Flight pearl uses its own analytic reflection. Only physical surfaces
    // such as a visible observatory need a synchronous environment draw.
    const required = (reflectiveShip && camera !== 'first' && camera !== 'cockpit') || usesReflections(group);
    const env = required ? this.getCachedEnvMap('orbit') : this.envTargetCache.get('orbit');
    if (env) this.scene.environment = env.texture;
  }

  // The environment pass renders into a linear target. Keep references to
  // both programs until the real, full-resolution PMREM takes over. Creating
  // the environment itself here would synchronously draw all of its mips.
  prepareOrbitEnvPrograms() {
    if (this.orbitEnvAttempted || this.envTargetCache.has('orbit')) return;
    this.orbitEnvAttempted = true;
    if (!this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    const renderer = this.renderer;
    const previous = renderer.getRenderTarget();
    const linear = previous ?? new THREE.WebGLRenderTarget(1, 1);
    let pmrem, scratch;
    try {
      renderer.setRenderTarget(linear);
      pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const links = [];
      const remember = material => {
        const program = material && renderer.properties?.get(material).currentProgram;
        if (program?.isReady) links.push(program);
      };
      remember(pmrem._equirectMaterial);
      // Three r160 has no public precompile for its size-specific blur.
      // Mirror the 512 px input from createProceduralEnvMap when available.
      if (pmrem._setSize && pmrem._allocateTargets && pmrem._compileMaterial) {
        pmrem._setSize(512 / 4);
        scratch = pmrem._allocateTargets();
        if (pmrem._blurMaterial) {
          pmrem._compileMaterial(pmrem._blurMaterial);
          remember(pmrem._blurMaterial);
        }
      }
      this.orbitEnvPrograms = pmrem;
      this.orbitEnvLinks = links;
      this.orbitEnvLayout = scratch;
      scratch = null;
    } catch {
      // Different Three versions can still build the environment on demand.
      pmrem?.dispose();
    } finally {
      renderer.setRenderTarget(previous);
      scratch?.dispose();
      if (!previous) linear.dispose();
    }
  }

  getCachedEnvMap(preset = 'orbit') {
    if (!this.renderer) return null;
    const key = preset === 'mars' ? 'mars' : 'orbit';
    if (this.envTargetCache.has(key)) return this.envTargetCache.get(key);
    const envTarget = createProceduralEnvMap(this.renderer, key);
    if (envTarget) this.envTargetCache.set(key, envTarget);
    if (key === 'orbit') {
      this.orbitEnvPrograms?.dispose();
      this.orbitEnvPrograms = null;
      this.orbitEnvLayout?.dispose();
      this.orbitEnvLayout = null;
      this.orbitEnvLinks = null;
    }
    return envTarget;
  }

  scheduleOrbitEnvPrewarm() {
    if (this.envTargetCache.has('orbit') || this.orbitEnvTask || !this.renderer) return;
    // PMREM draws immediately. An idle CPU callback can still block on all
    // outstanding WebGL links, so wait for the parallel compile queue first.
    if (!this.orbitPreview?.reflective || this.orbitPreview.programs.length) return;
    const run = () => {
      this.orbitEnvTask = null;
      if (!this.renderer || this.envTargetCache.has('orbit') || !this.orbitPreview?.reflective || this.orbitPreview.programs.length) return;
      if (this.orbitEnvLinks?.some(linking)) {
        this.scheduleOrbitEnvPrewarm();
        return;
      }
      try { this.getCachedEnvMap('orbit'); } catch { /* 非关键预热兜底 */ }
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      this.orbitEnvTask = window.requestIdleCallback(run, { timeout: 1400 });
    } else {
      this.orbitEnvTask = setTimeout(run, 180);
    }
  }

  // 太阳系高画质使用线性合成目标，近轨直绘画布，需要独立灯光与画布目标的穹顶着色器预编译。
  prepareOrbitSky() {
    if (this.orbitSkyTicket || this.orbitPreview || !this.renderer?.extensions?.has('KHR_parallel_shader_compile')) return;
    const stage = new THREE.Scene();
    lights(stage);
    // Keep the default local destination's canvas program alive along with
    // the sky. The solar pass uses a different (linear) output program.
    const home = SOLAR_BODIES.find(body => body.id === this.state?.selectedPlanet)
      ?? SOLAR_BODIES.find(body => body.id === 'mars');
    if (home) stage.add(planetMesh(home, 1));
    const sky = createSolarDeepBackdrop({ radius: 18000 });
    stage.add(sky);
    const previous = this.renderer.getRenderTarget();
    try {
      this.renderer.setRenderTarget(null);
      this.renderer.compile(stage, this.camera);
      this.orbitSkyTicket = stage;
    } catch (error) {
      disposeTree(stage);
      throw error;
    } finally {
      this.renderer.setRenderTarget(previous);
    }
  }

  // Transfer exactly once. An aborted jump must never leak picks or an
  // unfinished material queue into the next system, even if the id repeats.
  takeSystemPreview(spec = null, seed = null) {
    const staged = this.systemPreview;
    if (!staged) return null;
    this.systemPreview = null;
    staged.linearTarget?.dispose();
    if (spec === staged.spec && seed === staged.seed && this.qualityMode === staged.quality) return staged;
    staged.materials?.dispose(this.retireMaterial.bind(this));
    staged.data?.extremeStarFx?.dispose({ sceneOwnsTree:true });
    staged.data?.landmarks?.dispose();
    staged.data?.routeLandmark?.dispose?.();
    disposeTree(staged.scene, this);
    return null;
  }

  prepareSystemPreview(dest) {
    this.takeSystemPreview();
    const isSol = dest?.id === 'sol';
    const spec = isSol ? null : getAtlasSystem(dest?.id);
    if ((!isSol && !spec) || !this.renderer?.extensions?.has?.('KHR_parallel_shader_compile')) return;
    const scene = new THREE.Scene(), picks = [];
    this.systemPreview = { spec, procedural: !isSol, scene, picks, seed: this.seed, quality: this.qualityMode, fromTransfer: false };
  }

  prepareTransferPreview(id, state) {
    if (!this.renderer?.extensions?.has?.('KHR_parallel_shader_compile')) return;
    this.takeSystemPreview();
    const seed = String(state?.seed ?? this.seed ?? 'ATLAS-7');
    const isSol = id === 'sol' && !state?.systemSpec;
    const spec = isSol ? null : (Array.isArray(state?.systemSpec?.planets) ? state.systemSpec : null);
    if (!isSol && !spec) return;
    const scene = new THREE.Scene(), picks = [];
    this.systemPreview = {
      spec,
      procedural: !isSol,
      scene,
      picks,
      seed,
      quality: this.qualityMode,
      fromTransfer: true,
    };
  }

  warmSystemFrame() {
    const staged = this.systemPreview;
    if (!staged) return;
    if (!staged.data) {
      const procedural = staged.procedural ?? true;
      staged.data = this.buildSolar(procedural, staged.spec, staged.scene, staged.picks);
      staged.materials = prepareSolarMaterials(staged.scene, staged.data, this.renderer);
      if (staged.quality !== 'low') {
        staged.linearTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      }
      return;
    }
    if (staged.fromTransfer) {
      // 跨尺度离去段只预编译首帧轻量预览层，确保切入瞬间零阻塞、不把驱动编译队列塞满
      staged.materials.warm(this.camera, staged.linearTarget ?? null, { previewOnly: true });
      staged.previewWarmed = true;
      return;
    }
    staged.materials.warm(this.camera, staged.linearTarget ?? null);
  }

  prewarmSolarMaterials(dest, mode) {
    if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      const departure = mode === 'intra' ? this.intraWarp : this.interstellarWarp;
      departure?.prime(this.renderer);
    }
    if (mode === 'intra') {
      // 从近轨切回星系实景发起连续跃迁时，先刷新一次轨道矩阵确保出发与目标天体都在实时世界坐标上
      if (this.view === 'solar' && this.scene) {
        this.updateSolar(0);
        this.scene.updateMatrixWorld(true);
      }
      this.intraWarp ??= createIntraWarp();
      this.intraWarp.begin(this.camera, this.data, dest);
      this._intraActive = true;
      const exact = !this.state.procedural && atlas6Identity(this.state.systemSpec, dest);
      if (exact?.id === 'cygd-i') prewarmCygnusM1();
      if (exact?.id === 'dgarden-i') prewarmAureliaD();
      this.prepareOrbitPreview(dest);
    } else {
      this.discardOrbitPreview();
      if (mode === 'interstellar') {
        this.prepareSystemPreview(dest);
        this.interstellarWarp ??= createInterstellarWarp();
        this.interstellarWarp.begin(this.camera, dest);
        this._interActive = true;
      }
    }
    this.prepareOrbitSky();
    this.scheduleOrbitEnvPrewarm();
  }

  update(frameSeconds, { animateGalaxy = false, galaxySeconds = frameSeconds } = {}) {
    if (!this.scene) this.setState(this.state);
    const pending = this.orbitPreview?.programs;
    if (pending?.length && !pending.some(linking)) {
      pending.length = 0;
      this.scheduleOrbitEnvPrewarm();
    }
    if (this.transfer?.phase === 'depart') {
      this.advanceTransfer();
      return true;
    }
    if (this.interstellarWarp && this.state.atlasWarpFrame?.mode !== 'interstellar' && this._interActive) {
      this.takeSystemPreview();
      this._interActive = false;
      if (this.data.arrival) this.data.cosmicCruiser?.shipPivot.userData.inheritSpin(this.interstellarWarp.cruiser.shipPivot);
      this.interstellarWarp.clear();
      this.frameReady = false;
    }
    if (this.intraWarp && this.state.atlasWarpFrame?.mode !== 'intra' && this._intraActive) {
      this._intraActive = false;
      this.intraWarp.clear(this.view === 'solar' ? this.camera : null);
      this.data.cosmicCruiser?.root.scale.setScalar(1);
      (this.data.cosmicCruiser ?? this.data.grandCruiser)?.setWarpEnvelope(null);
      // The next manual pose must start a fresh trail at the final position.
      if (this.data.grandCruiser) {
        if (this.data.grandOrbit.orbitJoin?.active) {
          this.data.ship.userData.inheritSpin(this.data.grandCruiser.shipPivot);
          this.data.grandOrbit.orbitJoin.active = false;
        }
        this.data.grandCruiser.root.visible = false;
      }
      this.frameReady = false;
    }
    const dt = clamp(finite(frameSeconds), 0, 0.10);
    this.time += dt;
    if (this.view === 'surface') this.updateSurface(dt);
    else if (this.view === 'orbit') this.updateOrbit(dt);
    else if (this.scale === 5) this.updateGalaxy(animateGalaxy, clamp(finite(galaxySeconds), 0, .10));
    else if (this.scale === 7 || this.scale === 8) this.updateSolar(dt);
    else this.updateDeepField(dt);
    if (this.vfx) this.vfx.update(dt, this.camera);
    const snapCamera = typeof window !== 'undefined' && window.__ATLAS_SNAP_CAMERA__ === true;
    const inspect = Boolean(this.state.portrait);
    const landing = this.wasInFlight && !this.state.approach && this.view === 'surface';
    const first = !this.frameReady || snapCamera || inspect || this.inspecting || (landing && this.lastFlightAltitude > 3);
    this.wasInFlight = Boolean(this.state.approach);
    this.lastFlightAltitude = this.state.approach?.level ?? 0;
    this.inspecting = inspect;
    const surfaceFirstPerson = this.view === 'surface'
      && (this.state.player?.camera === 'first' || this.state.player?.camera === 'cockpit')
      && !this.state.player?.flying;
    const trackingMoon = this.view === 'solar' && Boolean(this.state.selectedMoon);
    // Track the eye and reticle in the same frame. Third-person follow is
    // also independent of the renderer frame rate during manual movement.
    const filmFlight = this.state.freeFlight && this.flightLens.active && this.view==='solar'
      && !this.transfer && !this.state.atlasWarpFrame?.active;
    // The radial transfer is already eased. Lagging behind its hull by
    // even one frame can put the camera inside the ship at cruise speed.
    const direct = (this.view === 'orbit' && this.data.grandOrbit?.transferBand) ||
      (this.view === 'solar' && this.state.freeFlight) || surfaceFirstPerson || (this.view === 'surface' && !this.state.approach &&
      (this.data.groundCamera?.length != null || this.state.course || this.state.motion?.speed > .15 || this.state.motion?.airborne || this.state.interactionActive));
    // Keep the chase's existing lag on the first frame, then lock to the
    // hull as the camera moves in. A hard switch here produces a jump at speed.
    const railWeight = filmFlight ? this.flightLens.mix : 0;
    const keyStar = this.data.cosmicCruiser?.shipPivot.userData.keyStar;
    if (keyStar) {
      const p = this.freeFlight.state.position;
      keyStar.set(-p.x,-p.y,-p.z,railWeight);
    }
    const blend = first || direct || (this.view === 'orbit' && this.state.flybyPose) ? 1 : 1 - (1-railWeight) * Math.exp(-dt * (trackingMoon ? 18 : this.view === 'surface' ? 29
      : this.view === 'orbit' ? 11 : this.state.interactionActive ? 14 : 7.5));
    this.camera.position.lerp(this.goal, blend);
    if (surfaceFirstPerson || (trackingMoon && this.camera.position.distanceTo(this.goal) < 8)) this.aim.copy(this.target);
    else this.aim.lerp(this.target, blend);
    if (first) {
      this.camera.position.copy(this.goal);
      this.aim.copy(this.target);
    }
    if (this.transfer) this.advanceTransfer();
    if (!this.transfer && this.view==='solar') updateSystemArrival(this,dt);
    // 主图谱系内 / 系外三段式跃迁相机演出与星尘流光隧道驱动（0 每帧 GC）
    const atlasWarp = this.state.atlasWarpFrame;
    const intra = atlasWarp?.active && atlasWarp.mode === 'intra' && !this.transfer;
    const fly = intra && !atlasWarp.reducedMotion && this.intraWarp;
    const inter = Boolean(atlasWarp?.active && atlasWarp.mode === 'interstellar' && !this.transfer && !atlasWarp.reducedMotion);
    if (fly) {
      this._warpFovApplied = true;
      this.intraWarp.pose(this.camera, this.data, this.state, atlasWarp, this.goal, this.target, dt);
      this.warpTunnel?.setIntensity(0);
    } else if (inter) {
      // The shared ship and dust field carry the interstellar transition.
      this.warpTunnel?.setIntensity(0);
      if (atlasWarp.fovBoost > 0.01) {
        const nextFov = clamp(this._nominalFov + atlasWarp.fovBoost * 0.72, 36, 92);
        if (this.camera.fov !== nextFov) {
          this.camera.fov = nextFov;
          this.camera.updateProjectionMatrix();
        }
        this._warpFovApplied = true;
      }
      if (atlasWarp.exitOffsetZ > 0.05) {
        this._warpDir.copy(this.aim).sub(this.camera.position);
        if (this._warpDir.lengthSq() > 1e-6) {
          this._warpDir.normalize();
          this.camera.position.addScaledVector(this._warpDir, -atlasWarp.exitOffsetZ * 0.42);
        }
      }
      this.camera.lookAt(this.aim);
      if (Math.abs(atlasWarp.bankRad) > 0.0005) {
        this.camera.rotateZ(atlasWarp.bankRad * 0.45);
      }
      this.interstellarWarp ??= createInterstellarWarp();
      this._interActive = true;
      const departure = this.data.grandCruiser;
      this.interstellarWarp.step(this.camera, atlasWarp, dt, this.state.warpCamera === 'third', departure,
        Boolean(this.data.arrival), this.state.shipVariant);
      // The overlay owns the silhouette until cancellation or chart handoff.
      if (departure) {
        departure.root.visible = false;
        departure.trailLine.visible = false;
      }
    } else if (!intra && atlasWarp?.active && !this.transfer) {
      if (atlasWarp.fovBoost > 0.01) {
        const nextFov = clamp(this._nominalFov + atlasWarp.fovBoost, 36, 108);
        if (this.camera.fov !== nextFov) {
          this.camera.fov = nextFov;
          this.camera.updateProjectionMatrix();
        }
        this._warpFovApplied = true;
      }
      if (atlasWarp.exitOffsetZ > 0.05) {
        this._warpDir.copy(this.aim).sub(this.camera.position);
        if (this._warpDir.lengthSq() > 1e-6) {
          this._warpDir.normalize();
          this.camera.position.addScaledVector(this._warpDir, -atlasWarp.exitOffsetZ * 0.42);
        }
      }
      this.camera.lookAt(this.aim);
      if (Math.abs(atlasWarp.bankRad) > 0.0005) {
        this.camera.rotateZ(atlasWarp.bankRad);
      }
      const tunnel = this.ensureWarpTunnel();
      if (tunnel) {
        if (this._lastWarpAccent !== atlasWarp.accentHex || (atlasWarp.phase === 'charging' && atlasWarp.phaseProgress < 0.12)) {
          this._lastWarpAccent = atlasWarp.accentHex;
          tunnel.trigger(1, atlasWarp.accentHex || '#78d8ff');
        }
        tunnel.setIntensity(atlasWarp.tunnelIntensity);
        tunnel.update(dt, this.camera);
      }
    } else {
      if (this._warpFovApplied) {
        this._warpFovApplied = false;
        if (this.camera.fov !== this._nominalFov) {
          this.camera.fov = this._nominalFov;
          this.camera.updateProjectionMatrix();
        }
      }
      this._lastWarpAccent = '';
      const surfaceNormal=this.view==='orbit' && !atlasWarp?.active && !this.state.flybyPose && this.data.grandOrbit?.flightUp;
      if (filmFlight) this.camera.up.copy(this.flightLens.up);
      else if (surfaceNormal) this.camera.up.copy(surfaceNormal);
      this.camera.lookAt(this.aim);
      if (filmFlight || surfaceNormal) this.camera.up.set(0,1,0);
      if (this.view==='surface' && this.data.groundBank) this.camera.rotateZ(this.data.groundBank);
      const helm=this.view==='surface' && this.state.approach?.manual;
      if(helm?.cruise && !this.state.reduceEffects && !this.state.userReducedMotion){
        this.camera.rotateZ(helm.bank*helm.cruise*(this.state.player.camera==='first'?.61:.29));
      }
      if (this.view==='solar' && this.data.arrival) flySystemArrival(this,dt);
      else if (this.state.freeFlight) this.camera.rotateZ(this.freeFlight.state.cameraBank*(1-this.flightLens.mix));
      if (this.warpTunnel && !this.transfer) {
        if (!this.state.freeFlight) this.warpTunnel.setIntensity(0);
        this.warpTunnel.update(dt, this.camera);
      }
    }
    // Capture the outgoing lens after the last camera and bank corrections.
    if (this.pendingLanding && this.state.freeFlight) {
      const entry = this.pendingLanding;
      this.pendingLanding = null;
      this.callbacks?.onFreeFlightLanding?.(entry);
      if (this.view === 'surface') {
        this.updateSurface(0);
        this.camera.lookAt(this.aim);
      }
    }
    if(this.state.freeFlight && this.view==='solar' && this.freeFlight.state.fromArrival &&
        !this.state.reduceEffects && !this.state.userReducedMotion && !this.transfer && !this.state.atlasWarpFrame?.active) {
      const st=this.freeFlight.state;
      this.flypast ??= new FlypastField(this.scene,this.state.systemSpec?.id ?? 'sol',st.position,Math.max(.004,st.rigScale*.4),true);
      this.flypast.update(this.state.paused?0:dt,st.position,st.quaternion,st.velocity,this.camera);
    }else if(this.flypast)this.flypast.root.visible=false;
    if (this.view === 'surface') {
      const { course, reduceEffects, player } = this.state;
      if (!this.state.approach && this.data.approach?.profile?.id==='earth') frameEarthSky(this);
      this.data.fadeDock(this.camera.position,this.data.player.position,
        this.data.player.visible && (inspect || !!this.state.groundLens?.orbit || this.data.followShot.weight > 0),dt,reduceEffects);
      this.data.course.update(course, reduceEffects ? 0 : this.time, player, this.data.feetY, this.camera.position, reduceEffects);
    }
    if (this.data.galaxySelection?.visible) {
      this.data.galaxySelection.quaternion.copy(this.camera.quaternion);
    }
    if (!atlasWarp?.active && !this.transfer) {
      const ship = this.view === 'orbit' ? this.data.grandCruiser
        : this.state.cruiserTour ? this.data.cosmicCruiser : null;
      if (ship?.root.visible) fitChaseHull(ship, this.camera);
    }
    if(this.departureLinks?.length && this.view==='orbit'){
      const next=this.departureLinks.findIndex(p=>p.program && p.isReady());
      if(next!==-1) this.departureLinks.splice(next,1)[0].getUniforms();
    }
    if (this.view === 'orbit' && this.data.frameFlightOrbit) {
      const joining = this.data.grandOrbit.orbitJoin.active;
      const localDeparture = intra && atlasWarp.phase !== 'exit';
      this.data.frameFlightOrbit(this.camera, this.height, Boolean((atlasWarp?.active && !joining && !localDeparture) || this.state.flybyPose),
        this.state.reduceEffects ? 0 : this.time);
      const orbit = this.data.grandOrbit;
      const surface = orbit.scale.flightWorld + (orbit.primary.userData.showcaseInView ? '-gallery' : '-flight');
      if (this.canvas.dataset.orbitSurface !== surface) this.canvas.dataset.orbitSurface = surface;
    } else if (this.canvas.dataset.orbitSurface) delete this.canvas.dataset.orbitSurface;
    const marsHorizon=this.data.grandOrbit?.marsHorizon ?? this.data.approach?.entryDome;
    const maps=marsHorizon?.material.uniforms;
    if (maps?.marsColorMix) {
      const level=maps.marsColorMix.value<1 ? 'fallback' : maps.marsDEMMix.value<1 ? 'viking'
        : 'viking-mola-' + maps.uTileCoords.value.filter(t=>t.z===1).length;
      if(this.canvas.dataset.marsSurface!==level)this.canvas.dataset.marsSurface=level;
    } else if(this.canvas.dataset.marsSurface) delete this.canvas.dataset.marsSurface;
    if (this.data.cabin?.visible) {
      this.data.cabin.position.copy(this.camera.position);
      this.data.cabin.quaternion.copy(this.camera.quaternion);
    }
    const revisionChanged = this.lastRenderedRevision !== this.sceneRevision;
    const cameraMoving = this.camera.position.distanceToSquared(this.goal) > 1e-4
      || this.aim.distanceToSquared(this.target) > 1e-4;
    if (this.scale === 5) {
      const selection = this.state.selectedSystemId ?? null;
      const changed = first || revisionChanged || this.renderDirty || animateGalaxy || this.state.cruiserTour || this.state.freeFlight || Boolean(this.state.atlasWarpFrame?.active)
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
    // A near star occupies more of the frame. Adapt gradually and soften
    // bloom around a focused planet so cloud and terminator detail survive.
    const proximity = this.view === 'solar' && !this.state.observationFocused
      ? THREE.MathUtils.smoothstep(this.state.observation?.zoom ?? 1, 1.1, 5) : 0;
    const exposure = this.view === 'solar' ? 1.02 - .20 * proximity
      : this.view === 'orbit' ? (this.data.frameFlightOrbit && (!atlasWarp?.active || this.data.grandOrbit.orbitJoin.active) && !this.state.flybyPose ? 1.32 : 1.08)
      : this.view === 'surface' ? 1.32
      : this.scale === 5 ? 1.12 - .09 * THREE.MathUtils.smoothstep(this.state.observation?.zoom ?? 1, 1, 4) : 1.12;
    this.renderer.toneMappingExposure = first || this.state.userReducedMotion ? exposure
      : THREE.MathUtils.damp(this.renderer.toneMappingExposure, exposure, 4, dt);
    const useBloom = this.view === 'solar' && this.qualityMode !== 'low';
    const covered = inter && this.interstellarWarp.coversChart;
    // At full cover no chart pixel survives. Keep the camera, simulation and
    // destination material queue advancing without drawing a second sky.
    if (covered && this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      if (this.solarMaterials && !this.systemPreview) {
        if (useBloom) this.ensureBloomComposer();
        this.solarMaterials.warm(this.camera, useBloom ? this.bloomComposer?.readBuffer : null);
      }
    } else if (useBloom) {
      this.ensureBloomComposer();
      if (this.bloomComposer && this.bloomRenderPass) {
        const strength = this.state.observationFocused ? .17 : .32 - .10 * proximity;
        this.bloomPass.strength = first || this.state.userReducedMotion ? strength
          : THREE.MathUtils.damp(this.bloomPass.strength, strength, 5, dt);
        this.bloomRenderPass.scene = this.scene;
        this.bloomRenderPass.camera = this.camera;
        this.renderSolarFrame(this.bloomComposer);
      } else {
        this.renderSolarFrame();
      }
    } else if (this.solarMaterials) {
      this.renderSolarFrame();
    } else {
      const probe=this.data?.flightProbe;
      const start=probe && performance.now();
      const mask = this.camera.layers.mask;
      if (this.view === 'surface' && this.data.futureGround?.userData.futureGround.inside) {
        const room = this.data.futureGround.userData.futureGround.interior.userData;
        if (room.level() === 'gallery' && room.vista !== 'valley') this.camera.layers.set(HABITAT_LAYER);
        else this.camera.layers.enable(HABITAT_LAYER);
      }
      try {
        if (!this.data?.earthSky?.render(this.renderer,this.camera,this.data.renderScale ?? 1)) {
          this.renderer.render(this.scene, this.camera);
        }
        if (this.view === 'surface') this.data.nearView?.render(this.renderer,this.camera.aspect);
      } finally { this.camera.layers.mask = mask; }
      if (probe) probe.draw=Math.max(probe.draw,performance.now()-start);
    }
    if (this.view==='orbit' && !this.preparedMarsPilot && marsHorizon?.visible &&
        !marsHorizon.userData.finishOrbitLink && !this.renderer.getRenderTarget()) {
      this.warmMarsEntry(marsHorizon);
    }
    if (fly) {
      this.intraWarp.draw(this.renderer, atlasWarp);
      this.warmOrbitSubtree();
    }
    else if (inter) this.interstellarWarp?.draw(this.renderer, atlasWarp);
    if (this.systemPreview && atlasWarp?.mode === 'interstellar'
        && (atlasWarp.phase !== 'charging' || atlasWarp.phaseProgress > .26)) this.warmSystemFrame();
    this.diagnostics.renderCount += 1;
    if (this.scale === 5) {
      this.diagnostics.galaxyRenderCount += 1;
      if (first) this.scheduleSolarSky();
    }
    return this.scale === 5 && cameraMoving;
  }

  ensureBloomComposer() {
    if (this.bloomComposer || this.qualityMode === 'low' || !(this.width > 0 && this.height > 0)) {
      return this.bloomComposer ?? null;
    }
    try {
      const bloomScale = this.qualityMode === 'balanced' ? 0.5 : 1.0;
      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene ?? new THREE.Scene(), this.camera);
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
      this.bloomOutputPass = outputPass;
    } catch {
      this.bloomComposer = null;
    }
    return this.bloomComposer ?? null;
  }

  warmBloomComposer() {
    if (this.bloomWarmed || this.qualityMode === 'low') return;
    if (!this.ensureBloomComposer() || !this.bloomPass) return;
    const mats = [
      this.bloomPass.materialHighPassFilter,
      ...(this.bloomPass.separableBlurMaterials ?? []),
      this.bloomPass.compositeMaterial,
      this.bloomPass.copyMaterial,
      this.bloomOutputPass?.material,
    ].filter(Boolean);
    if (!mats.length) return;
    const stage = new THREE.Scene();
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const previous = this.renderer.getRenderTarget();
    const linearTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    try {
      for (const mat of mats) {
        const mesh = new THREE.Mesh(quadGeo, mat);
        stage.add(mesh);
      }
      // 前 8 个 Bloom 中间 Pass 渲染至 HalfFloat 线性目标，与 EffectComposer 保持一致
      this.renderer.setRenderTarget(linearTarget);
      this.renderer.compile(stage, ortho);
      if (this.bloomOutputPass?.material) {
        const outStage = new THREE.Scene();
        outStage.add(new THREE.Mesh(quadGeo, this.bloomOutputPass.material));
        this.renderer.setRenderTarget(null);
        this.renderer.compile(outStage, ortho);
      }
      this.bloomWarmed = true;
    } catch {
      // 忽略预热失败，实际渲染时会按需编译
    } finally {
      this.renderer.setRenderTarget(previous);
      linearTarget.dispose();
      quadGeo.dispose();
    }
  }

  getTransitVisualState() {
    const pending = this.solarMaterials;
    return {
      transferPhase: this.transfer?.phase ?? null,
      transferProgress: this.transfer?.progress ?? 0,
      solarPending: pending?.remaining ?? 0,
      solarCoreReady: pending ? pending.coreReady : true,
      solarProgress: pending ? pending.progress : 1,
    };
  }

  scheduleSolarSky() {
    // The deep sky is shared by all planetary systems. Link its single
    // expensive program after the galaxy is on screen, without rendering it.
    if (this.nextSolarSky || this.skyTask || !window.requestIdleCallback ||
        !this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    this.skyTask = window.requestIdleCallback(() => {
      this.skyTask = null;
      if (this.scale !== 5 || !this.scene || this.renderer.getContext().isContextLost()) return;
      const sky = createSolarDeepBackdrop({ radius: 4200 });
      const previous = this.renderer.getRenderTarget();
      // The composer renders into a HalfFloat linear target, not the sRGB canvas.
      const target = this.qualityMode === 'low' ? null : new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      try {
        // 优先预热太阳系后处理 Bloom 管线（避免首次进入太阳系时同步编译 8 个后处理着色器造成长帧）
        this.warmBloomComposer();
        // Flow is composited on the final canvas, after the linear bloom pass.
        this.renderer.setRenderTarget(null);
        this.intraWarp ??= createIntraWarp();
        this.intraWarp.warm(this.renderer);
        this.interstellarWarp ??= createInterstellarWarp();
        this.interstellarWarp.warm(this.renderer);
        this.renderer.setRenderTarget(target);
        this.renderer.compile(sky, this.camera, this.scene);
        this.nextSolarSky = sky;
        this.prepareOrbitSky();
      } finally {
        this.renderer.setRenderTarget(previous);
        target?.dispose();
      }
    }, { timeout: 300 });
  }

  renderSolarFrame(composer) {
    const pending = this.solarMaterials;
    try {
      // Give the incoming orbit the link queue during the short sprint.
      // Already visible materials keep rendering, including the destination.
      pending?.begin(this.camera, composer?.readBuffer ?? null, this._intraActive ? DEPARTING : {
        focusId: this.state.selectedMoon ?? this.state.selectedSystemPlanet ?? this.state.selectedPlanet,
      });
      if (composer) composer.render();
      else this.renderer.render(this.scene, this.camera);
    } finally {
      pending?.end();
      if (pending?.remaining === 0) {
        this.prepareOrbitSky();
        pending.dispose(this.retireMaterial.bind(this));
        this.solarMaterials = null;
      }
    }
  }

  setFov(value) {
    this._nominalFov = value;
    if (this.camera.fov === value) return;
    this.camera.fov = value;
    this.camera.updateProjectionMatrix();
  }

  updateGalaxy(animateGalaxy, dt) {
    if (animateGalaxy) this.galaxyClock += dt;
    const motion = this.galaxyClock;
    const { driftLayers, diffuseBed } = this.data;
    const lines = !this.state.voyage && this.state.orbitLines !== false;
    if (this.data.showTrails !== lines) {
      this.data.showTrails = lines;
      for (const system of [this.data.solarOrbitSystem, this.data.milkyWayOrbitals]) {
        system?.root.traverse(child => { if (child.isLine) child.visible = lines; });
      }
      this.renderDirty = true;
    }
    for (const [layer] of driftLayers) layer.material.uniforms.uGalaxyClock.value = motion;
    diffuseBed.rotation.z = -motion * GALAXY_PATTERN_RATE;
    diffuseBed.material.uniforms.uGalaxyClock.value = motion;
    if (this.data.solarOrbitSystem && (animateGalaxy || this.state.cruiserTour)) {
      this.data.solarOrbitSystem.update(dt);
    }
    if (this.data.milkyWayOrbitals) {
      this.data.milkyWayOrbitals.update((animateGalaxy || this.state.cruiserTour) ? dt : 0, this.state.selectedSystemId);
    }
    if (this.data.updatePhenomena) {
      this.data.updatePhenomena(dt);
    }
    this.data.sgrABlackHole?.update(dt, { quality: this.qualityTier ?? 'high' });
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
    const { mainDisk, galaxyIndexById, galaxySelection, solarOrbitSystem, milkyWayOrbitals, cosmicCruiser } = this.data;
    const selId = this.state.selectedSystemId;
    const isSolSelected = selId === 'sol' && Boolean(solarOrbitSystem);
    const orbitalEntry = milkyWayOrbitals?.byId?.get(selId) ?? null;
    const index = (isSolSelected || orbitalEntry) ? undefined : galaxyIndexById.get(selId);
    const trackedKey = isSolSelected ? 'sol' : (orbitalEntry ? `orb:${selId}` : (index !== undefined ? `idx:${index}` : null));
    galaxySelection.visible = Boolean(trackedKey);
    let focusWorldPos = null;
    let focusLabel = '';
    if (isSolSelected || orbitalEntry) {
      const localPos = isSolSelected ? solarOrbitSystem.currentSunPos : orbitalEntry.currentPos;
      galaxySelection.position.copy(localPos);
      this.data.galaxyStructure.updateWorldMatrix(true, false);
      this.target.copy(localPos);
      this.data.galaxyStructure.localToWorld(this.target);
      focusWorldPos = this.target.clone();
      focusLabel = isSolSelected ? '太阳系 · 帝国核心' : orbitalEntry.spec.name;
      if (this.galaxyTrackedKey === trackedKey && this.frameReady && !this.state.cruiserTour) {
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
    } else if (index !== undefined) {
      galaxySelection.position.fromBufferAttribute(mainDisk.geometry.getAttribute('position'), index);
      galaxyDriftPosition(galaxySelection.position, motion, mainDisk.material.uniforms.uGalaxyDrift.value);
      this.data.galaxyStructure.updateWorldMatrix(true, false);
      this.target.copy(galaxySelection.position);
      mainDisk.localToWorld(this.target);
      focusWorldPos = this.target.clone();
      if (this.galaxyTrackedKey === trackedKey && this.frameReady && !this.state.cruiserTour) {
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
    this.galaxyTrackedKey = trackedKey;
    if (this.state.freeFlight) {
      this.stepFreeFlight(dt);
    } else if (cosmicCruiser) {
      if (this.state.cruiserTour) {
        this.data.galaxyStructure.updateWorldMatrix(true, false);
        const waypoints = [];
        if (solarOrbitSystem) {
          waypoints.push({
            pos: solarOrbitSystem.currentSunPos.clone().applyMatrix4(this.data.galaxyStructure.matrixWorld),
            label: '太阳系 · 帝国核心',
            radius: 1.8,
          });
        }
        if (milkyWayOrbitals) {
          for (const entry of milkyWayOrbitals.entries) {
            waypoints.push({
              pos: entry.currentPos.clone().applyMatrix4(this.data.galaxyStructure.matrixWorld),
              label: entry.spec.name,
              radius: entry.spec.size * 2.4,
            });
          }
        }
        const cruiserState = cosmicCruiser.update(dt, {
          active: true,
          focusPos: focusWorldPos,
          focusLabel,
          focusRadius: 2.2,
          waypoints,
          yawOffset: finite(camera.yaw, 0.68) - 0.68,
          pitchOffset: clamp(finite(camera.pitch, 1.02) - 0.72, -0.35, 0.95),
          zoom,
        });
        if (cruiserState) {
          this.goal.copy(cruiserState.cameraGoal);
          this.target.copy(cruiserState.cameraTarget);
        }
      } else {
        cosmicCruiser.update(dt, { active: false });
      }
    }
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
    this.data.dustVolume.rotation.y = -motion * GALAXY_PATTERN_RATE;
    this.data.dustVolume.userData.update((settings?.dust ?? 1) * detailFade, this.qualityMode);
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
    this.data.deepUpdater?.(simDt, this.camera.position);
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
    if (this.scale === 6 || this.scale === 10) {
      for (const star of this.picks) {
        const selected = star.userData.hit.id === this.state.selectedSystemId;
        if (star.userData.halo) star.userData.halo.visible = !selected || zoom < 3;
        if (star.userData.selectionRing) star.userData.selectionRing.visible = selected && !this.state.voyage;
        if (!selected) continue;
        star.getWorldPosition(this.target);
        const baseClose = this.scale === 10 ? 74 * portrait : 55 * portrait;
        distance = this.closeViewDistance(baseClose, star.userData.visualRadius, zoom);
      }
    }
    this.goal.set(
      this.target.x + Math.sin(angle) * Math.cos(pitch) * distance,
      this.target.y + Math.sin(pitch) * distance,
      this.target.z + Math.cos(angle) * Math.cos(pitch) * distance,
    );
    if (this.state.freeFlight && (this.scale === 6 || this.scale === 10)) {
      this.stepFreeFlight(dt);
    } else if (this.data.cosmicCruiser) {
      if (this.state.cruiserTour && (this.scale === 6 || this.scale === 10)) {
        let focusPos = null;
        let focusRadius = 2.0;
        const waypoints = [];
        for (const star of this.picks) {
          const wp = new THREE.Vector3();
          star.getWorldPosition(wp);
          waypoints.push({ pos: wp, label: star.userData.hit?.id ?? '', radius: star.userData.visualRadius ?? 1.8 });
          if (star.userData.hit?.id === this.state.selectedSystemId) {
            focusPos = wp;
            focusRadius = star.userData.visualRadius ?? 2.0;
          }
        }
        const cruiserState = this.data.cosmicCruiser.update(dt, {
          active: true,
          focusPos,
          focusRadius,
          waypoints,
          yawOffset: finite(camera.yaw, 0.52) - 0.52,
          pitchOffset: clamp(finite(camera.pitch, 0.92) - 0.64, -0.35, 0.95),
          zoom,
        });
        if (cruiserState) {
          this.goal.copy(cruiserState.cameraGoal);
          this.target.copy(cruiserState.cameraTarget);
        }
      } else {
        this.data.cosmicCruiser.update(dt, { active: false });
      }
    }
  }

  // A narrow viewport pulls the camera back, sometimes beyond a nearer planet.
  // Reserve a clear cone for the selected disk. Never steer a user-defined orbit.
  clearFocusPitch(active, planets, distance, yaw, pitch) {
    const focus = active.object.position;
    const side = pitch < 0 ? -1 : 1;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    let rise = 0;
    for (const other of planets) {
      if (other === active) continue;
      const delta = this.offset.subVectors(other.object.position, focus);
      const radius = other.body.radius * 1.10;
      const range = delta.length();
      if (range < 1e-5 || range >= distance + 2 * radius) continue;
      const along = (delta.x * sinYaw + delta.z * cosYaw) * Math.cos(pitch) + delta.y * Math.sin(pitch);
      if (along <= 0) continue;
      const separation = Math.sqrt(Math.max(0, range * range - along * along));
      const cone = active.body.radius * 1.10 * Math.max(0, 1 - along / distance);
      const clearance = radius * 1.12 + cone;
      if (separation >= clearance * 1.7) continue;
      const horizontalFade = 1 - THREE.MathUtils.smoothstep(separation, clearance, clearance * 1.7);
      const depthFade = 1 - THREE.MathUtils.smoothstep(range, distance + radius, distance + 2 * radius);
      const latitude = Math.asin(clamp(delta.y / range, -1, 1));
      const gap = Math.asin(Math.min(.99, clearance / range)) + .035;
      rise = Math.max(rise, (gap + side * (latitude - pitch)) * horizontalFade * depthFade);
    }
    return clamp(pitch + side * rise, -1.35, 1.35);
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
    const nextFov = (!this.frameReady || fovChanged || snapCamera) ? targetFov : mix(this._nominalFov, targetFov, 1 - Math.exp(-dt * 8.0));
    this.setFov(Math.abs(nextFov - targetFov) < 0.04 ? targetFov : nextFov);
    const intraFlying = Boolean(this.state.atlasWarpFrame?.active && this.state.atlasWarpFrame.mode === 'intra');
    const arrival = this.data.arrival;
    const orbitFade = arrival ? THREE.MathUtils.smootherstep(arrival.progress,.62,.97) : 1;
    const showOrbits = this.state.orbitLines !== false && this.state.cleanView !== true && !this.state.voyage && !intraFlying && orbitFade > 0 && !this.freeFlight.state.fromArrival;
    ringMesh.visible = showOrbits;
    this.data.moonOrbitLayer.visible = showOrbits;
    updateMoonOrbitVisibility(planets, this.camera.position, showOrbits);
    if (sciFiGrid) sciFiGrid.visible = showOrbits;
    const timestep = clamp(finite(this.state.timeScale, 1), 0, 40);
    this.solarTime += dt * timestep;
    starClock.value = this.solarTime;
    if (solarCorona?.material?.uniforms?.uTime) solarCorona.material.uniforms.uTime.value = this.solarTime;
    solarProminence?.userData.update?.(this.solarTime);
    solarWindVeil?.userData.update?.(this.solarTime);
    const fxDt = dt * clamp(timestep, 0.35, 4.0);
    this.data.solarShowcase?.update(fxDt, {
      quality: this.qualityTier ?? 'high',
      windExposure: .12 + .88*orbitFade,
    });
    this.data.blackHoleShowcase?.update(fxDt, { quality: this.qualityTier ?? 'high' });
    this.data.extremeStarFx?.update(this.solarTime, fxDt);
    this.data.routeLandmark?.update(this.solarTime, fxDt, focused);
    if (belt?.userData?.epicAsteroidBelt) {
      belt.userData.epicAsteroidBelt.rotation.y = this.solarTime * 0.015;
    }
    sciFiGrid?.userData.update?.(this.solarTime);
    this.data.updateHalley?.(dt * timestep);
    this.data.landmarks?.update(this.solarTime,dt);
    // 彻底修复跟踪行星隐藏太阳 Bug：始终保持主星、光芒耀斑、小行星带与全部行星真实可见
    sunCore.visible = true;
    this.data.sunTint.visible = !this.data.extremeStarFx;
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
    const skyDome = solarBackdrop.getObjectByName('solar-deep-galaxy-dome');
    const detailBlend = skyDome?.material?.uniforms?.uDetailBlend;
    if (detailBlend && detailBlend.value < 1) {
      detailBlend.value = this.state.userReducedMotion ? 1 : Math.min(1, detailBlend.value + dt * 1.45);
    }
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
        : (body.semiMajorAxisKm / AU_KM) * SOLAR_UNITS_PER_AU;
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
      if (model.material?.uniforms?.uWeatherTime) model.material.uniforms.uWeatherTime.value = this.solarTime;
      if (model.userData.epicClock) model.userData.epicClock.value = this.solarTime;
      if (model.userData.epicClouds) model.userData.epicClouds.rotation.y = this.solarTime * 0.015;
      if (model.userData.cloudEnvelope?.material?.uniforms?.uTime) {
        model.userData.cloudEnvelope.material.uniforms.uTime.value = this.solarTime;
      }
      if (model.userData.saturnRings?.material?.uniforms?.uTime) {
        model.userData.saturnRings.material.uniforms.uTime.value = this.solarTime;
      }
      if (model.userData.jupiterShowcase) {
        this.offset.copy(object.position).negate();
        if (this.offset.lengthSq() > 1e-6) this.offset.normalize();
        else this.offset.set(1, 0, 0);
        model.userData.jupiterShowcase.update(fxDt, { sunDir: this.offset, quality: this.qualityTier ?? 'high' });
      }
      if (model.userData.iceGiantShowcase) {
        this.offset.copy(object.position).negate();
        if (this.offset.lengthSq() > 1e-6) this.offset.normalize();
        else this.offset.set(1, 0, 0);
        model.userData.iceGiantShowcase.update(fxDt, { sunDir: this.offset, quality: this.qualityTier ?? 'high' });
      }
      const ringShowcase = model.userData.saturnRingShowcase;
      if (ringShowcase) {
        // The ring controller reads its world center and scale before rendering.
        // Refresh the ringed planet's moved/scaled ancestor chain.
        ringShowcase.group.parent?.updateWorldMatrix(true, false);
        this.offset.copy(object.position).negate();
        if (this.offset.lengthSq() > 1e-6) this.offset.normalize();
        else this.offset.set(1, 0, 0);
        ringShowcase.update(fxDt, {
          cameraPos: this.camera.position,
          sunDir: this.offset,
          quality: this.qualityTier ?? 'high',
        });
      }
      if (item.object.userData.observatory) {
        item.object.userData.observatory.rotation.y = -0.65 + Math.sin(this.solarTime * 0.25) * 0.12;
      }
      if (model.material?.uniforms?.uLight) {
        model.material.uniforms.uLight.value.copy(object.position).negate();
      } else if (model.isGroup || model.children?.length) {
        model.traverse?.((node) => {
          if (node.material?.uniforms?.uLight?.value?.copy) {
            node.material.uniforms.uLight.value.copy(object.position).negate();
          }
        });
      }
      marker.visible = !this._intraActive && this.state.cleanView !== true && body.id === selected && !focused;
      if (item.orbitLine?.material) {
        const baseOp = item.orbitLine.material.userData.baseOpacity ?? 0.2;
        const camDist = this.camera.position.length();
        const distFade = (!procedural && body.orbit > 120 && camDist < 190)
          ? clamp((camDist - 70) / 120, 0.32, 1.0)
          : (!procedural && body.orbit < 60 && camDist > 900)
            ? clamp(1.0 - (camDist - 900) / 1400, 0.45, 1.0)
            : 1.0;
        item.orbitLine.material.opacity = orbitFade * (body.id === selected ? 0.82 : baseOp * distFade);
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
        if (moon.model.material?.uniforms?.uLight) {
          moon.model.material.uniforms.uLight.value.copy(moon.model.position).negate().normalize();
        } else if (moon.model.isGroup || moon.model.children?.length) {
          moon.model.traverse?.((node) => {
            if (node.material?.uniforms?.uLight?.value?.copy) {
              node.material.uniforms.uLight.value.copy(moon.model.position).negate().normalize();
            }
          });
        }
        moon.model.userData.updatePhenomena?.(this.solarTime);
        moon.model.userData.updateIoPlume?.(this.solarTime, this.state.reduceEffects || this.state.userReducedMotion);
        if (moon.model.material?.uniforms?.uLight) {
          moon.model.userData.updateExtendedPhenomena?.(this.solarTime, moon.model.material.uniforms.uLight.value);
        }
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
      // Start on the sunward side. Manual orbit remains free to reveal the night side.
      const defaultYaw = active.object.position.lengthSq() > 1e-4
        ? Math.atan2(-active.object.position.x, -active.object.position.z) + 0.84
        : 0.84;
      const angle = finite(camera.yaw, defaultYaw);
      let defaultPitch = active.body.id === 'jupiter' ? 0.16 : 0.24;
      if ((body.id === 'saturn' || (body.expeditionSite && body.hasRing)) && active.spinPivot) {
        // 初次聚焦时避开环面侧缘，手动旋转仍可自由选择角度。
        const obliq = active.spinPivot.rotation.z;
        const ringDot = -Math.sin(obliq) * Math.sin(angle) * Math.cos(defaultPitch) + Math.cos(obliq) * Math.sin(defaultPitch);
        if (Math.abs(ringDot) < 0.38) defaultPitch = ringDot >= 0 ? 0.76 : -0.45;
      }
      if (!Number.isFinite(camera.yaw) && !Number.isFinite(camera.pitch) && !this.state.cruiserTour) {
        defaultPitch = this.clearFocusPitch(active, planets, distance, angle, defaultPitch);
      }
      const pitch = clamp(finite(camera.pitch, defaultPitch), -1.38, 1.38);
      this.goal.set(
        Math.sin(angle) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(angle) * Math.cos(pitch) * distance,
      ).add(this.target);
      if (this.state.catalogOpen) this.frameBodyForCatalog(active, distance, angle);
    } else {
      const shownMaxOrbit = Math.max(maxOrbit, ...planets.map((item) => item.displayOrbit ?? item.body.orbit));
      const distance = (procedural ? Math.max(216, 2.32 * maxOrbit) : Math.max(228, shownMaxOrbit * 1.38)) * portrait / zoom;
      const view = systemView(this.state.systemSpec?.flightSector?.id);
      const angle = finite(camera.yaw, view?.yaw ?? 0.56);
      const pitch = clamp(finite(camera.pitch, view?.pitch ?? (procedural ? 0.90 : 0.49)), 0.12, 1.49);
      this.goal.set(
        Math.sin(angle) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(angle) * Math.cos(pitch) * distance,
      );
      this.target.set(0, 0, 0);
    }
    if (this.state.freeFlight) {
      this.stepFreeFlight(dt);
    } else if (this.data.cosmicCruiser) {
      this.data.cosmicCruiser.root.scale.setScalar(1);
      if (this.state.cruiserTour) {
        const focusPos = selectedMoon
          ? selectedMoon.model.position
          : (active ? active.object.position : null);
        const focusRadius = selectedMoon ? chartMoonRadius(selectedMoon)
          : active ? chartPlanetRadius(active) : 0;
        const waypoints = planets.map(item => ({
          pos: item.object.position, label: item.body.name ?? item.body.id,
          radius: chartPlanetRadius(item),
        }));
        const cruiserState = this.data.cosmicCruiser.update(dt, {
          active: true,
          focusPos,
          focusRadius,
          waypoints,
          chartAspect: this.camera.aspect,
          yawOffset: finite(camera.yaw, 0.56) - 0.56,
          pitchOffset: clamp(finite(camera.pitch, 0.49) - 0.24, -0.35, 0.95),
          zoom,
        });
        if (cruiserState) {
          this.goal.copy(cruiserState.cameraGoal);
          this.target.copy(cruiserState.cameraTarget);
        }
      } else {
        this.data.cosmicCruiser.update(dt, { active: false });
      }
    }
  }

  frameBodyForCatalog(active, distance, cameraYaw) {
    if (typeof document === 'undefined') return;
    const panel = document.querySelector('.catalog-panel');
    if (!panel || panel.hidden) return;
    const panelRect = panel.getBoundingClientRect();
    const canvasRect = this.canvas.getBoundingClientRect();
    const { width, height } = canvasRect;
    if (!width || !height || !panelRect.width || panelRect.width >= width * .7) return;

    // The unshifted camera always aims at the disk centre. Projecting the last
    // frame here fed the previous shift back into this one, alternating sides.
    const focalPx = height / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * .5)));
    const radius = active.framingRadius;
    const radiusPx = radius * focalPx / Math.sqrt(Math.max(1e-6, distance ** 2 - radius ** 2));
    const panelRight = clamp(panelRect.right - canvasRect.left, 0, width);
    const margin = Math.max(16, width * .015);
    const required = panelRight + radiusPx + margin - width / 2;
    const available = Math.max(0, width / 2 - radiusPx - margin);
    const shiftPx = clamp(required, 0, available);
    if (shiftPx <= .5) return;

    const worldPerPixel = distance / focalPx;
    this.direction.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw)).normalize().multiplyScalar(-shiftPx * worldPerPixel);
    this.target.add(this.direction);
    this.goal.add(this.direction);
  }

  // Use sustained frame time rather than a single compilation stall. Lower
  // world resolution while moving, or on a persistently overloaded Earth
  // view even when the camera is parked. UI and portrait views stay native.
  balanceSurfaceResolution(seconds, moving, transit=false) {
    if (!(seconds > 0)) return;
    const d = this.data;
    const scale = d.renderScale ?? 1;
    const sky=d.earthSky?.budget;
    if (sky) updateSkyBudget(sky,seconds,scale,this.state.portrait ? false : moving);
    d.idleSeconds = moving ? 0 : (d.idleSeconds ?? 0) + seconds;
    // A one-off link or a tab switch must not be mistaken for GPU load.
    d.slowSeconds = moving && seconds > .026 ? (d.slowSeconds ?? 0) + Math.min(.09,seconds) : 0;
    d.fastSeconds = moving && seconds < .0175 ? (d.fastSeconds ?? 0) + seconds : 0;
    // On a congested device resizing the backing store three times can
    // serialize three GPU queues. Use one resize after five slow frames.
    d.heavyFrames=sky && seconds>.058 && !this.state.portrait ? (d.heavyFrames ?? 0)+1 : 0;
    let next = scale;
    if (d.heavyFrames>=5) next=Math.min(scale,.64);
    else if (this.state.portrait || (d.idleSeconds > 1.5 && !sky?.level && !d.heavyFrames)) next = 1;
    else if (d.slowSeconds > (transit ? .54 : 1.1)) {
      const floor=transit && seconds>.058 ? .64 : .76;
      next=Math.min(scale,Math.max(floor,scale-.12));
    }
    else if (d.fastSeconds > 3 && !sky?.level) next = Math.min(1, scale + .12);
    if (next !== scale) {
      d.slowSeconds = d.fastSeconds = 0;
      if (sky) {
        d.idleSeconds=0;
        // Changing the drawing buffer can wait for queued GPU work. Give
        // that frame and the next one to presentation, not shader warmup.
        if (d.prepareLanding) d.deferLandingFrames=2;
      }
      d.renderScale = next;
      const start=d.flightProbe && performance.now();
      this.renderer.setPixelRatio(this.ratio * next);
      if (d.flightProbe) d.flightProbe.resize=Math.max(d.flightProbe.resize,performance.now()-start);
    }
  }

  updateSurface(dt) {
    const input = this.state.player ?? {};
    const route = this.state.approach;
    const manual = route?.manual;
    const {
      player, pilot, sky, clouds, field, stars, cabin,
    } = this.data;
    const x = finite(manual?.x ?? input.x);
    const z = finite(manual?.z ?? input.z);
    const yaw = finite(input.yaw);
    const pitch = clamp(finite(input.pitch), -1.43, 1.43);
    const altitude = Math.max(0, finite(input.altitude));
    const interior = Boolean(this.state.futureBaseInterior
      && this.data.futureGround?.userData?.futureGround?.inside);
    const room = interior ? this.data.futureGround.userData.futureGround.interior : null;
    const futureInfo = this.data.futureGround?.userData?.futureGround;
    let ground = room
      ? (futureInfo?.interiorHeight?.(x, z, room.position.y + .135) ?? room.position.y + .135)
      : this.data.heightAt(x, z, this.seed);
    if (!room && this.data.futureGround && altitude < 4 && !input.flying) {
      ground = this.data.futureGround.userData.futureGround.walkHeight(x, z, ground);
    }
    if (Boolean(this.data.inHabitat) !== interior) {
      this.data.groundCamera.reset();
      this.data.inHabitat = interior;
      this.frameReady = false;
    }
    const nearPad=!manual || Math.hypot(x,z-7)<700;
    if (nearPad && altitude < 58) this.data.terrain.userData.trackPlayer(x, z, 2);
    if (nearPad) this.data.groundDetail.update(x, z, altitude, this.qualityMode === 'low');
    const flight = input.flying === true || altitude > 4;
    const first = input.camera === 'first' || input.camera === 'cockpit';
    const narrow = this.camera.aspect < 0.8;
    this.data.lunarCar?.update();
    const lift = DECK * (this.data.lunarLink?.lift ?? 0);
    const jetHeight = flight ? 0 : Math.min(interior ? 1.25 : Infinity, Math.max(0, finite(input.jetpackHeight)) + lift);
    const jetpacking = !flight && input.jetpacking === true;
    const bodyY = ground + altitude + jetHeight;
    const pitchFeedback = flight ? clamp(pitch, -0.55, 0.55) : pitch;
    const m = this.state.motion;
    const inMotion=!!route && !route.hold && (!manual || Math.hypot(manual.vx,manual.vy,manual.vz)>1 || this.state.interactionActive);
    this.balanceSurfaceResolution(this.state.surfaceDelta, !this.state.portrait &&
      (inMotion || m.speed > 1 || m.airborne || !!this.state.survey.navigate),inMotion);
    // Keep the reticle and camera translation direct. Filter only the lens
    // effect so sprint/braking never cuts the field of view in a single frame.
    const reduced = this.state.reduceEffects || this.state.userReducedMotion;
    const calm = reduced || this.state.portrait || flight;
    const lean = m.carve*.08 - m.wall*.13 + m.strafe*m.dash*.048;
    this.data.groundBank = calm ? 0 : THREE.MathUtils.damp(this.data.groundBank ?? 0,
      lean*(first ? .32 : 1),10,this.state.surfaceDelta ?? dt);
    const lensTarget = Math.min(11,m.sprint*5 + m.dash*6 + m.slide*3 + m.glide*3 + m.ski*Math.min(5,m.speed*.24))
      - m.brake*1.7 + m.pushOff*1.2;
    const boost = calm ? 0 :
      THREE.MathUtils.damp(this.data.paceFov ?? 0, lensTarget, 14, this.state.surfaceDelta ?? dt);
    this.data.paceFov = boost;
    const shot = this.data.followShot ??= createFollowShot();
    const liveOrbit = !first && !flight && !this.state.approach && this.state.groundLens?.orbit;
    const tracking = !first && !flight && !this.state.portrait && !this.state.approach && !liveOrbit;
    const lens = this.data.groundCamera;
    const framed = tracking && !this.state.course;
    if (!framed && !this.state.portrait) lens.reset();
    const { side } = lens.step(framed ? this.state.groundLens : null,dt,reduced || !framed);
    stepFollowShot(shot, tracking ? (this.state.followMode ?? 'rear') : 'rear',
      m.speed, dt, reduced || !tracking);
    const close = THREE.MathUtils.smoothstep(shot.weight,0,1);
    this.setFov((first ? 79 : narrow ? 71 - 13 * close : 61 - 14 * close) + boost * (1 - .65 * close));
    this.data.feetY = bodyY;
    this.angles.set(pitchFeedback, yaw, 0);
    this.direction.set(0, 0, -1).applyEuler(this.angles);
    sky.position.set(x, bodyY, z);
    const skyUniforms = sky.userData.skyUniforms;
    if (skyUniforms) {
      skyUniforms.uAltitude.value = altitude + 34 * THREE.MathUtils.smoothstep(altitude, 84, 108);
      skyUniforms.uTime.value = this.time;
    }
    if (this.data.spores) {
      this.data.spores.timeUniform.value = this.time;
      this.data.spores.points.visible = !this.data.approach.profile && altitude < 42;
    }
    // Accelerated local solar time for gameplay. The sky, key light,
    // shadows and fog share the same horizon crossing.
    const profile = this.data.approach.profile;
    const profileFlight = profile && this.state.approach;
    const cycle = this.data.solarTime = (this.data.solarTime ?? 0) + (this.state.reduceEffects || (profileFlight && !manual) ? 0 : this.state.surfaceDelta ?? dt);
    const targetPhase = this.state.sunPreset === 'day' ? Math.PI * .5
      : this.state.sunPreset === 'dusk' ? Math.PI - .09
      : this.state.sunPreset === 'night' ? Math.PI * 1.5 : .58 + cycle * Math.PI / 210;
    let phase = targetPhase;
    if (manual && !this.state.reduceEffects) {
      const before = manual.lightPhase ?? targetPhase;
      const delta = targetPhase - before;
      const nearest = before + Math.atan2(Math.sin(delta), Math.cos(delta));
      phase = manual.lightPhase = THREE.MathUtils.damp(before, nearest, 2.5, dt);
    }
    const elevation = .84 * Math.sin(phase);
    const path = manual ? earthHelmPose(route)
      : route ? approachPose(route.level, this.data.approach.medium, profile?.id) : null;
    const autoMars = profile?.id==='mars' && (!this.state.sunPreset || this.state.sunPreset === 'auto');
    const sun = skyUniforms.uSunDirection.value.set(-.56 * Math.cos(phase), elevation, autoMars ? .86 : -.86).normalize();
    if (profile && profile.id!=='mars') surfaceSun(sun,profile.id,phase);
    if (profileFlight && (profile.id!=='earth' || !this.state.sunPreset || this.state.sunPreset==='auto')) {
      orientFlightSun(sun, path, profile.id==='earth');
    }
    const lightHeight = profile ? sun.y : elevation;
    const dusk = 1 - THREE.MathUtils.smoothstep(Math.abs(lightHeight), 0, .36);
    const night = 1 - THREE.MathUtils.smoothstep(lightHeight, -.18, .21);
    sky.visible = true;
    if (this.data.surfaceLight) {
      const texel = (this.data.grains?.vacuum ? 39 : profile?.id==='earth' ? 82 : 156) / 1024;
      const sx = Math.round(x / texel) * texel;
      const sz = Math.round(z / texel) * texel;
      this.data.surfaceLight.target.position.set(sx, ground, sz);
      this.data.surfaceLight.position.set(sx + 102 * sun.x, ground + 102 * Math.max(.17, Math.abs(sun.y)), sz + 102 * sun.z);
      if (profile?.lunar) this.data.surfaceLight.color.setRGB(1,.975,.94);
      else this.data.surfaceLight.color.setRGB(1 - .59 * night, .95 - .32 * dusk - .39 * night, .87 - .39 * dusk + .13 * night);
    }
    if (this.data.scanPulse) {
      this.data.scanPulse.update(dt);
    }
    const { weather, ecology, approach } = this.data;
    const artTime = this.state.reduceEffects ? 0 : this.time;
    const quality = this.qualityMode === 'low' ? .24 : this.qualityMode === 'balanced' ? .60 : 1;
    const dust = approach.medium === 'dust';
    const entry = profile && path;
    if (this.data.deferLandingFrames>0) this.data.deferLandingFrames--;
    else if (this.data.prepareLanding && entry && entry.height>1600) {
      const probe=this.data.flightProbe;
      const start=probe && performance.now();
      if (this.data.prepareLanding()) this.data.prepareLanding=null;
      if (probe) probe.prime=Math.max(probe.prime,performance.now()-start);
    }
    if (entry && skyUniforms) skyUniforms.uAltitude.value = Math.min(140, entry.height / 1000);
    const weatherDt = this.state.surfaceDelta ?? dt;
    this.data.weatherTime = (this.data.weatherTime ?? 0) + weatherDt;
    const conditions = weather.userData.update({
      time: this.data.weatherTime, dt: weatherDt, x: path?.x ?? x, y: path ? ground + path.y : bodyY, z: path?.z ?? z,
      altitude, mode: this.state.weatherMode, quality, reduced: this.state.reduceEffects,
    });
    this.data.conditions = conditions;
    if (approach.medium === 'vacuum' || altitude > (dust ? 27 : 58) || entry?.height > 460) weather.visible = false;
    ecology.visible = entry ? entry.height < 415 : altitude < 75;
    if (profile) {
      this.data.groundDetail.group.visible = nearPad && (!entry || entry.height < 90);
      if (this.data.wildlife) this.data.wildlife.group.visible = nearPad && (!entry || entry.height < 130);
    }
    if (ecology.visible && dt > 0) ecology.userData.update(artTime, this.state.reduceEffects ? 0 : conditions.wind, quality);
    const survey = this.state.survey;
    const grains = this.data.grains;
    if (grains) {
      // A portrait, a hovering shuttle and a timed training pad are not soil contacts.
      const seated = !!this.data.lunarLink && !['idle','call'].includes(this.data.lunarLink.phase);
      grains.update({
        dt:weatherDt, x:path?.x ?? (path ? 0 : x), z:path?.z ?? z, yaw, motion:m, wind:conditions.wind,
        flight, jet:jetpacking, height:path?.y ?? jetHeight,
        disabled:!!(seated || this.state.reduceEffects || this.state.portrait || this.state.course
          || route?.hold || (flight && !path) || this.state.paused),
      });
    }
    this.data.colonyBase.userData.update(this.state.reduceEffects ? 0 : artTime, survey.step / 4);
    this.data.futureGround?.userData.update?.({
      time: artTime, dt: weatherDt, altitude, quality, night, wind:conditions.wind, windmill:survey.windmill,
      reduced: this.state.reduceEffects || this.state.userReducedMotion,
    });
    if (this.data.wildlife?.group.visible) this.data.wildlife.update(artTime, dt, input, {
      scanning: survey.scan ?? 0,
      playerSpeed: m.speed ?? 0,
      reduced: this.state.reduceEffects,
    });
    if (profile?.id === 'earth' && this.data.ringFlying !== flight) {
      if (this.data.ringFlying != null) {
        const { parked } = this.data;
        (flight ? pilot : parked).userData.inheritSpin(flight ? parked : pilot);
      }
      this.data.ringFlying = flight;
    }
    const berthDistance = entry?.free ? Math.hypot(entry.x, entry.z-7) : 0;
    field.update(survey, input, reduced ? 0 : artTime, dt, reduced,
      Math.max(entry?.height ?? 0, berthDistance), route?.hold ? 0 : Math.abs(entry?.sink ?? 0));
    if (entry && entry.height > 590) field.group.visible = false;
    this.data.surfaceLight.intensity = (grains?.vacuum ? 3.02 : 2.45) * (1 - conditions.dim) * (1 - .78 * night - .24 * dusk);
    this.data.surfaceAmbient.intensity = (grains?.vacuum ? .34 : dust ? .96 : profile ? 1.07 : 1.38) * (1 - conditions.dim * .48) * (1 - .55 * night);
    if(profile?.id==='earth') {
      this.data.surfaceAmbient.color.set('#dbf4ff');
      this.data.surfaceAmbient.groundColor.set('#b3af72');
      this.data.surfaceAmbient.intensity*=1.17;
      this.data.surfaceLight.intensity*=1.16;
    }
    const column = dust ? 1 - THREE.MathUtils.smoothstep(altitude, 16, 81) : 1;
    const cloudsAbove = conditions.clouds * column * (1 - THREE.MathUtils.smoothstep(altitude, 35, 100));
    if (skyUniforms) {
      for (const [name, tint] of [['uZenith', 'zenith'], ['uMid', 'midSky'], ['uHorizon', 'horizon']]) {
        const color = skyUniforms[name].value;
        color.fromArray(this.data.biome[tint]).lerp(this.data.cloudTint, cloudsAbove * .52).multiplyScalar((1 - conditions.dim * .75) * (1 - night * .93));
        if (tint === 'horizon') { color.x += .26 * dusk; color.y += .065 * dusk; }
        color.z += .036 * night;
      }
    }
    const isAirless = Boolean(this.data.biome.airless);
    const observerOpacity = sky.userData.updateObserver?.(cycle, altitude, conditions.clouds, conditions.dim);
    stars.visible = observerOpacity === undefined ? isAirless || altitude > 85 || night > .04 : observerOpacity > .012;
    stars.material.uniforms.uOpacity.value = observerOpacity
      ?? (isAirless ? 0.78 : Math.max(night * .62, clamp((altitude - 85) / 47, 0, 0.85)));
    if (profile && profile.id!=='mars') stars.visible = profile.lunar && lightHeight < -.08 && !entry;
    stars.position.set(x, bodyY, z);
    const top = 1 - THREE.MathUtils.smoothstep(altitude, 74, 105);
    const haze = isAirless || dust ? 0 : Math.exp(-((altitude - 48) ** 2) / 370);
    this.scene.fog.density = isAirless ? 0 : dust
      ? (.0022 + .006 * conditions.fog) * column
      : (.0041 + conditions.fog * .009) * top + haze * .007;
    if (profile?.id==='earth') this.scene.fog.density=.00036+conditions.fog*.0012;
    const bf = this.data.biomeFogColor;
    this.scene.fog.color.setRGB(
      mix(.06, bf.r, top) + .04 * haze,
      mix(.09, bf.g, top) + .05 * haze,
      mix(.16, bf.b, top) + .07 * haze,
    ).multiplyScalar((1 - conditions.dim * .6) * (1 - night * .88));
    if (dust) this.scene.fog.color.copy(bf).multiplyScalar((1 - conditions.dim * .6) * (1 - night * .88));
    if (entry) {
      this.scene.fog.density *= 1 - THREE.MathUtils.smoothstep(entry.height, 25, 235);
      stars.visible = entry.height < 1100 && stars.visible;
    }
    approach.update(altitude, this.scene.fog.color, quality, path);
    // The outer skirt is for low-angle views. From above, keep the analytic
    // landscape behind the fading local grid until the ship is inside it.
    if (approach.skyline) {
      const h=manual ? Math.max(entry.height,Math.hypot(x,z-7)*.38) : entry?.height ?? 0;
      const valley=profile?.id==='earth';
      approach.skyline.userData.forest?.userData.resolveCrowns(
        entry?.x ?? x, entry?.height ?? bodyY, entry?.z ?? z);
      if(valley && approach.skyline.userData.rotor){
        approach.skyline.userData.rotor.rotation.z=this.state.reduceEffects || this.state.userReducedMotion
          ? .49 : .49+artTime*.36;
      }
      const near=valley ? 180 : 72;
      const far=valley ? 420 : 140;
      approach.skyline.visible=h<far;
      approach.skyline.material.opacity=1-THREE.MathUtils.smoothstep(h,near,far);
    }
    this.data.updateApproachIoPlume?.(this.time, this.state.reduceEffects || this.state.userReducedMotion);
    for (let i = 0; i < clouds.length; i++) {
      const cloud = clouds[i];
      cloud.material.uniforms.uTime.value = artTime;
      cloud.material.uniforms.uDensity.value = (.12 + .52 * conditions.clouds + .25 * haze) * (1 - (path?.upper ?? 0));
      cloud.visible = !isAirless && altitude < 110 && (i === 0 || altitude > 14 || conditions.clouds > .48);
    }

    const trial = this.state.course;
    const supports = trial?.pads ?? (!interior && !flight && survey.windmill?.supports);
    const pad = supports && padBelow(x,z,bodyY,ground,supports);
    const preview = this.state.portrait?.preview;
    if (preview) preview.elapsed += weatherDt;
    const pose = preview && samplePose(preview,yaw);
    const previewLift = pose?.lift ?? 0;
    const wasVisible = player.visible;
    // On Earth the authored house-front crew becomes the controllable body
    // after touchdown. The movement root stays identical, so camera, input,
    // collision and animation contracts remain unchanged during the swap.
    if (futureInfo?.crew.controlledModel) futureInfo.crew.controlledModel.visible = true;
    player.visible = (!futureInfo || futureInfo.controlledBound) && !flight && !first;
    if (player.visible) {
      player.position.set(x, bodyY + previewLift, z);
      const movement = pose ?? {
        yaw, pitch, motionKey:m, stride:m.stride, gait:clamp(m.speed / 5.5, 0, 1),
        airborne:m.airborne, thrust:jetpacking, sprint:m.sprint, slide:m.slide, dash:m.dash,
        landing:m.landing, impactPeak:m.impactPeak, strafe:m.strafe, forward:m.forward,
        vertical:input.jetpackVel, gesture:m.gesture, gestureTime:m.gestureTime,
      };
      player.userData.animate({ ...movement, time:artTime, dt:weatherDt, resume:!wasVisible,
        ground:interior || pad || jetHeight > .07 ? null : this.state.ground,
        wind:conditions.wind, reduced:this.state.reduceEffects });
      this.data.futureGround?.userData?.futureGround?.syncControlled?.({
        ...movement, speed:pose ? finite(pose.gait) * 6.4 : m.speed, dt:weatherDt,
        preview:Boolean(pose), step:survey.step, windmill:pose ? null : survey.windmill, reduced:this.state.reduceEffects || this.state.userReducedMotion,
        resume:!wasVisible || this.data.previewKey !== preview,
      });
    }
    this.data.nearView = first && !flight && !preview && !route && !trial
      ? futureInfo?.journal(m,survey.step,artTime,this.camera.aspect,reduced,survey.windmill) : null;
    this.data.previewKey = preview;
    futureInfo?.trace({ player, pose:futureInfo.crew.performancePose, site:m.readTarget, age:m.gestureTime,
      disabled:!player.visible || interior || !!preview, thrust:jetpacking,
      reduced:this.state.reduceEffects || this.state.userReducedMotion });
    futureInfo?.meadow({ x, z, yaw, motion:m, dt:weatherDt,
      disabled:interior || flight || !!trial || !!preview || this.state.reduceEffects || this.state.userReducedMotion });
    if (flight) pilot.userData.animate(artTime, clamp(input.throttle / 100, 0, 1), this.state.reduceEffects);
    // The shoe shadow follows the player. The separate ring anticipates the
    // ballistic landing and never clips through the far edge of a platform.
    const landing = !interior && !flight && !preview && !trial && m.forecast;
    this.data.contact(x, z, player.visible, (pad ? bodyY - pad.y : jetHeight) + previewLift, pad,
      !landing && !!pad && m.airborne && bodyY > pad.y + .07 && !this.state.portrait);
    if (landing || this.data.landingGuide) {
      this.data.landingGuide ??= groundContact(this.scene,this.seed,this.data.heightAt);
      this.data.landingGuide(landing?.x,landing?.z,!!landing,4,landing?.pad,true,landing?.time<=.4);
    }
    pilot.visible = flight && !first;
    cabin.visible = flight && first && !profile;
    const earthCockpitVisible = Boolean(route?.manual && profile?.id === 'earth' && input.camera === 'cockpit');
    if (earthCockpitVisible) {
      this.data.earthCockpit.update(manual,weatherDt,reduced,this.camera.aspect);
      this.data.nearView = this.data.earthCockpit;
    } else this.data.earthCockpit.root.visible = false;
    for (const plume of pilot.userData.engines) {
      plume.visible = flight;
      plume.material.uniforms.uOpacity.value = 0.46 + clamp(finite(input.flightSpeed) / 38, 0, 1) * 0.33;
    }
    if (route) {
      // Use the same magnetic suspension datum as the parked ring.
      // The approach solver already adds .57 m to its base.
      const deck = profile?.id === 'earth' ? RING_BERTH_HEIGHT - .57 + field.liftHeight() : .15;
      frameApproach(this, route, this.data.padHeight + deck, first, path);
      return;
    }
    if (room) {
      const data = room.userData;
      const normal = data.level() === 'gallery' ? 'valley' : 'atrium';
      if (data.vista !== normal && (this.state.portrait || m.speed > .25)) data.setVista(normal);
      if (data.vista !== normal) {
        switch (data.vista) {
          case 'lounge': this.goal.set(-2.58,1.56,-4.4); this.target.set(-5.38,1.04,-1.16); break;
          case 'mural': this.goal.set(-5,1.7,-.52); this.target.set(-8.94,1.72,-.86); break;
          case 'garden': this.goal.set(-4.85,1.71,.34); this.target.set(-7.87,1.15,2.17); break;
          default: this.goal.set(0,4.68,-2.3); this.target.set(0,4.68,-11);
        }
        this.goal.add(room.position);
        this.target.add(room.position);
        this.setFov(narrow ? 74 : 54);
        player.visible = false;
        return;
      }
    }
    if (this.state.portrait || liveOrbit) {
      const view=this.state.portrait || liveOrbit;
      if(view.angle==='arc' && !reduced) view.yaw+=weatherDt*.36;
      const {yaw:spin,pitch:lift,zoom=1}=view;
      const closeUp=1-THREE.MathUtils.smoothstep(zoom,.35,.94);
      const distance=(narrow?4.02:3.92)*zoom;
      const fov=narrow ? 38 : 35;
      const posture=liveOrbit ? m.slide*.44+m.crouch*.31+m.ski*.08 : 0;
      this.target.set(x,bodyY + .89 + .61*closeUp + previewLift*.64 - posture,z);
      if(futureInfo) {
        const shot=lens.portrait(this.goal,this.target,spin,lift,distance,futureInfo.ground,room,
          futureInfo.anchor,this.data.surfaceObstaclesDocked);
        if (!liveOrbit) player.rotation.y+=shot.turn;
        this.setFov(Math.min(78,2*Math.atan(Math.tan(fov*Math.PI/360)*distance/shot.radius)*180/Math.PI));
      } else {
        this.setFov(fov);
        this.goal.set(Math.sin(spin)*Math.cos(lift),Math.sin(lift),Math.cos(spin)*Math.cos(lift))
          .multiplyScalar(distance).add(this.target);
        this.goal.y=Math.max(this.goal.y,this.data.heightAt(this.goal.x,this.goal.z,this.seed)+.27);
      }
      return;
    }
    const settle = calm ? 0 : THREE.MathUtils.damp(
      this.data.landingDip ?? 0, Math.max(m.landing, m.impactPeak), 20, weatherDt);
    this.data.landingDip = settle;
    const gait = calm || m.airborne || m.skating || m.rollLeft ? 0 : Math.min(1,m.speed/6);
    const bob = (first ? .018 : .032)*gait*Math.sin(m.stride*2);
    const drop = m.slide*.61 + m.crouch*.41 + m.ski*.13 + settle*.125
      + .31*Math.sin(Math.PI*m.roll) + bob + (calm ? 0 : m.brake*.044 - m.pushOff*.062);
    this.target.set(x, bodyY + (first ? 1.71 : 1.5) - drop, z);
    if (first) {
      this.goal.copy(this.target);
      this.target.copy(this.goal).addScaledVector(this.direction, 30);
    } else {
      const lateral = (narrow ? .32 : trial ? .8 : 1.08) * side
        + (calm ? 0 : .35*m.carve + .21*m.strafe*m.dash);
      const courtyard = !trial && !narrow && !!futureInfo;
      const distance = (narrow ? 8.25 : courtyard ? 5.55 : 6.2) + (calm ? 0 : m.sprint*.36 + m.glide*.74 + m.ski*.45);
      const mount = (narrow ? 2.1 : courtyard ? 1.83 : 2.64) + (trial ? .74 : 0) - m.slide * .24;
      this.offset.set(lateral, mount, distance).applyEuler(this.angles);
      this.goal.copy(this.target).add(this.offset);
      // Leave room below the boots for the contact projection and near edge.
      this.target.addScaledVector(this.direction, trial ? 9.5 : 18);
      this.target.y -= trial ? (narrow ? 2.3 : 2.9) : (narrow ? 1.95 : .92);
      if (courtyard) this.target.y -= .92;
      else if (profile?.id==='earth' && !trial && !narrow) this.target.y += 1.24;
      if (tracking) frameFollowShot(shot, this.goal, this.target, input, bodyY, m, narrow);
      if (!framed || !futureInfo) this.goal.y = Math.max(this.goal.y, this.data.heightAt(this.goal.x, this.goal.z, this.seed) + .44);
      if (interior) {
        this.target.set(x, bodyY + 1.1 - drop, z);
        this.offset.set(side * (narrow ? .24 : .49), 1.02, 3.52).applyEuler(this.angles);
        this.goal.copy(this.target).add(this.offset);
        this.target.addScaledVector(this.direction, .45);
        if (tracking) frameFollowShot(shot, this.goal, this.target, input, bodyY, m, narrow);
        this.setFov(narrow ? 78 : 68);
      }
      if (framed) {
        lens.frame(this.goal,this.target,input,bodyY,drop);
        if (futureInfo) {
          const length = lens.fit(this.goal,this.target,input,bodyY,futureInfo.ground,
            room,futureInfo.anchor,this.data.surfaceObstaclesDocked,dt,reduced,drop);
          // When backed against glass the avatar would fill the entire near
          // plane. Keep its motion and world transforms alive while occluded.
          if (length < .77 && futureInfo.crew.controlledModel) futureInfo.crew.controlledModel.visible = false;
        } else this.goal.y = Math.max(this.goal.y,this.data.heightAt(this.goal.x,this.goal.z,this.seed)+.44);
      }
    }
  }

  updateOrbit(dt = 0.016) {
    const pendingDome = this.data.pendingOrbitDome;
    if (pendingDome) {
      const program = this.renderer.properties.get(pendingDome.material).currentProgram;
      pendingDome.visible = !linking(program);
      if (pendingDome.visible) this.data.pendingOrbitDome = null;
    }
    const input = this.state.player ?? {};
    const { grandOrbit, grandCruiser, ship, stars, cabin, originX, originZ } = this.data;
    const x = finite(input.x, originX);
    const y = finite(input.orbitY);
    const z = finite(input.z, originZ);
    const pitch = clamp(finite(input.pitch), -1.4, 1.4);
    const yaw = finite(input.yaw);
    const bank = clamp(finite(input.bank), -0.45, 0.45);
    const first = input.camera === 'first' || input.camera === 'cockpit';
    const showLegacyCockpit = input.camera === 'cockpit';
    const throttle = finite(input.throttle, finite(input.flightSpeed) / 65);
    const throttleNorm = clamp(throttle > 1 ? throttle / 100 : throttle, 0, 1);
    const boostFov = input.boosting ? 10 : 0;
    const rigil = grandOrbit?.primary.userData.coordinatorCandidate === 'acen-i';
    const relayFov = grandOrbit?.primary.userData.relayPolar === true ? (first ? 101 : 89) : null;
    const film = this.state.flybyPose;
    const close = film?.brief ? Math.sin(Math.PI*film.u)**2 : 0;
    this.setFov(film?.fov ?? (shepherdFov(grandOrbit, first, this.camera.aspect) ?? relayFov
      ?? cygnusM1Fov(grandOrbit, first, this.camera.aspect)
      ?? sanctumIFov(grandOrbit, first, this.camera.aspect)
      ?? crownFrostFov(grandOrbit, first, this.camera.aspect)
      ?? heliosM2Fov(grandOrbit, first, this.camera.aspect)
      ?? nebulaIRidgeFov(grandOrbit, first, this.camera.aspect)
      ?? nebulaM2Fov(grandOrbit, first, this.camera.aspect)
      ?? echoFov(grandOrbit, first, this.camera.aspect)
      ?? tolimanIIIFov(grandOrbit, first, this.camera.aspect)
      ?? (rigil ? (first ? 99 : 84) : (first ? 74 : 58))) + boostFov - 18*close);
    this.angles.set(pitch, yaw, 0);
    this.direction.set(0, 0, -1).applyEuler(this.angles);

    const warp = this.state.atlasWarpFrame;
    const arrival = warp?.mode === 'intra' && !warp.reducedMotion && warp.phase === 'exit';
    // Profiled worlds have a spherical horizon referenced to the flight
    // anchor. Approach that horizon optically, without moving the local ship
    // hundreds of navigation units away from its 400 km orbit.
    const joining = arrival && grandOrbit?.orbitJoin && !film;
    this._orbitShipPos.set(x, y, z + (arrival && !joining ? warp.exitOffsetZ : 0));
    let magnification = 1;
    if (arrival && grandOrbit && !joining) {
      // 用入口常量距离计算初始光学缩放，消除动态 exitOffsetZ 引发的「先微缩再猛扑」割裂，确保目标全程单调迎面放大
      const p = warp.phaseProgress;
      const depth = -grandOrbit.primary.position.z;
      const angular = this.intraWarp?.angularRadius ?? 0.026;
      const entryOffset = warp.exitEntryOffsetZ || warp.exitOffsetZ;
      magnification = orbitArrivalScale(angular, entryOffset, grandOrbit.scale.radius, depth, p);
    }
    ship.position.copy(this._orbitShipPos);
    ship.rotation.set(pitch, yaw, bank, 'YXZ');
    ship.visible = false;
    cabin.visible = showLegacyCockpit;

    // 同步超级巨无霸天体舞台与分段动态裁剪面（防深度精度闪烁与近景穿裁）
    if (grandOrbit) {
      // Physical dolly plus optical scale matching. With R up to 1800, a
      // 600-unit dolly alone would start almost at the final angular size.
      grandOrbit.group.scale.setScalar(magnification);
      grandOrbit.update(this.time, dt, this._orbitShipPos, this.state.reduceEffects || this.state.userReducedMotion);
      const sky = this.data.orbitSky;
      if (sky) {
        sky.scale.setScalar(1 / magnification);
        sky.position.copy(this._orbitShipPos).divideScalar(magnification);
      }
      const surfDist = grandOrbit.getSurfaceDistance(this._orbitShipPos);
      if (grandOrbit.scale.flightWorld) input.altitude = surfDist * flightProfile(grandOrbit.scale.flightWorld).radiusKm / grandOrbit.scale.radius;
      const clip = computeGrandOrbitClip(grandOrbit.scale, surfDist);
      if (Math.abs(this.camera.near - clip.near) > 0.04 || Math.abs(this.camera.far - clip.far) > 400) {
        this.camera.near = clip.near;
        this.camera.far = clip.far;
        this.camera.updateProjectionMatrix();
      }
    }

    // Profiled orbits and entry share one tangent camera and one hull.
    const localSkiff=grandOrbit?.scale.flightWorld && (!warp?.active || joining) && !film;
    if (grandCruiser) {
      if (localSkiff && !first) {
        // A skiff in orbit shares the prewarmed orbital environment.
        // Mars ground PMREM is generated only for the actual landing.
        const env = this.getCachedEnvMap('orbit');
        if (env) this.scene.environment = env.texture;
      } else if (!first && this.data.reflectiveShip && !this.scene.environment) {
        const env = this.getCachedEnvMap('orbit');
        if (env) this.scene.environment = env.texture;
      }
      if (first || localSkiff) {
        grandCruiser.root.visible = false;
        grandCruiser.trailLine.visible = false;
      } else {
        this._orbitShipEuler.set(pitch, yaw, bank, 'YXZ');
        this._orbitShipQuat.setFromEuler(this._orbitShipEuler).multiply(this._flightFlipY);
        const drive = film && !film.brief ? .4+Math.abs(bank) : throttleNorm;
        grandCruiser.setManualPose(this._orbitShipPos, this._orbitShipQuat, dt, drive + (input.boosting ? 0.85 : 0), !arrival && !film);
        // A sampled world-space line spans hundreds of units at pericentre.
        // Keep the wash at the engines, even when crossing the night side.
        grandCruiser.trailLine.visible = false;
        grandCruiser.setWarpEnvelope(drive > .04 ? drive*.54 : null,this.time);
      }
    }

    stars.position.copy(this._orbitShipPos);
    if (localSkiff) {
      frameOrbitSkiff(this,input,first,ship,grandOrbit);
      if (joining) ship.visible = false;
    } else if (first) {
      this.goal.copy(this._orbitShipPos).addScaledVector(this.direction, 0.9);
      this.goal.y += 1.05;
      this.target.copy(this._orbitShipPos).addScaledVector(this.direction, 60);
      this.target.y += 1.05;
    } else {
      // Match the departure rig's screen-space ship position at full thrust.
      const boost = arrival ? warp.tunnelIntensity : 0;
      const narrow = this.camera.aspect < .8;
      const distance = THREE.MathUtils.lerp(narrow ? 20.5 : 14.2, narrow ? 27.4 : 21.4, boost);
      this.offset.set(0, 3.6 - 2.05 * boost, distance).applyEuler(this.angles);
      this.goal.copy(this._orbitShipPos).add(this.offset);
      this.target.copy(this._orbitShipPos).addScaledVector(this.direction, 32);
      this.target.y += -1.6 + 3.15 * boost;
    }
    if (this.state.shipLens && !first && !localSkiff && !warp?.active && !film) {
      positionShipCamera(this.offset,this.state.shipLens,14.2,yaw);
      this.goal.copy(this._orbitShipPos).add(this.offset);
      this.target.copy(this._orbitShipPos);
    }
    if (film?.brief) {
      const side = 6.2*close*Math.cos(film.u*4.8);
      this.goal.x += side;
      this.goal.y += 2*close;
      this.goal.z += 6*close;
      this.target.x -= side*1.6;
      this.target.y -= 2*close;
    } else if (film) {
      this.goal.copy(film.camWorld);
      this.target.copy(film.lookWorld);
    }
    if (this.data.orbitEnemyMap?.size) {
      // The main atlas orbit is a peaceful observation mode. Encounter sentinels
      // belong to the separate combat module and must never survive a warp into
      // Earth, Moon or Mars observation.
      if (this.data.orbitEnemyLayer) this.data.orbitEnemyLayer.visible = false;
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
    if (this.transfer || !this.scene || !this.frameReady) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return null;
    this.pointer.set(x * 2 - 1, 1 - y * 2);
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    if (this.data.galaxyIndexById) {
      // 优先检测 05 银河系中动态绕银心公转的太阳（sol）与全部 10 大在轨探索星系
      if (this.data.galaxyStructure) {
        const clickPx = (this.pointer.x + 1) * rect.width / 2;
        const clickPy = (1 - this.pointer.y) * rect.height / 2;
        let bestId = null;
        let bestDist = 24;
        const testLocalPos = (id, localPos) => {
          const wp = localPos.clone();
          this.data.galaxyStructure.localToWorld(wp);
          const ndc = wp.project(this.camera);
          if (ndc.z < -1 || ndc.z > 1) return;
          const spx = (ndc.x + 1) * rect.width / 2;
          const spy = (1 - ndc.y) * rect.height / 2;
          const d = Math.hypot(spx - clickPx, spy - clickPy);
          if (d <= bestDist) {
            bestDist = d;
            bestId = id;
          }
        };
        if (this.data.solarOrbitSystem) {
          testLocalPos('sol', this.data.solarOrbitSystem.currentSunPos);
        }
        if (this.data.milkyWayOrbitals) {
          for (const entry of this.data.milkyWayOrbitals.entries) {
            testLocalPos(entry.spec.id, entry.currentPos);
          }
        }
        if (bestId) {
          if (notify) this.callbacks.onMarker?.('galaxy-system', bestId);
          return { type: 'galaxy-system', id: bestId };
        }
      }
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
    this.flypast?.dispose();
    this.flypast=null;
    this.intraWarp?.dispose();
    this.interstellarWarp?.dispose();
    this.takeSystemPreview();
    this.orbitEnvPrograms?.dispose();
    this.orbitEnvPrograms = null;
    this.orbitEnvLinks = null;
    this.discardOrbitPreview();
    this.orbitEnvLayout?.dispose();
    this.orbitEnvLayout = null;
    if (this.skyTask) window.cancelIdleCallback(this.skyTask);
    if (this.orbitEnvTask) {
      if (typeof window !== 'undefined' && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(this.orbitEnvTask);
      } else {
        clearTimeout(this.orbitEnvTask);
      }
      this.orbitEnvTask = null;
    }
    if (this.orbitSkyTicket) disposeTree(this.orbitSkyTicket);
    this.orbitSkyTicket = null;
    if (this.envTargetCache) {
      for (const target of this.envTargetCache.values()) {
        try { target?.dispose?.(); } catch { /* ignore */ }
      }
      this.envTargetCache.clear();
    }
    this.nearbyHorizon?.dispose();
    this.nearbyHorizon=null;
    this.marsHorizonLink?.dispose();
    this.marsHorizonLink=null;
    if (this.preparedMarsPilot) disposeTree(this.preparedMarsPilot);
    this.preparedMarsPilot=null;
    this.preparedEarthOrbit?.dispose();
    this.preparedEarthOrbit=null;
    if (this.nextSolarSky) disposeTree(this.nextSolarSky);
    this.nextSolarSky = null;
    this.solarMaterials?.dispose();
    this.solarMaterials = null;
    if (this.frontier) { this.frontier.dispose(); this.frontier = null; }
    if (this.vfx) { this.vfx.dispose(); this.vfx = null; }
    if (this.data?.fpsViewModel) this.data.fpsViewModel.dispose();
    this.data?.extremeStarFx?.dispose?.({ sceneOwnsTree:true });
    this.data?.routeLandmark?.dispose?.();
    this.data?.landmarks?.dispose();
    this.data?.earthCockpit?.dispose?.();
    this.data?.futureGround?.userData.dispose();
    if (this.scene) disposeTree(this.scene);
    this.flushRetiredMaterials();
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
    if (this.data) this.data.renderScale = 1;
    this.bloomComposer?.setPixelRatio(this.ratio);
    this.applyQualityUniforms();
    this.renderDirty = true;
    this.resize();
  }

  // The projection matrix maps focal-plane distances into CSS pixels, independent of DPR.
  focalUnitsPerPixel() {
    const depth = this.camera.position.distanceTo(this.aim);
    return 2 * depth / (this.camera.projectionMatrix.elements[5] * this.canvas.clientHeight);
  }

  getProjectedOverlays(appState = {}) {
    const labels = [];
    const brackets = [];
    const damagePops = [];
    if (appState.voyage || this.transfer || appState.approach || appState.portrait || !this.camera || !this.canvas) return { labels, brackets, damagePops };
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
      const zoom = appState.observation?.zoom ?? 1;
      const budget = Math.max(3, Math.round((width < 700 ? 5 : 10) * Math.min(1.6, Math.sqrt(zoom))
        * (appState.observationFocused ? .6 : 1)));
      for (const n of nodes) {
        if (placed.length >= budget) break;
        const p = project(...n.pos, fieldObj);
        if (!p || p.x > maxX || p.x < 24) continue;
        if (placed.some((q) => Math.abs(q.x - p.x) < minDx && Math.abs(q.y - p.y) < minDy)) continue;
        placed.push(p);
        const id = n.id === '__core__' ? null : n.id;
        labels.push({
          ...p, id, selected: Boolean(id && id === appState.selectedSystemId),
          label: n.label, kind: n.kind, sub: width >= 700 && p.x + Math.max(minDx, 220) <= width ? n.sub : '',
        });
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
        this.data.galaxyStructure.updateWorldMatrix(true, false);
        const sp = this.data.solarOrbitSystem?.currentSunPos;
        const sunWorld = sp ? sp.clone().applyMatrix4(this.data.galaxyStructure.matrixWorld) : new THREE.Vector3(34, 1.4, 32);
        const selectedId = appState.selectedSystemId;
        const nodes = [
          { id: '__core__', label: '银心 Sgr A*', sub: '黑洞核心', pos: [0, 6, 0], kind: 'core' },
          { id: 'sol', label: '太阳系', sub: '猎户臂 · R₀≈8.15 kpc · 螺旋公转', pos: [sunWorld.x, sunWorld.y + 4.5, sunWorld.z], kind: 'sol' },
        ];
        if (this.data.milkyWayOrbitals) {
          for (const entry of this.data.milkyWayOrbitals.entries) {
            const wp = entry.currentPos.clone().applyMatrix4(this.data.galaxyStructure.matrixWorld);
            nodes.push({
              id: entry.spec.id,
              label: entry.spec.shortName,
              sub: `${entry.spec.arm} · ${entry.spec.rKpc} kpc`,
              pos: [wp.x, wp.y + 3.6, wp.z],
              kind: entry.spec.kind === 'blackhole' ? 'core' : (entry.spec.kind === 'nebula' ? 'nebula' : 'star'),
            });
          }
        }
        nodes.sort((a, b) => {
          if (a.id === b.id) return 0;
          if (a.id === selectedId) return -1;
          if (b.id === selectedId) return 1;
          const priority = id => id === 'sol' ? 0 : id === '__core__' ? 1 : 2;
          return priority(a.id) - priority(b.id);
        });
        placeCollisionFree(nodes, width < 700 ? 100 : 208, 26, null, width - 46);
      } else if (this.scale === 10) {
        placeCollisionFree(
          [...ORION_ARM_LANDMARKS].sort((a,b) => Number(b.id===appState.selectedSystemId)-Number(a.id===appState.selectedSystemId)).map((lm) => ({
            id: lm.id, label: lm.label,
            sub: lm.sub,
            pos: (this.systemAnchor(lm.id) ?? new THREE.Vector3(...lm.pos))
              .add(new THREE.Vector3(0, lm.radius + 3.2, 0)).toArray(),
            kind: lm.kind === 'sol' ? 'sol' : lm.kind === 'nebula' ? 'nebula' : 'star',
          })),
          195,
          28,
          null,
          width - 100,
        );
      } else if (this.scale === 6) {
        const starPriority = new Map([
          ['sol', 0], ['alpha-centauri', 1], ['sirius', 2], ['procyon', 3], ['vega', 4],
          ['altair', 5], ['barnard', 6], ['tau-ceti', 7], ['epsilon-eridani', 8], ['61-cygni', 9],
        ]);
        const starNodes = [...NEARBY_STARS_26LY]
          .sort((a, b) => (starPriority.get(a.id) ?? 99) - (starPriority.get(b.id) ?? 99))
          .map((s) => ({
            id: s.id, label: s.nameZh,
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
      // A foreground planet can be off-centre while its elevated label crosses
      // the selected disk. Reserve the projected disk, not just the name tag.
      const focused = selectedId && ordered[0]?.body.id === selectedId && !appState.selectedMoon ? ordered[0] : null;
      let disk = null;
      if (focused) {
        const pos = focused.object.position;
        const centre = project(pos.x, pos.y, pos.z);
        const radius = focused.body.radius * 1.1;
        const depthSq = this.camera.position.distanceToSquared(pos) - radius * radius;
        if (centre && depthSq > 0) {
          disk = { ...centre, radius: height * this.camera.projectionMatrix.elements[5] * radius / (2 * Math.sqrt(depthSq)) };
        }
      }
      const placed = [];
      const port = this.data.landmarks?.anchors.get('homeport-ring');
      if (port && !selectedId && !appState.selectedMoon && !appState.freeFlight && !appState.cruiserTour) {
        const {x,y,z} = port.position;
        const p = project(x,y+16,z);
        if (p) {
          labels.push({...p,id:port.name,label:'母港巨环 ↗',kind:'homeport'});
          placed.push(p);
        }
      }
      for (const item of ordered) {
        if (!item.object.visible) continue;
        const pos = item.object.position;
        const p = project(pos.x, pos.y + item.body.radius * 1.45 + 1.2, pos.z);
        if (!p) continue;
        const isSel = item.body.id === selectedId;
        if (this.scale === 7 && !focused) {
          // Position the caption outside the projected limb, including rings.
          // Labels near the primary never cover the photosphere or accretion disk.
          const center = project(pos.x, pos.y, pos.z);
          if (!center) continue;
          const px = height * this.camera.projectionMatrix.elements[5] /
            (2 * Math.max(1, this.camera.position.distanceTo(pos)));
          const radius = item.framingRadius * item.spinPivot.scale.x * px;
          p.y = center.y - radius - 24;
          p.x = center.x + 4;
          if (Math.abs(center.x - width/2) < 140 && Math.abs(p.y - height/2) < 64) {
            p.y = center.y < height/2 ? height/2 - 70 : height/2 + 56;
          }
          if (p.y < 66 || p.y > height - 52) continue;
        }
        if (!isSel && disk) {
          const dx = Math.max(0, Math.abs(p.x - disk.x) - 64);
          const dy = Math.max(0, Math.abs(p.y - disk.y) - 18);
          if (dx * dx + dy * dy < disk.radius * disk.radius) continue;
        }
        const separation = this.scale===7 ? 132 : 76;
        if (!isSel && placed.some((q) => Math.abs(q.x - p.x) < separation && Math.abs(q.y - p.y) < 22)) continue;
        placed.push(p);
        labels.push({
          ...p,
          id: item.body.id,
          label: zhNames[item.body.id] ?? item.body.name ?? item.body.id,
          selected: isSel,
          kind: 'planet',
        });
      }
    } else if (this.view === 'orbit') {
      const px = appState.player?.x ?? 0;
      const py = appState.player?.orbitY ?? 0;
      const pz = appState.player?.z ?? 0;
      if (this.data.orbitEnemyMap?.size) {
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
      // 近轨 3D 奇观观测信标空间指示（跃迁期间隐藏，抵达后显示实时距离与按 Q 光谱扫描提示）
      const go = this.data.grandOrbit;
      if (go?.wonderBeacon && go?.wonderSpec && !appState.atlasWarpFrame?.active) {
        if (!this._wonderBeaconPos) this._wonderBeaconPos = new THREE.Vector3();
        const wp = go.getWonderBeaconWorldPos(this._wonderBeaconPos);
        if (wp) {
          const p = project(wp.x, wp.y + 15, wp.z);
          if (p) {
            const dist = Math.hypot(wp.x - px, wp.y - py, wp.z - pz);
            const wState = appState.orbitWonderStatus ?? {};
            const subText = wState.discovered
              ? '已归档奇观'
              : (wState.scanning
                ? `光谱锁定 ${Math.round((wState.scanProgress || 0) * 100)}%`
                : `距 ${Math.round(dist)}u · 按 Q 扫描`);
            labels.push({
              ...p,
              id: null,
              label: `✦ ${go.wonderSpec.name}`,
              sub: subText,
              selected: Boolean(wState.scanning || !wState.discovered),
              kind: 'wonder',
            });
          }
        }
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

  getOrbitWonderTelemetry() {
    if (this.view !== 'orbit') return null;
    const go = this.data?.grandOrbit;
    if (!go?.wonderBeacon || !go?.wonderSpec) return null;
    if (!this._wonderBeaconPos) this._wonderBeaconPos = new THREE.Vector3();
    const wp = go.getWonderBeaconWorldPos(this._wonderBeaconPos);
    if (!wp) return null;
    const shipPos = this._orbitShipPos;
    const distance = shipPos ? wp.distanceTo(shipPos) : wp.length();
    return {
      wonder: go.wonderSpec,
      distance,
      phenomenon: go.phenomenon ?? null,
      nebulaBand: go.getNebulaBand?.() ?? 0,
    };
  }

  setOrbitNebulaBand(band) {
    if (this.view !== 'orbit') return 0;
    const next = this.data?.grandOrbit?.setNebulaBand?.(band) ?? 0;
    this.renderDirty = true;
    return next;
  }

  setOrbitWonderBeaconState(opts) {
    if (this.view !== 'orbit') return;
    this.data?.grandOrbit?.setWonderBeaconState?.(opts);
  }

  getSurfaceObstacles() {
    if (this.view !== 'surface') return null;
    return this.state.player?.flying ? (this.data.surfaceObstaclesFlying ?? null) : (this.data.surfaceObstaclesDocked ?? null);
  }

  getLunarLink() {
    return this.view === 'surface' ? this.data.lunarLink : null;
  }

  getSurfaceStationInfo() {
    if (this.view !== 'surface' || !this.data.colonyBase) return null;
    const ud = this.data.colonyBase.userData ?? {};
    return {
      archetype: ud.archetype ?? 'biosphere',
      stationAnchor: ud.stationAnchor ?? null,
      wingAnchor: ud.wingAnchor ?? null,
      wildlifeCount: this.data.wildlife?.entities?.length ?? 0,
      wildlifeKinds: this.data.wildlife?.entities?.map((e) => e.kind) ?? [],
    };
  }

  getFutureGroundInfo() {
    if (this.view !== 'surface') return null;
    return this.data?.futureGround?.userData?.futureGround ?? null;
  }

  getDiagnostics() {
    return {
      solarMaterialsPending: this.solarMaterials?.remaining ?? 0,
      ...this.diagnostics, sceneRevision: this.sceneRevision, resizeRevision: this.resizeRevision,
      frameReady: this.frameReady, scale: this.scale
    };
  }
}



