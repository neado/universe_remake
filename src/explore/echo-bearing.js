import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, MathUtils, Points, PointsMaterial, Vector3 } from 'three';
import { signature } from './echo-routes.js';

const up = new Vector3(0,1,0);
const degrees = 180 / Math.PI;

// Bias the exit toward the limb before the ship emerges. Keep the survey
// track itself unchanged, including the route flown by the optional guide.
export function echoHeading(pass, aspect) {
  if (pass.mask) return pass.aim;
  const center = pass.item.mesh.position.clone().sub(pass.startedAt);
  const side = pass.aim.x * center.z - pass.aim.z * center.x;
  const spread = MathUtils.clamp(aspect*22,10,17);
  pass.receiver = { aligned:false, wave:signature(pass.id), lastPing:-Infinity };
  return pass.aim.clone().applyAxisAngle(up,(side > 0 ? -spread : spread)/degrees);
}

// Read the moving sample in ship coordinates, independent of camera orbit.
export function readBearing(pass, ship, forward) {
  const target = pass.at(pass.index ?? 0).sub(ship);
  const distance = target.length();
  target.normalize();
  const yaw = Math.atan2(forward.x*target.z-forward.z*target.x,
    forward.x*target.x+forward.z*target.z) * degrees;
  const pitch = (Math.asin(MathUtils.clamp(target.y,-1,1))-Math.asin(MathUtils.clamp(forward.y,-1,1))) * degrees;
  const error = Math.acos(MathUtils.clamp(target.dot(forward),-1,1)) * degrees;
  // Leave a margin inside the physical sample radius (.17 R), even for
  // a pilot who has drifted away. Hysteresis avoids flicker at the edge.
  const cone = Math.atan2(.12*pass.radius,distance)*degrees;
  // On final approach the bearing can swing quickly even on a valid
  // intercept. Keep the pilot on that line while it still crosses the gate.
  const receiver = pass.index ? null : pass.receiver;
  const aligned = error <= (receiver?.aligned ? cone*1.2 : Math.min(5,cone));
  if (receiver) receiver.aligned = aligned;
  const vertical = Math.abs(pitch)>Math.abs(yaw);
  const correction = vertical ? pitch : yaw;
  const direction = vertical ? (pitch>0?'抬头':'低头') : (yaw>0?'向右':'向左');
  return {yaw,pitch,aligned,distance,direction,correction};
}

// A single reusable shell of glints at the actual sample in world space.
// Depth testing lets intervening terrain occult the return.
function shell() {
  const vertices = [];
  for (let i=0;i<720;i++) {
    const y = (i+.5)/360-1;
    const r = Math.sqrt(1-y*y);
    const phi = i*2.39996323;
    vertices.push(r*Math.cos(phi),y,r*Math.sin(phi));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  return new Points(geometry,new PointsMaterial({
    color:0x88fff2, size:1.65, sizeAttenuation:false, depthWrite:false,
    transparent:true, blending:AdditiveBlending, toneMapped:false
  }));
}

export function echoReceiver(scene,audio) {
  let pulse;
  function hide() { if (pulse) pulse.visible=false; }
  function ping() {
    const p = scene.skyPass;
    if (!p?.receiver || p.mask || p.assist) return;
    const now = performance.now();
    const receiver = p.receiver;
    if (now-receiver.lastPing < 600) return;
    receiver.lastPing = now;
    const { yaw, distance } = readBearing(p,scene.shipPos,scene.shipForward);
    const { tone,interval } = receiver.wave;
    const delay = MathUtils.clamp(.24*distance/p.radius,.08,.58);
    const pan = MathUtils.clamp(yaw/24,-.9,.9);
    audio.tone(tone,.23,'sine',.028,tone*.84);
    audio.tone(tone*interval,.56,'sine',.034,null,delay,pan);
    receiver.returnAt = now+delay*1000;
  }
  function update() {
    const p = scene.skyPass;
    if (!p?.receiver || p.assist || p.mask) return hide();
    if (p.receiver.lastPing===-Infinity) ping();
    const reading = readBearing(p,scene.shipPos,scene.shipForward);
    const phase = (performance.now()-p.receiver.returnAt)/2100;
    if (phase<0 || phase>=1) hide();
    else {
      if (!pulse) { pulse=shell(); scene.scene.add(pulse); }
      pulse.visible=true;
      pulse.position.copy(p.at(0));
      pulse.scale.setScalar(Math.min(reading.distance,p.radius)*(.018+.15*phase));
      pulse.material.opacity = .84*(1-phase*phase);
      pulse.rotation.y = phase*.53;
    }
    return reading;
  }
  return {update,ping,hide};
}
