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
  const rig = new Map(), active = [], locks = [], folds = [], springHair = [], springSkirt = [];
  const blinks = [], blinkFull = [], blinkSides = [], faceControls = new Map();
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
      const hair = /^J_Sec_Hair([1-5])_(\d{2})$/.exec(node.name);
      if (hair) springHair.push({ key, depth:Number(hair[1]) - 1, strand:Number(hair[2]), phase:Number(hair[2]) * 1.71 });
      const skirt = /^J_Sec_([LR])_Skirt(Side|Front|Back)(\d)_01$/.exec(node.name);
      if (skirt) springSkirt.push({ key, side:skirt[1] === 'L' ? 1 : -1,
        region:skirt[2], depth:Number(skirt[3]), phase:(skirt[2] === 'Front' ? 0 : skirt[2] === 'Side' ? 1.9 : 3.6) });
    }
    for (const child of node.children) visit(child, basis);
  }
  for (const child of model.children) visit(child, new Quaternion());
  model.traverse(node => {
    const dictionary = node.morphTargetDictionary, influences = node.morphTargetInfluences;
    if (!dictionary || !influences) return;
    for (const [name, index] of Object.entries(dictionary)) {
      if (!Number.isInteger(index)) continue;
      const target = { influences, index, base:influences[index] ?? 0 };
      if (name === 'Fcl_EYE_Close') blinkFull.push(target);
      else if (name === 'Fcl_EYE_Close_L' || name === 'Fcl_EYE_Close_R') blinkSides.push(target);
      if (/^Fcl_(ALL|BRW|EYE|MTH)_/.test(name)) {
        if (!faceControls.has(name)) faceControls.set(name, []);
        faceControls.get(name).push(target);
      }
    }
  });
  // VRoid exports often provide all three channels. Driving the full close
  // together with the left/right closes distorts eyelids, so choose one set.
  blinks.push(...(blinkFull.length ? blinkFull : blinkSides));
  const root = rig.get('C_Hips')?.node, delta = new Quaternion(), euler = new Euler(0,0,0,'YXZ');
  const poses = Object.fromEntries(Object.entries(gestures).map(([name, pose]) => [name, Object.entries(pose)]));
  let baseY, lastYaw, lastSpeed = 0, brake = 0, turn = 0, disposed = false;
  let stillTime = 0, stillWeight = 0, expressionTime = 0, expressionKey = 'auto', stopLag = 0;
  function before() {
    for (const bone of active) {
      bone.node.quaternion.copy(bone.base);
      bone.dirty = false;
      bone.x = bone.y = bone.z = 0;
    }
    active.length = 0;
    if (baseY != null) root.position.y = baseY;
    baseY = undefined;
    for (const blink of blinks) blink.influences[blink.index] = blink.base;
    for (const targets of faceControls.values()) for (const target of targets) target.influences[target.index] = target.base;
  }
  function rotate(name, x = 0, y = 0, z = 0) {
    const bone = rig.get(name);
    if (!bone || !(x || y || z)) return;
    if (!bone.dirty) { active.push(bone); bone.dirty = true; }
    bone.x += x; bone.y += y; bone.z += z;
  }
  function morph(name, amount) {
    for (const target of faceControls.get(name) ?? []) target.influences[target.index] = target.base + amount;
  }
  function setBlink(amount) {
    for (const target of blinks) target.influences[target.index] = target.base + amount;
  }

  function after(m = {}) {
    if (disposed) return { gesture:null, weight:0, phase:'idle' };
    const dt = clamp(value(m.dt), 0, .08), speed = value(m.speed), yaw = value(m.yaw);
    const phase = value(m.stride), side = value(m.strafe), gait = Math.min(1, speed / 4);
    const peak = Math.max(value(m.landing), value(m.impactPeak));
    const amp = m.reduced ? .25 : 1;
    const requestedExpression = ['auto','blink','smile','talk','dance','excited','angry','sad','wave'].includes(m.expression) ? m.expression : 'auto';
    if (requestedExpression !== expressionKey) { expressionKey = requestedExpression; expressionTime = 0; }
    else expressionTime += dt;
    if (m.resume || lastYaw == null) { turn = brake = stopLag = 0; lastYaw = yaw; lastSpeed = speed; }
    const dy = yaw - lastYaw;
    turn = damp(turn, clamp(Math.atan2(Math.sin(dy), Math.cos(dy)) / Math.max(dt,.001), -5,5), 19,dt);
    const deceleration = clamp((lastSpeed - speed)/4,0,1);
    brake = Math.max(brake * Math.exp(-dt * 13), clamp((lastSpeed - speed)/5,0,1));
    stopLag = Math.max(stopLag * Math.exp(-dt * 2.65), deceleration);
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
        // Counter a small part of the forearm roll at the wrist. This keeps
        // the palm from corkscrewing during ski, wall and aerial transitions.
        rotate(side+'Hand', 0, -s * wall * .055, -s * (wing * .075 + ski * .055 + kick * .045));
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
      rotate(lock.key, amount*(.03*trail + .08*value(m.dash) - .08*brake + .075*stopLag),
        amount * .014 * stopLag * Math.sin(phase - lock.index*.37),
        amount*(lock.side*sway*.65 + .032*trail - turn*.018 - lock.side*.09*stopLag));
    }
    for (const fold of folds) {
      const lag = Math.sin(phase*2 - .48 - fold.layer*.33) * gait;
      const flare = amp * (.035*lag + .095*value(m.dash) + .1*peak + .055*brake + .1*stopLag) / (fold.layer + 1);
      rotate(fold.key, -flare*fold.cos, 0, (sway*.22 + flare)*fold.sin);
    }

    const t = Math.max(0,value(m.gestureTime));
    const gesture = Object.hasOwn(poses,m.gesture) && t < .82 ? m.gesture : null;
    const weight = gesture ? smoothstep(t,0,.18) * (1-smoothstep(t,.48,.82)) : 0;
    // A long, quiet standing performance. Keep the clock frozen while the
    // player moves or interacts so the pose never races an action transition.
    const action = m.motionKey;
    const actionBusy = !!(value(action?.ski) || value(action?.glide) || value(action?.carve) ||
      value(action?.roll) || value(action?.wall) || value(action?.airKick) || value(action?.grab) ||
      value(action?.crouch) || value(action?.pushOff) || action?.traverse);
    const expressionBusy = speed >= .12 || !!m.airborne || actionBusy || !!m.gesture || !!m.interaction;
    const standing = speed < .12 && !m.airborne && !actionBusy && !m.gesture &&
      Math.abs(value(m.slide)) < .01 && !m.interaction;
    stillWeight = damp(stillWeight, standing ? 1 : 0, standing ? 1.35 : 8.5, dt);
    if (standing) stillTime += dt;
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
    if (stillWeight > .001) {
      const time = stillTime;
      const stillMotion = stillWeight * amp;
      const blinkPhase = time % 8.7;
      const blink = Math.max(0, 1 - Math.abs(blinkPhase - 7.9) / .12);
      setBlink(blink * stillWeight * amp);
      const breath = Math.sin(time * Math.PI * 2 / 4.8 - .35);
      const settle = Math.sin(time * Math.PI * 2 / 9.7 + .8);
      // Head and upper chest carry the breath, with a delayed, smaller hip response.
      rotate('C_Spine', stillWeight * (.006 + .009 * breath), 0, stillWeight * .002 * settle);
      rotate('C_Chest', stillWeight * (.006 * breath + .002 * settle));
      rotate('C_UpperChest', stillWeight * .004 * breath);
      rotate('C_Hips', stillWeight * .0015 * settle);
      // A small decaying follow-through makes a sudden stop feel physical,
      // then naturally resolves into the quiet idle breath.
      rotate('C_Spine', stillMotion * (.026 * stopLag), 0, -.018 * stillMotion * stopLag);
      rotate('C_Head', -stillMotion * .014 * stopLag, .012 * stillMotion * stopLag);

      // Periodically lower the gaze toward the held journal, then make a small
      // two-part horizon check. Smooth envelopes avoid a visibly looping head bob.
      const cycle = time % 18;
      const bookLook = smoothstep(cycle, 4.6, 5.5) * (1 - smoothstep(cycle, 7.1, 8.25));
      const horizonLook = smoothstep(cycle, 10.1, 11.0) * (1 - smoothstep(cycle, 13.1, 14.1));
      const glance = Math.sin((cycle - 10.8) * Math.PI / 3.1) * horizonLook;
      const microCycle = time % 6.4;
      const microGlance = smoothstep(microCycle, 1.25, 1.38) * (1 - smoothstep(microCycle, 1.58, 1.76));
      const microReturn = smoothstep(microCycle, 3.75, 3.9) * (1 - smoothstep(microCycle, 4.1, 4.28));
      rotate('C_Neck', stillMotion * (-.035 * bookLook + .018 * glance), .012 * stillMotion * glance);
      rotate('C_Head', stillMotion * (-.055 * bookLook + .027 * glance + .012 * microGlance - .008 * microReturn),
        stillMotion * (.045 * bookLook + .055 * glance + .028 * microGlance - .018 * microReturn));

      // Fine grip adjustments stay in the fingers and wrists, preserving hand placement.
      const page = Math.sin(time * Math.PI * 2 / 6.3 + .45);
      rotate('R_Hand', stillMotion * (.012 * page), 0, stillMotion * (.009 * page));
      rotate('L_Hand', stillMotion * (-.009 * page), stillMotion * .006 * page);
      for (const side of ['L_', 'R_']) {
        for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
          const phase = time * Math.PI * 2 / (7.1 + finger.length * .09) + (side === 'L_' ? .7 : 0) + finger.length * .23;
          const flex = .009 * Math.sin(phase) + .004 * Math.sin(phase * .53 + .6);
          for (const joint of [1, 2, 3]) rotate(`${side}${finger}${joint}`, stillMotion * flex * (joint === 1 ? 1 : .72));
        }
        const thumbPhase = time * Math.PI * 2 / 8.4 + (side === 'L_' ? 1.1 : 0);
        rotate(`${side}Thumb1`, stillMotion * .007 * Math.sin(thumbPhase));
        rotate(`${side}Thumb2`, stillMotion * .005 * Math.sin(thumbPhase + .4));
      }
      for (const hair of springHair) {
        const wave = Math.sin(time * .92 - hair.depth*.46 + hair.phase) * .012 + settle * .018;
        rotate(hair.key, stillMotion * (.009*breath + wave*.5), stillMotion * .004 * Math.sin(time*.6 + hair.phase),
          stillMotion * wave * (hair.depth === 0 ? .45 : 1));
      }
      for (const cloth of springSkirt) {
        const wave = Math.sin(time*.78 + cloth.phase + cloth.side*.42 - cloth.depth*.38);
        rotate(cloth.key, stillMotion * (.004*breath + .008*wave), 0,
          stillMotion * cloth.side * (.006*wave + .007*settle) / (cloth.depth + 1));
      }
    }
    // Facial controls are additive over authored baselines. auto gives a quiet
    // periodic smile and keeps the existing standing blink rhythm; talk shapes
    // alternate gently so the mouth does not freeze in one vowel.
    let blinkAmount = stillWeight > .001 ? Math.max(0, 1 - Math.abs((stillTime % 8.7) - 7.9) / .12) * stillWeight : 0;
    if (requestedExpression === 'blink') blinkAmount = Math.max(blinkAmount, Math.max(0, 1 - Math.abs((expressionTime % 2.8) - 1.1) / .14));
    if (requestedExpression === 'auto' && stillWeight < .001) blinkAmount = Math.max(blinkAmount, Math.max(0, 1 - Math.abs((expressionTime % 6.1) - 4.7) / .13));
    blinkAmount *= amp;
    setBlink(blinkAmount);
    const autoSmile = requestedExpression === 'auto' ? smoothstep(Math.sin(expressionTime * Math.PI * 2 / 13.5), .25, .95) * .2 : 0;
    const faceGain = amp * (requestedExpression === 'auto' ? .72 : 1);
    const joy = requestedExpression === 'smile' ? .62 : requestedExpression === 'excited' ? .78 : requestedExpression === 'dance' ? .3 : requestedExpression === 'wave' ? .25 : autoSmile;
    const angry = requestedExpression === 'angry' ? .62 : 0;
    const sorrow = requestedExpression === 'sad' ? .58 : 0;
    for (const [name, amount] of Object.entries({
      Fcl_ALL_Joy:joy, Fcl_EYE_Joy:joy*.46, Fcl_BRW_Joy:joy*.24, Fcl_MTH_Joy:joy*.34,
      Fcl_EYE_Surprised:requestedExpression === 'excited' ? .2 : 0,
      Fcl_MTH_Surprised:requestedExpression === 'excited' ? .12 : 0,
      Fcl_ALL_Angry:angry, Fcl_BRW_Angry:angry*.72, Fcl_EYE_Angry:angry*.55, Fcl_MTH_Angry:angry*.42,
      Fcl_ALL_Sorrow:sorrow, Fcl_BRW_Sorrow:sorrow*.62, Fcl_EYE_Sorrow:sorrow*.56, Fcl_MTH_Sorrow:sorrow*.4,
    })) morph(name, amount * faceGain);
    if (requestedExpression === 'talk') {
      const syllable = (Math.sin(expressionTime * 8.4) + 1) * .5;
      morph('Fcl_MTH_A', faceGain * (.12 + .28 * syllable));
      morph('Fcl_MTH_O', faceGain * (.08 + .2 * (1 - syllable)));
      morph('Fcl_MTH_E', faceGain * .08 * (1 - Math.abs(syllable - .5) * 2));
    }

    // Dance and wave are looping performance layers. They yield completely to
    // locomotion, traversal, reading gestures, and airtime; reduced mode keeps
    // their shape but limits excursion for accessibility.
    const bodyExpression = (requestedExpression === 'dance' || requestedExpression === 'wave') && !expressionBusy;
    if (bodyExpression) {
      const phase = expressionTime * (requestedExpression === 'dance' ? 1.55 : 1.9);
      const groove = requestedExpression === 'dance' ? Math.sin(phase) : 0;
      const sway = requestedExpression === 'dance' ? Math.sin(phase * .5) : 0;
      const level = amp * (m.reduced ? .42 : 1);
      rotate('C_Hips', 0, .12 * sway * level, .035 * groove * level);
      rotate('C_Spine', .025 * Math.sin(phase * 2) * level, -.06 * sway * level, -.1 * sway * level);
      rotate('C_Chest', .018 * Math.sin(phase * 2 + .5) * level, .045 * sway * level, -.055 * sway * level);
      rotate('C_Head', -.025 * Math.sin(phase * 2 - .35) * level, .035 * sway * level, .035 * sway * level);
      if (requestedExpression === 'dance') {
        rotate('L_UpperArm', (-.23 + .11 * Math.sin(phase + .2)) * level, 0, .17 * Math.sin(phase) * level);
        rotate('L_LowerArm', (-.24 + .12 * Math.sin(phase + .8)) * level);
        rotate('R_UpperArm', .12 * Math.sin(phase + Math.PI) * level, 0, -.12 * Math.sin(phase + Math.PI) * level);
        rotate('R_LowerArm', (-.12 + .08 * Math.sin(phase + 1.2)) * level);
        for (const sign of [1,-1]) {
          const side = sign > 0 ? 'L_' : 'R_';
          rotate(`${side}UpperLeg`, .055 * Math.sin(phase + (sign > 0 ? 0 : Math.PI)) * level);
          rotate(`${side}Foot`, .035 * Math.sin(phase * 2 + (sign > 0 ? 0 : Math.PI)) * level);
        }
        rotate('L_Hand', .025 * Math.sin(phase * 2) * level, .018 * Math.sin(phase) * level, -.02 * Math.sin(phase * 2) * level);
        // Keep the book hand settled and let only fingers softly follow through.
        rotate('R_Hand', .008 * Math.sin(phase) * level, 0, -.006 * Math.sin(phase) * level);
      } else {
        const side = m.character === 'claude' ? 'L_' : 'R_';
        const other = side === 'L_' ? 'R_' : 'L_';
        const wave = Math.sin(phase), lift = .5 + .5 * Math.sin(phase * .5 - .8);
        rotate(`${side}UpperArm`, -.95 * lift, .04 * wave, side === 'L_' ? .12 : -.12);
        rotate(`${side}LowerArm`, -.42 + .14 * wave);
        rotate(`${side}Hand`, .03 * wave, .06 * wave, (side === 'L_' ? -.14 : .14) * wave);
        rotate(`${other}UpperArm`, .035 * Math.sin(phase));
        for (const finger of ['Index','Middle','Ring','Little']) rotate(`${side}${finger}1`, .02 * Math.sin(phase + finger.length));
      }
    }
    // Secondary bones in the Gemini VRM use J_Sec_Hair* and J_Sec_*Skirt*
    // names; Claude's source uses Silk/Fold. Drive whichever rig is present.
    for (const hair of springHair) {
      const depth = hair.depth + 1;
      const wave = Math.sin(phase*1.55 - depth*.48 + hair.phase);
      const gust = .055*value(m.dash) + .075*stopLag + .055*peak + .035*brake;
      const ampHair = amp * (1 / (1 + .22 * hair.depth));
      rotate(hair.key, ampHair * (.018*wave + gust*.68), ampHair * (.014*Math.sin(phase + hair.phase)),
        ampHair * (.022*wave + sway*.42 + turn*.008 + gust*.46));
    }
    for (const cloth of springSkirt) {
      const gaitWave = Math.sin(phase*2 - cloth.depth*.55 + cloth.phase + cloth.side*.6) * gait;
      const kick = value(sport?.pushOff) + value(sport?.airKick);
      const flare = amp * (.045*gaitWave + .09*value(m.dash) + .11*peak + .065*brake + .11*stopLag + .08*kick);
      rotate(cloth.key, flare * (cloth.region === 'Front' ? -.72 : cloth.region === 'Back' ? .46 : -.24),
        cloth.side * .018 * turn, cloth.side * flare * (cloth.region === 'Side' ? .8 : .48) / (cloth.depth + 1));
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
    return { gesture, weight, stillWeight, stillTime, stopLag,
      secondaryBones:{ hair:springHair.length, skirt:springSkirt.length, silk:locks.length, fold:folds.length,
        total:springHair.length+springSkirt.length+locks.length+folds.length },
      phase:!gesture ? 'idle' : t < .18 ? 'windup' : t < .48 ? 'peak' : 'release' };
  }
  return { before, after, boneCount:rig.size, dispose() { before(); disposed = true; } };
}
