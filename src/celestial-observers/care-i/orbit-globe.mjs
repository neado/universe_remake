/**
 * Keel Ice（care-i · Carina e 霜原冰脊暗纹卫星）原生 07+09 真身球体模块（2K/三轴正交精雕升舱版）
 *
 * 严格移植自 `src/celestial-observers/care-i/model.js` 与 `index.js` 三态冰壳地貌构造：
 * - 第 0 帧：零延迟 256×256 `(37, 17)` 切片表兜底即时渲染（Node 冒烟 < 15ms）；
 * - 浏览器端空闲异步分片烘焙 `1024×1024` 原装 `geology(x, y)` & `measure(..., 0.48, 0.58, 'depth')` 正交圆盘精雕图；
 * - 片元执行三轴正交圆盘无缝混合（Triplanar Disk Blend，杜绝球面侧缘拉丝）、切平面法线重构与 8 步地形自阴影。
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-e';
const BODY_ID = 'care-i';
const ROUTE_ID = 'atlas-orbit:care-i';

const DISK_SIZE = 1024;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedDiskTex = null;
let diskReady = false;
let diskScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x43415245) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x43415245);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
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

const limit = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hashLine(n) {
  const q = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return q - Math.floor(q);
}

function noise2Cpu(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let a = x - i;
  let b = y - j;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  const n00 = hashLine(i + j * 197);
  const n10 = hashLine(i + 1 + j * 197);
  const n01 = hashLine(i + (j + 1) * 197);
  const n11 = hashLine(i + 1 + (j + 1) * 197);
  return (n00 * (1 - a) + n10 * a) * (1 - b) + (n01 * (1 - a) + n11 * a) * b;
}

/** 严格移植 care-i/model.js L20-40 geology(x,y) 与 measure(..., 0.48, 0.58, 'depth') */
function bakeKeelDiskRows(pixels, size, yStart, yEnd) {
  const grainParam = 0.48;
  const coverParam = 0.58;
  const inBand = 0.86;

  for (let py = yStart; py < yEnd; py++) {
    const rawY = ((py + 0.5) / size) * 2 - 1;
    for (let px = 0; px < size; px++) {
      const rawX = ((px + 0.5) / size) * 2 - 1;
      const d2 = rawX * rawX + rawY * rawY;
      // 柔和限幅畸变，避免 Triplanar 边缘在圆盘角落处硬跳变
      const warp = 1 + 0.12 * Math.min(d2, 1.15);
      const x = rawX * warp;
      const y = rawY * warp;

      const fine = noise2Cpu(x * 27 + 10, y * 27 + 4);
      const broad = noise2Cpu(x * 3 + 7, y * 3 + 9);
      const z = y - 0.5 + 0.34 * x + 0.073 * Math.sin(11 * x) + 0.065 * Math.sin(4 * x);
      const w = x - 0.29 - 0.36 * y + 0.1 * Math.sin(7 * y + 1);

      const tDark1 = z / 0.048;
      const tDark2 = (z - 0.14) / 0.035;
      const tCrest = w / 0.24;
      const dark = 0.73 * Math.exp(-tDark1 * tDark1) + 0.25 * Math.exp(-tDark2 * tDark2);
      const crest = 0.38 * Math.exp(-tCrest * tCrest);
      const vein = 0.035 * Math.pow(Math.max(0, Math.sin(25 * z + 5 * broad)), 11);
      const texture = limit(0.63 * broad + 0.37 * fine + vein);

      const g = limit((0.28 + 0.52 * grainParam) * (0.55 + 0.5 * texture) + crest);
      const c = limit((0.06 + dark) * coverParam);
      const iceContinuum = 0.91 - 0.23 * g + 0.08 * (texture - 0.5);
      const particleContinuum = 0.19 + 0.14 * texture;
      const iceRatio = Math.exp(-(0.27 + 1.6 * g) * inBand);
      const cont = (1 - c) * iceContinuum + c * particleContinuum;
      const refl = (1 - c) * iceContinuum * iceRatio + c * particleContinuum * (1 + 0.14 * inBand);
      const depth = limit(1 - refl / cont);

      const off = (py * size + px) * 4;
      pixels[off] = Math.round(texture * 255);
      pixels[off + 1] = Math.round(limit(dark) * 255);
      pixels[off + 2] = Math.round(limit(crest / 0.5) * 255);
      pixels[off + 3] = Math.round(depth * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证 Keel Ice 圆盘烘焙 */
export function bakeKeelIceDiskSync(size = 128) {
  const pixels = new Uint8Array(size * size * 4);
  bakeKeelDiskRows(pixels, size, 0, size);
  return pixels;
}

function scheduleDiskUpgrade(THREE) {
  if (diskReady || diskScheduled) return;
  if (typeof window === 'undefined') return;
  diskScheduled = true;

  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!pixels) {
      pixels = new Uint8Array(DISK_SIZE * DISK_SIZE * 4);
    }
    const yEnd = Math.min(DISK_SIZE, nextRow + CHUNK_ROWS);
    bakeKeelDiskRows(pixels, DISK_SIZE, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < DISK_SIZE) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, DISK_SIZE, DISK_SIZE, THREE.RGBAFormat);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    cachedDiskTex = tex;
    diskReady = true;
    for (const mat of pendingMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uDiskTex.value = tex;
      mat.uniforms.uHasDisk.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 16);
}

/**
 * 判断当前 07/09 目标是否为 Carina e 的卫星 Keel Ice（care-i）。
 */
export function isKeelIceOrbit(target, state) {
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
uniform sampler2D uDiskTex;
uniform float uHasDisk;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格按 (37, 17) Z 切片对齐查 256×256 表（仅供第 0 帧兜底及极细冰霜反照调制）
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 rot2(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// 三轴正交圆盘无缝混合（Triplanar Disk Blend）：彻底杜绝 2D 正交模型圆盘在侧面和极区的拉丝伪影
vec4 fetchTriplanarDisk(vec3 p) {
  vec3 pn = normalize(p);
  vec3 w = pow(max(abs(pn), vec3(1e-5)), vec3(6.0));
  w /= (w.x + w.y + w.z);

  // 各轴正交投影面稍微错开视角与缩放，形成无缝连贯的全球裂纹与冰脊网
  vec2 uvZ = clamp(pn.xy * 0.44 + 0.5, vec2(0.01), vec2(0.99));
  vec2 uvX = clamp(rot2(vec2(-pn.z * sign(pn.x + 1e-5), pn.y), 0.72) * 0.44 + 0.5, vec2(0.01), vec2(0.99));
  vec2 uvY = clamp(rot2(vec2(pn.x, -pn.z * sign(pn.y + 1e-5)), -1.14) * 0.44 + 0.5, vec2(0.01), vec2(0.99));

  vec4 dX = texture2D(uDiskTex, uvX);
  vec4 dY = texture2D(uDiskTex, uvY);
  vec4 dZ = texture2D(uDiskTex, uvZ);
  return dX * w.x + dY * w.y + dZ * w.z;
}

float heightProxy(vec4 diskVal) {
  float tex = diskVal.r;
  float dark = diskVal.g;
  float crest = diskVal.b * 0.5;
  return 0.012 * (tex - 0.5) + 0.022 * crest - 0.016 * dark;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewN = sat(dot(N, toEye));

  vec3 frostPure = srgbToLin(vec3(0.95, 0.985, 0.89));
  vec3 frostAqua = srgbToLin(vec3(0.49, 0.84, 0.79));
  vec3 ridgeCyan = srgbToLin(vec3(0.22, 0.62, 0.68));
  vec3 lineaBrown = srgbToLin(vec3(0.21, 0.16, 0.145));
  vec3 deepOcean = srgbToLin(vec3(0.086, 0.28, 0.38));

  if (uHasDisk < 0.5) {
    float broad = n3(p * 3.0 + 7.0);
    float fine = n3(p * 14.0 + 4.0);
    float tex = sat(0.63 * broad + 0.37 * fine);
    float linea = exp(-sq((p.y + 0.34 * p.x + 0.07 * sin(11.0 * p.x)) / 0.06));
    float ridge = exp(-sq((p.x - 0.36 * p.y - 0.1) / 0.24)) * 0.38;
    float g = sat(0.50 * (0.55 + 0.50 * tex) + ridge);
    float c = sat(0.06 + linea * 0.58);
    vec3 iceCol = mix(frostPure, frostAqua, smoothstep(0.32, 0.88, g));
    iceCol = mix(iceCol, ridgeCyan, sat(ridge * 0.45));
    vec3 darkImp = mix(deepOcean, lineaBrown, smoothstep(0.18, 0.68, linea));
    vec3 albedo = mix(iceCol, darkImp, sat(c * 0.88));
    float lit = max(0.0, mu) * smoothstep(-0.10, 0.08, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.032, 0.068, 0.115)) + srgbToLin(vec3(0.96, 0.99, 1.04)) * (0.06 + 1.02 * spow(lit, 0.78)));
    col += srgbToLin(vec3(0.18, 0.52, 0.66)) * spow(1.0 - viewN, 3.6) * (0.20 + 0.65 * smoothstep(-0.25, 0.45, mu));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 cVal = fetchTriplanarDisk(p);
  float tex = cVal.r;
  float dark = cVal.g;
  float crest = cVal.b * 0.5;
  float depthMask = cVal.a;
  float hC = heightProxy(cVal);

  // 球面切平面温和微法线重建
  vec3 upRef = abs(p.y) > 0.89 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = heightProxy(fetchTriplanarDisk(p + t1 * eps)) - heightProxy(fetchTriplanarDisk(p - t1 * eps));
  float h2 = heightProxy(fetchTriplanarDisk(p + t2 * eps)) - heightProxy(fetchTriplanarDisk(p - t2 * eps));
  vec3 slope = clamp((t1 * h1 + t2 * h2) / (2.0 * eps), vec3(-1.35), vec3(1.35));
  vec3 nDetail = normalize(N - slope * 0.78);

  // 8 步短距自阴影，增强水冰脊峰与暗纹谷地立体明暗反差
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.55) {
    float march = 0.0055;
    for (int i = 0; i < 8; i++) {
      float hRay = heightProxy(fetchTriplanarDisk(p + sun * march));
      float gap = hC + march * mu - hRay + 0.0005;
      castShade = min(castShade, smoothstep(-0.0030, 0.0014, gap));
      march *= 1.48;
    }
    castShade = mix(0.28, 1.0, castShade);
  }

  float g = sat(0.52 * (0.55 + 0.50 * tex) + crest);
  float c = sat(0.06 + dark * 0.72);
  float frostMicro = (n3(p * 82.0) - 0.5) * 0.075;

  vec3 iceCol = mix(frostPure, frostAqua, smoothstep(0.32, 0.88, g));
  iceCol = mix(iceCol, ridgeCyan, sat(crest * 0.55 + depthMask * 0.16));
  iceCol *= clamp(0.88 + 0.20 * (tex - 0.5) + frostMicro, 0.65, 1.15);

  vec3 darkImpurity = mix(deepOcean, lineaBrown, smoothstep(0.18, 0.68, dark));
  vec3 albedo = mix(iceCol, darkImpurity, sat(c * 0.88));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.76) * castShade * smoothstep(-0.10, 0.08, mu);
  float spec = spow(sat(dot(nDetail, normalize(sun + toEye))), 28.0) * smoothstep(-0.05, 0.1, mu) * (1.0 - c * 0.65) * castShade;
  float fresnel = spow(1.0 - viewN, 3.6);

  vec3 starTint = srgbToLin(vec3(0.96, 0.99, 1.04));
  vec3 nightIce = srgbToLin(vec3(0.032, 0.068, 0.115));

  vec3 col = albedo * (nightIce + starTint * (0.06 + 1.02 * spow(lit, 0.78)));
  col += srgbToLin(vec3(0.65, 0.92, 0.96)) * (0.14 * spec);
  col += srgbToLin(vec3(0.18, 0.52, 0.66)) * fresnel * (0.20 + 0.65 * smoothstep(-0.25, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Keel Ice (care-i) 原生 07/09 真身球体 */
export function createKeelIceOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIceOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes().slice(),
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

  const fallbackDisk = new THREE.DataTexture(new Uint8Array([128, 32, 64, 128]), 1, 1, THREE.RGBAFormat);
  fallbackDisk.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uDiskTex: { value: diskReady ? cachedDiskTex : fallbackDisk },
      uHasDisk: { value: diskReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!diskReady) {
    pendingMaterials.add(material);
    scheduleDiskUpgrade(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'care-i-native-globe';
  mesh.userData = {
    keelIceNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    noiseTex.dispose();
    fallbackDisk.dispose();
  });

  return mesh;
}
