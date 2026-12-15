// The report counts route IDs, not art completions. No network, writes or UI boot.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createDestinations } from '../src/atlas-destinations.js';
import { flybyFor } from '../src/atlas-flybys.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { STAR_SYSTEMS_CATALOG as atlas } from '../src/data/star-systems-catalog.js';
import { COSMIC_WONDERS_CATALOG as wonders } from '../src/data/cosmic-wonders-catalog.js';
import { SOLAR_J2000_EPOCH, COSMIC_WEB_LANDMARKS, SUPERGALACTIC_CLUSTERS, LOCAL_GROUP_GALAXIES } from '../src/data/observational-catalog.js';
import { STAR_SYSTEMS as sectors } from '../src/explore/explore-systems-catalog.js';
import { LMC_TELESCOPE_PROFILE } from '../src/explore/lmc-telescope.js';
import { buildIntraSystemWarpTargets, buildInterstellarWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { resolveOuterSurface } from '../src/scene/outer-worlds.js';
import { resolveWorldSurface } from '../src/scene/exoplanet-surfaces.js';
import { buildStarCatalog, generateStarSystem } from '../src/procedural-catalog.js';

const seed = process.argv.find(s => s.startsWith('--seed='))?.slice(7) ?? 'ATLAS-7';
const stars = buildStarCatalog(seed);
const destinations = createDestinations(stars);
const warps = atlas.flatMap(s => buildIntraSystemWarpTargets(s, SOLAR_BODIES));
const deep = sectors.flatMap(s => s.wonders.map(w => ({ ...w, sector: s.id })));
// Telescope objects live inside a private Three.js method. Read its literal
// identifiers only; fail closed if the data moves or syntax changes.
const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
const source = scene.match(/#setupDeepUniverse\(\)\s*\{\s*const specs\s*=\s*\[([\s\S]*?)\];/)?.[1];
assert.ok(source, 'Review telescope source after scene changes');
const telescope = [...source.matchAll(/id:\s*['"](obs-[\w-]+)['"][\s\S]*?shaderKind:\s*(\d+|LMC_TELESCOPE_PROFILE)/g)]
  .map(([, id, shader]) => ({ id, shader:shader === 'LMC_TELESCOPE_PROFILE' ? LMC_TELESCOPE_PROFILE : Number(shader) }));
assert.ok(telescope.length && telescope.length === source.match(/\bid\s*:/g)?.length, 'Missing telescope IDs');
function tally(rows, key) {
  return rows.reduce((out, row) => { const k = key(row); out[k] = (out[k] ?? 0) + 1; return out; }, {});
}
function unique(rows, key) {
  const ids = new Set(rows.map(key));
  assert.equal(ids.size, rows.length, 'Duplicate ID; review catalogue identity before counting');
  return ids;
}
const warpIds = unique(warps, w => w.id);
const deepIds = unique(deep, d => d.id);
const scopeIds = unique(telescope, t => t.id);
unique(wonders, w => w.id);
unique(destinations, d => d.key);

// Identity links, not style inheritance. Never join on a translated label,
// colour or nearest parent alone. Separate branches can depict the same target.
const aliases = new Map([
  ...[...'bdefgh'].map(letter => ['tr1-' + letter, 'trappist-1' + letter]),
  ['tr1-star','trappist-1-star'], ['car-lava','carina-b'], ['car-star','carina-star'],
  ['bh-core','gargantua-star'], ['bh-ice','gargantua-miller'], ['bin-stars','cygnus-binary-star'],
  ['dys-ring','dyson-horizon-star'], ['vela-ns','vela-pulsar-star'], ['obs-m1','crab-nebula-star'],
]);
for (const [alias,id] of aliases) {
  assert.ok(warpIds.has(id) && (deepIds.has(alias) || scopeIds.has(alias)), 'Stale alias ' + alias);
}
const rows = new Map();
function register(id, route, category, style) {
  const key = aliases.get(id) ?? id;
  if (!rows.has(key)) rows.set(key, { id: key, category, views: [], observations: [] });
  const item = rows.get(key);
  assert.equal(item.category, category, 'Conflicting target type for ' + key);
  item.views.push({route, id, style});
  return item;
}
const built = new Set(['dyson-horizon-star', 'elysian-sanctum-star']);
const bespokeMoons = new Set(['moon','io','europa','ganymede','callisto','enceladus','tethys','titan','iapetus','mimas','triton']);
function atlasStyle(w) {
  if (w.isStar) return w.phenomenon ? 'phenomenon:' + w.phenomenon : 'shared:stellar';
  if (w.isMoon && bespokeMoons.has(w.id)) return 'local:' + w.id;
  if (w.systemId === 'sol' && !w.isMoon) return 'solar:' + w.id;
  const climate = resolveWorldSurface(w.body) ?? resolveOuterSurface(w.body);
  return climate ? 'shared:' + climate.type : 'fallback:' + (w.isMoon ? 'moon' : 'planet');
}
for (const w of warps) {
  const row = register(w.id, 'atlas-orbit', built.has(w.id) ? 'built' : 'natural', atlasStyle(w));
  row.atlasSystem = w.systemId;
  if (Object.hasOwn(SOLAR_J2000_EPOCH, w.id)) row.reference = 'JPL J2000 orbital elements only';
  if (w.id === 'tethys') row.reference = 'Cassini/JPL PIA10582: Odysseus basin and inner crown diameters';
  if (w.id === 'callisto') row.reference = 'JPL radius + Galileo/Voyager Valhalla morphology';
}
for (const w of wonders) {
  const row = rows.get(w.targetId);
  assert.ok(row && row.atlasSystem === w.systemId, 'Unknown wonder target ' + w.id);
  const flyby = flybyFor(w.systemId, w.targetId);
  if (flyby) row.flyby = flyby.id;
  row.observations.push({ id:w.id, choices:w.choices?.length ?? 0, sourceTag:w.sourceTag });
}
for (const d of deep) {
  const category = d.isStation || d.isElysanthem || d.isGate || d.id === 'dys-ring' ? 'built'
    : d.planetType === 'ecumenopolis' ? 'mixed' : 'natural';
  const style = d.planetType ? 'shared:' + d.planetType : d.isAsteroidBelt ? 'shared:belt' :
    d.isComet ? 'shared:comet' : d.isPulsar ? 'phenomenon:pulsar' : d.isStarAnchor ? 'anchor:stellar'
      : d.id === 'bh-core' ? 'phenomenon:black-hole' : category === 'built' ? 'facility' : 'unreviewed';
  const row = register(d.id, 'deep-approach', category, style);
  row.deepSector = d.sector;
  row.encounterConfigured = Boolean(d.encounter);
}
const shaderUses = tally(telescope, t => t.shader);
for (const t of telescope) {
  const row = register(t.id, 'telescope', 'natural', (shaderUses[t.shader] > 1 ? 'shared:' : 'single-use:') + 'scope-' + t.shader);
  if (t.id === 'obs-lmc') row.reference = 'ESA Gaia stellar density + NASA Roman bar morphology';
}

const byId = new Map([...warps.map(w => [w.id,w]), ...deep.map(d => [d.id,d])]);
function reviewMode(row) {
  const w = byId.get(row.id), body = w?.body ?? w;
  if (row.category !== 'natural') return 'facility-review';
  if (!body || w.isStar || w.isStarAnchor || w.isDysonAnchor || w.isPulsar || w.isComet || w.isAsteroidBelt ||
      row.id === 'sirius-b-dwarf') return 'remote';
  if (['gas-giant','ice-giant'].includes(body.kind) || ['gas','iceGiant'].includes(body.planetType)) return 'orbital-or-aerial';
  const riskyClimate = ['lava','toxic','ocean','eyeball'];
  if (body.landable === false || riskyClimate.includes(body.planetType) ||
      riskyClimate.includes(resolveWorldSurface(body)?.type) || riskyClimate.includes(resolveOuterSurface(body)?.type) ||
      ['venus','io'].includes(row.id)) return 'probe-first';
  if (w.systemId === 'sol' && (w.isMoon || body.kind === 'terrestrial')) return 'surface-review';
  return 'verify-environment'; // unknown is not permission to land or spawn life
}
// Invalidate the previously captured component evidence when its source
// changes. An unchanged fingerprint is NOT a new render or a gameplay test.
const code = readFileSync(new URL('../src/scene.js', import.meta.url), 'utf8').replaceAll('\r\n','\n');
const satellite = code.slice(code.indexOf('function satelliteMesh('), code.indexOf('function craft('));
const shader = readFileSync(new URL('../src/scene/callisto-surface.js', import.meta.url), 'utf8').replaceAll('\r\n','\n');
assert.ok(satellite.includes("body.id === 'callisto'") && satellite.includes('callistoSurface(p,iceColor,h0)'));
assert.ok(shader.includes('void callistoSurface(') && code.includes("from './scene/callisto-surface.js'"));
const componentHash = createHash('sha256')
  .update(code.slice(code.indexOf('const reliefNormalGLSL'), code.indexOf('function planetMesh(')))
  .update(satellite).update(shader).digest('hex');
const captured = componentHash === '4f72524974be2c475e38d2d44f977e885552ab38d0fdab4e16a91269a5974ee0';
const lmcModule = readFileSync(new URL('../src/explore/lmc-telescope.js', import.meta.url), 'utf8').replaceAll('\r\n','\n');
const lmcFixture = scene.match(/#setupDeepUniverse\(\)\s*\{([\s\S]*?)^  \}\s*\n\s*\/\/ 竖屏退远/m)?.[1];
assert.ok(lmcFixture?.includes('createLmcTelescopeMaterial(vertexShader)'));
const lmcHash = createHash('sha256').update(lmcFixture.replaceAll('\r\n','\n')).update(lmcModule).digest('hex');
const lmcCaptured = lmcHash === '6645b58e1b350ae584f96f20aa84ac495c3c0fa789512d07cd37b5012f9c68a3';
const authored = [...rows.values()];
for (const r of authored) {
  r.reviewMode = reviewMode(r);
  const w = byId.get(r.id), b = w?.body ?? w;
  r.provenance = r.category !== 'natural' ? 'fictional-infrastructure'
    : w?.systemId === 'sol' ? 'solar-target/simulated-appearance'
    : r.views.some(v => v.route === 'telescope') ? 'named-observation/simulated-appearance'
    : r.observations.some(o => o.sourceTag?.includes('真实')) ? 'catalogue-claim/review-needed'
    : 'illustrative-or-unverified';
  r.modelInputs = {
    class: b?.planetType ?? b?.phenomenon ?? (w?.isMoon ? 'moon' : b?.kind) ?? 'unknown',
    temperatureC: b?.temperatureC ?? null, gravityG: b?.gravityG ?? null,
    atmosphere: b?.atmosphere ?? null, landable: b?.landable ?? null,
  };
  r.artEvidence = ((r.id === 'callisto' && captured) || (r.id === 'obs-lmc' && lmcCaptured)) ? 'matched-WebGL-component'
    : r.views.some(v => /^(local|phenomenon|solar):/.test(v.style)) ? 'specific-code-not-acceptance'
    : r.views.some(v => v.style.startsWith('shared:')) ? 'shared-path-not-acceptance' : 'unreviewed';
}
// Anchor-only records and generated star systems are separate populations, not
// additional hand-built, flyable worlds. Generate descendants only on request.
const sample = { seed, stars: stars.length };
if (process.argv.includes('--generate')) {
  sample.planets = 0; sample.moons = 0;
  for (const star of stars) {
    const system = generateStarSystem(seed, star);
    sample.planets += system.planets.length;
    for (const p of system.planets) sample.moons += p.moons?.length ?? 0;
  }
}
const summary = {
  searchEntries: destinations.length, entryGroups: tally(destinations, d => d.key.split(':')[0]),
  scaleAnchorsOnly: { web:COSMIC_WEB_LANDMARKS.length, cluster:Object.keys(SUPERGALACTIC_CLUSTERS).length,
    localGroup:Object.keys(LOCAL_GROUP_GALAXIES).length },
  generated: sample,
  atlas: { systems:buildInterstellarWarpTargets(atlas).length, warpTargets:warps.length,
    slotTypes:tally(warps,w => w.isStar ? 'primary' : w.isMoon ? 'moon' : 'planet'),
    wonders:wonders.length, wonderTargets:authored.filter(r => r.observations.length).length,
    choiceTargets:authored.filter(r => r.observations.some(o => o.choices > 0)).length,
    flybyLinks:authored.filter(r => r.flyby).length },
  deep: { systems:sectors.length, approachEntries:deep.length, physicalWorldMeshes:deep.filter(d => d.planetType).length,
    encounters:deep.filter(d => d.encounter).length },
  telescope:{ targets:telescope.length, distinctShaderKinds:Object.keys(shaderUses).length },
  aliasLinks:aliases.size, distinctRouteIdentities:authored.length, identityClass:tally(authored,r => r.category),
  naturalArtEvidence:tally(authored.filter(r => r.category === 'natural'),r => r.artEvidence),
  evidenceModel:tally(authored,r => r.provenance), linkedReferences:authored.filter(r => r.reference).length, reviewModes:tally(authored,r => r.reviewMode),
};
assert.equal(authored.length + aliases.size, warps.length + deep.length + telescope.length);
assert.ok(rows.get('crab-nebula-star')?.views.some(v => v.id === 'obs-m1'));
assert.notEqual(telescope.find(t=>t.id==='obs-lmc')?.shader, telescope.find(t=>t.id==='obs-m1')?.shader);
assert.ok(rows.get('callisto')?.views.some(v => v.style === 'local:callisto'));
assert.ok(rows.get('sirius-b-dwarf')?.observations.length >= 2);
for (const id of ['saturn','uranus','neptune','jupiter']) assert.equal(rows.get(id)?.reviewMode, 'orbital-or-aerial');
console.log(JSON.stringify(process.argv.includes('--rows') ? {summary, authored} : summary, null, 2));
