// A lens orbit is independent of steering. Angles are in the local tangent
// frame for flight and about the world vertical for a walking traveller.
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export function groundOrbit(player, previous) {
  return {
    angle:previous?.angle === 'arc' ? 'arc' : 'free',
    yaw:previous?.yaw ?? player.yaw, pitch:previous?.pitch ?? .16, zoom:previous?.zoom ?? 1.12,
  };
}
export function turnLens(lens, dx, dy, sensitivity, span) {
  const radians = Math.PI * 2 / clamp(span * .72, 320, 1120);
  lens.yaw -= dx * sensitivity * radians;
  lens.pitch = clamp(lens.pitch + dy * sensitivity * radians * .72, -.94, 1.29);
  if (lens.angle === 'arc') lens.angle = 'free';
}
export function shipOrbit(state) {
  return state.shipLens ??= {yaw:0, pitch:.19, zoom:1};
}
export function positionShipCamera(offset, lens, distance, heading = 0, basis) {
  const phi = heading + lens.yaw;
  const reach = distance * lens.zoom;
  const horizontal = Math.cos(lens.pitch) * reach;
  offset.set(Math.sin(phi)*horizontal, Math.sin(lens.pitch)*reach, Math.cos(phi)*horizontal);
  if (basis) offset.applyQuaternion(basis);
  return offset;
}
