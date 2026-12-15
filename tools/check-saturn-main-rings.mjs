import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSaturnRingSystem } from '../src/scene/celestial-showcase.js';
import { SATURN_EQUATORIAL_RADIUS_KM as R, SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO,
  isMainSaturn, saturnOpticalDepth, sampleMainSaturnRingRadius } from '../src/scene/saturn-main-rings.js';

const depth = km => saturnOpticalDepth(km / R);
const d = depth(71500), c = depth(84500), b = depth(105000), cassini = depth(119700);
const a = depth(130600), f = depth(140200);
assert(d < cassini && cassini < c && c < a && a < b);
assert(d > 0 && f > .20);
assert(depth(133410) < a * .05 && depth(136487) < a * .08);
assert(depth(130000) > .4 && depth(138500) === 0 && depth(60000) === 0);
for (let i = 55000; i < 145500; i += 3) assert(Number.isFinite(depth(i)) && depth(i) >= 0 && depth(i) < 1.6);
assert(isMainSaturn({ id:'saturn' }) && isMainSaturn({ id:'saturn',systemId:'sol' }));
for (const body of [null, {id:'saturn',procedural:true}, {id:'saturn',systemId:'fictional'}, {id:'uranus'}]) assert(!isMainSaturn(body));
let seed=721;
const rand=() => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
for (let i=0;i<720;i++){
 const p = sampleMainSaturnRingRadius(rand, 85)/85;
 assert(p >= SATURN_RING_INNER_RATIO && p <= SATURN_RING_OUTER_RATIO && saturnOpticalDepth(p) >= .08);
}
const real=createSaturnRingSystem({saturnOptics:true,planetRadius:85,particleCount:16});
const legacy=createSaturnRingSystem({innerRadius:56,outerRadius:99,planetRadius:40,particleCount:16});
const material=x=>x.group.getObjectByName('SaturnRingDisk').material;
assert.equal(material(real).defines.SATURN_MAIN_RINGS,1);
assert.equal(material(real).uniforms.uInnerRadius.value,85*SATURN_RING_INNER_RATIO);
assert.equal(material(real).uniforms.uOuterRadius.value,85*SATURN_RING_OUTER_RATIO);
assert.equal(material(legacy).defines.SATURN_MAIN_RINGS,undefined);
assert.equal(material(legacy).uniforms.uInnerRadius.value,56);
assert.equal(material(legacy).uniforms.uOuterRadius.value,99);
const backdrop=readFileSync(new URL('../src/scene.js',import.meta.url),'utf8');
const orbit=readFileSync(new URL('../src/scene/grand-orbit.js',import.meta.url),'utf8');
assert(backdrop.includes('saturnOptics: isMainSaturn(body)') && backdrop.includes('saturnOpticalDepth(rho, ringFilterWidth)'));
assert(orbit.includes('saturnOptics: isMainSaturn(body)') && orbit.includes('saturnOptics: isMainSaturn(parentBody)'));
real.dispose();legacy.dispose();
console.log(JSON.stringify({status:'PASS',bands:{d,c,b,cassini,a,f},radialSamples:30167,particleSamples:720,exoplanetGuard:true}));
