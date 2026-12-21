import { Vector3, MathUtils } from 'three';
import { skyFamily, skyFrame, createPass } from './sky-pass.js';
import { buildSkyEffects } from './sky-effects.js';

const key = id => 'atlas.explore.passage.v1.'+id;
const up = new Vector3(0,1,0);
const clamp = MathUtils.clamp;

export function planPass(item,star) {
  let saved=0;
  try { saved=Number(localStorage.getItem(key(item.spec.id))); } catch {}
  return createPass(item,star,saved);
}

export function pointShip(scene, direction) {
  scene.shipPitch=Math.asin(clamp(direction.y,-.994,.994));
  scene.shipYaw=Math.atan2(-direction.x,-direction.z);
  scene.shipRoll=0;
  scene.flightEuler.set(scene.shipPitch,scene.shipYaw,0,'YXZ');
  scene.flightAttitude.setFromEuler(scene.flightEuler);
  scene.shipGroup.quaternion.copy(scene.flightAttitude);
  scene.shipForward.copy(direction);
}

export function endPass(scene) {
  if(!scene.skyPass) return;
  scene.shipGroup.scale.setScalar(scene.shipScale);
  scene.skyPass=null;
}

export function togglePassGuide(scene) {
  const p=scene.skyPass;
  if (!p || p.done) return;
  scene.setImpulse(0);
  scene.flightVelocity.set(0,0,0);
  scene.clearSteeringRates();
  p.assist=!p.assist;
}

// The regular flight controller still owns manual inputs. Adapt displacement
// to the target radius for fine control even over the smallest moons.
export function advancePass(scene, dt, previous) {
  const p=scene.skyPass;
  const ship=scene.shipPos;
  const assisted=p.assist;
  const center=p.item.mesh.position;
  const r=p.radius;
  dt=Math.min(.16,dt);
  if(p.assist) {
    ship.copy(p.guide(previous,dt));
    const look=p.at(p.index).lerp(center,.43).sub(ship).normalize();
    const fwd=scene.shipForward.clone().lerp(look,1-Math.exp(-dt*4)).normalize();
    pointShip(scene,fwd);
    scene.flightVelocity.set(0,0,0);
    scene.flightRenderOffset.set(0,0,0);
    scene.previousFlightPos.copy(ship);
  } else {
    const maxStep=dt*r*.58;
    const delta=ship.clone().sub(previous);
    if(delta.length()>maxStep) {
      ship.copy(previous).add(delta.setLength(maxStep));
      scene.flightVelocity.clampLength(0,r*.58);
      scene.flightRenderOffset.set(0,0,0);
    }
  }
  const gap=ship.distanceTo(center);
  if(gap < r*1.055) {
    const normal=ship.clone().sub(center).normalize();
    ship.copy(center).addScaledVector(normal,r*1.055);
    scene.flightVelocity.addScaledVector(normal,-Math.min(0,normal.dot(scene.flightVelocity)));
  }
  if(gap>r*7) {endPass(scene);return;}
  if(p.sample(ship,dt)) {
    try { localStorage.setItem(key(p.id),String(p.mask)); } catch {}
    if(p.done && assisted) {
      pointShip(scene,center.clone().sub(ship).normalize());
      scene.flightVelocity.set(0,0,0);
      scene.setImpulse(0);
    }
  }
}

export function passCamera(scene,cam,look) {
  const p=scene.skyPass;
  const scale=Math.min(1,p.radius*.042);
  scene.shipGroup.scale.setScalar(scene.shipScale*scale);
  const forward=scene.shipForward.clone();
  const right=new Vector3().crossVectors(forward,up).normalize();
  const head=new Vector3().crossVectors(right,forward);
  const d=clamp(scene.chaseDist,10,24)*scale;
  const portrait=scene.camera.aspect<.9;
  cam.copy(scene.shipPos).addScaledVector(forward,-d).addScaledVector(head,d*(portrait?.178:.255))
    .addScaledVector(right,d*(portrait?.034:.16));
  look.copy(scene.shipPos).addScaledVector(forward,d*2.6).addScaledVector(head,d*.16);
  if(scene.chaseLookYaw||scene.chaseLookPitch) {
    const offset=cam.clone().sub(scene.shipPos);
    offset.applyAxisAngle(right,scene.chaseLookPitch).applyAxisAngle(up,scene.chaseLookYaw);
    cam.copy(scene.shipPos).add(offset);
    look.copy(scene.shipPos);
  }
}

// The real guided homeport loop can briefly leave and reenter range of the
// same aurora. Only hold that one existing (unringed) plane, for this
// approach, without making it participate in drawing or target selection.
function keepHomeportAurora(scene, layer) {
  const arrival = scene.homeportArrival;
  return scene.currentSystemId === 'imperial-core' && layer?.item?.spec?.id === 'imp-ecum'
    && arrival?.curve && !arrival.direct && !arrival.visit && !scene.dockedAtPort
    && !scene._webglContextLost && !scene.sessionSuspended && !scene.homeportCityFailed;
}

export function releaseDormantHomeportAurora(scene) {
  if (!scene.skyLayer?.guidedDormant) return;
  scene.skyLayer.dispose();
  scene.skyLayer = null;
}

// Exact flight-only hold time for Vela's already-existing foreground debris.
const heldVelaMoonDebris = new WeakMap();
function skyLayerElapsed(scene, layer, live) {
  if (scene.currentSystemId !== 'vela-pulsar' ||
      layer?.item?.spec?.id !== 'vela-moon' ||
      skyFamily(layer.item.spec) !== 'debris') return live;
  const dive = scene.wonderDive;
  const candidate = scene.nativeObservationHold;
  const hold = dive?.active && dive.bodyId === 'vela-moon' && dive.systemId === 'vela-pulsar' &&
    dive.mode === 'body:vela-moon' && scene.warpState === 'idle' &&
    candidate?.dive === dive && Number.isFinite(candidate?.elapsed) ? candidate : null;
  let state = heldVelaMoonDebris.get(layer);
  if (hold) {
    if (!state) {
      state = { offset: 0, hold: null, phase: 0 };
      heldVelaMoonDebris.set(layer, state);
    }
    if (state.hold !== hold) {
      // No moving frame separates two holds created between consecutive draws.
      if (!state.hold) state.phase = hold.elapsed - state.offset;
      state.hold = hold;
    }
    return state.phase;
  }
  if (!state) return live;
  if (state.hold) {
    // The first resumed frame is continuous. Keep advancing from there.
    state.offset = live - state.phase;
    state.hold = null;
  }
  return live - state.offset;
}

// Only one near volume is resident. Ordinary flight, orbit shots and the
// showcase all resolve the same effect even if a survey was never started.
export function updateSkyLayer(scene, star, enabled) {
  let item=null;
  const active = scene.skyLayer?.guidedDormant ? null : scene.skyLayer?.item;
  if(enabled) {
    item=scene.skyPass?.item;
    if(!item) {
      let best=Infinity;
      for(const candidate of scene.wonderMeshes) {
        const spec=candidate.spec;
        if(!skyFamily(spec)) continue;
        const center=candidate.mesh.position;
        const distance=Math.min(center.distanceTo(scene.shipPos), center.distanceTo(scene.camera.position));
        const ratio=distance/spec.radius;
        if (distance>spec.radius*6.5+15) continue;
        const weight=spec.id===scene.lockedWonderId ? .07 : 1;
        const score=ratio*weight*(candidate===active ? .92 : 1);
        if(score<best) {best=score;item=candidate;}
      }
    }
  }
  if (!item && enabled && keepHomeportAurora(scene, scene.skyLayer)) {
    scene.skyLayer.guidedDormant = true;
    scene.skyLayer.root.visible = false;
    return;
  }
  if(scene.skyLayer?.item!==item) {
    scene.skyLayer?.dispose();
    scene.skyLayer=item?buildSkyEffects(item,star,scene.skyPass?.frame):null;
  } else if (scene.skyLayer?.guidedDormant) {
    // Recreate the original entry orientation when the effect becomes
    // eligible again. Keep the same material, buffers and linked program.
    scene.skyLayer.root.quaternion.copy(scene.skyPass?.frame ?? skyFrame(item,star));
    scene.skyLayer.guidedDormant = false;
    scene.skyLayer.root.visible = true;
  }
  if(scene.skyPass && scene.skyLayer) scene.skyLayer.root.quaternion.copy(scene.skyPass.frame);
  scene.skyLayer?.update(skyLayerElapsed(scene,scene.skyLayer,scene.clock.elapsedTime), (scene.skyPass?.burst??0)*.52);
}

export function passCue(scene) {
  const p=scene.skyPass;
  if(!p||p.done) return null;
  const v=p.at(p.index);
  const dir=v.clone().sub(scene.shipPos).normalize();
  const error=Math.acos(clamp(dir.dot(scene.shipForward),-1,1));
  v.applyMatrix4(scene.camera.matrixWorldInverse);
  const behind=v.z>=0;
  if(behind) v.z=-.01;
  v.applyMatrix4(scene.camera.projectionMatrix);
  const k=Math.max(1, Math.abs(v.x)/.87,Math.abs(v.y)/.66);
  return {x:v.x/k, y:v.y/k,offscreen:behind||k>1,angle:Math.round(error*180/Math.PI)};
}
