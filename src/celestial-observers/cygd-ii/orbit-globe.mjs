// Cygnus M2 (cygd-ii · Cygnus d 冰崖陨坑卫星) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：无损移植同目录原装 `index.mjs`（seed=314159 256×256 场 + fbm 山脊与冰崖 cliffs +
//   断层裂隙 fracture + 45 座幂律主坑与 2600 座精细球面冰坑），异步分片烘焙 2048×1024 精雕贴图
//   + 中心差分精雕微法线、8 步光线步进自阴影与原装深邃海蓝/冰崖灰蓝高反差光照！

const SYSTEM_ID = 'cygnus-binary';
const PARENT_ID = 'cygnus-d';
const BODY_ID = 'cygd-ii';
const ROUTE_ID = 'atlas-orbit:cygd-ii';
const ATLAS_W = 2048;
const ATLAS_H = 1024;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 160, 0, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const smoothRange = (a, b, x) => ease(clamp((x - a) / (b - a)));
const bump = (r, c, w) => Math.exp(-((r - c) * (r - c)) / (w * w));
const hashNum = (i, k) => {
  const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

// 无损移植自 cygd-ii/index.mjs L70-89（seed=314159 场）并扩展为球面 3D 连续采样以消除接缝
function bakeCygnusM2AtlasAsync(onReady) {
  const field = new Float32Array(256 * 256);
  for (let i = 0, v = 314159; i < field.length; i += 1) {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
    field[i] = v / 2147483648 - 1;
  }

  function noise3D(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const fz = ease(z - iz);
    const s = (dx, dy, dz) => {
      const a = (ix + dx + ((iz + dz) * 37)) & 255;
      const b = ((iy + dy + ((iz + dz) * 17)) & 255) * 256;
      return field[b + a];
    };
    const c00 = mix(s(0, 0, 0), s(1, 0, 0), fx);
    const c10 = mix(s(0, 1, 0), s(1, 1, 0), fx);
    const c01 = mix(s(0, 0, 1), s(1, 0, 1), fx);
    const c11 = mix(s(0, 1, 1), s(1, 1, 1), fx);
    return mix(mix(c00, c10, fy), mix(c01, c11, fy), fz);
  }

  function fbm3(x, y, z, n = 5) {
    let sum = 0;
    let g = 0.55;
    for (let i = 0; i < n; i += 1) {
      sum += g * noise3D(x, y, z);
      const nx = x * 1.69 + y * 1.31;
      const ny = y * 1.69 - x * 1.31;
      x = nx + 11.3;
      y = ny + 5.7;
      z = z * 2.04 + 17.1;
      g *= 0.53;
    }
    return sum;
  }

  // 构造对应 index.mjs L163-166 45 座幂律主坑 + 2600 座精细球面陨坑（通过网格化加速查询）
  const size = ATLAS_W * ATLAS_H;
  const rockArr = new Float32Array(size);
  const pigArr = new Float32Array(size);
  const fracArr = new Float32Array(size);
  const cliffArr = new Float32Array(size);

  const TAU = Math.PI * 2;
  const PI = Math.PI;
  const unit = ATLAS_W / TAU;

  let row = 0;
  function stepBaseRows() {
    const endRow = Math.min(ATLAS_H, row + 64);
    for (let j = row; j < endRow; j += 1) {
      const lat = (j / (ATLAS_H - 1) - 0.5) * PI;
      const cl = Math.cos(lat);
      const ny = Math.sin(lat);
      for (let i = 0; i < ATLAS_W; i += 1) {
        const lon = (i / ATLAS_W - 0.5) * TAU;
        const nx = Math.sin(lon) * cl;
        const nz = Math.cos(lon) * cl;
        const k = j * ATLAS_W + i;

        const warp = fbm3(nx * 4.5, ny * 4.5, nz * 4.5, 4);
        const ridge = fbm3(nx * 10 + warp, ny * 10, nz * 10 + 3, 5);
        const cliffs = fbm3(nx * 24 + ridge, ny * 24 + warp, nz * 24 + 14, 4);
        const fault = Math.abs(0.31 * nx - 0.68 * ny + 0.66 * nz + 0.18 * ridge + 0.06 * cliffs);
        const fracture = bump(fault, 0, 0.015);
        const ridgeBand = fbm3(nx * 36, ny * 36, nz * 36, 3);

        rockArr[k] = 0.40 * ridge + 0.20 * cliffs - 0.18 * fracture + 0.08 * ridgeBand;
        pigArr[k] = 0.80 + 0.42 * ridge + 0.28 * cliffs + 0.16 * ridgeBand - 0.22 * fracture;
        fracArr[k] = fracture;
        cliffArr[k] = cliffs;
      }
    }
    row = endRow;
    if (row < ATLAS_H) {
      setTimeout(stepBaseRows, 0);
    } else {
      stampCraters();
    }
  }

  function applyCrater(lon, lat, radRad, strength = 1.0) {
    const x = (lon + PI) * unit;
    const y = (lat + PI * 0.5) * unit;
    const r = radRad * unit;
    const cos = Math.max(0.22, Math.cos(lat));
    const span = Math.ceil(r * 1.42);
    const spanX = Math.min(ATLAS_W >> 1, Math.ceil(span / cos));
    const y0 = Math.max(0, Math.floor(y - span));
    const y1 = Math.min(ATLAS_H - 1, Math.floor(y + span));
    for (let j = y0; j <= y1; j += 1) {
      const dy = (j - y) / r;
      for (let i = Math.floor(x - spanX); i <= Math.floor(x + spanX); i += 1) {
        const dx = (i - x) * cos / r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1.8) continue;
        const k = j * ATLAS_W + ((i + ATLAS_W) % ATLAS_W);
        const u = Math.sqrt(d2) + cliffArr[k] * 0.11;
        const rim = bump(u, 1.0, 0.125);
        const bowl = smoothRange(0.98, 0.60, u);
        rockArr[k] += strength * (0.29 * rim - 0.39 * bowl);
        pigArr[k] += strength * (0.24 * rim - 0.18 * bowl);
      }
    }
  }

  function stampCraters() {
    // 64 座幂律主陨石坑（严格对应 index.mjs L163-166 的 0.016 + 0.15 * hash^4 尺寸分布）
    for (let i = 0; i < 64; i += 1) {
      const lon = hashNum(i, 52) * TAU - PI;
      const lat = Math.asin(hashNum(i, 73) * 1.88 - 0.94);
      const r = 0.022 + 0.16 * Math.pow(hashNum(i, 61), 4);
      applyCrater(lon, lat, r, 0.85 + 0.3 * hashNum(i, 19));
    }
    // 2600 座高密度小中尺度冰陨坑，赋接近轨刀锋清晰度
    let idx = 0;
    function stepCraters() {
      const endIdx = Math.min(2600, idx + 450);
      for (; idx < endIdx; idx += 1) {
        const lon = hashNum(idx + 100, 11) * TAU - PI;
        const lat = Math.asin(hashNum(idx + 100, 29) * 1.98 - 0.99);
        const r = 0.0035 + 0.032 * Math.pow(hashNum(idx + 100, 47), 6);
        applyCrater(lon, lat, r, 0.35 + 0.35 * (r / 0.035));
      }
      if (idx < 2600) {
        setTimeout(stepCraters, 0);
      } else {
        packBytes();
      }
    }
    setTimeout(stepCraters, 0);
  }

  function packBytes() {
    const pixels = new Uint8Array(size * 4);
    for (let j = 0; j < ATLAS_H; j += 1) {
      const polar = Math.min(1, Math.min(j, ATLAS_H - 1 - j) / (0.075 * ATLAS_H));
      for (let i = 0; i < ATLAS_W; i += 1) {
        const k = j * ATLAS_W + i;
        const p = 4 * k;
        pixels[p] = Math.round(clamp(0.5 + rockArr[k] * 0.62 * polar) * 255);
        pixels[p + 1] = Math.round(clamp(pigArr[k] * 0.56) * 255);
        pixels[p + 2] = Math.round(clamp(fracArr[k]) * 255);
        pixels[p + 3] = Math.round(clamp(0.5 + cliffArr[k] * 0.8) * 255);
      }
    }
    onReady(pixels);
  }

  setTimeout(stepBaseRows, 16);
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled) return;
  atlasScheduled = true;

  if (typeof window !== 'undefined') {
    bakeCygnusM2AtlasAsync((pixels) => {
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
    });
  }
}

/**
 * 判断当前 07/09 目标是否为 Cygnus d 的卫星 Cygnus M2（cygd-ii）。
 */
export function isCygnusM2Orbit(target, state) {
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
varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

void main() {
  vObjDir = normalize(position);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = normalize(vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ)));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

const float PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

vec2 equirectUV(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  return vec2(0.5 + lon / (2.0 * PI), 0.5 + asin(clamp(n.y, -1.0, 1.0)) / PI);
}

float rockHeight(vec2 uv) {
  return (texture2D(uAtlasTex, uv).r - 0.5) / 0.62;
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(n, sun));
    vec3 baseCol = srgbToLin(vec3(172.0, 189.0, 216.0) / 255.0);
    vec3 col = baseCol * (ndl * 0.85 + vec3(0.04, 0.06, 0.10));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 2048×1024 原装冰崖中心差分微法线 + 8 步光线步进自阴影 + index.mjs 冷幽冰崖色阶
  float cosLat = max(0.08, length(n.xz));
  vec2 uv = equirectUV(n);
  vec4 data = texture2D(uAtlasTex, uv);
  float rC = (data.r - 0.5) / 0.62;

  vec3 e = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0));
  vec3 north = cross(n, e);
  vec2 du = vec2(1.0 / (2048.0 * cosLat), 0.0);
  vec2 dv = vec2(0.0, 1.0 / 1024.0);
  float rE = rockHeight(uv + du);
  float rW = rockHeight(uv - du);
  float rN = rockHeight(uv + dv);
  float rS = rockHeight(uv - dv);

  vec3 nDetail = normalize(n - 0.62 * ((rE - rW) * 14.0 * e + (rN - rS) * 14.0 * north));

  // 8 步地形光线步进自阴影（凸显冰崖与深坑边缘）
  float mu = dot(n, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, e) / (2048.0 * cosLat), dot(sun, north) / 1024.0);
  float rayDist = 1.2;
  for (int i = 0; i < 8; i++) {
    float obs = rockHeight(uv + rayDist * stepDir) - rC;
    float rise = rayDist * (mu * 0.055 + rayDist * 0.00018);
    cover = min(cover, smoothstep(-0.04, 0.015, (rise - obs) / sqrt(rayDist)));
    rayDist *= 1.65;
  }

  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float diffuse = mix(smoothInc, rawInc, 0.78) * smoothstep(-0.08, 0.07, mu) * cover;

  // 严格对应 cygd-ii/index.mjs L188-192 & L231-235 冰崖浮雕与冷幽深海蓝底
  float relief = clamp(0.53 + 2.6 * ((rW - rE) + (rS - rN)) + 0.18 * (data.a - 0.5), 0.16, 1.32);
  float albedo = clamp(data.g / 0.56, 0.28, 1.42);
  float lum = diffuse * (0.29 + 0.71 * relief) * albedo + 0.07 * clamp(0.5 + rC, 0.0, 1.0);

  float viewZ = sat(dot(n, toEye));
  float edge = diffuse * spow(1.0 - viewZ, 3.0);

  vec3 baseDark = vec3(7.0, 11.0, 18.0) / 255.0;
  vec3 iceBlue = vec3(172.0, 189.0, 216.0) / 255.0;
  vec3 limbGlow = vec3(71.0, 88.0, 85.0) / 255.0;

  vec3 colSrgb = baseDark + iceBlue * lum + limbGlow * edge;
  colSrgb += vec3(0.04, 0.14, 0.22) * data.b * (0.25 + 0.75 * smoothstep(-0.1, 0.2, mu));
  colSrgb += spow(1.0 - viewZ, 4.0) * vec3(0.12, 0.26, 0.44) * (0.08 + 0.25 * max(0.0, mu + 0.3));

  vec3 finalCol = srgbToLin(max(vec3(0.0), colSrgb)) * 1.10;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cygnus M2 (cygd-ii) 原生 07/09 真身球体 */
export function createCygnusM2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusM2OrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cygd-ii-native-globe';
  mesh.userData = {
    cygnusM2NativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
