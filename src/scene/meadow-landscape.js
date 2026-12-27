import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); };
const color = hex => new THREE.Color(hex);

function bladeGeometry() {
  const p = [], n = [], c = [], idx = [];
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const h = .125 + hash(i + 31) * .24, spread = .078 + hash(i + 77) * .16;
    const base = p.length / 3;
    for (const [t, w] of [[0, .012], [.55, .015], [1, 0]]) {
      const bend = spread * t * t;
      for (const side of (w ? [-1, 1] : [0])) {
        p.push(dx * bend + px * w * side, h * t, dz * bend + pz * w * side);
        n.push(dx * .2, .98, dz * .2);
        const shade = .43 + t * .66;
        c.push(.68 * shade, .88 * shade, .48 * shade);
      }
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(idx); return g;
}

function flowerGeometry() {
  const g = new THREE.BufferGeometry(), p = [], n = [], c = [], idx = [];
  const center = [0, .15, 0], petalColors = ['#fff0cf', '#f0bb67', '#e9a99e', '#f8f4df'].map(color);
  for (let k = 0; k < 5; k++) {
    const a = k * TAU / 5, cx = Math.cos(a) * .095, cz = Math.sin(a) * .095, base = p.length / 3;
    p.push(...center, cx - Math.sin(a) * .045, .18, cz + Math.cos(a) * .045,
      cx + Math.cos(a) * .045, .18, cz + Math.sin(a) * .045);
    const tint = petalColors[k % petalColors.length];
    for (let q = 0; q < 3; q++) { n.push(0, 1, 0); c.push(tint.r, tint.g, tint.b); }
    idx.push(base, base + 1, base + 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}

function stoneGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = .82 + hash(i + 9) * .3;
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * (.58 + hash(i + 61) * .12), p.getZ(i) * f);
  }
  g.computeVertexNormals(); return g;
}

function insideKeepout(px, pz, x, z, entry) {
  // Spawn/landing clearance, the direct entry walk and the training lane remain open.
  if (Math.hypot(px, pz) < 7.2 || Math.hypot(px, pz-7) < 5.9 || Math.hypot(px + 17, pz + 4.4) < 8.2) return true;
  if (Math.abs(px - x) < 4.7 && pz > z + 3 && pz < z + 13) return true;
  const ex = entry?.x ?? x, ez = entry?.z ?? z + 7.25;
  const vx = ex, vz = ez, len2 = vx * vx + vz * vz;
  const t = clamp(((px * vx + pz * vz) / Math.max(len2, .001)), 0, 1);
  if (Math.hypot(px - vx * t, pz - vz * t) < 3.6) return true;
  // Farm, its paths and the base footprint are occupied landscape.
  if (Math.abs(px - x) < 17.5 && pz < z + 11 && pz > z - 40) return true;
  return false;
}

function patchGeometry(x, z, rx, rz, ground, seed, anchorX, anchorZ, entry) {
  const p = [], c = [], idx = [];
  const palette = ['#6e9b4d', '#77a453', '#a0b35d', '#b0b96a', '#638b4b'].map(color);
  const side = 15, stepX = rx * 2 / side, stepZ = rz * 2 / side;
  const points = new Array((side + 1) * (side + 1));
  for (let iz = 0; iz <= side; iz++) for (let ix = 0; ix <= side; ix++) {
    const k = iz * (side + 1) + ix, edge = Math.min(ix, iz, side - ix, side - iz);
    const wobble = edge === 0 ? 0 : (hash(seed + k * 13) - .5) * Math.min(stepX, stepZ) * .55;
    const px = x - rx + ix * stepX + (ix === 0 || ix === side ? 0 : wobble);
    const pz = z - rz + iz * stepZ + (iz === 0 || iz === side ? 0 : (hash(seed + k * 19) - .5) * stepZ * .55);
    const y = ground(px, pz) + .012, tint = palette[Math.floor(hash(seed + k * 23) * palette.length)].clone().multiplyScalar(.94 + hash(seed + k * 29) * .12);
    points[k] = [px, y, pz, tint];
  }
  for (let iz = 0; iz < side; iz++) for (let ix = 0; ix < side; ix++) {
    const ids = [iz * (side + 1) + ix, iz * (side + 1) + ix + 1, (iz + 1) * (side + 1) + ix + 1, (iz + 1) * (side + 1) + ix];
    const centerX = (points[ids[0]][0] + points[ids[2]][0]) * .5, centerZ = (points[ids[0]][2] + points[ids[2]][2]) * .5;
    if (insideKeepout(centerX, centerZ, anchorX, anchorZ, entry) || ids.some(id => insideKeepout(points[id][0], points[id][2], anchorX, anchorZ, entry))) continue;
    for (const id of ids) { const v = points[id]; p.push(v[0], v[1], v[2]); c.push(v[3].r, v[3].g, v[3].b); }
    const b = p.length / 3 - 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function makeBatch(geometry, material, count, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.name = name;
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = true; return mesh;
}

export function createMeadowLandscape({ ground, x = 0, z = 0, entry = null } = {}) {
  if (typeof ground !== 'function') throw new TypeError('createMeadowLandscape requires ground(x,z)');
  const root = new THREE.Group(); root.name = 'Courtyard meadow landscape';
  const patches = new THREE.Group(); patches.name = 'Meadow tonal ground patches'; root.add(patches);
  const bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  const bloomMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#8d927f', roughness: .94 });
  const blades = makeBatch(bladeGeometry(), bladeMat, 5200, 'Meadow grass clumps · 5200 instances');
  const flowers = makeBatch(flowerGeometry(), bloomMat, 1100, 'Meadow wildflower clusters · 1100 instances');
  const stones = makeBatch(stoneGeometry(), stoneMat, 260, 'Meadow stones · 260 instances');
  root.add(blades, flowers, stones);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  let grassN = 0, flowerN = 0, stoneN = 0;
  const groups = [
    { cx: x - 14, cz: z + 13, rx: 15, rz: 11, density: 1250 },
    { cx: x + 14, cz: z + 14, rx: 15, rz: 12, density: 1350 },
    { cx: x - 17, cz: z + 30, rx: 18, rz: 14, density: 1150 },
    { cx: x + 17, cz: z + 31, rx: 18, rz: 15, density: 1250 },
  ];
  const bladeBases = [];
  const slopeAt = (px, pz) => {
    const e = .35, dx = (ground(px + e, pz) - ground(px - e, pz)) / (2 * e), dz = (ground(px, pz + e) - ground(px, pz - e)) / (2 * e);
    return { dx, dz };
  };
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    patches.add(new THREE.Mesh(patchGeometry(g.cx, g.cz, g.rx, g.rz, ground, gi * 97 + 3, x, z, entry), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
    for (let j = 0; j < g.density; j++) {
      // A biased radial distribution overlaps neighboring stands and feathers the edges.
      const a = hash(gi * 10000 + j * 5 + 1) * TAU, rr = Math.sqrt(hash(gi * 10000 + j * 5 + 2));
      const px = g.cx + Math.cos(a) * rr * g.rx, pz = g.cz + Math.sin(a) * rr * g.rz;
      if (insideKeepout(px, pz, x, z, entry)) continue;
      const y = ground(px, pz), h = .58 + hash(j + gi * 133) * .72, slope = slopeAt(px, pz);
      const yaw = hash(j * 7 + gi) * TAU;
      dummy.position.set(px, y - .012, pz);
      dummy.rotation.set(Math.atan(slope.dz), yaw, -Math.atan(slope.dx) + (hash(j * 3 + 17) - .5) * .1);
      const width = .76 + hash(j + 45) * .62;
      dummy.scale.set(width, h, width); dummy.updateMatrix(); blades.setMatrixAt(grassN, dummy.matrix);
      tint.set(['#86ad52', '#82aa5b', '#6f984f', '#a0ac5d'][Math.floor(hash(j * 11 + gi * 17) * 4)]).lerp(color('#397d4a'), hash(j + gi * 17) * .29).multiplyScalar(.88 + hash(j * 9 + 91) * .22); blades.setColorAt(grassN, tint);
      bladeBases.push({ px, pz, y, yaw, width, h, tiltX: Math.atan(slope.dz), tiltZ: -Math.atan(slope.dx), seed: j + gi * 137 });
      grassN++;
      if (hash(j * 13 + gi * 31) > .7 && flowerN < flowers.instanceMatrix.count) {
        const fx = px + (hash(j * 19) - .5) * .32, fz = pz + (hash(j * 23) - .5) * .32;
        if (!insideKeepout(fx, fz, x, z, entry)) {
          const fs = .72 + hash(j * 37) * .86;
          dummy.position.set(fx, ground(fx, fz) - .012, fz); dummy.rotation.set(Math.atan(slopeAt(fx, fz).dz), hash(j * 29) * TAU, 0);
          dummy.scale.setScalar(fs); dummy.updateMatrix(); flowers.setMatrixAt(flowerN, dummy.matrix);
          tint.set(['#f5dfac', '#e8a38e', '#f8f4df', '#f2c460'][Math.floor(hash(j * 41) * 4)]); flowers.setColorAt(flowerN++, tint);
        }
      }
      if (hash(j * 53 + gi * 3) > .94 && stoneN < stones.instanceMatrix.count) {
        dummy.position.set(px, y - .03, pz); dummy.rotation.set(hash(j * 59), yaw, hash(j * 67));
        dummy.scale.set(.18 + hash(j * 71) * .24, .1 + hash(j * 73) * .1, .15 + hash(j * 79) * .2); dummy.updateMatrix(); stones.setMatrixAt(stoneN, dummy.matrix);
        tint.set(['#858c7a', '#aaa58e', '#697c70'][Math.floor(hash(j * 83) * 3)]); stones.setColorAt(stoneN++, tint);
      }
    }
  }
  for (const [mesh, count] of [[blades, grassN], [flowers, flowerN], [stones, stoneN]]) {
    mesh.count = count; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  // Two soft contact rings break the floating-card look without a shadow-map dependency.
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#253b2b', transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide });
  const shadowGeo = new THREE.CircleGeometry(1, 28);
  const shadows = makeBatch(shadowGeo, shadowMat, 180, 'Meadow plant contact shade · 180 instances');
  let shadowN = 0;
  for (let i = 0; i < grassN; i += 29) {
    const m = new THREE.Matrix4(); m.compose(new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3());
    blades.getMatrixAt(i, m); const pos = new THREE.Vector3().setFromMatrixPosition(m), scale = new THREE.Vector3().setFromMatrixScale(m);
    dummy.position.set(pos.x, ground(pos.x, pos.z) + .012, pos.z); dummy.rotation.set(-Math.PI / 2, 0, hash(i) * TAU);
    dummy.scale.set(.14 * scale.x, .09 * scale.z, 1); dummy.updateMatrix(); shadows.setMatrixAt(shadowN++, dummy.matrix);
  }
  shadows.count = shadowN; shadows.instanceMatrix.needsUpdate = true; root.add(shadows);
  const windSample = Math.min(260, bladeBases.length);
  let lastWindBucket = -1;
  root.userData.update = ({ altitude = 0, inside = false, quality = 1, reduced = false, night = 0, player = null, time = 0, wind = .22 } = {}) => {
    const visible = !inside && altitude < 30 && quality > .2;
    root.visible = visible;
    if (!visible) return;
    const px = player?.position?.x ?? 0, pz = player?.position?.z ?? 0;
    const distance = Math.hypot(px - x, pz - z);
    const detail = distance < 58 && !reduced;
    blades.visible = distance < 72 && !reduced; flowers.visible = distance < 72 && !reduced; stones.visible = distance < 78 && !reduced; shadows.visible = distance < 72 && !reduced;
    if (reduced) { blades.count = Math.min(grassN, 1650); flowers.count = Math.min(flowerN, 280); stones.count = Math.min(stoneN, 70); shadows.count = Math.min(shadowN, 48); }
    else { blades.count = grassN; flowers.count = flowerN; stones.count = stoneN; shadows.count = shadowN; }
    const windBucket = Math.floor((Number(time) || 0) * 12);
    if (!reduced && windBucket !== lastWindBucket && windSample) {
      lastWindBucket = windBucket; const strength = clamp(Number(wind) || 0, 0, 1.5);
      for (let i = 0; i < windSample; i++) { const b = bladeBases[i], phase = (Number(time) || 0) * 1.45 + b.px * .17 + b.pz * .11 + b.seed;
        dummy.position.set(b.px, b.y - .012, b.pz); dummy.rotation.set(b.tiltX + Math.sin(phase) * .07 * strength, b.yaw, b.tiltZ + Math.cos(phase * .83) * .085 * strength); dummy.scale.set(b.width, b.h, b.width); dummy.updateMatrix(); blades.setMatrixAt(i, dummy.matrix);
      } blades.instanceMatrix.needsUpdate = true;
    }
    patches.visible = distance < 112;
    bladeMat.color.setScalar(1 - clamp(night, 0, 1) * .18); bloomMat.color.setScalar(1 - clamp(night, 0, 1) * .12);
  };
  root.userData.dispose = () => {
    const geometries = new Set(), materials = new Set();
    root.traverse(o => { if (!o.isMesh) return; if (o.geometry) geometries.add(o.geometry); for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m) materials.add(m); });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); root.removeFromParent();
  };
  root.userData.counts = { grass: grassN, flowers: flowerN, stones: stoneN, contactShadows: shadowN, patchMeshes: patches.children.length, instancedBatches: 4, windUpdatedInstances: windSample };
  return root;
}
