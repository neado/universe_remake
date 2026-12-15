/**
 * 生态母港巨环沿途 6 大科幻巨构奇观与自然/工程现象（Ring Wonders & Phenomena）
 *
 * 坐标系约定（与 ring-biosphere-layout.js 严格一致）：
 *   - 巨环内壁半径：R_IN = RING_BIOSPHERE_SPEC.R_IN (1390)
 *   - 局部柱面坐标：x = r * cos(theta), y ∈ [-140, 140], z = r * sin(theta)
 *   - 向内天顶方向（Up）：(-cos(theta), 0, -sin(theta))
 *   - 沿环切向方向（Forward）：(-sin(theta), 0, cos(theta))
 *   - 巨环轴向方向（Right）：(0, 1, 0)
 *
 * 美学统一：「羊脂白玉 × 香槟金丝 × 冰蓝能流」
 * 性能铁律：总 Draw Calls ≤ 24（实测 17 DC），每帧 update(dt, elapsed) 严格 0 堆分配。
 */

import { RING_BIOSPHERE_SPEC } from './ring-biosphere-layout.js';
import { mergeBufferGeos } from './ring-architecture.js';

const TAU = Math.PI * 2;
const R_IN = RING_BIOSPHERE_SPEC.R_IN; // 1390

export const RING_LANDMARKS = [
  {
    id: 'mass-driver',
    theta: 0.08,
    y: 22,
    title: '主星港电磁质量投射器',
    subtitle: '白玉电磁加速导轨与香槟金脉冲光环',
    phenomenon: '电磁脉冲加速发射',
  },
  {
    id: 'coriolis-condenser',
    theta: Math.PI / 3,
    y: 14,
    title: '科里奥利大气集水塔',
    subtitle: '三联白玉冷凝塔与冰蓝人工降雨光幕',
    phenomenon: '科里奥利涡旋云盘与微光雨幕',
  },
  {
    id: 'solar-mirror-array',
    theta: (2 * Math.PI) / 3,
    y: -10,
    title: '轨道采光折射镜阵',
    subtitle: '高悬七面六边形白玉金边反射镜阵',
    phenomenon: '香槟金丁达尔神光柱',
  },
  {
    id: 'antigrav-archipelago',
    theta: Math.PI,
    y: 8,
    title: '反重力磁约束浮空岛群',
    subtitle: '三座倒锥白玉基座托起翡翠生态绿洲',
    phenomenon: '反旋磁约束金环与垂落冰蓝光瀑',
  },
  {
    id: 'space-elevator-tether',
    theta: (4 * Math.PI) / 3,
    y: -24,
    title: '环心零重力太空电梯',
    subtitle: '260 单位碳纳米管缆索与激光传能光柱',
    phenomenon: '双磁力攀爬轿厢往返穿行',
  },
  {
    id: 'magnetosphere-aurora',
    theta: (5 * Math.PI) / 3,
    y: 6,
    title: '人造磁层极光发生器',
    subtitle: '双联对称白玉磁极塔与高空磁场帷幕',
    phenomenon: '翡翠绿×冰蓝人造极光帷幕',
  },
];

/**
 * 构造位于巨环局部坐标 (theta, y, r) 处的右手正交变换矩阵：
 *   - 局部 +X → 巨环轴向 (0, 1, 0)
 *   - 局部 +Y → 环心天顶 (-cos(theta), 0, -sin(theta))
 *   - 局部 +Z → 沿环切向 (-sin(theta), 0, cos(theta))
 */
function makeSiteMatrix(THREE, theta, y, r) {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const right = new THREE.Vector3(0, 1, 0);
  const up = new THREE.Vector3(-cosT, 0, -sinT);
  const fwd = new THREE.Vector3(-sinT, 0, cosT);
  const mat = new THREE.Matrix4().makeBasis(right, up, fwd);
  mat.setPosition(r * cosT, y, r * sinT);
  return mat;
}

/**
 * 将局部几何体按站点的局部→巨环矩阵变换后推入目标静态收集数组
 */
function pushTransformed(bucket, geo, siteMat, localOffsetMat = null) {
  if (localOffsetMat) {
    geo.applyMatrix4(localOffsetMat);
  }
  geo.applyMatrix4(siteMat);
  bucket.push(geo);
}

/**
 * 构建单条极光帷幕曲面几何体（带自定义 uv 供 Shader 波形飘动与上下羽化）
 */
function createAuroraCurtainGeo(THREE, width, height, segX, segY, phaseOffset, arcRadius) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const phaseAttr = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const x = pos.getX(i);
    // 沿宽度做优雅 S 形自然弧度，使极光帷幕自带飘逸纵深
    const bendZ =
      Math.sin(u * Math.PI * 2.0 + phaseOffset) * arcRadius +
      Math.cos(u * Math.PI * 1.0) * (arcRadius * 0.45);
    const archY = Math.sin(u * Math.PI) * 3.8;
    pos.setXYZ(i, x, pos.getY(i) + archY, bendZ);
    phaseAttr[i] = phaseOffset + v * 0.25;
  }
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phaseAttr, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 建造 6 处大型造物与自然/工程现象，返回 { group, update(dt, elapsed), stats }
 */
export function buildRingWondersPhenomena(THREE, homeportRingRoot) {
  const group = new THREE.Group();
  group.name = 'RingWondersPhenomena';

  // ---- 共享 PBR / 光效材质池（严格对齐羊脂珠白陶瓷 × 拉丝香槟金丝 × 晶莹淡天青琉璃） ----
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0xebe4d8,
    metalness: 0.36,
    roughness: 0.34,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe2c07a,
    emissive: 0xc99a48,
    emissiveIntensity: 0.34,
    metalness: 0.78,
    roughness: 0.24,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9cd4ee,
    emissive: 0x3b82b6,
    emissiveIntensity: 0.24,
    metalness: 0.24,
    roughness: 0.14,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x26744e,
    emissive: 0x0b2a1c,
    emissiveIntensity: 0.16,
    roughness: 0.68,
    metalness: 0.06,
  });
  const goldGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe8c982,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const iceGlowMat = new THREE.MeshBasicMaterial({
    color: 0x9cd4ee,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cloudDiscMat = new THREE.MeshBasicMaterial({
    color: 0xc4e2f2,
    transparent: true,
    opacity: 0.20,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tyndallMat = new THREE.MeshBasicMaterial({
    color: 0xe2c07a,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 静态几何体全局合批容器（最终仅 3 Draw Calls）
  const staticJadeParts = [];
  const staticGoldParts = [];
  const staticIceParts = [];

  const tmpLocalMat = new THREE.Matrix4();

  // =========================================================================
  // 1. 主星港电磁质量投射器 (theta = 0.08, y = 0)
  //    长条倾斜白玉电磁加速导轨 + 8 道依次亮起前冲的香槟金脉冲光环 + 发光货舱光点
  // =========================================================================
  const lm1 = RING_LANDMARKS[0];
  const site1Mat = makeSiteMatrix(THREE, lm1.theta, lm1.y, R_IN);
  const railLength = 54;
  const railPitch = -0.38; // 绕局部 +X 负旋转，使局部 +Z 端向局部 +Y（环心天空）抬起
  const railBaseZ = -10;
  const railBaseY = 2.0;

  // 倾斜锚定白玉基座
  {
    const plinth = new THREE.CylinderGeometry(5.6, 8.4, 4.2, 8);
    plinth.translate(0, 1.8, railBaseZ);
    pushTransformed(staticJadeParts, plinth, site1Mat);

    const plinthRing = new THREE.TorusGeometry(6.2, 0.28, 8, 24);
    plinthRing.rotateX(Math.PI * 0.5);
    plinthRing.translate(0, 3.6, railBaseZ);
    pushTransformed(staticGoldParts, plinthRing, site1Mat);

    // 导轨中段双斜撑支柱
    for (const tz of [12, 26]) {
      const h = railBaseY + tz * Math.sin(-railPitch);
      for (const sx of [-2.4, 2.4]) {
        const strut = new THREE.CylinderGeometry(0.45, 0.72, h + 1.2, 6);
        strut.translate(sx, (h - 0.6) * 0.5, railBaseZ + tz * Math.cos(-railPitch));
        pushTransformed(staticJadeParts, strut, site1Mat);
      }
    }

    // 导轨本体矩阵（局部 +Z 沿导轨方向）
    const railMat = new THREE.Matrix4()
      .makeTranslation(0, railBaseY, railBaseZ)
      .multiply(new THREE.Matrix4().makeRotationX(railPitch));

    // 双主梁流线六棱白玉导轨 + 香槟金丝磁轨滑槽（告别生硬方块梁）
    for (const sx of [-1.85, 1.85]) {
      const beam = new THREE.CylinderGeometry(0.56, 0.56, railLength, 6);
      beam.rotateX(Math.PI * 0.5);
      beam.translate(sx, 0, railLength * 0.5);
      pushTransformed(staticJadeParts, beam, site1Mat, railMat);

      const inlay = new THREE.CylinderGeometry(0.16, 0.16, railLength * 0.98, 6);
      inlay.rotateX(Math.PI * 0.5);
      inlay.translate(sx * 0.76, 0.34, railLength * 0.5);
      pushTransformed(staticGoldParts, inlay, site1Mat, railMat);
    }

    // 底部中央晶莹淡天青琉璃超导加速光槽
    const coreSlot = new THREE.CylinderGeometry(0.32, 0.32, railLength * 0.96, 8);
    coreSlot.rotateX(Math.PI * 0.5);
    coreSlot.translate(0, -0.14, railLength * 0.5);
    pushTransformed(staticIceParts, coreSlot, site1Mat, railMat);

    // 末端发射口白玉稳态门框 + 香槟金细环箍
    const muzzle = new THREE.TorusGeometry(2.7, 0.34, 10, 28);
    muzzle.translate(0, 0.3, railLength);
    pushTransformed(staticJadeParts, muzzle, site1Mat, railMat);
    const muzzleGold = new THREE.TorusGeometry(3.02, 0.09, 6, 28);
    muzzleGold.translate(0, 0.3, railLength);
    pushTransformed(staticGoldParts, muzzleGold, site1Mat, railMat);
  }

  // 动态：8 道沿导轨依次亮起前冲的香槟金电磁脉冲光环（1 DC InstancedMesh）
  const pulseRingCount = 8;
  const pulseRingGeo = new THREE.TorusGeometry(2.35, 0.16, 8, 24);
  const pulseRingMesh = new THREE.InstancedMesh(pulseRingGeo, goldGlowMat, pulseRingCount);
  pulseRingMesh.name = 'MassDriver_PulseRings';
  const massDriverRailRootMat = site1Mat
    .clone()
    .multiply(new THREE.Matrix4().makeTranslation(0, railBaseY, railBaseZ))
    .multiply(new THREE.Matrix4().makeRotationX(railPitch));
  group.add(pulseRingMesh);

  // 动态：沿导轨加速前冲的发光货舱光点（1 DC）
  const payloadGeo = new THREE.OctahedronGeometry(0.95, 1);
  payloadGeo.scale(0.85, 0.85, 2.2);
  const payloadMesh = new THREE.Mesh(payloadGeo, iceGlowMat);
  payloadMesh.name = 'MassDriver_Payload';
  group.add(payloadMesh);

  // =========================================================================
  // 2. 科里奥利大气集水塔与人工降雨光幕 (theta = Math.PI / 3, y = 14)
  //    3 座修长白玉锥形大气冷凝塔 + 悬浮冰蓝环形水汽云盘 + 斜向微光雨幕
  // =========================================================================
  const lm2 = RING_LANDMARKS[1];
  const site2Mat = makeSiteMatrix(THREE, lm2.theta, lm2.y, R_IN);
  const condenserTowers = [
    { x: 0, z: 0, h: 24, rBot: 2.8, rTop: 0.72 },
    { x: -11.5, z: 7.5, h: 19, rBot: 2.3, rTop: 0.62 },
    { x: 10.5, z: -8.5, h: 20.5, rBot: 2.4, rTop: 0.65 },
  ];

  for (let i = 0; i < condenserTowers.length; i += 1) {
    const t = condenserTowers[i];
    // 修长白玉锥形塔身
    const cone = new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 12);
    cone.translate(t.x, t.h * 0.5, t.z);
    pushTransformed(staticJadeParts, cone, site2Mat);

    // 塔基稳态圆台
    const base = new THREE.CylinderGeometry(t.rBot * 1.45, t.rBot * 1.75, 1.6, 12);
    base.translate(t.x, 0.6, t.z);
    pushTransformed(staticJadeParts, base, site2Mat);

    // 塔身 3 道香槟金冷凝环
    for (const frac of [0.35, 0.65, 0.92]) {
      const rr = t.rBot + (t.rTop - t.rBot) * frac + 0.35;
      const ring = new THREE.TorusGeometry(rr, 0.14, 6, 18);
      ring.rotateX(Math.PI * 0.5);
      ring.translate(t.x, t.h * frac, t.z);
      pushTransformed(staticGoldParts, ring, site2Mat);
    }

    // 塔顶冰蓝集水电离核心
    const tip = new THREE.SphereGeometry(t.rTop * 1.15, 10, 8);
    tip.translate(t.x, t.h + 0.5, t.z);
    pushTransformed(staticIceParts, tip, site2Mat);
  }

  // 动态：上方悬浮半透明冰蓝环形水汽云盘（1 DC，缓慢旋转体现科里奥利力）
  const cloudDiscParts = [];
  for (let i = 0; i < 3; i += 1) {
    const innerR = 7.5 + i * 4.2;
    const outerR = innerR + 6.5;
    const disc = new THREE.RingGeometry(innerR, outerR, 36, 1);
    disc.rotateX(-Math.PI * 0.5);
    disc.translate(0, i * 1.35, 0);
    cloudDiscParts.push(disc);
  }
  const cloudDiscGeo = mergeBufferGeos(THREE, cloudDiscParts);
  for (const g of cloudDiscParts) g.dispose();
  const cloudDiscMesh = new THREE.Mesh(cloudDiscGeo, cloudDiscMat);
  cloudDiscMesh.name = 'Coriolis_VaporCloudDisc';
  tmpLocalMat.makeTranslation(0, 26.5, 0);
  const cloudBaseMat = site2Mat.clone().multiply(tmpLocalMat);
  cloudDiscMesh.position.setFromMatrixPosition(cloudBaseMat);
  cloudDiscMesh.quaternion.setFromRotationMatrix(cloudBaseMat);
  group.add(cloudDiscMesh);

  // 动态：柔和斜向微光雨幕（1 DC ShaderMaterial）
  const rainCurtainGeo = new THREE.CylinderGeometry(16.5, 22.0, 25.0, 32, 1, true);
  // 轻微斜向剪切（体现科里奥利偏转雨幕）
  {
    const rPos = rainCurtainGeo.attributes.position;
    for (let i = 0; i < rPos.count; i += 1) {
      const py = rPos.getY(i);
      const t = (12.5 - py) / 25.0; // 顶 0 → 底 1
      rPos.setZ(i, rPos.getZ(i) + t * 5.5);
    }
    rainCurtainGeo.computeVertexNormals();
  }
  const rainCurtainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float streak1 = sin((vUv.x * 96.0) + (vUv.y * 8.0 + uTime * 2.4)) * 0.5 + 0.5;
        float streak2 = sin((vUv.x * 168.0) - (vUv.y * 14.0 + uTime * 3.8)) * 0.5 + 0.5;
        float rain = pow(streak1 * 0.6 + streak2 * 0.4, 2.2);
        float edgeFade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        vec3 col = mix(vec3(0.61, 0.83, 0.93), vec3(0.92, 0.96, 0.98), rain);
        float alpha = (0.05 + rain * 0.20) * edgeFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const rainCurtainMesh = new THREE.Mesh(rainCurtainGeo, rainCurtainMat);
  rainCurtainMesh.name = 'Coriolis_RainCurtain';
  tmpLocalMat.makeTranslation(0, 13.5, 0);
  const rainMatWorld = site2Mat.clone().multiply(tmpLocalMat);
  rainCurtainMesh.position.setFromMatrixPosition(rainMatWorld);
  rainCurtainMesh.quaternion.setFromRotationMatrix(rainMatWorld);
  group.add(rainCurtainMesh);

  // =========================================================================
  // 3. 轨道采光折射镜阵与丁达尔金光柱 (theta = 2π/3, y = -10, r = 1358)
  //    高悬 7 面六边形白玉金边反射镜阵 + 3 道柔和香槟金丁达尔光束
  // =========================================================================
  const lm3 = RING_LANDMARKS[2];
  const mirrorRadiusR = 1358; // 距内壁高悬 32 单位
  const site3Mat = makeSiteMatrix(THREE, lm3.theta, lm3.y, mirrorRadiusR);

  // 镜阵中心微缩白玉稳态悬浮骨架（静态合并）
  {
    const hub = new THREE.CylinderGeometry(1.6, 1.6, 1.2, 6);
    pushTransformed(staticJadeParts, hub, site3Mat);
    const hubRing = new THREE.TorusGeometry(11.2, 0.16, 6, 36);
    hubRing.rotateX(Math.PI * 0.5);
    pushTransformed(staticGoldParts, hubRing, site3Mat);
  }

  // 动态：7 面六边形采光镜（1 中心 + 6 环绕）——白玉镜体 & 香槟金边各 1 DC
  const mirrorOffsets = [{ x: 0, z: 0, phase: 0 }];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    mirrorOffsets.push({
      x: Math.cos(a) * 10.6,
      z: Math.sin(a) * 10.6,
      phase: i * 1.05,
    });
  }
  const hexPlateGeo = new THREE.CylinderGeometry(4.2, 4.2, 0.32, 6);
  const hexRimGeo = new THREE.TorusGeometry(4.25, 0.18, 6, 6);
  hexRimGeo.rotateX(Math.PI * 0.5);

  const mirrorPlateInst = new THREE.InstancedMesh(hexPlateGeo, jadeMat, mirrorOffsets.length);
  mirrorPlateInst.name = 'SolarMirrors_HexPlates';
  const mirrorRimInst = new THREE.InstancedMesh(hexRimGeo, goldMat, mirrorOffsets.length);
  mirrorRimInst.name = 'SolarMirrors_GoldRims';
  group.add(mirrorPlateInst, mirrorRimInst);

  // 动态：3 道柔和半透明香槟金丁达尔光柱（合并 1 DC）
  const beamParts = [];
  const beamSpecs = [
    { x: 0, z: 0, tiltX: 0.12, tiltZ: 0.08, rTop: 2.2, rBot: 7.4, h: 34 },
    { x: -8.8, z: 5.5, tiltX: 0.16, tiltZ: -0.06, rTop: 1.7, rBot: 6.2, h: 35 },
    { x: 8.5, z: -5.8, tiltX: 0.1, tiltZ: 0.14, rTop: 1.8, rBot: 6.5, h: 35 },
  ];
  for (const b of beamSpecs) {
    const cone = new THREE.CylinderGeometry(b.rTop, b.rBot, b.h, 18, 1, true);
    cone.translate(0, -b.h * 0.5, 0);
    cone.rotateX(b.tiltX);
    cone.rotateZ(b.tiltZ);
    cone.translate(b.x, -0.6, b.z);
    cone.applyMatrix4(site3Mat);
    beamParts.push(cone);
  }
  const tyndallGeo = mergeBufferGeos(THREE, beamParts);
  for (const g of beamParts) g.dispose();
  const tyndallMesh = new THREE.Mesh(tyndallGeo, tyndallMat);
  tyndallMesh.name = 'SolarMirrors_TyndallBeams';
  group.add(tyndallMesh);

  // =========================================================================
  // 4. 反重力磁约束生态浮空岛群 (theta = Math.PI, y = 8, r = 1372 ~ 1364)
  //    3 座倒锥白玉几何基座 + 翡翠生态绿洲 + 白玉水亭 + 反旋香槟金环 + 冰蓝光瀑
  // =========================================================================
  const lm4 = RING_LANDMARKS[3];
  const islandSpecs = [
    { r: 1366, dy: 0, dTheta: 0.0, scale: 1.15, phase: 0.0 },
    { r: 1372, dy: -11.5, dTheta: 0.0085, scale: 0.88, phase: 2.1 },
    { r: 1364, dy: 12.0, dTheta: -0.0075, scale: 0.94, phase: 4.2 },
  ];
  const islandBaseMats = islandSpecs.map((s) =>
    makeSiteMatrix(THREE, lm4.theta + s.dTheta, lm4.y + s.dy, s.r)
  );

  // 合并单座岛的“白玉倒锥基座 + 顶部白玉测地穹亭”供 InstancedMesh（3 实例 = 1 DC）
  const islandJadeGeo = (() => {
    const parts = [];
    // 12 边形优雅倒锥白玉几何基座
    const cone = new THREE.ConeGeometry(5.6, 8.2, 12);
    cone.rotateX(Math.PI);
    cone.translate(0, -4.1, 0);
    parts.push(cone);
    // 顶部平坦白玉盘台
    const deck = new THREE.CylinderGeometry(5.8, 5.4, 0.7, 16);
    deck.translate(0, 0.35, 0);
    parts.push(deck);
    // 数学比例白玉穹顶水亭（4 细柱 + 双层弧冠）
    const roof = new THREE.SphereGeometry(2.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48);
    roof.scale(1.0, 0.62, 1.0);
    roof.translate(0, 2.22, 0);
    parts.push(roof);
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU + Math.PI * 0.25;
      const col = new THREE.CylinderGeometry(0.12, 0.15, 1.65, 8);
      col.translate(Math.cos(a) * 1.25, 1.5, Math.sin(a) * 1.25);
      parts.push(col);
    }
    const merged = mergeBufferGeos(THREE, parts);
    for (const g of parts) g.dispose();
    return merged;
  })();

  // 单座岛的翡翠生态绿洲（3 实例 = 1 DC）
  const islandOasisGeo = (() => {
    const parts = [];
    const turf = new THREE.CylinderGeometry(5.1, 5.4, 0.55, 12);
    turf.translate(0, 0.82, 0);
    parts.push(turf);
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * TAU;
      const mound = new THREE.SphereGeometry(1.15 + (k % 2) * 0.35, 8, 6);
      mound.scale(1.1, 0.65, 1.1);
      mound.translate(Math.cos(a) * 3.1, 1.25, Math.sin(a) * 3.1);
      parts.push(mound);
    }
    const merged = mergeBufferGeos(THREE, parts);
    for (const g of parts) g.dispose();
    return merged;
  })();

  // 单座岛底部垂落冰蓝光瀑（3 实例 = 1 DC）
  const waterfallGeo = new THREE.CylinderGeometry(0.55, 1.35, 16.5, 12, 1, true);
  waterfallGeo.translate(0, -15.2, 0);

  // 底部缓慢反旋的香槟金磁约束环（3 岛 × 2 环 = 6 实例 = 1 DC）
  const magRingGeo = new THREE.TorusGeometry(4.4, 0.18, 8, 28);
  magRingGeo.rotateX(Math.PI * 0.5);

  const islandJadeInst = new THREE.InstancedMesh(islandJadeGeo, jadeMat, islandSpecs.length);
  islandJadeInst.name = 'FloatingIslands_JadeHull';
  const islandOasisInst = new THREE.InstancedMesh(islandOasisGeo, emeraldMat, islandSpecs.length);
  islandOasisInst.name = 'FloatingIslands_EmeraldOasis';
  const islandFallInst = new THREE.InstancedMesh(waterfallGeo, iceGlowMat, islandSpecs.length);
  islandFallInst.name = 'FloatingIslands_IceFalls';
  const islandMagRingInst = new THREE.InstancedMesh(magRingGeo, goldMat, islandSpecs.length * 2);
  islandMagRingInst.name = 'FloatingIslands_MagRings';
  group.add(islandJadeInst, islandOasisInst, islandFallInst, islandMagRingInst);

  // =========================================================================
  // 5. 环心零重力太空电梯锚索与配电环 (theta = 4π/3, y = -6)
  //    宏伟白玉锚定基座 + 260 单位碳纳米管缆索与激光传能光柱 + 2 攀爬轿厢
  // =========================================================================
  const lm5 = RING_LANDMARKS[4];
  const site5Mat = makeSiteMatrix(THREE, lm5.theta, lm5.y, R_IN);
  const tetherLen = 260;

  {
    // 宏伟阶梯状白玉锚定基座
    const tier1 = new THREE.CylinderGeometry(7.2, 10.5, 3.6, 12);
    tier1.translate(0, 1.8, 0);
    pushTransformed(staticJadeParts, tier1, site5Mat);

    const tier2 = new THREE.CylinderGeometry(4.6, 6.8, 4.4, 12);
    tier2.translate(0, 5.6, 0);
    pushTransformed(staticJadeParts, tier2, site5Mat);

    // 4 道旋转对称斜锥白玉锚臂 + 基座香槟金稳态环（告别硬方块锚臂）
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU;
      const arm = new THREE.CylinderGeometry(0.62, 1.18, 9.8, 8);
      arm.rotateZ(0.32);
      arm.translate(5.2, 6.1, 0);
      arm.rotateY(a);
      pushTransformed(staticJadeParts, arm, site5Mat);
    }
    const anchorRing = new THREE.TorusGeometry(7.6, 0.24, 8, 28);
    anchorRing.rotateX(Math.PI * 0.5);
    anchorRing.translate(0, 3.6, 0);
    pushTransformed(staticGoldParts, anchorRing, site5Mat);

    // 260 单位长纤细白玉金丝碳纳米管缆索（3 股编织感）
    const mainCable = new THREE.CylinderGeometry(0.28, 0.34, tetherLen, 8);
    mainCable.translate(0, tetherLen * 0.5 + 4, 0);
    pushTransformed(staticJadeParts, mainCable, site5Mat);

    // 伴随激光传能冰蓝光柱
    const laserBeam = new THREE.CylinderGeometry(0.56, 0.56, tetherLen, 10, 1, true);
    laserBeam.translate(0, tetherLen * 0.5 + 4, 0);
    pushTransformed(staticIceParts, laserBeam, site5Mat);

    // 沿缆索分布的 6 座香槟金配电稳态环
    for (let k = 0; k < 6; k += 1) {
      const h = 24 + k * 42;
      const rRing = 3.2 + (k === 0 ? 1.4 : 0);
      const distRing = new THREE.TorusGeometry(rRing, 0.24, 8, 24);
      distRing.rotateX(Math.PI * 0.5);
      distRing.translate(0, h, 0);
      pushTransformed(staticGoldParts, distRing, site5Mat);
    }
  }

  // 动态：2 座沿缆索上下匀速往返的发光磁力攀爬轿厢（白玉主体 + 冰蓝磁环，各 1 DC）
  const climberBodyGeo = (() => {
    const parts = [];
    const core = new THREE.CylinderGeometry(1.85, 2.1, 3.6, 12);
    parts.push(core);
    const capTop = new THREE.ConeGeometry(1.85, 1.4, 12);
    capTop.translate(0, 2.5, 0);
    parts.push(capTop);
    const capBot = new THREE.ConeGeometry(2.1, 1.4, 12);
    capBot.rotateX(Math.PI);
    capBot.translate(0, -2.5, 0);
    parts.push(capBot);
    const merged = mergeBufferGeos(THREE, parts);
    for (const g of parts) g.dispose();
    return merged;
  })();
  const climberRingGeo = new THREE.TorusGeometry(2.45, 0.22, 8, 24);
  climberRingGeo.rotateX(Math.PI * 0.5);

  const climberBodyInst = new THREE.InstancedMesh(climberBodyGeo, jadeMat, 2);
  climberBodyInst.name = 'SpaceElevator_Climbers';
  const climberRingInst = new THREE.InstancedMesh(climberRingGeo, iceGlowMat, 2);
  climberRingInst.name = 'SpaceElevator_ClimberRings';
  group.add(climberBodyInst, climberRingInst);

  // =========================================================================
  // 6. 人造磁层极光发生器与极光帷幕 (theta = 5π/3, y = 6, 帷幕 r = 1352)
  //    两座对称白玉磁极塔 + 2 片宽阔翡翠绿×冰蓝渐变人造极光帷幕（ShaderMaterial）
  // =========================================================================
  const lm6 = RING_LANDMARKS[5];
  const site6GroundMat = makeSiteMatrix(THREE, lm6.theta, lm6.y, R_IN);

  // 两座对称白玉磁极塔（沿局部 X 即巨环 y 轴对称排布于 ±22）
  for (const sx of [-22, 22]) {
    const tower = new THREE.CylinderGeometry(1.1, 3.2, 26, 10);
    tower.translate(sx, 13, 0);
    pushTransformed(staticJadeParts, tower, site6GroundMat);

    const base = new THREE.CylinderGeometry(4.4, 5.6, 2.2, 10);
    base.translate(sx, 1.1, 0);
    pushTransformed(staticJadeParts, base, site6GroundMat);

    for (const h of [12, 18, 24]) {
      const coil = new THREE.TorusGeometry(2.4 - (h - 12) * 0.06, 0.2, 6, 20);
      coil.rotateX(Math.PI * 0.5);
      coil.translate(sx, h, 0);
      pushTransformed(staticGoldParts, coil, site6GroundMat);
    }

    const emitter = new THREE.OctahedronGeometry(1.65, 1);
    emitter.translate(sx, 27.6, 0);
    pushTransformed(staticIceParts, emitter, site6GroundMat);
  }

  // 动态：2 片宽阔柔和的翡翠绿×冰蓝渐变人造极光帷幕（合并 1 DC ShaderMaterial）
  const site6AuroraMat = makeSiteMatrix(THREE, lm6.theta, lm6.y, 1352);
  const curtain1 = createAuroraCurtainGeo(THREE, 72, 20, 44, 6, 0.0, 5.5);
  curtain1.translate(0, 2.0, -4.5);
  const curtain2 = createAuroraCurtainGeo(THREE, 64, 17, 40, 6, 2.2, 4.8);
  curtain2.translate(0, 6.5, 6.0);
  const auroraGeo = mergeBufferGeos(THREE, [curtain1, curtain2]);
  curtain1.dispose();
  curtain2.dispose();

  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(uv.x * 12.0 + uTime * 0.65);
        float w2 = cos(uv.x * 7.5 - uTime * 0.42 + uv.y * 2.0);
        float disp = (w1 * 1.45 + w2 * 0.95) * (0.35 + uv.y * 0.65);
        p.z += disp;
        p.y += sin(uv.x * 6.0 + uTime * 0.5) * 0.85;
        vWave = 0.5 + 0.5 * sin(uv.x * 18.0 + uTime * 0.9 + w2);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        // 垂直帷幕细丝条纹
        float rays = 0.55 + 0.45 * sin(vUv.x * 64.0 + uTime * 0.55 + sin(vUv.x * 14.0) * 2.0);
        float raysFine = 0.6 + 0.4 * sin(vUv.x * 130.0 - uTime * 0.85);
        float curtain = rays * raysFine * (0.72 + 0.28 * vWave);

        // 上下与左右柔和羽化
        float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float edgeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.18, vUv.y);

        // 雅致淡翡翠青 (底部/中段) × 晶莹淡天青 (高空) + 丝缕香槟金微光
        vec3 celadon = vec3(0.42, 0.84, 0.74);
        vec3 skyAzure = vec3(0.61, 0.83, 0.93);
        vec3 col = mix(celadon, skyAzure, smoothstep(0.15, 0.88, vUv.y));
        col += vec3(0.89, 0.75, 0.48) * 0.16 * pow(curtain, 2.2);

        float alpha = curtain * edgeX * edgeY * 0.38;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.name = 'Magnetosphere_AuroraCurtains';
  auroraMesh.position.setFromMatrixPosition(site6AuroraMat);
  auroraMesh.quaternion.setFromRotationMatrix(site6AuroraMat);
  group.add(auroraMesh);

  // =========================================================================
  // 合并全部静态部件（仅 3 Draw Calls）
  // =========================================================================
  const staticJadeGeo = mergeBufferGeos(THREE, staticJadeParts);
  const staticGoldGeo = mergeBufferGeos(THREE, staticGoldParts);
  const staticIceGeo = mergeBufferGeos(THREE, staticIceParts);
  for (const g of staticJadeParts) g.dispose();
  for (const g of staticGoldParts) g.dispose();
  for (const g of staticIceParts) g.dispose();

  const staticJadeMesh = new THREE.Mesh(staticJadeGeo, jadeMat);
  staticJadeMesh.name = 'Wonders_StaticJade';
  const staticGoldMesh = new THREE.Mesh(staticGoldGeo, goldMat);
  staticGoldMesh.name = 'Wonders_StaticGold';
  const staticIceMesh = new THREE.Mesh(staticIceGeo, glassMat);
  staticIceMesh.name = 'Wonders_StaticIceGlow';
  group.add(staticJadeMesh, staticGoldMesh, staticIceMesh);

  if (homeportRingRoot && group.parent !== homeportRingRoot) {
    homeportRingRoot.add(group);
  }

  // =========================================================================
  // 预分配每帧动画临时对象（严格 0 堆分配）
  // =========================================================================
  const _mA = new THREE.Matrix4();
  const _mB = new THREE.Matrix4();
  const _mRot = new THREE.Matrix4();
  const _vPos = new THREE.Vector3();
  const _vScale = new THREE.Vector3();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _quat = new THREE.Quaternion();
  const _cloudBaseQuat = new THREE.Quaternion().setFromRotationMatrix(cloudBaseMat);
  const _cloudSpinQuat = new THREE.Quaternion();
  const _yAxis = new THREE.Vector3(0, 1, 0);

  let internalElapsed = 0;

  function update(dt, elapsed) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.12);
    internalElapsed = Number.isFinite(elapsed) ? elapsed : internalElapsed + safeDt;
    const t = internalElapsed;

    // 1. 电磁质量投射器：8 道脉冲光环沿导轨依次亮起脉动 + 货舱加速前冲
    const wavePhase = (t * 0.95) % 1.0;
    for (let i = 0; i < pulseRingCount; i += 1) {
      const frac = (i + 0.5) / pulseRingCount;
      const zLocal = 4.0 + frac * (railLength - 6.0);
      let dist = Math.abs(frac - wavePhase);
      if (dist > 0.5) dist = 1.0 - dist;
      const pulse = Math.max(0, 1.0 - dist * 5.2);
      const sc = 0.88 + pulse * 0.42;

      _vPos.set(0, 0.3, zLocal);
      _vScale.set(sc, sc, 0.9 + pulse * 1.4);
      _quat.identity();
      _mA.compose(_vPos, _quat, _vScale);
      _mB.multiplyMatrices(massDriverRailRootMat, _mA);
      pulseRingMesh.setMatrixAt(i, _mB);
    }
    pulseRingMesh.instanceMatrix.needsUpdate = true;

    // 货舱光点二次加速前冲
    const launchU = (t * 0.55) % 1.0;
    const accelZ = 2.0 + launchU * launchU * (railLength + 18.0);
    _vPos.set(0, 0.32, accelZ).applyMatrix4(massDriverRailRootMat);
    payloadMesh.position.copy(_vPos);
    payloadMesh.quaternion.setFromRotationMatrix(massDriverRailRootMat);
    const fadeOut = launchU > 0.82 ? Math.max(0.05, (1.0 - launchU) / 0.18) : 1.0;
    payloadMesh.scale.setScalar(fadeOut);

    // 2. 科里奥利大气集水塔：云盘缓慢自转 + 雨幕着色器流动
    _cloudSpinQuat.setFromAxisAngle(_yAxis, t * 0.12);
    cloudDiscMesh.quaternion.multiplyQuaternions(_cloudBaseQuat, _cloudSpinQuat);
    rainCurtainMat.uniforms.uTime.value = t;

    // 3. 轨道采光折射镜阵：7 面六边形反射镜缓慢微调倾角 + 丁达尔光柱柔和呼吸
    for (let i = 0; i < mirrorOffsets.length; i += 1) {
      const mo = mirrorOffsets[i];
      const tiltX = Math.sin(t * 0.35 + mo.phase) * 0.14;
      const tiltZ = Math.cos(t * 0.28 + mo.phase * 1.3) * 0.14;
      _euler.set(tiltX, 0, tiltZ, 'YXZ');
      _quat.setFromEuler(_euler);
      _vPos.set(mo.x, 0, mo.z);
      _vScale.set(1, 1, 1);
      _mA.compose(_vPos, _quat, _vScale);
      _mB.multiplyMatrices(site3Mat, _mA);
      mirrorPlateInst.setMatrixAt(i, _mB);
      mirrorRimInst.setMatrixAt(i, _mB);
    }
    mirrorPlateInst.instanceMatrix.needsUpdate = true;
    mirrorRimInst.instanceMatrix.needsUpdate = true;
    tyndallMat.opacity = 0.16 + 0.06 * Math.sin(t * 0.45);

    // 4. 反重力磁约束浮空岛群：轻微上下悬浮 + 底部双金环反旋
    for (let i = 0; i < islandSpecs.length; i += 1) {
      const sp = islandSpecs[i];
      const bobY = Math.sin(t * 0.55 + sp.phase) * 0.75;
      _vPos.set(0, bobY, 0);
      _quat.identity();
      _vScale.setScalar(sp.scale);
      _mA.compose(_vPos, _quat, _vScale);
      _mB.multiplyMatrices(islandBaseMats[i], _mA);
      islandJadeInst.setMatrixAt(i, _mB);
      islandOasisInst.setMatrixAt(i, _mB);
      islandFallInst.setMatrixAt(i, _mB);

      // 外环与内环反向缓慢旋转
      for (let rIdx = 0; rIdx < 2; rIdx += 1) {
        const dir = rIdx === 0 ? 1 : -1;
        const ringScale = sp.scale * (rIdx === 0 ? 1.05 : 0.72);
        const ringY = bobY - (rIdx === 0 ? 4.4 : 6.6) * sp.scale;
        _euler.set(
          Math.sin(t * 0.3 + sp.phase) * 0.08 * dir,
          t * (0.42 + rIdx * 0.22) * dir,
          Math.cos(t * 0.25 + sp.phase) * 0.08 * dir,
          'YXZ'
        );
        _quat.setFromEuler(_euler);
        _vPos.set(0, ringY, 0);
        _vScale.setScalar(ringScale);
        _mRot.compose(_vPos, _quat, _vScale);
        _mB.multiplyMatrices(islandBaseMats[i], _mRot);
        islandMagRingInst.setMatrixAt(i * 2 + rIdx, _mB);
      }
    }
    islandJadeInst.instanceMatrix.needsUpdate = true;
    islandOasisInst.instanceMatrix.needsUpdate = true;
    islandFallInst.instanceMatrix.needsUpdate = true;
    islandMagRingInst.instanceMatrix.needsUpdate = true;

    // 5. 太空电梯：2 座发光磁力攀爬轿厢沿 260 单位缆索上下匀速往返
    for (let i = 0; i < 2; i += 1) {
      const cycle = ((t * 0.032 + i * 0.5) % 1.0);
      // 三角波往返：0→1→0 匀速攀爬
      const tri = cycle < 0.5 ? cycle * 2.0 : (1.0 - cycle) * 2.0;
      const h = 16.0 + tri * 224.0;
      _vPos.set(0, h, 0);
      _quat.setFromAxisAngle(_yAxis, t * (i === 0 ? 0.5 : -0.5));
      _vScale.set(1, 1, 1);
      _mA.compose(_vPos, _quat, _vScale);
      _mB.multiplyMatrices(site5Mat, _mA);
      climberBodyInst.setMatrixAt(i, _mB);
      climberRingInst.setMatrixAt(i, _mB);
    }
    climberBodyInst.instanceMatrix.needsUpdate = true;
    climberRingInst.instanceMatrix.needsUpdate = true;

    // 6. 人造磁层极光帷幕着色器波形飘动
    auroraMat.uniforms.uTime.value = t;
  }

  // 初始化首帧矩阵，避免在首次 update 前出现原点残影
  update(0, 0);

  let drawCalls = 0;
  group.traverse((obj) => {
    if (obj.isMesh || obj.isInstancedMesh) drawCalls += 1;
  });

  return {
    group,
    update,
    stats: {
      landmarkCount: RING_LANDMARKS.length,
      drawCalls,
    },
  };
}
