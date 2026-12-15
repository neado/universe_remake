import { Vector3 } from 'three';

// JPL NAIF pck00011.tpc, BODY808_RADII (km). Local Y is the spin axis.
// Voyager 2 shows a blocky limb: a soft superellipsoid represents that
// silhouette, not a reconstruction of measured topography or orientation.
const A = 218, B = 208, C = 201;
const EXPONENT = 2.32;
const slope = x => Math.sign(x) * Math.abs(x) ** (EXPONENT - 1);

// Keep the existing mesh, lighting, surface shader and triangulation.
export function shapeProteus(globe) {
  const geometry = globe.geometry;
  const { position, normal } = geometry.attributes;
  // Anchor the long axis to R: rounded corners keep volume near the old sphere's.
  const scale = geometry.parameters.radius / A;
  const n = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = normal.getX(i), y = normal.getY(i), z = normal.getZ(i);
    const dx = slope(x), dy = slope(y), dz = slope(z);
    const r = scale / (x * dx + y * dy + z * dz) ** (1 / EXPONENT);
    position.setXYZ(i, A * x * r, C * y * r, B * z * r);
    // Analytic gradient keeps both copies of each seam/pole normal in sync.
    n.set(dx / A, dy / C, dz / B).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  geometry.computeBoundingSphere();
  return globe;
}
