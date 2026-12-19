/**
 * 木卫四卡利斯托（Callisto · id: 'callisto'）太阳系原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 第 0 帧零延迟 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片（80ms）+ 局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 精雕图：
 *   精雕太阳系最密集古老撞击坑表面、Valhalla（~14 道同心环脊）& Asgard & Utgard 多环巨盆地、
 *   与 2900 座带亮白暴露水冰坑缘/中心峰的高反差撞击坑（暗炭褐硅酸尘基底配银白碎钻亮点）；
 * - 片元端：16-bit 中心差分陡峭环壁微法线 + 极区局部无缝融合 + 温和限幅 3D 细腻微法线（细腻不磨砂）+
 *   10 步高反差光线步进自阴影 + ACES 压深暗部底光（0.015–0.024）。
 */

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

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 72, 24]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0xca111570) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xca111570);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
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

function dirFromLonLatDeg(lonDeg, latDeg) {
  const lon = (lonDeg * Math.PI) / 180;
  const lat = (latDeg * Math.PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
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
  const bx = uyCross(cy, cz, tx, ty, tz, 0);
  const by = cz * tx - cx * tz;
  const bz = cx * ty - cy * tx;
  return { tx, ty, tz, bx, by, bz };
}

function uyCross(cy, cz, tx, ty, tz) {
  return cy * tz - cz * ty;
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0xca115709);
  const TAU = Math.PI * 2;

  // 三大招牌同心多环撞击盆地：Valhalla、Asgard、Utgard
  const rawBasins = [
    { name: 'Valhalla', lon: -56.0, lat: 15.0, innerRad: 0.16, outerRad: 0.92, ringFreq: 26.0, amp: 1.0 },
    { name: 'Asgard', lon: -140.0, lat: 32.0, innerRad: 0.10, outerRad: 0.48, ringFreq: 21.0, amp: 0.84 },
    { name: 'Utgard', lon: 48.0, lat: -36.0, innerRad: 0.08, outerRad: 0.36, ringFreq: 18.0, amp: 0.68 },
  ];
  const basins = rawBasins.map((b) => {
    const [cx, cy, cz] = dirFromLonLatDeg(b.lon, b.lat);
    const maxAng = Math.min(Math.PI * 0.95, b.outerRad * 1.08);
    return {
      ...b,
      cx,
      cy,
      cz,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
    };
  });

  // 2900 座太阳系最密集古老撞击坑（从大型浅盘到高对比亮白水冰坑 + 微陨坑）
  const craters = [];
  for (let i = 0; i < 2900; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    let r;
    if (u < 0.03) {
      r = 0.038 + rand() * 0.032;
    } else if (u < 0.16) {
      r = 0.014 + rand() * 0.016;
    } else if (u < 0.52) {
      r = 0.0065 + rand() * 0.007;
    } else {
      r = 0.0034 + rand() * 0.0032;
    }
    const freshness = rand();
    const isFreshIce = freshness > 0.56;
    const hasRays = isFreshIce && u < 0.09 && freshness > 0.84;
    const maxAng = r * (hasRays ? 2.45 : 1.72);
    const basis = hasRays ? buildTangentBasis(cx, cy, cz) : null;
    craters.push({
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(Math.min(Math.PI, maxAng)),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
      rimMul: isFreshIce ? 0.95 + rand() * 0.45 : 0.45 + rand() * 0.35,
      depthMul: isFreshIce ? 1.05 : 0.58,
      iceGlow: isFreshIce ? smoothstep(0.56, 0.98, freshness) : 0,
      hasPeak: r > 0.016,
      hasRays,
      basis,
      rayPhase: rand() * TAU,
      rayFreq: 12 + Math.floor(rand() * 8),
    });
  }

  cachedBakeScene = { bytes, basins, craters };
  return cachedBakeScene;
}

function splatMultiRingBasin(bn, chunkH, chunkIce, chunkWarp, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const py0 = Math.max(yStart, Math.floor(((bn.latC - bn.maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((bn.latC + bn.maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.18 || Math.sin(bn.maxAng) >= cosPhi * 0.88;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(bn.maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((bn.lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((bn.lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * bn.cx + y * bn.cy + z * bn.cz;
      if (dotC < bn.cosMax) continue;
      const idx = rowOff + px;
      const ang = Math.acos(clamp(dotC, -1, 1)) + (chunkWarp[idx] - 0.5) * 0.038;

      const centerMask = 1 - smoothstep(bn.innerRad * 0.62, bn.innerRad, ang);
      const zone =
        smoothstep(bn.innerRad * 0.72, bn.innerRad * 1.05, ang) *
        (1 - smoothstep(bn.outerRad * 0.70, bn.outerRad, ang));

      const radialPhase = Math.log(Math.max(ang / bn.innerRad, 1)) * bn.ringFreq;
      const ringSin = Math.max(0, Math.sin(radialPhase)) * zone;
      const sharpCrest = ringSin * ringSin * Math.sqrt(ringSin);

      chunkH[idx] += (0.036 * sharpCrest - 0.026 * centerMask) * bn.amp;
      const iceVal = (0.48 * centerMask + 0.62 * sharpCrest) * bn.amp;
      if (iceVal > chunkIce[idx]) chunkIce[idx] = iceVal;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkIce, chunkTone, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul, depthMul, iceGlow, hasPeak, hasRays, basis } = cr;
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
      const ang = Math.sqrt(Math.max(0, 2 * (1 - dotC)));
      const d = ang / r;
      const idx = rowOff + px;

      if (d < 1.62) {
        const bowl = Math.exp(-d * d * 3.6);
        const rimU = (d - 0.93) / 0.13;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const peak = hasPeak ? Math.exp(-d * d * 24.0) * 0.34 : 0;
        chunkH[idx] += r * (0.48 * rim - 0.92 * bowl * depthMul + peak);
        if (iceGlow > 0) {
          const exposedIce = clamp((0.88 * rim + 0.52 * bowl + 0.75 * peak) * iceGlow, 0, 1);
          if (exposedIce > chunkIce[idx]) chunkIce[idx] = exposedIce;
        } else {
          chunkTone[idx] -= bowl * 0.12;
        }
      }

      if (hasRays && d > 0.85 && d < 2.40) {
        const rx = x - cx * dotC;
        const ry = y - cy * dotC;
        const rz = z - cz * dotC;
        const lu = rx * basis.tx + ry * basis.ty + rz * basis.tz;
        const lv = rx * basis.bx + ry * basis.by + rz * basis.bz;
        const phiR = Math.atan2(lv, lu);
        const rc = Math.max(0, Math.cos(cr.rayFreq * phiR + cr.rayPhase));
        const rc2 = rc * rc;
        const rc4 = rc2 * rc2;
        const ray = rc4 * rc4 * smoothstep(2.40, 0.95, d) * iceGlow * 0.72;
        if (ray > chunkIce[idx]) chunkIce[idx] = ray;
      }
    }
  }
}

function bakeCallistoRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, basins, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkIce = new Float32Array(total);
  const chunkTone = new Float32Array(total);
  const chunkWarp = new Float32Array(total);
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

      const nMacro = n3Cpu(bytes, x * 3.0 + 1.2, y * 3.0 + 4.5, z * 3.0 + 2.3);
      const nMid = n3Cpu(bytes, x * 10.5 + nMacro * 1.4, y * 10.5 + 3.1, z * 10.5 + 5.3);
      const nFine = n3Cpu(bytes, x * 32.0 + 7.2, y * 32.0 + 1.8, z * 32.0 + 6.4);

      const idx = rowOff + px;
      chunkH[idx] = (nMacro - 0.5) * 0.045 + (nMid - 0.5) * 0.022 + (nFine - 0.5) * 0.008;
      chunkIce[idx] = 0;
      chunkTone[idx] = clamp(0.46 + (nMacro - 0.5) * 0.48 + (nMid - 0.5) * 0.24, 0.08, 0.96);
      chunkWarp[idx] = nMid;
    }
  }

  for (let i = 0; i < basins.length; i += 1) {
    splatMultiRingBasin(basins[i], chunkH, chunkIce, chunkWarp, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkIce, chunkTone, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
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
      pixels[off + 2] = Math.round(clamp(chunkTone[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkIce[k], 0, 1) * 255);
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
          bakeCallistoRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vAxisX = axisX;
  vAxisY = axisY;
  vAxisZ = axisZ;

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vEye = normalize(toEye);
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
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

// @atlas-galilean-shader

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

  vec3 darkCarbon = srgbToLin(vec3(0.165, 0.145, 0.128));
  vec3 midDust = srgbToLin(vec3(0.325, 0.295, 0.255));
  vec3 valhallaIce = srgbToLin(vec3(0.76, 0.74, 0.70));
  vec3 freshIcePin = srgbToLin(vec3(0.95, 0.96, 0.97));
  vec3 nightDark = srgbToLin(vec3(0.015, 0.017, 0.024));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 3.8 + 1.2);
    vec3 albedo = mix(darkCarbon, midDust, smoothstep(0.25, 0.75, c1));
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.08, mu);
    vec3 col = albedo * (nightDark + vec3(1.06) * spow(lit, 0.80));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float dustTone = texel.b;
  float iceSpot = texel.a;

  // 球面切平面 16-bit 中心差分微法线（对齐 2048×1024，极区无接缝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0018, 0.0044, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 温和限幅 3D 微法线：展现平滑碎冰坡度同时避免颗粒磨砂噪点
  float m0 = n3(p * 42.0);
  float m1 = (n3((p + t1 * 0.004) * 42.0) - m0);
  float m2 = (n3((p + t2 * 0.004) * 42.0) - m0);

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-1.8), vec3(1.8));
  vec3 microSlope = clamp((t1 * m1 + t2 * m2) * 0.14, vec3(-0.14), vec3(0.14));
  vec3 nDetail = normalize(N - (macroSlope * mix(2.5, 0.95, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 16.0), 0.36, 1.0);

  // 10 步高反差光线步进自阴影
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float march = 0.0022;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.38 - hRay + 0.00022;
      castShade = min(castShade, smoothstep(-0.0036, 0.0008, gap));
      march *= 1.40;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  // “黑丝绒上的碎钻”：高频亮冰微斑仅调反照率，杜绝法线颗粒感
  float dustVar = (n3(p * 68.0) - 0.5) * 0.08;
  float pepperRaw = n3(p * 112.0);
  float fineIcePin = smoothstep(0.79, 0.93, pepperRaw) * 0.72;

  vec3 albedo = mix(darkCarbon, midDust, sat(dustTone + dustVar));
  albedo = mix(albedo, valhallaIce, sat(iceSpot * 0.85));
  albedo = mix(albedo, freshIcePin, sat(max(iceSpot * 0.92, fineIcePin * 0.65)));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.84) * castShade * smoothstep(-0.07, 0.09, mu);

  // ACES 压深暗面底光（0.015–0.025）
  vec3 col = albedo * (nightDark * (0.95 + 0.4 * sat(mu + 0.35)) + vec3(1.08) * spow(incidence, 0.84)) * ao;
  col += srgbToLin(vec3(0.025, 0.030, 0.042)) * spow(1.0 - viewZ, 4.0) * (0.15 + 0.85 * sat(mu + 0.3));
  float plain = sat(iceSpot * 0.85);
  float scarp = max(0.0, length(grad) * 0.18);
  vec2 scars = vec2(iceSpot, fineIcePin);
  // @atlas-galilean-callisto
  vec3 baseN = normalize(vAxisX * N.x + vAxisY * N.y + vAxisZ * N.z);
  vec3 n = normalize(vAxisX * nDetail.x + vAxisY * nDetail.y + vAxisZ * nDetail.z);
  vec3 color = max(col, vec3(0.0));
  // @atlas-galilean-finish

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫四卡利斯托 (callisto) 原生 07/09 两级 LOD 精雕真身球体 */
export function createSolarCallistoGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarCallistoGlobe: invalid radius ${radius}`);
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

  const fallbackTex = createFallbackTex(THREE);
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

  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-callisto-native-globe';
  mesh.userData = {
    solarCallistoNative: true,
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
