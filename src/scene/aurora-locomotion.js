import * as THREE from 'three';
import { cycleLength } from '../aurora-motion.js';
import { applySurveyGesture } from './aurora-gestures.js';
import { createSurveyHands } from './aurora-hands.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
const TAU = 2 * Math.PI;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const unit = n => Number.isFinite(n) ? clamp(n, 0, 1) : 0;
const signed = n => Number.isFinite(n) ? clamp(n, -1, 1) : 0;

// Aim the leg plane around Z before bending the hip and knee around X.
// Cancel both parent rotations at the ankle, then align the sole to the floor.
function plantFoot(leg, foot, hipY, thigh, shin) {
  const { hip, knee, ankle } = leg;
  const dy = hipY - foot.y;
  const drop = Math.hypot(foot.x, dy);
  const d = clamp(Math.hypot(drop, foot.z), Math.abs(thigh - shin) + .001, thigh + shin - .001);
  const upper = Math.acos(signed((thigh ** 2 + d ** 2 - shin ** 2) / (2 * thigh * d)));
  const lower = Math.acos(signed((thigh ** 2 + shin ** 2 - d ** 2) / (2 * thigh * shin)));
  hip.rotation.set(Math.atan2(-foot.z, drop) + upper, 0, Math.atan2(foot.x, dy), 'ZXY');
  knee.rotation.x = lower - Math.PI;
  // The patella follows the bisector of the thigh and shin. Slide the
  // cap out over the bending joint to keep it clear of both rigid shells.
  leg.patella.rotation.x = -.5 * knee.rotation.x;
  leg.patella.position.z = -.0025 * (1 - Math.cos(knee.rotation.x));
  foot.angles.set(foot.pitch, foot.yaw, foot.roll, 'YXZ');
  foot.sole.setFromEuler(foot.angles);
  ankle.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert().multiply(foot.sole);
}

function makeFoot() {
  return { x:0, y:.08, z:0, pitch:0, roll:0, yaw:0, oldX:0, oldY:.08, oldZ:0, oldPitch:0, anchorX:0, anchorZ:0, pinned:false,
    angles:new THREE.Euler(), sole:new THREE.Quaternion() };
}

export function createPoseDriver(root, frame, torso, helmet, arms, legs, { lumbar, blades, jets, indicator }, hipHeight, thigh, shin, gloveMaterial) {
  const hands = createSurveyHands(root, arms, gloveMaterial);
  const feet = [makeFoot(), makeFoot()];
  const joints = [torso, helmet, ...arms.flatMap(arm => [arm.shoulder, arm.elbow, arm.wrist])];
  const outgoing = joints.map(() => new THREE.Quaternion());
  let upperAge = 1, nozzleOpen = 0;
  let flying = 0, impact = 0, bodyYaw = 0, turning = 0, turnPhase = 0;
  let turnLead = 0, bank = 0, slideLead = -1, airLead = -1, brace = 1, lastAir = false;
  let caught = 0, takeoff = 0, lastLow = 0, lastLift = 0, push = 0, facing = 1;
  let previousView = 0, departing = false, touchdown = false;
  let oldHeading = 0, oldHeight = hipHeight, oldSide = 0, transition = 0, duration = 0;
  let lastForward = 0, lastSide = 0, run = 0, brake = 0, start = 0, stopAge = 1;
  let active = false, lastKey, lastSprint = 0, ready = false, poseFast = 0;
  let resting = 0, fatigue = 0, lowerSway = 0;
  return ({
    time = 0, dt = 0, stride = 0, gait = 0, airborne = false, thrust = false, wind = 0,
    sprint = 0, slide = 0, dash = 0, strafe = 0, forward = 0, landing = 0, impactPeak = 0,
    vertical = 0, reduced = false, yaw = 0, pitch = 0, ground, motionKey, gesture, gestureTime = 0, resume = false,
  } = {}) => {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .25);
    const walk = unit(gait), fast = unit(sprint), slideWeight = unit(slide), burst = unit(dash);
    const side = signed(strafe), fwd = signed(forward);
    const speedY = Number.isFinite(vertical) ? clamp(vertical, -18, 18) : 0;
    const detail = reduced ? .38 : 1;
    const air = airborne || thrust;
    const moving = walk > .05 && !air;
    const phase = Number.isFinite(stride) ? stride : 0;
    const reset = !ready || lastKey !== motionKey || resume;
    // The camera and controls leave a slide immediately. Unfold the tucked
    // leg over a short extension instead of pulling the hip up in one frame.
    const low = reset || air ? slideWeight : Math.max(slideWeight, lastLow - step * 6.8);
    if (reset) {
      nozzleOpen = 0;
      ready = true;
      lastKey = motionKey;
      previousView = bodyYaw = oldHeading = yaw;
      departing = touchdown = false;
      upperAge = 1;
      turnLead = bank = caught = takeoff = push = transition = duration = 0;
      lastAir = air;
      lastLow = low;
      lastLift = speedY;
      slideLead = airLead = -1;
      facing = fwd < -.2 ? -1 : 1;
      for (const foot of feet) foot.pinned = false;
      turnPhase = turning = run = brake = start = impact = lowerSway = fatigue = resting = 0;
      flying = air ? 1 : 0;
      lastForward = fwd;
      lastSide = side;
      lastSprint = poseFast = 0;
      active = false;
      stopAge = 1;
    }

    // Only the skeleton has inertia. Key presses and camera rotation stay direct.
    const heading = Math.atan2(-side * (fwd < -.2 ? -1 : 1), Math.abs(fwd));
    const hipAim = yaw + clamp(heading, -1.12, 1.12) * walk;
    const prevYaw = bodyYaw;
    const lag = angle(hipAim - bodyYaw);
    // Rate limiting the *change*, rather than bounding the remaining angle,
    // also works on an instant 180-degree flick across the +/- pi boundary.
    const rate = moving ? 17 : 13;
    const twist = clamp(lag * (1 - Math.exp(-(moving ? 23 : 14) * step)), -rate * step, rate * step);
    bodyYaw = angle(bodyYaw + twist);
    root.rotation.y = bodyYaw;
    const offset = angle(bodyYaw - yaw);
    turnLead = damp(turnLead, clamp(-offset,-.93,.93), 28, step);
    const cos = Math.cos(offset), sin = Math.sin(offset);
    const along = cos * fwd - sin * side;
    const across = cos * side + sin * fwd;
    const turnSpeed = step > 0 ? clamp(twist / step, -8, 8) : 0;
    turning = damp(turning, moving || air ? 0 : turnSpeed, 17, step);
    bank = damp(bank, moving ? turnSpeed / 8 : 0, 12, step);
    turnPhase += Math.abs(turning) * step * 4.4;
    const pivot = unit(Math.abs(turning) * .45) * (1 - walk) * (1 - low);
    const reversed = moving && active && fwd * lastForward + side * lastSide < -.25;
    const plant = !moving && active && !air;
    const starting = moving && !active && !lastAir;
    const launch = air && (!lastAir || speedY - lastLift > 5);
    const touch = !air && (lastAir || impactPeak > 0);
    const slidingIn = low > .09 && lastLow <= .09 && !air;
    const cutting = moving && active && (Math.abs(fwd-lastForward) + Math.abs(side-lastSide) > .85
      || Math.abs(angle(yaw - previousView)) > .54);
    previousView = yaw;
    if (plant || reversed) {
      stopAge = 0;
      brake = .65 + .35 * lastSprint;
      brace = feet[0].y <= feet[1].y ? -1 : 1;
    }
    if (starting) {
      start = 1;
      stopAge = 1;
    }
    if (slidingIn) slideLead = feet[0].z <= feet[1].z ? -1 : 1;
    if (launch) {
      airLead = lastAir ? -airLead : lastLow > .2 ? slideLead : feet[0].z <= feet[1].z ? -1 : 1;
      takeoff = 1;
      impact = caught = 0;
    }
    if (air) stopAge = 1;
    // Retain the outgoing pose only at discontinuities. Never low-pass a
    // steady stride, which would drag a supporting foot through the ground.
    if (!reset && (plant || reversed || starting || launch || touch || slidingIn || cutting)) {
      if (!cutting || reversed) {
        upperAge = 0;
        for (let i=0; i<joints.length; i++) outgoing[i].copy(joints[i].quaternion);
      }
      departing = starting && !slidingIn;
      touchdown = touch;
      oldHeading = prevYaw;
      oldHeight = frame.position.y;
      oldSide = frame.position.x;
      duration = plant ? .225 : reversed ? .113 : touch ? .09 : launch ? .095 : slidingIn ? .105 : .085;
      transition = duration;
      for (const foot of feet) {
        foot.oldX = foot.x + oldSide;
        foot.oldY = foot.y;
        foot.oldZ = foot.z;
        foot.oldPitch = foot.pitch;
      }
    }
    lastAir = air;
    lastLow = low;
    lastLift = speedY;
    active = moving;
    if (moving) {
      lastForward = fwd;
      lastSide = side;
      lastSprint = fast;
    }
    stopAge += step;
    transition = Math.max(0,transition - step);
    const mix = transition > 0 ? smoothstep(transition / duration,0,1) : 0;
    const yawDelta = angle(bodyYaw - oldHeading);
    const unwind = Math.cos(yawDelta), drift = Math.sin(yawDelta);
    const arrest = 1 - smoothstep(stopAge, 0, .275);
    brake *= Math.exp(-9 * step);
    start *= Math.exp(-11 * step);
    takeoff *= Math.exp(-7 * step);
    run = damp(run, walk, moving ? 30 : 16, step);
    poseFast = damp(poseFast, fast, moving ? 12 : 16, step);
    fatigue = damp(fatigue, fast * walk, walk ? 1.5 : .78, step);
    resting = moving || air || pivot > .1 ? 0 : resting + step;
    flying = damp(flying, air ? 1 : 0, air ? 25 : 36, step);
    // Capture even a short contact inside one long physics frame. Compression
    // builds over several samples and unloads before the next push-off.
    caught = air ? 0 : Math.max(unit(impactPeak), unit(landing), caught * Math.exp(-12 * step));
    impact = damp(impact, caught, caught > impact ? 29 : 15, step);
    const grounded = 1 - flying;
    const strideDrive = walk * grounded * (1 - low);
    const drive = Math.max(run, walk * (departing && mix > 0 ? .32 : .78)) * grounded * (1 - low);
    const rest = smoothstep(resting, .24, .95) * grounded * (1 - low);
    const breath = Math.sin(time * 2.35) * (.008 + .005 * fatigue) * rest * detail;
    const shift = rest * Math.sin(time * .93) * detail;
    // Keep a small natural counter-motion, without sweeping the rigid
    // flight unit across the silhouette on every step. Turning, banking,
    // sliding and gestures still have their own independent rotations.
    const straight = smoothstep(Math.abs(fwd),.45,.95) * (1 - Math.abs(side));
    const footfall = Math.sin(phase);
    const bounce = Math.sin(phase * 2);
    const crouch = impact * (.194 - .042 * low);
    const cycle = cycleLength(fast);
    const halfStance = .378 / cycle;
    // Jog stays low and economical; sprint gets a clearer flight/recovery arc.
    const hipRun = .746 + (.088 + .018 * poseFast) * footfall ** 2 + .020 * poseFast;
    const turnStep = Math.sin(turnPhase) * pivot;
    const braking = arrest * (1 - walk);
    const stand = hipHeight + (hipRun - hipHeight) * strideDrive;
    const targetY = stand - low * .49 - crouch + flying * (.014 - .060 * takeoff)
      - brake * .104 - start * .018 - braking * .060
      - Math.abs(turnStep) * .034 - rest * .020 + breath;
    const baseY = lerp(targetY,oldHeight,mix * (air ? .80 : departing ? .9 : .73));
    const shiftX = -.022 * side * drive - Math.cos(phase) * strideDrive * lerp(.027,.012,straight)
      + shift * .044 - turnStep * .050 + brace * braking * .051
      - slideLead * low * .064 + bank * drive * .035;
    frame.position.x = lerp(shiftX,oldSide,mix);
    let hipY = baseY;
    const headingCos = Math.cos(bodyYaw), headingSin = Math.sin(bodyYaw);
    const direction = (along < -.2 || (!moving && lastForward < -.2)) ? -1 : 1;
    facing = damp(facing, direction, 26, step);
    const swingSign = facing;
    const fall = flying * unit(-speedY / 6);
    const tuck = unit((speedY + 6) / 10);
    push = damp(push,air ? 0 : brake * (lastForward < -.2 ? -1 : 1), 22, step);
    const footing = typeof ground === 'function' && !air;
    // Each foot samples its own height and the local slope beneath the sole.
    // Flat floating pads use the zero plane of the rig instead of the terrain.
    for (let i=0; i<2; i++) {
      const foot = feet[i], sign = i ? 1 : -1;
      const t = ((phase / TAU + i * .5 + halfStance) % 1 + 1) % 1;
      const planted = t <= 2 * halfStance;
      const u = planted ? 0 : (t - 2 * halfStance) / (1 - 2 * halfStance);
      const sweep = Math.sin(u * Math.PI);
      const reach = planted ? cycle * (t - halfStance) :
        .378 * (1 - 2 * u*u * (3 - 2*u)) + (cycle - .756) * u * (1-u) * (1-2*u);
      // Raise the recovering heel and fold it sooner in a sprint. These terms
      // only affect swing (sweep is zero at both stance boundaries), preserving
      // planted-foot world locking and the existing contact solver.
      const heelLift = sweep * (.400 + .200 * poseFast + (.120 + .060 * poseFast) * Math.cos(Math.PI * u));
      const liftStep = Math.max(0, sign * turnStep);
      const lead = sign === slideLead;
      const front = sign === airLead;
      const support = sign === brace;
      const hipX = legs[i].hip.position.x;
      let x = -across * reach * walk + sign * (.026 * (1 - walk) + .16 * Math.abs(across));
      let z = along * reach * walk + sign * (1 - walk) * (.05 + .065 * turnStep);
      let y = heelLift * walk + liftStep * .134;
      // One extended heel and a folded, turned-out trailing leg. The pelvis
      // goes toward the tucked leg and the opposite arm counterbalances it.
      x = lerp(x, sign * (lead ? .054 : .135),low);
      z = lerp(z, lead ? -.665 : .252,low);
      y *= 1 - low;
      if (mix > 0 && !(departing && planted)) {
        // Transform the previous footprint back into the new hip basis.
        const px = hipX + foot.oldX;
        const hold = braking > 0 && support ? smoothstep(mix,0,.65) : mix;
        x = lerp(x,px * unwind - foot.oldZ * drift - hipX,hold);
        z = lerp(z,foot.oldZ * unwind + px * drift,hold);
        const settle = air ? .58 : braking && !support ? mix : 1;
        y = lerp(y,Math.max(0,foot.oldY - .08),hold * settle);
        y += Math.sin(hold * Math.PI) * braking * (support ? .014 : .084);
      }
      if (touchdown && mix > 0 && front) y *= 1 - smoothstep(mix,.1,.48);
      // During a stationary pivot the loaded boot stays at its world anchor.
      // Once it lifts, the other side takes the weight. Bound the correction
      // to avoid crossing the legs after a rapid mouse turn.
      if (pivot > .06 && !air && liftStep < .68 && mix === 0) {
        if (!foot.pinned) {
          foot.anchorX = (hipX+x) * headingCos + z * headingSin;
          foot.anchorZ = z * headingCos - (hipX+x) * headingSin;
          foot.pinned = true;
        }
        const lock = smoothstep(pivot,.06,.45) * (1 - smoothstep(liftStep,0,.68));
        x += clamp(foot.anchorX*headingCos - foot.anchorZ*headingSin - hipX - x,-.083,.083) * lock;
        z += clamp(foot.anchorZ*headingCos + foot.anchorX*headingSin - z,-.14,.14) * lock;
      } else foot.pinned = false;
      // Keep feet on their side of the body when the player abruptly reverses.
      x = sign * Math.max(-.105, sign * x);
      let height = 0, tilt = 0, slopeRoll = 0;
      if (footing) {
        const hx = legs[i].hip.position.x + x;
        const wx = root.position.x + hx * headingCos + z * headingSin;
        const wz = root.position.z - hx * headingSin + z * headingCos;
        const floor = ground(wx, wz);
        height = clamp(floor - root.position.y, -.20, .20);
        const toe = ground(wx - headingSin * .16, wz - headingCos * .16);
        const edge = ground(wx + headingCos * .11, wz - headingSin * .11);
        tilt = clamp(Math.atan2(toe - floor, .16), -.42, .42);
        slopeRoll = clamp(Math.atan2(edge - floor, .11), -.39, .39);
      }
      // Ascent leads with one knee, then the downhill boot reaches out.
      // At touchdown let the support meet the floor before the recovery leg.
      const flightWeight = air ? flying : 0;
      foot.x = lerp(x - frame.position.x, sign * (.047 + .035 * tuck),flightWeight);
      foot.z = lerp(z,front ? -.18 - .135*tuck : .14 + .205*tuck,flightWeight);
      const freeY = baseY - .812 + (front ? .26 : .34) * tuck + (front ? 0 : .098);
      foot.y = lerp(.080 + height + y,Math.max(.08, freeY),flightWeight);
      const align = grounded * (1 - sweep * walk) * (1 - low);
      const ankle = tilt * align - sweep * (.50 + .24 * Math.cos(Math.PI * u) + poseFast * (.10 + .15 * Math.cos(Math.PI * u))) * strideDrive
        - flying * (front ? .16 : .50) + (lead ? .28 : -.16) * low;
      foot.pitch = lerp(ankle,foot.oldPitch,mix);
      foot.roll = slopeRoll * align - (lead ? 0 : sign * low * .21);
      foot.yaw = -sign * .09 * (1 - walk) + turnLead * .24 * pivot - sign * low * (lead ? .07 : .54);
      if (!air && y < .24) {
        const available = Math.sqrt(Math.max(0, (thigh + shin - .001) ** 2 - foot.z ** 2 - foot.x ** 2));
        // Begin loading the hip while the foot is still approaching. A hard
        // height threshold would snap the pelvis down just before contact.
        const reachY = Math.max(baseY - .19, foot.y + available);
        hipY = Math.min(hipY, lerp(reachY,baseY,smoothstep(y,.005,.24)));
      }
    }
    frame.position.y = hipY;
    for (let i=0; i<2; i++) plantFoot(legs[i],feet[i],hipY,thigh,shin);

    // The spine absorbs part of the periodic vertical excursion, without
    // touching foot targets, support, root height, or the impact impulse.
    const extension = clamp(.791 + .028 * poseFast - hipY, -.052, .052);
    torso.position.y = extension * .57 * straight * strideDrive * (1 - impact) * (1 - mix);
    const counter = Math.sin(phase + .45) * drive * swingSign;
    lowerSway = damp(lowerSway, side * walk, 14, step);
    const reachBack = push;
    const look = signed(pitch) * .66;
    torso.rotation.set(
      -(.17 + poseFast * .25) * drive * swingSign - burst * .24 + low * .16
        + flying * (.055 - .22*tuck) - crouch * 1.48 + breath * 1.8 - start * .11 * swingSign
        + reachBack * .33 - rest * (.037 + fatigue * .14) + look * .23,
      counter * lerp(.22 + poseFast * .10, .065 + poseFast * .026,straight) + turnLead * .395 + shift * .086 + slideLead * low * .39 - airLead * flying * .17,
      bounce * drive * lerp(.045 + poseFast * .018,.013 + poseFast * .005,straight) * detail + signed(wind) * .014 - lowerSway * .14
        + shift * .04 + turnStep * .064 - brake * lastSide * .13 + bank * drive * .19 + slideLead * low * .27,
    );
    const glance = rest * detail * smoothstep(resting, 1.6, 3.2);
    helmet.rotation.set(
      look - torso.rotation.x * .73 + breath - fall * .20 - crouch * .46,
      Math.sin(time * .81) * .20 * glance - torso.rotation.y * .72 + turnLead * .82,
      -torso.rotation.z * .64 - lowerSway * .035,
    );
    for (let i=0; i<2; i++) {
      const arm = arms[i], sign = i ? 1 : -1;
      // The elbow follows the upper arm and the wrist trails the elbow.
      // Distinct phases keep the silhouette fluid when viewed in profile.
      const armPhase = phase + i * Math.PI + .48;
      const armSwing = Math.sin(armPhase) * drive * swingSign;
      const fold = Math.sin(armPhase - .31) * drive * swingSign;
      const recovery = Math.cos(armPhase - .22) * drive * swingSign;
      // Jog keeps the hands close and the elbows soft. Sprint uses a larger
      // opposing pump with a more visible elbow fold on the forward recovery.
      // Draw the elbows in when carving a turn so the hand does not whip
      // past the torso during a fast reversal.
      const pump = (.70 + .42 * poseFast) * armSwing * (1 - .13 * Math.abs(bank));
      arm.shoulder.position.y = .530 + (.006 + .006 * poseFast) * recovery;
      arm.shoulder.position.z = .011 - (.011 + .009 * poseFast) * armSwing;
      const balance = fall * .57 + impact * .39 + brake * .22 + Math.abs(turnStep) * .16;
      const sweepArm = (sign === airLead ? -.79 : .63) * flying * (.34 + .66 * tuck);
      const braceArm = (sign === slideLead ? -1.04 : .43) * low;
      arm.shoulder.rotation.set(
        pump - (.24 + .34 * poseFast) * drive + sweepArm + braceArm + impact * .46 + reachBack * .27
          + sign * turnStep * .34 + sign * shift * .082 - start * .13,
        sign * (.05 + drive * .11 + .09 * armSwing) - lowerSway * .10,
        sign * (.11 + drive * .10 + flying * .27 + low * .38 + balance) - lowerSway * .10 + shift * .032,
      );
      arm.elbow.rotation.set(.14 + drive * (.88 + .23 * poseFast + (.13 + .20 * poseFast) * fold)
        + flying * (.41 + .43 * tuck) + burst * .12 + low * .44 + impact * .37 + brake * .34
        + rest * .065 + breath * 2,0,0);
      arm.wrist.rotation.set(-.09 * recovery, sign * .10 * fold,
        sign * (.04 + Math.sin(time * 1.5 + i) * .025 * detail + .038 * armSwing));
      jets[i].visible = Boolean(thrust) || burst > .04 || (flying > .72 && speedY > .5);
      jets[i].scale.set(1, .78 + burst * .36 + fast * .12
        + Math.sin(time * 47 + i * 1.7) * .10 * detail + Math.cos(time * 31 - i) * .06 * detail, 1);
    }
    const strength = grounded * (1 - low) * (1 - burst) * (1 - drive);
    if (gesture) applySurveyGesture(arms,torso,helmet,gesture,gestureTime,strength);
    // Crossfade shoulder and torso orientation on state edges only. Keep
    // ongoing locomotion, looking and arm gestures on their original clock.
    upperAge += step;
    if (upperAge < .094 && !gesture) {
      const weight = 1 - smoothstep(upperAge,0,.094);
      for (let i=0; i<joints.length; i++) joints[i].quaternion.slerp(outgoing[i],weight);
    }
    // Read the final pose after gesture and transition blending. The hip
    // ring stays on the lower frame even when the upper torso pitches forward.
    lumbar.quaternion.identity().slerp(torso.quaternion,.63);
    lumbar.position.y = torso.position.y * .44;
    lumbar.scale.y = clamp(1 + 2.15 * torso.position.y - .11 * impact, .84, 1.08);
    nozzleOpen = damp(nozzleOpen,jets[0].visible ? 1 : 0,19,step);
    indicator.scale.y = .22 + .78 * nozzleOpen;
    for (let i=0;i<2;i++) {
      const sign = i ? 1 : -1;
      const shoulder = arms[i].shoulder;
      const reach = Math.sin(shoulder.rotation.x);
      const lift = Math.abs(Math.sin(shoulder.rotation.z));
      // Open the lower return away from the nozzle while keeping the
      // shoulder pivot seated. Arm recovery still drives each side.
      blades[i].rotation.set(-.095 * reach - .055 * nozzleOpen, sign * .135 * reach,
        sign * (.09 * lift + .065 * nozzleOpen));
      blades[i].position.y = .102 + .55 * (shoulder.position.y - .530) + .008 * lift;
      blades[i].position.z = .002 - .006 * reach;
      jets[i].parent.rotation.set(-.15 - .31 * nozzleOpen,0,sign * (.055 + .20 * nozzleOpen));
    }
    hands(gesture,gestureTime,strength,drive,flying,reduced);
  };
}
