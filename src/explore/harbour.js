import { Vector3 } from 'three';
import layout from './harbour.json' with { type: 'json' };

export const harbourScale = 3.2;
export const pierAngles = layout.piers;

export function harbourHalfWidth(degrees) {
  return .30 + 1.27 * Math.cos(degrees * Math.PI / layout.span) ** 2;
}

// Blender Z-up to glTF Y-up. Negative side is the upper passenger pier.
export function harbourPoint(side, degrees, radial = 0, lift = 0, out = new Vector3()) {
  const angle = degrees * Math.PI / 180;
  const r = side * (layout.radius + radial);
  return out.set(r * Math.cos(angle), lift - side * layout.elevation, -r * Math.sin(angle));
}
