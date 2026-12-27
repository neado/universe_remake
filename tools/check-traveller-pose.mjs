import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AnimationMixer, BufferGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createTravellerPose } from '../src/scene/traveller-pose.js';

const asset = new URL('../assets/combat/ClaudeCode.glb', import.meta.url);
const bytes = await readFile(asset);
const jsonEnd = 20 + bytes.readUInt32LE(12);
const source = JSON.parse(bytes.subarray(20, jsonEnd));
function skeletalGlb(docSource) {
const names = new Set(docSource.nodes.map(n => n.name).filter(n => /^J_Bip_|^J_Sec_|^Silk\.|^Fold\./.test(n ?? '')));
const keep = new Set();
const parent = new Map();
docSource.nodes.forEach((node, i) => (node.children ?? []).forEach(c => parent.set(c, i)));
for (let i = 0; i < docSource.nodes.length; i++) {
  if (!names.has(docSource.nodes[i].name)) continue;
  let at = i;
  while (at !== undefined && !keep.has(at)) { keep.add(at); at = parent.get(at); }
}
const ids = [...keep].sort((a, b) => a - b), remap = new Map(ids.map((id, i) => [id, i]));
const nodes = ids.map(i => {
  const n = docSource.nodes[i];
  return { name: n.name, ...(n.translation ? { translation: n.translation } : {}),
    ...(n.rotation ? { rotation: n.rotation } : {}),
    children: (n.children ?? []).filter(c => remap.has(c)).map(c => remap.get(c)) };
});
const roots = ids.filter(i => !parent.has(i) || !remap.has(parent.get(i))).map(i => remap.get(i));
const joints = ids.filter(i => names.has(docSource.nodes[i].name)).map(i => remap.get(i));
const doc = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: roots }], nodes,
  skins: [{ joints, skeleton: roots[0] }] };
const json = Buffer.from(JSON.stringify(doc));
const pad = Buffer.alloc((4 - json.length % 4) % 4, 0x20);
const glb = Buffer.alloc(20 + json.length + pad.length);
glb.write('glTF', 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(json.length + pad.length, 12); glb.write('JSON', 16);
json.copy(glb, 20); pad.copy(glb, 20 + json.length);
return { glb, names };
}
async function parseSkeleton(glb) {
  return new Promise((resolve, reject) => new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '', resolve, reject));
}
const faceTargets = source.meshes.flatMap(mesh => mesh.extras?.targetNames ?? []);
assert.ok(faceTargets.includes('Fcl_EYE_Close'), 'real GLB has no usable full-blink morph');
for (const target of ['Fcl_ALL_Joy','Fcl_ALL_Angry','Fcl_ALL_Sorrow','Fcl_MTH_A','Fcl_MTH_O']) {
  assert.ok(faceTargets.includes(target), `real GLB is missing expression target ${target}`);
}
const { glb, names } = skeletalGlb(source);
assert.ok(names.has('J_Bip_L_Index1') && names.has('J_Bip_R_Index1'), 'real GLB fingertip joints are unavailable');
const parsed = await parseSkeleton(glb);
const placement = new Group(); placement.rotation.y = Math.PI; placement.add(parsed.scene);
const faceProbe = new Mesh(new BufferGeometry(), new MeshBasicMaterial());
const probeTargets = [...new Set(faceTargets)];
faceProbe.morphTargetDictionary = Object.fromEntries(probeTargets.map((name, i) => [name, i]));
faceProbe.morphTargetInfluences = probeTargets.map(() => 0);
placement.add(faceProbe);
placement.updateMatrixWorld(true);
const mixer = new AnimationMixer(placement);
const pose = createTravellerPose(placement);
assert.ok(pose.boneCount > 80, `expected diverse rig bones, got ${pose.boneCount}`);

function snapshot(namesToRead) {
  const out = {};
  for (const name of namesToRead) {
    const node = placement.getObjectByName(name.replaceAll('.', ''));
    assert.ok(node, `missing ${name}`);
    out[name] = [...node.quaternion.toArray(), ...node.position.toArray()];
  }
  return out;
}
function morphValue(name) { return faceProbe.morphTargetInfluences[faceProbe.morphTargetDictionary[name]]; }
const idleMotionShape = { speed:0, ski:0, glide:0, carve:0, roll:0, wall:0, airKick:0, grab:0, crouch:0, pushOff:0, traverse:null };
function step(movement) { pose.before(); mixer.update(0); return pose.after({ dt: .016, resume: movement.gestureTime != null, motionKey:idleMotionShape, ...movement }); }
const tracked = ['J_Bip_C_Spine', 'J_Bip_C_Chest', 'J_Bip_L_UpperArm', 'J_Bip_L_Hand', 'J_Bip_R_UpperArm', 'J_Bip_R_Hand'];
const rest = snapshot(tracked);
const claudeSecondary = ['Silk.L0.0','Fold.00.0'];
assert.ok(claudeSecondary.every(name => names.has(name)), 'Claude Silk/Fold secondary chains are missing');
const claudeSecondaryRest = snapshot(claudeSecondary);
for (let i = 0; i < 180; i++) step({ speed: 3.1, stride: i * .04, forward: 1, yaw: i * .003 });
const claudeSecondaryMoving = snapshot(claudeSecondary);
assert.ok(claudeSecondary.some(name => claudeSecondaryRest[name].some((v,i) => Math.abs(v-claudeSecondaryMoving[name][i]) > 1e-5)),
  'Claude hair/dress secondary bones did not react during movement');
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
step({ gesture: null, gestureTime: 1, speed: .4 });
for (const name of tracked) assert.ok(rest[name].every((v, i) => Math.abs(v - snapshot(tracked)[name][i]) < 1e-8), `interrupted residue in ${name}`);
step({ gesture: 'call', gestureTime: .33 });
for (const name of tracked) assert.ok(interrupted[name].every((v, i) => Math.abs(v - snapshot(tracked)[name][i]) < 1e-8), `repeat mismatch in ${name}`);

// Stillness has a slow, authored breath and gaze arc. Verify it is present,
// reaches the journal-look beat, and fades as soon as locomotion resumes.
const idleTracked = ['J_Bip_C_Spine', 'J_Bip_C_Chest', 'J_Bip_C_Head', 'J_Bip_C_Neck', 'J_Bip_L_Index1', 'J_Bip_R_Hand'];
let idleResult;
for (let i = 0; i < 70; i++) idleResult = step({ speed: 0, dt: .08, yaw: 0, pitch: 0 });
assert.ok(idleResult.stillWeight > .45, 'standing pose did not blend in');
const earlyStill = snapshot(idleTracked);
for (let i = 0; i < 24; i++) idleResult = step({ speed: 0, dt: .08, yaw: 0, pitch: 0 });
const bookStill = snapshot(idleTracked);
assert.ok(bookStill['J_Bip_C_Head'].some((v, i) => Math.abs(v - earlyStill['J_Bip_C_Head'][i]) > .008), 'head never shifts into the journal-look beat');
assert.ok(bookStill['J_Bip_C_Chest'].some((v, i) => Math.abs(v - earlyStill['J_Bip_C_Chest'][i]) > .0001), 'breathing is not visible in the upper chest');
for (let i = 0; i < 5; i++) idleResult = step({ speed:0, dt:.08, yaw:0, pitch:0 });
assert.ok(morphValue('Fcl_EYE_Close') > .5, 'periodic blink morph did not engage while standing');
for (let i = 0; i < 30; i++) idleResult = step({ speed: 1.2, dt: .08, yaw: 0, pitch: 0 });
assert.ok(idleResult.stillWeight < .12, 'standing layer did not yield to locomotion');
assert.equal(morphValue('Fcl_EYE_Close'), 0, 'blink morph did not restore its baseline after movement');
for (let i = 0; i < 16; i++) idleResult = step({ speed:0, dt:.08, motionKey:{ ...idleMotionShape, crouch:.8 } });
assert.ok(idleResult.stillWeight < .01, 'standing layer did not yield to a crouch action');

// Explicit expressions drive the expected VRoid morph families and restore
// previous weights on the next frame instead of accumulating across calls.
step({ expression:'smile', speed:0, dt:.016 });
assert.ok(morphValue('Fcl_ALL_Joy') > .45 && morphValue('Fcl_EYE_Joy') > .15, 'smile did not reach face morphs');
step({ expression:'angry', speed:0, dt:.016 });
assert.ok(morphValue('Fcl_ALL_Angry') > .45 && morphValue('Fcl_ALL_Joy') < .01, 'expression switch left a smile residue');
step({ expression:'talk', speed:0, dt:.08 });
assert.ok(morphValue('Fcl_MTH_A') > 0 && morphValue('Fcl_MTH_O') > 0, 'talk did not animate mouth vowels');
step({ expression:'blink', speed:0, dt:.016 });
assert.ok(morphValue('Fcl_EYE_Close') >= 0, 'blink morph became invalid');
assert.equal(morphValue('Fcl_EYE_Close_L'), 0, 'left eye close was layered on the full blink');
assert.equal(morphValue('Fcl_EYE_Close_R'), 0, 'right eye close was layered on the full blink');

// Dance loops smoothly, wave favors the free hand, and both body actions yield
// exactly to movement. The wrist correction remains small and resettable.
const bodyTracked = ['J_Bip_C_Spine','J_Bip_C_Chest','J_Bip_L_UpperArm','J_Bip_L_Hand','J_Bip_R_UpperArm','J_Bip_R_Hand'];
let danceA, danceB;
for (let i = 0; i < 8; i++) step({ expression:'dance', speed:0, dt:.08 });
danceA = snapshot(bodyTracked);
for (let i = 0; i < 8; i++) step({ expression:'dance', speed:0, dt:.08 });
danceB = snapshot(bodyTracked);
assert.ok(bodyTracked.some(name => danceA[name].some((v,i) => Math.abs(v-danceB[name][i]) > .008)), 'dance loop has no visible cyclic change');
step({ expression:null, speed:0, dt:.016 });
const waveNeutral = snapshot(bodyTracked);
step({ expression:'wave', character:'claude', speed:0, dt:.016 });
const waveLeft = snapshot(bodyTracked);
step({ expression:'wave', character:'gemini', speed:0, dt:.016 });
const waveRight = snapshot(bodyTracked);
assert.ok(waveLeft['J_Bip_L_UpperArm'].some((v,i) => Math.abs(v-waveNeutral['J_Bip_L_UpperArm'][i]) > .04), 'Claude wave did not use the free left arm');
assert.ok(waveRight['J_Bip_R_UpperArm'].some((v,i) => Math.abs(v-waveNeutral['J_Bip_R_UpperArm'][i]) > .04), 'Gemini wave did not use the right arm');
step({ expression:null, speed:2, stride:1.4 });
const walkingBody = snapshot(bodyTracked);
step({ expression:'dance', speed:2, stride:1.4 });
const walkingDance = snapshot(bodyTracked);
for (const name of bodyTracked) {
  const difference = Math.max(...walkingBody[name].map((v,i) => Math.abs(v-walkingDance[name][i])));
  assert.ok(difference < .001, `dance added a visible locomotion override at ${name}: ${difference}`);
}
const sporty = { ski:.7, glide:.4, wall:.3, traverse:null };
step({ speed:2, motionKey:{ ...idleMotionShape, ...sporty }, expression:null });
const movingHand = snapshot(['J_Bip_L_Hand','J_Bip_R_Hand']);
step({ speed:2, motionKey:idleMotionShape, expression:null });
pose.before();
const resetHand = snapshot(['J_Bip_L_Hand','J_Bip_R_Hand']);
for (const name of ['J_Bip_L_Hand','J_Bip_R_Hand']) assert.ok(resetHand[name].every((v,i) => Math.abs(v-rest[name][i]) < .04), `wrist did not settle after sport motion at ${name}`);

// The Gemini VRM has a different J_Sec spring rig; exercise its actual nodes,
// morph names, stop follow-through and low-motion idle with the same controller.
const geminiBytes = await readFile(new URL('../assets/characters/Gemini.vrm.local', import.meta.url)).catch(err => {
  if (err.code === 'ENOENT') return null;
  throw err;
});
let gemini = { tested:false, reason:'local rig absent' };
if (geminiBytes) {
const geminiEnd = 20 + geminiBytes.readUInt32LE(12);
const geminiSource = JSON.parse(geminiBytes.subarray(20, geminiEnd));
const geminiNames = new Set(geminiSource.nodes.map(n => n.name));
assert.ok(geminiSource.extensions?.VRMC_springBone?.springs?.length > 0, 'Gemini VRM has no spring-bone metadata');
for (const name of ['J_Sec_Hair1_01','J_Sec_L_SkirtFront0_01','J_Sec_R_SkirtSide0_01']) {
  assert.ok(geminiNames.has(name), `Gemini secondary bone missing: ${name}`);
}
const geminiRig = await parseSkeleton(skeletalGlb(geminiSource).glb);
const geminiPlacement = new Group(); geminiPlacement.add(geminiRig.scene);
const geminiFaceTargets = [...new Set(geminiSource.meshes.flatMap(mesh => mesh.extras?.targetNames ?? []))];
const geminiFace = new Mesh(new BufferGeometry(), new MeshBasicMaterial());
geminiFace.morphTargetDictionary = Object.fromEntries(geminiFaceTargets.map((name,i) => [name,i]));
geminiFace.morphTargetInfluences = geminiFaceTargets.map(() => 0);
geminiPlacement.add(geminiFace);
const geminiPose = createTravellerPose(geminiPlacement);
assert.ok(geminiPose.boneCount > 200, `Gemini skeleton import is incomplete: ${geminiPose.boneCount}`);
function geminiStep(input) {
  geminiPose.before();
  return geminiPose.after({ dt:.08, motionKey:idleMotionShape, ...input });
}
const geminiHair = geminiPlacement.getObjectByName('J_Sec_Hair1_01');
const geminiSkirt = geminiPlacement.getObjectByName('J_Sec_L_SkirtFront0_01');
const geminiRestHair = geminiHair.quaternion.toArray(), geminiRestSkirt = geminiSkirt.quaternion.toArray();
geminiStep({ speed:2.4, stride:1.4, dash:.7, yaw:.15 });
const geminiStop = geminiStep({ speed:0, stride:1.4 });
assert.ok(geminiStop.stopLag > .4, 'Gemini stop has no decaying momentum');
assert.ok(geminiStop.secondaryBones.hair > 50 && geminiStop.secondaryBones.skirt >= 18,
  `Gemini spring bones were not discovered: ${JSON.stringify(geminiStop.secondaryBones)}`);
assert.ok(geminiHair.quaternion.toArray().some((v,i) => Math.abs(v-geminiRestHair[i]) > 1e-5), 'Gemini hair did not follow motion');
assert.ok(geminiSkirt.quaternion.toArray().some((v,i) => Math.abs(v-geminiRestSkirt[i]) > 1e-5), 'Gemini skirt did not follow motion');
let settled = geminiStop;
for (let i = 0; i < 14; i++) settled = geminiStep({ speed:0, stride:1.4 });
assert.ok(settled.stopLag < geminiStop.stopLag && settled.stillWeight > .4, 'Gemini stop did not ease into living idle');
const idleHair = geminiHair.quaternion.toArray(), idleSkirt = geminiSkirt.quaternion.toArray();
for (let i = 0; i < 10; i++) settled = geminiStep({ speed:0, stride:1.4 });
assert.ok(geminiHair.quaternion.toArray().some((v,i) => Math.abs(v-idleHair[i]) > 1e-6), 'Gemini idle hair went perfectly still');
assert.ok(geminiSkirt.quaternion.toArray().some((v,i) => Math.abs(v-idleSkirt[i]) > 1e-6), 'Gemini idle cloth went perfectly still');
const geminiBlink = geminiStep({ speed:0, expression:'blink' });
const geminiBlinkIndex = geminiFace.morphTargetDictionary.Fcl_EYE_Close;
assert.ok(geminiBlinkIndex != null && geminiFace.morphTargetInfluences[geminiBlinkIndex] >= 0,
  'Gemini face controller failed to address its VRM blink morph');
gemini = { tested:true, rigBones:geminiPose.boneCount, secondaryBones:geminiStop.secondaryBones,
  stopLagStart:geminiStop.stopLag, stopLagSettled:settled.stopLag, livingIdle:settled.stillWeight };
geminiPose.dispose();
}

pose.dispose();
console.log(JSON.stringify({ ok: true, rigBones: pose.boneCount, cycles: 180, gestures: [...signatures.keys()],
  peakWeight: 1, phases: ['windup', 'peak', 'release'], stillness: { tested: true, fadeToMotion: idleResult.stillWeight }, driftTolerance: 1e-9,
  faceTargets: faceTargets.length, expressions: ['auto','blink','smile','talk','dance','excited','angry','sad','wave'],
  characterWaveSides: { claude:'left', gemini:'right' }, blinkMorph: 'Fcl_EYE_Close', fingertipJoints: ['J_Bip_L_Index1','J_Bip_R_Index1'],
  expressionLayers: { danceLoops:true, movementExclusive:true, wristReset:true, eyelidChannelsExclusive:true },
  gemini,
  handDistances: { scanBook: scanHand.length(), sampleReach: sampleHand.length(), sampleLowerBy: scanHand.y - sampleHand.y } }));
