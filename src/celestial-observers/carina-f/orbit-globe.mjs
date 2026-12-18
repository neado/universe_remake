/**
 * Carina f（carina-f · 船底座边疆极寒长周期冰巨星）原生 07+09 真身球体模块（1.5K 刀锋云塔精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片 + 局部包围盒极速泼溅烘焙 `1536×768` 16-bit 全向精雕图：
 *   严守 `#e7f7ff -> #80b8de -> #204c82` 极寒氨氮冰云配色，雕琢锐利纬向急流剪切锋面、
 *   36 个螺旋眼壁清晰的白/深钴气旋椭圆风暴与拖尾、高纬极地六边形锯齿冷涡；
 * - 片元端：随 `uWeatherTime` 轻微纬向差速飘移、16-bit 中心差分云顶压高法线浮雕 +
 *   3D `(37,17)` 高频卷云冰晶细纹扰动 + 8 步云塔掠射自阴影 + ACES 压深夜面与冷青微辉。
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-f';
const ROUTE_ID = 'atlas-orbit:carina-f';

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

function createRng(seed = 0xc4a19a) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xc4a19a);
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
  const rand = createRng(0xc4a1f8);
  const TAU = Math.PI * 2;

  // 36 个螺旋眼壁清晰的高寒氨晶气旋椭圆风暴（含 3 座暗钴深渊大暗涡）
  const storms = [];
  for (let i = 0; i < 36; i += 1) {
    const cy = (rand() - 0.5) * 1.65;
    const rxy = Math.sqrt(Math.max(0.05, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const basis = buildTangentBasis(cx, cy, cz);
    const isDarkSpot = i < 4;
    const r = isDarkSpot ? 0.068 + rand() * 0.038 : (i < 12 ? 0.032 + rand() * 0.022 : 0.015 + rand() * 0.015);
    const maxAng = r * 2.15;
    storms.push({
      cx,
      cy,
      cz,
      ...basis,
      r,
      maxAng,
      cosMax: Math.cos(Math.min(Math.PI, maxAng)),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
      isDarkSpot,
      spin: (i % 2 === 0 ? 1 : -1) * (2.6 + rand() * 1.8),
      phase: rand() * TAU,
    });
  }

  cachedBakeScene = { bytes, storms };
  return cachedBakeScene;
}

function splatStormToChunk(st, chunkH, chunkBand, chunkFrost, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const py0 = Math.max(yStart, Math.floor(((st.latC - st.maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((st.latC + st.maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.16 || Math.sin(st.maxAng) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(st.maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((st.lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((st.lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * st.cx + y * st.cy + z * st.cz;
      if (dotC < st.cosMax) continue;
      const rx = x - st.cx * dotC;
      const ry = y - st.cy * dotC;
      const rz = z - st.cz * dotC;
      // 东西向扁平椭圆拉伸
      const lu = (rx * st.tx + ry * st.ty + rz * st.tz) * 0.72;
      const lv = (rx * st.bx + ry * st.by + rz * st.bz) * 1.18;
      const dist = Math.hypot(lu, lv);
      const d = dist / st.r;
      if (d > 1.75) continue;

      const ang = Math.atan2(lv, lu);
      const spiral = 0.5 + 0.5 * Math.cos(3.0 * ang - d * st.spin * 3.5 + st.phase);
      const eyeWall = Math.exp(-(((d - 0.65) / 0.20) ** 2));
      const core = Math.exp(-d * d * 4.2);
      const outerCollar = Math.exp(-(((d - 1.05) / 0.16) ** 2));
      const idx = rowOff + px;

      if (st.isDarkSpot) {
        chunkH[idx] += st.r * (0.55 * outerCollar - 0.95 * core + 0.24 * eyeWall * spiral);
        chunkBand[idx] -= core * 0.62;
        chunkFrost[idx] += outerCollar * (0.45 + 0.35 * spiral);
      } else {
        chunkH[idx] += st.r * (0.62 * eyeWall * (0.6 + 0.4 * spiral) + 0.45 * core);
        chunkBand[idx] += (eyeWall * 0.42 + core * 0.35) * (0.7 + 0.3 * spiral);
        chunkFrost[idx] += (core + eyeWall * spiral) * 0.45;
      }
    }
  }
}

function bakeCarinaFRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, storms } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkBand = new Float32Array(total);
  const chunkFrost = new Float32Array(total);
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

      // 纬向急流剪切扭曲（高纬加入六边形冷涡扰动）
      const fold = n3Cpu(bytes, x * 3.8 + 1.4, y * 5.6 + 2.1, z * 3.8 + 6.2);
      const shear = n3Cpu(bytes, x * 11.2 + fold * 2.2, y * 16.0 + 3.4, z * 11.2 + 1.8);
      const wisp = n3Cpu(bytes, x * 28.0 + shear * 1.4, y * 36.0 + 7.2, z * 28.0 + 4.5);

      const hexWave = smoothstep(0.55, 0.85, Math.abs(y)) * 0.024 * Math.cos(6.0 * theta + y * 5.0);
      const yShear = y + (fold - 0.5) * 0.095 + (shear - 0.5) * 0.032 + hexWave;

      // 多阶锐利纬向氨冰云带与阶梯压高
      const b1 = Math.sin(yShear * 18.0 + fold * 2.8);
      const b2 = Math.cos(yShear * 38.0 - shear * 3.6);
      const crispEdge = smoothstep(-0.35, 0.35, b1);
      const wispRidge = 1 - Math.abs(2 * wisp - 1);

      const bandTone = clamp(0.48 + 0.32 * (crispEdge - 0.5) * 2.0 + 0.14 * b2 + 0.16 * (wispRidge - 0.5), 0, 1);
      const deckH = 0.038 * (crispEdge - 0.5) + 0.018 * b2 + 0.014 * (wispRidge - 0.5);

      const idx = rowOff + px;
      chunkH[idx] = deckH;
      chunkBand[idx] = bandTone;
      chunkFrost[idx] = clamp(0.35 * wispRidge + 0.45 * crispEdge, 0, 1);
    }
  }

  for (let i = 0; i < storms.length; i += 1) {
    splatStormToChunk(storms[i], chunkH, chunkBand, chunkFrost, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.08) / 0.18, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkBand[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkFrost[k], 0, 1) * 255);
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
          bakeCarinaFRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
 * 判断当前 07/09 目标是否为船底座长周期冰巨星 Carina f（carina-f）。
 */
export function isCarinaFOrbit(target, state) {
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
  return q * 0.18 - 0.08;
}

float fetchDeck(vec3 p, float lonShift) {
  vec2 uv = dirToEquirect(normalize(p));
  uv.x = fract(uv.x + lonShift);
  return decode16(texture2D(uAtlasTex, uv));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  vec3 deepCobalt = srgbToLin(vec3(0.082, 0.195, 0.365));
  vec3 slateBlue = srgbToLin(vec3(0.125, 0.298, 0.510));
  vec3 paleIceBlue = srgbToLin(vec3(0.502, 0.722, 0.871));
  vec3 frostWhite = srgbToLin(vec3(0.906, 0.969, 1.0));
  vec3 starCol = srgbToLin(vec3(0.96, 0.99, 1.04));

  if (uHasAtlas < 0.5) {
    float fold = n3(p * 3.4 + vec3(uWeatherTime * 0.008, 0.0, 0.0));
    float y = p.y + 0.045 * (fold - 0.5);
    float band = sat(0.5 + 0.35 * sin(y * 16.0));
    vec3 albedo = mix(slateBlue, paleIceBlue, band);
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 col = albedo * (starCol * spow(incidence, 0.85) + srgbToLin(vec3(0.035, 0.058, 0.108)) * 0.022);
    col += srgbToLin(vec3(0.45, 0.76, 0.96)) * spow(1.0 - viewZ, 4.0) * (0.04 + 0.36 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 轻微纬向差速飘移保持 1.5K 云带锐利眼壁的同时注入鲜活大气动感
  float lonShift = uWeatherTime * (0.0022 + 0.0014 * cos(p.y * 4.0));
  vec2 uv = dirToEquirect(p);
  uv.x = fract(uv.x + lonShift);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float bandTone = texel.b;
  float stormFrost = texel.a;

  // 球面切平面 16-bit 云顶压高阶梯法线（对齐 1536×768 像素，极区无接缝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0022, 0.0052, polarMix);

  float hL = fetchDeck(p - t1 * eps, lonShift);
  float hR = fetchDeck(p + t1 * eps, lonShift);
  float hD = fetchDeck(p - t2 * eps, lonShift);
  float hU = fetchDeck(p + t2 * eps, lonShift);

  // 叠加 3D 连续高频氨晶丝缕卷云微法线
  vec3 wispPos = p * vec3(1.0, 2.4, 1.0) + vec3(uWeatherTime * 0.006, 0.0, 0.0);
  float m0 = n3(wispPos * 46.0);
  float m1 = (n3((wispPos + t1 * 0.004) * 46.0) - m0) * 0.018;
  float m2 = (n3((wispPos + t2 * 0.004) * 46.0) - m0) * 0.018;
  float f0 = n3(wispPos * 128.0);

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.0), vec3(2.0));
  vec3 microSlope = (t1 * m1 + t2 * m2) * 14.0;
  vec3 nDetail = normalize(N - (macroSlope * mix(2.6, 0.9, polarMix) + microSlope));

  // 8 步云塔掠射自阴影（晨昏线亮暗立体阶梯分明）
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.60) {
    float march = 0.0025;
    for (int i = 0; i < 8; i++) {
      float hRay = fetchDeck(p + sun * march, lonShift);
      float gap = hC + march * mu * 0.36 - hRay + 0.00020;
      castShade = min(castShade, smoothstep(-0.0030, 0.0008, gap));
      march *= 1.44;
    }
    castShade = mix(0.18, 1.0, castShade);
  }

  float polarDark = smoothstep(0.68, 0.98, abs(p.y));
  float fineWisp = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.08;
  float tone = sat(bandTone + fineWisp - polarDark * 0.28);

  vec3 cloudAlbedo = mix(deepCobalt, slateBlue, smoothstep(0.08, 0.38, tone));
  cloudAlbedo = mix(cloudAlbedo, paleIceBlue, smoothstep(0.35, 0.72, tone));
  cloudAlbedo = mix(cloudAlbedo, frostWhite, smoothstep(0.66, 0.95, tone + stormFrost * 0.32));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.80) * castShade * smoothstep(-0.08, 0.10, mu);

  // ACES 压深夜面底光（0.016–0.025）
  vec3 nightTint = srgbToLin(vec3(0.035, 0.058, 0.108)) * (0.016 + 0.014 * sat(mu + 0.35));
  vec3 col = cloudAlbedo * (starCol * spow(incidence, 0.85) + nightTint);

  // 极寒高耸氨晶云帽细微晶体闪烁 + 边缘清冽冷青微晕
  float crystalGlint = spow(sat(dot(nDetail, normalize(sun + toEye))), 36.0) * smoothstep(0.45, 0.90, stormFrost) * castShade;
  col += frostWhite * crystalGlint * 0.22 * smoothstep(-0.04, 0.10, mu);
  float rimF = spow(1.0 - viewZ, 4.0);
  col += srgbToLin(vec3(0.45, 0.76, 0.96)) * rimF * (0.04 + 0.38 * sat(mu + 0.26));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina f (carina-f) 原生 07/09 两级 LOD 精雕真身球体 */
export function createCarinaFOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaFOrbitGlobe: invalid radius ${radius}`);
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
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'carina-f-native-globe';
  mesh.userData = {
    carinaFNativeOrbit: true,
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
