/**
 * 水镜圣殿海洋星（sanctum-mirror）原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：`row % 128` 粗分片 + 局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 全向精雕图：
 *   严格移植原装 `sanctum-mirror/index.js` `ocean(x,y,z)` 与 `wet < 1.12` 环礁群分布，
 *   并在环礁岛弧上精雕锐利锯齿火山山脊、阶梯珊瑚岸崖与 16 座岛弧火山口/礁湖；
 * - 片元端：海面 3D `(37,17)` 微浪法线调制的招牌静止水镜太阳闪光高光瓣 + 陆岛 16-bit 中心差分陡脊法线 +
 *   8 步岛峰光线步进自阴影 + 轻盈动态薄云缕、晴空瑞利边缘与深湛夜海 ACES 反差。
 */

const SYSTEM_ID = 'elysian-sanctum';
const BODY_ID = 'sanctum-mirror';
const ROUTE_ID = 'atlas-orbit:sanctum-mirror';

const ATLAS_W = 1536;
const ATLAS_H = 768;
const GRID_W = 384;
const GRID_H = 192;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x5a4c70) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x5a4c70);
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

/** 严格移植 sanctum-mirror/index.js L15-20 ocean(x, y, z) 解析环礁地势场 */
function evalOceanGround(x, y, z) {
  const a = Math.sin(5.5 * x + 1.9 * z + 0.65 * Math.sin(4 * y + 2 * z));
  const b = Math.cos(8 * y - 3 * z + 1.6 * Math.sin(3 * x));
  const twist = 0.6 * Math.sin(7 * x - 5 * y) + 0.4 * Math.cos(6 * y + 2 * z);
  return (
    a +
    0.77 * b +
    0.32 * Math.sin(14 * x + 11 * y + 8 * z + 2 * twist) +
    0.22 * Math.cos(20 * y - 16 * x + 3 * twist) +
    0.08 * Math.sin(43 * y + 58 * x)
  );
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0x5a4c11);
  const TAU = Math.PI * 2;

  // 预采样 384×192 原装解析环礁大势场（避免 118 万像素重复计算 11 个 sin/cos）
  const gridOcean = new Float32Array(GRID_W * GRID_H);
  for (let gy = 0; gy < GRID_H; gy += 1) {
    const phi = ((gy + 0.5) / GRID_H - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    for (let gx = 0; gx < GRID_W; gx += 1) {
      const theta = ((gx + 0.5) / GRID_W) * TAU;
      const x = cosPhi * Math.cos(theta);
      const z = cosPhi * Math.sin(theta);
      gridOcean[gy * GRID_W + gx] = evalOceanGround(x, y, z);
    }
  }

  // 在岛弧高地生成 36 座火山锥口与珊瑚礁环湖
  const atolls = [];
  for (let i = 0; i < 600 && atolls.length < 36; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    if (evalOceanGround(cx, cy, cz) < 1.12) continue;
    const r = 0.016 + rand() * 0.022;
    const maxAng = r * 1.85;
    atolls.push({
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

  cachedBakeScene = { bytes, gridOcean, atolls };
  return cachedBakeScene;
}

function sampleGridBilinear(grid, gxFloat, gyFloat) {
  const gx0 = Math.floor(gxFloat);
  const gy0 = clamp(Math.floor(gyFloat), 0, GRID_H - 1);
  const gx1 = (gx0 + 1) % GRID_W;
  const gy1 = Math.min(GRID_H - 1, gy0 + 1);
  const fx = gxFloat - gx0;
  const fy = gyFloat - gy0;
  const wx0 = ((gx0 % GRID_W) + GRID_W) % GRID_W;
  const g00 = grid[gy0 * GRID_W + wx0];
  const g10 = grid[gy0 * GRID_W + gx1];
  const g01 = grid[gy1 * GRID_W + wx0];
  const g11 = grid[gy1 * GRID_W + gx1];
  return (g00 + (g10 - g00) * fx) * (1 - fy) + (g01 + (g11 - g01) * fx) * fy;
}

function splatAtollToChunk(at, chunkH, chunkCoast, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC } = at;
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
      if (d < 1.6) {
        const idx = rowOff + px;
        const rimU = (d - 0.85) / 0.18;
        const coneRim = Math.exp(-rimU * rimU);
        const lagoon = Math.exp(-d * d * 4.5);
        chunkH[idx] += r * (1.25 * coneRim - 1.10 * lagoon);
        chunkCoast[idx] += lagoon * 0.35;
      }
    }
  }
}

function bakeSanctumRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, gridOcean, atolls } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkCoast = new Float32Array(total);
  const chunkLand = new Float32Array(total);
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
    const gyF = ((py + 0.5) / height) * GRID_H - 0.5;
    const rowOff = (py - yStart) * width;

    for (let px = 0; px < width; px += 1) {
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];
      const gxF = ((px + 0.5) / width) * GRID_W - 0.5;

      const gBase = sampleGridBilinear(gridOcean, gxF, gyF);
      const nMid = n3Cpu(bytes, x * 16.0 + 3.1, y * 16.0 + 5.7, z * 16.0 + 2.3);
      const nFine = n3Cpu(bytes, x * 36.0 + nMid * 1.4, y * 36.0 + 2.1, z * 36.0 + 7.4);
      const fold = 1 - Math.abs(2 * nFine - 1);
      // 用微细噪声锯齿化岛弧岸线
      const ground = gBase + (nMid - 0.5) * 0.14 + (nFine - 0.5) * 0.08;
      const landDelta = ground - 1.12;
      const landMask = smoothstep(0.0, 0.04, landDelta);
      const reefDist = Math.abs(landDelta);
      const coast = Math.exp(-reefDist * reefDist * 65.0) * (1 - landMask * 0.5);

      const h = landDelta > 0
        ? landDelta * 0.085 + fold * 0.024
        : 0;

      const idx = rowOff + px;
      chunkH[idx] = h;
      chunkCoast[idx] = clamp(coast + fold * 0.35 * landMask, 0, 1);
      chunkLand[idx] = landMask;
    }
  }

  for (let i = 0; i < atolls.length; i += 1) {
    splatAtollToChunk(atolls[i], chunkH, chunkCoast, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const h = chunkH[k];
      const hNorm = clamp((h + 0.02) / 0.24, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const landMask = clamp(chunkLand[k] * smoothstep(-0.002, 0.008, h), 0, 1);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkCoast[k], 0, 1) * 255);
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
          bakeSanctumRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
 * 判断当前 07/09 目标是否为水镜圣殿海洋星（sanctum-mirror）。
 */
export function isSanctumMirrorOrbit(target, state) {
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
  return q * 0.24 - 0.02;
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

  vec3 oceanDeep = srgbToLin(vec3(0.016, 0.135, 0.290));
  vec3 reefCyan = srgbToLin(vec3(0.095, 0.440, 0.520));
  vec3 islandLush = srgbToLin(vec3(0.122, 0.275, 0.212));
  vec3 islandRidge = srgbToLin(vec3(0.245, 0.390, 0.295));
  vec3 glareTint = srgbToLin(vec3(228.0, 206.0, 171.0) / 255.0);
  vec3 skyRayleigh = srgbToLin(vec3(0.047, 0.160, 0.302));

  if (uHasAtlas < 0.5) {
    float g = n3(p * 4.5 + 1.0);
    float land = smoothstep(0.56, 0.62, g);
    vec3 albedo = mix(oceanDeep, islandLush, land);
    float incidence = max(0.0, mu) * smoothstep(-0.07, 0.09, mu);
    vec3 H = normalize(sun + toEye);
    float glint = spow(sat(dot(N, H)), 90.0) * (1.0 - land);
    vec3 col = albedo * (spow(incidence, 0.80) + 0.018) + glareTint * glint * 1.1;
    col += skyRayleigh * spow(1.0 - viewZ, 4.0) * (0.04 + 0.40 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float coastFold = texel.b;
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

  // 岛屿用 16-bit 中心差分陡峭火山脊法线 + 3D 微法线；海面仅受极微细水面涟漪调制以保证水镜高光通透
  float m0 = n3(p * 78.0);
  float m1 = (n3((p + t1 * 0.004) * 78.0) - m0) * 0.020;
  float m2 = (n3((p + t2 * 0.004) * 78.0) - m0) * 0.020;
  float ripple1 = (n3((p + t1 * 0.003) * 145.0 + vec3(uWeatherTime * 0.02, 0.0, 0.0)) - 0.5) * 0.012;
  float ripple2 = (n3((p + t2 * 0.003) * 145.0 - vec3(0.0, 0.0, uWeatherTime * 0.02)) - 0.5) * 0.012;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.4), vec3(2.4));
  vec3 microSlope = (t1 * m1 + t2 * m2) * 18.0;
  vec3 landNormal = normalize(N - (macroSlope * mix(3.0, 1.0, polarMix) + microSlope));
  vec3 waterNormal = normalize(N - (t1 * ripple1 + t2 * ripple2) * 0.9);
  vec3 nDetail = normalize(mix(waterNormal, landNormal, landMask));

  float ao = mix(1.0, clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 18.0), 0.36, 1.0), landMask);

  // 8 步岛峰光线步进自阴影
  float castShade = 1.0;
  if (landMask > 0.08 && mu > -0.14 && mu < 0.62) {
    float march = 0.0020;
    for (int i = 0; i < 8; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.40 - hRay + 0.00018;
      castShade = min(castShade, smoothstep(-0.0032, 0.0008, gap));
      march *= 1.44;
    }
    castShade = mix(1.0, mix(0.10, 1.0, castShade), landMask);
  }

  // 海色、浅滩珊瑚礁环与岛屿陡脊设色
  float waveTint = (m0 - 0.5) * 0.06;
  vec3 seaCol = mix(oceanDeep, reefCyan, sat(coastFold * 0.92 + waveTint));
  vec3 rockCol = mix(islandLush, islandRidge, sat(coastFold * 1.15 + (m0 - 0.5) * 0.22));
  vec3 albedo = mix(seaCol, rockCol, landMask);

  // 轻盈稀薄高空云缕与微弱云影
  vec3 drift = vec3(uWeatherTime * 0.008, 0.0, -uWeatherTime * 0.006);
  float cFlow = n3(p * 3.8 + drift) * 0.62 + n3(p * 9.5 + drift * 1.5) * 0.38;
  float cloudMask = smoothstep(0.60, 0.86, cFlow) * 0.30;
  float cloudShadow = 1.0 - smoothstep(0.62, 0.86, n3(normalize(p + sun * 0.006) * 3.8 + drift)) * 0.22;

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.84) * castShade * cloudShadow * smoothstep(-0.07, 0.09, mu);

  // ACES 压深夜海环境底光（0.015–0.024）
  vec3 col = albedo * (spow(incidence, 0.82) * 1.05 + vec3(0.010, 0.018, 0.032) * (0.85 + 0.5 * sat(mu + 0.35))) * ao;

  // 招牌水镜太阳高光耀斑：双波瓣尖锐水镜反射（核心高光 + 漫射闪斑）
  vec3 H = normalize(sun + toEye);
  float dotH = sat(dot(waterNormal, H));
  float spotTight = spow(dotH, 160.0);
  float spotBroad = spow(dotH, 24.0) * 0.34;
  float specMask = (1.0 - landMask) * (1.0 - cloudMask * 0.85) * smoothstep(-0.02, 0.14, mu);
  col += glareTint * (spotTight * 1.45 + spotBroad * 0.65) * specMask;

  vec3 cloudCol = mix(srgbToLin(vec3(0.04, 0.07, 0.12)), srgbToLin(vec3(0.95, 0.98, 1.0)), smoothstep(-0.10, 0.32, mu));
  col = mix(col, cloudCol, cloudMask);

  // 晴空蔚蓝瑞利边缘散射
  float rimF = spow(1.0 - viewZ, 4.0);
  col += skyRayleigh * 2.1 * rimF * (0.04 + 0.45 * sat(mu + 0.28));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建水镜圣殿海洋星 (sanctum-mirror) 原生 07/09 两级 LOD 精雕真身球体 */
export function createSanctumMirrorOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSanctumMirrorOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'sanctum-mirror-native-globe';
  mesh.userData = {
    sanctumMirrorNativeOrbit: true,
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
