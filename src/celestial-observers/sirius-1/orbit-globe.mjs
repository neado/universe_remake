/**
 * Sirius I（sirius-1 · 天狼星 A/B 双星系虚构碳晶岩星）原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片 + 局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 全向精雕图：
 *   深石墨暗色碳质盆地 vs 角状阶梯隆起的冷银蓝碳化硅（#c2d2e8）晶体高原板块、
 *   28 条板块撕裂锐利断层与渗流金属钠蒸气裂隙、1800 座棱角碎裂陨坑；
 * - 片元端：16-bit 中心差分板块断崖法线 + 3D 连续 `(37,17)` 晶面微法线扰动 + 10 步光线步进自阴影 +
 *   589 nm 金橙钠双线裂隙自发光（随 uWeatherTime 呼吸）+ 天狼星 A 蓝白高光与 ACES 压深暗部。
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-1';
const ROUTE_ID = 'atlas-orbit:sirius-1';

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

function createRng(seed = 0x51a105) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x51a105);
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

function makeBasis(nx, ny, nz) {
  const len = Math.hypot(nx, ny, nz) || 1;
  const ux = nx / len;
  const uy = ny / len;
  const uz = nz / len;
  const refX = Math.abs(uy) > 0.85 ? 1 : 0;
  const refY = Math.abs(uy) > 0.85 ? 0 : 1;
  let tx = refY * uz;
  let ty = -refX * uz;
  let tz = refX * uy - refY * ux;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  const bx = uy * tz - uz * ty;
  const by = uz * tx - ux * tz;
  const bz = ux * ty - uy * tx;
  return [ux, uy, uz, tx, ty, tz, bx, by, bz];
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0x51a999);
  const TAU = Math.PI * 2;

  // 28 条碳晶板块撕裂深断层与炽热金属钠蒸气渗出裂隙（离散胶囊弧段）
  const riftSegs = [];
  for (let i = 0; i < 28; i += 1) {
    const z = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.52;
    const isMajor = i < 8;
    const halfW = isMajor ? 0.0046 + rand() * 0.0036 : 0.0025 + rand() * 0.0025;
    const depth = isMajor ? 0.095 + rand() * 0.045 : 0.048 + rand() * 0.032;
    const amp = 0.020 + rand() * 0.026;
    const freq = 5.5 + rand() * 9.5;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = isMajor ? 0.78 + rand() * 0.65 : 0.42 + rand() * 0.55;
    const glowWeight = isMajor ? 0.95 : rand() < 0.6 ? 0.62 : 0.15;
    const steps = 36;
    let prevX = 0;
    let prevY = 0;
    let prevZ = 0;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const a = arcCenter + (t * 2 - 1) * arcHalf;
      const lat = offset + Math.sin(a * freq + phase) * amp;
      const cosL = Math.sqrt(Math.max(0.01, 1 - lat * lat));
      const cA = Math.cos(a);
      const sA = Math.sin(a);
      const px = bs[0] * lat + cosL * (bs[3] * cA + bs[6] * sA);
      const py = bs[1] * lat + cosL * (bs[4] * cA + bs[7] * sA);
      const pz = bs[2] * lat + cosL * (bs[5] * cA + bs[8] * sA);
      const pLen = Math.hypot(px, py, pz) || 1;
      const ux = px / pLen;
      const uy = py / pLen;
      const uz = pz / pLen;
      if (s > 0) {
        const taper = Math.sin(t * Math.PI);
        const mx = (prevX + ux) * 0.5;
        const my = (prevY + uy) * 0.5;
        const mz = (prevZ + uz) * 0.5;
        riftSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          depth: depth * (0.35 + 0.65 * taper),
          glowWeight: glowWeight * (0.45 + 0.55 * taper),
          latM: Math.asin(clamp(my, -1, 1)),
          lonM: Math.atan2(mz, mx),
          radMargin: halfW * 3.8 + 0.045,
        });
      }
      prevX = ux;
      prevY = uy;
      prevZ = uz;
    }
  }

  // 1800 座棱角碎裂碳晶微陨坑
  const craters = [];
  for (let i = 0; i < 1800; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    const r = u < 0.045 ? 0.022 + rand() * 0.018 : u < 0.24 ? 0.009 + rand() * 0.009 : 0.0040 + rand() * 0.0044;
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

  cachedBakeScene = { bytes, riftSegs, craters };
  return cachedBakeScene;
}

function splatSodiumRift(seg, chunkH, chunkPlate, chunkSodium, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { ax, ay, az, bx, by, bz, halfW, depth, glowWeight, latM, lonM, radMargin } = seg;
  const py0 = Math.max(yStart, Math.floor(((latM - radMargin) / Math.PI + 0.5) * height));
  const py1 = Math.min(yEnd - 1, Math.ceil(((latM + radMargin) / Math.PI + 0.5) * height));
  if (py0 > py1) return;

  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const segLen2 = Math.max(1e-8, dx * dx + dy * dy + dz * dz);
  const maxR = halfW * 3.8;
  const invW = 1 / halfW;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.14 || Math.sin(radMargin) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(radMargin) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonM - dLon) / TAU) * width);
      px1 = Math.ceil(((lonM + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / segLen2, 0, 1);
      const dist = Math.hypot(x - (ax + dx * t), y - (ay + dy * t), z - (az + dz * t));
      if (dist > maxR) continue;

      const uCut = dist * invW;
      const cut = Math.exp(-uCut * uCut * 1.9);
      const uSh = (uCut - 1.75) / 1.05;
      const scarp = Math.exp(-uSh * uSh);
      const idx = rowOff + px;
      chunkH[idx] += scarp * depth * 0.44 - cut * depth;
      chunkPlate[idx] += scarp * 0.25 - cut * 0.55;
      const sodium = cut * glowWeight;
      if (sodium > chunkSodium[idx]) chunkSodium[idx] = sodium;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkPlate, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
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
        const rimU = (d - 0.92) / 0.12;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const idx = rowOff + px;
        chunkH[idx] += r * (0.48 * rim - 0.94 * bowl);
        chunkPlate[idx] += rim * 0.30 - bowl * 0.18;
      }
    }
  }
}

function bakeSirius1Rows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, riftSegs, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkPlate = new Float32Array(total);
  const chunkSodium = new Float32Array(total);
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

      const nBasin = n3Cpu(bytes, x * 3.4 + 1.1, y * 3.4 + 4.3, z * 3.4 + 2.7);
      const nPlate = n3Cpu(bytes, x * 10.5 + nBasin * 1.4, y * 10.5 + 2.2, z * 10.5 + 6.1);
      const nCrystal = n3Cpu(bytes, x * 34.0 + nPlate * 1.1, y * 34.0 + 7.4, z * 34.0 + 3.9);

      // 角状阶梯隆起：碳化硅高原 vs 深石墨盆地
      const plateauStep = smoothstep(0.42, 0.56, nBasin * 0.7 + nPlate * 0.3);
      const terrace = Math.round((nBasin * 0.6 + nPlate * 0.4) * 5.0) / 5.0;
      const angularFacet = 1 - Math.abs(2 * nCrystal - 1);

      const h =
        plateauStep * 0.058 +
        (terrace - nBasin) * 0.025 +
        (nPlate - 0.5) * 0.024 +
        (angularFacet - 0.5) * 0.015;

      const idx = rowOff + px;
      chunkH[idx] = h;
      chunkPlate[idx] = clamp(0.14 + 0.62 * plateauStep + 0.24 * angularFacet, 0, 1);
      chunkSodium[idx] = 0;
    }
  }

  for (let i = 0; i < riftSegs.length; i += 1) {
    splatSodiumRift(riftSegs[i], chunkH, chunkPlate, chunkSodium, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkPlate, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.14) / 0.30, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkPlate[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkSodium[k], 0, 1) * 255);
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
          bakeSirius1Rows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
 * 判断当前 07/09 目标是否为天狼星 A/B 双星系碳晶岩星 Sirius I（sirius-1）。
 */
export function isSirius1Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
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
uniform float uWeatherTime;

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
  return q * 0.30 - 0.14;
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

  vec3 graphiteDark = srgbToLin(vec3(0.085, 0.10, 0.14));
  vec3 sicSilverBlue = srgbToLin(vec3(0.76, 0.83, 0.91));
  vec3 siriusLight = srgbToLin(vec3(0.92, 1.00, 1.16));
  vec3 sodiumGlow = srgbToLin(vec3(1.0, 0.68, 0.24));
  vec3 sodiumCore = srgbToLin(vec3(1.0, 0.84, 0.48));

  if (uHasAtlas < 0.5) {
    float plate = smoothstep(0.35, 0.65, n3(p * 4.5 + 1.4));
    vec3 albedo = mix(graphiteDark, sicSilverBlue, plate);
    float incidence = max(0.0, mu) * smoothstep(-0.07, 0.09, mu);
    vec3 col = albedo * (siriusLight * spow(incidence, 0.84) + srgbToLin(vec3(0.03, 0.05, 0.10)) * 0.022);
    col += srgbToLin(vec3(0.95, 0.42, 0.14)) * spow(1.0 - viewZ, 4.0) * (0.04 + 0.35 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float crystalPlate = texel.b;
  float sodiumMask = texel.a;

  // 球面切平面 16-bit 中心差分板块断崖法线（对齐 2048×1024 像素，极区无接缝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0018, 0.0044, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 叠加片元级 3D 连续碳化硅晶面微棱角法线扰动
  float m0 = n3(p * 76.0);
  float m1 = (n3((p + t1 * 0.004) * 76.0) - m0) * 0.024;
  float m2 = (n3((p + t2 * 0.004) * 76.0) - m0) * 0.024;
  float f0 = n3(p * 200.0);
  float f1 = (n3((p + t1 * 0.002) * 200.0) - f0) * 0.012;
  float f2 = (n3((p + t2 * 0.002) * 200.0) - f0) * 0.012;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.6), vec3(2.6));
  vec3 microSlope = (t1 * (m1 + f1) + t2 * (m2 + f2)) * 22.0;
  vec3 nDetail = normalize(N - (macroSlope * mix(3.4, 1.15, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 18.0), 0.34, 1.0);
  ao *= mix(1.0, 0.54, sodiumMask);

  // 10 步高反差光线步进自阴影
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float march = 0.0022;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.40 - hRay + 0.00022;
      castShade = min(castShade, smoothstep(-0.0040, 0.0008, gap));
      march *= 1.40;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  float crystalGrain = (m0 - 0.5) * 0.16 + (f0 - 0.5) * 0.10;
  float plateTone = sat(crystalPlate + crystalGrain);
  vec3 albedo = mix(graphiteDark, sicSilverBlue, smoothstep(0.14, 0.86, plateTone));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.88) * castShade * smoothstep(-0.07, 0.09, mu);

  // ACES 压深碳质夜面环境光（0.016–0.025）
  vec3 ambientCol = srgbToLin(vec3(0.045, 0.075, 0.135)) * (0.016 + 0.012 * sat(mu + 0.35));
  vec3 col = albedo * (siriusLight * spow(incidence, 0.85) + ambientCol) * ao;

  // 碳化硅晶面强镜面高光闪耀
  float spec = sat(dot(nDetail, normalize(sun + toEye)));
  float sicGlint = spow(spec, 56.0) * smoothstep(0.32, 0.88, crystalPlate) * castShade * smoothstep(-0.05, 0.10, mu);
  col += siriusLight * sicGlint * 0.55;

  // 沿断层渗出的 640°C 炽热金属钠蒸气 589 nm 金橙自发光脉动
  float pulse = 0.82 + 0.18 * sin(uWeatherTime * 1.45 + n3(p * 14.0) * 6.28);
  float sodiumBand = smoothstep(0.12, 0.88, sodiumMask) * pulse;
  col += mix(sodiumGlow, sodiumCore, sat(sodiumBand * 1.3)) * sodiumBand * 1.25;

  // 稀薄钠蒸气与天狼星 A 混合临边散射光晕
  float fresnel = spow(1.0 - viewZ, 4.0);
  vec3 haloCol = mix(srgbToLin(vec3(0.66, 0.84, 1.04)), srgbToLin(vec3(0.95, 0.50, 0.16)), 0.38 * sat(sodiumMask * 2.0 + 0.3));
  col += haloCol * fresnel * (0.04 + 0.38 * sat(mu + 0.25));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建天狼星 I 碳晶岩星 (sirius-1) 原生 07/09 两级 LOD 精雕真身球体 */
export function createSirius1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSirius1OrbitGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 0]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sirius-1-native-globe';
  mesh.userData = {
    sirius1NativeOrbit: true,
    nativeTrueFormGlobe: true,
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
