/**
 * 土卫八伊阿珀托斯（iapetus · 太阳系土星阴阳脸奇异卫星）原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 几何真实保留：沿赤道注入真实 +2.6% 赤道山脊轮廓凸起与 `aUnitDir` + `smoothSphereSeamNormals`；
 * - 第 0 帧零延迟 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片（80ms）+ 局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 精雕图：
 *   精雕标志性 Cassini Regio 极黑赤道碳质前导半球 vs 极亮冰白 Roncevaux Terra 后随半球的
 *   锐利羽状热迁移边界、20km 级锯齿赤道山脊（Equatorial Ridge）、Turgis/Engelier/Milon/Gerin
 *   四大撞击盆地与 2200 座冰岩撞击坑；
 * - 片元端：16-bit 中心差分法线 + 极区融合 + 温和限幅 3D 细腻微法线 + 10 步高反差光线步进自阴影 +
 *   双面反照率比（~10:1）与 ACES 压深暗面底光。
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
  const data = new Uint8Array([128, 0, 128, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0x1a9e705) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 (37, 17) Z 切片对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x1a9e705);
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

/** 平滑 SphereGeometry UV 接缝与两极法线，避免微浮雕位移后出现接缝线 */
function smoothSphereSeamNormals(geometry, vTmp, sumTmp) {
  const { widthSegments, phiLength, thetaStart, thetaLength } = geometry.parameters;
  if (phiLength !== 2 * Math.PI || thetaStart !== 0 || thetaLength !== Math.PI) return;
  const stride = Math.max(3, Math.floor(widthSegments)) + 1;
  const pos = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let row = 0; row < pos.count; row += stride) {
    const pole = row === 0 || row === pos.count - stride;
    const step = pole ? 1 : stride - 1;
    sumTmp.set(0, 0, 0);
    for (let i = row; i < row + stride; i += step) {
      sumTmp.add(vTmp.fromBufferAttribute(normal, i));
    }
    sumTmp.normalize();
    for (let i = row; i < row + stride; i += step) {
      normal.setXYZ(i, sumTmp.x, sumTmp.y, sumTmp.z);
    }
  }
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

function unitVec(x, y, z) {
  const m = Math.hypot(x, y, z) || 1;
  return [x / m, y / m, z / m];
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0x1a9e777);
  const TAU = Math.PI * 2;

  // 4 座著名地标撞击盆地（Turgis、Engelier、Milon 精确坐标、Gerin）
  const rawBasins = [
    { vec: unitVec(0.92, 0.28, 0.26), r: 0.34, amp: 0.48, bright: 0.38 },
    { vec: unitVec(-0.74, -0.58, 0.34), r: 0.29, amp: 0.42, bright: 0.62 },
    { vec: [-0.37625352, 0.92653226, 0.00131340], r: 0.162, amp: 0.38, bright: 0.54 },
    { vec: unitVec(-0.56, -0.68, -0.48), r: 0.26, amp: 0.40, bright: 0.56 },
  ];
  const basins = rawBasins.map((b) => {
    const [cx, cy, cz] = b.vec;
    const maxAng = b.r * 1.55;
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

  // 2200 座冰岩多尺度撞击坑（暗区中局部穿透亮白下层水冰，亮区边缘保留撞击脊）
  const craters = [];
  for (let i = 0; i < 2200; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    let r;
    if (u < 0.04) {
      r = 0.032 + rand() * 0.028;
    } else if (u < 0.20) {
      r = 0.013 + rand() * 0.015;
    } else if (u < 0.56) {
      r = 0.0065 + rand() * 0.0065;
    } else {
      r = 0.0036 + rand() * 0.0032;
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
      brightRim: rand() > 0.62 ? (rand() - 0.62) * 2.1 : 0,
    });
  }

  cachedBakeScene = { bytes, basins, craters };
  return cachedBakeScene;
}

function splatBasinToChunk(bn, chunkH, chunkEjecta, chunkMid, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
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
      const wear = chunkMid[idx];
      const rNorm = Math.sqrt(Math.max(0, 2 * (1 - dotC))) / bn.r + 0.08 * (wear - 0.5);
      if (rNorm >= 1.55) continue;

      const lip = 1 - smoothstep(0.0, 0.22, Math.abs(rNorm - 1.0));
      const wall = 1 - smoothstep(0.55, 0.96, rNorm);
      const terrace = 1 - smoothstep(0.38, 0.65, rNorm);
      const peak = 1 - smoothstep(0.04, 0.24, rNorm);

      chunkH[idx] += (lip * (0.082 + 0.03 * wear) - wall * 0.235 - terrace * 0.068 + peak * 0.105) * bn.amp;
      chunkEjecta[idx] += (lip * 0.48 + peak * 0.36) * bn.bright;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkEjecta, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul, brightRim } = cr;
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
        const rimU = (d - 0.95) / 0.13;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const bowl = 1 - smoothstep(0.18, 0.92, d);
        const idx = rowOff + px;
        chunkH[idx] += r * 0.45 * (0.46 * rim - 0.85 * bowl);
        if (brightRim > 0) chunkEjecta[idx] += (rim * 0.42 + bowl * 0.25) * brightRim;
      }
    }
  }
}

function bakeIapetusRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, basins, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkEjecta = new Float32Array(total);
  const chunkDarkMask = new Float32Array(total);
  const chunkRidge = new Float32Array(total);
  const chunkMid = new Float32Array(total);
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
      const theta = ((px + 0.5) / width) * TAU;

      const broad = n3Cpu(bytes, x * 3.1 + 1.6, y * 3.1 + 2.4, z * 3.1 + 0.9);
      const mid = n3Cpu(bytes, x * 9.2 + broad * 1.4, y * 9.2 + 4.2, z * 9.2 + 1.3);
      const detail = n3Cpu(bytes, x * 28.0 + mid * 1.2, y * 28.0 + 7.1, z * 28.0 + 3.4);

      // 招牌 20km 级锯齿赤道山脊（Equatorial Ridge，Cassini 暗区端最为雄伟）
      const eqU = (y + 0.015 * Math.sin(theta * 3.0)) / 0.044;
      const eqBand = Math.exp(-eqU * eqU);
      const ridgeCrestU = y / 0.016;
      const ridgeCrest = Math.exp(-ridgeCrestU * ridgeCrestU) * (0.45 + 0.55 * smoothstep(0.28, 0.72, mid));
      const cassiniSide = smoothstep(-0.25, 0.45, x);
      const jaggedPeak = 1 - Math.abs(2 * detail - 1);
      const eqRidgeH = (eqBand * 0.14 + ridgeCrest * 0.20 + jaggedPeak * 0.045 * eqBand) * (0.38 + 0.62 * cassiniSide);

      // 阴阳脸羽状热迁移过渡边界：前导半球 (+X) 极黑碳质 vs 后随半球 (-X) 与极区极亮水冰
      const polarIceBoost = smoothstep(0.60, 0.92, Math.abs(y)) * 0.50;
      const plumeEdge = x + 0.42 * (broad - 0.5) + 0.18 * (mid - 0.5) + 0.10 * (detail - 0.5) - polarIceBoost;
      const darkRegio = smoothstep(-0.11, 0.13, plumeEdge);
      const darkSpeckle = smoothstep(0.60, 0.85, mid * 0.7 + broad * 0.3) * (1 - darkRegio) * 0.46;

      const idx = rowOff + px;
      chunkH[idx] = (broad - 0.5) * 0.12 + (mid - 0.5) * 0.055 + (detail - 0.5) * 0.022 + eqRidgeH;
      chunkDarkMask[idx] = clamp(darkRegio + darkSpeckle, 0, 1);
      chunkRidge[idx] = clamp(eqBand * 0.55 + ridgeCrest * 0.65, 0, 1);
      chunkEjecta[idx] = 0;
      chunkMid[idx] = mid;
    }
  }

  for (let i = 0; i < basins.length; i += 1) {
    splatBasinToChunk(basins[i], chunkH, chunkEjecta, chunkMid, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkEjecta, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.18) / 0.48, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      // 暗区中被亮冰撞击穿透暴露出的雪白坑缘
      const cassini = clamp(chunkDarkMask[k] - clamp(chunkEjecta[k], 0, 1) * 0.58, 0, 1);
      const ridgePack = clamp(chunkRidge[k] * 0.72 + clamp(chunkEjecta[k], 0, 1) * 0.28, 0, 1);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(cassini * 255);
      pixels[off + 3] = Math.round(ridgePack * 255);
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
          bakeIapetusRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
attribute vec3 aUnitDir;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(aUnitDir);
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
  return q * 0.48 - 0.18;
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

  vec3 tarDark = srgbToLin(vec3(0.088, 0.056, 0.048));
  vec3 rustRegio = srgbToLin(vec3(0.24, 0.145, 0.118));
  vec3 frostMid = srgbToLin(vec3(0.68, 0.74, 0.80));
  vec3 brightIce = srgbToLin(vec3(0.93, 0.96, 0.98));
  vec3 nightFloor = srgbToLin(vec3(0.015, 0.020, 0.030));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 3.1 + 1.6);
    float polarBoost = smoothstep(0.60, 0.92, abs(p.y)) * 0.48;
    float darkRegio = smoothstep(-0.14, 0.16, p.x + 0.35 * (c1 - 0.5) - polarBoost);
    vec3 albedo = mix(brightIce, tarDark, darkRegio);
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.09, mu);
    vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.04, 0.98, 0.90)) * spow(incidence, 0.78));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float cassiniMask = texel.b;
  float ridgePack = texel.a;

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

  // 温和限幅 3D 细腻冰尘微法线
  float m0 = n3(p * 44.0);
  float m1 = (n3((p + t1 * 0.004) * 44.0) - m0);
  float m2 = (n3((p + t2 * 0.004) * 44.0) - m0);

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-1.9), vec3(1.9));
  vec3 microSlope = clamp((t1 * m1 + t2 * m2) * 0.14, vec3(-0.14), vec3(0.14));
  vec3 nDetail = normalize(N - (macroSlope * mix(2.2, 0.85, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 14.0), 0.36, 1.0);

  // 10 步高反差光线步进自阴影（突出 20km 赤道山脊与 Turgis 巨盆阶梯内壁投下的硬朗暗影）
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.65) {
    float march = 0.0024;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.40 - hRay + 0.00024;
      castShade = min(castShade, smoothstep(-0.0044, 0.0009, gap));
      march *= 1.42;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  float regTone = n3(p * 4.5 + 0.8);
  float grit = (n3(p * 86.0) - 0.5) * 0.14;

  // Cassini Regio 极黑碳质深红褐暗区 vs Roncevaux Terra 极亮冰原（~10:1 高反差双面反照率）
  vec3 darkCol = mix(tarDark, rustRegio, sat(0.28 + 0.68 * regTone + grit));
  vec3 iceCol = mix(frostMid, brightIce, sat(0.34 + 0.66 * regTone + grit));
  vec3 albedo = mix(iceCol, darkCol, cassiniMask);
  // 赤道山脊锋线 & 亮冰坑溅射露出亮灰与暗褐石线
  albedo = mix(albedo, mix(brightIce, rustRegio, cassiniMask * 0.72), ridgePack * 0.42);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.84) * castShade * smoothstep(-0.07, 0.09, mu);

  // 无大气 Lommel-Seeliger-like 散射 + ACES 压深暗部环境底光（0.015–0.025）
  float day = spow(incidence, 0.78);
  float scatter = 0.72 + 0.28 / (0.34 + viewZ + incidence);
  vec3 nightAmbient = nightFloor * (0.85 + 0.4 * (1.0 - viewZ));

  vec3 col = albedo * (nightAmbient + srgbToLin(vec3(1.06, 0.99, 0.91)) * day * scatter) * ao;
  col += srgbToLin(vec3(0.026, 0.032, 0.044)) * spow(1.0 - viewZ, 4.0) * (0.15 + 0.85 * sat(mu + 0.3));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建土卫八伊阿珀托斯（iapetus）原生 07/09 两级 LOD 精雕真身球体 */
export function createSolarIapetusGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarIapetusGlobe: invalid radius ${radius}`);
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

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const posAttr = geometry.attributes.position;
  const unitDirs = new Float32Array(posAttr.count * 3);
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 在几何体赤道注入真实赤道山脊轮廓凸起（约 +2.6% 高度）
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    const az = Math.atan2(vTmp.z, vTmp.x);
    const eqDist = Math.abs(vTmp.y + 0.014 * Math.sin(az * 3.0));
    const ridgeBand = Math.exp(-((eqDist / 0.048) ** 2));
    const cassiniBoost = 0.45 + 0.55 * Math.max(0, Math.min(1, (vTmp.x + 0.35) / 0.8));
    const notch = 0.72 + 0.28 * Math.cos(az * 7.0 + 1.1 * Math.sin(az * 3.0));
    const rScale = 1.0 + 0.026 * ridgeBand * cassiniBoost * notch;
    posAttr.setXYZ(i, vTmp.x * radius * rScale, vTmp.y * radius * rScale, vTmp.z * radius * rScale);
  }
  posAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.computeVertexNormals();
  smoothSphereSeamNormals(geometry, vTmp, sumTmp);
  geometry.computeBoundingSphere();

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

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'iapetus-native-globe';
  mesh.userData = {
    solarIapetusNative: true,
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
