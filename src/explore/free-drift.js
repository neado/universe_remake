// Drifting keeps the local frame and the pilot's pose, never the scripted
// sampling or guide. Keep archived expeditions resumable as separate flights.
export function leaveCourse(scene) {
  const pass=scene.skyPass;
  if (!pass || pass.free) return false;
  pass.free=true;
  pass.assist=false;
  pass.receiver=null;
  return true;
}

export function driftStatus(scene) {
  const pass=scene.skyPass;
  if (!pass?.free) return null;
  return {
    id:pass.id, name:pass.item.spec.name,
    range:scene.shipPos.distanceTo(pass.item.mesh.position)/pass.radius,
  };
}

export function updateDrift(scene,dt,visible) {
  const p=scene.skyPass;
  if (!p?.free || p.flybyRecorded || !dt || !visible) return;
  if (p.item.mesh.position.distanceTo(scene.shipPos)>=p.radius*2.55) return;
  p.flybyRecorded=true;
  const name=p.item.spec.name;
  if (scene.archiveStore.ledger?.discover({id:'drift:'+p.id,kind:'飞越',name,
    context:{world:name,driftBody:p.id,driftSystem:scene.currentSystemId}})) {
    p.newNote=name;
  }
}
