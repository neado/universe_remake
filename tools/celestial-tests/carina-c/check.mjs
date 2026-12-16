import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';
import { isCarinaCOrbit, CARINA_C_BOUNDARY, CARINA_C_SOURCES } from '../../../src/celestial-observers/carina-c/index.js';
import { buildCarinaCMap, cutCarinaC, MODES, sampleCarinaC, rasterCarinaC } from '../../../src/celestial-observers/carina-c/model.js';

const carina = STAR_SYSTEMS_CATALOG.find(system=>system.id==='carina');
const target = carina.planets.find(planet=>planet.id==='carina-c');
assert(target.landable);
assert.equal(target.moons[0].id,'carc-i');
assert(isCarinaCOrbit(carina.id,target.id));
for (const falseId of ['carina-star','car-star','car-lava','car-desert','carina-b','carina-d','carc-i','car-desert-far','generated-4'])
  assert(!isCarinaCOrbit('carina',falseId),falseId);
for (const falseSystem of ['carina-pillars','procedural',null,'sol'])
  assert(!isCarinaCOrbit(falseSystem,'carina-c'));
assert.match(CARINA_C_BOUNDARY,/虚构.*程序示意.*并非实测/);
assert.match(CARINA_C_SOURCES.hrsc,/esa\.int/);
assert.match(CARINA_C_SOURCES.mola,/science\.nasa\.gov/);

const a=cutCarinaC(24),b=cutCarinaC(63);
assert(a.canyon.z<.32 && a.sand.sand===0);
assert(b.canyon.z<.32 && b.sand.sand>.95 && b.sand.z>.69);
assert(b.sand.z-b.canyon.z>.45);
assert(b.canyon.reflectance-b.sand.reflectance>.18);
assert.notDeepEqual(a.vertices,b.vertices);
assert.deepEqual(b.vertices,cutCarinaC(63).vertices);
assert.deepEqual(b.sand,sampleCarinaC(b.sandX,b.y));

const map=buildCarinaCMap(620,252), j=Math.round(b.y*(map.height-1));
const cell=x=>j*map.width+Math.round(x*(map.width-1));
const left=cell(b.centre-.07), right=cell(b.centre+.07), sand=cell(b.sandX);
assert(map.east[left]>map.west[left]+.1);
assert(map.west[right]>map.east[right]+.55);
assert(map.z[sand]>.69 && map.albedo[sand]<.5);
const photos=MODES.map(([mode])=>createHash('sha256').update(rasterCarinaC(map,mode)).digest('hex'));
assert.equal(new Set(photos).size,5);
assert(cutCarinaC(5).vertices.every(z=>Number.isFinite(z)&&z>=0&&z<=1));
assert(cutCarinaC(95).vertices.every(z=>Number.isFinite(z)&&z>=0&&z<=1));

const main = readFileSync(new URL('../../../src/main.js',import.meta.url),'utf8');
assert.match(main,/syncCarinaCObservation\(app, observationPrimary \? state\.systemSpec\?\.id : null, observationPrimary \? state\.orbitBody\?\.id : null/);
console.log('PASS Carina c: exact fictional route, independent sand/height, matched transect, geometric shade reversal and five unique layers');
