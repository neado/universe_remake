import * as THREE from 'three';
import { SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO,
  sampleMainSaturnRingRadius, saturnMainRingsGLSL } from './saturn-main-rings.js';

/**
 * ATLAS DRIFT 高精度纯程序化天体视觉组件库
 * 涵盖：
 * 1. createSolarProminenceSystem      - 太阳 3D 磁拱日珥弧环与径向太阳风丝流粒子
 * 2. createJupiterAtmosphereMaterial  - 木星按纬度分带差速急流云纹、大红斑反气旋与瑞利大气晕
 * 3. createSaturnRingSystem           - 土星解析多环隙（C/B/A/卡西尼/恩克/F）+ 距离自适应碎冰岩粒子 LOD
 * 4. createRelativisticBlackHole      - 黑洞事件视界、锐利光子环、相对论多普勒红蓝移吸积盘与引力透镜弯折光弧
 *
 * 工程规范：
 * - 零外部贴图 / GLB / DOM Canvas 依赖，完全兼容单文件离线构建与 Node 校验
 * - 严防 D3D11 X4000 编译警告：无 sin 哈希、全分支初始化、安全除法与幂底数保护
 * - 热路径 0 每帧 GC：所有 update(dt, ctx) 复用模块级预分配临时对象
 */

// ---------------------------------------------------------------------------
// 模块级预分配临时对象（严禁在 update 中 new THREE.* 或分配临时数组）
// ---------------------------------------------------------------------------
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpCamPos = new THREE.Vector3();
const _tmpCenter = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

// ---------------------------------------------------------------------------
// 通用工具函数与无 sin D3D11 安全 GLSL 噪声片段
// ---------------------------------------------------------------------------

/** 质量档位映射为数值权重（0.45 ~ 1.0） */
function resolveQualityFactor(quality) {
  if (quality === 'low') return 0.45;
  if (quality === 'medium') return 0.75;
  return 1.0;
}

/** 确定性伪随机数生成器（Mulberry32），保证跨运行结果一致 */
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 安全提取三维方向向量，写入 out（0 GC） */
function readVec3Into(src, fallbackX, fallbackY, fallbackZ, out) {
  if (src && typeof src.x === 'number' && typeof src.y === 'number' && typeof src.z === 'number') {
    if (Number.isFinite(src.x) && Number.isFinite(src.y) && Number.isFinite(src.z)) {
      out.set(src.x, src.y, src.z);
      return true;
    }
  }
  out.set(fallbackX, fallbackY, fallbackZ);
  return false;
}

/** 安全步进或同步时间（处理 NaN / 负 dt / 外部绝对 time） */
function advanceClock(current, dt, ctx) {
  if (ctx && typeof ctx.time === 'number' && Number.isFinite(ctx.time)) {
    return ctx.time;
  }
  const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.25)) : 0;
  return current + safeDt;
}

/** 统一释放 Object3D 子树内由本组件创建的几何体与材质 */
function disposeObjectTree(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) {
      if (Array.isArray(node.material)) {
        for (let i = 0; i < node.material.length; i += 1) {
          materials.add(node.material[i]);
        }
      } else {
        materials.add(node.material);
      }
    }
  });
  geometries.forEach((geo) => geo.dispose());
  materials.forEach((mat) => mat.dispose());
}

/**
 * 公共 GLSL 无 sin 哈希与 FBM 噪声块
 * 完全避免 fract(sin(...)*43758.5453) 在 D3D11/移动 GPU 上的大角度精度跳变
 */
const GLSL_SAFE_NOISE = /* glsl */ `
float safePow(float baseVal, float expVal) {
  return pow(max(baseVal, 0.0001), expVal);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  vec3 q = fract(p3 * 0.1031);
  q += dot(q, q.zyx + 31.32);
  return fract((q.x + q.y) * q.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  float nxy0 = mix(nx00, nx10, u.y);
  float nxy1 = mix(nx01, nx11, u.y);
  return mix(nxy0, nxy1, u.z);
}

float fbm3(vec3 p) {
  float sum = 0.0;
  float amp = 0.52;
  vec3 pos = p;
  sum += noise3(pos) * amp;
  pos = pos * 2.07 + vec3(1.7, 3.2, -2.1);
  amp *= 0.50;
  sum += noise3(pos) * amp;
  pos = pos * 2.11 + vec3(-2.4, 1.5, 4.1);
  amp *= 0.50;
  sum += noise3(pos) * amp;
  pos = pos * 2.03 + vec3(3.1, -2.9, 1.4);
  amp *= 0.48;
  sum += noise3(pos) * amp;
  return sum;
}
`;

// ===========================================================================
// 1. 太阳近距日珥与太阳风系统 (createSolarProminenceSystem)
// ===========================================================================

/**
 * 构建沿球面大圆弯曲的 3D 磁拱日珥管状合并几何体
 * 使用 Bishop 平行传输标架，确保管截面的顶点与法线绝不翻转或出现 NaN
 */
function buildProminenceLoopsGeometry(baseRadius, prominenceCount, tubularSegs, radialSegs) {
  const rand = createSeededRandom(0x51a7b3);
  const loopCount = Math.max(1, Math.floor(prominenceCount));
  const vertsPerLoop = (tubularSegs + 1) * (radialSegs + 1);
  const trisPerLoop = tubularSegs * radialSegs * 2;
  const totalVerts = loopCount * vertsPerLoop;
  const totalIndices = loopCount * trisPerLoop * 3;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const loopMeta = new Float32Array(totalVerts * 4);
  const indices = new Uint32Array(totalIndices);

  const centerDir = new THREE.Vector3();
  const tangU = new THREE.Vector3();
  const tangV = new THREE.Vector3();
  const refAxis = new THREE.Vector3();
  const prevTan = new THREE.Vector3();
  const currTan = new THREE.Vector3();
  const frameN = new THREE.Vector3();
  const frameB = new THREE.Vector3();
  const rotAxis = new THREE.Vector3();
  const rotQuat = new THREE.Quaternion();
  const radialPos = new THREE.Vector3();
  const vertPos = new THREE.Vector3();
  const vertNorm = new THREE.Vector3();

  // 预先采样每根磁拱中心点以求数值切线
  const centerLine = new Array(tubularSegs + 1);
  for (let s = 0; s <= tubularSegs; s += 1) {
    centerLine[s] = new THREE.Vector3();
  }

  let vOffset = 0;
  let iOffset = 0;

  for (let loopIdx = 0; loopIdx < loopCount; loopIdx += 1) {
    // 太阳活动带主要集中在南北纬 8°~42°，并偶有高纬冕环
    const azimuth = (loopIdx / loopCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const latSign = loopIdx % 2 === 0 ? 1 : -1;
    const lat = latSign * (0.14 + rand() * 0.54);
    const cosLat = Math.cos(lat);
    centerDir.set(
      Math.cos(azimuth) * cosLat,
      Math.sin(lat),
      Math.sin(azimuth) * cosLat
    ).normalize();

    // 构筑切空间正交基，并对磁拱方位角施加倾斜
    refAxis.set(0, Math.abs(centerDir.y) < 0.92 ? 1 : 0, Math.abs(centerDir.y) < 0.92 ? 0 : 1);
    tangU.crossVectors(refAxis, centerDir).normalize();
    tangV.crossVectors(centerDir, tangU).normalize();

    const orientAngle = rand() * Math.PI * 2;
    const cosO = Math.cos(orientAngle);
    const sinO = Math.sin(orientAngle);
    const ux = tangU.x * cosO + tangV.x * sinO;
    const uy = tangU.y * cosO + tangV.y * sinO;
    const uz = tangU.z * cosO + tangV.z * sinO;
    const vx = -tangU.x * sinO + tangV.x * cosO;
    const vy = -tangU.y * sinO + tangV.y * cosO;
    const vz = -tangU.z * sinO + tangV.z * cosO;
    tangU.set(ux, uy, uz).normalize();
    tangV.set(vx, vy, vz).normalize();

    const halfSpan = 0.14 + rand() * 0.22; // 足点在球面上的半张角（弧度）
    const apexHeight = baseRadius * (0.14 + rand() * 0.26); // 拱顶突出日面的高度
    const tubeRadius = baseRadius * (0.024 + rand() * 0.022);
    const shearAmp = baseRadius * (0.02 + rand() * 0.05) * (rand() > 0.5 ? 1 : -1);
    const seedVal = rand() * 100.0;
    const flowSpeed = 0.35 + rand() * 0.55;
    const peakTemp = 0.65 + rand() * 0.35;

    for (let s = 0; s <= tubularSegs; s += 1) {
      const t = s / tubularSegs;
      const arcAngle = (t - 0.5) * 2.0 * halfSpan;
      // 沿大圆球面方向
      radialPos
        .copy(centerDir)
        .multiplyScalar(Math.cos(arcAngle))
        .addScaledVector(tangU, Math.sin(arcAngle))
        .normalize();

      // 足点微微沉入光球层内部（0.985*R），拱顶向日冕伸展
      const archLift = Math.pow(Math.sin(Math.PI * t), 0.78) * apexHeight;
      const footSink = (1.0 - Math.sin(Math.PI * t)) * (-baseRadius * 0.018);
      const sCurve = Math.sin(Math.PI * 2.0 * t) * shearAmp;

      centerLine[s]
        .copy(radialPos)
        .multiplyScalar(baseRadius + archLift + footSink)
        .addScaledVector(tangV, sCurve);
    }

    // 初始化 Bishop 平行传输标架
    prevTan.subVectors(centerLine[1], centerLine[0]).normalize();
    refAxis.copy(centerDir);
    if (Math.abs(prevTan.dot(refAxis)) > 0.92) {
      refAxis.copy(tangV);
    }
    frameN.crossVectors(prevTan, refAxis).normalize();
    frameB.crossVectors(prevTan, frameN).normalize();

    const baseVert = vOffset;
    for (let s = 0; s <= tubularSegs; s += 1) {
      const t = s / tubularSegs;
      const pPrev = centerLine[Math.max(0, s - 1)];
      const pNext = centerLine[Math.min(tubularSegs, s + 1)];
      currTan.subVectors(pNext, pPrev).normalize();

      if (s > 0) {
        rotAxis.crossVectors(prevTan, currTan);
        const sinLen = rotAxis.length();
        if (sinLen > 1e-6) {
          rotAxis.divideScalar(sinLen);
          const cosAng = Math.max(-1, Math.min(1, prevTan.dot(currTan)));
          const angle = Math.atan2(sinLen, cosAng);
          rotQuat.setFromAxisAngle(rotAxis, angle);
          frameN.applyQuaternion(rotQuat).normalize();
          frameB.crossVectors(currTan, frameN).normalize();
        }
        prevTan.copy(currTan);
      }

      // 磁通量管在拱顶略宽、足点收束但不过度细碎
      const profileScale = 0.52 + 0.58 * Math.sin(Math.PI * t);
      const localTubeR = tubeRadius * profileScale;

      for (let r = 0; r <= radialSegs; r += 1) {
        const u = r / radialSegs;
        const phi = u * Math.PI * 2.0;
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);

        vertNorm
          .copy(frameN)
          .multiplyScalar(cosP)
          .addScaledVector(frameB, sinP)
          .normalize();
        vertPos.copy(centerLine[s]).addScaledVector(vertNorm, localTubeR);

        const p3 = vOffset * 3;
        const p2 = vOffset * 2;
        const p4 = vOffset * 4;
        positions[p3] = vertPos.x;
        positions[p3 + 1] = vertPos.y;
        positions[p3 + 2] = vertPos.z;
        normals[p3] = vertNorm.x;
        normals[p3 + 1] = vertNorm.y;
        normals[p3 + 2] = vertNorm.z;
        uvs[p2] = t;
        uvs[p2 + 1] = u;
        loopMeta[p4] = seedVal;
        loopMeta[p4 + 1] = flowSpeed;
        loopMeta[p4 + 2] = peakTemp;
        loopMeta[p4 + 3] = loopIdx;
        vOffset += 1;
      }
    }

    const rowStride = radialSegs + 1;
    for (let s = 0; s < tubularSegs; s += 1) {
      for (let r = 0; r < radialSegs; r += 1) {
        const a = baseVert + s * rowStride + r;
        const b = baseVert + (s + 1) * rowStride + r;
        const c = baseVert + (s + 1) * rowStride + (r + 1);
        const d = baseVert + s * rowStride + (r + 1);
        indices[iOffset++] = a;
        indices[iOffset++] = b;
        indices[iOffset++] = d;
        indices[iOffset++] = b;
        indices[iOffset++] = c;
        indices[iOffset++] = d;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aLoopMeta', new THREE.BufferAttribute(loopMeta, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * 构建径向太阳风丝流粒子几何体（屏幕方向自适应拉伸细丝，无 gl_PointSize 上限约束）
 */
function buildSolarWindFilamentsGeometry(windParticleCount) {
  const count = Math.max(1, Math.floor(windParticleCount));
  const rand = createSeededRandom(0x9e3779b9);

  const positions = new Float32Array(count * 4 * 3);
  const normals = new Float32Array(count * 4 * 3);
  const originDirs = new Float32Array(count * 4 * 3);
  const params = new Float32Array(count * 4 * 4);
  const corners = new Float32Array(count * 4 * 2);
  const indices = new Uint32Array(count * 6);

  const dir = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    // 太阳风在低中纬偏强、极区偏高速稀薄流，均匀球面加赤道聚焦采样
    const u = rand();
    const yRaw = (rand() * 2.0 - 1.0);
    const y = Math.sign(yRaw) * Math.pow(Math.abs(yRaw), 1.15);
    const theta = u * Math.PI * 2.0;
    const rHoriz = Math.sqrt(Math.max(0.0, 1.0 - y * y));
    dir.set(Math.cos(theta) * rHoriz, y, Math.sin(theta) * rHoriz).normalize();

    const phase = rand();
    const speed = 0.14 + rand() * 0.22;
    const lengthScale = 0.55 + rand() * 1.15;
    const tempSeed = rand();

    const baseV = i * 4;
    const cornerPairs = [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1],
    ];

    for (let k = 0; k < 4; k += 1) {
      const idx = baseV + k;
      const p3 = idx * 3;
      const p4 = idx * 4;
      const p2 = idx * 2;
      // 占位初始局部位置与法线（确保静态几何体有限检查通过）
      positions[p3] = dir.x;
      positions[p3 + 1] = dir.y;
      positions[p3 + 2] = dir.z;
      normals[p3] = dir.x;
      normals[p3 + 1] = dir.y;
      normals[p3 + 2] = dir.z;

      originDirs[p3] = dir.x;
      originDirs[p3 + 1] = dir.y;
      originDirs[p3 + 2] = dir.z;

      params[p4] = phase;
      params[p4 + 1] = speed;
      params[p4 + 2] = lengthScale;
      params[p4 + 3] = tempSeed;

      corners[p2] = cornerPairs[k][0];
      corners[p2 + 1] = cornerPairs[k][1];
    }

    const iBase = i * 6;
    indices[iBase] = baseV;
    indices[iBase + 1] = baseV + 1;
    indices[iBase + 2] = baseV + 2;
    indices[iBase + 3] = baseV;
    indices[iBase + 4] = baseV + 2;
    indices[iBase + 5] = baseV + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aOriginDir', new THREE.BufferAttribute(originDirs, 3));
  geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(corners, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * 创建太阳近距日珥与太阳风系统
 * @param {object} [options]
 * @param {number} [options.radius=1] - 太阳光球基础半径
 * @param {number} [options.prominenceCount=8] - 3D 磁拱日珥环数量
 * @param {number} [options.windParticleCount=360] - 径向太阳风丝流粒子数量
 * @param {'low'|'medium'|'high'} [options.quality='high'] - 渲染细节档位
 */
export function createSolarProminenceSystem(options = {}) {
  const baseRadius = Math.max(0.05, Number(options.radius) || 1);
  const prominenceCount = Math.max(1, Math.floor(Number(options.prominenceCount) || 8));
  const windParticleCount = Math.max(16, Math.floor(Number(options.windParticleCount) || 360));
  const initialQuality = options.quality || 'high';

  const group = new THREE.Group();
  group.name = 'SolarProminenceSystem';

  const qInit = resolveQualityFactor(initialQuality);
  const tubularSegs = initialQuality === 'low' ? 28 : initialQuality === 'medium' ? 40 : 52;
  const radialSegs = initialQuality === 'low' ? 6 : 10;

  // A. 3D 磁拱日珥弧环（等离子体上升/回落流动与热核边缘辉光）
  const loopsGeo = buildProminenceLoopsGeometry(baseRadius, prominenceCount, tubularSegs, radialSegs);
  const loopsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uQuality: { value: qInit },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aLoopMeta;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      varying vec4 vLoopMeta;

      void main() {
        vUv = uv;
        vLoopMeta = aLoopMeta;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec3 toCam = cameraPosition - worldPos.xyz;
        float camLen = length(toCam);
        vViewDirW = camLen > 1e-5 ? (toCam / camLen) : vec3(0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uQuality;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      varying vec4 vLoopMeta;

      ${GLSL_SAFE_NOISE}

      void main() {
        float seed = vLoopMeta.x;
        float flowSpeed = vLoopMeta.y;
        float peakTemp = vLoopMeta.z;

        float arcT = clamp(vUv.x, 0.0, 1.0);
        float phi = vUv.y * 6.2831853;

        // 足点入光球软渐隐，避免生硬切口
        float footFade = smoothstep(0.0, 0.14, arcT) * smoothstep(1.0, 0.86, arcT);

        // 管截面视角柔和过渡，避免呈现硬塑料管感
        float ndotv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float softTube = safePow(ndotv, 0.78);
        float hotRim = safePow(1.0 - ndotv, 1.6) * 0.42;

        // 双向对流：等离子体沿磁力线从双足点升起，并在拱顶冷凝交汇回落
        float halfSign = arcT < 0.5 ? 1.0 : -1.0;
        float symFlow = arcT - uTime * flowSpeed * 0.28 * halfSign;
        float twistAngle = phi * 3.0 + arcT * 9.0 - uTime * flowSpeed * 0.55;

        // 多股螺旋磁通量纤维丝（受质量档位调制高频层）
        float strandA = 0.5 + 0.5 * sin(twistAngle + seed);
        float strandB = 0.5 + 0.5 * sin(phi * 6.0 - arcT * 14.0 + uTime * flowSpeed * 0.9 + seed * 1.7);
        float strands = mix(strandA, strandA * 0.65 + strandB * 0.35, uQuality);

        vec3 nPos = vLocalPos * 4.5 + vec3(symFlow * 6.0, seed * 0.13, uTime * 0.25);
        float plasmaNoise = fbm3(nPos);
        float fineFlicker = uQuality > 0.6 ? noise3(vLocalPos * 12.0 - vec3(0.0, uTime * 0.45, symFlow * 8.0)) : 0.5;

        float filamentMask = smoothstep(0.22, 0.86, plasmaNoise * 0.65 + strands * 0.35 + (fineFlicker - 0.5) * 0.22);
        float density = footFade * (softTube * 0.78 + hotRim) * (0.28 + 0.92 * filamentMask);

        // 温度梯度：足点与细丝热核炽金白 -> 中层 H-alpha 橙红 -> 边缘暗红晕
        float heat = clamp((1.0 - sin(3.14159265 * arcT) * 0.45) * peakTemp * (0.55 + 0.65 * filamentMask), 0.0, 1.0);
        vec3 colCool = vec3(0.86, 0.14, 0.06);
        vec3 colMid = vec3(1.0, 0.42, 0.10);
        vec3 colHot = vec3(1.0, 0.93, 0.72);
        vec3 plasmaCol = mix(colCool, colMid, smoothstep(0.15, 0.62, heat));
        plasmaCol = mix(plasmaCol, colHot, smoothstep(0.58, 0.96, heat));

        float alpha = clamp(density * uIntensity * 0.85, 0.0, 1.0);
        if (alpha < 0.004) {
          discard;
        }
        gl_FragColor = vec4(plasmaCol * (1.15 + 0.65 * heat), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const loopsMesh = new THREE.Mesh(loopsGeo, loopsMat);
  loopsMesh.name = 'ProminenceLoops';
  loopsMesh.renderOrder = 2;
  group.add(loopsMesh);

  // B. 贴近光球边缘的色球跃迁微晕壳层（衬托日珥足点根部热核）
  const chromoGeo = new THREE.SphereGeometry(baseRadius * 1.045, 48, 32);
  const chromoMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vLocalDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec3 toCam = cameraPosition - worldPos.xyz;
        float lenC = length(toCam);
        vViewDirW = lenC > 1e-5 ? (toCam / lenC) : vec3(0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec3 vLocalDir;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      ${GLSL_SAFE_NOISE}

      void main() {
        float ndotv = max(0.0, dot(normalize(vNormalW), normalize(vViewDirW)));
        float rim = safePow(1.0 - ndotv, 4.6);
        float wisp = fbm3(vLocalDir * 7.5 + vec3(uTime * 0.12, -uTime * 0.09, uTime * 0.07));
        float alpha = clamp(rim * (0.45 + 0.55 * wisp) * 0.42 * uIntensity, 0.0, 0.45);
        vec3 col = mix(vec3(0.95, 0.24, 0.08), vec3(1.0, 0.72, 0.34), wisp);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const chromoMesh = new THREE.Mesh(chromoGeo, chromoMat);
  chromoMesh.name = 'ChromosphereRim';
  chromoMesh.renderOrder = 1;
  group.add(chromoMesh);

  // C. 径向太阳风丝流粒子（外扩淡出，带轻微 Parker 螺旋曲率）
  const windGeo = buildSolarWindFilamentsGeometry(windParticleCount);
  const windMat = new THREE.ShaderMaterial({
    uniforms: {
      uWindExposure: { value: 1 },
      uTime: { value: 0 },
      uBaseRadius: { value: baseRadius },
      uQuality: { value: qInit },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOriginDir;
      attribute vec4 aParams;
      attribute vec2 aCorner;
      uniform float uWindExposure;
      uniform float uTime;
      uniform float uBaseRadius;
      uniform float uQuality;
      varying vec2 vCorner;
      varying float vLife;
      varying float vTempSeed;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float lengthScale = aParams.z;
        vTempSeed = aParams.w;
        vCorner = aCorner;

        float life = fract(phase + uTime * speed);
        vLife = life;

        vec3 radDir = normalize(aOriginDir);
        // 轻微 Parker 螺旋切向弯曲（赤道附近更明显）
        vec3 spinTan = cross(vec3(0.0, 1.0, 0.0), radDir);
        float spinLen = length(spinTan);
        vec3 safeTan = spinLen > 1e-4 ? (spinTan / spinLen) : vec3(1.0, 0.0, 0.0);

        float rStart = uBaseRadius * 1.04;
        float rSpan = uBaseRadius * (1.25 + lengthScale * 1.35);
        float streakLen = uBaseRadius * (0.14 + 0.22 * lengthScale) * (0.55 + 0.65 * life)
                         * mix(.15,1.,uWindExposure);

        float rHead = rStart + life * rSpan;
        float rTail = max(uBaseRadius * 1.01, rHead - streakLen);
        float rSample = mix(rTail, rHead, aCorner.x);
        float curveShift = (rSample - rStart) * 0.14 * spinLen;

        vec3 localPt = radDir * rSample + safeTan * curveShift;
        vec4 worldCenter = modelMatrix * vec4(localPt, 1.0);
        vec3 worldRad = normalize(mat3(modelMatrix) * radDir);
        vec3 toCam = cameraPosition - worldCenter.xyz;
        float camLen = length(toCam);
        vec3 viewDir = camLen > 1e-5 ? (toCam / camLen) : vec3(0.0, 0.0, 1.0);

        vec3 sideVec = cross(worldRad, viewDir);
        float sideLen = length(sideVec);
        vec3 safeSide = sideLen > 1e-4 ? (sideVec / sideLen) : vec3(1.0, 0.0, 0.0);

        // 随质量平滑缩放宽度；低档位依然保持清晰可见丝流
        float halfWidth = uBaseRadius * (0.0055 + 0.004 * (1.0 - life)) * mix(0.85, 1.15, uQuality);
        vec4 worldPos = worldCenter + vec4(safeSide * (aCorner.y * halfWidth), 0.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWindExposure;
      varying vec2 vCorner;
      varying float vLife;
      varying float vTempSeed;

      void main() {
        float along = clamp(vCorner.x, 0.0, 1.0);
        float across = abs(vCorner.y);

        // 头部锐亮、尾部拖拽淡出；跨径向高斯衰减
        float tailProfile = smoothstep(0.0, 0.92, along) * (1.0 - smoothstep(0.92, 1.0, along) * 0.25);
        float crossProfile = exp(-across * across * 3.8);
        // 生命周期首尾平滑进出：从日面萌生、向外加速并最终消散在深空
        float lifeEnv = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife));

        vec3 colGold = vec3(1.0, 0.84, 0.52);
        vec3 colIce = vec3(0.76, 0.90, 1.0);
        vec3 colCore = mix(colGold, colIce, smoothstep(0.58, 0.96, vTempSeed) * 0.65);

        float alpha = clamp(tailProfile * crossProfile * lifeEnv * 0.68, 0.0, 1.0) * uWindExposure;
        if (alpha < 0.003) {
          discard;
        }
        gl_FragColor = vec4(colCore * (1.1 + 0.5 * along), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windMesh = new THREE.Mesh(windGeo, windMat);
  windMesh.name = 'SolarWindFilaments';
  windMesh.frustumCulled = false;
  windMesh.renderOrder = 3;
  group.add(windMesh);

  let clock = 0;

  function update(dt, ctx) {
    clock = advanceClock(clock, dt, ctx);
    loopsMat.uniforms.uTime.value = clock;
    chromoMat.uniforms.uTime.value = clock;
    windMat.uniforms.uTime.value = clock;
    windMat.uniforms.uWindExposure.value = ctx?.windExposure ?? 1;

    if (ctx) {
      if (ctx.quality !== undefined) {
        const q = resolveQualityFactor(ctx.quality);
        loopsMat.uniforms.uQuality.value = q;
        windMat.uniforms.uQuality.value = q;
      }
      if (typeof ctx.targetRadius === 'number' && Number.isFinite(ctx.targetRadius) && ctx.targetRadius > 0) {
        group.scale.setScalar(ctx.targetRadius / baseRadius);
      }
    }
  }

  function dispose() {
    disposeObjectTree(group);
  }

  return { group, update, dispose };
}

// ===========================================================================
// 2. 木星动态差速云带与大红斑 Shader (createJupiterAtmosphereMaterial)
// ===========================================================================

/**
 * 创建木星动态差速云带与大红斑 ShaderMaterial（同时提供可直接展示的 group 容器）
 * @param {object} [options]
 * @param {THREE.Vector3|{x:number,y:number,z:number}} [options.sunDir] - 光照方向（指向太阳）
 * @param {number} [options.redSpotLat=-0.38] - 大红斑中心纬度（弧度，南纬约 -22°）
 * @param {number} [options.redSpotLon=1.2] - 大红斑中心经度（弧度）
 * @param {number} [options.radius=1] - 附属预览球体默认半径
 */
export function createJupiterAtmosphereMaterial(options = {}) {
  const sunDirVec = new THREE.Vector3(1, 0, 0);
  readVec3Into(options.sunDir, 1, 0, 0, sunDirVec);
  if (sunDirVec.lengthSq() < 1e-6) sunDirVec.set(1, 0, 0);
  sunDirVec.normalize();

  const redSpotLat = typeof options.redSpotLat === 'number' && Number.isFinite(options.redSpotLat)
    ? options.redSpotLat
    : -0.38;
  const redSpotLon = typeof options.redSpotLon === 'number' && Number.isFinite(options.redSpotLon)
    ? options.redSpotLon
    : 1.2;
  const baseRadius = Math.max(0.05, Number(options.radius) || 1);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDirVec },
      uRedSpotLat: { value: redSpotLat },
      uJovianBand: { value: 0 },
      uRedSpotLon: { value: redSpotLon },
      uQuality: { value: resolveQualityFactor(options.quality) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vWorldPos;

      void main() {
        vLocalDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec3 toCam = cameraPosition - worldPos.xyz;
        float lenC = length(toCam);
        vViewDirW = lenC > 1e-5 ? (toCam / lenC) : vec3(0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uRedSpotLat;
      uniform float uJovianBand;
      uniform float uRedSpotLon;
      uniform float uQuality;
      varying vec3 vLocalDir;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vWorldPos;

      ${GLSL_SAFE_NOISE}

      // 绕局部 Y 轴旋转 3D 球面采样点，彻底消除本初子午线接缝与极点拉伸
      vec3 rotateAroundY(vec3 p, float angle) {
        float c = cos(angle);
        float s = sin(angle);
        return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
      }

      // 木星真实纬度急流速度曲线：赤道超级顺行急流 + 中高纬正/逆向交替急流
      float jupiterJetVelocity(float lat) {
        float eqJet = exp(-safePow(abs(lat) / 0.18, 2.0)) * 0.72;
        float altJets = cos(lat * 15.5) * 0.34 + cos(lat * 7.2) * 0.16;
        return eqJet + altJets;
      }

      // A bright equatorial zone flanked by two belts, not the zero
      // crossing of a sine. Stylised widths; the southern belt is broader.
      // https://science.nasa.gov/photojournal/cylindrical-projection-of-jupiter/
      float jupiterBandProfile(float latitude) {
        float a = abs(latitude);
        float south = 1.0 - smoothstep(-0.09, 0.09, latitude);
        float outer = 0.27 + 0.046 * south;
        float belt = smoothstep(0.09, 0.155, a) * (1.0 - smoothstep(outer - 0.036, outer + 0.036, a));
        float tropical = 0.77 - 1.56 * belt;
        // Subtler, narrower temperate jets; leave room for the polar cap.
        float phase = (a - 0.373) * 28.0 + latitude * 0.54;
        float temperate = 0.10 + 0.43 * cos(phase) + 0.14 * cos(phase * 2.25 + 0.65);
        return mix(tropical, temperate, smoothstep(0.337, 0.447, a));
      }

      void main() {
        vec3 p = normalize(vLocalDir);
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x);

        // 1. 按纬度分带的独立差速急流剪切（Kelvin-Helmholtz 边界卷波）
        float jetVel = jupiterJetVelocity(lat);
        // Bound differential displacement so the cloud field cannot turn
        // into parallel threads after a few minutes of flight.
        float jetPhaseShift = .014*uTime + .088*jetVel*sin(uTime*.19);
        vec3 pJet = rotateAroundY(p, jetPhaseShift);
        vec3 pSlow = rotateAroundY(p, .009*uTime + .032*jetVel*cos(uTime*.16));

        float mesoNoise = fbm3(pJet * 5.2 + vec3(2.4, 0.0, 5.1));
        float microNoise = uQuality > 0.55 ? fbm3(pJet * 13.5 + vec3(-3.1, 4.7, 1.9)) : mesoNoise;

        // 在 Zone/Belt 边界处构造正/逆向急流剪切导致的羽状波纹
        float khWave = sin(lon * 6.0 + jetPhaseShift * 4.5 + lat * 12.0 + mesoNoise * 3.2) * 0.022
          + sin(lon * 13.0 - jetPhaseShift * 6.2 - lat * 18.0 + microNoise * 2.4) * 0.011;
        float warpedLat = lat + khWave + (mesoNoise - 0.5) * 0.048 + (microNoise - 0.5) * 0.018;

        // 多阶带状云纹剖面（赤道亮区 EZ、北/南赤道暗带 NEB/SEB、温带细带与极地涡旋）
        float bandWavePrimary = jupiterBandProfile(warpedLat);
        float bandWaveFine = sin(warpedLat * 46.0 + (microNoise - 0.5) * 1.15);
        float curl = noise3(pSlow*vec3(27.,61.,27.) + microNoise*3.9);
        float lace = noise3(pSlow*vec3(68.,174.,68.) + vec3(curl,mesoNoise,microNoise)*3.);
        float eddy = (microNoise-.5)*.75 + (curl-.5)*.62 + (lace-.5)*.28;
        float bandGate = smoothstep(-.55,.58,bandWavePrimary + eddy);

        // 暗带与亮带之间的急流剪切丝带
        float shearEdge = 1.0 - smoothstep(0.05, 0.32, abs(bandWavePrimary));
        float jetFilaments = shearEdge * smoothstep(0.45, 0.92, abs(bandWaveFine)) * (0.55 + 0.45 * mesoNoise);

        vec3 colZoneCream = vec3(0.84, 0.77, 0.65);
        vec3 colBeltRust = vec3(0.42, 0.22, 0.13);
        vec3 colOchre = vec3(0.68, 0.46, 0.27);
        vec3 colSulfur = vec3(0.76, 0.64, 0.44);

        vec3 cloudCol = mix(colBeltRust, colZoneCream, bandGate);
        cloudCol = mix(cloudCol, colOchre, smoothstep(0.15, 0.85, 0.5 + 0.5 * bandWaveFine) * 0.34);
        cloudCol = mix(cloudCol, colSulfur, smoothstep(0.48, 0.82, mesoNoise) * 0.28);
        cloudCol += vec3(0.16, 0.13, 0.09) * jetFilaments * 0.65;
        cloudCol *= .94 + .17*eddy + .12*(lace-.5);

        // 赤道带明亮蓝灰"热柱缺口" (Hot Spots / Festoons)
        float eqMask = exp(-safePow(abs(lat - 0.11) / 0.07, 2.0));
        float festoon = smoothstep(0.64, 0.88, noise3(pJet * 11.0 + vec3(1.2, 6.4, 2.7)));
        cloudCol = mix(cloudCol, vec3(0.44, 0.50, 0.58), eqMask * festoon * 0.42);

        // 高纬极地气旋蓝灰帽（Juno 探测器实拍特征）
        float polarMask = smoothstep(0.88, 1.28, abs(lat));
        float polarSwirl = fbm3(pSlow * 9.5 + vec3(0.0, uTime * 0.05, 3.3));
        vec3 polarCol = mix(vec3(0.24, 0.27, 0.33), vec3(0.46, 0.50, 0.56), polarSwirl);
        cloudCol = mix(cloudCol, polarCol, polarMask * 0.82);

        // 2. 椭圆旋转大红斑（反气旋涡旋 + 外围亮白氨云领圈 + 下游湍流尾迹）
        float spotLon = uRedSpotLon + uTime * 0.025;
        float dLon = atan(sin(lon - spotLon), cos(lon - spotLon));
        float cosSpotLat = max(0.35, cos(uRedSpotLat));
        float localX = (dLon * cosSpotLat) / 0.27;
        float localY = (lat - uRedSpotLat + sin(dLon * 4.0) * 0.008) / 0.135;

        float spotAngle = atan(localY, localX);
        float spotRadius = length(vec2(localX, localY));

        // 涡旋扰动与反气旋内部螺旋流
        float edgeNoise = (mesoNoise - 0.5) * 0.14 + (microNoise - 0.5) * 0.08;
        float rPerturbed = spotRadius + edgeNoise;
        float spinPhase = spotAngle - (1.1 - clamp(rPerturbed, 0.0, 1.1)) * 5.6 - uTime * 0.62;
        float spiralArm = 0.5 + 0.5 * sin(spinPhase * 2.0 + mesoNoise * 2.2);
        float spiralFine = 0.5 + 0.5 * sin(spinPhase * 4.0 - rPerturbed * 8.0 + microNoise * 2.6);

        float grsMask = 1.0 - smoothstep(0.86, 1.12, rPerturbed);
        float grsCore = 1.0 - smoothstep(0.08, 0.42, rPerturbed);
        float grsCollar = smoothstep(0.82, 1.02, rPerturbed) * (1.0 - smoothstep(1.06, 1.32, rPerturbed));

        // 大红斑下游湍流尾迹（东/西侧扰动带）
        float wakeEnv = smoothstep(0.75, 1.18, -localX) * (1.0 - smoothstep(1.8, 3.2, -localX));
        float wakeCurve = 0.08 * sin(localX * 3.8 + uTime * 0.35 + mesoNoise * 2.0);
        float wakeBand = (1.0 - smoothstep(0.15, 0.72, abs(localY - wakeCurve))) * wakeEnv;

        vec3 grsWallCol = mix(vec3(0.58, 0.16, 0.07), vec3(0.82, 0.34, 0.16), spiralArm * 0.75 + spiralFine * 0.25);
        vec3 grsEyeCol = vec3(0.38, 0.09, 0.04);
        vec3 grsColor = mix(grsWallCol, grsEyeCol, grsCore * 0.68);
        grsColor = mix(grsColor, vec3(0.88, 0.66, 0.48), spiralFine * (1.0 - grsCore) * 0.28);

        cloudCol = mix(cloudCol, vec3(0.88, 0.83, 0.74), grsCollar * (0.45 + 0.4 * mesoNoise) * 0.72);
        cloudCol = mix(cloudCol, mix(vec3(0.52, 0.28, 0.17), vec3(0.84, 0.68, 0.52), spiralArm), wakeBand * 0.52);
        cloudCol = mix(cloudCol, grsColor, grsMask * 0.92);

        // 3. 程序化云层微法线浮雕 + 晨昏明暗 + 瑞利大气微晕
        vec3 N = normalize(vNormalW);
        vec3 upRef = abs(N.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tanX = normalize(cross(upRef, N));
        vec3 tanY = normalize(cross(N, tanX));
        float bumpHeight = bandGate * 0.45 + grsMask * 0.40 + (microNoise - 0.5) * 0.30;
        float bumpGrad = (bandWavePrimary * 0.25 + (spiralArm - 0.5) * grsMask * 0.35);
        vec3 perturbedN = normalize(N + tanX * (bumpGrad * 0.12) + tanY * ((bumpHeight - 0.3) * 0.16));

        vec3 L = normalize(uSunDir);
        vec3 V = normalize(vViewDirW);
        float rawNdl = dot(N, L);
        float litNdl = max(0.0, dot(perturbedN, L));

        // 气态巨行星厚大气晨昏柔和散射过渡
        float terminator = smoothstep(-0.14, 0.22, rawNdl);
        float diffuse = mix(litNdl, rawNdl * 0.5 + 0.5, 0.08) * terminator;
        float twilightBand = exp(-safePow(abs(rawNdl + 0.02) / 0.11, 2.0)) * 0.22;

        // 边缘瑞利大气微晕（向阳侧呈暖琥珀-淡蓝散射边，背阳侧保持深沉）
        float ndotv = max(0.0, dot(N, V));
        float rim = safePow(1.0 - ndotv, 3.2);
        float sunFacing = smoothstep(-0.35, 0.55, rawNdl);
        vec3 rayleighCol = mix(vec3(0.45, 0.62, 0.88), vec3(0.95, 0.74, 0.48), smoothstep(0.0, 0.85, sunFacing));

        vec3 ambient = vec3(0.016, 0.015, 0.020);
        vec3 finalCol = cloudCol * (ambient + diffuse * 1.06);
        finalCol += vec3(0.42, 0.19, 0.08) * cloudCol * twilightBand;
        finalCol += rayleighCol * rim * (0.04 + 0.34 * sunFacing);

        // J1 orbital viewer. A qualitative, uncalibrated height proxy built
        // from this SAME evolving cloud field. Not a NASA image or a retrieval
        // of actual heights, opacities or methane abundances. Stronger CH4
        // absorption at 890 nm favours a higher, more diffuse cloud layer.
        // https://www.jpl.nasa.gov/images/pia02865-jupiter-clouds-in-depth/
        if (uJovianBand > 0.5) {
          float strong = step(1.5, uJovianBand);
          float highHaze = max(exp(-lat * lat * 135.0), max(polarMask, grsMask));
          float holes = eqMask * festoon;
          float lift = 0.15 + 0.28 * bandGate + 0.26 * mesoNoise + 0.1 * jetFilaments;
          lift = clamp(lift + 0.42 * highHaze - 0.34 * holes, 0.03, 0.97);
          float path = (1.0 - lift) * (0.70 + 0.30 / max(ndotv, 0.22));
          float throughput = exp(-mix(1.15, 4.6, strong) * path);
          float reflectance = mix(dot(cloudCol, vec3(0.34,0.44,0.22)), 0.85, strong);
          float signal = reflectance * throughput * max(0.0, diffuse);
          finalCol = vec3(signal * mix(1.85, 1.35, strong));
        }

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.FrontSide,
  });

  // 配套默认球体容器（既可直接挂进场景检验，也可由调用方单独取 res.material 挂到自定义木星 Mesh 上）
  const group = new THREE.Group();
  group.name = 'JupiterAtmosphereShowcase';
  const previewGeo = new THREE.SphereGeometry(baseRadius, 96, 64);
  const previewMesh = new THREE.Mesh(previewGeo, material);
  previewMesh.name = 'JupiterAtmosphereSphere';
  group.add(previewMesh);

  let clock = 0;

  function update(dt, ctx) {
    clock = advanceClock(clock, dt, ctx);
    material.uniforms.uTime.value = clock;

    if (ctx) {
      if (ctx.sunDir) {
        readVec3Into(ctx.sunDir, 1, 0, 0, _tmpDir);
        if (_tmpDir.lengthSq() > 1e-6) {
          _tmpDir.normalize();
          material.uniforms.uSunDir.value.copy(_tmpDir);
        }
      }
      if (ctx.quality !== undefined) {
        material.uniforms.uQuality.value = resolveQualityFactor(ctx.quality);
      }
      if (typeof ctx.targetRadius === 'number' && Number.isFinite(ctx.targetRadius) && ctx.targetRadius > 0) {
        group.scale.setScalar(ctx.targetRadius / baseRadius);
      }
    }
  }

  function dispose() {
    previewGeo.dispose();
    material.dispose();
  }

  return { material, group, update, dispose };
}

// ===========================================================================
// 3. 土星多层环隙 + 近距冰岩粒子环 LOD (createSaturnRingSystem)
// ===========================================================================

/**
 * 在环隙分布约束内按真实物理概率采样粒子径向位置（避开卡西尼缝与恩克缝）
 */
function sampleSaturnRingRadius(rand, innerR, outerR) {
  const span = outerR - innerR;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const t = 0.04 + rand() * 0.93;
    // 避开卡西尼缝 (0.57..0.635) 与恩克缝 (0.848..0.862) 以及 F 环外空白
    if (t > 0.568 && t < 0.636) continue;
    if (t > 0.846 && t < 0.864) continue;
    if (t > 0.922 && t < 0.955) continue;
    // B 环高密度区增加采样概率
    const densityProb = t >= 0.22 && t <= 0.568 ? 0.95 : t >= 0.636 && t <= 0.922 ? 0.62 : 0.25;
    if (rand() <= densityProb || attempt === 23) {
      return innerR + t * span;
    }
  }
  return innerR + 0.4 * span;
}

/**
 * 构建带不规则棱角的单块碎冰岩粒子几何体（用于 InstancedMesh）
 */
function createIceChunkGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 0);
  const pos = geo.attributes.position;
  const rand = createSeededRandom(0x41ce99);
  // 对共享顶点坐标做确定性棱角变形（相同坐标获得一致变形，避免裂缝）
  const vKeyCache = new Map();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let scale = vKeyCache.get(key);
    if (scale === undefined) {
      scale = 0.72 + rand() * 0.48;
      vKeyCache.set(key, scale);
    }
    pos.setXYZ(i, x * scale, y * scale * 0.76, z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 创建土星多层环隙（C/B/A/卡西尼/恩克/F 环 + 本影解析投影）与近距粒子环 LOD 系统
 * @param {object} [options]
 * @param {number} [options.innerRadius=1.28] - 环系内半径
 * @param {number} [options.outerRadius=2.38] - 环系外半径
 * @param {number} [options.planetRadius=1.0] - 土星本体半径（用于本影计算）
 * @param {number} [options.particleCount=600] - 近距冰岩粒子数量
 * @param {number} [options.chunkScale=1] - 近轨缩小冰块，保持环带连续
 * @param {'low'|'medium'|'high'} [options.quality='high'] - 渲染细节档位
 */
export function createSaturnRingSystem(options = {}) {
  const planetRadius = Math.max(0.1, Number(options.planetRadius) || 1.0);
  const saturnOptics = options.saturnOptics === true;
  const innerRadius = saturnOptics ? planetRadius * SATURN_RING_INNER_RATIO
    : Math.max(0.2, Number(options.innerRadius) || 1.28);
  const outerRadius = saturnOptics ? planetRadius * SATURN_RING_OUTER_RATIO
    : Math.max(innerRadius + 0.1, Number(options.outerRadius) || 2.38);
  const particleCount = Math.max(16, Math.floor(Number(options.particleCount) || 600));
  const initialQuality = options.quality || 'high';

  const group = new THREE.Group();
  group.name = 'SaturnRingSystem';

  // A. 纯程序化多层环盘 Mesh（在 XZ 赤道平面展开）
  const ringSegs = initialQuality === 'low' ? 96 : 168;
  const diskGeo = new THREE.RingGeometry(innerRadius, outerRadius, ringSegs, 4);
  diskGeo.rotateX(-Math.PI * 0.5);

  const diskMat = new THREE.ShaderMaterial({
    defines: saturnOptics ? { SATURN_MAIN_RINGS: 1 } : {},
    uniforms: {
      uTime: { value: 0 },
      uInnerRadius: { value: innerRadius },
      uOuterRadius: { value: outerRadius },
      uDustTint: { value: new THREE.Color(0xffffff).lerp(new THREE.Color(options.dustTint ?? 0xffffff), .36) },
      uPlanetRadius: { value: planetRadius },
      uPlanetCenter: { value: new THREE.Vector3(0, 0, 0) },
      uSunDir: { value: new THREE.Vector3(1, 0.12, 0.35).normalize() },
      uQuality: { value: resolveQualityFactor(initialQuality) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      #ifdef SATURN_MAIN_RINGS
        varying vec3 vRingPole;
      #endif

      void main() {
        vLocalPos = position;
        #ifdef SATURN_MAIN_RINGS
          vRingPole = mat3(modelMatrix) * vec3(0.,1.,0.);
        #endif
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uInnerRadius;
      uniform float uOuterRadius;
      uniform vec3 uDustTint;
      uniform float uPlanetRadius;
      uniform vec3 uPlanetCenter;
      uniform vec3 uSunDir;
      uniform float uQuality;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      #ifdef SATURN_MAIN_RINGS
        varying vec3 vRingPole;
        ${saturnOptics ? saturnMainRingsGLSL : ''}
      #endif

      ${GLSL_SAFE_NOISE}

      void main() {
        float r = length(vLocalPos.xz);
        float span = max(uOuterRadius - uInnerRadius, 1e-4);
        float t = clamp((r - uInnerRadius) / span, 0.0, 1.0);

        #ifdef SATURN_MAIN_RINGS
          // The geometry's radii scale with the planet; disk and cloud shadow share rho.
          float rho = mix(${SATURN_RING_INNER_RATIO.toFixed(8)}, ${SATURN_RING_OUTER_RATIO.toFixed(8)}, t);
          float radialPixel = fwidth(rho);
          float tau = saturnOpticalDepth(rho, radialPixel * .55);
          float majorTexture = noise2(vec2(rho * 54.0, 1.7));
          float fineVis = 1.0 - smoothstep(.0018,.0060,radialPixel);
          float jet = sin(rho * 236. + 2.6 * majorTexture) * .095 * fineVis
                    + sin(rho * 88. + .3) * .05;
          tau *= .88 + .28 * majorTexture + jet;
          // Ash C, satin-gold B, colder ice A/F. These RGBs are not calibrated spectral data.
          vec3 ash = mix(vec3(.37,.34,.29),vec3(.63,.57,.44),majorTexture);
          vec3 sand = mix(vec3(.62,.44,.26),vec3(.92,.79,.58),majorTexture);
          vec3 ice = mix(vec3(.57,.57,.54),vec3(.87,.86,.79),majorTexture);
          float bMix = smoothstep(1.515,1.54,rho);
          float aMix = smoothstep(1.949,2.026,rho);
          vec3 albedo = mix(mix(ash,sand,bMix),ice,aMix) * (.94 + jet * 1.13);
          vec3 sunDir = normalize(uSunDir);
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 ringPole = normalize(vRingPole);
          float sunMu = dot(sunDir,ringPole);
          float viewMu = dot(viewDir,ringPole);
          float brightnessGate = smoothstep(-.07,.07,sunMu * sign(viewMu));
          float faceVisibility = max(.15,abs(viewMu));
          float lightingMu = max(.12,abs(sunMu));
          float alpha = (1.0 - exp(-tau / faceVisibility)) * .995;
          float reflectance = (.44 + .40 * sqrt(lightingMu))
                            * (.82 + .18 * max(0.0,dot(viewDir,sunDir)));
          // Dense B reflects on the lit face but transmits less than thin C and A.
          float forward = safePow(max(0.0, dot(-viewDir,sunDir)), 2.2);
          float through = exp(-tau / max(.23,1.21 * sqrt(lightingMu * faceVisibility)));
          float translucence = (.055 + through * (.77 + .96 * forward)) * (.64 + .36 * sqrt(lightingMu));
          vec3 lit = albedo * reflectance;
          vec3 unlit = mix(albedo,vec3(.66,.72,.82),.20) * translucence;
          vec3 toCenter = uPlanetCenter - vWorldPos;
          float proj = dot(toCenter,sunDir);
          float shadow = proj > 0.0
            ? smoothstep(uPlanetRadius * .988,uPlanetRadius * 1.025,length(toCenter - sunDir * proj))
            : 1.0;
          if (alpha < .003) discard;
          gl_FragColor = vec4(mix(unlit,lit,brightnessGate) * mix(.030,1.0,shadow), alpha);
        #else
        // 精细同心环密度波（多重非周期共振波 + 细丝结构）
        float waveFine = sin(t * 210.0) * 0.32 + sin(t * 470.0 + 1.2) * 0.22;
        float waveMed = sin(t * 58.0 - 0.7) * 0.45 + sin(t * 116.0) * 0.25;
        float radialNoise = noise2(vec2(t * 140.0, 1.7));
        float ripple = clamp(0.68 + 0.16 * waveMed + 0.14 * waveFine * uQuality + (radialNoise - 0.5) * 0.16, 0.15, 1.15);

        // D 环薄纱 (0.00 - 0.045)
        float dRing = smoothstep(0.0, 0.035, t) * (1.0 - smoothstep(0.035, 0.055, t)) * 0.14;
        // C 环暗灰薄带 (0.045 - 0.22)
        float cRing = smoothstep(0.04, 0.06, t) * (1.0 - smoothstep(0.20, 0.225, t)) * (0.24 + 0.10 * waveMed);
        // B 环高致密明亮主环 (0.22 - 0.57)
        float bRing = smoothstep(0.215, 0.235, t) * (1.0 - smoothstep(0.562, 0.575, t)) * (0.86 * ripple);
        // 卡西尼缝 (0.57 - 0.635) 内部保留极淡惠更斯细环
        float huygens = exp(-safePow(abs(t - 0.588) / 0.0045, 2.0)) * 0.26;
        float cassiniFloor = smoothstep(0.565, 0.58, t) * (1.0 - smoothstep(0.625, 0.64, t)) * 0.035;
        // A 环 (0.635 - 0.922)，内嵌锋利恩克缝 (0.855) 与基勒缝 (0.912)
        float aRingBase = smoothstep(0.632, 0.648, t) * (1.0 - smoothstep(0.914, 0.926, t));
        float enckeGap = 1.0 - (1.0 - smoothstep(0.003, 0.0095, abs(t - 0.855)));
        float keelerGap = 1.0 - (1.0 - smoothstep(0.0015, 0.005, abs(t - 0.912))) * 0.88;
        float aRing = aRingBase * enckeGap * keelerGap * (0.62 * (0.72 + 0.28 * ripple));
        // F 环编织细丝 (0.956 - 0.974)
        float theta = atan(vLocalPos.z, vLocalPos.x);
        float fWobble = 0.964 + 0.003 * sin(theta * 3.0 + uTime * 0.35);
        float fRing = exp(-safePow(abs(t - fWobble) / 0.0055, 2.0)) * 0.44;

        float opticalDepth = clamp(dRing + cRing + bRing + huygens + cassiniFloor + aRing + fRing, 0.0, 0.96);

        // 各环区物理色温差异：C 环偏冷岩灰、B 环暖象牙金、A 环浅象牙冷灰、F 环银白
        vec3 colC = vec3(0.46, 0.44, 0.43);
        vec3 colB = mix(vec3(0.78, 0.69, 0.54), vec3(0.92, 0.85, 0.72), clamp(ripple - 0.2, 0.0, 1.0));
        vec3 colA = mix(vec3(0.68, 0.65, 0.60), vec3(0.80, 0.77, 0.73), radialNoise);
        vec3 colF = vec3(0.86, 0.85, 0.82);

        vec3 ringAlbedo = colC;
        ringAlbedo = mix(ringAlbedo, colB, smoothstep(0.20, 0.25, t));
        ringAlbedo = mix(ringAlbedo, colA, smoothstep(0.58, 0.65, t));
        ringAlbedo = mix(ringAlbedo, colF, smoothstep(0.93, 0.965, t));

        // 行星本体在环上的解析本影与大气半影投影
        vec3 sunDir = normalize(uSunDir);
        vec3 toCenter = uPlanetCenter - vWorldPos;
        float proj = dot(toCenter, sunDir);
        float shadowFactor = 1.0;
        if (proj > 0.0) {
          float perpDist = length(toCenter - sunDir * proj);
          shadowFactor = smoothstep(uPlanetRadius * 0.975, uPlanetRadius * 1.035, perpDist);
        }

        // 相位散射：背阳前向冰晶银亮 + 向阳柔金反射 + 环面微闪
        vec3 toCam = cameraPosition - vWorldPos;
        float camLen = length(toCam);
        vec3 viewDir = camLen > 1e-5 ? (toCam / camLen) : vec3(0.0, 1.0, 0.0);
        float forwardScatter = safePow(max(0.0, dot(-viewDir, sunDir)), 3.2) * 0.34;
        float backScatter = 0.86 + 0.18 * max(0.0, dot(viewDir, sunDir));

        // 微观冰晶闪烁（随视角与时间流转）
        float angleRot = theta + uTime * (0.045 / max(0.35, t + 0.25));
        vec2 glintCell = vec2(t * 160.0, angleRot * 90.0);
        float glintHash = hash12(floor(glintCell));
        float glint = smoothstep(0.92, 0.99, glintHash) * uQuality * shadowFactor;

        vec3 litCol = ringAlbedo * uDustTint * (backScatter + forwardScatter);
        litCol += vec3(0.75, 0.88, 1.0) * glint * 0.26;
        // 阴影区保留极微弱行星反照冷棕，避免死黑断层
        vec3 finalCol = litCol * mix(0.035, 1.0, shadowFactor);

        float alpha = clamp(opticalDepth * mix(0.95, 0.90, shadowFactor), 0.0, 0.96);
        if (alpha < 0.004) {
          discard;
        }
        gl_FragColor = vec4(finalCol, alpha);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const ringDiskMesh = new THREE.Mesh(diskGeo, diskMat);
  ringDiskMesh.name = 'SaturnRingDisk';
  ringDiskMesh.renderOrder = 2;
  group.add(ringDiskMesh);

  // B. 近距碎冰岩粒子环 LOD（InstancedMesh + GPU 开普勒公转/自转，远距自动隐藏）
  const iceGeo = createIceChunkGeometry();
  if (options.chunkScale > 0) iceGeo.scale(options.chunkScale, options.chunkScale, options.chunkScale);
  const orbitData = new Float32Array(particleCount * 4); // radius, theta0, keplerOmega, yOffset
  const spinData = new Float32Array(particleCount * 4);  // scaleX, scaleY, scaleZ, spinSpeed
  const toneData = new Float32Array(particleCount * 3);  // rgb 色调

  const rand = createSeededRandom(0x5a7029);
  const cIce = new THREE.Color('#ece8df');
  const cDust = new THREE.Color('#a4947e');
  const cBlueIce = new THREE.Color('#c7dae6');
  const tmpC = new THREE.Color();

  for (let i = 0; i < particleCount; i += 1) {
    const r = saturnOptics ? sampleMainSaturnRingRadius(rand, planetRadius)
      : sampleSaturnRingRadius(rand, innerRadius, outerRadius);
    const theta0 = rand() * Math.PI * 2.0;
    const keplerOmega = 0.22 * Math.pow(innerRadius / r, 1.5);
    const yOffset = (rand() - 0.5) * planetRadius * 0.018;

    const baseSize = planetRadius * (0.0055 + Math.pow(rand(), 2.2) * 0.014);
    const sx = baseSize * (0.75 + rand() * 0.7);
    const sy = baseSize * (0.55 + rand() * 0.55);
    const sz = baseSize * (0.75 + rand() * 0.7);
    const spinSpeed = (rand() * 2.0 - 1.0) * 1.4;

    const p4 = i * 4;
    orbitData[p4] = r;
    orbitData[p4 + 1] = theta0;
    orbitData[p4 + 2] = keplerOmega;
    orbitData[p4 + 3] = yOffset;

    spinData[p4] = sx;
    spinData[p4 + 1] = sy;
    spinData[p4 + 2] = sz;
    spinData[p4 + 3] = spinSpeed;

    const toneRoll = rand();
    tmpC.copy(cIce).lerp(toneRoll > 0.65 ? cBlueIce : cDust, rand() * 0.65);
    const p3 = i * 3;
    toneData[p3] = tmpC.r;
    toneData[p3 + 1] = tmpC.g;
    toneData[p3 + 2] = tmpC.b;
  }

  iceGeo.setAttribute('aOrbitData', new THREE.InstancedBufferAttribute(orbitData, 4));
  iceGeo.setAttribute('aSpinData', new THREE.InstancedBufferAttribute(spinData, 4));
  iceGeo.setAttribute('aToneData', new THREE.InstancedBufferAttribute(toneData, 3));

  const particlesMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLodAlpha: { value: 0 },
      uPlanetRadius: { value: planetRadius },
      uPlanetCenter: { value: new THREE.Vector3(0, 0, 0) },
      uSunDir: { value: new THREE.Vector3(1, 0.12, 0.35).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbitData;
      attribute vec4 aSpinData;
      attribute vec3 aToneData;
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vTone;

      void main() {
        vTone = aToneData;
        float orbitR = aOrbitData.x;
        float theta = aOrbitData.y + uTime * aOrbitData.z;
        float yOff = aOrbitData.w;

        vec3 scaledPos = position * aSpinData.xyz;
        float spinAng = uTime * aSpinData.w + aOrbitData.y * 3.0;
        float cs = cos(spinAng);
        float sn = sin(spinAng);
        vec3 spunPos = vec3(
          scaledPos.x * cs + scaledPos.z * sn,
          scaledPos.y,
          -scaledPos.x * sn + scaledPos.z * cs
        );
        vec3 spunNorm = vec3(
          normal.x * cs + normal.z * sn,
          normal.y,
          -normal.x * sn + normal.z * cs
        );

        vec3 orbitCenter = vec3(cos(theta) * orbitR, yOff, sin(theta) * orbitR);
        vec4 localPos = vec4(orbitCenter + spunPos, 1.0);
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * spunNorm);
        #else
          vNormalW = normalize(mat3(modelMatrix) * spunNorm);
        #endif

        vec4 worldPos = modelMatrix * localPos;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLodAlpha;
      uniform float uPlanetRadius;
      uniform vec3 uPlanetCenter;
      uniform vec3 uSunDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vTone;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        float ndl = max(0.0, dot(N, L));

        // 同步土星本体解析本影，确保阴影中的碎冰岩变暗
        vec3 toCenter = uPlanetCenter - vWorldPos;
        float proj = dot(toCenter, L);
        float shadow = 1.0;
        if (proj > 0.0) {
          float perpDist = length(toCenter - L * proj);
          shadow = smoothstep(uPlanetRadius * 0.975, uPlanetRadius * 1.035, perpDist);
        }

        vec3 col = vTone * (0.04 + 0.96 * ndl * shadow);
        float alpha = clamp(uLodAlpha, 0.0, 1.0);
        if (alpha < 0.005) {
          discard;
        }
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: true,
  });

  const particlesMesh = new THREE.InstancedMesh(iceGeo, particlesMat, particleCount);
  particlesMesh.name = 'SaturnRingParticlesLOD';
  particlesMesh.frustumCulled = false;
  particlesMesh.visible = false;
  // 初始化所有实例矩阵为单位阵（0 每帧更新）
  const identityMat = new THREE.Matrix4();
  for (let i = 0; i < particleCount; i += 1) {
    particlesMesh.setMatrixAt(i, identityMat);
  }
  particlesMesh.instanceMatrix.needsUpdate = true;
  group.add(particlesMesh);

  let clock = 0;

  function update(dt, ctx) {
    clock = advanceClock(clock, dt, ctx);
    diskMat.uniforms.uTime.value = clock;
    particlesMat.uniforms.uTime.value = clock;

    if (ctx) {
      if (ctx.sunDir) {
        readVec3Into(ctx.sunDir, 1, 0.12, 0.35, _tmpDir);
        if (_tmpDir.lengthSq() > 1e-6) {
          _tmpDir.normalize();
          diskMat.uniforms.uSunDir.value.copy(_tmpDir);
          particlesMat.uniforms.uSunDir.value.copy(_tmpDir);
        }
      }
      if (ctx.quality !== undefined) {
        diskMat.uniforms.uQuality.value = resolveQualityFactor(ctx.quality);
      }
      if (typeof ctx.targetRadius === 'number' && Number.isFinite(ctx.targetRadius) && ctx.targetRadius > 0) {
        group.scale.setScalar(ctx.targetRadius / planetRadius);
      }
    }

    // 同步当前行星中心世界位置与世界缩放（兼容父节点缩放，0 每帧 GC）
    group.updateMatrixWorld(true);
    _tmpCenter.setFromMatrixPosition(group.matrixWorld);
    _tmpVecA.setFromMatrixScale(group.matrixWorld);
    const activeScale = Math.max(Math.abs(_tmpVecA.x), 1e-4);
    diskMat.uniforms.uPlanetCenter.value.copy(_tmpCenter);
    particlesMat.uniforms.uPlanetCenter.value.copy(_tmpCenter);
    diskMat.uniforms.uPlanetRadius.value = planetRadius * activeScale;
    particlesMat.uniforms.uPlanetRadius.value = planetRadius * activeScale;

    // 近距粒子环 LOD：根据相机距环心距离自动淡入或彻底隐藏
    let lodAlpha = 0.0;
    if (ctx && ctx.cameraPos && readVec3Into(ctx.cameraPos, 0, 0, 0, _tmpCamPos)) {
      const dist = _tmpCamPos.distanceTo(_tmpCenter);
      const effOuter = outerRadius * activeScale;
      const fadeNear = effOuter * 1.45;
      const fadeFar = effOuter * 3.85;
      if (dist <= fadeNear) {
        lodAlpha = 1.0;
      } else if (dist < fadeFar) {
        const u = 1.0 - (dist - fadeNear) / Math.max(fadeFar - fadeNear, 1e-4);
        lodAlpha = u * u * (3.0 - 2.0 * u);
      }
    }

    particlesMat.uniforms.uLodAlpha.value = lodAlpha;
    particlesMesh.visible = lodAlpha > 0.005;
  }

  function dispose() {
    disposeObjectTree(group);
  }

  return { group, update, dispose };
}

// ===========================================================================
// 4. 黑洞引力透镜 + 相对论多普勒红蓝移吸积盘 (createRelativisticBlackHole)
// ===========================================================================

/**
 * 创建黑洞渲染系统：
 * - 纯黑事件视界球体
 * - 面向相机的锐利光子环（带相对论微闪）
 * - 倾角吸积盘（开普勒差速湍流 + 相对论多普勒 beaming 红蓝移）
 * - 面向相机的引力透镜上下弯折光弧壳层（背面光线绕视界上下弯曲）
 * @param {object} [options]
 * @param {number} [options.radius=1.0] - 事件视界阴影半径
 * @param {number} [options.diskInner=1.65] - 吸积盘内缘半径（ISCO）
 * @param {number} [options.diskOuter=5.4] - 吸积盘外缘半径
 * @param {number} [options.inclination=0.24] - 吸积盘倾角（弧度）
 * @param {'low'|'medium'|'high'} [options.quality='high'] - 渲染细节档位
 */
export function createRelativisticBlackHole(options = {}) {
  const baseRadius = Math.max(0.05, Number(options.radius) || 1.0);
  const diskInner = Math.max(baseRadius * 1.18, Number(options.diskInner) || 1.65);
  const diskOuter = Math.max(diskInner + 0.5, Number(options.diskOuter) || 5.4);
  const inclination = typeof options.inclination === 'number' && Number.isFinite(options.inclination)
    ? options.inclination
    : 0.24;
  const initialQuality = options.quality || 'high';
  const qInit = resolveQualityFactor(initialQuality);

  const group = new THREE.Group();
  group.name = 'RelativisticBlackHole';

  // 倾斜承载器：承载主吸积盘与参照赤道法线
  const tiltGroup = new THREE.Group();
  tiltGroup.name = 'BlackHoleAccretionTilt';
  tiltGroup.rotation.x = inclination;
  group.add(tiltGroup);

  // A. 纯黑事件视界阴影球体（全不透明遮挡后半吸积盘）
  const horizonGeo = new THREE.SphereGeometry(baseRadius, 64, 48);
  const horizonMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      }
    `,
    depthWrite: true,
  });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  horizonMesh.name = 'EventHorizon';
  horizonMesh.renderOrder = 1;
  group.add(horizonMesh);

  // B. 倾角主吸积盘（开普勒差速湍流 + 相对论多普勒 beaming 红蓝移）
  const diskSegs = initialQuality === 'low' ? 112 : 192;
  const diskGeo = new THREE.RingGeometry(diskInner, diskOuter, diskSegs, 20);
  diskGeo.rotateX(-Math.PI * 0.5);

  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDiskInner: { value: diskInner },
      uDiskOuter: { value: diskOuter },
      uQuality: { value: qInit },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vOrbitalVelDirW;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        // 局部 XZ 盘面内逆时针轨道切向：cross((0,1,0), radial) = (z, 0, -x)
        vec3 localRadial = vec3(position.x, 0.0, position.z);
        float rLen = length(localRadial);
        vec3 localVel = rLen > 1e-5 ? vec3(localRadial.z, 0.0, -localRadial.x) / rLen : vec3(1.0, 0.0, 0.0);
        vOrbitalVelDirW = normalize(mat3(modelMatrix) * localVel);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDiskInner;
      uniform float uDiskOuter;
      uniform float uQuality;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vOrbitalVelDirW;

      ${GLSL_SAFE_NOISE}

      void main() {
        float r = length(vLocalPos.xz);
        float span = max(uDiskOuter - uDiskInner, 1e-4);
        float t = clamp((r - uDiskInner) / span, 0.0, 1.0);
        float angle = atan(vLocalPos.z, vLocalPos.x);

        // 开普勒差速旋转：内圈高速、外圈低速
        float omega = 1.65 * safePow(uDiskInner / max(r, uDiskInner * 0.8), 1.5);
        float shearAngle = angle + uTime * omega;
        float spiralU = r * 4.2 - uTime * 0.45 + angle * 1.4;

        // 无接缝周期空间采样磁湍流亮丝
        vec3 swirlCoord = vec3(cos(shearAngle) * r * 1.35, sin(shearAngle) * r * 1.35, t * 5.2 - uTime * 0.18);
        float turbMacro = fbm3(swirlCoord);
        float turbMicro = uQuality > 0.55 ? fbm3(swirlCoord * 2.4 + vec3(spiralU * 0.12, 3.1, -uTime * 0.25)) : turbMacro;
        float ringStreaks = 0.5 + 0.5 * sin(r * 19.0 + turbMacro * 5.2 - uTime * 0.9);
        float filament = smoothstep(0.18, 0.92, turbMacro * 0.55 + turbMicro * 0.30 + ringStreaks * 0.28);

        // 径向发射率包络（ISCO 内侧急剧升温后柔和落入暗区，外缘消散）
        float innerEdge = smoothstep(0.0, 0.065, t);
        float outerEdge = 1.0 - smoothstep(0.32, 1.0, t);
        float radialFalloff = safePow(1.0 - t * 0.82, 1.9);
        float baseEmissive = innerEdge * outerEdge * radialFalloff * (0.38 + 0.95 * filament);

        // 相对论多普勒 beaming 计算：D = 1 / (gamma * (1 - beta * cos(theta)))
        vec3 toCam = cameraPosition - vWorldPos;
        float camLen = length(toCam);
        vec3 viewDir = camLen > 1e-5 ? (toCam / camLen) : vec3(0.0, 0.0, 1.0);
        float cosTheta = dot(normalize(vOrbitalVelDirW), viewDir);
        float beta = clamp(0.54 * sqrt(uDiskInner / max(r, uDiskInner)), 0.08, 0.62);
        float gammaInv = sqrt(max(0.08, 1.0 - beta * beta));
        float dopplerD = gammaInv / max(0.22, 1.0 - beta * cosTheta);
        float beaming = safePow(clamp(dopplerD, 0.32, 2.45), 2.35);

        // 引力红移在极内缘稍削弱，同时多普勒移位控制蓝白增亮 / 深红橙衰减
        float gravRedshift = mix(0.80, 1.0, smoothstep(0.0, 0.25, t));
        float tempBase = clamp((1.0 - t * 0.85) * (0.65 + 0.55 * filament), 0.0, 1.0);
        float shiftedTemp = clamp(tempBase * mix(0.62, 1.48, clamp((dopplerD - 0.55) / 1.15, 0.0, 1.0)) * gravRedshift, 0.0, 1.35);

        vec3 colRedShift = vec3(0.48, 0.09, 0.03);
        vec3 colAmber = vec3(0.98, 0.44, 0.11);
        vec3 colGoldWhite = vec3(1.0, 0.84, 0.58);
        vec3 colBlueShift = vec3(0.84, 0.94, 1.0);

        vec3 diskCol = mix(colRedShift, colAmber, smoothstep(0.08, 0.42, shiftedTemp));
        diskCol = mix(diskCol, colGoldWhite, smoothstep(0.40, 0.82, shiftedTemp));
        diskCol = mix(diskCol, colBlueShift, smoothstep(0.80, 1.25, shiftedTemp));

        vec3 finalCol = diskCol * baseEmissive * beaming * 1.45;
        float alpha = clamp(baseEmissive * mix(0.48, 1.0, clamp(beaming * 0.62, 0.0, 1.0)), 0.0, 0.96);
        if (alpha < 0.004) {
          discard;
        }
        gl_FragColor = vec4(finalCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  diskMesh.name = 'RelativisticAccretionDisk';
  diskMesh.renderOrder = 3;
  tiltGroup.add(diskMesh);

  // C. 面向相机的引力透镜上下弯折光弧 + 锐利光子环壳层
  // 几何体采用单位平面 quad，直接在 Vertex Shader 中构建正交相机视平面，确保任意视角下完整包覆视界
  const lensingPlaneSize = diskOuter * 1.35;
  const lensingGeo = new THREE.PlaneGeometry(lensingPlaneSize * 2.0, lensingPlaneSize * 2.0, 1, 1);
  const lensingMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uRadius: { value: baseRadius },
      uDiskInner: { value: diskInner },
      uDiskOuter: { value: diskOuter },
      uBlackHoleCenter: { value: new THREE.Vector3(0, 0, 0) },
      uDiskNormalW: { value: new THREE.Vector3(0, Math.cos(inclination), Math.sin(inclination)).normalize() },
      uQuality: { value: qInit },
    },
    vertexShader: /* glsl */ `
      uniform vec3 uBlackHoleCenter;
      uniform vec3 uDiskNormalW;
      varying vec2 vPlanePos;
      varying float vEdgeOn;

      void main() {
        vPlanePos = position.xy;

        vec3 toCam = cameraPosition - uBlackHoleCenter;
        float camLen = length(toCam);
        vec3 viewDir = camLen > 1e-5 ? (toCam / camLen) : vec3(0.0, 0.0, 1.0);
        vec3 diskN = normalize(uDiskNormalW);

        // 构造对齐黑洞赤道面投影的视平面正交基：right 指向迎向/背离方向，up 沿吸积盘法线投影
        vec3 rawRight = cross(diskN, viewDir);
        float rLen = length(rawRight);
        vec3 camRight = vec3(1.0, 0.0, 0.0);
        if (rLen > 1e-4) {
          camRight = rawRight / rLen;
        } else {
          vec3 fallbackUp = abs(viewDir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          camRight = normalize(cross(fallbackUp, viewDir));
        }
        vec3 camUp = normalize(cross(viewDir, camRight));

        // 侧视程度：0 = 正极点俯视，1 = 正赤道侧视（弯折上下光弧最强）
        vEdgeOn = clamp(1.0 - abs(dot(diskN, viewDir)), 0.0, 1.0);

        // 将平面微向前推进半个视界半径以防止自遮挡，同时内部区域由视界半径外裁剪
        float scaleFactor = length(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
        vec3 worldPos = uBlackHoleCenter
          + camRight * (position.x * scaleFactor)
          + camUp * (position.y * scaleFactor)
          + viewDir * (0.04 * scaleFactor);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRadius;
      uniform float uDiskInner;
      uniform float uDiskOuter;
      uniform vec3 uBlackHoleCenter;
      uniform vec3 uDiskNormalW;
      uniform float uQuality;
      varying vec2 vPlanePos;
      varying float vEdgeOn;

      ${GLSL_SAFE_NOISE}

      void main() {
        float x = vPlanePos.x;
        float y = vPlanePos.y;
        float r = length(vPlanePos);
        float angle = atan(y, x);

        // 1. 锐利光子环（绕过视界阴影边缘的爱因斯坦临界轨道）
        float photonRadius = uRadius * 1.075;
        float photonWidth = uRadius * 0.045;
        float photonRing = exp(-safePow((r - photonRadius) / photonWidth, 2.0));
        // 光子环内侧略微延展柔和外辉，但视界内部（r < uRadius * 0.995）严格保持 0，维持绝对纯黑核心
        float horizonClip = smoothstep(uRadius * 0.99, uRadius * 1.04, r);

        // 2. 背面吸积盘经强引力弯曲绕过视界上下极形成的弯折光弧（爱因斯坦弧）
        // 在侧视视角（vEdgeOn 大）下，顶部形成主弯折弧、底部形成次级对称微弧
        float vertWeight = smoothstep(0.06, 0.65, abs(y) / max(r, 1e-4));
        float upperFactor = y >= 0.0 ? 1.0 : 0.74;
        float haloInner = uRadius * 1.05;
        float haloOuter = mix(uRadius * 1.45, uDiskInner * 1.78, vEdgeOn);

        float haloNorm = clamp((r - haloInner) / max(haloOuter - haloInner, 1e-4), 0.0, 1.0);
        float haloProfile = smoothstep(0.0, 0.16, haloNorm) * (1.0 - smoothstep(0.28, 1.0, haloNorm));
        float haloStrength = haloProfile * vertWeight * upperFactor * mix(0.18, 1.0, vEdgeOn);

        // 与主吸积盘完全一致的开普勒丝流与多普勒红蓝移方位（左侧 x < 0 对应旋转迎向相机一侧）
        float swirlTheta = angle + uTime * (0.95 / max(0.35, haloNorm + 0.35));
        vec3 lensNoisePos = vec3(cos(swirlTheta) * 2.4, sin(swirlTheta) * 2.4, haloNorm * 5.5 - uTime * 0.32);
        float arcTurb = fbm3(lensNoisePos);
        float arcStreaks = 0.5 + 0.5 * sin(haloNorm * 22.0 + arcTurb * 4.5 - uTime * 0.8);
        float arcFilament = mix(0.55, 0.35 + 0.85 * (arcTurb * 0.6 + arcStreaks * 0.4), uQuality);

        // 多普勒红蓝移（根据横坐标 x / r 与边缘俯仰角连续调制，与主盘左右严格对齐）
        float approachCos = clamp(-x / max(r, 1e-4), -1.0, 1.0) * mix(0.35, 1.0, vEdgeOn);
        float beta = 0.50;
        float gammaInv = sqrt(max(0.1, 1.0 - beta * beta));
        float dopplerD = gammaInv / max(0.25, 1.0 - beta * approachCos);
        float beaming = safePow(clamp(dopplerD, 0.38, 2.3), 2.15);

        vec3 colRed = vec3(0.62, 0.15, 0.04);
        vec3 colWarm = vec3(1.0, 0.58, 0.22);
        vec3 colBlueWhite = vec3(0.88, 0.95, 1.0);
        float shiftU = clamp((dopplerD - 0.58) / 1.05, 0.0, 1.0);
        vec3 arcCol = mix(colRed, colWarm, smoothstep(0.0, 0.52, shiftU));
        arcCol = mix(arcCol, colBlueWhite, smoothstep(0.50, 1.0, shiftU));

        vec3 photonCol = mix(vec3(1.0, 0.78, 0.48), vec3(0.92, 0.97, 1.0), shiftU);

        vec3 lensEmission = arcCol * haloStrength * arcFilament * beaming * 1.15;
        vec3 photonEmission = photonCol * photonRing * (0.95 + 0.45 * beaming) * 1.55;
        vec3 totalCol = (lensEmission + photonEmission) * horizonClip;

        float alpha = clamp((haloStrength * arcFilament * 0.72 + photonRing * 0.92) * horizonClip, 0.0, 0.98);
        if (alpha < 0.004) {
          discard;
        }
        gl_FragColor = vec4(totalCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const lensingMesh = new THREE.Mesh(lensingGeo, lensingMat);
  lensingMesh.name = 'GravitationalLensingHalo';
  lensingMesh.frustumCulled = false;
  lensingMesh.renderOrder = 4;
  group.add(lensingMesh);

  let clock = 0;

  function update(dt, ctx) {
    clock = advanceClock(clock, dt, ctx);
    diskMat.uniforms.uTime.value = clock;
    lensingMat.uniforms.uTime.value = clock;

    if (ctx) {
      if (ctx.quality !== undefined) {
        const q = resolveQualityFactor(ctx.quality);
        diskMat.uniforms.uQuality.value = q;
        lensingMat.uniforms.uQuality.value = q;
      }
      if (typeof ctx.targetRadius === 'number' && Number.isFinite(ctx.targetRadius) && ctx.targetRadius > 0) {
        group.scale.setScalar(ctx.targetRadius / baseRadius);
      }
    }

    // 同步世界空间黑洞中心与吸积盘法线（0 每帧 GC）
    group.updateMatrixWorld(true);
    _tmpCenter.setFromMatrixPosition(group.matrixWorld);
    lensingMat.uniforms.uBlackHoleCenter.value.copy(_tmpCenter);

    _tmpNormal.set(0, 1, 0);
    tiltGroup.getWorldQuaternion(_tmpQuat);
    _tmpNormal.applyQuaternion(_tmpQuat).normalize();
    lensingMat.uniforms.uDiskNormalW.value.copy(_tmpNormal);
  }

  function dispose() {
    disposeObjectTree(group);
  }

  return { group, update, dispose };
}
