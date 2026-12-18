/**
 * 弧光生态花园星（dyson-garden · ELYSANTHEM 戴森阵列温润恒温生态圈行星）原生 07+09 真身球体模块（1.5K 刀锋精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片 + 局部包围盒极速泼溅烘焙 `1536×768` 16-bit 全向精雕图：
 *   精准 56% 翡翠植被红边大陆与青碧浅海珊瑚陆架、16 条陡峭造山山脉脊脉与锯齿峡湾海岸、800 座古撞击湖盆；
 * - 片元端：海洋水镜太阳耀斑 vs 陆地 16-bit 中心差分山脉微法线 + 3D `(37,17)` 森林/岩脊微颗粒法线 +
 *   8 步山脉自阴影 + 随 `uWeatherTime` 飘移的气旋云系及偏移云影 + 人工极光环与 ACES 压深夜面。
 */

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-garden';
const ROUTE_ID = 'atlas-orbit:dyson-garden';

const ATLAS_W = 1536;
const ATLAS_H = 768;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xd7506a) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xd7506a);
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
  const rand = createRng(0x6a4de9);
  const TAU = Math.PI * 2;

  // 16 条大陆板块隆起造山脉脊（锐利雪顶与河谷切割）
  const mountainSegs = [];
  for (let i = 0; i < 16; i += 1) {
    const z = (rand() - 0.5) * 1.4;
    const rxy = Math.sqrt(Math.max(0.05, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.42;
    const halfW = 0.012 + rand() * 0.010;
    const ampH = 0.095 + rand() * 0.045;
    const waveAmp = 0.032 + rand() * 0.035;
    const freq = 4.0 + rand() * 7.0;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = 0.55 + rand() * 0.60;
    const steps = 32;
    let prevX = 0;
    let prevY = 0;
    let prevZ = 0;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const a = arcCenter + (t * 2 - 1) * arcHalf;
      const lat = offset + Math.sin(a * freq + phase) * waveAmp;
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
        mountainSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          ampH: ampH * (0.35 + 0.65 * taper),
          latM: Math.asin(clamp(my, -1, 1)),
          lonM: Math.atan2(mz, mx),
          radMargin: halfW * 3.5 + 0.045,
        });
      }
      prevX = ux;
      prevY = uy;
      prevZ = uz;
    }
  }

  // 800 座古撞击湖盆与海湾弧
  const basins = [];
  for (let i = 0; i < 800; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    const r = u < 0.06 ? 0.024 + rand() * 0.020 : u < 0.30 ? 0.010 + rand() * 0.010 : 0.005 + rand() * 0.005;
    const maxAng = r * 1.75;
    basins.push({
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
    });
  }

  cachedBakeScene = { bytes, mountainSegs, basins };
  return cachedBakeScene;
}

function splatMountainToChunk(seg, chunkH, chunkMoisture, chunkFold, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { ax, ay, az, bx, by, bz, halfW, ampH, latM, lonM, radMargin } = seg;
  const py0 = Math.max(yStart, Math.floor(((latM - radMargin) / Math.PI + 0.5) * height));
  const py1 = Math.min(yEnd - 1, Math.ceil(((latM + radMargin) / Math.PI + 0.5) * height));
  if (py0 > py1) return;

  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const segLen2 = Math.max(1e-8, dx * dx + dy * dy + dz * dz);
  const maxR = halfW * 3.5;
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

      const idx = rowOff + px;
      // 只有陆地上或陆架处拔地而起成为岛弧山脉
      if (chunkH[idx] < -0.015) continue;
      const u = dist * invW;
      const crest = Math.exp(-u * 1.4) * (0.65 + 0.35 * chunkFold[idx]);
      chunkH[idx] += ampH * crest;
      chunkMoisture[idx] += crest * 0.25;
    }
  }
}

function splatBasinToChunk(cr, chunkH, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC } = cr;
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
      if (d < 1.55) {
        const bowl = Math.exp(-d * d * 3.8);
        const rimU = (d - 0.92) / 0.14;
        const rim = Math.exp(-rimU * rimU);
        const idx = rowOff + px;
        if (chunkH[idx] > -0.01) {
          chunkH[idx] += r * (0.36 * rim - 0.72 * bowl);
        }
      }
    }
  }
}

function bakeGardenRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, mountainSegs, basins } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkMoisture = new Float32Array(total);
  const chunkFold = new Float32Array(total);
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

      // 56% 丰饶生态大陆板块（0.0 = 海平面基准）
      const cont = n3Cpu(bytes, x * 2.4 + 2.2, y * 2.4 + 5.1, z * 2.4 + 1.4);
      const coast = n3Cpu(bytes, x * 7.8 + cont * 1.4, y * 7.8 + 3.2, z * 7.8 + 6.4);
      const ridge = n3Cpu(bytes, x * 24.0 + coast * 1.3, y * 24.0 + 7.1, z * 24.0 + 2.9);

      const fold = 1 - Math.abs(2 * ridge - 1);
      // seaLevel = 0.44 约占 56% 陆地比例
      const elevRaw = cont * 0.65 + coast * 0.25 + ridge * 0.10 - 0.44;
      const elev = elevRaw > 0
        ? elevRaw * 0.34 + fold * 0.022
        : elevRaw * 0.18;

      const moisture = clamp(0.55 * coast + 0.30 * (1 - Math.abs(y) * 0.4) + 0.15 * (1 - cont), 0, 1);
      const idx = rowOff + px;
      chunkH[idx] = elev;
      chunkMoisture[idx] = moisture;
      chunkFold[idx] = fold;
    }
  }

  for (let i = 0; i < mountainSegs.length; i += 1) {
    splatMountainToChunk(mountainSegs[i], chunkH, chunkMoisture, chunkFold, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < basins.length; i += 1) {
    splatBasinToChunk(basins[i], chunkH, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const h = chunkH[k];
      const hNorm = clamp((h + 0.12) / 0.34, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const landMask = smoothstep(-0.002, 0.008, h);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkMoisture[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(landMask * 255);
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
          bakeGardenRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
 * 判断当前 07/09 目标是否为 ELYSANTHEM 弧光生态花园星（dyson-garden）。
 */
export function isDysonGardenOrbit(target, state) {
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
  return q * 0.34 - 0.12;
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

  vec3 deepOcean = srgbToLin(vec3(0.012, 0.075, 0.165));
  vec3 midOcean = srgbToLin(vec3(0.025, 0.220, 0.340));
  vec3 shallowShelf = srgbToLin(vec3(0.110, 0.540, 0.575));
  vec3 lushForest = srgbToLin(vec3(0.075, 0.340, 0.195));
  vec3 emeraldPlain = srgbToLin(vec3(0.185, 0.485, 0.315));
  vec3 goldenRidge = srgbToLin(vec3(0.455, 0.365, 0.225));
  vec3 polarIce = srgbToLin(vec3(0.840, 0.930, 0.960));
  vec3 sunLight = srgbToLin(vec3(1.06, 0.99, 0.88));
  vec3 nightAmbient = srgbToLin(vec3(0.010, 0.025, 0.052));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 3.0 + 1.1);
    float land = smoothstep(0.44, 0.52, c1);
    vec3 albedo = mix(midOcean, emeraldPlain, land);
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 col = albedo * (sunLight * spow(incidence, 0.86) + nightAmbient * 1.4);
    col += srgbToLin(vec3(0.32, 0.72, 0.92)) * spow(1.0 - viewZ, 4.0) * (0.04 + 0.38 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float moisture = texel.b;
  float landMask = texel.a;

  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0022, 0.0052, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 陆地用陡峭山脉法线 + 森林岩石微颗粒，海洋保持平滑水镜微浪法线
  float m0 = n3(p * 74.0);
  float m1 = (n3((p + t1 * 0.004) * 74.0) - m0) * 0.022;
  float m2 = (n3((p + t2 * 0.004) * 74.0) - m0) * 0.022;
  float f0 = n3(p * 195.0);
  float f1 = (n3((p + t1 * 0.002) * 195.0) - f0) * 0.011;
  float f2 = (n3((p + t2 * 0.002) * 195.0) - f0) * 0.011;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.4), vec3(2.4));
  vec3 microSlope = (t1 * (m1 + f1) + t2 * (m2 + f2)) * 18.0;
  vec3 landNormal = normalize(N - (macroSlope * mix(2.8, 1.0, polarMix) + microSlope));
  vec3 seaNormal = normalize(N - (t1 * m1 + t2 * m2) * 2.2);
  vec3 nDetail = normalize(mix(seaNormal, landNormal, landMask));

  float ao = mix(1.0, clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 14.0), 0.38, 1.0), landMask);

  // 8 步山脉晨昏线自阴影
  float castShade = 1.0;
  if (landMask > 0.1 && mu > -0.14 && mu < 0.62) {
    float march = 0.0024;
    for (int i = 0; i < 8; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.40 - hRay + 0.00025;
      castShade = min(castShade, smoothstep(-0.0042, 0.0010, gap));
      march *= 1.44;
    }
    castShade = mix(1.0, mix(0.12, 1.0, castShade), landMask);
  }

  // 海水深度阶跃 & 陆地生态生物群落 + 冰盖
  float shelfFactor = smoothstep(-0.06, -0.001, hC);
  vec3 oceanCol = mix(deepOcean, midOcean, smoothstep(-0.09, -0.025, hC));
  oceanCol = mix(oceanCol, shallowShelf, shelfFactor * 0.85);

  float grit = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.08;
  vec3 landCol = mix(lushForest, emeraldPlain, sat(moisture + grit));
  float ridgePeak = smoothstep(0.045, 0.125, hC);
  landCol = mix(landCol, goldenRidge, ridgePeak * 0.72);
  float snowCap = smoothstep(0.70, 0.86, abs(p.y) + (m0 - 0.5) * 0.14) + smoothstep(0.115, 0.17, hC);
  landCol = mix(landCol, polarIce, sat(snowCap));

  vec3 albedo = mix(oceanCol, landCol, landMask);

  // 随 uWeatherTime 舒缓流动的气旋云系与地面云影
  vec3 drift = vec3(uWeatherTime * 0.011, 0.0, -uWeatherTime * 0.008);
  vec3 cPos = p * vec3(3.4, 5.2, 3.4) + drift;
  float swirl = n3(cPos * 2.1);
  float cDense = 0.58 * n3(cPos * 3.8 + swirl * 1.4) + 0.42 * n3(cPos * 10.5 - swirl);
  float cloudMask = smoothstep(0.50, 0.80, cDense) * 0.68;

  vec3 cPosS = normalize(p + sun * 0.007) * vec3(3.4, 5.2, 3.4) + drift;
  float swirlS = n3(cPosS * 2.1);
  float cDenseS = 0.58 * n3(cPosS * 3.8 + swirlS * 1.4) + 0.42 * n3(cPosS * 10.5 - swirlS);
  float cloudShadow = 1.0 - smoothstep(0.52, 0.82, cDenseS) * 0.36;

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.84) * castShade * cloudShadow * smoothstep(-0.07, 0.09, mu);

  // ACES 压深夜面基光（0.016）
  vec3 col = albedo * (sunLight * spow(incidence, 0.85) + nightAmbient * (1.2 + 0.6 * sat(mu + 0.35))) * ao;

  // 海洋水镜太阳高光耀斑
  vec3 H = normalize(sun + toEye);
  float oceanGlint = spow(sat(dot(seaNormal, H)), 96.0) * (1.0 - landMask) * cloudShadow * smoothstep(-0.04, 0.12, mu);
  col += sunLight * oceanGlint * 0.65;

  // 云层着色与混入
  vec3 cloudCol = mix(srgbToLin(vec3(0.03, 0.06, 0.11)), srgbToLin(vec3(1.0, 0.96, 0.88)), smoothstep(-0.10, 0.34, mu));
  col = mix(col, cloudCol, cloudMask);

  // 极区人工弧光极光环（青碧与品红细丝光帘，主要在夜侧/晨昏现身）
  float aurLat = exp(-spow((abs(p.y) - 0.78) * 14.0, 2.0));
  float curtain = smoothstep(0.45, 0.88, n3(p * 18.0 + vec3(uWeatherTime * 0.04, 0.0, uWeatherTime * 0.03)));
  float nightMask = smoothstep(0.18, -0.25, mu);
  vec3 auroraTint = mix(srgbToLin(vec3(0.12, 0.92, 0.72)), srgbToLin(vec3(0.68, 0.32, 0.88)), n3(p * 9.0));
  col += auroraTint * aurLat * curtain * nightMask * 0.42;

  // 清澈天青氮氧瑞利边缘
  float rimF = spow(1.0 - viewZ, 4.0);
  col += srgbToLin(vec3(0.32, 0.74, 0.94)) * rimF * (0.04 + 0.42 * sat(mu + 0.28));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建弧光生态花园星 (dyson-garden) 原生 07/09 两级 LOD 精雕真身球体 */
export function createDysonGardenOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonGardenOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'dyson-garden-native-globe';
  mesh.userData = {
    dysonGardenNativeOrbit: true,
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
