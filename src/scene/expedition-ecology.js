import * as THREE from 'three';
import { addAlpineFlora } from './earth-alpine-flora.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

function seededRandom(seed) {
  let state = 2166136261;
  for (const c of String(seed)) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function surfaceHeight(ground, x, z) {
  // The rendered terrain has 60 cells per axis from the origin to 35 m,
  // then 100 more out to 380 m. Fit small clasts to its triangles across terraces.
  const cell = (value) => {
    const near = Math.abs(value) < 35;
    const step = near ? 35 / 60 : 345 / 100;
    const origin = near ? 0 : Math.sign(value) * 35;
    return [origin + Math.floor((value - origin) / step) * step, step];
  };
  const [x0, dx] = cell(x), [z0, dz] = cell(z);
  const u = (x - x0) / dx, v = (z - z0) / dz;
  const b = ground(x0 + dx, z0), c = ground(x0, z0 + dz);
  return u + v < 1
    ? ground(x0, z0) * (1 - u - v) + b * u + c * v
    : ground(x0 + dx, z0 + dz) * (u + v - 1) + b * (1 - v) + c * (1 - u);
}

function makeMesh(name, positions, colors, indices, material, weights) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (weights) geometry.setAttribute('flex', new THREE.Float32BufferAttribute(weights, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

function plantBatch(animated = true) {
  const positions = [], colors = [], indices = [];
  const weights = animated ? [] : null;
  return {
    vertex(x, y, z, color, flex = 0) {
      const index = positions.length / 3;
      positions.push(x, y, z);
      colors.push(color.r, color.g, color.b);
      weights?.push(flex);
      return index;
    },
    triangle(a, b, c) { indices.push(a, b, c); },
    mesh(name, material) { return makeMesh(name, positions, colors, indices, material, weights); },
  };
}

function meadowMaterial(wind, backlight) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.88, envMapIntensity: 0.3,
    emissive: backlight, emissiveIntensity: 0.16,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ecologyWind = wind;
    shader.vertexShader = 'uniform vec2 ecologyWind;\nattribute float flex;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'float phase = ecologyWind.x * (1.7 + ecologyWind.y * 0.8) + position.x * 0.51 - position.z * 0.28;',
        'float gust = ecologyWind.y * (0.37 + 0.42 * sin(phase) + 0.15 * sin(phase * 2.18));',
        'transformed.x += gust * flex;',
        'transformed.z += gust * flex * 0.44;',
      ].join('\n'));
  };
  return material;
}

function ribbon(batch, x, y, z, angle, length, width, bend, base, tip, flex) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const tint = new THREE.Color();
  let previous;
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const sweep = t * t * bend;
    const edge = width * (i === 3 ? 0.025 : [0.45, 1, 0.74][i]);
    const px = x + cos * sweep, pz = z + sin * sweep;
    const py = y + length * (t - t * t * bend * 0.32);
    tint.copy(base).lerp(tip, t);
    const a = batch.vertex(px - sin * edge, py, pz + cos * edge, tint, flex * t * t);
    const b = batch.vertex(px + sin * edge, py, pz - cos * edge, tint, flex * t * t);
    if (i) {
      batch.triangle(previous, previous + 1, a);
      batch.triangle(a, previous + 1, b);
    }
    previous = a;
  }
}

function wildflower(batch, x, y, z, yaw, height, stem, petal, gold, scale=1) {
  ribbon(batch, x, y, z, yaw, height, 0.007, 0.07, stem, stem, height * 0.32);
  const baseY = y + height * (1 - 0.07 * 0.32);
  const cx = x + Math.cos(yaw) * 0.07, cz = z + Math.sin(yaw) * 0.07;
  const flex = height * 0.32;
  const radius = (0.048 + height * 0.074)*scale;
  const darker = petal.clone().multiplyScalar(0.60);
  const core = batch.vertex(cx, baseY + 0.014, cz, gold, flex);
  const roots = [];
  for (let i = 0; i < 5; i++) {
    const angle = yaw + i * TAU / 5;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const a = batch.vertex(cx + cos * 0.014, baseY, cz + sin * 0.014, darker, flex);
    const b = batch.vertex(cx + (cos - sin * 0.43) * radius * 0.77, baseY + 0.021,
      cz + (sin + cos * 0.43) * radius * 0.77, petal, flex);
    const c = batch.vertex(cx + cos * radius, baseY + 0.039, cz + sin * radius, petal, flex);
    const d = batch.vertex(cx + (cos + sin * 0.43) * radius * 0.8, baseY + 0.023,
      cz + (sin - cos * 0.43) * radius * 0.8, petal, flex);
    batch.triangle(a, b, c);
    batch.triangle(a, c, d);
    roots.push(a);
  }
  roots.forEach((root, i) => batch.triangle(core, root, roots[(i + 1) % roots.length]));
}

function addMeadow(group, random, ground, clear, wind, xeno, detail) {
  const grass = plantBatch(), finerGrass = plantBatch(), flowers = plantBatch();
  const root = new THREE.Color(xeno ? '#335a50' : '#405632');
  const tips = (xeno ? ['#56ae8c', '#8cba72', '#a7b976'] : ['#819b54', '#a5b565', '#68874b', '#c1ba72'])
    .map((value) => new THREE.Color(value));
  const petals = ['#787bd4', '#8171b3', '#a09cdd', '#665eb5'].map((value) => new THREE.Color(value));
  const gold = new THREE.Color('#c9a56e');
  const centers = [
    [-4.2, -2.9, 2.2, 31], [4.1, -2.5, 2.2, 30], [-4.8, -7.1, 2.6, 46],
    [4.7, -8.2, 2.25, 37], [-7.8, -10.7, 3.1, 54], [7.9, -11.3, 2.8, 38],
    [-10.7, -15, 3.9, 65], [11, -12.1, 2.5, 32], [-5.8, -18.4, 2.9, 34],
    [-13, -8.5, 4.1, 46], [-15.5, -19.3, 4.8, 45], [20.6, -10.7, 4.5, 24],
    [-4.9, 3.1, 3.3, 23], [4.8, 2.6, 3.3, 20],
  ];
  centers.forEach(([cx, cz, radius, count], patch) => {
    for (let i = 0; i < count; i++) {
      const theta = random() * TAU, spread = Math.sqrt(random());
      const x = cx + Math.cos(theta) * radius * spread;
      const z = cz + Math.sin(theta) * radius * spread * (0.68 + patch % 3 * 0.13);
      if (!clear(x, z, 0.4)) continue;
      const tall = (0.17 + random() * 0.39) * (1 - spread * 0.42);
      const leafCount = 6 + Math.floor(random() * 5);
      const start = random() * TAU;
      const tint = tips[(patch + Math.floor(random() * 3)) % tips.length];
      for (let j = 0; j < leafCount; j++) {
        const angle = start + j * 2.4 + random() * 0.35;
        const px = x + (random() - 0.5) * 0.18, pz = z + (random() - 0.5) * 0.18;
        const length = tall * (0.63 + random() * 0.71);
        ribbon(j < 4 ? grass : finerGrass, px, ground(px, pz) - 0.025, pz, angle, length,
          0.014 + random() * 0.016, length * (0.21 + random() * 0.46), root, tint, length * 0.63);
      }
      if (patch < 9 && spread < 0.72 && random() < 0.33) {
        const stemHeight = 0.26 + random() * 0.3;
        wildflower(flowers, x, ground(x, z) - 0.02, z, start, stemHeight, tips[0],
          petals[Math.floor(random() * petals.length)], gold);
      }
    }
  });
  const meadow = meadowMaterial(wind, '#566551');
  group.add(grass.mesh('meadow-blades', meadow), flowers.mesh('meadow-wildflowers', meadow));
  const extra = finerGrass.mesh('meadow-fine-blades', meadow);
  group.add(extra);
  detail.push(extra);
}

function crownLeaf(batch, center, length, angle, pitch, tint) {
  const axis = new THREE.Vector3(Math.cos(angle), pitch, Math.sin(angle)).normalize();
  const side = new THREE.Vector3(-axis.z, 0, axis.x).normalize();
  const normal = new THREE.Vector3().crossVectors(axis, side);
  side.addScaledVector(normal, Math.sin(angle * 3.23) * 0.72).normalize();
  const shape = [[-0.53, 0, 0], [-0.16, 0.23, 0], [0.24, 0.19, 0], [0.5, 0, 0.1],
    [0.21, -0.18, -0.02], [-0.22, -0.23, 0], [-0.03, 0, 0.11]];
  const color = tint.clone();
  const vertex = center.clone();
  let start;
  shape.forEach(([along, across, lift], i) => {
    vertex.copy(center).addScaledVector(axis, along * length).addScaledVector(side, across * length)
      .addScaledVector(normal, lift * length);
    color.copy(tint).multiplyScalar(i === 6 ? 1 : 0.79 + i * 0.031);
    const index = batch.vertex(vertex.x, vertex.y, vertex.z, color, length * 0.19);
    if (i === 0) start = index;
  });
  for (let i = 0; i < 6; i++) batch.triangle(start + i, start + (i + 1) % 6, start + 6);
}

function addGrove(group, random, ground, clear, wind, xeno, detail) {
  const canopy = plantBatch(), fringe = plantBatch();
  const bark = ['#514537', '#605141', '#756349'].map((value) => new THREE.Color(value));
  const leafColors = (xeno ? ['#5aab86', '#81ba8e', '#69a49d', '#b6bf75']
    : ['#65834d', '#7c9652', '#59784c', '#a3a65e', '#8faa63']).map((value) => new THREE.Color(value));
  const wood = [];
  const limb = (a, b, radius) => wood.push({ a, b, radius });
  const sites = [[-9.2, -11.8], [-13.8, -13.2], [-11.2, -21], [-17.4, -24], [-7.8, -29],
    [-20, -16], [-14, -33], [-22, -30], [23.3, -25], [24, -34], [8, -36], [17.7, -39]];
  sites.forEach(([cx, cz], index) => {
    const x = cx + (random() - 0.5) * 1.6, z = cz + (random() - 0.5) * 2;
    if (!clear(x, z, 2)) return;
    const h = (3.4 + random() * 2.45) * (index < 2 ? 0.9 : 1);
    const base = new THREE.Vector3(x, ground(x, z) - 0.18, z);
    const knee = base.clone().add(new THREE.Vector3((random() - 0.5) * 0.46, h * 0.45, (random() - 0.5) * 0.38));
    const fork = knee.clone().add(new THREE.Vector3((random() - 0.5) * 0.64, h * 0.36, (random() - 0.5) * 0.46));
    const crown = fork.clone().add(new THREE.Vector3((random() - 0.5) * 0.8, h * 0.25, (random() - 0.5) * 0.65));
    const radius = h * (0.027 + random() * 0.012);
    limb(base, knee, radius);
    limb(knee, fork, radius * 0.55);
    limb(fork, crown, radius * 0.35);

    const lobes = [];
    const heading = random() * TAU;
    for (let j = 0; j < 7; j++) {
      const angle = heading + j * 2.39 + random() * 0.55;
      const from = knee.clone().lerp(fork, 0.12 + j * 0.125);
      const reach = h * (0.12 + random() * 0.14);
      const elbow = from.clone().add(new THREE.Vector3(Math.cos(angle) * reach, h * (0.1 + random() * 0.11), Math.sin(angle) * reach));
      const tip = elbow.clone().add(new THREE.Vector3(Math.cos(angle + 0.45) * reach * 0.47,
        h * (0.08 + random() * 0.095), Math.sin(angle + 0.45) * reach * 0.47));
      const twig = elbow.clone().add(new THREE.Vector3(Math.cos(angle - 1.05) * reach * 0.59,
        h * 0.12, Math.sin(angle - 1.05) * reach * 0.59));
      limb(from, elbow, radius * (0.37 - j * 0.025));
      limb(elbow, tip, radius * 0.16);
      limb(elbow, twig, radius * 0.12);
      lobes.push({ center: tip, size: h * (0.105 + random() * 0.048) },
        { center: twig, size: h * (0.07 + random() * 0.035) });
    }
    lobes.push({ center: crown, size: h * 0.15 });
    for (const { center, size } of lobes) {
      const count = 15 + Math.floor(size * 27);
      for (let n = 0; n < count; n++) {
        const angle = random() * TAU, r = Math.sqrt(random()) * size;
        const leafCenter = center.clone().add(new THREE.Vector3(Math.cos(angle) * r,
          (random() - 0.49) * size * 1.07, Math.sin(angle) * r * 0.83));
        const color = leafColors[(index + Math.floor(random() * leafColors.length)) % leafColors.length];
        crownLeaf(n % 3 === 0 ? fringe : canopy, leafCenter, 0.17 + random() * 0.29,
          random() * TAU, (random() - 0.55) * 1.45, color);
      }
    }
  });

  const cylinders = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 1, 1.08, 7),
    new THREE.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.24 }), wood.length);
  cylinders.name = 'grove-trunks-and-branches';
  const limbPose = new THREE.Object3D(), axis = new THREE.Vector3();
  wood.forEach(({ a, b, radius }, index) => {
    axis.subVectors(b, a);
    limbPose.position.copy(a).lerp(b, 0.5);
    limbPose.scale.set(radius, axis.length(), radius);
    limbPose.quaternion.setFromUnitVectors(UP, axis.normalize());
    limbPose.updateMatrix();
    cylinders.setMatrixAt(index, limbPose.matrix);
    cylinders.setColorAt(index, bark[index % bark.length]);
  });
  const foliage = meadowMaterial(wind, '#76805c');
  const main = canopy.mesh('grove-leaf-clusters', foliage);
  const extra = fringe.mesh('grove-leaf-fringe', foliage);
  group.add(cylinders, main, extra);
  detail.push(extra);
}

function addScree(group, random, ground, clear, detail) {
  const clasts = plantBatch(false), grains = plantBatch(false);
  const colors = ['#8a5941', '#a87355', '#9e6246', '#bd865f', '#a77961'].map((value) => new THREE.Color(value));
  const ochre = ['#ba8550', '#c29259', '#a87149'].map((value) => new THREE.Color(value));
  const pockets = [[-4.4, -3, 1.8, 5], [5, -7.5, 2.7, 9], [-12, -11, 3.7, 12], [-8, -17, 2.2, 6],
    [-17, -24, 4, 11], [25, -25, 6, 12], [9, -28, 5, 6], [-9, -33, 4.2, 9], [17, -35, 3.4, 8]];
  const rock = (batch, x, z, width, tint) => {
    const count = 5 + Math.floor(random() * 3), angle = random() * TAU;
    const depth = width * (0.46 + random() * 0.4);
    const height = width * (0.2 + random() * 0.31);
    const outline = [];
    const top = tint.clone().multiplyScalar(1.09);
    const side = tint.clone().multiplyScalar(0.87);
    const base = tint.clone().multiplyScalar(0.74);
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < count; i++) {
      const phi = (i + (random() - 0.5) * 0.37) * TAU / count;
      const dx = Math.cos(phi) * width * (0.72 + random() * 0.28);
      const dz = Math.sin(phi) * depth * (0.69 + random() * 0.31);
      outline.push([dx * c - dz * s, dx * s + dz * c]);
    }
    const ring = outline.map(([dx, dz]) => {
      const px = x + dx, pz = z + dz;
      const topX = x + dx * (0.5 + random() * 0.29) - width * 0.08;
      const topZ = z + dz * (0.53 + random() * 0.19);
      return [
        batch.vertex(px, ground(px, pz) - Math.max(0.11, height * 0.52), pz, base),
        batch.vertex(px, ground(px, pz) + height * 0.2, pz, side),
        batch.vertex(topX, ground(topX, topZ) + height * (0.68 + random() * 0.28), topZ, top),
      ];
    });
    const crown = batch.vertex(x - width * 0.11, ground(x - width * 0.11, z) + height, z, tint);
    ring.forEach(([a, b, c], i) => {
      const [na, nb, nc] = ring[(i + 1) % count];
      batch.triangle(a, b, na);
      batch.triangle(na, b, nb);
      batch.triangle(b, c, nb);
      batch.triangle(nb, c, nc);
      batch.triangle(c, crown, nc);
    });
  };
  pockets.forEach(([cx, cz, spread, count], patch) => {
    for (let j = 0; j < count; j++) {
      const theta = random() * TAU, radius = Math.sqrt(random()) * spread;
      const x = cx + Math.cos(theta) * radius, z = cz + Math.sin(theta) * radius * 0.62;
      const width = (0.08 + random() ** 2.8 * 0.66) * (patch < 2 ? 0.72 : 1);
      if (!clear(x, z, width)) continue;
      rock(clasts, x, z, width, colors[Math.floor(random() * colors.length)]);
    }
    for (let j = 0; j < 8 + patch % 4; j++) {
      const x = cx + (random() - 0.5) * spread * 2.4, z = cz + (random() - 0.5) * spread * 1.8;
      if (clear(x, z, 0.1)) rock(grains, x, z, 0.022 + random() ** 2 * 0.09, ochre[j % ochre.length]);
    }
  });
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, flatShading: true });
  group.add(clasts.mesh('embedded-wind-cut-clasts', stone));
  const fine = grains.mesh('ochre-grains', stone);
  group.add(fine);
  detail.push(fine);
}

/** Near and middle distance ecological dressing, deterministic per seed. */
export function createExpeditionEcology(seed, biome, terrainHeight, markers = [], { suppressEarthFlora = false } = {}) {
  const group = new THREE.Group();
  group.name = 'expedition-ecology';
  group.userData.update = () => {};
  const flora = biome?.floraStyle ?? 'xeno';
  if (biome?.airless || !['lush', 'xeno', 'martian-canyon'].includes(flora)) return group;
  // Earth uses the composed future courtyard for its foreground garden. The
  // older procedural flower beds and groves remain available to other biomes,
  // while this branch keeps the landing view clean and deliberately framed.
  if (suppressEarthFlora && biome?.name === 'earth-alpine') return group;

  const random = seededRandom(seed + ':ecology');
  const ground = (x, z) => terrainHeight(x, z, seed);
  const clear = (x, z, radius) => {
    if (Math.hypot(x, z) < 2.85 + radius || (z < 1 && z > -32 && Math.abs(x) < 2.3 + radius)) return false;
    if (Math.hypot(x - 13, z + 22) < 8 + radius || Math.hypot(x + 18, z + 30) < 5.1 + radius) return false;
    if (Math.hypot(Math.abs(x) - 7, z + 5) < 1.65 + radius) return false;
    return !markers?.some?.((m) => {
      const mx = m?.x ?? m?.position?.x, mz = m?.z ?? m?.position?.z;
      return mx != null && mz != null && Math.hypot(x - mx, z - mz) < (Number(m.radius) || 1.65) + radius;
    });
  };

  const wind = { value: new THREE.Vector2() };
  const detail = [];
  if (flora === 'martian-canyon') addScree(group, random, (x, z) => surfaceHeight(ground, x, z), clear, detail);
  else if (biome.name==='earth-alpine') {
    // Thousands of tufts share the same grid triangles. Cache their vertices
    // for this construction only, without affecting other surfaces or seeds.
    const samples=new Map();
    const atVertex=(x,z)=>{
      const key=Math.round(x*1000)*1000000+Math.round(z*1000);
      if(!samples.has(key)) samples.set(key,ground(x,z));
      return samples.get(key);
    };
    addAlpineFlora(group, random, (x,z)=>{
      const span=Math.max(Math.abs(x),Math.abs(z));
      const step=span<60?.5:span<100?2:4;
      const a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
      const u=(x-a)/step,v=(z-b)/step;
      const left=atVertex(a,b+step),right=atVertex(a+step,b);
      return u+v<1 ? atVertex(a,b)*(1-u-v)+right*u+left*v
        : atVertex(a+step,b+step)*(u+v-1)+right*(1-v)+left*(1-u);
    },wind,detail,plantBatch,wildflower);
  } else {
    addMeadow(group, random, ground, clear, wind, flora === 'xeno', detail);
    addGrove(group, random, ground, clear, wind, flora === 'xeno', detail);
  }

  group.userData.update = (timeSeconds, wind01 = 0.35, quality01 = 1) => {
    const quality = Math.min(1, Math.max(0, Number(quality01) || 0));
    const strength = Math.min(1, Math.max(0, Number(wind01) || 0));
    wind.value.set(Number.isFinite(timeSeconds) ? timeSeconds : 0, strength * (quality < 0.42 ? 0.57 : 1));
    for (const mesh of detail) mesh.visible = quality >= 0.42;
  };
  return group;
}
