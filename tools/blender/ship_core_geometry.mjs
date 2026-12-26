// Export the flight mesh in Blender axes. Omit screen-space diffraction.
import { createFiligreeStarCore } from '../../src/explore/filigree-star-core.js';

const star = createFiligreeStarCore({ flight: true });
const parts = ['CrystalShell', 'PrimaryArches', 'FineLattice', 'Heart', 'InnerHalo'];
const meshes = parts.map(part => {
  const { name, geometry } = star.getObjectByName('FiligreeStar_' + part);
  const p = geometry.getAttribute('position');
  const vertices = Array.from({ length: p.count }, (_, i) => [p.getX(i), -p.getZ(i), p.getY(i)]);
  const indices = geometry.index?.array ?? Array.from({ length: p.count }, (_, i) => i);
  const faces = Array.from({ length: indices.length / 3 }, (_, i) =>
    [indices[3 * i], indices[3 * i + 1], indices[3 * i + 2]]);
  return { name, vertices, faces };
});
process.stdout.write(JSON.stringify(meshes));
