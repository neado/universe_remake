import { MathUtils, Vector3 } from 'three';
import { WarpFraming } from '../explore/warp-framing.js';
import { SYSTEM_REVEAL_SECONDS } from './system-views.js';

import { arrivalShots } from './arrival-shots.js';
import { ArrivalPilot } from './arrival-pilot.js';
import { fitChaseHull } from './flight-framing.js';

export function createSystemArrival(data, systemId, goal, target, aspect) {
  const shot = arrivalShots[systemId];
  const id = shot?.subject;
  const planet = id && data.planets.find(p => p.body.id === id);
  const landmark = id && data.landmarks?.anchors.get(id);
  const anchor = landmark?.position ?? planet?.object.position ?? data.sunCore.position;
  const scale = planet?.spinPivot?.scale.x ?? planet?.model?.scale.x ?? 1;
  const range = planet ? Math.max(4,planet.framingRadius * scale * shot.range)
    : shot?.range ?? (data.extremeStarFx ? 72 : 42);
  const end = goal.clone().sub(target);
  const yaw = Math.atan2(end.x,end.z);
  const pitch = Math.atan2(end.y,Math.hypot(end.x,end.z));
  const port = id === 'homeport-ring';
  let heading = port ? Math.atan2(anchor.x,anchor.z) : shot?.bearing ?? yaw - .72;
  // Light the part of the limb the camera actually looks across at pericentre.
  // Compact orbits can carry the globe to the night side during the shot.
  const sunAngle = () => Math.atan2(-anchor.x,-anchor.z);
  let meridian = planet ? sunAngle() : 0;
  if (planet) heading = meridian - shot.closest[2] - .5*shot.closest[4];
  const start = new Vector3().setFromSphericalCoords(
    range * Math.max(1,.94/aspect), Math.PI/2 - (shot?.pitch ?? .31), heading);
  const frame = new WarpFraming();
  const duration = shot?.seconds ?? SYSTEM_REVEAL_SECONDS;
  const offset = new Vector3();
  let time=0, revealing=false;
  return {
    view:goal.clone(), zoomAspect:aspect, pilot:new ArrivalPilot(),
    bank:0, lens:0, planet,
    get progress() {return time / duration;},
    pose(camera, aim, dt, braking) {
      if (braking) {
        camera.position.copy(anchor).add(start);
        aim.copy(anchor);
        return;
      }
      if (!revealing) {
        // Use the exact end of deceleration. The last rendered frame may
        // have been early in braking on a cold shader compilation.
        offset.copy(anchor).add(start);
        frame.beginReveal({position:offset,aspect},anchor,anchor,target,{
          toYaw:yaw, toPitch:pitch, toDist:end.length(), shot,
          bodyRadius: planet ? planet.body.radius * 1.10 * scale : 0,
        });
        revealing=true;
      }
      time=Math.min(duration,time + Math.min(.08,dt));
      if (planet && this.progress<.6) {
        const sun = sunAngle(), delta = sun-meridian;
        // Unwrap the moving meridian. Ease off before the panorama starts,
        // limiting the slew even if the simulation clock is accelerated.
        const limit = .55*Math.min(.08,dt);
        frame.from.theta += MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-limit,limit)
          * (1-MathUtils.smootherstep(this.progress,.47,.60));
        meridian = sun;
        const release = frame.from.theta + shot.keys.at(-2)[2];
        const turn = frame.to.theta - release;
        frame.to.theta = release + Math.atan2(Math.sin(turn),Math.cos(turn));
      }
      frame.reveal(this.progress,anchor,target);
      this.bank=frame.bank;
      this.lens=frame.lens;
      this.distance=shot?.portal ? Math.max(range*.48,frame.eye.distanceTo(anchor)) : frame.eye.distanceTo(anchor);
      this.frame=frame;
      camera.position.copy(frame.eye);
      aim.copy(frame.look);
    },
  };
}

// Run after lookAt so the hull inherits the actual rolled camera frame.
export function flySystemArrival(scene,dt) {
  const {camera,data,state}=scene;
  const a=data.arrival;
  if (!a?.progress) return;
  camera.rotateZ(a.bank);
  camera.fov=scene._nominalFov+a.lens;
  camera.updateProjectionMatrix();
  const pilot=a.pilot;
  pilot.update(camera,a.distance,a.progress,a.bank,state.paused ? 0 : dt,a.frame);
  const ship=data.cosmicCruiser;
  if (!ship || state.warpCamera==='first') return;
  scene._flightQuat.copy(pilot.attitude).multiply(scene._flightFlipY);
  ship.setManualPose(pilot.position,scene._flightQuat,dt,.28+Math.abs(a.bank)*2);
  // Once the ship stays in orbit and the camera pulls out to the atlas,
  // let it recede naturally instead of growing it to chart dimensions.
  fitChaseHull(ship,camera,12*pilot.scale);
  ship.trailLine.visible=false;
}

// The transferred scene owns its own arrival. Changing scene invalidates it.
// A named close approach or follow-on warp must never be pulled back out.
export function updateSystemArrival(scene,dt) {
  const {state,data,camera,goal,target}=scene;
  const warp=state.atlasWarpFrame;
  const braking=warp?.active && warp.mode==='interstellar';
  const key=state.systemSpec?.id ?? 'sol';
  if (state.reduceEffects || state.userReducedMotion || state.interactionActive ||
      state.catalogOpen || state.freeFlight || state.cruiserTour || state.voyage ||
      state.pendingWonderNav || state.observationFocused || state.selectedMoon || state.selectedSystemPlanet ||
      state.selectedPlanet || (warp?.active && (!braking || warp.reducedMotion || warp.destination?.id!==key))) {
    data.arrival=null;
    return;
  }
  if (braking && !data.arrival && (warp.phase==='streaking'||warp.phase==='exit')) {
    data.arrival=createSystemArrival(data,key,goal,target,camera.aspect);
  }
  const a=data.arrival;
  if (!a) return;
  if (a.zoomAspect!==camera.aspect || a.view.distanceToSquared(goal)>.001) {
    data.arrival=null;
    return;
  }
  a.pose(camera,scene.aim,state.paused?0:dt,braking);
  if (a.progress>=1) data.arrival=null;
}
