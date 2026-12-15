const DURATION = 1.6;
const TAU = Math.PI * 2;

const clamp01 = value => Math.max(0, Math.min(1, value));
const smooth = value => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

function envelope(elapsed) {
  if (!Number.isFinite(elapsed) || elapsed <= 0 || elapsed >= DURATION) return 0;
  return smooth(elapsed / 0.24) * (1 - smooth((elapsed - 1.34) / 0.26));
}

function addEuler(rotation, x, y, z, factor) {
  rotation.x += x * factor;
  rotation.y += y * factor;
  rotation.z += z * factor;
}

/** Add a short, layered survey gesture to the already posed upper body. */
export function applySurveyGesture(arms, torso, helmet, action, elapsed, weight) {
  if (!Array.isArray(arms) || arms.length < 2 || !torso?.rotation || !helmet?.rotation) return;
  const strength = Number.isFinite(weight) ? clamp01(weight) : 0;
  const fade = envelope(elapsed) * strength;
  if (fade <= 0) return;

  const t = clamp01(elapsed / DURATION);
  const settle = smooth(Math.min(t / 0.24, (1 - t) / 0.1625));
  const left = arms[0];
  const right = arms[1];
  if (!left?.shoulder?.rotation || !left?.elbow?.rotation || !left?.wrist?.rotation
      || !right?.shoulder?.rotation || !right?.elbow?.rotation || !right?.wrist?.rotation) return;

  let ls = [0, 0, 0], le = [0, 0, 0], lw = [0, 0, 0];
  let rs = [0, 0, 0], re = [0, 0, 0], rw = [0, 0, 0];
  let body = [0, 0, 0], head = [0, 0, 0];

  if (action === 'scan') {
    // Bring the scanner into view; the right fingertips settle beside its cuff.
    ls = [0.69, -0.32, 0.34]; le = [1.39, -0.14, 0.12]; lw = [-0.12, -0.12, 0.12];
    const tap = smooth((t-.23)/.16) * (1 - smooth((t-.57)/.14));
    rs = [0.67, 0.21 + .12 * tap, -0.39]; re = [1.26 + .12 * tap, 0.12, -0.05]; rw = [0.04, 0.08, -0.08];
    body = [-0.045, 0, -0.012]; head = [-0.41, 0.13, -0.045];
  } else if (action === 'sample') {
    // A compact right-hand reach, then draw the sample back toward the sternum.
    const reach = smooth((t - 0.12) / 0.40) * (1 - smooth((t - 0.62) / 0.30));
    const retract = smooth((t - 0.60) / 0.34);
    rs = [1.34 * reach + 0.54 * retract, -0.02, -0.10 * reach];
    re = [0.12 * reach + 1.42 * retract, 0, 0];
    rw = [-0.10 * reach + 0.14 * retract, 0, 0.05];
    ls = [0.28, 0, 0.20]; le = [0.78, 0, 0.02]; lw = [-0.08, 0, 0];
    body = [-0.16 * reach, 0.27 * reach, 0.06 * reach];
    head = [-0.08 * reach - 0.04 * retract, 0.08, -0.015];
  } else if (action === 'tune') {
    // Both hands float forward at chest height, with small opposing controls.
    ls = [0.94, -0.05, 0.23]; le = [0.86, 0.02, 0.02]; lw = [-0.04, 0.05, 0.04];
    rs = [0.94, 0.05, -0.23]; re = [0.86, -0.02, -0.02]; rw = [-0.04, -0.05, -0.04];
    const pulse = Math.sin(TAU * 1.8 * t) * 0.15;
    ls[0] += pulse;
    rs[0] -= pulse;
    lw[1] += pulse;
    rw[1] -= pulse;
    body = [-0.035, 0, 0]; head = [-0.10, 0, 0];
  } else if (action === 'call') {
    // Right forearm lifts into a restrained, friendly wave.
    const wave = Math.sin(TAU * 2.2 * t) * settle;
    rs = [1.91, 0.03, 0.52]; re = [1.11, 0, 0.30 * wave];
    rw = [-0.05, wave * 0.16, wave * 0.23];
    ls = [0.12, 0, 0.06]; le = [0.30, 0, 0];
    body = [0, 0, 0.012 * wave]; head = [0.20, -0.29, 0.04 * wave];
  } else {
    return;
  }

  const blend = fade * settle;
  for (const [arm, shoulder, elbow, wrist] of [
    [left, ls, le, lw], [right, rs, re, rw],
  ]) {
    addEuler(arm.shoulder.rotation, ...shoulder, blend);
    addEuler(arm.elbow.rotation, ...elbow, blend);
    addEuler(arm.wrist.rotation, ...wrist, blend);
  }
  addEuler(torso.rotation, ...body, blend);
  addEuler(helmet.rotation, ...head, blend);
}
