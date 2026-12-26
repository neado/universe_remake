import { MathUtils, Vector3 } from 'three';

// Keep the original plunge and its first level crossing on their own clock.
export const DESCENT_SECONDS = 24;
const LOW_PASS_SECONDS = 32;
export const RING_FLIGHT_SECONDS = DESCENT_SECONDS + LOW_PASS_SECONDS;
const { smootherstep, lerp } = MathUtils;
const fade = (t,a,b,c,d) => smootherstep(t,a,b)*(1-smootherstep(t,c,d));

// Integral of a smooth velocity change. Finish at the equatorial rail's
// angular speed so the train and cities keep passing without a jump.
function ramp(t, start, duration) {
  const s = Math.max(0,t-start);
  if (s >= duration) return s-duration*.5;
  const u = s/duration;
  return duration*u*u*u*(1-.5*u);
}
export function flybyAngle(t) {
  return .215 + .046*t - .019*ramp(t,0,9) + .009*ramp(t,12,6) - .025*ramp(t,22,10);
}
function position(t) {
  const theta = flybyAngle(t);
  const close = fade(t,0,6,9,15);
  const rise = fade(t,9,16,17,24);
  const rail = smootherstep(t,18,25);
  const r = 1372 + 5.4*close - 11*rise + 6.9*rail - 2.18*t*Math.exp(-t*1.8);
  const y = -12 + .13*t*Math.exp(-2*t) + 25*fade(t,.5,8,9,18)
    - 10*fade(t,11,18,19,26) + 12*smootherstep(t,18,28);
  return new Vector3(r*Math.cos(theta),y,r*Math.sin(theta));
}

export function lowPass(t, aspect) {
  const shipLocal = position(t);
  const fwdLocal = position(t+.005).sub(position(Math.max(0,t-.005))).normalize();
  const theta = flybyAngle(t);
  const inward = new Vector3(-Math.cos(theta),0,-Math.sin(theta));
  const side = new Vector3().crossVectors(inward,fwdLocal).normalize();
  const up = new Vector3().crossVectors(fwdLocal,side).normalize();
  const fork = fade(t,0,4,5,10);
  const escort = fade(t,4,10,11,16);
  const crane = fade(t,11,16,16.5,21);
  const skyline = fade(t,16,21,22,27);
  const sprint = fade(t,21,25,26,31);
  const rail = smootherstep(t,26,32);
  const open = smootherstep(t,0,3);
  // Move around the craft in its own tangent frame. In the broadside shot
  // the other side of the habitat rises behind the passing wing.
  const yaw = -.185*(1-open) + .53*fork - 1.22*escort + .61*crane - .38*skyline + .23*sprint;
  const range = (11.396 - 2.2*fork + 2.7*escort + 6.6*crane - 2.2*skyline + 2.2*sprint)
    * (1 + .20*open*(1-rail)*MathUtils.clamp(1-aspect,0,1));
  const lift = 1.35 + .8*fork + 1.3*escort + 10.5*crane - 2.95*skyline + .8*sprint;
  const camLocal = shipLocal.clone().addScaledVector(fwdLocal,-range*Math.cos(yaw))
    .addScaledVector(side, range*Math.sin(yaw)).addScaledVector(up,lift);
  const lookLocal = shipLocal.clone().addScaledVector(fwdLocal,lerp(108,7,open)-5.7*escort+7*crane+12*sprint)
    .addScaledVector(up,-3.5*(1-open)+1.4*escort+3.15*skyline-.5*sprint);
  // A phone has less horizontal room for the offset in the overhead shot.
  lookLocal.lerp(shipLocal,.62*open*MathUtils.clamp((1-aspect)/.58,0,1));
  const camUpLocal = up.clone().addScaledVector(side,.095*fork-.075*escort+.12*crane-.075*skyline).normalize();
  if (rail > 0) {
    camLocal.lerp(shipLocal.clone().addScaledVector(fwdLocal,-10.5).addScaledVector(up,3.2).addScaledVector(side,1.4),rail);
    lookLocal.lerp(shipLocal.clone().addScaledVector(fwdLocal,22).addScaledVector(up,1.2),rail);
  }
  return {
    shipLocal, fwdLocal, camLocal, camUpLocal, lookLocal,
    fov: 61 + 6*fork - 10*escort - 5*crane + 9*skyline + 6*sprint - 9*rail,
    bank: .33*fork - .47*escort + .41*crane - .22*skyline + .12*sprint,
    thrustBoost: .42 + .41*fork - .14*escort + .24*skyline + .45*sprint,
  };
}

// Scheduled traffic uses the same port craft and lighting as the rest of
// the ring. Each crossing is a world-space trajectory, independent of the
// camera and of when the city LOD starts ticking.
export const crossingFlights = [
  // Meeting time, relative speed, axial separation, radial separation, size.
  [3.6,-8,  5, 2.4, 2.45], [4.9,-9, -5.4, 2, 2.15],
  [9.6, 4,  6.2, 1, 2.4], [11.9, 5, 9, -2, 1.85],
  [19,-62,-5.8, -2.1,2.6], [19.5,-66,6,-3,2.35],
  [24.7,-11, 5, 3.4,2.8], [25.4,-12,-5,3.4,2.35],
].map(([time, speed, lane, elevation, size])=>{
  const meet = position(time);
  return {time,speed,lane,brightness:lane>0, size, y:meet.y+lane, radius:Math.hypot(meet.x,meet.z)+elevation};
});

export function trafficPose(flight,t,pos,forward,up) {
  const { time, speed, lane, size, y, radius } = flight;
  const dt = t-time;
  const crossing = speed < -25;
  const angle = flybyAngle(t) + dt*speed/radius;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const turn = (crossing ? 6 : 2.3)*Math.sign(lane);
  const speedAlong = (flybyAngle(t+.01)-flybyAngle(t)) * 100 * radius + speed;
  const drift = Math.tanh(dt*.4);
  pos.set(radius*ca,y+turn*drift,radius*sa);
  forward.set(-sa*speedAlong,.4*turn*(1-drift*drift),ca*speedAlong).normalize();
  up.set(-ca,0,-sa);
  return size * fade(dt,-8,-4,3,6);
}
