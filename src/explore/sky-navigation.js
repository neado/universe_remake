import { Vector3, MathUtils } from 'three';
import { skyFamily, skyFrame, createPass } from './sky-pass.js';
import { buildSkyEffects } from './sky-effects.js';

const key = id => 'atlas.explore.passage.v1.'+id;
const up = new Vector3(0,1,0);
const clamp = MathUtils.clamp;

// Keep the chart and the next flight in sync even if storage is blocked.
const sessionProgress = new Map();
export function passageProgress(id) {
  const mask = sessionProgress.get(id) || 0;
  try { return mask | (Number(localStorage.getItem(key(id))) & 7); } catch { return mask; }
}

export function planPass(item,star) {
  return createPass(item,star,passageProgress(item.spec.id));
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
  // Restore the hull and chase rig together. A close moon shot can be
  // only two units deep, so restoring the hull alone fills the entire view.
  const ratio = scene.shipScale / scene.shipGroup.scale.x;
  if (scene.cameraMode === 'chase' && Number.isFinite(ratio) && ratio > 1) {
    for (const v of [scene.camera.position,scene._camLookTarget]) {
      v.sub(scene.shipPos).multiplyScalar(ratio).add(scene.shipPos);
    }
    scene._diveExitTransition = null;
  }
  scene.shipGroup.scale.setScalar(scene.shipScale);
  scene.skyPass=null;
}

export function togglePassGuide(scene) {
  const p=scene.skyPass;
  if (!p || p.done || p.free) return;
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
  if (p.free) return;
  if(p.sample(ship,dt)) {
    scene.discoveredIds.add(p.id);
    sessionProgress.set(p.id, p.mask);
    try { localStorage.setItem(key(p.id),String(p.mask)); } catch {}
    if(p.done && assisted) {
      pointShip(scene,center.clone().sub(ship).normalize());
      scene.flightVelocity.set(0,0,0);
      scene.setImpulse(0);
    }
  }
}

export function passScale(pass, progress = 1) {
  // Match hull and camera distance through braking, including small moons.
  return MathUtils.lerp(1,Math.min(1,pass.radius*.042),MathUtils.smoothstep(progress,0,1));
}

export function passCamera(scene,cam,look) {
  const p=scene.skyPass;
  const scale=passScale(p);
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
  scene.skyLayer?.update(scene.clock.elapsedTime, (scene.skyPass?.burst??0)*.52);
}

export function passCue(scene, viewport) {
  const p=scene.skyPass;
  if(!p||p.done||p.free) return null;
  const v=p.at(p.index);
  const dir=v.clone().sub(scene.shipPos).normalize();
  const error=Math.acos(clamp(dir.dot(scene.shipForward),-1,1));
  v.applyMatrix4(scene.camera.matrixWorldInverse);
  const behind=v.z>=0;
  // Project onto the forward half-space. A point directly astern has no
  // preferred side, so offer a right turn instead of a false centre lock.
  if (behind && Math.hypot(v.x,v.y)<1e-6*Math.max(1,v.z)) v.x=1;
  v.z=-Math.max(.00001,Math.abs(v.z));
  v.applyMatrix4(scene.camera.projectionMatrix);
  const {width=1280,height=720,panel,touch}=viewport ?? {};
  const limitX=1-2*Math.min(width*.1,36)/width;
  const limitY=1-2*Math.min(height*.29,110)/height;
  const k=Math.max(behind?0:1,Math.abs(v.x)/limitX,Math.abs(v.y)/limitY);
  let x=v.x/k, y=v.y/k;
  const clipped=behind || k>1;
  let arrow=Math.atan2(-v.y,v.x*scene.camera.aspect);
  let offscreen=clipped;
  // The upper left flight controls and lower left touch stick can cover
  // a perfectly valid projection. Keep the pointer just outside either.
  const left=(1+x)*width/2, top=(1-y)*height/2;
  const aboveStick=height-195;
  const clearRight=(panel?.right ?? 0)+92, clearBelow=(panel?.bottom ?? 0)+56;
  if (panel && left<clearRight && top<clearBelow) {
    // Don't push a left-hand turn past the centre in phone landscape.
    // There is room under the panel, just to the right of the stick.
    if (clearRight<width/2 && (clearBelow+44>height || clearRight-left<clearBelow-top)) {
      x=2*clearRight/width-1;
      if (!clipped) arrow=Math.PI;
    } else {
      y=1-2*Math.min(height-28,clearBelow)/height;
      if (!clipped) arrow=-Math.PI/2;
    }
    offscreen=true;
  }
  if (touch && (1+x)*width/2<145 && (1-y)*height/2>aboveStick) {
    if (aboveStick<clearBelow) { x=2*153/width-1; if (!clipped) arrow=Math.PI; }
    else { y=1-2*aboveStick/height; if (!clipped) arrow=Math.PI/2; }
    offscreen=true;
  }
  return {x,y,offscreen,arrow,angle:Math.round(error*180/Math.PI)};
}
