/**
 * 天鹅座 b（Cygnus b）双星熔岩行星轨行原装精雕球体（Wave 2 2K 旗舰管线）。
 *
 * 原生底座：
 *   - 基于 `cygnus-b/model.js` 与 `cygnus-b/index.js` 的双恒星环境（蓝白冷主星 B `#8cdfff`
 *     与橙暖伴星 A `#ffba7e`），构造玄武岩地壳、古火山口群、板块张裂熔岩沟壑；
 *   - 两级 LOD：首帧零阻塞 1×1 回退 DataTexture；浏览器端异步分片烘焙 2048×1024
 *     3D 球面多倍频噪波图集（R=火山岩高度场, G=玄武岩反照, B=岩浆热通道, A=余烬光晕）；
 *   - 片元端执行切线空间中心差分法线，并分别沿主星 `sunB` 与伴星 `sunA` 执行独立
 *     8 步高度场自阴影射线步进（呈现“蓝影暖补 / 暖影冷照”双色阴影物理），叠合脉动自发光。
 *
 * 对外契约：
 *   - isCygnusBOrbit(target, state)
 *   - createCygnusBOrbitGlobe(THREE, radius)
 *   - mesh.name = 'cygnus-b-native-globe'
 *   - mesh.userData = { cygnusBNativeOrbit: true, nativeTrueFormGlobe: true }
 */

const SYSTEM_ID = 'cygnus-binary';
const BODY_ID = 'cygnus-b';
const ROUTE_ID = 'atlas-orbit:cygnus-b';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const BAKE_ROWS_PER_SLICE = 64;
const NOISE_SIZE = 256;

const PI = Math.PI;
const TAU = PI * 2;

let cachedAtlas = null;
let atlasBakeStarted = false;
let cachedNoiseTex = null;
const pendingMaterials = new Set();

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep01(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function createHash(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3D 值噪声（无接缝、无极区失真）
function hash3(ix, iy, iz) {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  return lerp(
    lerp(lerp(c000, c100, ux), lerp(c010, c110, ux), uy),
    lerp(lerp(c001, c101, ux), lerp(c011, c111, ux), uy),
    uz,
  );
}

function fbm3(x, y, z, octaves) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function ridged3(x, y, z, octaves) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let o = 0; o < octaves; o++) {
    const n = 1.0 - Math.abs(noise3(x * freq, y * freq, z * freq) * 2.0 - 1.0);
    sum += amp * n * n;
    freq *= 2.12;
    amp *= 0.52;
  }
  return sum;
}

// 预置多尺度火山口目录（单位球面点位 + 角半径）
const CALDERAS = (() => {
  const rng = createHash(0x43796742); // 'CygB'
  const list = [];
  for (let k = 0; k < 26; k++) {
    const z = rng() * 1.72 - 0.86;
    const rxy = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = rng() * TAU;
    list.push({
      x: rxy * Math.cos(phi),
      y: z,
      z: rxy * Math.sin(phi),
      rad: k < 6 ? 0.14 + rng() * 0.08 : 0.045 + rng() * 0.06,
      magma: k < 9 ? 1.0 : 0.45 + rng() * 0.4,
    });
  }
  return list;
})();

function getAlignedNoiseTexture(THREE) {
  if (cachedNoiseTex) return cachedNoiseTex;
  const rng = createHash(0x6c617661); // 'lava'
  const base = new Uint8Array(NOISE_SIZE * NOISE_SIZE);
  for (let i = 0; i < base.length; i++) {
    base[i] = Math.floor(rng() * 256);
  }
  const rgba = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const idx = y * NOISE_SIZE + x;
      const sx = (x - 37 + NOISE_SIZE) & 255;
      const sy = (y - 17 + NOISE_SIZE) & 255;
      const idxG = sy * NOISE_SIZE + sx;
      const o = idx * 4;
      rgba[o] = base[idx];
      rgba[o + 1] = base[idxG];
      rgba[o + 2] = base[(idx + 113) & 65535];
      rgba[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(rgba, NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cachedNoiseTex = tex;
  return tex;
}

function sampleCygnusBSurface(nx, ny, nz) {
  // 域扭曲的板块玄武岩地壳与断层山脊
  const wx = fbm3(nx * 2.2 + 4.1, ny * 2.2, nz * 2.2, 3);
  const wy = fbm3(nx * 2.2, ny * 2.2 + 9.3, nz * 2.2, 3);
  const wz = fbm3(nx * 2.2, ny * 2.2, nz * 2.2 + 13.7, 3);

  const px = nx + (wx - 0.5) * 0.42;
  const py = ny + (wy - 0.5) * 0.42;
  const pz = nz + (wz - 0.5) * 0.42;

  const macro = fbm3(px * 3.1 + 1.2, py * 3.1 - 0.7, pz * 3.1 + 2.4, 4);
  const ridges = ridged3(px * 4.6 + 6.4, py * 4.6, pz * 4.6 - 3.1, 4);
  const plateCrack = Math.abs(noise3(px * 5.2 + 3.0, py * 5.2 - 2.0, pz * 5.2) * 2.0 - 1.0);
  const fineCrack = Math.abs(noise3(px * 12.5, py * 12.5 + 8.0, pz * 12.5 - 4.0) * 2.0 - 1.0);

  let elev = 0.28 + macro * 0.44 + ridges * 0.34;
  // 板块张裂槽谷：深度向下开裂
  const mainRift = 1.0 - smoothstep01(0.015, 0.135, plateCrack);
  const branchRift = (1.0 - smoothstep01(0.02, 0.11, fineCrack)) * (0.35 + 0.65 * (1.0 - macro));
  let heat = Math.max(mainRift * 0.95, branchRift * 0.62);
  elev -= mainRift * 0.28 + branchRift * 0.12;

  // 火山口环形隆起与炽热熔岩湖芯
  let halo = mainRift * 0.55 + branchRift * 0.35;
  for (let c = 0; c < CALDERAS.length; c++) {
    const cal = CALDERAS[c];
    const dot = nx * cal.x + ny * cal.y + nz * cal.z;
    if (dot < 0.72) continue;
    const ang = Math.acos(Math.min(1, dot));
    const u = ang / cal.rad;
    if (u >= 2.2) continue;
    const rim = Math.exp(-Math.pow((u - 1.0) / 0.28, 2.0)) * 0.24;
    const pit = (1.0 - smoothstep01(0.25, 0.88, u)) * 0.26;
    const lake = (1.0 - smoothstep01(0.18, 0.72, u)) * cal.magma;
    elev = elev + rim - pit;
    heat = Math.max(heat, lake);
    halo = Math.max(halo, (1.0 - smoothstep01(0.4, 1.45, u)) * 0.7 * cal.magma);
  }

  // 地壳反照率（含高岭灰砾、玄武暗岩与热蚀硫斑）
  const grit = fbm3(nx * 14.0, ny * 14.0, nz * 14.0, 2);
  const crust = clamp01(0.22 + ridges * 0.42 + grit * 0.22 - mainRift * 0.15);

  return {
    elev: clamp01(elev),
    crust,
    heat: clamp01(heat),
    halo: clamp01(halo),
  };
}

function scheduleCygnusBAtlasBake(THREE) {
  if (cachedAtlas || atlasBakeStarted) return;
  if (typeof window === 'undefined') return;
  atlasBakeStarted = true;

  const data = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
  let row = 0;

  const finishBake = () => {
    const tex = new THREE.DataTexture(data, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    cachedAtlas = tex;
    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uAtlas.value = tex;
        mat.uniforms.uHasAtlas.value = 1.0;
        mat.needsUpdate = true;
      }
    }
    pendingMaterials.clear();
  };

  const stepBake = () => {
    const endRow = Math.min(row + BAKE_ROWS_PER_SLICE, ATLAS_HEIGHT);
    for (let j = row; j < endRow; j++) {
      const lat = (j / (ATLAS_HEIGHT - 1) - 0.5) * PI;
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);
      for (let i = 0; i < ATLAS_WIDTH; i++) {
        const lon = (i / ATLAS_WIDTH - 0.5) * TAU;
        const nx = cosLat * Math.sin(lon);
        const ny = sinLat;
        const nz = cosLat * Math.cos(lon);
        const s = sampleCygnusBSurface(nx, ny, nz);

        const o = (j * ATLAS_WIDTH + i) * 4;
        data[o] = Math.round(s.elev * 255);
        data[o + 1] = Math.round(s.crust * 255);
        data[o + 2] = Math.round(s.heat * 255);
        data[o + 3] = Math.round(s.halo * 255);
      }
    }
    row = endRow;
    if (row < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
    } else {
      finishBake();
    }
  };

  setTimeout(stepBake, 16);
}

function createFallbackAtlas(THREE) {
  const px = new Uint8Array([115, 78, 36, 42]);
  const tex = new THREE.DataTexture(px, 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX_SHADER = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vLocalSunB;
varying vec3 vViewDir;

uniform vec3 uLight;

void main() {
  vLocalPos = position;
  vLocalNormal = normalize(normal);
  mat3 invModel = transpose(mat3(modelMatrix));
  vLocalSunB = normalize(invModel * normalize(uLight));
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vViewDir = normalize(invModel * (cameraPosition - worldPos.xyz));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718

varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vLocalSunB;
varying vec3 vViewDir;

uniform sampler2D uAtlas;
uniform sampler2D uNoiseTex;
uniform float uHasAtlas;
uniform float uWeatherTime;

float sq(float x) {
  return x * x;
}

float spow(float x, float e) {
  return pow(max(x, 1e-5), e);
}

vec3 srgbToLin(vec3 c) {
  return vec3(spow(c.x, 2.2), spow(c.y, 2.2), spow(c.z, 2.2));
}

vec2 dirToEquirect(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 + lat / PI);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z + u.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.y, rg.x, u.z);
}

vec4 fetchSurface(vec3 dir) {
  if (uHasAtlas > 0.5) {
    return texture2D(uAtlas, dirToEquirect(dir));
  }
  float ridge = 1.0 - abs(noise3D(dir * 5.0) * 2.0 - 1.0);
  float crack = clamp(1.0 - ridge * 2.2, 0.0, 1.0);
  return vec4(0.35 + 0.4 * ridge, 0.3 + 0.25 * ridge, crack * 0.8, crack * 0.5);
}

float marchSelfShadow(vec3 N, vec3 rayLight, float hC) {
  float cosL = dot(N, rayLight);
  if (cosL <= -0.04) return 0.0;
  vec3 tanProj = rayLight - N * cosL;
  float projLen = length(tanProj);
  if (projLen < 0.08) return 1.0;
  vec3 stepDir = tanProj / projLen;
  float tanSlope = max(cosL, 0.04) / projLen;
  float stepArc = 0.0034;
  float occ = 0.0;
  for (int k = 1; k <= 8; k++) {
    float fk = float(k);
    vec3 probe = normalize(N + stepDir * (fk * stepArc));
    float hProbe = fetchSurface(probe).r;
    float rayH = hC + fk * stepArc * tanSlope * 1.1;
    occ = max(occ, clamp((hProbe - rayH) * 5.5, 0.0, 1.0));
  }
  return 1.0 - occ * 0.82;
}

void main() {
  vec3 N = normalize(vLocalNormal);
  vec3 V = normalize(vViewDir);
  vec3 sunB = normalize(vLocalSunB);

  // 伴星 A（约 34° 分离角并随时间微摆，模拟双星系统双本影交错）
  float sway = uWeatherTime * 0.025;
  vec3 orthoAxis = normalize(cross(abs(sunB.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), sunB));
  vec3 upOrtho = normalize(cross(sunB, orthoAxis));
  vec3 sunA = normalize(sunB * 0.829 + orthoAxis * (0.52 * cos(sway)) + upOrtho * (0.19 + 0.14 * sin(sway)));

  // 切线基
  vec3 refUp = abs(N.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(refUp, N));
  vec3 B = normalize(cross(N, T));

  vec4 surf = fetchSurface(N);
  float hC = surf.r;

  float eps = 0.0022;
  float hE = fetchSurface(normalize(N + T * eps)).r;
  float hW = fetchSurface(normalize(N - T * eps)).r;
  float hN = fetchSurface(normalize(N + B * eps)).r;
  float hS = fetchSurface(normalize(N - B * eps)).r;

  float micro = (noise3D(N * 30.0) - 0.5) * 0.07;
  float dE = clamp((hE - hW) * 16.5 + micro, -0.85, 0.85);
  float dN = clamp((hN - hS) * 16.5 - micro * 0.65, -0.85, 0.85);
  vec3 bumpN = normalize(N - T * dE - B * dN);

  // 双星独立自阴影（B 蓝白冷光 + A 琥珀暖光）
  float shadowB = marchSelfShadow(N, sunB, hC);
  float shadowA = marchSelfShadow(N, sunA, hC);

  float diffB = clamp(dot(bumpN, sunB), 0.0, 1.0) * shadowB;
  float diffA = clamp(dot(bumpN, sunA), 0.0, 1.0) * shadowA;

  // 玄武岩反照色盘
  float crust = surf.g;
  vec3 basaltLow = srgbToLin(vec3(0.075, 0.070, 0.078));
  vec3 basaltHigh = srgbToLin(vec3(0.32, 0.28, 0.26));
  vec3 albedo = mix(basaltLow, basaltHigh, crust);
  albedo *= 0.90 + 0.18 * noise3D(N * 26.0);

  // cygnus-b/index.js 原始光源色：B = #8cdfff, A = #ffba7e (lum 0.72)
  vec3 colB = srgbToLin(vec3(0.549, 0.875, 1.0));
  vec3 colA = srgbToLin(vec3(1.0, 0.729, 0.494)) * 0.72;

  vec3 litRock = albedo * (colB * diffB * 1.15 + colA * diffA * 0.95 + srgbToLin(vec3(0.025, 0.018, 0.022)));

  // 岩脊对太阳的镜面玄武反光（黑曜石光泽）
  vec3 H_B = normalize(sunB + V);
  float specB = spow(clamp(dot(bumpN, H_B), 0.0, 1.0), 28.0) * shadowB * crust * 0.22;
  litRock += colB * specB;

  // 脉动熔岩通道与热辐射自发光（热核 -> 亮橙 -> 暗赤冷却壳）
  float pulse = 0.86 + 0.14 * sin(uWeatherTime * 1.35 + surf.b * 6.28 + noise3D(N * 11.0) * 3.1);
  float heat = clamp(surf.b * pulse, 0.0, 1.0);
  float halo = surf.a * (0.78 + 0.22 * pulse);

  vec3 darkRed = srgbToLin(vec3(0.52, 0.07, 0.02));
  vec3 brightOrange = srgbToLin(vec3(1.0, 0.36, 0.04));
  vec3 whiteCore = srgbToLin(vec3(1.0, 0.82, 0.42));

  vec3 magmaGlow = mix(darkRed, brightOrange, clamp(heat * 1.65, 0.0, 1.0));
  magmaGlow = mix(magmaGlow, whiteCore, spow(clamp((heat - 0.58) / 0.42, 0.0, 1.0), 1.4));

  float heatMask = clamp(heat * 1.25, 0.0, 1.0);
  vec3 col = mix(litRock, magmaGlow * 1.55, heatMask);
  col += brightOrange * halo * 0.24 * (1.0 - heatMask * 0.6);

  // 火山灰稀薄热霾散射边缘（暗面透红余晖，昼面微蓝热尘）
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = spow(1.0 - ndv, 3.8);
  vec3 dayRim = colB * clamp(dot(N, sunB) * 0.5 + 0.2, 0.0, 1.0) * 0.32;
  vec3 warmRim = colA * clamp(dot(N, sunA) * 0.5 + 0.2, 0.0, 1.0) * 0.26;
  vec3 emberRim = srgbToLin(vec3(0.85, 0.24, 0.05)) * 0.16;
  col += (dayRim + warmRim + emberRim) * fresnel;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function isCygnusBOrbit(target, state) {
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

export function createCygnusBOrbitGlobe(THREE, radius) {
  if (!THREE || !(Number.isFinite(radius) && radius > 0)) {
    throw new RangeError(`createCygnusBOrbitGlobe: invalid radius ${radius}`);
  }

  const fallbackTex = createFallbackAtlas(THREE);
  const atlasTex = cachedAtlas || fallbackTex;
  const noiseTex = getAlignedNoiseTexture(THREE);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(0.6, 0.25, 0.76).normalize() },
      uAtlas: { value: atlasTex },
      uNoiseTex: { value: noiseTex },
      uHasAtlas: { value: cachedAtlas ? 1.0 : 0.0 },
      uWeatherTime: { value: 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    lights: false,
    toneMapped: true,
  });

  if (!cachedAtlas) {
    pendingMaterials.add(material);
    scheduleCygnusBAtlasBake(THREE);
  }

  material.addEventListener?.('dispose', () => {
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cygnus-b-native-globe';
  mesh.userData = {
    cygnusBNativeOrbit: true,
    nativeTrueFormGlobe: true,
  };
  return mesh;
}
