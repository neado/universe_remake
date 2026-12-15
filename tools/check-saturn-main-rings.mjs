import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { AtlasScene, SOLAR_UNITS_PER_AU } from '../src/scene.js';
import { AU_KM, SOLAR_BODIES } from '../src/world-data.js';
import { createSaturnRingSystem, createJupiterAtmosphereMaterial } from '../src/scene/celestial-showcase.js';
import { createNeptuneAtmosphereMaterial } from '../src/scene/ice-giants-and-moons.js';
import { rings as spotlightRings } from '../src/scene/light-chase-rings.js';
import { SATURN_EQUATORIAL_RADIUS_KM as R, SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO,
  SATURN_MAIN_BANDS_KM, SATURN_MAIN_GAPS_KM, saturnBandCoverage, saturnBandGLSL,
  isMainSaturn, saturnOpticalDepth, sampleMainSaturnRingRadius } from '../src/scene/saturn-main-rings.js';

const depth = km => saturnOpticalDepth(km / R);
const d = depth(71500), c = depth(84500), b = depth(105000), cassini = depth(119700);
const a = depth(130600), f = depth(140200);
assert(d < cassini && cassini < c && c < a && a < b);
assert(d > 0 && f > .20);
assert(depth(133410) < a * .05 && depth(136487) < a * .08);
assert(depth(130000) > .4 && depth(138500) === 0 && depth(60000) === 0);
// A subpixel feature's peak should fade, not its integrated radial weight.
// Exercise actual ring and gap widths both above and below the pixel size.
const features = [
  ...SATURN_MAIN_BANDS_KM.map(([name, lo, hi, , edge]) => [name, lo, hi, edge]),
  ...SATURN_MAIN_GAPS_KM.map(([name, mid, width]) => [name, mid-width/2, mid+width/2, width*.15]),
];
const pixelSizes = [25, 75, 150, 300, 600, 1200, 2400, 4800];
for (const [name, lo, hi, edge] of features) {
  let prevPeak = 1;
  for (const pixelKm of pixelSizes) {
    const w = Math.max(edge, pixelKm * .55), mid = (lo + hi) * .5;
    const peak = saturnBandCoverage(mid, lo, hi, w);
    assert(peak > 0 && peak <= prevPeak + 1e-10, name + ' peak should not rise with blur');
    if (hi - lo < w) assert(peak < .7, name + ' should not turn into a solid pixel');
    prevPeak = peak;
    const n = 4096, step = (hi - lo + 2*w) / n;
    let area = 0;
    for (let i=0; i<n; ++i) {
      const p = saturnBandCoverage(lo - w + (i + .5)*step, lo, hi, w);
      assert(p >= 0 && p <= 1);
      area += p * step;
    }
    assert(Math.abs(area / (hi - lo) - 1) < 1e-6, name + ' filtered width at ' + pixelKm);
  }
}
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
assert(material(real).fragmentShader.includes(saturnBandGLSL));
assert(spotlightRings.includes(saturnBandGLSL));
assert(!material(legacy).fragmentShader.includes(saturnBandGLSL));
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
console.log(JSON.stringify({status:'PASS',bands:{d,c,b,cassini,a,f},filteredProfiles:features.length*pixelSizes.length,
  radialSamples:30167,particleSamples:720,exoplanetGuard:true}));

// Exercise the real solar update and actual Saturn ring controller with a
// deterministic focus/scale + orbit mode switch. No scene-wide matrix pass
// may hide the stale frame between updateSolar() and the renderer.
const pos = new THREE.Vector3(11, 0, -55);
const beforePos = pos.clone().setLength(121);
const phase = Math.atan2(pos.z, pos.x);
const realRadiusKm = 1.804 * 69911 / 5.6; // fixture: compact view has exactly 0.4 scale
const Saturn = { ...SOLAR_BODIES.find(b => b.id === 'saturn'), orbit: 121,
  semiMajorAxisKm: pos.length() * AU_KM / SOLAR_UNITS_PER_AU, realRadiusKm };
const starSystem = new THREE.Group();
const normal = new THREE.Vector3(0,1,0).applyAxisAngle(new THREE.Vector3(0,0,1),.38);
const cleanup = [];
const hasSameVec = (actual, expected) => assert(actual.distanceTo(expected) < 1e-9,
  `expected ${expected.toArray()}, got ${actual.toArray()}`);
const item = body => {
  const object = new THREE.Group();
  const spinPivot = new THREE.Group();
  const model = new THREE.Group();
  const marker = new THREE.Group();
  spinPivot.rotation.z = .38;
  object.position.copy(beforePos);
  model.material = {uniforms:{uLight:{value:new THREE.Vector3()},uWeatherTime:{value:0}}};
  spinPivot.add(model);object.add(spinPivot,marker);starSystem.add(object);
  return {body,object,spinPivot,model,marker,phase,framingRadius:11,orbitLine:new THREE.Group()};
};
const sat=item(Saturn);
const jup=item(SOLAR_BODIES.find(b => b.id==='jupiter'));
const nep=item(SOLAR_BODIES.find(b => b.id==='neptune'));
const gen=item({ ...Saturn, id:'ringed-fixture', systemId:'fixture', procedural:true });
const ringRows=[sat,gen].map((it,idx) => {
  const authored = createSaturnRingSystem({saturnOptics:idx===0, planetRadius:4.51, particleCount:16});
  it.model.userData.saturnRingShowcase=authored;it.spinPivot.add(authored.group);
  cleanup.push(authored.dispose);
  return ['SaturnRingDisk','SaturnRingParticlesLOD'].map(name=>authored.group.getObjectByName(name).material.uniforms);
});
const jfx=createJupiterAtmosphereMaterial();
const nfx=createNeptuneAtmosphereMaterial();
cleanup.push(jfx.dispose,nfx.dispose);
jup.model.userData.jupiterShowcase=jfx;
nep.model.userData.iceGiantShowcase=nfx;
const counts = new Map();
for (const it of [sat,jup,nep,gen]) {
  const old = it.spinPivot.updateWorldMatrix;
  it.spinPivot.updateWorldMatrix=function(ancestors, children) {
    assert(ancestors && !children,'clip update must not force the whole subtree');
    counts.set(it.body.id,(counts.get(it.body.id)??0)+1);
    return old.call(this,ancestors,children);
  };
}
const fake={state:{ view:'solar', selectedPlanet:'saturn', observation:{ yaw:0,pitch:0,zoom:1 },
  orbitMode:'readable', timeScale:0, cleanView:true },frameReady:true,_nominalFov:34,
  data:{planets:[sat,jup,nep,gen],planetSource:'sol', ringMesh:new THREE.Group(),moonOrbitLayer:new THREE.Group(),
  starClock:{value:0},maxOrbit:900,sunCore:new THREE.Group(),sunTint:new THREE.Group(),
  solarBackdrop:new THREE.Group(),belt:new THREE.Group(),procedural:false},
  camera:{position:pos.clone().add(new THREE.Vector3(0,0,14)),aspect:1.77},
  solarTime:0,offset:new THREE.Vector3(),target:new THREE.Vector3(),goal:new THREE.Vector3(),
  setFov(){},closeViewDistance:x=>x};
starSystem.updateMatrixWorld(true);
AtlasScene.prototype.updateSolar.call(fake,0);
for(const u of ringRows[0]){
 hasSameVec(u.uPlanetCenter.value,beforePos);
 assert(Math.abs(u.uPlanetRadius.value-4.51)<1e-9);
}
hasSameVec(normal,new THREE.Vector3(0,1,0).transformDirection(sat.model.userData.saturnRingShowcase.group.matrixWorld));
fake.state.selectedPlanet=null;
fake.state.orbitMode='au';
fake.state.bodyScaleMode='realistic';
AtlasScene.prototype.updateSolar.call(fake,0);
for(const u of ringRows[0]){
 hasSameVec(u.uPlanetCenter.value,pos);
 assert(Math.abs(u.uPlanetRadius.value-1.804)<1e-9);
 hasSameVec(u.uSunDir.value,pos.clone().negate().normalize());
}
hasSameVec(sat.model.material.uniforms.uLight.value.clone().normalize(),ringRows[0][0].uSunDir.value);
hasSameVec(normal,new THREE.Vector3(0,1,0).transformDirection(sat.model.userData.saturnRingShowcase.group.matrixWorld));
assert.deepEqual(Object.fromEntries(counts),{saturn:2});
hasSameVec(jfx.material.uniforms.uSunDir.value,jup.object.position.clone().negate().normalize());
hasSameVec(nfx.material.uniforms.uSunDir.value,nep.object.position.clone().negate().normalize());
const genDisk = gen.model.userData.saturnRingShowcase.group.getObjectByName('SaturnRingDisk');
assert.equal(genDisk.material.defines.SATURN_MAIN_RINGS,undefined);
assert.equal(gen.model.userData.saturnRingShowcase.group.parent,gen.spinPivot);
for(const dispose of cleanup) dispose();
console.log(JSON.stringify({status:'PASS',solarModeSwitch:'same-frame center/radius/direction/normal',
  currentCenter:pos.toArray(),priorRadius:4.51,nextRadius:1.804,ancestorsOnly:true,
  patchedAncestorWalks:Object.fromEntries(counts),unaffected:['jupiter','neptune','ringed-fixture']}));
