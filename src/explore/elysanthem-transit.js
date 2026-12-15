import * as THREE from 'three';
import { collectorArc, collectorMaterial, portColor, portMaterial } from './elysanthem-design.js';

// Local +Z is forward. Three skylights share a single load-bearing shell.
// The window rebate and gold lip are section changes, never offset decals.
export function buildMaglevTrainGroup() {
  const group = new THREE.Group();
  group.name = 'RingRailTourMaglevTrain';
  group.visible = false;
  const positions = [], faces = [[], [], []];
  const rows = 120;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, s = Math.sin(Math.PI * t);
    const width = .49 * s ** .42, height = .375 * s ** .45;
    const z = 5.95 * (t - .5);
    const bay = Math.abs(Math.sin(3 * Math.PI * t));
    const aperture = .05 + .97 * bay ** .55;
    const sill = 1.65 + .27 * Math.cos(2 * Math.PI * t);
    const reveal = .045 + .19 * s ** 4;
    // Angle from roof centre, radial scale, finish of the following strip.
    const section = [
      [0, .96, 1], [.33 * aperture, .96, 1], [.67 * aperture, .96, 1],
      [aperture, .96, 2], [aperture + .036, 1, 0],
      [(aperture + sill) / 2, 1, 0], [sill, 1.04, 2], [sill + .026, 1.04, 1],
      [sill + .045, .947, 1], [sill + reveal, .947, 0], [sill + reveal + .05, 1, 0],
      [2.19, .98, 0], [2.42, .96, 0],
      [2.74, .98, 0], [Math.PI, 1, 0],
    ];
    const half = section.length - 1, stride = half * 2;
    for (let j = 0; j < stride; j++) {
      const side = j <= half ? 1 : -1;
      const [angle, r] = section[Math.min(j, stride - j)];
      positions.push(side * width * r * Math.sin(angle),
        .32 + .035 * s + height * r * Math.cos(angle), z);
      if (i === rows) continue;
      const edge = Math.min(j, stride - 1 - j);
      const rim = i % 40 === 0 || i % 40 === 39;
      const finish = edge <= 3 && rim ? 0 : section[edge][2];
      const a = i * stride + j, b = i * stride + (j + 1) % stride;
      if (i) faces[finish].push(a, a + stride, b);
      if (i < rows - 1) faces[finish].push(a + stride, b + stride, b);
    }
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hull.setIndex(faces.flat());
  let start = 0;
  faces.forEach((indices, k) => {
    hull.addGroup(start, indices.length, k);
    start += indices.length;
  });
  hull.computeVertexNormals();
  const car = new THREE.Mesh(hull, ['PearlSilk', 'AzureGlass', 'GoldFrame'].map(portMaterial));
  car.name = 'RingRailTrain_PearlHull';
  group.add(car);
  return group;
}

// Thin solid guide strokes read edge-on. One indexed mesh serves both
// opposing strokes and, for a berth, both ends of the docking envelope.
export function guideStrokes(rx, ry, span, thickness, end = 0) {
  const positions = [], indices = [];
  const steps = 20;
  for (const z of end ? [-end, end] : [0]) {
    for (const side of [-1, 1]) {
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, a = span * (t - .5);
        const w = thickness * Math.sin(Math.PI * t) ** .55;
        const base = positions.length / 3;
        for (let j = 0; j < 4; j++) {
          const phi = Math.PI / 2 * j;
          const r = w * Math.cos(phi);
          positions.push(side * (rx + r) * Math.cos(a), side * (ry + r) * Math.sin(a), z + w * Math.sin(phi));
          const p = base + j, q = base + (j + 1) % 4;
          if (i > 1) indices.push(p - 4, p, q - 4);
          if (i > 0 && i < steps) indices.push(p, q, q - 4);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createInnerWarpBeacon() {
  const group = new THREE.Group();
  group.name = 'Ring_InnerWarpBeacon';
  // Broadside to the radial approach. Offset the lips in depth so the
  // side view still separates them. Leave the sightline empty.
  group.rotation.y = Math.PI / 2;
  const shell = collectorMaterial();
  for (const side of [-1, 1]) {
    const span = Math.PI * (side > 0 ? .81 : .66);
    const lip = new THREE.Mesh(collectorArc(3, span, .38, .15, 48), shell);
    lip.rotation.set(0, -.12, side < 0 ? Math.PI - span / 2 : -span / 2);
    lip.position.z = side * .35;
    group.add(lip);
  }
  const light = new THREE.MeshBasicMaterial({
    color: portColor('CoreGlow'), transparent: true, depthWrite: false,
  });
  const marker = new THREE.Mesh(guideStrokes(2.45, 2.45, 1.32, .055), light);
  group.add(marker);
  let phase = 0;
  return { group, update(dt) {
    phase += dt * 1.8;
    light.opacity = .72 + .24 * Math.cos(phase);
  } };
}
