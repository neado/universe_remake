import assert from 'node:assert/strict';
import { compileFunction } from 'node:vm';
import { MathUtils } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';

function approachShader(planet, id) {
  const body = SOLAR_BODIES.find(p => p.id === planet).moons.find(m => m.id === id);
  const globe = AtlasScene.prototype.createApproachGlobe.call(
    { state: { seed: 'ATLAS-7' } },
    { visualBody: body, id, parentId: planet, isMoon: true, systemId: 'sol' });
  try {
    if (id === 'ganymede') assert.equal(globe.material.uniforms.uKind.value, 2);
    return globe.material.fragmentShader;
  } finally {
    globe.geometry.dispose();
    globe.material.dispose();
  }
}

// Native orbit uses the atlas. Resolved crater walls must interrupt the
// directional ice, then fade smoothly below the sampling limit.
const body = SOLAR_BODIES.find(p => p.id === 'jupiter').moons.find(m => m.id === 'ganymede');
const stage = AtlasScene.prototype.createOrbitStage.call(
  { state: { seed: 'ATLAS-7' }, camera: { aspect: 16 / 9 } },
  { body, id: body.id, parentId: 'jupiter', isMoon: true, systemId: 'sol' }, 0, 0);
try {
  const { uniforms, fragmentShader: source } = stage.primary.material;
  assert.equal(stage.primary.userData.galileanGuide, 'ganymede');
  assert(uniforms.uWallTex && uniforms.uReliefTex && uniforms.uFeatureTex);
  assert.match(source, /walls = impactWalls\(uv, footprint, zoom,/);
  assert.match(source, /float exposed = closeDetail[^;]*walls\.y[^;]*relief\.a/);
  assert.match(source, /vec3 ribs = sulcusBeds\(/);
  // Evaluate the same continuous deposit used by the renderer, independent
  // of the brightness of individual rays or of a particular camera.
  const blanket = source.slice(source.indexOf('vec4 ejectaBlanket('), source.indexOf('vec2 dirToEquirect('));
  const terms = ['front', 'runout', 'tail', 'start', 'inner', 'margin', 'outer', 'thin', 'depth', 'buried'];
  const code = terms.map(name => {
    const line = blanket.match(new RegExp('float ' + name + ' = ([^;]+);'));
    assert(line, name);
    return 'const ' + name + ' = ' + line[1] + ';';
  }).join('\n');
  const sampleBlanket = compileFunction(code + 'return {tail, depth, buried}',
    ['smoothstep', 'clamp', 'inversesqrt', 'fine', 'd', 'flow', 'lobe', 'pool', 'notches', 'sorted'])
    .bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi), MathUtils.clamp, x => 1 / Math.sqrt(x), 1);
  for (const flow of [-1, 0, 1]) for (const h of [-.5, .5]) for (const k of [-.5, .5]) {
    const at = d => sampleBlanket(d, flow, h, k, -k, .36 * h);
    assert.equal(at(.946).depth, 0);
    assert.equal(at(1.03).buried, 0);
    for (let d = 1.1; d < 1.5; d += .02) assert(at(d).depth > .48);
    const { tail } = at(1);
    assert(tail > 2.58 && tail < 4.2);
    assert(at(tail - .3).depth > .2 && at(tail).depth > 0);
    assert(at(1.28).buried > at(tail).buried);
    assert.equal(at(4.35).depth, 0);
    assert.equal(at(4.35).buried, 0);
  }
  assert(sampleBlanket(1, .4, 0, 0, 0, 0).tail > sampleBlanket(1, -.4, 0, 0, 0, 0).tail + .8);
  assert.match(source, /blanket = layer \* \(resolved \* site\.w\)/);
  assert.match(source, /mix\(nDetail, N, [^;]+burial\)/);
  assert.match(source, /cavity \*= 1\. - [^;]+blanket\.y/);
  // Distal curved plume trains and zoomed-out patchy apron replacement.
  assert.match(source, /vec2 distalIce\(vec3 p, vec3 origin, float radius, float angle, float pixels, vec2 grade, vec4 physics\)/);
  assert.match(source, /uniform vec4 uRayPhysics\[/);
  assert.match(source, /uniform vec4 uMinorPhysics\[/);
  assert.match(source, /vec2 bDir = vec2\(dir\.x \* cA - dir\.y \* sA, dir\.x \* sA \+ dir\.y \* cA\);/);
  assert.match(source, /iceSpots = mix\(iceSpots, farApron, farReplace\);/);
  assert(!blanket.includes('float fringe ='), 'outer apron must not paint a continuous rim highlight');
  // Evaluate the actual fade at the extremes of the seeded streaks.
  // The innermost ice belongs to the bowl, and outside 4.4 radii the
  // original atlas is sampled without a branch or an abrupt cut.
  const plume = source.slice(source.indexOf('float rayEjecta('), source.indexOf('vec2 dirToEquirect('));
  const reach = plume.match(/float reach = ([^;]+);/)?.[1];
  const fade = plume.match(/float fade = ([^;]+);/)?.[1];
  assert(reach && fade);
  const envelope = compileFunction('const reach = ' + reach + ';return ' + fade,
    ['smoothstep', 'source', 'drift', 'streak', 'd'])
    .bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi));
  // Check the extremal signed offsets. The secondary paths should be
  // free to separate away from the rim without rotating the entire fan.
  const shift = plume.match(/float shift = ([^;]+);/)?.[1];
  assert(shift);
  const deflect = compileFunction('return ' + shift,
    ['drift', 'spread', 'bend', 'split', 'source', 'distanceOut']);
  for (const sign of [-1, 1]) {
    const h = .5 * sign;
    const atRim = deflect(h, 0, h, h, .5 + h, 0);
    const far = deflect(h, 1, h, h, .5 + h, 3.4);
    assert(Math.abs(atRim) < .02);
    assert(sign * far > .04 && sign * far < .12);
  }
  // Reverse the cross-slope while holding the original ray direction.
  // A flat surface and the rim should not steer a landing. A scarp
  // facing the source should retain more material than the lee side.
  const slopeTerm = name => {
    const term = plume.match(new RegExp('float ' + name + ' = ([^;]+);'))?.[1];
    assert(term, name);
    return compileFunction('return ' + term,
      ['smoothstep', 'inversesqrt', 'spread', 'across', 'along', 'rise'])
      .bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi), x => 1 / Math.sqrt(x));
  };
  const shear = slopeTerm('shear'), lee = slopeTerm('lee'), ledge = slopeTerm('ledge');
  assert.equal(shear(1, 0), 0);
  for (const slope of [.01, .05, .35, 1]) {
    assert.equal(shear(0, slope), 0);
    assert.equal(shear(1, -slope), -shear(1, slope));
    assert(shear(1, slope) > 0 && shear(1, slope) < .05);
    assert(lee(1, 0, -slope, -slope) > lee(1, 0, slope, slope));
    assert(ledge(1, 0, slope, slope) > ledge(1, 0, -slope, -slope));
  }
  for (const origin of [0, .5, 1]) for (const drift of [-.5, .5]) for (const streak of [0, 1]) {
    const value = d => envelope(origin, drift, streak, d);
    assert.equal(value(.96), 0);
    assert(value(1.35) > .9);
    assert.equal(value(4.4), 0);
    for (let j = 14; j <= 44; ++j) {
      assert(value(j / 10) <= value((j - 1) / 10), 'ray envelope must taper outwards');
    }
  }
  // Both impact passes need their own deposit. The last ray impact replaces
  // ordinary walls, so an earlier deposit alone cannot texture a ray floor.
  assert.match(source, /deposit \* craterFloor\(q, px, state\.x\)/);
  assert.match(source, /deposit \* craterFloor\(floorPos, pixels, angle\)/);
  // Thin cuts fade before the block-detail sampling stops. The final
  // reflectance correction must remain bounded even if layers line up.
  const basin = source.slice(source.indexOf('vec3 craterFloor('), source.indexOf('vec2 rayProfile('));
  const edge = basin.match(/float edgeLight = ([^;]+);/)?.[1];
  const correction = basin.match(/floorIce\.x \+= ([^;]+);/)?.[1];
  assert(edge && correction);
  const visibility = compileFunction('return ' + edge, ['smoothstep', 'pitch', 'rubble'])
    .bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi));
  for (const rubble of [0, .5, 1]) {
    let last = visibility(0, rubble);
    assert(last > 0 && last <= 1);
    for (let j = 1; j <= 19; ++j) {
      const value = visibility(j / 100, rubble);
      assert(value >= 0 && value <= last);
      last = value;
    }
    assert.equal(last, 0);
  }
  const reflectance = compileFunction('return ' + correction, ['inversesqrt', 'facets'])
    .bind(null, x => 1 / Math.sqrt(x));
  assert.equal(reflectance(0), 0);
  for (const v of [.05, .25, 1, 7]) {
    assert(reflectance(v) > 0 && reflectance(v) < .30);
    assert.equal(reflectance(-v), -reflectance(v));
  }
  const pale = basin.match(/float pale = ([^;]+);/)?.[1];
  const chipTerm = basin.match(/floorIce\.x \+= (pale [^;]+);/)?.[1];
  assert(pale && chipTerm);
  const chips = compileFunction('const pale = ' + pale + ';return ' + chipTerm,
    ['smoothstep', 'inversesqrt', 'px', 'floorIce', 'chips'])
    .bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi), x => 1 / Math.sqrt(x));
  for (const value of [.05, .25, 1, 7]) {
    assert.equal(chips(.004, {x: .35}, value), 0);
    assert.equal(chips(.0002, {x: -.15}, value), 0);
    const light = chips(.0002, {x: .35}, value);
    assert(light > 0 && light < .25);
    assert.equal(chips(.0002, {x: .35}, -value), -light);
  }
  const centres = uniforms.uRayCentres.value, origins = uniforms.uRayOrigins.value;
  assert.equal(origins.length, 3 * centres.length / 4);
  for (let i = 0; i < origins.length / 3; i++) {
    const [x, y, z] = origins.subarray(3 * i, 3 * i + 3);
    assert(Math.abs(Math.hypot(x, y, z) - 1) < 1e-7);
    assert(Math.abs(.5 + Math.atan2(x, z) / (2 * Math.PI) - centres[4 * i]) < 1e-7);
    assert(Math.abs(.5 - Math.asin(y) / Math.PI - centres[4 * i + 1]) < 1e-7);
  }
  const floors = [...source.matchAll(/float deposit = ([^;]+);/g)];
  assert.equal(floors.length, 2);
  for (const [, formula] of floors) {
    const mask = compileFunction('return ' + formula, ['smoothstep', 'toe', 'weight', 'd'])
      .bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi));
    for (const toe of [.17, .23, .47]) {
      assert.equal(mask(toe, 1, 0), 1, 'deposit reaches the basin centre');
      let last = 1;
      for (let j = 1; j <= 110; ++j) {
        const v = mask(toe, 1, j / 100);
        assert(v >= 0 && v <= last, 'deposit fades outwards');
        if (j >= 90) assert.equal(v, 0, 'keep the rim and ejecta free of deposits');
        last = v;
      }
    }
  }
  const weight = source.match(/float weight = zoom \* [^;]+;/)?.[0];
  assert(weight?.includes('smoothstep') && weight.includes('dist'));
  const sample = compileFunction(weight.replace('float weight =', 'return'),
    ['smoothstep', 'zoom', 'px', 'dist']).bind(null, (lo, hi, x) => MathUtils.smoothstep(x, lo, hi));
  assert.equal(sample(1, .02, 1), 1);
  assert.equal(sample(0, .02, 1), 0);
  assert.equal(sample(1, .02, 1.5), 0);
  assert.equal(sample(1, .18, 1), 0);
  let prev = 1;
  for (let i = 0; i <= 100; i++) {
    const w = sample(1, i * .002, 1);
    assert(w >= 0 && w <= prev, 'native walls fade with distance');
    prev = w;
  }
} finally {
  stage.dispose();
}

// Evaluate the emitted scalar crater profile with a prescribed cell footprint.
// This does not model GPU derivatives or replace the two in-flight screenshots.
const shader = approachShader('jupiter', 'ganymede');
const profile = shader.match(/float impact\([^{}]+\{[^{}]*?float d = [^;]+;([^{}]+)\}/)?.[1];
assert(profile?.includes('rimWidth'), 'Ganymede uses a footprint-filtered rim');
for (const [parent, id] of [['earth', 'moon'], ['jupiter', 'europa'], ['jupiter', 'callisto']]) {
  assert(!approachShader(parent, id).includes(profile), id + ' must not use the Ganymede filter');
}
const impact = compileFunction(profile.replace(/\bfloat\b/g, 'const'),
  ['min', 'abs', 'length', 'vec2', 'smoothstep', 'fwidth', 'r', 'd', 'cell']).bind(
    null, Math.min, Math.abs, v => Math.hypot(...v), (x, y) => [x, y],
    (low, high, x) => MathUtils.smoothstep(x, low, high), span => [span, 0, 0]);

for (const radius of [.10, .17, .24, .32]) {
  const sample = (distance, px) => impact(radius, distance, px * radius) / radius;
  assert.equal(sample(0, .02), -1, 'keep a resolved bowl');
  assert(sample(.90, .02) > .30, 'keep the raised rim at close range');
  assert(sample(.90, .18) < sample(.90, .02), 'soften the rim before the floor disappears');
  assert(sample(0, .18) < -.7, 'still see the bowl with a softened rim');
  let prev = Infinity;
  for (let i = 0; i <= 100; i++) {
    const px = i / 100;
    const rim = sample(.90, px);
    assert(rim >= 0 && rim <= prev + 1e-9, 'rim fades monotonically with distance');
    assert(Math.abs(sample(.375 / radius, px)) < 1e-8, 'no cut-off at the closest cell edge');
    prev = rim;
  }
  for (const d of [0, .5, .8, .9, 1.0]) {
    assert(Math.abs(sample(d, .5)) < 1e-8, 'no unresolved relief lighting spikes');
  }
}
console.log('PASS Ganymede: native wall blending and ice mask, approach crater attenuation, cell edges and neighbor isolation.');
