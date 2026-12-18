/**
 * Aurelia（edmunds-i · 埃德蒙兹暖岩星虚构卫星）原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片 + 局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 全向精雕图：
 *   移植原装 `edmunds-i/index.js` 9 座多瓣花边唇缘主坑（含 r=0.39 主坑中央高耸复峰）+
 *   2600 座高频微陨坑 + 撞击放射纹与山脊断崖；
 * - 片元端：16-bit 中心差分微法线 + 极区防拉丝融合 + 3D 连续 `(37,17)` 月尘砂砾微法线扰动 +
 *   10 步高反差光线步进自阴影（低太阳冷蓝坑底影色，忠实继承 index.js）+ ACES 压深暗部。
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-edmunds';
const BODY_ID = 'edmunds-i';
const ROUTE_ID = 'atlas-orbit:edmunds-i';

const ATLAS_W = 2048;
const ATLAS_H = 1024;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xa04e1a) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xa04e1a);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const sx = (i + 37) & 255;
    const sy = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (sx + 256 * sy)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function n3Cpu(bytes, px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let fx = px - ix;
  let fy = py - iy;
  let fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);

  const bx = (ix + iz * 37) & 255;
  const by = (iy + iz * 17) & 255;
  const bx1 = (bx + 1) & 255;
  const by1 = (by + 1) & 255;

  const idx00 = (by * 256 + bx) << 2;
  const idx10 = (by * 256 + bx1) << 2;
  const idx01 = (by1 * 256 + bx) << 2;
  const idx11 = (by1 * 256 + bx1) << 2;

  const inv = 1 / 255;
  const r0 = bytes[idx00] + (bytes[idx10] - bytes[idx00]) * fx;
  const r1 = bytes[idx01] + (bytes[idx11] - bytes[idx01]) * fx;
  const chR = (r0 + (r1 - r0) * fy) * inv;

  const g0 = bytes[idx00 + 1] + (bytes[idx10 + 1] - bytes[idx00 + 1]) * fx;
  const g1 = bytes[idx01 + 1] + (bytes[idx11 + 1] - bytes[idx01 + 1]) * fx;
  const chG = (g0 + (g1 - g0) * fy) * inv;

  return chR + (chG - chR) * fz;
}

function buildTangentBasis(cx, cy, cz) {
  const refX = Math.abs(cy) > 0.85 ? 1 : 0;
  const refY = Math.abs(cy) > 0.85 ? 0 : 1;
  let tx = refY * cz;
  let ty = -refX * cz;
  let tz = refX * cy - refY * cx;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  const bx = cy * tz - cz * ty;
  const by = cz * tx - cx * tz;
  const bz = cx * ty - cy * tx;
  return { tx, ty, tz, bx, by, bz };
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0x55e21d);
  const TAU = Math.PI * 2;

  // 严格移植自 edmunds-i/index.js L4-8 的 9 座标志性多瓣花边撞击坑（球面展开 + 中央复峰 + 长射线）
  const rawHero = [
    [-0.18, 0.07, 0.39, 0.145, 0.095, 0.1],
    [0.58, -0.26, 0.20, 0.088, 0.062, 1.5],
    [-0.72, -0.43, 0.14, 0.095, 0.044, 3.0],
    [0.45, 0.34, 0.22, 0.102, 0.056, 4.0],
    [-0.62, 0.37, 0.15, 0.056, 0.030, 1.0],
    [0.05, -0.52, 0.16, 0.078, 0.042, 3.5],
    [0.76, 0.48, 0.11, 0.048, 0.024, 2.8],
    [-0.32, -0.58, 0.095, 0.038, 0.028, 5.0],
    [-0.30, 0.52, 0.073, 0.040, 0.018, 2.0],
  ];
  const heroCraters = rawHero.map(([lx, ly, r, depth, rim, phase], idx) => {
    const lon = lx * 1.45;
    const lat = ly * 1.15;
    const cl = Math.cos(lat);
    const cx = cl * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = cl * Math.sin(lon);
    const basis = buildTangentBasis(cx, cy, cz);
    const maxAng = r * (r > 0.25 ? 2.15 : 2.35);
    return {
      cx,
      cy,
      cz,
      ...basis,
      r,
      depth,
      rim,
      phase,
      hasRays: idx < 4,
      rayFreq: 14 + idx * 3,
      maxAng,
      cosMax: Math.cos(Math.min(Math.PI, maxAng)),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
    };
  });

  // 2600 座高频次生与微撞击坑（局部包围盒极速泼溅）
  const craters = [];
  for (let i = 0; i < 2600; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    const r = u < 0.035 ? 0.022 + rand() * 0.022 : u < 0.22 ? 0.009 + rand() * 0.010 : 0.0038 + rand() * 0.0046;
    const maxAng = r * 1.75;
    craters.push({
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
      rimMul: 0.78 + rand() * 0.45,
    });
  }

  cachedBakeScene = { bytes, heroCraters, craters };
  return cachedBakeScene;
}

function splatHeroCrater(hc, chunkH, chunkAlb, chunkRim, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const py0 = Math.max(yStart, Math.floor(((hc.latC - hc.maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((hc.latC + hc.maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.18 || Math.sin(hc.maxAng) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(hc.maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((hc.lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((hc.lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * hc.cx + y * hc.cy + z * hc.cz;
      if (dotC < hc.cosMax) continue;
      const rx = x - hc.cx * dotC;
      const ry = y - hc.cy * dotC;
      const rz = z - hc.cz * dotC;
      const lu = rx * hc.tx + ry * hc.ty + rz * hc.tz;
      const lv = rx * hc.bx + ry * hc.by + rz * hc.bz;
      const ang = Math.sqrt(Math.max(0, 2 * (1 - dotC)));
      const a = Math.atan2(lv, lu);
      // 保留 index.js 多瓣花边轮廓 (5a + 9a 谐波)
      const lobeScale = 1 + 0.048 * Math.cos(5 * a + hc.phase) + 0.032 * Math.cos(9 * a - hc.phase);
      const d = ang / (hc.r * lobeScale);
      const idx = rowOff + px;

      if (d < 1.55) {
        const rimU = (d - 0.94) / 0.14;
        const rimWall = hc.rim * Math.exp(-rimU * rimU);
        const bowl = hc.depth * Math.pow(Math.max(0, 1 - d * d), 1.12);
        const peak = hc.r > 0.25 ? 0.088 * Math.exp(-d * d * 24.0) : 0;
        chunkH[idx] += rimWall - bowl + peak;
        chunkAlb[idx] += rimWall * 2.2 - bowl * 0.45 + peak * 1.4;
        if (rimWall * 6.0 > chunkRim[idx]) chunkRim[idx] = rimWall * 6.0;
      }
      if (hc.hasRays && d > 0.90 && d < 2.25) {
        const rayCos = Math.max(0, Math.cos(hc.rayFreq * a + hc.phase));
        const rc2 = rayCos * rayCos;
        const rc4 = rc2 * rc2;
        const ray = rc4 * rc4 * rc2 * smoothstep(2.25, 0.95, d);
        chunkAlb[idx] += ray * 0.22;
        chunkH[idx] += ray * hc.r * 0.015;
      }
    }
  }
}

function splatCrater(cr, chunkH, chunkAlb, chunkRim, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul } = cr;
  const py0 = Math.max(yStart, Math.floor(((latC - maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((latC + maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.14 || Math.sin(maxAng) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * cx + y * cy + z * cz;
      if (dotC < cosMax) continue;
      const d = Math.sqrt(Math.max(0, 2 * (1 - dotC))) / r;
      if (d < 1.65) {
        const bowl = Math.exp(-d * d * 3.8);
        const rimU = (d - 0.92) / 0.13;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const idx = rowOff + px;
        chunkH[idx] += r * (0.48 * rim - 0.96 * bowl);
        chunkAlb[idx] += rim * 0.24 - bowl * 0.10;
        if (rim * 0.55 > chunkRim[idx]) chunkRim[idx] = rim * 0.55;
      }
    }
  }
}

function bakeAureliaRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, heroCraters, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkAlb = new Float32Array(total);
  const chunkRim = new Float32Array(total);
  const TAU = Math.PI * 2;

  const cosPhiTab = new Float32Array(height);
  const sinPhiTab = new Float32Array(height);
  const cosThetaTab = new Float32Array(width);
  const sinThetaTab = new Float32Array(width);
  for (let py = yStart; py < yEnd; py += 1) {
    const phi = ((py + 0.5) / height - 0.5) * Math.PI;
    cosPhiTab[py] = Math.cos(phi);
    sinPhiTab[py] = Math.sin(phi);
  }
  for (let px = 0; px < width; px += 1) {
    const theta = ((px + 0.5) / width) * TAU;
    cosThetaTab[px] = Math.cos(theta);
    sinThetaTab[px] = Math.sin(theta);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const rowOff = (py - yStart) * width;

    for (let px = 0; px < width; px += 1) {
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const mare = n3Cpu(bytes, x * 2.8 + 1.4, y * 2.8 + 3.2, z * 2.8 + 5.7);
      const ridge = n3Cpu(bytes, x * 9.5 + mare * 1.4, y * 9.5 + 2.1, z * 9.5 + 4.3);
      const grit = n3Cpu(bytes, x * 32.0 + 7.1, y * 32.0 + 1.9, z * 32.0 + 8.2);
      const fold = 1 - Math.abs(2 * grit - 1);

      const idx = rowOff + px;
      chunkH[idx] = (mare - 0.5) * 0.042 + (ridge - 0.5) * 0.022 + (fold - 0.5) * 0.011;
      chunkAlb[idx] = clamp(0.28 + mare * 0.34 + ridge * 0.16 + fold * 0.10, 0.10, 0.92);
      chunkRim[idx] = fold * 0.35;
    }
  }

  for (let i = 0; i < heroCraters.length; i += 1) {
    splatHeroCrater(heroCraters[i], chunkH, chunkAlb, chunkRim, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCrater(craters[i], chunkH, chunkAlb, chunkRim, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.16) / 0.34, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkAlb[k], 0.06, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkRim[k], 0, 1) * 255);
    }
  }
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    const scene = getBakeScene();
    const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
    let row = 0;

    const step = () => {
      try {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        while (row < ATLAS_H) {
          const yEnd = Math.min(ATLAS_H, row + CHUNK_ROWS);
          bakeAureliaRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
          row = yEnd;
          if (row < ATLAS_H) {
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (now - t0 > 80) {
              setTimeout(step, 0);
              return;
            }
          }
        }

        const tex = new THREE.DataTexture(pixels, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        cachedAtlasTex = tex;
        atlasReady = true;
        for (const mat of pendingMaterials) {
          if (mat?.uniforms?.uAtlasTex) {
            mat.uniforms.uAtlasTex.value = tex;
            mat.uniforms.uHasAtlas.value = 1.0;
          }
        }
        pendingMaterials.clear();
      } catch {
        atlasScheduled = false;
      }
    };

    step();
  }, 16);
}

/**
 * 判断当前 07/09 目标是否为埃德蒙兹暖岩星的卫星 Aurelia（edmunds-i）。
 */
export function isAureliaOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格 (37, 17) Z 切片对齐 3D 连续噪声
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), TAU) / TAU;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

float decode16(vec4 texel) {
  float q = (texel.r * 255.0 * 256.0 + texel.g * 255.0) / 65535.0;
  return q * 0.34 - 0.16;
}

float fetchHeight(vec3 p) {
  return decode16(texture2D(uAtlasTex, dirToEquirect(normalize(p))));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  vec3 shadowCold = srgbToLin(vec3(14.0, 18.0, 34.0) / 255.0);
  vec3 regolithBase = srgbToLin(vec3(240.0, 206.0, 166.0) / 255.0);
  vec3 mareDark = srgbToLin(vec3(105.0, 86.0, 74.0) / 255.0);

  if (uHasAtlas < 0.5) {
    float alb = sat(0.45 + 0.30 * (n3(p * 4.5) - 0.5));
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 albedo = mix(mareDark, regolithBase, alb);
    vec3 col = albedo * spow(incidence, 0.85) + shadowCold * (0.018 + 0.016 * sat(mu + 0.4));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float albMap = texel.b;
  float rimRough = texel.a;

  // 球面切平面 16-bit 中心差分微法线（对齐 2048×1024 像素，极区无接缝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0018, 0.0044, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 叠加 3D 连续高频月尘风化砂砾微法线扰动
  float m0 = n3(p * 78.0);
  float m1 = (n3((p + t1 * 0.004) * 78.0) - m0) * 0.022;
  float m2 = (n3((p + t2 * 0.004) * 78.0) - m0) * 0.022;
  float f0 = n3(p * 204.0);
  float f1 = (n3((p + t1 * 0.002) * 204.0) - f0) * 0.011;
  float f2 = (n3((p + t2 * 0.002) * 204.0) - f0) * 0.011;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.6), vec3(2.6));
  vec3 microSlope = (t1 * (m1 + f1) + t2 * (m2 + f2)) * 20.0;
  vec3 nDetail = normalize(N - (macroSlope * mix(3.2, 1.1, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 18.0), 0.36, 1.0);

  // 10 步高反差光线步进自阴影（低太阳突出坑壁斜影与坑底冷蓝阴影偏色）
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.65) {
    float march = 0.0022;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.40 - hRay + 0.00022;
      castShade = min(castShade, smoothstep(-0.0038, 0.0008, gap));
      march *= 1.40;
    }
    castShade = mix(0.07, 1.0, castShade);
  }

  float grit = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.08;
  float tone = sat(albMap + grit + rimRough * 0.16);
  vec3 albedo = mix(mareDark, regolithBase, smoothstep(0.14, 0.86, tone));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * castShade * smoothstep(-0.07, 0.09, mu);

  // ACES 压深夜面与坑内阴影：低环境底光 + 坑底轻微冷蓝调 + 卡冈图雅微弱边缘掠光
  vec3 nightAmbient = shadowCold * (0.016 + 0.014 * sat(mu + 0.35) + (1.0 - castShade) * 0.018);
  vec3 col = albedo * (spow(incidence, 0.86) * 1.05 * ao) + nightAmbient * ao;
  col += srgbToLin(vec3(0.48, 0.38, 0.32)) * spow(1.0 - viewZ, 4.2) * (0.02 + 0.14 * sat(mu + 0.25));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Aurelia (edmunds-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createAureliaOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createAureliaOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes(),
    NOISE_SIZE,
    NOISE_SIZE,
    THREE.RGBAFormat,
  );
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 64]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'edmunds-i-native-globe';
  mesh.userData = {
    aureliaNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    noiseTex.dispose();
    fallbackTex.dispose();
  });

  return mesh;
}
