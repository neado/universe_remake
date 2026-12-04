import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const started = performance.now();
const moduleUrl = new URL('./procedural-catalog.js', import.meta.url);
const modulePath = fileURLToPath(moduleUrl);
const outputPath = process.env.PROBE_OUTPUT || '';
const { buildStarCatalog, generateStarSystem, generatePlanet, RESOURCE_KEYS, PROVENANCE } = await import(moduleUrl.href);
const seed = 'ATLAS-7';
const catalog = buildStarCatalog(seed, 6200);
const repeated = buildStarCatalog(seed, 6200);
const requiredStar = ['id','name','x','y','z','color','size','starType','spectralClass','region'];
const finiteStars = catalog.every(star => Number.isFinite(star.x) && Number.isFinite(star.y) && Number.isFinite(star.z) && Number.isFinite(star.color) && Number.isFinite(star.size));
const starBounds = catalog.every(star => Math.abs(star.x) <= 1.05 && Math.abs(star.y) <= 0.08 && Math.abs(star.z) <= 1.05);
const starSchema = catalog.every(star => requiredStar.every(key => Object.hasOwn(star, key)) && star.provenance === PROVENANCE);
const uniqueIds = new Set(catalog.map(star => star.id)).size === catalog.length;
const deterministicCatalog = JSON.stringify(catalog) === JSON.stringify(repeated);
const sampleIndexes = [0, 17, 1199, 3099, 6199];
const systems = sampleIndexes.map(index => {
  const star = catalog[index];
  const a = generateStarSystem(seed, star);
  const b = generateStarSystem(seed, star);
  return { star, system: a, deterministic: JSON.stringify(a) === JSON.stringify(b) };
});
const systemCountRange = systems.every(({system}) => system.planets.length >= 4 && system.planets.length <= 9 && system.planetCount === system.planets.length);
const systemStarSchema = systems.every(({system}) => system.star.starType && system.star.spectralClass && system.star.region && Number.isFinite(system.star.hazard));
const planetRanges = systems.every(({star, system}) => system.planets.every((planet, index) => {
  const temp = planet.tempC;
  const validResources = RESOURCE_KEYS.length === 6 && RESOURCE_KEYS.every(key => Number.isFinite(planet.resources[key]) && planet.resources[key] >= 0 && planet.resources[key] <= 100);
  const validPOIs = Array.isArray(planet.pois) && planet.pois.length <= 6 && planet.pois.every(poi => Number.isFinite(poi.x) && Number.isFinite(poi.z));
  const validLife = Array.isArray(planet.flora) && Array.isArray(planet.fauna)
    && planet.flora.length <= 4 && planet.fauna.length <= 4
    && planet.flora.every(item => item.id && item.name && item.discovered === false)
    && planet.fauna.every(item => item.id && item.name && item.discovered === false);
  const stablePlanet = generatePlanet(seed, star.id, index, star.name);
  return Number.isFinite(temp) && temp >= -250 && temp <= 120
    && Number.isFinite(planet.gravity) && planet.gravity > 0 && planet.gravity <= 5
    && Number.isFinite(planet.atmosphere.density) && planet.atmosphere.density >= 0 && planet.atmosphere.density <= 3
    && Number.isFinite(planet.atmosphere.pressureKPa) && planet.atmosphere.pressureKPa >= 0
    && Number.isFinite(planet.water.surfaceCoverage) && planet.water.surfaceCoverage >= 0 && planet.water.surfaceCoverage <= 1
    && validResources && validPOIs && validLife
    && planet.provenance === PROVENANCE && planet.landable === (planet.kind === 'terrestrial')
    && JSON.stringify(planet) === JSON.stringify(stablePlanet);
}));
const deterministicSystems = systems.every(item => item.deterministic);
const moonDiversity = Array.from({ length: 256 }, (_, index) => generatePlanet(seed, 'moon-diversity-star', index, 'Moon Diversity'));
const allSamplePlanets = [...systems.flatMap(item => item.system.planets), ...moonDiversity];
const allMoons = allSamplePlanets.flatMap(planet => planet.moons ?? []);
const moonSchema = allSamplePlanets.every(planet => Array.isArray(planet.moons)
  && planet.moons.every((moon, index) => moon.id === `${planet.id}:moon:${index + 1}`
    && Boolean(moon.name)
    && Number.isFinite(moon.color)
    && Number.isFinite(moon.radius) && moon.radius > 0 && moon.radius <= 0.48
    && Number.isFinite(moon.phase) && moon.phase >= 0 && moon.phase < Math.PI * 2
    && moon.provenance === PROVENANCE));
const moonIdsUnique = new Set(allMoons.map(moon => moon.id)).size === allMoons.length;
const giantMoonsPresent = allSamplePlanets.every(planet => !['gas-giant', 'ice-giant'].includes(planet.kind) || planet.moons.length > 0);
const terrestrialMoonDistribution = moonDiversity.some(planet => planet.kind === 'terrestrial' && planet.moons.length > 0)
  && moonDiversity.some(planet => planet.kind === 'terrestrial' && planet.moons.length === 0);
const stableMoonGeneration = allSamplePlanets.every(planet => JSON.stringify(planet.moons)
  === JSON.stringify(generatePlanet(seed, planet.starId, planet.index).moons));
const checks = {
  catalogHas6200: catalog.length === 6200,
  uniqueStableIds: uniqueIds,
  requiredStableStarSchema: starSchema,
  finiteStarValues: finiteStars,
  normalizedStarBounds: starBounds,
  deterministicCatalog,
  systemSampleDeterministic: deterministicSystems,
  systemStarMetadataPresent: systemStarSchema,
  generatedPlanetCount4to9: systemCountRange,
  generatedPlanetRangesAndDiscoveries: planetRanges,
  generatedMoonSchemaAndFiniteValues: moonSchema,
  generatedMoonIdsUnique: moonIdsUnique,
  giantPlanetMoonsPresent: giantMoonsPresent,
  terrestrialMoonPresenceVaries: terrestrialMoonDistribution,
  moonGenerationDeterministic: stableMoonGeneration
};
const sourceHash = createHash('sha256').update(await readFile(modulePath)).digest('hex').toUpperCase();
const result = {
  taskId: 'univee-remake-20261119-luna-procedural-catalog',
  status: Object.values(checks).every(Boolean) ? 'PASS_LOCAL_ONLY' : 'FAIL',
  implementationStatus: 'PASS_LOCAL_ONLY',
  integrationStatus: 'PENDING',
  verificationStatus: Object.values(checks).every(Boolean) ? 'PASS_LOCAL_ONLY' : 'FAIL',
  seed,
  catalogCount: catalog.length,
  systemSampleCount: systems.length,
  planetsSampled: systems.reduce((sum, entry) => sum + entry.system.planets.length, 0),
  planetsInMoonProbe: allSamplePlanets.length,
  moonsInMoonProbe: allMoons.length,
  resourceKeys: RESOURCE_KEYS,
  sourceSha256: sourceHash,
  elapsedMs: Number((performance.now() - started).toFixed(3)),
  checks,
  overall: Object.values(checks).every(Boolean) ? 'PASS_LOCAL_ONLY' : 'FAIL',
  note: 'Fresh deterministic catalog data module; no integration, npm/build or browser work performed.'
};
if (outputPath) {
  try {
    await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
  } catch (err) {
    process.stderr.write(`[probe] skipped writing ${outputPath}: ${err.message}\n`);
  }
}
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
if (result.overall !== 'PASS_LOCAL_ONLY') process.exitCode = 1;
