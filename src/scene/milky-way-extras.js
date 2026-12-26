import * as THREE from 'three';
import { galacticToCartesian, LOCAL_GROUP_GALAXIES } from '../data/observational-catalog.js';

/**
 * 05 银河系增强模块：
 * 1. 银河系外围真实可观测河外星系深空背景（LMC/SMC、仙女座 M31+M32/M110、三角座 M33、玉夫座 NGC 253、半人马座 A、M81/M82）
 * 2. 太阳携八大行星绕银心真实动态分段轨道（含上下波浪穿越银道面 + 60.2° 黄道倾角 + 仅显示身后一段动态流光螺旋尾迹）
 */

function createExtragalacticSpiralSprite({
  coreColor = '#ffe4bc',
  armColor = '#9ec4ff',
  dustColor = '#281e22',
  tilt = 0.42,
  rotation = 0.0,
  arms = 2.0,
  size = 42,
  irregular = false,
  opacity = 0.85,
} = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: new THREE.Color(coreColor) },
      uArm: { value: new THREE.Color(armColor) },
      uDust: { value: new THREE.Color(dustColor) },
      uTilt: { value: tilt },
      uRot: { value: rotation },
      uArms: { value: arms },
      uIrregular: { value: irregular ? 1.0 : 0.0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCore;
      uniform vec3 uArm;
      uniform vec3 uDust;
      uniform float uTilt;
      uniform float uRot;
      uniform float uArms;
      uniform float uIrregular;
      uniform float uOpacity;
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
          p = p * 2.1 + vec2(1.3, -0.9);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float c = cos(uRot), s = sin(uRot);
        p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
        p.y /= max(0.18, uTilt);
        float r = length(p);
        if (r > 1.0) discard;

        float theta = atan(p.y, p.x);
        float bulge = exp(-r * r * 14.0);
        float disk = exp(-r * 3.1) * (1.0 - smoothstep(0.68, 1.0, r));
        float spiral = 0.5 + 0.5 * cos(uArms * theta - log(r + 0.08) * 5.2);
        float noise = fbm(p * 4.5 + vec2(0.7, -0.4));

        vec3 col;
        float alpha;
        if (uIrregular > 0.5) {
          float bar = exp(-abs(p.y) * 5.2) * exp(-p.x * p.x * 2.4);
          float clumps = smoothstep(0.32, 0.84, noise);
          col = mix(uArm, uCore, clamp(bar * 0.8 + clumps * 0.35, 0.0, 1.0));
          alpha = clamp((disk * 0.45 + bar * 0.48) * (0.45 + 0.85 * clumps), 0.0, 0.92);
        } else {
          float armStr = pow(spiral, 1.75) * (0.55 + 0.45 * noise) * smoothstep(0.08, 0.35, r);
          float dustLane = pow(1.0 - spiral, 3.0) * smoothstep(0.12, 0.55, r) * 0.38;
          col = mix(uArm, uCore, clamp(bulge * 1.15 + (1.0 - r) * 0.25, 0.0, 1.0));
          col = mix(col, uDust, dustLane);
          alpha = clamp((bulge * 0.95 + disk * (0.32 + armStr * 0.85)), 0.0, 0.95);
        }

        gl_FragColor = vec4(col, alpha * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  return sprite;
}

/**
 * 1. 银河系外围真实可观测河外星系深空背景
 */
export function createObservableExtragalacticBackdrop(scene) {
  const group = new THREE.Group();
  group.name = 'observable-extragalactic-backdrop';

  const galaxies = [
    {
      id: 'm31', label: '仙女座 M31',
      lDeg: LOCAL_GROUP_GALAXIES.andromeda.lDeg, bDeg: LOCAL_GROUP_GALAXIES.andromeda.bDeg, dist: 560,
      coreColor: '#ffe8c6', armColor: '#a6c4f0', tilt: 0.28, rotation: 0.62, arms: 2.0, size: 112, opacity: 0.88,
    },
    {
      id: 'm33', label: '三角座 M33',
      lDeg: LOCAL_GROUP_GALAXIES.triangulum.lDeg, bDeg: LOCAL_GROUP_GALAXIES.triangulum.bDeg, dist: 620,
      coreColor: '#f6ebd8', armColor: '#88bcff', tilt: 0.68, rotation: -0.4, arms: 3.0, size: 58, opacity: 0.72,
    },
    {
      id: 'lmc', label: '大麦哲伦云 LMC',
      lDeg: LOCAL_GROUP_GALAXIES.lmc.lDeg, bDeg: LOCAL_GROUP_GALAXIES.lmc.bDeg, dist: 380,
      coreColor: '#ffe4cc', armColor: '#98c4f4', tilt: 0.64, rotation: 0.35, irregular: true, size: 78, opacity: 0.78,
    },
    {
      id: 'smc', label: '小麦哲伦云 SMC',
      lDeg: LOCAL_GROUP_GALAXIES.smc.lDeg, bDeg: LOCAL_GROUP_GALAXIES.smc.bDeg, dist: 420,
      coreColor: '#f4e2ce', armColor: '#92b6e6', tilt: 0.52, rotation: -0.68, irregular: true, size: 46, opacity: 0.68,
    },
    {
      id: 'cen-a', label: '半人马座 A (NGC 5128)',
      lDeg: 309.5, bDeg: 19.4, dist: 720,
      coreColor: '#ffdfc0', armColor: '#d0a894', tilt: 0.72, rotation: 0.45, arms: 2.0, size: 44, opacity: 0.62,
    },
    {
      id: 'm81', label: '波德星系 M81',
      lDeg: 142.1, bDeg: 40.9, dist: 740,
      coreColor: '#ffe8c2', armColor: '#9cc0f2', tilt: 0.46, rotation: 1.05, arms: 2.0, size: 48, opacity: 0.66,
    },
    {
      id: 'ngc253', label: '玉夫座星系 NGC 253',
      lDeg: 97.4, bDeg: -87.9, dist: 700,
      coreColor: '#ffe2be', armColor: '#a8b8d8', tilt: 0.22, rotation: 0.88, arms: 2.0, size: 52, opacity: 0.64,
    },
  ];

  for (const g of galaxies) {
    const [x, y, z] = galacticToCartesian(g.lDeg, g.bDeg, g.dist);
    const sprite = createExtragalacticSpiralSprite(g);
    sprite.position.set(x, y, z);
    group.add(sprite);
  }

  scene.add(group);
  return group;
}

/**
 * 2. 太阳携八大行星绕银心真实动态分段轨道与螺旋尾迹
 * - 太阳绕银心半径 R0 ≈ 46.7（~26,000 ly），伴随上下穿过银道面的真实正弦波浪振荡
 * - 身后仅显示动态渐隐的一段公转弧线（约 68°），绝不糊满整圈
 * - 八大行星以真实 60.2° 黄道倾角环绕太阳公转，每颗行星身后拉出一段动态渐隐的三维螺旋尾迹
 */
const GALACTIC_PLANET_SPECS = [
  { id: 'mercury', r: 0.72, speed: 6.4, color: '#c8b8a8', size: 0.14 },
  { id: 'venus',   r: 1.05, speed: 4.9, color: '#efd2a4', size: 0.18 },
  { id: 'earth',   r: 1.42, speed: 3.9, color: '#6cb8ff', size: 0.20 },
  { id: 'mars',    r: 1.82, speed: 3.1, color: '#e6845c', size: 0.17 },
  { id: 'jupiter', r: 2.55, speed: 2.0, color: '#e8c49a', size: 0.34 },
  { id: 'saturn',  r: 3.25, speed: 1.45, color: '#f2dfb0', size: 0.30 },
  { id: 'uranus',  r: 3.92, speed: 1.05, color: '#98e2f0', size: 0.24 },
  { id: 'neptune', r: 4.55, speed: 0.78, color: '#6498f8', size: 0.24 },
];

function createFadingSegmentLine(segments, hexColor, maxAlpha = 0.85) {
  const positions = new Float32Array((segments + 1) * 3);
  const colors = new Float32Array((segments + 1) * 3);
  const baseCol = new THREE.Color(hexColor);
  for (let i = 0; i <= segments; i += 1) {
    // i=0 为尾端（最暗渐隐），i=segments 为前端（最亮贴近天体）
    const t = i / segments;
    const fade = t * t * maxAlpha;
    colors[i * 3] = baseCol.r * fade;
    colors[i * 3 + 1] = baseCol.g * fade;
    colors[i * 3 + 2] = baseCol.b * fade;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Line(geo, mat);
}

export function createSolarGalacticOrbitSystem(galaxyStructure, billboardGlow) {
  const root = new THREE.Group();
  root.name = 'solar-galactic-orbit-system';
  galaxyStructure.add(root);

  const ORBIT_R = 46.7; // 匹配原太阳系信标位置 (34, 1.4, 32) -> hypot ≈ 46.69
  const START_THETA = Math.atan2(32, 34); // ≈ 0.755 rad
  const SUN_ORBIT_SPEED = 0.055; // rad/s（银河系演示流速，清晰可见太阳公转与螺旋前进）
  const VERTICAL_OSC_FREQ = 3.5; // 每绕银心一圈上下穿越银道面约 3.5 次（真实约 3–4 次）
  const VERTICAL_AMP = 2.6;
  const TRAIL_ARC_RAD = 1.18; // 太阳身后仅显示约 68° 的动态分段轨道线
  const ECLIPTIC_TILT = 60.2 * (Math.PI / 180);

  // 太阳本体 + 光晕
  const sunHolder = new THREE.Group();
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 20, 14),
    new THREE.MeshBasicMaterial({ color: '#fff2cc' }),
  );
  const sunGlow = billboardGlow('#ffd890', 5.8, 5.8, 0.78);
  sunHolder.add(sunMesh, sunGlow);
  root.add(sunHolder);

  // 太阳绕银心的极细完整参考轨道环 + 身后动态分段流光弧线
  const sunOrbitRingGeo = new THREE.BufferGeometry();
  const ringPts = [];
  for (let i = 0; i <= 144; i += 1) {
    const th = (i / 144) * Math.PI * 2;
    ringPts.push(
      Math.cos(th) * ORBIT_R,
      Math.sin(th * VERTICAL_OSC_FREQ) * VERTICAL_AMP,
      Math.sin(th) * ORBIT_R,
    );
  }
  sunOrbitRingGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
  const sunOrbitRing = new THREE.Line(
    sunOrbitRingGeo,
    new THREE.LineBasicMaterial({
      color: '#f5cb86',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  root.add(sunOrbitRing);

  const SUN_TRAIL_SEGS = 72;
  const sunTrailLine = createFadingSegmentLine(SUN_TRAIL_SEGS, '#f7cf86', 0.92);
  root.add(sunTrailLine);

  // 八大行星本体 + 各自的动态分段三维螺旋尾迹
  const PLANET_TRAIL_SEGS = 48;
  const planetGeo = new THREE.SphereGeometry(1, 12, 10);
  const planets = GALACTIC_PLANET_SPECS.map((spec, idx) => {
    const mesh = new THREE.Mesh(planetGeo, new THREE.MeshBasicMaterial({ color: spec.color }));
    mesh.scale.setScalar(spec.size);
    root.add(mesh);

    const trail = createFadingSegmentLine(PLANET_TRAIL_SEGS, spec.color, 0.72);
    root.add(trail);

    return {
      ...spec,
      phase0: idx * 1.17 + 0.4,
      mesh,
      trail,
    };
  });

  // 预分配复用向量（0 每帧 GC）
  const _sunPos = new THREE.Vector3();
  const _tangent = new THREE.Vector3();
  const _radial = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _eclipticU = new THREE.Vector3();
  const _eclipticV = new THREE.Vector3();
  const _cosTilt = Math.cos(ECLIPTIC_TILT);
  const _sinTilt = Math.sin(ECLIPTIC_TILT);

  function evalSunPos(theta, out) {
    // 顺时针绕银心公转（与银河旋臂运动方向一致）
    out.set(
      Math.cos(theta) * ORBIT_R,
      Math.sin(theta * VERTICAL_OSC_FREQ) * VERTICAL_AMP,
      Math.sin(theta) * ORBIT_R,
    );
    return out;
  }

  function evalEclipticBasis(theta) {
    // 前进切向量（theta 递增方向）
    _tangent.set(-Math.sin(theta), 0, Math.cos(theta)).normalize();
    _radial.set(Math.cos(theta), 0, Math.sin(theta)).normalize();
    // 60.2° 黄道面基底：u 沿径向，v 在切向与银道垂向之间倾斜 60.2°
    _eclipticU.copy(_radial);
    _eclipticV.copy(_up).multiplyScalar(_sinTilt).addScaledVector(_tangent, _cosTilt).normalize();
  }

  let simTime = 0;
  const currentSunPos = new THREE.Vector3();

  function update(dt = 0) {
    simTime += dt;
    const headTheta = START_THETA + simTime * SUN_ORBIT_SPEED;

    // 1. 更新太阳当前位置
    evalSunPos(headTheta, currentSunPos);
    sunHolder.position.copy(currentSunPos);

    // 2. 更新太阳身后动态分段轨道弧线（从 headTheta - TRAIL_ARC_RAD 到 headTheta）
    const sunPosAttr = sunTrailLine.geometry.attributes.position;
    for (let i = 0; i <= SUN_TRAIL_SEGS; i += 1) {
      const u = i / SUN_TRAIL_SEGS;
      const th = headTheta - (1 - u) * TRAIL_ARC_RAD;
      evalSunPos(th, _sunPos);
      sunPosAttr.setXYZ(i, _sunPos.x, _sunPos.y, _sunPos.z);
    }
    sunPosAttr.needsUpdate = true;

    // 3. 更新八大行星当前位置 + 各自动态分段三维螺旋尾迹
    const planetArcSpan = 0.34; // 行星螺旋尾迹覆盖身后一段航程
    for (const p of planets) {
      const pAttr = p.trail.geometry.attributes.position;
      for (let i = 0; i <= PLANET_TRAIL_SEGS; i += 1) {
        const u = i / PLANET_TRAIL_SEGS;
        const backFrac = 1 - u;
        const th = headTheta - backFrac * planetArcSpan;
        const tSample = simTime - (backFrac * planetArcSpan) / SUN_ORBIT_SPEED;
        evalSunPos(th, _sunPos);
        evalEclipticBasis(th);
        const pAngle = p.phase0 + tSample * p.speed;
        const ca = Math.cos(pAngle) * p.r;
        const sa = Math.sin(pAngle) * p.r;
        const px = _sunPos.x + _eclipticU.x * ca + _eclipticV.x * sa;
        const py = _sunPos.y + _eclipticU.y * ca + _eclipticV.y * sa;
        const pz = _sunPos.z + _eclipticU.z * ca + _eclipticV.z * sa;
        pAttr.setXYZ(i, px, py, pz);
        if (i === PLANET_TRAIL_SEGS) {
          p.mesh.position.set(px, py, pz);
        }
      }
      pAttr.needsUpdate = true;
    }
  }

  // 初始化第一帧姿态
  update(0);

  return {
    root,
    currentSunPos,
    sunOrbitRing,
    update,
  };
}

/**
 * 太阳系与 11 个探索航点在银河系（05 尺度）中的示意位置与差速轨道。
 * 遵循银河系扁平旋转曲线 ω(R) = ω☉ · (R☉ / R)（内快外慢）+ 轻微偏心率 + 银道垂向波浪振荡。
 */
export const MILKY_WAY_EXPLORE_SYSTEMS = [
  {
    id: 'sol',
    name: '太阳系',
    shortName: '太阳系',
    arm: '猎户臂内缘',
    rKpc: 8.15,
    orbitR: 46.7,
    ecc: 0.02,
    startTheta: Math.atan2(32, 34),
    vertAmp: 2.6,
    vertFreq: 3.5,
    vertPhase: 0,
    color: '#ffd890',
    trailColor: '#f7cf86',
    size: 0.68,
    kind: 'sol',
    desc: '距银心约 26,000 光年，太阳与八大行星一同绕银心公转。',
  },
  {
    id: 'imperial-core', exploreId: 'imperial-core',
    name: '帝国核心（虚构）', shortName: '帝国核心', arm: '猎户臂 · 虚构航点',
    rKpc: 7.6, orbitR: 43.5, ecc: 0.024, startTheta: 0.42,
    vertAmp: 1.8, vertFreq: 3.2, vertPhase: 0.3,
    color: '#fff2dc', trailColor: '#e8c995', size: 0.78, kind: 'homeport',
    desc: '虚构母港 · 28,000 km 帝国巨环与都市星。银河位置及轨道均为示意。',
  },
  {
    id: 'gargantua-bh',
    exploreId: 'gargantua-bh',
    name: '卡冈图雅（虚构）',
    shortName: '卡冈图雅',
    arm: '银心核球外缘',
    rKpc: 3.8,
    orbitR: 22.0,
    ecc: 0.06,
    startTheta: 2.35,
    vertAmp: 1.4,
    vertFreq: 4.0,
    vertPhase: 0.8,
    color: '#ff9d5c',
    trailColor: '#ffaa66',
    size: 0.72,
    kind: 'blackhole',
    desc: '虚构的克尔黑洞航点；色彩、吸积盘与银河位置为场景设定，不是实测黑洞的位置。',
  },
  {
    id: 'arrakis-dune',
    exploreId: 'arrakis-dune',
    name: '阿拉基斯沙丘星域',
    shortName: '阿拉基斯',
    arm: '盾牌-半人马臂',
    rKpc: 6.1,
    orbitR: 35.0,
    ecc: 0.04,
    startTheta: 4.18,
    vertAmp: 1.8,
    vertFreq: 3.6,
    vertPhase: 1.9,
    color: '#f2b86d',
    trailColor: '#e8a85c',
    size: 0.56,
    kind: 'star',
    desc: '老人星系金色荒漠奇观，沿盾牌-半人马内旋臂高速公转。',
  },
  {
    id: 'carina-pillars',
    exploreId: 'carina-pillars',
    name: '船底座 · 虚构星域',
    shortName: '船底座星域',
    arm: '船底-人马臂',
    rKpc: 6.9,
    orbitR: 39.6,
    ecc: 0.03,
    startTheta: 5.55,
    vertAmp: 2.1,
    vertFreq: 3.4,
    vertPhase: 2.6,
    color: '#a89cff',
    trailColor: '#9888ff',
    size: 0.64,
    kind: 'nebula',
    desc: '以船底座尘柱为题材的虚构星域，保留原航线景观。这里不是 M16 创生之柱，也不是海山二。',
  },
  {
    id: 'kepler-oceanica',
    exploreId: 'kepler-oceanica',
    name: 'Kepler-22 星系 · 海洋为设定',
    shortName: 'Kepler-22',
    arm: '猎户-天鹅座内侧',
    rKpc: 7.9,
    orbitR: 45.2,
    ecc: 0.025,
    startTheta: 1.48,
    vertAmp: 2.2,
    vertFreq: 3.5,
    vertPhase: 3.3,
    color: '#5ed2ff',
    trailColor: '#4cc4ff',
    size: 0.55,
    kind: 'ocean',
    desc: '凌星确认了宜居带行星 Kepler-22 b；尚未证实存在海洋。星系色彩、轨道布局与额外天体为游戏示意。',
  },
  {
    id: 'trappist-seven',
    exploreId: 'trappist-seven',
    name: 'TRAPPIST-1 七星域',
    shortName: 'TRAPPIST-1',
    arm: '猎户臂近邻',
    rKpc: 8.12,
    orbitR: 46.5,
    ecc: 0.02,
    startTheta: 0.28,
    vertAmp: 2.3,
    vertFreq: 3.5,
    vertPhase: 4.1,
    color: '#ff6e54',
    trailColor: '#ff6648',
    size: 0.54,
    kind: 'red-dwarf',
    desc: '超冷 M8V 红矮星与七颗紧密共振类地行星，太阳系 40 光年近邻。',
  },
  {
    id: 'cygnus-binary',
    exploreId: 'cygnus-binary',
    name: '天鹅座密近双星',
    shortName: '天鹅座双星',
    arm: '猎户臂前导',
    rKpc: 8.4,
    orbitR: 48.2,
    ecc: 0.05,
    startTheta: 1.98,
    vertAmp: 2.4,
    vertFreq: 3.3,
    vertPhase: 0.5,
    color: '#88d4ff',
    trailColor: '#76c8ff',
    size: 0.58,
    kind: 'binary',
    desc: '蓝白与琥珀双恒星密近互绕，形成潮汐物质桥与炽热双日奇观。',
  },
  {
    id: 'ancient-gate',
    exploreId: 'ancient-gate',
    name: '猎户座远古星门',
    shortName: '远古星门',
    arm: '猎户臂南翼',
    rKpc: 8.5,
    orbitR: 48.9,
    ecc: 0.03,
    startTheta: 3.12,
    vertAmp: 2.5,
    vertFreq: 3.2,
    vertPhase: 1.4,
    color: '#6ff2d6',
    trailColor: '#58e8c8',
    size: 0.62,
    kind: 'gate',
    desc: '失落星际文明遗留的环形跃迁星门遗址，悬浮于猎户臂南翼轨道。',
  },
  {
    id: 'betelgeuse-supergiant',
    exploreId: 'betelgeuse-supergiant',
    name: '参宿四红超巨星域',
    shortName: '参宿四',
    arm: '猎户臂外缘',
    rKpc: 8.7,
    orbitR: 50.1,
    ecc: 0.04,
    startTheta: 4.95,
    vertAmp: 2.7,
    vertFreq: 3.1,
    vertPhase: 2.1,
    color: '#ff7d3c',
    trailColor: '#ff7030',
    size: 0.72,
    kind: 'supergiant',
    desc: '剧烈沸腾的晚年红超巨星与非对称星周尘埃壳，随时临近超新星爆发。',
  },
  {
    id: 'vela-pulsar',
    exploreId: 'vela-pulsar',
    name: '船帆座脉冲星遗迹',
    shortName: '船帆座脉冲星',
    arm: '船帆-船底臂',
    rKpc: 9.1,
    orbitR: 52.4,
    ecc: 0.07,
    startTheta: 2.72,
    vertAmp: 2.9,
    vertFreq: 3.0,
    vertPhase: 3.8,
    color: '#76e8ff',
    trailColor: '#60dcff',
    size: 0.56,
    kind: 'pulsar',
    desc: '超新星爆发遗留的高速自转中子星与双极相对论性射电喷流。',
  },
  {
    id: 'dyson-horizon',
    exploreId: 'dyson-horizon',
    name: '卡尔达肖夫 II 戴森星域',
    shortName: '戴森星域',
    arm: '英仙臂内侧',
    rKpc: 10.1,
    orbitR: 58.2,
    ecc: 0.03,
    startTheta: 3.74,
    vertAmp: 3.1,
    vertFreq: 2.8,
    vertPhase: 5.0,
    color: '#f7d57c',
    trailColor: '#f0c868',
    size: 0.66,
    kind: 'dyson',
    desc: '巨型戴森能量集束双环包裹恒星的二级文明奇观，运行于英仙臂外轨。',
  },
];

export const MILKY_WAY_EXPLORE_MAP = new Map(MILKY_WAY_EXPLORE_SYSTEMS.map((s) => [s.id, s]));

export function evalSystemPos(spec, theta = spec.startTheta, out = new THREE.Vector3()) {
  const r = spec.orbitR * (1 - spec.ecc * spec.ecc) / (1 + spec.ecc * Math.cos(theta - spec.startTheta));
  const y = Math.sin(theta * spec.vertFreq + spec.vertPhase) * spec.vertAmp;
  out.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
  return out;
}

/**
 * 在银河系（05 尺度）中创建11 个探索星系的差速公转轨道与在轨天体奇观。
 * 与 createSolarGalacticOrbitSystem 共享银心坐标系（galaxyStructure 局部空间）。
 */
export function createMilkyWayOrbitalSystems(parent, billboardGlow, starSurface) {
  const root = new THREE.Group();
  root.name = 'MilkyWayExploreOrbitalSystems';
  parent.add(root);

  const REF_R = 46.7;
  const REF_OMEGA = 0.055; // 与太阳公转基准速度对齐，按扁平旋转曲线 ω(R) = REF_OMEGA * (REF_R / R)
  const TRAIL_SEGS = 44;
  const RING_SEGS = 128;

  const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
  const entries = [];
  const byId = new Map();
  const _tmpPos = new THREE.Vector3();


  for (const spec of MILKY_WAY_EXPLORE_SYSTEMS) {
    if (spec.id === 'sol') continue; // 太阳由 createSolarGalacticOrbitSystem 负责

    // 1. 完整极细参考轨道环（椭圆 + 银道垂向波浪）
    const ringPts = [];
    for (let i = 0; i <= RING_SEGS; i += 1) {
      const th = (i / RING_SEGS) * Math.PI * 2;
      evalSystemPos(spec, th, _tmpPos);
      ringPts.push(_tmpPos.x, _tmpPos.y, _tmpPos.z);
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
    const ringMat = new THREE.LineBasicMaterial({
      color: spec.trailColor,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const orbitRing = new THREE.Line(ringGeo, ringMat);
    orbitRing.frustumCulled = false;
    root.add(orbitRing);

    // 2. 身后动态渐隐分段流光弧
    const trail = createFadingSegmentLine(TRAIL_SEGS, spec.trailColor, 0.84);
    root.add(trail);

    // 3. 在轨天体微缩奇观模型
    const holder = new THREE.Group();
    const core = starSurface && spec.kind !== 'blackhole'
      ? starSurface(spec.color, 1, spec.kind === 'supergiant')
      : new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({color:spec.kind==='blackhole' ? '#09060c' : spec.color}));
    core.scale.setScalar(spec.size);
    holder.add(core);

    const glow = billboardGlow(spec.color, spec.size * 7.2, spec.size * 7.2, spec.kind === 'supergiant' ? 0.84 : 0.72);
    holder.add(glow);

    let accentMesh = null;
    if (spec.kind === 'blackhole') {
      accentMesh = new THREE.Mesh(
        new THREE.TorusGeometry(spec.size * 2.15, spec.size * 0.24, 10, 36),
        new THREE.MeshBasicMaterial({ color: '#ffae66', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      accentMesh.rotation.x = Math.PI * 0.42;
      holder.add(accentMesh);
    } else if (spec.kind === 'homeport') {
      accentMesh = new THREE.Mesh(
        new THREE.TorusGeometry(spec.size * 2.3, spec.size * .10, 8, 64),
        new THREE.MeshBasicMaterial({ color: '#ffe3a6', blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      accentMesh.rotation.x = Math.PI * .32;
      holder.add(accentMesh);
    } else if (spec.kind === 'dyson' || spec.kind === 'gate') {
      accentMesh = new THREE.Group();
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(spec.size * 1.9, spec.size * 0.12, 8, 32),
        new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      const r2 = r1.clone();
      r2.rotation.x = Math.PI * 0.5;
      accentMesh.add(r1, r2);
      holder.add(accentMesh);
    } else if (spec.kind === 'pulsar') {
      accentMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.22, spec.size * 6.5, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: '#8ef2ff', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      accentMesh.rotation.z = 0.55;
      holder.add(accentMesh);
    } else if (spec.kind === 'binary') {
      accentMesh = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshBasicMaterial({ color: '#ffbd70' }),
      );
      accentMesh.scale.setScalar(spec.size * 0.72);
      accentMesh.position.set(spec.size * 1.9, 0, 0);
      holder.add(accentMesh);
    }

    root.add(holder);

    const entry = {
      spec,
      omega: REF_OMEGA * (REF_R / spec.orbitR),
      arcSpan: Math.min(1.05, Math.max(0.52, 0.78 * (REF_R / spec.orbitR))),
      holder,
      clock:core.material.uniforms?.uTime,
      glow,
      accentMesh,
      orbitRing,
      trail,
      currentPos: new THREE.Vector3(),
    };
    entries.push(entry);
    byId.set(spec.id, entry);
  }

  let simTime = 0;

  function update(dt = 0, selectedId = null) {
    simTime += dt;
    for (const entry of entries) {
      const { spec, omega, arcSpan, holder, orbitRing, trail, currentPos, accentMesh, glow } = entry;
      if (entry.clock) entry.clock.value = simTime;
      const headTheta = spec.startTheta + simTime * omega;
      evalSystemPos(spec, headTheta, currentPos);
      holder.position.copy(currentPos);

      // 更新身后动态流光轨道弧
      const attr = trail.geometry.attributes.position;
      for (let i = 0; i <= TRAIL_SEGS; i += 1) {
        const u = i / TRAIL_SEGS;
        const th = headTheta - (1 - u) * arcSpan;
        evalSystemPos(spec, th, _tmpPos);
        attr.setXYZ(i, _tmpPos.x, _tmpPos.y, _tmpPos.z);
      }
      attr.needsUpdate = true;

      // 选中态强化轨道环与星标光晕
      const isSelected = selectedId === spec.id;
      orbitRing.material.opacity = isSelected ? 0.46 : 0.11;
      trail.material.opacity = isSelected ? 1.0 : 0.82;
      const gScale = spec.size * (isSelected ? 9.4 : 7.2);
      glow.scale.set(gScale, gScale, 1);

      // 微缩奇观自旋
      if (accentMesh) {
        if (spec.kind === 'pulsar') {
          accentMesh.rotation.y = simTime * 6.0;
        } else if (spec.kind === 'binary') {
          const ba = simTime * 2.4;
          accentMesh.position.set(Math.cos(ba) * spec.size * 1.9, 0, Math.sin(ba) * spec.size * 1.9);
        } else {
          accentMesh.rotation.y = simTime * 0.9;
        }
      }
    }
  }

  update(0, null);

  return {
    root,
    entries,
    byId,
    getLocalPos(id, out = new THREE.Vector3()) {
      const e = byId.get(id);
      if (!e) return null;
      return out.copy(e.currentPos);
    },
    update,
  };
}
