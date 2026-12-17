import * as T from 'three';
import { radius, rng } from './survey.js';
import { rockMaterial } from './light.js';

export function outcrop(order, seed, frozen = false) {
  const geometry = new T.IcosahedronGeometry(1, order);
  const pos = geometry.attributes.position,
    n = geometry.attributes.normal,
    strata = [];
  const rand = rng(seed),
    family = rand(),
    squash = rand() * 0.32 + 0.62;
  const V = new T.Vector3();
  const bowls = Array.from({ length: order > 12 ? 14 : 0 }, () => ({
    center: new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    width: 0.07 + 0.28 * rand(),
  }));
  // Distort a geodesic mesh; coherent common edges keep the silhouette closed.
  for (let i = 0; i < pos.count; i++) {
    V.fromBufferAttribute(pos, i);
    const { x, y, z } = V;
    let scale = 1,
      occ = 1;
    for (let a = 0; a < 5; a++) {
      const f = 2.9 * 2.07 ** a;
      scale +=
        (order < 7 ? 0.32 : 0.225) *
        0.56 ** a *
        Math.cos(x * f + seed) *
        Math.sin(y * f + seed * 0.34) *
        Math.sin(z * f + seed * 0.77);
    }
    for (const pit of bowls) {
      const t = V.distanceTo(pit.center) / pit.width;
      if (t > 1.25) continue;
      scale += pit.width * (0.076 * Math.exp(-((t - 0.91) ** 2) * 103) - 0.37 * Math.max(0, 1 - t * t));
      occ *= Math.min(1, 0.34 + 0.8 * t);
    }
    let ice =
      (frozen ? 0.83 : 0.075 + 0.34 * family) +
      0.21 * Math.sin(10 * y + seed) * Math.cos(7 * z + 2 * x) +
      0.22 * (scale - 1);
    if (frozen) {
      scale = Math.min(
        scale,
        0.84 / Math.max(0.3, Math.abs(x * 0.6 + y * 0.8)),
        0.79 / Math.max(0.3, Math.abs(z * 0.4 - x * 0.91)),
      );
      ice += 0.5 * Math.max(0, 0.94 - scale);
    }
    pos.setXYZ(i, x * scale * (1.2 + 0.1 * y), y * scale * squash, z * scale * (0.76 + 0.16 * x));
    strata.push(ice, occ * Math.min(1.3, 1 + (scale - 1) * 1.3));
    n.setXYZ(i, x * 0.78, y / squash, z * 1.23);
  }
  geometry.setAttribute('strata', new T.Float32BufferAttribute(strata, 2));
  return geometry;
}

export function debris(root, uniforms) {
  const rand = rng(5405);
  const light = rockMaterial(uniforms, false),
    detail = rockMaterial(uniforms, true);
  const obj = new T.Object3D();
  const small = new T.Group();
  root.add(small);
  const heroes = [
    [-6, -1.1, 2.4, 2.48, 7, false],
    [5.9, 1.43, -1.8, 1.89, 54, true],
    [4.6, -2.71, 4.82, 1.04, 44, false],
    [-3.95, 2.12, -1.1, 0.75, 35, true],
    [1.99, 1.35, -6.5, 0.65, 39, false],
    [-3.73, -1.78, -3, 0.54, 5, true],
    [2.36, -1.38, -0.8, 0.58, 17, true],
    [7.53, 3.71, -5, 0.68, 43, false],
    [-8.5, 1.1, -5.2, 1.33, 58, false],
    [-2.4, -3.3, 3.6, 0.49, 13, true],
    [8, -1.9, -4.1, 0.87, 108, false],
    [-3.4, 1.4, -11.6, 1.54, 19, true],
  ];
  // Conservative cores for ray/soft-shadow tests, shared by all rock shaders.
  uniforms.cores = { value: heroes.map(([x, y, z, r]) => new T.Vector4(x, y, z, 0.53 * r)) };
  // The sample and the key light are fixed. Cache soft visibility per major
  // vertex and per small fragment; do not trace all cores per screen pixel.
  const point = new T.Vector3(),
    delta = new T.Vector3();
  function lightAt(v) {
    let beam = 1;
    for (const c of uniforms.cores.value) {
      delta.copy(c).sub(v);
      const t = delta.dot(uniforms.solar.value);
      if (t <= 0) continue;
      const off = delta.addScaledVector(uniforms.solar.value, -t).length() - c.w;
      const width = 0.03 + t * 0.048;
      beam = Math.min(beam, T.MathUtils.smoothstep(off, -width, width));
    }
    return beam;
  }
  heroes.forEach(([x, y, z, r, s, b]) => {
    const m = new T.Mesh(outcrop(r > 1.5 ? 38 : r > 0.8 ? 22 : 14, s, b), detail);
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    m.updateMatrix();
    const positions = m.geometry.attributes.position;
    const weights = new Float32Array(positions.count);
    for (let i = 0; i < weights.length; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(m.matrix);
      weights[i] = lightAt(point);
    }
    m.geometry.setAttribute('visibility', new T.BufferAttribute(weights, 1));
    root.add(m);
  });

  // Stratified ranges are individually normalized, not a physical population census.
  let total = heroes.length,
    large = total;
  function cloud(n, lo, hi, div, source) {
    for (let k = 0; k < 5; k++) {
      const g = outcrop(div, 40 + k, k % 2 === 0);
      const m = new T.InstancedMesh(g, light, n / 5);
      const weights = new Float32Array(m.count);
      g.setAttribute('visibility', new T.InstancedBufferAttribute(weights, 1));
      for (let i = 0; i < m.count; i++) {
        const r = radius(rand(), lo, hi);
        source(obj.position, r);
        weights[i] = lightAt(obj.position);
        obj.rotation.set(6 * rand(), 6 * rand(), 6 * rand());
        obj.scale.setScalar(r);
        obj.updateMatrix();
        m.setMatrixAt(i, obj.matrix);
      }
      (hi <= 0.12 ? small : root).add(m);
    }
    total += n;
    if (lo >= 0.12) large += n;
  }
  const draw = () => rand() + rand() + rand() - 1.5;
  function belt(p, r) {
    const x = (rand() - 0.5) * 49,
      z = 7 - rand() * 51;
    const y = 0.245 * x + Math.sin(0.3 * z) * 0.66 + draw() * (2.8 - 0.1 * z);
    p.set(x, y, z);
    if (z > -5 && Math.abs(x) < 3.8 && Math.abs(y) < 1.8) p.z -= 12;
    if (z > 2 && r > 0.21 && Math.abs(x) < 4) p.z -= 9;
  }
  function cluster(p) {
    const [x, y, z, r] = heroes[Math.floor(rand() * heroes.length)];
    const u = rand() * 6.283,
      dist = r * (1 + 2.2 * rand() ** 2);
    p.set(x + dist * Math.cos(u), y + draw() * r * 1.34, z + dist * Math.sin(u));
  }
  cloud(130, 0.31, 1.34, 2, belt);
  cloud(395, 0.12, 0.31, 1, belt);
  cloud(245, 0.12, 0.29, 1, cluster);
  cloud(3400, 0.037, 0.12, 0, belt);
  cloud(980, 0.027, 0.12, 0, cluster);
  cloud(3640, 0.008, 0.037, 0, belt);
  return { small, total, large };
}
