import { advanceMotion, createMotion, cycleLength, queueMove } from '../aurora-motion.js';

// These short, in-place clips replay real inputs through the game integrator.
// Bake once on first use. The public sampler remains seekable and stateless.
const clips = new Map();
const hz = 120;
const flat = () => 0;
function bake(name) {
  const m = createMotion();
  const p = { x:0, z:0, yaw:0, jetpackHeight:0, jetpackVel:0 };
  const keys = new Set(['ShiftLeft']);
  const frames = [];
  const ticks = { jump:222, brake:318, slide:254, chain:348 }[name];
  for (let i = 0; i < ticks; i++) {
    if (name !== 'jump' && i === 12) keys.add('KeyW');
    if (name === 'brake') {
      if (i === 111) keys.delete('KeyW');
      if (i === 164) keys.add('KeyS');
      if (i === 240) keys.delete('KeyS');
    } else if (name === 'jump') {
      if (i === 39) queueMove(m,'Space');
    } else {
      if (i === 82) queueMove(m,'KeyZ');
      if (name === 'chain' && i === 121) queueMove(m,'Space');
      if (i === ticks - 53) keys.delete('KeyW');
    }
    advanceMotion(p,m,keys,1/hz,1,false,flat,[]);
    frames.push({
      gait: Math.min(1,m.speed / 5.5), sprint:m.sprint, stride:m.stride,
      forward:m.forward, slide:m.slide, airborne:m.airborne, landing:m.landing,
      impactPeak:m.impactPeak, vertical:p.jetpackVel, lift:p.jetpackHeight * .25,
    });
  }
  clips.set(name,frames);
  return frames;
}
const ease = u => {
  const x = Math.min(1,Math.max(0,u));
  return x*x*(3 - 2*x);
};


// Character inspection uses the game rig without moving the player, advancing
// a trial or sending survey events. The jump is scaled to the portrait frame.
export function samplePose(preview, yaw) {
  const { name } = preview;
  const elapsed = Number.isFinite(preview.elapsed) ? Math.max(0,preview.elapsed) : 0;
  const pose = { yaw, motionKey:preview, lift:0, gait:0, stride:0, forward:0, strafe:0 };
  if (name === 'run' || name === 'jog' || name === 'side') {
    const lateral = name === 'side';
    const sprinting = name === 'run';
    const speed = lateral || !sprinting ? 6.4 : 10.6;
    const stride = cycleLength(sprinting ? 1 : 0);
    const duration = (lateral ? 2 : sprinting ? 4 : 3) * stride / speed;
    const phase = elapsed % (duration + .85);
    const sign = Math.floor(elapsed / (duration + .85)) % 2 ? -1 : 1;
    if (phase < duration) {
      pose.gait = 1;
      pose.sprint = sprinting ? 1 : 0;
      pose.forward = lateral ? 0 : 1;
      pose.strafe = lateral ? sign : 0;
    }
    pose.stride = Math.min(phase, duration) * speed * 2 * Math.PI / stride;
  } else if (name === 'turn') {
    const t = elapsed % 3.2;
    // Dwell at each end of the sweep. The driver supplies the weight shift.
    pose.yaw += 1.65 * (ease((t-.16)/.38) - 2*ease((t-1.02)/.58) + ease((t-2.23)/.47));
    pose.pitch = .10 * Math.sin(t * 2 * Math.PI / 3.2);
  } else if (name === 'jump' || name === 'brake' || name === 'slide' || name === 'chain') {
    const clip = clips.get(name) ?? bake(name);
    Object.assign(pose, clip[Math.floor(elapsed * hz) % clip.length]);
  } else if (name !== 'idle') {
    pose.gesture = name;
    pose.gestureTime = elapsed % 2.3;
  }
  return pose;
}
