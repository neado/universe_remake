/**
 * 宏大超级巨无霸近轨舞台自动化门禁（纯 Node，零 GPU 依赖）
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { prepareSolarMaterials } from '../src/scene/solar-materials.js';
import { createCosmicCruiser } from '../src/scene/cosmic-cruiser.js';
import { createWorldMaterial, resolveWorldSurface } from '../src/scene/exoplanet-surfaces.js';
import { createOuterMaterial, resolveOuterSurface } from '../src/scene/outer-worlds.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { sectorSystem } from '../src/explore/session-catalog.js';
import {
  computeGrandOrbitClip,
  createGrandOrbitStage,
  resolveGrandOrbitScale,
} from '../src/scene/grand-orbit.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { attachSatellitePhenomena } from '../src/scene/satellite-phenomena.js';
import { upgradeSatellitePhenomena } from '../src/scene/ice-giants-and-moons.js';

const passed = [];
function run(name, fn) {
  fn();
  passed.push(name);
}

run('tiered megastructure planet scales enforce grand low-orbit framing (d/R <= 1.7)', () => {
  const saturn = SOLAR_BODIES.find((b) => b.id === 'saturn');
  const earth = SOLAR_BODIES.find((b) => b.id === 'earth');
  const moon = earth.moons.find((m) => m.id === 'moon');

  const sStar = resolveGrandOrbitScale({ id: 'sol-star', isStar: true }, { isStar: true });
  const sSat = resolveGrandOrbitScale(saturn);
  const sEarth = resolveGrandOrbitScale(earth);
  const sMoon = resolveGrandOrbitScale(moon, { isMoon: true });

  assert.equal(sStar.tier, 'star');
  assert.equal(sSat.tier, 'gas-giant');
  assert.equal(sEarth.tier, 'terrestrial');
  assert.equal(sMoon.tier, 'moon');
  assert(sSat.radius > sEarth.radius && sEarth.radius > sMoon.radius);
  assert(sEarth.orbitRatio >= 1.18 && sEarth.orbitRatio <= 1.45);
  assert.equal(sSat.hasRing, true);

  const nearClip = computeGrandOrbitClip(sEarth, 30);
  const farClip = computeGrandOrbitClip(sEarth, 420);
  assert(nearClip.near < farClip.near);
  assert(farClip.far >= sEarth.farClip);
});

run('grand orbit stages build cleanly for earth, saturn, jupiter, europa-with-parent, and sun', () => {
  const earth = SOLAR_BODIES.find((b) => b.id === 'earth');
  const saturn = SOLAR_BODIES.find((b) => b.id === 'saturn');
  const jupiter = SOLAR_BODIES.find((b) => b.id === 'jupiter');
  const europa = jupiter.moons.find((m) => m.id === 'europa');

  const configs = [
    { body: earth, isMoon: false, moons: earth.moons, airless: false, expectName: 'grand-orbit-earth-observatory' },
    { body: saturn, isMoon: false, moons: saturn.moons, airless: false, expectName: 'grand-orbit-saturn-rings' },
    { body: jupiter, isMoon: false, moons: jupiter.moons, airless: false, expectName: 'grand-orbit-atmosphere' },
    { body: europa, isMoon: true, parentBody: jupiter, airless: true, expectName: 'grand-orbit-parent:jupiter' },
    { body: { id: 'sol-star', name: '太阳', isStar: true, color: '#ffe4a8' }, isStar: true, airless: true, expectName: 'grand-orbit-primary:sol-star' },
  ];

  for (const cfg of configs) {
    const stage = createGrandOrbitStage(cfg);
    assert.ok(stage.group.getObjectByName(cfg.expectName), `missing ${cfg.expectName}`);
    stage.update(0.5, 0.016, new THREE.Vector3(0, 0, 0));
    stage.update(1.5, 0.016, new THREE.Vector3(2, 1, -3));
    const alt = stage.getSurfaceDistance(new THREE.Vector3(0, 0, 0));
    assert(Number.isFinite(alt) && alt > 10, `invalid orbit altitude: ${alt}`);
    stage.dispose();
  }
});

run('ordinary stellar prominences advance by elapsed time, not frame count or chart age', () => {
  for (const system of STAR_SYSTEMS_CATALOG) {
    if (system.star.phenomenon) continue;
    const systemSpec = system.isSol ? null : system;
    const target = buildIntraSystemWarpTargets(systemSpec, SOLAR_BODIES).find(t => t.isStar);
    const atlas = Object.assign(Object.create(AtlasScene.prototype), {
      camera: { aspect: 1.6 }, state: { systemSpec, orbitBody: target },
    });
    const stage = atlas.createOrbitStage(target, 0, 0);
    try {
      if (system.isSol) assert.equal(stage.wonderSpec?.id, 'sol-prominence');
      const clocks = ['ProminenceLoops', 'ChromosphereRim', 'SolarWindFilaments']
        .map(name => stage.primary.getObjectByName(name).material.uniforms.uTime);
      stage.update(0, 0);
      let age = 10;
      stage.update(age, 0);
      for (const clock of clocks) assert.equal(clock.value, 0, target.id);
      for (const hz of [24, 30, 60, 120]) {
        for (let i = 1; i <= hz; i++) stage.update(age + i / hz, 1 / hz);
        age++;
        for (const clock of clocks) assert(Math.abs(clock.value - (age - 10)) < 1e-8, `${target.id} at ${hz} Hz`);
        const beforePause = clocks.map(clock => clock.value);
        stage.update(age, 0);
        assert.deepEqual(clocks.map(clock => clock.value), beforePause);
        assert.equal(stage.primary.material.uniforms.uTime.value, age);
      }
    } finally { stage.dispose(); }
  }
});

run('moon horizon leaves the parent centre visible at fixed range in both camera modes', () => {
  const home = new THREE.Vector3(33, 0, -64);
  for (const id of ['earth', 'jupiter', 'saturn', 'uranus']) {
    const parentBody = SOLAR_BODIES.find(p => p.id === id);
    const stage = createGrandOrbitStage({ parentBody, body:parentBody.moons[0], isMoon:true, originX:home.x, originZ:home.z });
    const parent = stage.group.getObjectByName('grand-orbit-parent:'+id);
    const range = parent.position.distanceTo(home);
    try {
      assert(Math.abs(stage.primary.position.distanceTo(home) / stage.scale.radius - 1.44) < 1e-8);
      for (const aspect of [1.6, .462, 1, 2.1, 1.6]) {
        stage.frameParent(aspect);
        assert(Math.abs(parent.position.distanceTo(home)-range) < 1e-7);
        for (const chase of [true, false]) {
          const eye = new THREE.PerspectiveCamera(chase ? 58 : 74, aspect, .2, 30000);
          eye.position.copy(home).add(new THREE.Vector3(0, chase ? 4.5 : 1, chase ? 14 : -.9));
          eye.rotation.x = chase ? -.17 : -.06;
          eye.updateMatrixWorld();
          const ndc = parent.position.clone().project(eye);
          assert(ndc.x > -.85 && ndc.x < 0 && Math.abs(ndc.y) < .65, id);
          const ray = new THREE.Ray(eye.position, parent.position.clone().sub(eye.position).normalize());
          assert(ray.distanceToPoint(stage.primary.position) > stage.scale.radius, id);
        }
      }
    } finally { stage.dispose(); }
  }
});

run('Titan keeps one illuminated polar cap and one haze through orbit handoff', () => {
  const stage = createGrandOrbitStage({ body: { id:'titan' }, isMoon:true,
    createSatelliteMesh(body,r) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(r), new THREE.ShaderMaterial({
        uniforms: { uLight: {value:new THREE.Vector3(1,0,0)} },
      }));
      attachSatellitePhenomena(body,globe,r);
      upgradeSatellitePhenomena(body,globe,r);
      return globe;
    },
  });
  try {
    const caps = stage.primary.children.filter(x => x.name === 'titan-north-polar-vortex');
    assert.equal(caps.length,1);
    assert.equal(caps[0].geometry.type,'SphereGeometry');
    assert(!stage.primary.getObjectByName('grand-orbit-atmosphere'));
    const haze = stage.primary.getObjectByName('titan-methane-haze');
    assert.equal(haze.material.uniforms.uLight,stage.primary.material.uniforms.uLight);
    stage.update(13,.03);
    assert.equal(caps[0].material.uniforms.uTime.value,13);
    assert(caps[0].material.uniforms.uSun.value.distanceTo(stage.sunDir)<1e-7);
  } finally { stage.dispose(); }
});

run('giants and their distant parent globes use drawable materials with a live weather clock', () => {
  for (const id of ['jupiter','uranus','neptune']) {
    const body = SOLAR_BODIES.find(b => b.id === id);
    const stage = createGrandOrbitStage({ body });
    const moonStage = createGrandOrbitStage({ body: { id: 'satellite' }, parentBody: body, isMoon: true });
    for (const [s, globe] of [[stage, stage.primary], [moonStage, moonStage.group.getObjectByName('grand-orbit-parent:' + id)]]) {
      try {
        assert(globe.material.isShaderMaterial, id);
        s.update(12.5, 1/60);
        assert.equal(globe.material.uniforms.uTime.value, 12.5);
        assert(globe.material.uniforms.uSunDir.value.distanceTo(s.sunDir) < 1e-6);
      } finally { s.dispose(); }
    }
  }
});

run('shared exoplanets retain their climate and seed, independent ocean worlds differ', () => {
  const seeds = new Set();
  for (const [suffix, type] of [['b', 'lava'], ['d', 'desert'], ['e', 'ocean'], ['f', 'eyeball'], ['g', 'ocean'], ['h', 'frost']]) {
    const surface = resolveWorldSurface({ id: 'trappist-1' + suffix });
    assert.equal(surface.type, type);
    assert.deepEqual(surface, resolveWorldSurface({ id: 'tr1-' + suffix, planetType: type }));
    seeds.add(surface.seed);
    const material = createWorldMaterial(surface);
    assert(material.isShaderMaterial && material.uniforms.uLight.value.isVector3);
    material.dispose();
  }
  assert.equal(seeds.size, 6);
  assert.equal(resolveWorldSurface({ id: 'arr-desert', planetType: 'desert', ring: true }), null);
  assert.deepEqual(resolveWorldSurface({ id: 'car-lava', planetType: 'lava', planetVariant: 1 }),
    resolveWorldSurface({ id: 'carina-b' }));
  assert.equal(resolveWorldSurface({ id: 'earth', material: 'ocean' }), null);
  assert.notEqual(resolveWorldSurface({ id: 'tr1-g', planetType: 'ocean' }).seed,
    resolveWorldSurface({ id: 'kep-22b', planetType: 'ocean' }).seed);
});

run('every extra-solar planet and satellite resolves to one climate across both views', () => {
  const atlas = STAR_SYSTEMS_CATALOG.filter(s => !s.isSol).flatMap(s => s.planets);
  const inspect = b => {
    const first = resolveWorldSurface(b), outer = resolveOuterSurface(b);
    assert.notEqual(Boolean(first), Boolean(outer), b.id);
    const material = first ? createWorldMaterial(first) : createOuterMaterial(outer);
    assert(Number.isFinite(material.uniforms.uWorldSeed.value), b.id);
    if (b.hasRing || b.ring) assert(material.uniforms.uRingSpan, b.id);
    material.dispose();
    return first ?? outer;
  };
  for (const body of atlas) {
    inspect(body);
    for (const moon of body.moons) inspect(moon);
    assert.equal(resolveGrandOrbitScale(body).hasRing, !!body.hasRing, body.id);
  }
  for (const system of STAR_SYSTEMS) {
    const members = sectorSystem(system).planets.flatMap(p => [p, ...p.moons]);
    for (const b of system.wonders.filter(w => w.planetType)) {
      const local = members.find(v => v.id === b.id);
      assert(local, b.id);
      assert.deepEqual(inspect(local), inspect(b), b.id);
      assert.equal(resolveGrandOrbitScale(local).hasRing, !!b.ring, b.id);
    }
  }
  for (const b of SOLAR_BODIES) {
    assert.equal(resolveOuterSurface(b), null);
    for (const moon of b.moons) assert.equal(resolveOuterSurface(moon), null);
  }
});

run('Saturn keeps rings, shadow, wind and spin on the same axis through scale changes', () => {
  const body = SOLAR_BODIES.find(b => b.id === 'saturn');
  const stage = createGrandOrbitStage({
    body,
    createPlanetMesh: (_body, r) => new THREE.Mesh(new THREE.SphereGeometry(r), new THREE.ShaderMaterial({
      uniforms: { uRingSpan: { value: new THREE.Vector2() }, uWeatherTime: { value: 0 } },
    })),
  });
  try {
    const disk = stage.group.getObjectByName('SaturnRingDisk');
    const equator = mesh => new THREE.Vector3(0, 1, 0).transformDirection(mesh.matrixWorld);
    stage.group.updateMatrixWorld(true);
    const start = equator(stage.primary);
    const ring = disk.material.uniforms;
    const planet = stage.primary.material.uniforms;
    for (let i = 1; i <= 20; ++i) {
      const scale = i / 20;
      stage.group.scale.setScalar(scale);
      stage.update(i / 10, .1, new THREE.Vector3());
      stage.group.updateMatrixWorld(true);
      assert(equator(disk).distanceTo(equator(stage.primary)) < 1e-7);
      assert(equator(disk).distanceTo(start) < 1e-7);
      assert(ring.uSunDir.value.distanceTo(stage.sunDir) < 1e-7);
      assert(Math.abs(ring.uPlanetRadius.value - stage.scale.radius * scale) < 1e-6);
      assert.equal(planet.uWeatherTime.value, i / 10);
      assert(Math.abs(planet.uRingSpan.value.x * stage.scale.radius - ring.uInnerRadius.value) < 1e-6);
      assert(Math.abs((planet.uRingSpan.value.x + planet.uRingSpan.value.y) * stage.scale.radius - ring.uOuterRadius.value) < 1e-6);
    }
  } finally {
    stage.dispose();
  }
});

run('interstellar chart links in isolation, hands off once and releases on abort', () => {
  const atlas = Object.create(AtlasScene.prototype);
  atlas.retiredMaterials = new Set();
  const spec = STAR_SYSTEMS_CATALOG.find(s => s.id === 'sirius');
  const previous = {}, active = new THREE.Scene(), picks = [];
  let target = previous, parallel = true, ready = false, disposed = 0, links = 0;
  atlas.scene = active;
  atlas.picks = picks;
  atlas.seed = 'test';
  atlas.qualityMode = 'balanced';
  atlas.renderer = {
    extensions: { has: () => parallel },
    getRenderTarget: () => target,
    setRenderTarget(x) { target = x; },
    properties: { get: () => ({ currentProgram: { isReady: () => ready } }) },
    compile() { assert.ok(target.isWebGLRenderTarget); links++; },
  };
  atlas.buildSolar = (procedural, system, scene, points) => {
    assert.ok(procedural && system === spec && scene !== active && points !== picks);
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.ShaderMaterial());
    const solarBackdrop = new THREE.Group();
    sunCore.material.addEventListener('dispose', () => disposed++);
    points.push(sunCore);
    scene.add(sunCore, solarBackdrop);
    return { sunCore, solarBackdrop, planets: [], moonsAll: [] };
  };
  atlas.prepareSystemPreview(spec);
  atlas.warmSystemFrame();
  const first = atlas.systemPreview;
  const surface = first.data.sunCore.material;
  atlas.warmSystemFrame();
  assert.equal(first.data.sunCore.material, surface);
  assert.equal(target, previous);
  assert.equal(picks.length, 0);
  atlas.takeSystemPreview();
  assert.equal(disposed, 1);
  assert.equal(first.materials.remaining, 0);
  atlas.prepareSystemPreview(spec);
  for (let i = 0; i < 3; i++) atlas.warmSystemFrame();
  assert.equal(atlas.systemPreview.materials.remaining, 1);
  ready = true;
  atlas.warmSystemFrame();
  const stage = atlas.takeSystemPreview(spec, 'test');
  assert.equal(stage.materials.remaining, 0);
  assert.equal(stage.picks[0], stage.data.sunCore);
  assert.equal(atlas.takeSystemPreview(spec, 'test'), null);
  assert.equal(disposed, 1);
  assert.equal(links, 3);
  assert.equal(target, previous);
  stage.materials.dispose();
  stage.data.sunCore.material.dispose();
  stage.data.sunCore.geometry.dispose();
  atlas.prepareSystemPreview({ id: 'sol' });
  const home = atlas.systemPreview;
  assert.equal(home.procedural, false);
  assert.equal(home.spec, null);
  assert.equal(atlas.takeSystemPreview(null, 'test'), home);
  assert.equal(atlas.takeSystemPreview(null, 'test'), null);
  parallel = false;
  atlas.prepareSystemPreview(spec);
  assert.ok(!atlas.systemPreview);
});

run('warp preview transfers once, cancels cleanly and never moves a surface launch', () => {
  const atlas = Object.create(AtlasScene.prototype);
  const mars = { id: 'mars' }, saturn = { id: 'saturn' };
  const previous = {};
  let current = previous, parallel = true, compiled = 0, disposed = 0;
  atlas.renderer = {
    extensions: { has: name => parallel && name === 'KHR_parallel_shader_compile' },
    getRenderTarget: () => current,
    setRenderTarget(value) { current = value; },
    compile() { assert.equal(current, null); compiled++; return new Set(); },
  };
  atlas.envTargetCache = new Map();
  atlas.createOrbitStage = (target, x, z) => ({
    target, x, z, sunDir: new THREE.Vector3(1, 0, 0), dispose() { disposed++; },
  });
  atlas.prepareOrbitPreview(mars);
  const ready = atlas.orbitPreview.stage;
  assert.equal(current, previous);
  assert.equal(atlas.takeOrbitStage(mars, 0, 0), ready);
  atlas.discardOrbitPreview();
  assert.equal(disposed, 0);
  atlas.prepareOrbitPreview(mars);
  atlas.prepareOrbitPreview(saturn);
  assert.equal(disposed, 1);
  atlas.discardOrbitPreview();
  atlas.discardOrbitPreview();
  assert.equal(disposed, 2);
  atlas.prepareOrbitPreview(mars);
  assert.equal(atlas.takeOrbitStage(saturn, 0, 0).target, saturn);
  atlas.prepareOrbitPreview(mars);
  assert.equal(atlas.takeOrbitStage(mars, 0, -8).z, -8);
  assert.equal(disposed, 4);
  parallel = false;
  atlas.prepareOrbitPreview(mars);
  assert.equal(atlas.orbitPreview, null);
  assert.equal(compiled, 5);
});

run('only the visible keel or station hardware requires PMREM', () => {
  const atlas = Object.create(AtlasScene.prototype);
  atlas.envTargetCache = new Map();
  atlas.scene = new THREE.Scene();
  const body = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.ShaderMaterial());
  const facility = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  body.add(facility);
  facility.visible = false;
  let draws = 0;
  const env = { texture: new THREE.Texture() };
  atlas.getCachedEnvMap = () => { draws++; return env; };
  const { shipPivot } = createCosmicCruiser(atlas.scene);
  // The ship is a scene sibling of the orbit group. It now has a physical
  // keel as well as procedural ribbons. Never reparent it to the planet.
  const keel = shipPivot.getObjectByName('Starship_Central_Keel');
  assert(keel.children.some(m => m.material?.isMeshStandardMaterial));
  assert.equal(shipPivot.getObjectByName('Starship_RibbonPivot').children.length,3);
  atlas.attachOrbitEnvironment(body, 'first', true);
  assert.equal(draws, 0);
  atlas.attachOrbitEnvironment(body, 'third', false);
  assert.equal(draws, 0);
  atlas.attachOrbitEnvironment(body, 'third', true);
  assert.equal(draws, 1);
  assert.equal(atlas.scene.environment, env.texture);
  facility.visible = true;
  atlas.attachOrbitEnvironment(body, 'first');
  assert.equal(draws, 2);
  facility.visible = false;
  atlas.attachOrbitEnvironment(body, 'cockpit', true);
  assert.equal(draws, 2);
  atlas.attachOrbitEnvironment(shipPivot, 'first', false);
  assert.equal(draws, 3, 'the visible keel also needs reflection lighting as scenery');
  for (const m of [body, facility]) { m.geometry.dispose(); m.material.dispose(); }
  env.texture.dispose();
});

run('a cold departure preserves every ship ring and stops submitting background work', () => {
  const scene = new THREE.Scene(), root = new THREE.Group();
  const hull = new THREE.ShaderMaterial({ fragmentShader: ' '.repeat(600) });
  const ring = new THREE.Mesh(new THREE.BufferGeometry(), hull);
  root.add(ring);
  root.visible = false;
  const sunCore = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial());
  scene.add(root, sunCore);
  let submissions = 0;
  const renderer = {
    extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {},
    compile() { submissions++; assert.equal(ring.material, hull); },
    properties: { get: () => ({ currentProgram: { isReady: () => true } }) },
  };
  const materials = prepareSolarMaterials(scene, { sunCore, cosmicCruiser: { root } }, renderer);
  materials.warm(null, null);
  root.visible = true;
  materials.warm(null, null, { departing: true });
  assert.equal(submissions, 1);
  assert.equal(materials.remaining, 1);
  materials.warm(null, null);
  assert.equal(materials.remaining, 0);
  materials.dispose();
});

run('selected world gets the next compile slot within the existing budget', () => {
  const scene = new THREE.Scene();
  const planets = ['inner','middle','outer'].map(id => {
    const model = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial());
    scene.add(model);
    return {model, body:{id, classification:'轨道都市行星', planetType:'ecumenopolis'}};
  });
  const submissions = [];
  const renderer = {
    extensions: {has:() => true}, getRenderTarget:() => null, setRenderTarget() {},
    compile(object) { if (object !== scene) submissions.push(object.material); },
    properties: {get:() => ({currentProgram:{isReady:() => true}})},
  };
  const queue = prepareSolarMaterials(scene,{planets},renderer);
  const selected = planets[2].model.material;
  queue.begin(null,null);
  assert.equal(planets[2].model.material.defines.ROUTE_WORLD,1);
  queue.end();
  queue.warm(null,null,{focusId:'outer',departing:true});
  assert.equal(submissions.length,0);
  queue.warm(null,null,{focusId:'outer'});
  assert.deepEqual(submissions,[selected,planets[0].model.material]);
  assert.equal(queue.remaining,1);
  queue.dispose();
});

run('scene transition retains linking materials and releases them after completion or shutdown', () => {
  const atlas = Object.create(AtlasScene.prototype);
  let ready = false, disposed = 0;
  const program = { program: {}, isReady: () => ready };
  atlas.renderer = { properties: { get: () => ({ programs: new Map([['orbit', program]]) }) } };
  atlas.retiredMaterials = new Set();
  atlas.retireTimer = null;
  const mat = { dispose() { disposed++; } };
  atlas.retireMaterial(mat);
  assert.equal(disposed, 0);
  assert.equal(atlas.retiredMaterials.size, 1);
  ready = true;
  atlas.retireMaterial(mat);
  assert.equal(atlas.retiredMaterials.size, 0);
  assert.equal(disposed, 1);
  ready = false;
  atlas.retireMaterial(mat);
  atlas.flushRetiredMaterials();
  assert.equal(disposed, 2);
  assert.equal(atlas.retireTimer, null);
});

run('environment precompile submits linear conversion and blur once without drawing', () => {
  const atlas = Object.create(AtlasScene.prototype);
  const compiled = [];
  let current = null;
  atlas.envTargetCache = new Map();
  atlas.renderer = {
    extensions: { has: () => true },
    getRenderTarget: () => current,
    setRenderTarget(value) { current = value; },
    compile(mesh) {
      assert.ok(current?.isWebGLRenderTarget);
      if (mesh.material) compiled.push(mesh.material.name);
    },
  };
  atlas.prepareOrbitEnvPrograms();
  atlas.prepareOrbitEnvPrograms();
  assert.equal(current, null);
  assert.deepEqual(compiled, ['EquirectangularToCubeUV', 'SphericalGaussianBlur']);
  assert.equal(atlas.orbitEnvLayout.texture.mapping, THREE.CubeUVReflectionMapping);
  atlas.orbitEnvLayout.dispose();
  atlas.orbitEnvPrograms.dispose();
});

console.log(JSON.stringify({ status: 'PASS', suite: 'grand-orbit', passedCount: passed.length, checks: passed }, null, 2));
