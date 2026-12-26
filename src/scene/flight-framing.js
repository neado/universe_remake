import { MathUtils, Vector3 } from 'three';

// A chart unit, an orbit unit and a metre are different lengths. Match the
// angular span of the same hull, keeping the navigation sphere independent.
const { clamp, smoothstep } = MathUtils;
export function chaseRange(metres, near = 25) {
  const h = Math.log2(Math.max(1, metres));
  return .56 * near + 1 + 31 * smoothstep(h, 10.8, 18.2) + 6 * smoothstep(h, 18.2, 23.1);
}

const orbitRange = chaseRange(400000);
// Each world enters at its own altitude. Keep the orbit composition
// independent of that altitude, then return to the local low-flight boom.
export function worldChaseRange(height, near, profile) {
  const orbit = (profile?.orbitKm ?? 400) * 1000;
  return chaseRange(height, near) + (orbitRange - chaseRange(orbit)) * smoothstep(height, 0, orbit);
}

export function chaseAspect(aspect) {
  return clamp(1.22 / aspect, 1, 2.35);
}

// The reference shot is the third-person Earth orbit, 8° below the
// optical axis. Perspective divides by eye-space depth, not boom length.
const referenceTilt = Math.cos(8 * Math.PI / 180);
const sight = new Vector3();
export function projectedHullScale(depth, fov, aspect) {
  const lens = Math.tan(fov * Math.PI / 360) / Math.tan(58 * Math.PI / 360);
  return depth * lens / (referenceTilt * orbitRange * chaseAspect(aspect));
}

// Apply after the camera's final dolly, bank and lens change. Never move
// the collision anchor or scale the planet to compensate for the camera.
export function fitChaseHull(ship, camera, maxDepth = Infinity) {
  const eye = camera.position, pos = ship.root.position;
  sight.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const depth = (pos.x-eye.x)*sight.x + (pos.y-eye.y)*sight.y + (pos.z-eye.z)*sight.z;
  if (depth <= 0) return;
  const size = projectedHullScale(Math.min(depth,maxDepth), camera.fov, camera.aspect);
  ship.root.scale.setScalar(size / ship.shipPivot.scale.x);
}

// The rings enlarge framingRadius, never the actual sphere. The 1.10 factor
// is baked into planetMesh, unlike the satellite mesh's unmodified radius.
export function chartPlanetRadius(item) {
  return item.body.radius * 1.10 * (item.spinPivot?.scale.x ?? item.model.scale.x);
}

export function chartMoonRadius(moon) {
  return moon.visualRadius * moon.model.scale.x;
}

export function chartRigScale(distance) {
  // Even above a small satellite, keep the boom a fraction of the
  // centre distance. Clip planes follow the boom in AtlasScene.
  return clamp(.013 * distance, .0003, 1);
}
