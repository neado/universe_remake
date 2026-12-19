/**
 * 土卫一米玛斯（Mimas · id: 'mimas'）太阳系原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 第 0 帧零延迟 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片（80ms）+ 局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 精雕图：
 *   精雕招牌巨型「赫歇尔（Herschel）」撞击盆地（+24° lon, +4° lat, r=0.56 rad 占约 1/3 球径，
 *   多阶梯滑坡内壁、高耸锋利中央峰及内部抹平旧坑特征）+ 4 座著名伴生大型冰坑 + 2400 座密集冰质小坑群；
 * - 片元端：16-bit 中心差分陡峭冰壁法线 + 极区局部无缝融合 + 温和限幅 3D 细腻冰砾微法线（细腻不磨砂）+
 *   10 步高反差硬朗光线步进自阴影 + ACES 压深暗面冷银白冰壳反差。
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
  const data = new Uint8Array([128, 0, 140, 20]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0x31345001) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x31345001);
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
  const bx = cy * tz - cz * ty;
  const by = cz * tx - cx * tz;
  const bz = cx * ty - cy * tx;
  return { tx, ty, tz, bx, by, bz };
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0x31345777);
  const TAU = Math.PI * 2;

  // 赫歇尔（Herschel）标志性巨型盆地（占球体约 1/3 直径）
  const [hx, hy, hz] = dirFromLonLatDeg(24.0, 4.0);
  const herschel = {
    cx: hx,
    cy: hy,
    cz: hz,
    ...buildTangentBasis(hx, hy, hz),
    r: 0.56,
    maxAng: 0.56 * 1.48,
    cosMax: Math.cos(0.56 * 1.48),
    latC: Math.asin(clamp(hy, -1, 1)),
    lonC: Math.atan2(hz, hx),
  };

  // 4 座著名伴生大型冰岩撞击坑 + 2400 座密集冰质小坑群
  const namedSpecs = [
    [-45.0, -35.0, 0.19, 0.36],
    [-108.0, 22.0, 0.21, 0.42],
    [138.0, -18.0, 0.18, 0.34],
    [-28.0, 48.0, 0.15, 0.28],
  ];
  const craters = namedSpecs.map(([lon, lat, r, peak]) => {
    const [cx, cy, cz] = dirFromLonLatDeg(lon, lat);
    const maxAng = r * 1.65;
    return {
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
      rimMul: 1.05,
      peakScale: peak,
      isInterior: false,
    };
  });

  for (let i = 0; i < 2400; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const dotH = cx * hx + cy * hy + cz * hz;
    const inH = dotH > Math.cos(0.53);
    const u = rand();
    let r;
    if (inH) {
      // 赫歇尔内部仅保留少许后期的极小微坑，体现抹平旧坑特征
      if (rand() < 0.78) continue;
      r = 0.004 + rand() * 0.007;
    } else if (u < 0.04) {
      r = 0.036 + rand() * 0.034;
    } else if (u < 0.20) {
      r = 0.015 + rand() * 0.018;
    } else if (u < 0.55) {
      r = 0.0075 + rand() * 0.0075;
    } else {
      r = 0.0038 + rand() * 0.0038;
    }
    const maxAng = r * 1.72;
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
      peakScale: r > 0.032 ? 0.26 : 0,
      isInterior: inH,
    });
  }

  cachedBakeScene = { bytes, herschel, craters };
  return cachedBakeScene;
}

function splatCraterToChunk(cr, chunkH, chunkRim, chunkBowl, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul, peakScale } = cr;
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
        const rimU = (d - 0.96) / 0.13;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const bowl = 1 - smoothstep(0.18, 0.92, d);
        const pk = peakScale > 0.01 ? Math.exp(-d * d * 24.0) * peakScale : 0;
        const idx = rowOff + px;
        chunkH[idx] += r * 0.52 * (0.48 * rim - 0.85 * bowl + pk);
        const rmBoost = rim * 0.58 + pk * 0.5;
        if (rmBoost > chunkRim[idx]) chunkRim[idx] = rmBoost;
        if (bowl * 0.28 > chunkBowl[idx]) chunkBowl[idx] = bowl * 0.28;
      }
    }
  }
}

function splatHerschelToChunk(hs, chunkH, chunkRim, chunkBowl, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const py0 = Math.max(yStart, Math.floor(((hs.latC - hs.maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((hs.latC + hs.maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.18 || Math.sin(hs.maxAng) >= cosPhi * 0.88;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(hs.maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((hs.lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((hs.lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotH = x * hs.cx + y * hs.cy + z * hs.cz;
      if (dotH < hs.cosMax) continue;
      const angSphere = Math.acos(clamp(dotH, -1, 1));
      const dH = angSphere / hs.r;
      if (dH >= 1.48) continue;

      const rx = x - hs.cx * dotH;
      const ry = y - hs.cy * dotH;
      const rz = z - hs.cz * dotH;
      const lu = rx * hs.tx + ry * hs.ty + rz * hs.tz;
      const lv = rx * hs.bx + ry * hs.by + rz * hs.bz;
      const a = Math.atan2(lv, lu);
      const uH = dH * (1 + 0.018 * Math.sin(5 * a) + 0.012 * Math.cos(11 * a + 1.2));

      const rimU = (uH - 1.0) / 0.105;
      const hRim = Math.exp(-rimU * rimU);
      const hBowl = 1 - smoothstep(0.18, 0.95, uH);
      const hTerraceU = (uH - 0.80) / 0.14;
      const hTerrace = 0.032 * Math.sin(uH * 40.0) * Math.exp(-hTerraceU * hTerraceU);
      const peakU = uH / 0.16;
      const hPeak = Math.exp(-peakU * peakU) * 0.92;

      const idx = rowOff + px;
      // 赫歇尔撞击抹平内部原有凹凸并叠加巨型盆地阶梯深碗与中央峰
      chunkH[idx] = chunkH[idx] * (1 - hBowl * 0.72) + 0.23 * (0.50 * hRim - 0.88 * hBowl + hPeak + hTerrace);
      const rb = clamp(hRim * 0.90 + hPeak * 0.80, 0, 1);
      if (rb > chunkRim[idx]) chunkRim[idx] = rb;
      const bd = clamp(hBowl * (1 - hPeak * 0.85), 0, 1);
      if (bd > chunkBowl[idx]) chunkBowl[idx] = bd;
    }
  }
}

function bakeMimasRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, herschel, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkRim = new Float32Array(total);
  const chunkBowl = new Float32Array(total);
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

      const nMid = n3Cpu(bytes, x * 4.5 + 1.2, y * 4.5 + 3.8, z * 4.5 + 2.4);
      const nFine = n3Cpu(bytes, x * 16.0 + nMid * 1.3, y * 16.0 + 7.1, z * 16.0 + 4.3);

      const idx = rowOff + px;
      chunkH[idx] = (nMid - 0.5) * 0.028 + (nFine - 0.5) * 0.014;
      chunkRim[idx] = 0;
      chunkBowl[idx] = clamp(0.25 + (nMid - 0.5) * 0.35, 0, 1) * 0.25;
    }
  }

  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkRim, chunkBowl, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  splatHerschelToChunk(herschel, chunkH, chunkRim, chunkBowl, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.22) / 0.42, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkRim[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkBowl[k], 0, 1) * 255);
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
          bakeMimasRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
  return q * 0.42 - 0.22;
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

  vec3 midIceGrey = srgbToLin(vec3(0.56, 0.58, 0.61));
  vec3 deepBowlGrey = srgbToLin(vec3(0.32, 0.34, 0.38));
  vec3 brightFrostRim = srgbToLin(vec3(0.86, 0.88, 0.90));
  vec3 saturnSun = srgbToLin(vec3(1.00, 0.98, 0.95));
  vec3 nightIce = srgbToLin(vec3(0.016, 0.019, 0.026));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 4.5 + 1.0);
    vec3 albedo = mix(deepBowlGrey, midIceGrey, smoothstep(0.25, 0.75, c1));
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.08, mu);
    vec3 col = albedo * (nightIce + saturnSun * 1.04 * spow(lit, 0.80));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float rimBoost = texel.b;
  float bowlDepth = texel.a;

  // 球面切平面 16-bit 中心差分冰坑陡壁法线（对齐 2048×1024 像素，极区无接缝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0018, 0.0044, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 温和限幅 3D 细腻冰砾微法线（拒绝磨砂颗粒感）
  float m0 = n3(p * 46.0);
  float m1 = (n3((p + t1 * 0.004) * 46.0) - m0);
  float m2 = (n3((p + t2 * 0.004) * 46.0) - m0);

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.0), vec3(2.0));
  vec3 microSlope = clamp((t1 * m1 + t2 * m2) * 0.14, vec3(-0.14), vec3(0.14));
  vec3 nDetail = normalize(N - (macroSlope * mix(2.7, 1.0, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 16.0), 0.36, 1.0);

  // 10 步高反差光线步进自阴影（凸显赫歇尔巨盆陡壁投射进深碗底的硬朗弧影）
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.65) {
    float march = 0.0024;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.42 - hRay + 0.00025;
      castShade = min(castShade, smoothstep(-0.0045, 0.0009, gap));
      march *= 1.44;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  float grit = (n3(p * 86.0) - 0.5) * 0.07;
  vec3 albedo = mix(midIceGrey, deepBowlGrey, sat(bowlDepth * 0.58));
  albedo *= clamp(0.95 + grit + 0.12 * (n3(p * 11.0) - 0.5), 0.78, 1.14);
  albedo = mix(albedo, brightFrostRim, sat(rimBoost * 0.72));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * castShade * smoothstep(-0.07, 0.09, mu);

  // ACES 压深暗部环境底光（0.016–0.026）+ 微弱土星环冷蓝反照
  vec3 col = albedo * (nightIce * (0.95 + 0.35 * sat(mu + 0.35)) + saturnSun * 1.06 * spow(incidence, 0.82)) * ao;
  col += srgbToLin(vec3(0.022, 0.030, 0.048)) * spow(1.0 - viewZ, 3.8) * (0.18 + 0.82 * sat(mu + 0.28));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建土卫一米玛斯 (mimas) 原生 07/09 两级 LOD 精雕真身球体 */
export function createSolarMimasGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarMimasGlobe: invalid radius ${radius}`);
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

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-mimas-native-globe';
  mesh.userData = {
    solarMimasNative: true,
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
