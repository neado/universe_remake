import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCosmicCruiser } from '../src/scene/cosmic-cruiser.js';
import { createWarpDust } from '../src/scene/warp-dust.js';
import { advanceExitRing, createWarpExitRing, disposeExitRing } from '../src/scene/warp-exit-ring.js';
import { ATLAS_SYSTEMS, FLIGHT_SYSTEMS } from '../src/data/atlas-systems.js';
import { warpSignature, createSignatureUniforms, applySignature } from '../src/scene/warp-signatures.js';

const chartIds = ATLAS_SYSTEMS.map(system => system.id).sort();
assert.equal(chartIds.length, 23, `expected 23 chart IDs, got ${chartIds.length}`);
const nativeIds = FLIGHT_SYSTEMS.map(system => system.id.slice('flight-'.length)).sort();
assert.equal(nativeIds.length, 11);

const signatureKey = profile => JSON.stringify(profile);
const validate = (id, profile) => {
  assert.ok(profile && typeof profile === 'object', `${id}: missing profile`);
  assert.ok(Number.isInteger(profile.kind) && profile.kind >= 1 && profile.kind <= 16, `${id}: invalid kind`);
  for (const tone of ['a', 'b']) assert.ok(Number.isInteger(profile[tone]) && profile[tone] >= 0 && profile[tone] <= 0xffffff, `${id}: invalid ${tone}`);
  assert.ok(Number.isFinite(profile.bend) && profile.bend !== 0, `${id}: invalid bend`);
  assert.ok(Number.isFinite(profile.tilt), `${id}: invalid tilt`);
  assert.ok(Number.isFinite(profile.beat) && profile.beat > 0, `${id}: invalid beat`);
  assert.ok(Number.isInteger(profile.lobes) && profile.lobes > 0, `${id}: invalid lobes`);
};

const chartProfiles = chartIds.map(id => [id, warpSignature(id)]);
chartProfiles.forEach(([id, profile]) => validate(id, profile));
assert.equal(new Set(chartProfiles.map(([, profile]) => signatureKey(profile))).size, 23, 'chart signatures must all be unique');
assert.ok(new Set(chartProfiles.map(([, profile]) => profile.kind)).size >= 10, 'expected at least 10 signature kinds');
for (const id of nativeIds) assert.deepEqual(warpSignature(id, true), warpSignature(`flight-${id}`), `${id}: native and chart signatures differ`);
assert.deepEqual(warpSignature('homeport-interior'), warpSignature('flight-imperial-core'));
assert.deepEqual(warpSignature(), warpSignature('sol'));
assert.deepEqual(warpSignature('not-a-real-system'), warpSignature('sol'));

const first = createSignatureUniforms();
const second = createSignatureUniforms();
assert.notStrictEqual(first.uFlow, second.uFlow);
assert.notStrictEqual(first.uFlow.value, second.uFlow.value);
assert.notStrictEqual(first.uTonesA.value, second.uTonesA.value);
assert.notStrictEqual(first.uTonesB.value, second.uTonesB.value);
const refs = [first.uFlow.value, first.uTonesA.value, first.uTonesB.value];
const p1 = warpSignature(chartIds[0]);
const p2 = warpSignature(chartIds[1]);
applySignature(first, p1);
applySignature(second, p2);
assert.deepEqual(first.uFlow.value.toArray(), [p1.kind, p1.bend, p1.tilt, p1.beat]);
assert.deepEqual(second.uFlow.value.toArray(), [p2.kind, p2.bend, p2.tilt, p2.beat]);
assert.equal(first.uTonesA.value.getHex(), p1.a);
assert.equal(first.uTonesB.value.getHex(), p1.b);
assert.equal(first.uLobes.value, p1.lobes);
assert.strictEqual(first.uFlow.value, refs[0]);
assert.strictEqual(first.uTonesA.value, refs[1]);
assert.strictEqual(first.uTonesB.value, refs[2]);
applySignature(first, p2);
assert.deepEqual(first.uFlow.value.toArray(), [p2.kind, p2.bend, p2.tilt, p2.beat]);
applySignature(first,p1);
assert.equal(second.uTonesA.value.getHex(), p2.a, 'changing first uniforms mutated second uniforms');

// Simulate a chain of jumps with the same GPU resources. The two coils
// hand their last charged angle to the outgoing wave even after braking.
const dust = createWarpDust(THREE);
const field = dust.material.uniforms;
const ship = createCosmicCruiser(new THREE.Scene());
const wave = createWarpExitRing();
const sparks = wave.getObjectByName('WarpWaveSparks');
const pivot = ship.root.getObjectByName('Starship_RibbonPivot');
for (const [id,profile] of chartProfiles) {
  applySignature(field,profile);
  field.uTravel.value = 1.12;
  ship.shipPivot.userData.advance(1/30,1.7);
  ship.setWarpEnvelope(.8,1,1,field);
  const release = field.uRelease.value;
  assert.ok(Number.isFinite(release));
  for (const ribbon of pivot.children) {
    const flow = ribbon.getObjectByName('RibbonIonStream').material.uniforms;
    assert.equal(flow.uTonesA.value.getHex(),profile.a,id);
    assert.equal(flow.uTonesB.value.getHex(),profile.b,id);
    assert.equal(flow.uBeat.value,profile.beat*field.uTravel.value,id);
    assert.strictEqual(flow.uTonesA,ribbon.material.uniforms.uTonesA);
  }
  ship.setWarpEnvelope(.1,1,.1,field);
  assert.equal(field.uRelease.value,release);
  for (const aspect of [.56,1.78,2.4]) {
    let previous=0;
    for (const t of [.05,.2,.5,.77,.96]) {
      advanceExitRing(wave,t,aspect,field,aspect<1);
      const u = wave.material.uniforms;
      assert.ok(wave.visible && u.uFront.value>previous);
      assert.equal(u.uTurn.value,profile.tilt+release+t*profile.bend);
      // The exit bloom is now a short, fading exposure, dimmer for local jumps.
      assert.equal(u.uStrength.value, (aspect < 1 ? .17 : .29) * (1 - t) ** 1.6,
        `${id}: exit strength at progress ${t}, aspect ${aspect}`);
      assert.equal(u.uTonesB.value.getHex(),profile.b,id);
      assert.strictEqual(u.uFront,sparks.material.uniforms.uFront);
      previous=u.uFront.value;
    }
    advanceExitRing(wave,1,aspect,field);
    assert.equal(wave.visible,false);
  }
  ship.setWarpEnvelope(null);
}
let disposed=0;
sparks.addEventListener('dispose',()=>disposed++);
disposeExitRing(wave);
assert.equal(disposed,1);
dust.geometry.dispose();
dust.material.dispose();
dust.dispose();

console.log(JSON.stringify({ result: 'PASS', chartIds: chartIds.length, nativeIds: nativeIds.length,
  kinds: new Set(chartProfiles.map(([, profile]) => profile.kind)).size,
  uniqueSignatures: new Set(chartProfiles.map(([, profile]) => signatureKey(profile))).size,
  lifecycle: 'PASS' }));
