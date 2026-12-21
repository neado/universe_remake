// The ship can yaw independently of its momentum while braking. Interpolate
// heading and pitch separately so a near-180° turn cannot flip the horizon.
export function faceLandmark(forward, fromCenter, weight, offset = 0) {
  if (weight <= 0) return;
  const start = Math.atan2(forward.x,forward.z);
  const end = Math.atan2(-fromCenter.x,-fromCenter.z);
  const delta = end-start;
  const yaw = start + weight*(Math.atan2(Math.sin(delta),Math.cos(delta))+offset);
  const pitch = Math.atan2(forward.y,Math.hypot(forward.x,forward.z));
  const target = Math.atan2(-fromCenter.y,Math.hypot(fromCenter.x,fromCenter.z));
  forward.setFromSphericalCoords(1,Math.PI/2 - (pitch+(target-pitch)*weight),yaw);
}
