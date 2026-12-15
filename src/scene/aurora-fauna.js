import * as THREE from 'three';
import { blade, twinArc } from './port-forms.js';
import {
  createElysanthemCeramic,
  createElysanthemColdPearl,
  createElysanthemGoldTrim,
  createElysanthemAzureGlass,
  createElysanthemGuideLight,
  createElysanthemWarmWindow,
} from './elysanthem-palette.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.18, ...options });
}

function mesh(group, geometry, material, position, scale) {
  const object = new THREE.Mesh(geometry, material);
  if (position) object.position.set(...position);
  if (scale) object.scale.set(...scale);
  group.add(object);
  return object;
}

function ellipsoid(group, material, position, scale, geometry = new THREE.SphereGeometry(1, 18, 12)) {
  return mesh(group, geometry, material, position, scale);
}

function link(group, a, b, radiusA, radiusB, material, radial = 8) {
  const start = V(...a), end = V(...b);
  const direction = end.clone().sub(start);
  const object = mesh(group, new THREE.CylinderGeometry(radiusB, radiusA, direction.length(), radial, 1), material);
  object.position.copy(start).add(end).multiplyScalar(0.5);
  object.quaternion.setFromUnitVectors(V(0, 1, 0), direction.normalize());
  return object;
}

function tube(group, points, radius, material, tubularSegments = 24, radialSegments = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => V(...point)));
  return mesh(group, new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false), material);
}

function createRay() {
  const group = new THREE.Group();
  group.name = 'aurora-fauna-ray';
  const bodyMat = mat('#126d81', { roughness: 0.24, metalness: 0.26, emissive: '#073747', emissiveIntensity: 0.3 });
  const undersideMat = mat('#9ce8dd', { roughness: 0.28, metalness: 0.08, emissive: '#155f69', emissiveIntensity: 0.12 });
  const edgeMat = new THREE.MeshBasicMaterial({ color: '#40f2ed' });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#8cffff' });
  const finMat = new THREE.MeshBasicMaterial({ color: '#36a9c6', transparent: true, opacity: 0.47, side: THREE.DoubleSide, depthWrite: false, vertexColors: true });
  const body = new THREE.Group();
  body.position.y = 3.18;
  group.add(body);

  ellipsoid(body, bodyMat, [0, 0, 0.05], [0.37, 0.22, 1.08]);
  ellipsoid(body, undersideMat, [0, -0.12, 0.12], [0.27, 0.10, 0.74]);
  ellipsoid(body, bodyMat, [0, 0.07, 0.62], [0.24, 0.16, 0.46]);
  // Twin bioluminescent sensory eyes frame the tapered forward prow (+Z).
  for (const side of [-1, 1]) {
    ellipsoid(body, glowMat, [side * 0.265, 0.105, 0.81], [0.09, 0.07, 0.12]);
    ellipsoid(body, edgeMat, [side * 0.30, 0.02, 0.75], [0.035, 0.026, 0.16]);
    tube(body, [[side * 0.10, 0.11, 0.95], [side * 0.21, 0.20, 1.12], [side * 0.34, 0.14, 1.16]], 0.018, edgeMat, 12, 5);
  }
  ellipsoid(body, glowMat, [0, 0.16, 1.02], [0.055, 0.035, 0.13]);

  // A finely tessellated, two-tone sail deforms in place so the wing tips lag behind its pulse.
  const wingSides = [-1, 1].map(side => {
    const nx = 20, nz = 10;
    const positions = [], colors = [], indices = [];
    for (let ix = 0; ix <= nx; ix++) {
      const u = ix / nx;
      for (let iz = 0; iz <= nz; iz++) {
        const v = iz / nz;
        const x = side * (0.19 + 2.42 * u);
        const z = 0.39 - 0.76 * u + (v - 0.5) * (0.38 + 0.54 * Math.sin(u * Math.PI));
        positions.push(x, 3.18, z);
        const c = new THREE.Color().setRGB(
          0.08 + 0.11 * (1 - u),
          0.49 + 0.20 * (1 - u),
          0.64 + 0.19 * u,
        );
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
      const a = ix * (nz + 1) + iz, b = a + nz + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const sail = mesh(group, geometry, finMat);
    const base = geometry.attributes.position.array.slice();
    const rimPoints = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      rimPoints.push([side * (0.20 + 2.42 * u), 3.18, 0.39 - 0.76 * u + 0.5 * (0.38 + 0.54 * Math.sin(u * Math.PI))]);
    }
    const rim = tube(group, rimPoints, 0.021, edgeMat, 40, 5);
    return { side, geometry, base, sail, rim };
  });

  // Two separate tapering sensory streamers trail behind the body.
  const tails = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13, -0.04, -0.77);
    body.add(pivot);
    tube(pivot, [[0, 0, 0], [side * 0.07, -0.04, -0.38], [side * 0.20, 0.02, -0.82], [side * 0.13, 0.08, -1.42]], 0.035, bodyMat, 28, 6);
    ellipsoid(pivot, edgeMat, [side * 0.13, 0.08, -1.43], [0.055, 0.055, 0.19], new THREE.SphereGeometry(1, 12, 8));
    return pivot;
  });

  group.userData.animate = ({ time = 0, dt = 0, bonded = false, scanning = 0, near = false, reduced = false } = {}) => {
    const t = Number.isFinite(time) ? time : 0;
    const slow = reduced ? 0.45 : 1;
    const pulse = Math.sin(t * 2.15 * slow);
    body.position.y = 3.18 + (reduced ? 0 : 0.11 * pulse);
    body.rotation.z = reduced ? 0 : 0.035 * Math.sin(t * 1.1);
    body.rotation.x = reduced ? 0 : 0.035 * Math.sin(t * 0.8 + 0.7);
    for (const { side, geometry, base } of wingSides) {
      const attr = geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        const u = base[i * 3] * side;
        const lag = u / 2.62;
        attr.setY(i, base[i * 3 + 1] + (reduced ? 0 : Math.sin(t * 3.1 * slow - lag * 2.8 + side * 0.2) * 0.22 * lag));
        attr.setZ(i, base[i * 3 + 2] + (reduced ? 0 : Math.sin(t * 2.2 * slow - lag * 2.1) * 0.11 * lag));
      }
      attr.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    tails.forEach((tail, i) => { tail.rotation.x = reduced ? 0 : 0.12 * Math.sin(t * 1.7 + i * Math.PI); tail.rotation.y = reduced ? 0 : 0.18 * Math.sin(t * 1.25 + i); });
    bodyMat.emissiveIntensity = bonded ? 0.72 : near ? 0.46 : 0.3;
    const scan = Math.max(0, Math.min(1, scanning));
    edgeMat.color.setHex(bonded ? 0x8ffff3 : 0x40f2ed);
    glowMat.color.setHex(scan > 0.02 ? 0xc1ffff : 0x8cffff);
    group.userData.lastDelta = dt;
  };
  return group;
}

function createWarden() {
  const group = new THREE.Group();
  group.name = 'aurora-fauna-warden';
  const hide = mat('#28363b', { roughness: 0.38, metalness: 0.22, emissive: '#101c20', emissiveIntensity: 0.22 });
  const armor = mat('#667478', { roughness: 0.25, metalness: 0.52, flatShading: true, emissive: '#17282a', emissiveIntensity: 0.18 });
  const underside = mat('#a9b4a9', { roughness: 0.5, metalness: 0.08 });
  const amber = mat('#f0a23c', { roughness: 0.22, metalness: 0.24, emissive: '#9b4813', emissiveIntensity: 0.45, flatShading: true });
  const cyan = new THREE.MeshBasicMaterial({ color: '#70fff1' });
  const dark = mat('#101d20', { roughness: 0.24, metalness: 0.32 });
  const torso = new THREE.Group();
  group.add(torso);
  ellipsoid(torso, hide, [0, 1.35, -0.02], [0.60, 0.50, 1.15]);
  ellipsoid(torso, underside, [0, 1.12, 0.34], [0.44, 0.27, 0.77]);
  ellipsoid(torso, armor, [0, 1.72, -0.10], [0.52, 0.22, 0.96], new THREE.IcosahedronGeometry(1, 1));
  // Layered dorsal plates and a broken amber crystal ridge form a living, mineral silhouette.
  const crystalLight = [];
  for (let i = 0; i < 5; i++) {
    const z = 0.62 - i * 0.39;
    const plate = ellipsoid(torso, armor, [0, 1.73 + (i % 2) * 0.035, z], [0.55 - i * 0.035, 0.18, 0.29], new THREE.IcosahedronGeometry(1, 0));
    plate.rotation.z = (i % 2 ? -1 : 1) * 0.035;
    const crystal = mesh(torso, new THREE.OctahedronGeometry(0.24 + (i % 3) * 0.055, 0), amber, [0, 1.93 + (i % 2) * 0.04, z - 0.03]);
    crystal.scale.set(0.72, 1.45 + (i % 2) * 0.3, 0.78);
    crystal.rotation.z = (i - 2) * 0.09;
    crystalLight.push(crystal);
  }
  // Neck and expressive wedge-shaped head; forward is +Z.
  ellipsoid(torso, hide, [0, 1.44, 0.92], [0.40, 0.40, 0.54]);
  ellipsoid(torso, armor, [0, 1.52, 1.27], [0.43, 0.34, 0.52], new THREE.IcosahedronGeometry(1, 1));
  ellipsoid(torso, underside, [0, 1.30, 1.48], [0.30, 0.16, 0.34]);
  for (const side of [-1, 1]) {
    ellipsoid(torso, dark, [side * 0.29, 1.63, 1.43], [0.09, 0.10, 0.11]);
    ellipsoid(torso, cyan, [side * 0.32, 1.65, 1.48], [0.045, 0.06, 0.062]);
    ellipsoid(torso, dark, [side * 0.12, 1.28, 1.73], [0.045, 0.035, 0.03]);
    tube(torso, [[side * 0.25, 1.78, 1.12], [side * 0.43, 1.95, 0.99], [side * 0.48, 2.10, 0.76]], 0.055, armor, 14, 6);
    tube(torso, [[side * 0.17, 1.25, 1.62], [side * 0.30, 1.20, 1.82], [side * 0.39, 1.26, 1.93]], 0.014, cyan, 12, 4);
  }

  // Four articulated legs use paired organic tapered forms; broad pads rest on y=0.
  const legs = [];
  for (const side of [-1, 1]) for (const fore of [true, false]) {
    const z = fore ? 0.66 : -0.72;
    const hip = new THREE.Group();
    hip.position.set(side * 0.43, 1.28, z);
    torso.add(hip);
    ellipsoid(hip, armor, [side * 0.04, -0.08, 0], [0.27, 0.33, 0.35], new THREE.IcosahedronGeometry(1, 0));
    link(hip, [0, 0, 0], [side * 0.04, -0.52, fore ? 0.05 : -0.02], 0.18, 0.12, hide, 9);
    const knee = new THREE.Group();
    knee.position.set(side * 0.04, -0.52, fore ? 0.05 : -0.02);
    hip.add(knee);
    ellipsoid(knee, amber, [0, 0, 0], [0.15, 0.15, 0.15], new THREE.IcosahedronGeometry(1, 0));
    link(knee, [0, 0, 0], [side * 0.03, -0.52, fore ? 0.10 : -0.10], 0.13, 0.085, armor, 9);
    const foot = new THREE.Group();
    foot.position.set(side * 0.03, -0.52, fore ? 0.10 : -0.10);
    knee.add(foot);
    ellipsoid(foot, hide, [0, -0.045, 0.14], [0.21, 0.13, 0.28]);
    legs.push({ hip, knee, foot, side, fore });
  }
  // Long, tapering tail curves down and back, with a flexible three-part silhouette.
  const tail = new THREE.Group();
  tail.position.set(0, 1.42, -1.0);
  torso.add(tail);
  tube(tail, [[0, 0, 0], [0, -0.08, -0.42], [0.05, 0.05, -0.88], [0.02, 0.18, -1.42], [0.14, 0.26, -1.90]], 0.13, hide, 32, 8);
  ellipsoid(tail, armor, [0.14, 0.26, -1.88], [0.16, 0.13, 0.32], new THREE.IcosahedronGeometry(1, 0));
  const tailGlow = ellipsoid(tail, amber, [0.15, 0.29, -2.03], [0.07, 0.065, 0.16], new THREE.SphereGeometry(1, 12, 8));
  group.userData.animate = ({ time = 0, dt = 0, bonded = false, scanning = 0, near = false, reduced = false } = {}) => {
    const t = Number.isFinite(time) ? time : 0;
    const motion = reduced ? 0 : 1;
    const breath = Math.sin(t * 1.65) * 0.025 * motion;
    torso.position.y = breath;
    torso.rotation.z = reduced ? 0 : Math.sin(t * 0.58) * 0.018;
    torso.rotation.x = reduced ? 0 : Math.sin(t * 0.7) * 0.012;
    legs.forEach((leg, index) => {
      const phase = t * 3.0 + ((leg.fore ? 0 : Math.PI) + (leg.side < 0 ? Math.PI : 0));
      const stride = Math.sin(phase) * 0.20 * motion;
      leg.hip.rotation.x = stride;
      leg.knee.rotation.x = 0.12 + Math.max(0, Math.sin(phase + 0.5)) * 0.28 * motion;
      leg.foot.rotation.x = -stride * 0.45;
    });
    const scan = Math.max(0, Math.min(1, scanning));
    tail.rotation.y = reduced ? 0 : 0.16 * Math.sin(t * 1.25);
    tail.rotation.x = reduced ? 0 : 0.10 * Math.sin(t * 0.92 + 0.5);
    tailGlow.material = amber;
    hide.emissiveIntensity = bonded ? 0.58 : near ? 0.34 : 0.22;
    armor.emissiveIntensity = bonded ? 0.42 : 0.18;
    amber.emissiveIntensity = bonded ? 0.95 : 0.45;
    if (scan > 0) {
      const pulse = reduced ? 0 : 0.08 * Math.sin(t * 5.0);
      crystalLight.forEach(crystal => { if (crystal) crystal.scale.y = 1.45 + pulse + scan * 0.16; });
    } else crystalLight.forEach((crystal, i) => { if (crystal) crystal.scale.y = 1.45 + (i % 2) * 0.3; });
    group.userData.lastDelta = dt;
  };
  return group;
}

/**
 * 极光浮伞水母（Glider）：半透明珠青穹顶伞盖 + 香槟金共振核心 + 4 条正弦摆动触须。
 * 适合大气/冰封/低重力世界，在玩家靠近时缓降脉动回应扫描。
 */
function createGlider(accentHex = '#68f2ff') {
  const group = new THREE.Group();
  group.name = 'aurora-fauna-glider';
  const domeMat = new THREE.MeshStandardMaterial({
    color: '#d9f2ff',
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.34,
    roughness: 0.22,
    metalness: 0.14,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#f5be6b',
    emissive: '#eba14a',
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.62,
  });
  const tentacleMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.72,
  });

  const body = new THREE.Group();
  body.position.y = 2.65;
  group.add(body);

  // 半球伞盖 + 边缘波纹金环
  const bellGeo = new THREE.SphereGeometry(0.95, 22, 12, 0, TAU, 0, Math.PI * 0.56);
  const bell = mesh(body, bellGeo, domeMat, [0, 0.08, 0], [1, 0.78, 1]);
  const rim = mesh(body, new THREE.TorusGeometry(0.91, 0.032, 6, 32), coreMat, [0, 0.02, 0]);
  rim.rotation.x = Math.PI * 0.5;
  const heart = ellipsoid(body, coreMat, [0, -0.05, 0], [0.22, 0.28, 0.22], new THREE.OctahedronGeometry(1, 1));

  // 4 条低垂发光触须
  const tendrils = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.42, -0.06, Math.sin(a) * 0.42);
    body.add(pivot);
    tube(pivot, [
      [0, 0, 0],
      [Math.cos(a) * 0.12, -0.52, Math.sin(a) * 0.12],
      [Math.cos(a) * 0.04, -1.12, Math.sin(a) * 0.04],
      [Math.cos(a) * 0.14, -1.68, Math.sin(a) * 0.14],
    ], 0.026, tentacleMat, 18, 5);
    tendrils.push({ pivot, phase: i * 1.57 });
  }

  group.userData.animate = ({ time = 0, dt = 0, bonded = false, scanning = 0, near = false, reduced = false } = {}) => {
    const t = Number.isFinite(time) ? time : 0;
    const pulse = reduced ? 0 : Math.sin(t * 2.4);
    const hoverTarget = near ? 1.85 : 2.65;
    body.position.y += (hoverTarget + pulse * 0.16 - body.position.y) * Math.min(1, (dt || 0.016) * 3.5);
    bell.scale.set(1 + pulse * 0.06, 0.78 - pulse * 0.05, 1 + pulse * 0.06);
    heart.rotation.y = reduced ? 0 : t * 1.1;
    for (let i = 0; i < tendrils.length; i += 1) {
      const tr = tendrils[i];
      tr.pivot.rotation.z = reduced ? 0 : Math.sin(t * 2.2 + tr.phase) * 0.16;
      tr.pivot.rotation.x = reduced ? 0 : Math.cos(t * 1.8 + tr.phase) * 0.12;
    }
    const boost = Math.max(0, Math.min(1, scanning));
    domeMat.emissiveIntensity = (bonded ? 0.68 : near ? 0.52 : 0.34) + boost * 0.32;
    coreMat.emissiveIntensity = (near ? 1.25 : 0.85) + boost * 0.45;
    group.userData.lastDelta = dt;
  };
  return group;
}

/**
 * 晶簇三足行者（Strider）：曜石流线躯壳 + 3 条二段铰接轻步长足 + 背部共振晶簇。
 * 适合岩质/峡谷/火山世界，巡逻漫步并在高速逼近时触发警觉侧步与琥珀预警光。
 */
function createStrider(accentHex = '#ffb454') {
  const group = new THREE.Group();
  group.name = 'aurora-fauna-strider';
  const shellMat = mat('#36434c', { roughness: 0.30, metalness: 0.42, flatShading: true });
  const trimMat = mat('#dce6f5', { roughness: 0.26, metalness: 0.24 });
  const crystalMat = mat(accentHex, {
    roughness: 0.20,
    metalness: 0.25,
    emissive: accentHex,
    emissiveIntensity: 0.52,
    flatShading: true,
  });

  const torso = new THREE.Group();
  torso.position.y = 1.62;
  group.add(torso);

  ellipsoid(torso, shellMat, [0, 0, 0], [0.56, 0.36, 0.76], new THREE.IcosahedronGeometry(1, 1));
  ellipsoid(torso, trimMat, [0, 0.16, 0.12], [0.42, 0.18, 0.54]);
  // 背部三簇呼吸晶柱
  const crystals = [];
  for (let i = -1; i <= 1; i += 1) {
    const c = mesh(torso, new THREE.OctahedronGeometry(0.18 + (i === 0 ? 0.08 : 0), 0), crystalMat, [i * 0.22, 0.38, -0.06 - Math.abs(i) * 0.12]);
    c.scale.set(0.68, 1.55, 0.68);
    c.rotation.z = -i * 0.24;
    crystals.push(c);
  }

  // 三条放射分布二段铰接长足（稳定三脚步态）
  const legs = [];
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + Math.PI * 0.16;
    const dirX = Math.cos(a), dirZ = Math.sin(a);
    const hip = new THREE.Group();
    hip.position.set(dirX * 0.44, -0.10, dirZ * 0.44);
    hip.rotation.y = -a;
    torso.add(hip);
    link(hip, [0, 0, 0], [0.48, -0.64, 0], 0.085, 0.06, shellMat, 7);
    const knee = new THREE.Group();
    knee.position.set(0.48, -0.64, 0);
    hip.add(knee);
    ellipsoid(knee, crystalMat, [0, 0, 0], [0.09, 0.09, 0.09], new THREE.OctahedronGeometry(1, 0));
    link(knee, [0, 0, 0], [0.22, -0.88, 0], 0.06, 0.036, trimMat, 7);
    legs.push({ hip, knee, phase: i * (TAU / 3) });
  }

  group.userData.animate = ({ time = 0, dt = 0, bonded = false, scanning = 0, near = false, alert = false, reduced = false } = {}) => {
    const t = Number.isFinite(time) ? time : 0;
    const speedMul = alert ? 1.85 : 1.0;
    const motion = reduced ? 0 : 1;
    torso.position.y = 1.62 + Math.sin(t * 3.4 * speedMul) * 0.055 * motion;
    torso.rotation.x = Math.sin(t * 1.7 * speedMul) * 0.04 * motion;
    for (let i = 0; i < legs.length; i += 1) {
      const leg = legs[i];
      const p = t * 3.6 * speedMul + leg.phase;
      leg.hip.rotation.z = Math.sin(p) * 0.24 * motion;
      leg.knee.rotation.z = -0.18 + Math.max(0, Math.cos(p)) * 0.34 * motion;
    }
    const scan = Math.max(0, Math.min(1, scanning));
    crystalMat.emissiveIntensity = (alert ? 1.15 : bonded ? 0.85 : near ? 0.68 : 0.52) + scan * 0.35;
    for (let i = 0; i < crystals.length; i += 1) {
      crystals[i].scale.y = 1.55 + (alert ? 0.24 : 0) + Math.sin(t * 4.2 + i) * 0.12 * motion;
    }
    group.userData.lastDelta = dt;
  };
  return group;
}

/**
 * 太阳系人造单位 1：ELYSANTHEM 伴飞光学勘测浮游艇（Solar Survey Drone）
 * 遵循双弧星港四色规范：冷珠白收尖双弧翼 + 深海蓝光学传感舱 + 内嵌冰蓝光学端口。
 */
function createSolarSurveyDrone(accentHex = null) {
  const group = new THREE.Group();
  group.name = 'aurora-solar-drone';
  const pearl = createElysanthemCeramic();
  const cold = createElysanthemColdPearl();
  const gold = createElysanthemGoldTrim();
  const glass = createElysanthemAzureGlass();
  const guide = createElysanthemGuideLight();
  const warm = createElysanthemWarmWindow();
  if (accentHex) guide.color.lerp(new THREE.Color(accentHex), 0.35);

  const body = new THREE.Group();
  body.position.y = 2.85;
  group.add(body);

  // 流线珠白中枢艇体 + 深蓝前视光学舱罩
  ellipsoid(body, pearl, [0, 0, 0.05], [0.54, 0.28, 0.92]);
  ellipsoid(body, glass, [0, 0.105, 0.51], [0.37, 0.195, 0.49]);
  ellipsoid(body, cold, [0, -0.14, 0.02], [0.42, 0.12, 0.68]);

  // The two wing roots meet inside the hull. Only the sensor pulses.
  const fins=twinArc(body,{pearl,trim:gold,glass},{
    span:1.55,bow:.65,width:.21,depth:.058,roll:1.44,lift:.024,name:'Survey foil',
  });
  const lens=ellipsoid(body,guide,[0,-.198,.28],[.14,.024,.12]);
  const beacon = ellipsoid(body, warm, [0, 0.04, 0.88], [0.06, 0.05, 0.09], new THREE.OctahedronGeometry(1, 0));
  const beaconSize = beacon.scale.clone();

  group.userData.animate = ({ time = 0, dt = 0, bonded = false, scanning = 0, near = false, reduced = false } = {}) => {
    const t = Number.isFinite(time) ? time : 0;
    const pulse = reduced ? 0 : Math.sin(t * 2.1);
    const targetY = near ? 2.35 : 2.85;
    body.position.y += (targetY + pulse * 0.12 - body.position.y) * Math.min(1, (dt || 0.016) * 4.0);
    body.rotation.z = reduced ? 0 : Math.sin(t * 1.15) * 0.04;
    body.rotation.x = reduced ? 0 : Math.cos(t * 0.9) * 0.03;
    fins[0].rotation.x=1.44+pulse*.025;
    const boost = Math.max(0, Math.min(1, scanning));
    lens.visible=near || bonded || boost>0;
    beacon.scale.copy(beaconSize).multiplyScalar(1 + boost * 0.45);
    group.userData.lastDelta = dt;
  };
  return group;
}

/**
 * 太阳系人造单位 2：ELYSANTHEM 四足自动地质勘测机（Solar Survey Rover）
 * 遵循双弧星港四色规范：冷珠白陶瓷装甲舱 + 深蓝光谱舱窗 + 香槟细金弧轨 + 四条精密机械支腿 + 激光测绘塔。
 */
function createSolarSurveyRover(accentHex = null) {
  const group = new THREE.Group();
  group.name = 'aurora-solar-rover';
  const pearl = createElysanthemCeramic();
  const cold = createElysanthemColdPearl();
  const gold = createElysanthemGoldTrim();
  const glass = createElysanthemAzureGlass();
  const guide = createElysanthemGuideLight();
  const warm = createElysanthemWarmWindow();
  if (accentHex) guide.color.lerp(new THREE.Color(accentHex), 0.35);

  const chassis = new THREE.Group();
  chassis.position.y = 1.18;
  group.add(chassis);

  // 主设备舱 + 深蓝全景光学探测带 + 双侧收尖珠白护弧
  ellipsoid(chassis, pearl, [0, 0.08, 0], [0.68, 0.32, 0.96]);
  ellipsoid(chassis, glass, [0, 0.18, 0.24], [0.54, 0.18, 0.56]);
  ellipsoid(chassis, cold, [0, -0.14, 0], [0.52, 0.16, 0.78]);
  for (const s of [-1,1]) {
    const flank=blade(chassis,{pearl,trim:gold,glass},t=>[1.94*(t-.5),.38+.32*Math.sin(t*Math.PI),0],
      .13,.112,{steps:24,name:'Rover shoulder'});
    flank.rotation.set(s*Math.PI/2,Math.PI/2,0,'YXZ');
  }

  // 顶部旋转激光光谱仪塔
  const mast = new THREE.Group();
  mast.position.set(0, 0.42, -0.18);
  chassis.add(mast);
  link(mast, [0, 0, 0], [0, 0.56, 0], 0.07, 0.05, cold, 8);
  const head = ellipsoid(mast, pearl, [0, 0.64, 0], [0.24, 0.15, 0.30]);
  const headSize = head.scale.clone();
  ellipsoid(mast, glass, [0, 0.65, 0.18], [0.14, 0.09, 0.12]);
  const sensor=ellipsoid(mast,guide,[0,.65,.292],[.062,.018,.018]);
  ellipsoid(mast, warm, [0, 0.80, 0], [0.055, 0.055, 0.055], new THREE.OctahedronGeometry(1, 0));

  // 四条精密机械支腿与平稳防滑足垫
  const legs = [];
  for (const side of [-1, 1]) {
    for (const fore of [true, false]) {
      const z = fore ? 0.56 : -0.56;
      const hip = new THREE.Group();
      hip.position.set(side * 0.52, -0.06, z);
      chassis.add(hip);
      ellipsoid(hip, gold, [0, 0, 0], [0.10, 0.10, 0.10], new THREE.OctahedronGeometry(1, 0));
      link(hip, [0, 0, 0], [side * 0.24, -0.52, fore ? 0.06 : -0.06], 0.075, 0.055, cold, 8);
      const knee = new THREE.Group();
      knee.position.set(side * 0.24, -0.52, fore ? 0.06 : -0.06);
      hip.add(knee);
      ellipsoid(knee, pearl, [0, 0, 0], [0.085, 0.085, 0.085]);
      link(knee, [0, 0, 0], [side * 0.08, -0.56, fore ? 0.08 : -0.08], 0.058, 0.042, pearl, 8);
      mesh(knee, new THREE.CylinderGeometry(0.14, 0.16, 0.06, 12), gold, [side * 0.08, -0.58, fore ? 0.08 : -0.08]);
      legs.push({ hip, knee, side, fore });
    }
  }

  group.userData.animate = ({ time = 0, dt = 0, bonded = false, scanning = 0, near = false, alert = false, reduced = false } = {}) => {
    const t = Number.isFinite(time) ? time : 0;
    const motion = reduced ? 0 : 1;
    const pace = alert ? 1.4 : 1.0;
    chassis.position.y = 1.18 + Math.sin(t * 2.4 * pace) * 0.025 * motion;
    mast.rotation.y = reduced ? 0 : Math.sin(t * 0.9) * 0.75;
    sensor.visible=near || bonded || scanning>0;
    for (let i = 0; i < legs.length; i += 1) {
      const leg = legs[i];
      const phase = t * 2.6 * pace + ((leg.fore ? 0 : Math.PI) + (leg.side < 0 ? Math.PI : 0));
      const stride = Math.sin(phase) * 0.14 * motion;
      leg.hip.rotation.x = stride;
      leg.knee.rotation.x = 0.08 + Math.max(0, Math.sin(phase + 0.5)) * 0.18 * motion;
    }
    const boost = Math.max(0, Math.min(1, scanning));
    head.scale.copy(headSize).multiplyScalar(1 + (near || bonded ? 0.04 : 0) + boost * 0.06);
    group.userData.lastDelta = dt;
  };
  return group;
}

/** Create an original procedural alien creature (exoplanets) or ELYSANTHEM survey unit (Solar System). */
export function createAuroraFauna(kind, options = {}) {
  if (kind === 'ray') return createRay();
  if (kind === 'warden') return createWarden();
  if (kind === 'glider') return createGlider(options.accentColor);
  if (kind === 'strider') return createStrider(options.accentColor);
  if (kind === 'solar-drone') return createSolarSurveyDrone(options.accentColor);
  if (kind === 'solar-rover') return createSolarSurveyRover(options.accentColor);
  throw new RangeError(`Unknown aurora fauna kind: ${kind}`);
}
