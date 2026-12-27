import { readFile } from 'node:fs/promises';
import { Euler, Quaternion, Vector3 } from 'three';

// Bake local channels onto the original VRoid skin without re-exporting its
// materials, morph targets or inverse bind matrices. Model space faces +Z.
// The second rig is a user-local VRM. Public builds do not require a copy.
export async function buildGeminiMotion() {
  const src = await readFile(new URL('../assets/characters/Gemini.vrm.local', import.meta.url))
    .catch(error => { if (error.code !== 'ENOENT') throw error; });
  return src ? buildCrewMotion(src) : null;
}

export async function buildCrewMotion(geminiSource = null) {
  const gemini = Boolean(geminiSource);
  const src = geminiSource ?? await readFile(new URL('../assets/combat/ClaudeCode.glb', import.meta.url));
  const end = 20 + src.readUInt32LE(12);
  const doc = JSON.parse(src.subarray(20, end));
  if (doc.buffers.length !== 1 || src.toString('ascii', end + 4, end + 7) !== 'BIN'
      || doc.animations?.length) throw new Error('Expected original single-buffer traveller rig');
  const parts = [src.subarray(end + 8)];
  let size = parts[0].length;
  const index = new Map(doc.nodes.map((node, i) => [node.name, i]));
  const bind = new Map();
  function visit(i, parent) {
    const node = doc.nodes[i];
    const local = new Quaternion(...(node.rotation ?? []));
    const world = parent.clone().multiply(local);
    bind.set(node.name, { local, world, inverse: world.clone().invert() });
    for (const child of node.children ?? []) visit(child, world);
  }
  for (const i of doc.scenes[doc.scene ?? 0].nodes) visit(i, new Quaternion());

  function accessor(values, type, count, limits = {}) {
    const bytes = Buffer.from(new Float32Array(values).buffer);
    const view = doc.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length }) - 1;
    parts.push(bytes);
    size += bytes.length;
    return doc.accessors.push({ bufferView: view, componentType: 5126, count, type, ...limits }) - 1;
  }
  const hips = 'J_Bip_C_Hips';
  const steps = 32;
  doc.animations = [];
  for (const [name, duration] of Object.entries({Idle: 3.8, Walk: .9, Run: .66, Stairs: .84, Jump: 1, Slide: .8})) {
    const clip = { name, channels: [], samplers: [] };
    const times = Array.from({length: steps + 1}, (_, i) => i * duration / steps);
    const input = accessor(times, 'SCALAR', times.length, { min: [0], max: [Math.fround(duration)] });
    const samples = new Map();
    function write(bone, path, value) {
      const key = bone + '/' + path;
      if (!samples.has(key)) samples.set(key, { bone, path, values: [] });
      samples.get(key).values.push(...value.toArray());
    }
    // A rotation about a model-space axis must be conjugated back into each
    // bone's rest frame. The two sleeves have different authored orientations.
    function rotate(bone, x, y = 0, z = 0) {
      const rest = bind.get(bone);
      if (!rest) throw new Error('Missing crew bone ' + bone);
      const delta = new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
      write(bone, 'rotation', rest.local.clone().multiply(rest.inverse).multiply(delta).multiply(rest.world).normalize());
    }
    const run = name === 'Run', stair = name === 'Stairs', air = name === 'Jump', low = name === 'Slide';
    const moving = run || stair || name === 'Walk';
    for (let frame = 0; frame <= steps; frame++) {
      const phase = 2 * Math.PI * frame / steps;
      const breath = Math.sin(phase), drive = moving ? Math.cos(phase) : 0;
      const push = Math.cos(2 * phase);
      const pelvis = new Vector3(...doc.nodes[index.get(hips)].translation);
      pelvis.x += (moving ? .026 : .005) * breath;
      pelvis.y += low ? -.53 : moving ? (run ? -.066 : -.037) - (run ? .048 : .044) * push : .004 * breath;
      write(hips, 'translation', pelvis);
      rotate(hips, 0, -.085 * drive, moving ? .035 * breath : .006 * breath);
      rotate('J_Bip_C_Spine', low ? -.28 : air ? .16 : run ? .19 : moving ? .085 : .012 * breath, .12 * drive);
      rotate('J_Bip_C_Chest', -.018 * breath, .09 * drive, -.018 * breath);
      rotate('J_Bip_C_Head', low ? .24 : run ? -.13 : -.024, -.095 * drive + .025 * breath);
      for (const sign of [1, -1]) {
        const prefix = sign === 1 ? 'J_Bip_L_' : 'J_Bip_R_';
        const swing = drive * sign;
        const recover = moving ? Math.max(0, -breath * sign) : 0;
        const bend = (run ? 1.3 : stair ? 1.04 : .72) * recover ** 1.5;
        const knee = air ? (sign > 0 ? .81 : 1.23) : low ? (sign > 0 ? .25 : 1.97)
          : moving ? .12 + bend + .09 * Math.max(0, breath * sign) : .015;
        const thigh = air ? (sign > 0 ? -1.02 : -.12) : low ? (sign > 0 ? -1.34 : -1.08)
          : moving ? -(run ? .63 : stair ? .32 : .425) * swing - knee * .48 - (stair ? .3 * recover : 0) : -.009;
        rotate(prefix + 'UpperLeg', thigh, 0, moving ? sign * .055 : 0);
        rotate(prefix + 'LowerLeg', knee);
        rotate(prefix + 'Foot', air ? .18 : low ? .21 : -thigh - knee + .24 * recover);
        rotate(prefix + 'ToeBase', -.12 * recover);
        // Gemini is exported in a T pose. Rotate both arms down first,
        // then swing the relaxed elbows about the model-space lateral axis.
        // Claude's right hand already encloses a book in bind pose.
        if (gemini) {
          const swingAngle = moving ? (run ? .52 : .33) * swing : .019 * breath;
          rotate(prefix + 'UpperArm', swingAngle + .065, sign * .04, -sign * (air ? .86 : 1.38));
          const elbow = run || air ? -.73 : low ? -.49 : -.21;
          rotate(prefix + 'LowerArm', 0, -sign * elbow, sign * .065);
          rotate(prefix + 'Hand', .03, .03 * swing, sign * .035);
          continue;
        }
        const sleeve = moving ? (sign < 0 ? (run ? .13 : .095) * swing + .12 : (run ? .59 : .36) * swing + .065) : air ? (sign < 0 ? .16 : -.38) : low ? .23 : .027 * breath;
        rotate(prefix + 'UpperArm', sleeve, 0, sign * (sign < 0 ? (moving ? .035 : .012 * breath) : air ? .46 : moving ? -.055 : .018 * breath));
        rotate(prefix + 'LowerArm', sign < 0 ? (moving ? -.14 - .055 * swing : -.01 * breath) : (moving || air || low) ? (run || air ? -.68 : -.12) : 0);
        // Delayed follow-through on the five hair locks per side. Keep
        // the shorter front strands away from the shoulders and book.
        for (let lock = 0; lock < 5; lock++) {
          const wave = Math.sin(phase - .65 - lock * .14);
          const weight = lock === 4 ? .32 : 1;
          const trail = run ? .29 : air ? .38 : moving ? .13 : low ? .16 : .012;
          rotate('Silk.' + (sign > 0 ? 'L' : 'R') + lock + '.0',
            weight * trail * (1 + .23 * Math.cos(phase * 2 - .5)), 0,
            weight * wave * (moving ? .095 : .016));
        }
      }
      // The dress has a separate weighted radial rig. Lift the panels on
      // the advancing side and let the trailing hem follow with a phase lag.
      for (let i = 0; !gemini && i < 12; i++) {
        const a = i * Math.PI / 6;
        const leg = (moving ? Math.cos(phase - .32) : air ? .8 : 0) * Math.sin(a);
        const spread = low ? .54 : (run ? .57 : .39) * Math.max(0, leg * Math.cos(a)) + .012 * breath;
        rotate('Fold.' + String(i).padStart(2, '0') + '.0', -spread * Math.cos(a), 0, spread * Math.sin(a));
      }
    }
    for (const {bone, path, values} of samples.values()) {
      const output = accessor(values, path === 'rotation' ? 'VEC4' : 'VEC3', times.length);
      const sampler = clip.samplers.push({input, output, interpolation: 'LINEAR'}) - 1;
      clip.channels.push({sampler, target: {node: index.get(bone), path}});
    }
    doc.animations.push(clip);
  }
  doc.buffers[0].byteLength = size;
  const json = Buffer.from(JSON.stringify(doc));
  const pad = Buffer.alloc((4 - json.length % 4) % 4, 32);
  const header = Buffer.from(src.subarray(0, 20)), bin = Buffer.from(src.subarray(end, end + 8));
  header.writeUInt32LE(28 + json.length + pad.length + size, 8);
  header.writeUInt32LE(json.length + pad.length, 12);
  bin.writeUInt32LE(size, 0);
  return Buffer.concat([header, json, pad, bin, ...parts]);
}
