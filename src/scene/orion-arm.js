import * as THREE from 'three';
import { createSolarDeepBackdrop } from './solar-deep-backdrop.js';
import { MILKY_WAY_EXPLORE_MAP } from './milky-way-extras.js';

/**
 * 猎户臂（Orion–Cygnus Arm / 猎户座旋臂，~3,500 × 10,000 ly）三维深空场景：
 * - 位于 05 银河系（100 kly）与 06 太阳邻域（26 ly）之间的真实中观星系臂层级
 * - 呈现旋臂恒星云带、拉德克利夫波（Radcliffe Wave）恒星形成链、猎户座大星云 M42、
 *   参宿四/参宿七蓝红超巨星、昴星团 M45、北美洲星云 NGC 7000 及本地泡（太阳系）位置
 */

// Schematic positions in the arm view, independent of the 26 ly solar sample.
// Keep the existing Betelgeuse landmark, and reuse its ID for saved selections.
const armRoutes = [
  ['imperial-core', [28, 4, 18], '帝国母港 · 虚构'],
  ['ancient-gate', [-40, 1, 44], '星门枢纽 · 虚构'],
  ['trappist-seven', [10, -4, -10], 'TRAPPIST-1 · 位置示意'],
  ['kepler-oceanica', [18, 10, 56], 'Kepler-22 · 位置示意'],
  ['cygnus-binary', [-12, 6, 92], '双星吸积 · 航线示意'],
].map(([id, pos, sub]) => {
  const pin = MILKY_WAY_EXPLORE_MAP.get(id);
  return { id, label:pin.shortName, sub, pos, color:pin.color, radius:1.8, kind:pin.kind, route:true };
});

export const ORION_ARM_LANDMARKS = Object.freeze([
  ...armRoutes,
  { id: 'local-bubble', label: '太阳系 · 本地泡', sub: '0 ly · 猎户臂内缘', pos: [0, 0, 0], color: '#ffd996', radius: 2.6, kind: 'sol' },
  { id: 'pleiades', label: '昴星团 M45', sub: '~444 ly · 反射星云疏散星团', pos: [-26, -6, 18], color: '#8cc8ff', radius: 2.2, kind: 'cluster' },
  { id: 'betelgeuse', label: '参宿四 Betelgeuse', sub: '~548 ly · M1-2 红超巨星', pos: [-42, -9, -14], color: '#ff7048', radius: 3.1, kind: 'supergiant' },
  { id: 'rigel', label: '参宿七 Rigel', sub: '~863 ly · B8Ia 蓝超巨星', pos: [-56, -15, -24], color: '#9ed2ff', radius: 3.0, kind: 'supergiant' },
  { id: 'orion-nebula', label: '猎户座大星云 M42', sub: '~1,344 ly · 猎户分子云复合体', pos: [-78, -18, -32], color: '#ff8fb8', radius: 5.5, kind: 'nebula' },
  { id: 'cygnus-x', label: '天鹅座 X 恒星形成区', sub: '~4,500 ly · 旋臂前导方向', pos: [12, 8, 118], color: '#ff9e7c', radius: 6.2, kind: 'nebula' },
  { id: 'north-america', label: '北美洲星云 NGC 7000', sub: '~2,590 ly · 电离氢区', pos: [8, 5, 76], color: '#e6788e', radius: 4.4, kind: 'nebula' },
  { id: 'vela-snr', label: '船帆座超新星遗迹', sub: '~815 ly · 古尔德带南翼', pos: [-14, -4, -52], color: '#78d4e8', radius: 3.8, kind: 'snr' },
]);

function createNebulaCloudMesh(colorA, colorB, radius, timeUniform) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uTime: timeUniform,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * n2(p);
          p = p * 2.06 + vec2(1.4, -1.1);
          a *= 0.5;
        }
        return s;
      }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d = length(p);
        if (d > 1.0) discard;
        float w = fbm(p * 3.2 + vec2(uTime * 0.015, -uTime * 0.01));
        float w2 = fbm(p * 6.4 - vec2(w * 1.2));
        float mask = pow(1.0 - d, 1.85) * smoothstep(0.24, 0.86, w * 0.6 + w2 * 0.4);
        vec3 col = mix(uColorA, uColorB, clamp(w2 * 1.2, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(mask * 0.72, 0.0, 0.85));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(radius * 4.6, radius * 4.6, 1);
  return sprite;
}

export function buildOrionArmScene(scene, seed, pixelRatio, picks = [], helpers = {}) {
  const { randomFor, starPoints, billboardGlow } = helpers;
  const uTime = { value: 0 };
  const rng = randomFor(`${seed}:orion-arm-v1`);

  // 0. 360° 银道全景背景
  const deepBackdrop = createSolarDeepBackdrop({ radius: 2400 });
  scene.add(deepBackdrop);

  const armGroup = new THREE.Group();
  scene.add(armGroup);

  // 1. 猎户-天鹅座旋臂主恒星带（沿 Z 轴略微弯曲的 10,000 ly 旋臂脊线）
  const armStars = [];
  const spectralPalette = ['#8ec2ff', '#c6deff', '#f2f5ff', '#ffe2b4', '#ffa46e', '#ff7a58'];
  for (let i = 0; i < 4200; i += 1) {
    const t = (rng() - 0.5) * 2.0; // -1..1 沿旋臂纵向
    const z = t * 195;
    const curveX = -18 + Math.sin(t * 1.35) * 34 - t * t * 18;
    const spread = (rng() + rng() - 1.0) * (46 + Math.abs(t) * 18);
    const ySpread = (rng() + rng() + rng() - 1.5) * 18;
    const roll = rng();
    const cIdx = roll < 0.14 ? 0 : roll < 0.32 ? 1 : roll < 0.56 ? 2 : roll < 0.78 ? 3 : roll < 0.92 ? 4 : 5;
    armStars.push({
      x: curveX + spread,
      y: ySpread,
      z,
      size: 0.55 + rng() ** 2.6 * 2.25,
      opacity: (0.34 + rng() * 0.58) * (1.0 - Math.abs(t) * 0.35),
      color: spectralPalette[cIdx],
    });
  }

  // 2. 旋臂尘埃与电离氢（HII）星云絮片
  const dustFilaments = [];
  const h2Palette = ['#b46888', '#866aa6', '#4a7ea8', '#c68468'];
  for (let i = 0; i < 520; i += 1) {
    const t = (rng() - 0.5) * 2.0;
    const z = t * 180;
    const curveX = -18 + Math.sin(t * 1.35) * 34 - t * t * 18;
    const spread = (rng() + rng() - 1.0) * 38;
    dustFilaments.push({
      x: curveX + spread,
      y: (rng() - 0.5) * 14,
      z,
      size: 8.5 + rng() * 14.5,
      opacity: (0.045 + rng() * 0.055) * (1.0 - Math.abs(t) * 0.3),
      color: h2Palette[Math.floor(rng() * h2Palette.length)],
    });
  }

  // 3. 拉德克利夫波（Radcliffe Wave）：贯穿猎户臂的 9,000 ly 波浪状分子云恒星形成链
  const wavePoints = [];
  for (let i = 0; i <= 72; i += 1) {
    const u = i / 72;
    const z = -96 + u * 218;
    const x = -66 + u * 84 + Math.sin(u * Math.PI * 1.6) * 14;
    const y = Math.sin(u * Math.PI * 2.2 - 0.5) * 16;
    wavePoints.push(new THREE.Vector3(x, y, z));
  }
  const waveCurve = new THREE.CatmullRomCurve3(wavePoints);
  const waveGeo = new THREE.BufferGeometry().setFromPoints(waveCurve.getPoints(140));
  const waveLine = new THREE.Line(waveGeo, new THREE.LineBasicMaterial({
    color: '#7cc8ff',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  }));
  armGroup.add(waveLine);

  const waveKnots = [];
  for (let i = 0; i < 180; i += 1) {
    const p = waveCurve.getPoint(rng());
    waveKnots.push({
      x: p.x + (rng() - 0.5) * 8,
      y: p.y + (rng() - 0.5) * 5,
      z: p.z + (rng() - 0.5) * 8,
      size: 3.2 + rng() * 6.8,
      opacity: 0.12 + rng() * 0.14,
      color: rng() < 0.55 ? '#ff92b6' : '#7ab8ff',
    });
  }

  armGroup.add(
    starPoints(dustFilaments, 2.8, 0.85, pixelRatio),
    starPoints(waveKnots, 2.6, 0.86, pixelRatio),
    starPoints(armStars, 2.45, 0.90, pixelRatio),
  );

  // 4. 猎户臂标志性地标（本地泡、猎户大星云 M42、参宿四/参宿七、昴星团等）
  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  const pickGeo = new THREE.SphereGeometry(1, 14, 10);
  const pickMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const selRingPts = [];
  for (let s = 0; s <= 48; s += 1) {
    const a = (s / 48) * Math.PI * 2;
    selRingPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
  }
  const selRingGeo = new THREE.BufferGeometry().setFromPoints(selRingPts);
  for (const lm of ORION_ARM_LANDMARKS) {
    const [x, y, z] = lm.pos;
    let haloObj = null;
    if (lm.kind === 'nebula' || lm.kind === 'snr') {
      const colB = lm.kind === 'snr' ? '#c8f2ff' : '#80c2ff';
      const cloud = createNebulaCloudMesh(lm.color, colB, lm.radius, uTime);
      cloud.position.set(x, y, z);
      const coreGlow = billboardGlow(lm.color, lm.radius * 3.8, lm.radius * 3.8, 0.36);
      coreGlow.position.set(x, y, z);
      haloObj = coreGlow;
      armGroup.add(cloud, coreGlow);
    } else if (lm.kind === 'cluster') {
      const clusterPts = [];
      for (let k = 0; k < 42; k += 1) {
        clusterPts.push({
          x: x + (rng() - 0.5) * 9,
          y: y + (rng() - 0.5) * 6,
          z: z + (rng() - 0.5) * 9,
          size: 0.9 + rng() * 1.8,
          opacity: 0.65 + rng() * 0.35,
          color: k % 3 === 0 ? '#ffffff' : '#96ccff',
        });
      }
      const veil = billboardGlow('#7cbcff', 18, 18, 0.28);
      veil.position.set(x, y, z);
      haloObj = veil;
      armGroup.add(starPoints(clusterPts, 2.5, 0.95, pixelRatio), veil);
    } else {
      const starMesh = helpers.starSurface
        ? helpers.starSurface(lm.color, 1, lm.id==='betelgeuse')
        : new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({color:lm.color}));
      if (starMesh.material.uniforms?.uTime) starMesh.material.uniforms.uTime = uTime;
      starMesh.scale.setScalar(lm.radius * 0.55);
      starMesh.position.set(x, y, z);
      const glow = billboardGlow(lm.color, lm.radius * 6.5, lm.radius * 6.5, lm.kind === 'sol' ? 0.65 : 0.48);
      glow.position.set(x, y, z);
      haloObj = glow;
      armGroup.add(starMesh, glow);

      if (lm.kind === 'sol') {
        // 本地泡柔和轮廓环
        const ringPts = [];
        for (let s = 0; s <= 64; s += 1) {
          const a = (s / 64) * Math.PI * 2;
          ringPts.push(new THREE.Vector3(Math.cos(a) * 14.5, 0, Math.sin(a) * 14.5));
        }
        const solBubbleRing = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(ringPts),
          new THREE.LineBasicMaterial({ color: '#f5d28e', transparent: true, opacity: 0.42, depthWrite: false }),
        );
        solBubbleRing.position.set(x, y, z);
        armGroup.add(solBubbleRing);
      }
    }

    // 为每个猎户臂地标挂载专属射线拾取碰撞球与选中高亮环
    const selRing = new THREE.Line(
      selRingGeo,
      new THREE.LineBasicMaterial({ color: '#f6d692', transparent: true, opacity: 0.88, depthWrite: false }),
    );
    selRing.scale.setScalar(Math.max(4.8, lm.radius * 2.1));
    selRing.position.set(x, y, z);
    selRing.visible = false;
    armGroup.add(selRing);

    const pickMesh = new THREE.Mesh(pickGeo, pickMat);
    pickMesh.position.set(x, y, z);
    pickMesh.scale.setScalar(lm.route ? 5.8 : Math.max(9.5, lm.radius * 2.6));
    pickMesh.userData = {
      hit: { type: 'orion-landmark', id: lm.id },
      visualRadius: Math.max(4.5, lm.radius * 2.2),
      halo: haloObj,
      selectionRing: selRing,
    };
    armGroup.add(pickMesh);
    if (Array.isArray(picks)) picks.push(pickMesh);
  }

  return (dt = 0, cameraPos = null) => {
    uTime.value += dt;
    armGroup.rotation.y += dt * 0.004;
    if (cameraPos) {
      deepBackdrop.userData.update?.(uTime.value, cameraPos, 'high', 0.84);
    }
  };
}
