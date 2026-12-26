import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AnimationMixer, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createTravellerPose } from '../src/scene/traveller-pose.js';

const asset = new URL('../assets/combat/ClaudeCode.glb', import.meta.url);
const bytes = await readFile(asset);
const jsonEnd = 20 + bytes.readUInt32LE(12);
const source = JSON.parse(bytes.subarray(20, jsonEnd));
const names = new Set(source.nodes.map(n => n.name).filter(n => /^J_Bip_|^Silk\.|^Fold\./.test(n ?? '')));
const keep = new Set();
const parent = new Map();
source.nodes.forEach((node, i) => (node.children ?? []).forEach(c => parent.set(c, i)));
for (let i = 0; i < source.nodes.length; i++) {
  if (!names.has(source.nodes[i].name)) continue;
  let at = i;
  while (at !== undefined && !keep.has(at)) { keep.add(at); at = parent.get(at); }
}
const ids = [...keep].sort((a, b) => a - b), remap = new Map(ids.map((id, i) => [id, i]));
const nodes = ids.map(i => {
  const n = source.nodes[i];
  return { name: n.name, ...(n.translation ? { translation: n.translation } : {}),
    ...(n.rotation ? { rotation: n.rotation } : {}),
    children: (n.children ?? []).filter(c => remap.has(c)).map(c => remap.get(c)) };
});
const roots = ids.filter(i => !parent.has(i) || !remap.has(parent.get(i))).map(i => remap.get(i));
const joints = ids.filter(i => names.has(source.nodes[i].name)).map(i => remap.get(i));
const doc = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: roots }], nodes,
  skins: [{ joints, skeleton: roots[0] }] };
const json = Buffer.from(JSON.stringify(doc));
const pad = Buffer.alloc((4 - json.length % 4) % 4, 0x20);
const glb = Buffer.alloc(20 + json.length + pad.length);
glb.write('glTF', 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(json.length + pad.length, 12); glb.write('JSON', 16);
json.copy(glb, 20); pad.copy(glb, 20 + json.length);
const parsed = await new Promise((resolve, reject) => new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '', resolve, reject));
const placement = new Group(); placement.rotation.y = Math.PI; placement.add(parsed.scene);
placement.updateMatrixWorld(true);
const mixer = new AnimationMixer(placement);
const pose = createTravellerPose(placement);
assert.ok(pose.boneCount > 80, `expected diverse rig bones, got ${pose.boneCount}`);

function snapshot(namesToRead) {
  const out = {};
  for (const name of namesToRead) {
    const node = placement.getObjectByName(name);
    assert.ok(node, `missing ${name}`);
    out[name] = [...node.quaternion.toArray(), ...node.position.toArray()];
  }
  return out;
}
function step(movement) { pose.before(); mixer.update(0); return pose.after({ dt: .016, resume: movement.gestureTime != null, ...movement }); }
const tracked = ['J_Bip_C_Spine', 'J_Bip_C_Chest', 'J_Bip_L_UpperArm', 'J_Bip_L_Hand', 'J_Bip_R_UpperArm', 'J_Bip_R_Hand'];
const rest = snapshot(tracked);
for (let i = 0; i < 180; i++) step({ speed: 3.1, stride: i * .04, forward: 1, yaw: i * .003 });
pose.before();
const afterCycles = snapshot(tracked);
for (const name of tracked) assert.ok(rest[name].every((v, i) => Math.abs(v - afterCycles[name][i]) < 1e-9), `drift in ${name}`);

const signatures = new Map();
for (const gesture of ['scan', 'sample', 'tune', 'call']) {
  const result = step({ gesture, gestureTime: .33, speed: 0, yaw: 0, pitch: 0 });
  assert.equal(result.phase, 'peak'); assert.equal(result.weight, 1);
  signatures.set(gesture, snapshot(tracked));
}
for (const [a, b] of [['scan', 'sample'], ['sample', 'tune'], ['tune', 'call']]) {
  const change = tracked.reduce((sum, name) => sum + signatures.get(a)[name].reduce((s, v, i) => s + Math.abs(v - signatures.get(b)[name][i]), 0), 0);
  assert.ok(change > .12, `${a}/${b} poses too similar (${change})`);
}

const chest = placement.getObjectByName('J_Bip_C_Chest');
function handDelta(name) {
  const hand = placement.getObjectByName(name);
  placement.updateMatrixWorld(true);
  const c = chest.getWorldPosition(new Vector3()), h = hand.getWorldPosition(new Vector3());
  return h.sub(c);
}
step({ gesture: 'scan', gestureTime: .33 });
const scanHand = handDelta('J_Bip_R_Hand');
assert.ok(scanHand.z < -.23, 'raised book stays in front of the chest after the 180 degree placement');
step({ gesture: 'sample', gestureTime: .33 });
const sampleHand = handDelta('J_Bip_L_Hand');
assert.ok(sampleHand.z < -.23, 'sample arm reaches in front, not behind the body');
assert.ok(scanHand.length() > .22, 'scan book-hand pose is not separated from chest');
assert.ok(sampleHand.length() > .28 && sampleHand.y < scanHand.y - .12, 'sample hand does not read lower than scan');

// Interruption must immediately replace the previous action, with no residue.
step({ gesture: 'call', gestureTime: .33 });
const interrupted = snapshot(tracked);
step({ gesture: null, gestureTime: 1 });
for (const name of tracked) assert.ok(rest[name].every((v, i) => Math.abs(v - snapshot(tracked)[name][i]) < 1e-8), `interrupted residue in ${name}`);
step({ gesture: 'call', gestureTime: .33 });
for (const name of tracked) assert.ok(interrupted[name].every((v, i) => Math.abs(v - snapshot(tracked)[name][i]) < 1e-8), `repeat mismatch in ${name}`);

pose.dispose();
console.log(JSON.stringify({ ok: true, rigBones: pose.boneCount, cycles: 180, gestures: [...signatures.keys()],
  peakWeight: 1, phases: ['windup', 'peak', 'release'], driftTolerance: 1e-9,
  handDistances: { scanBook: scanHand.length(), sampleReach: sampleHand.length(), sampleLowerBy: scanHand.y - sampleHand.y } }));
