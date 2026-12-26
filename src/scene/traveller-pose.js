import { Euler, Quaternion, MathUtils } from 'three';

const { damp, smoothstep, clamp } = MathUtils;
const value = v => Number.isFinite(v) ? v : 0;

// Model-space deltas. The right hand carries the original skinned volume.
// Keep the free hand in front of the torso and below the book when sampling.
const gestures = {
  scan: {
    C_Spine:[.07], C_Head:[.1,-.21], R_UpperArm:[-.14,-.18,-.23], R_LowerArm:[-.14,-.06,-.04],
    R_Hand:[.49,-.14,.12], L_UpperArm:[-1.05,.14,.06], L_LowerArm:[-.32,-.05,-.08], L_Hand:[-.46,-.18,.17],
  },
  sample: {
    C_Hips:[.04], C_Spine:[.4], C_Chest:[.12,-.1], C_Head:[.15], R_UpperArm:[-.28,0,-.09],
    L_UpperArm:[-.63,.02,.08], L_LowerArm:[-.17,-.08,-.03], L_Hand:[.11,.2,.06],
  },
  tune: {
    C_Spine:[.11], C_Head:[.21,-.12], L_UpperArm:[-.68,-.16,-.22], L_LowerArm:[-.73,-.2,-.28],
    R_UpperArm:[-.18,.27,.06], R_LowerArm:[-.18,.1,.07], R_Hand:[.55,.07,.04],
  },
  call: {
    C_Head:[-.14,.16], L_UpperArm:[-1.87,0,.24], L_LowerArm:[-.29,.12,.48], R_UpperArm:[-.11,.13,.12],
  },
};

export function createTravellerPose(model) {
  const rig = new Map(), active = [], locks = [], folds = [];
  // The outer placement turns +Z to -Z. Exclude it from the bind basis.
  function visit(node, parent) {
    const basis = parent.clone().multiply(node.quaternion).normalize();
    if (node.isBone) {
      const key = node.name.replace(/^J_Bip_/, '');
      const bone = { node, rest:node.quaternion.clone(), basis, inverse:basis.clone().invert(), base:new Quaternion(), x:0, y:0, z:0, dirty:false };
      rig.set(key, bone);
      // GLTFLoader strips periods from animation node names.
      const match = /^(Silk\.?[LR]\d|Fold\.?\d\d)\.?(\d)$/.exec(key);
      if (match) {
        const index = Number(match[1].replace(/\D/g, ''));
        const layer = Number(match[2]);
        if (key.startsWith('Silk')) locks.push({ key, index, layer, side:key.includes('L') ? 1 : -1 });
        else folds.push({ key, layer, sin:Math.sin(index * Math.PI / 6), cos:Math.cos(index * Math.PI / 6) });
      }
    }
    for (const child of node.children) visit(child, basis);
  }
  for (const child of model.children) visit(child, new Quaternion());
  const root = rig.get('C_Hips')?.node, delta = new Quaternion(), euler = new Euler(0,0,0,'YXZ');
  const poses = Object.fromEntries(Object.entries(gestures).map(([name, pose]) => [name, Object.entries(pose)]));
  let baseY, lastYaw, lastSpeed = 0, brake = 0, turn = 0, disposed = false;
  function before() {
    for (const bone of active) {
      bone.node.quaternion.copy(bone.base);
      bone.dirty = false;
      bone.x = bone.y = bone.z = 0;
    }
    active.length = 0;
    if (baseY != null) root.position.y = baseY;
    baseY = undefined;
  }
  function rotate(name, x = 0, y = 0, z = 0) {
    const bone = rig.get(name);
    if (!bone || !(x || y || z)) return;
    if (!bone.dirty) { active.push(bone); bone.dirty = true; }
    bone.x += x; bone.y += y; bone.z += z;
  }

  function after(m = {}) {
    if (disposed) return { gesture:null, weight:0, phase:'idle' };
    const dt = clamp(value(m.dt), 0, .08), speed = value(m.speed), yaw = value(m.yaw);
    const phase = value(m.stride), side = value(m.strafe), gait = Math.min(1, speed / 4);
    const peak = Math.max(value(m.landing), value(m.impactPeak));
    const amp = m.reduced ? .25 : 1;
    if (m.resume || lastYaw == null) { turn = brake = 0; lastYaw = yaw; lastSpeed = speed; }
    const dy = yaw - lastYaw;
    turn = damp(turn, clamp(Math.atan2(Math.sin(dy), Math.cos(dy)) / Math.max(dt,.001), -5,5), 19,dt);
    brake = Math.max(brake * Math.exp(-dt * 13), clamp((lastSpeed - speed)/5,0,1));
    lastSpeed = speed;
    lastYaw = yaw;
    const sway = amp * (turn * .012 + side * .06 * gait);
    const bob = Math.sin(phase * 2) * gait;
    rotate('C_Spine', amp * (.014*bob - .11*value(m.slide) + .08*Number(!!m.airborne) - .12*brake + .16*peak), 0,-sway);
    rotate('C_Chest', -.018*bob*amp, -turn*.012*amp, -sway*.38);
    rotate('C_Head', -.18*value(m.pitch) - .018*bob*amp, turn*.026*amp, -sway*.35);
    // Plant one foot on a pivot and fold both knees under a hard landing.
    const picking = m.gesture === 'sample' ? smoothstep(value(m.gestureTime),0,.23) * (1-smoothstep(value(m.gestureTime),.4,.82)) : 0;
    const sport = m.motionKey;
    const ski = value(sport?.ski), wing = value(sport?.glide), bank = value(sport?.carve);
    const tuck = Math.sin(Math.PI*value(sport?.roll));
    const wall = value(sport?.wall), kick = value(sport?.airKick);
    const pass = sport?.traverse, lift = pass ? Math.sin(Math.PI*pass.t) : 0;
    const grip = pass?.kind === 'grip' ? lift : 0;
    const compression = peak*.73 + brake*.23 + picking*.77 + ski*.76 + value(sport?.crouch)*1.33 + tuck*1.7;
    if (sport) {
      const grab = value(sport.grab);
      const lean = ski*.26 + wing*.53 + lift*.38 + tuck*.62 + value(sport.crouch)*.27 + grab*.56;
      rotate('L_UpperArm',-.55*grab,.34*grab,-.24*grab);
      rotate('R_UpperArm',.26*grab,0,-.66*grab);
      rotate('C_Spine',lean,wall*.24,-bank*.21);
      rotate('C_Head',-.52*lean,0,bank*.12);
      rotate('C_Hips',value(sport.roll)*Math.PI*2,bank*.14,-bank*.11 + wall*.22);
      for (const s of [1,-1]) {
        const side = s>0 ? 'L_' : 'R_';
        rotate(side+'UpperArm', -grip*1.97 - (lift-grip)*.83 - tuck*1.04 - ski*.39,
          -s*wall*.27,s*(wing*1.09 + ski*.31 + Math.max(0,s*wall)*.76));
        rotate(side+'LowerArm',-.46*ski-.5*tuck-.58*lift);
        rotate(side+'UpperLeg',-lift*(.9+s*.36)-grab*(.95+s*.13)+wing*.24-s*(kick*.62+wall*.3)-value(sport.pushOff)*.22);
        rotate(side+'LowerLeg',lift*1.03+grab*1.28+.29*wing+value(sport.pushOff)*.42+kick*(.41+s*.27));
      }
    }
    const pivot = Math.abs(turn) * .033 * (1-gait) * amp;
    if (root && !m.airborne && (compression || pivot)) {
      baseY = root.position.y;
      root.position.y -= .058*compression + .025*pivot + tuck*.37 + value(sport?.crouch)*.154;
      for (const sign of [1,-1]) {
        const prefix = sign > 0 ? 'L_' : 'R_';
        const step = sign*turn > 0 ? pivot : 0;
        rotate(prefix+'UpperLeg', -.52*compression-step, 0, sign*pivot*.28);
        rotate(prefix+'LowerLeg', compression+step*1.45);
        rotate(prefix+'Foot', -.48*compression-step*.45);
      }
    }
    for (const lock of locks) {
      const amount = amp * (lock.index === 4 ? .27 : 1) / (1 + lock.layer);
      const trail = Math.sin(phase * 2 - .65 - lock.layer*.43 - lock.index*.13) * gait;
      rotate(lock.key, amount*(.03*trail + .08*value(m.dash) - .08*brake), 0,
        amount*(lock.side*sway*.65 + .032*trail - turn*.018));
    }
    for (const fold of folds) {
      const lag = Math.sin(phase*2 - .48 - fold.layer*.33) * gait;
      const flare = amp * (.028*lag + .065*value(m.dash) + .08*peak + .04*brake) / (fold.layer + 1);
      rotate(fold.key, -flare*fold.cos, 0, (sway*.22 + flare)*fold.sin);
    }

    const t = Math.max(0,value(m.gestureTime));
    const gesture = Object.hasOwn(poses,m.gesture) && t < .82 ? m.gesture : null;
    const weight = gesture ? smoothstep(t,0,.18) * (1-smoothstep(t,.48,.82)) : 0;
    if (weight) {
      // Remove the large arm swing while reading, leaving pelvis and gait live.
      const blend = weight * (m.reduced ? .83 : 1);
      for (const [name,[x,y=0,z=0]] of poses[gesture]) rotate(name,x*blend,y*blend,z*blend);
      const sweep = Math.sin((t-.18)*Math.PI/.3) * weight;
      if (gesture === 'tune') rotate('L_Hand',sweep*.32,.08*weight,-.11*sweep);
      if (gesture === 'call') rotate('L_Hand',0,0,.48*sweep*amp);
      if (gesture === 'sample') {
        rotate('L_LowerArm',-.26*sweep);
        rotate('L_UpperLeg',-.12*weight);
        rotate('R_UpperLeg',.1*weight);
      }
    }
    for (const b of active) {
      b.base.copy(b.node.quaternion);
      if (weight && gait && /_(UpperArm|LowerArm)$/.test(b.node.name)) {
        b.node.quaternion.slerp(b.rest, weight*gait);
      }
      euler.set(b.x,b.y,b.z,'YXZ');
      delta.setFromEuler(euler).premultiply(b.inverse).multiply(b.basis);
      b.node.quaternion.multiply(delta).normalize();
    }
    return { gesture, weight, phase:!gesture ? 'idle' : t < .18 ? 'windup' : t < .48 ? 'peak' : 'release' };
  }
  return { before, after, boneCount:rig.size, dispose() { before(); disposed = true; } };
}
