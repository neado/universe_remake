/**
 * Horizon II（ghalo-ii · 吸积尘环巨星卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/ghalo-ii/shader.mjs`（`impact`, `terrain`, `ice`）与 `model.mjs`：
 * - 蓝灰冰岩折脊、交叉分叉大裂谷与 6 座三维地标撞击盆地
 * - 深钢蓝暗沟与冷冰青白高地反照对比，配冰晶掠角高光、冷蓝环境反射与吸积盘暖橙缘光
 * - 全程 3D 球面无接缝 GLSL + (37, 17) Z 切片对齐 256×256 DataTexture 噪声晶格，无外部贴图或 DOM 依赖
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-halo';
const BODY_ID = 'ghalo-ii';
const ROUTE_ID = 'atlas-orbit:ghalo-ii';
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
/** 复刻 ghalo-ii/model.mjs makeLattice() 的 xorshift32 确定性 256×256 (37, 17) 噪声晶格 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  let seed = 0x49c38e4;
  for (let i = 0; i < data.length; i += 1) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = seed >>> 24;
  }
  for (let y = 0; y < NOISE_SIZE; y += 1) {
    for (let x = 0; x < NOISE_SIZE; x += 1) {
      data[4 * (y * NOISE_SIZE + x) + 1] = data[4 * (((y + 17) & 255) * NOISE_SIZE + ((x + 37) & 255))];
    }
  }
  cachedNoiseBytes = data;
  return cachedNoiseBytes;
}

/**
 * 判断当前 07/09 目标是否为吸积尘环巨星的卫星 Horizon II（ghalo-ii）。
 */
export function isHorizonIIOrbit(target, state) {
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

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sq(float x) { return x * x; }
float soft(float x) { return exp(-x * x); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + i.z * vec2(37.0, 17.0) + f.xy;
  vec2 a = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(a.r, a.g, f.z);
}

float stone(vec3 p) {
  return 0.51 * n3(p)
    + 0.265 * n3(2.04 * p.zxy + 17.0)
    + 0.135 * n3(4.23 * p.yzx + 9.0)
    + 0.07 * n3(8.37 * p + 13.0);
}

float impact(vec3 p, vec3 center, float radius, float jitter) {
  float r = length(p - normalize(center)) / radius + jitter;
  if (r > 1.8) return 0.0;
  float bowl = 1.0 - smoothstep(0.48, 0.97, r);
  float rim = soft((r - 0.97) * 10.7);
  float peak = soft(r * 5.4);
  return radius * (0.053 * rim - 0.089 * bowl + 0.062 * peak + 0.013 * soft((r - 1.13) * 3.7));
}

// 宏观冰岩地貌高度场（严禁混入 freq > 50 的 talus 高频微噪点，保证法线无胡椒盐黑点）
vec4 sampleMacroTerrain(vec3 p) {
  float continent = stone(p * 3.16 + 7.0);
  float fold = stone(p.yzx * 9.7 + continent * 1.8);
  float detail = stone(p.zxy * 24.4 + vec3(fold, continent, fold));
  float bend = fold + 0.31 * (detail - 0.5);

  float lat = p.y * 0.86 + p.x * 0.42;
  float fissure = abs(lat + 0.28 * p.z - 0.31 + 0.24 * (bend - 0.48));
  float fork = abs(0.63 * p.y - 0.67 * p.x - 0.16 + 0.23 * (continent - 0.5) + 0.084 * (bend - 0.47));
  float edge = min(fissure * 0.86, fork);

  float gouge = soft(edge * 78.0) + 0.28 * soft(edge * 19.0);
  float spine = soft((edge - 0.022) * 93.0);
  float streaks = soft((abs(sin(19.0 * lat + 11.0 * continent + 2.0 * bend)) - 0.05) * 7.0)
    * smoothstep(0.25, 0.70, fold);
  float rubble = 1.0 - abs(2.0 * detail - 1.0);
  float shear = soft((fold - 0.48) * 8.0);
  float scarp = 1.0 - abs(2.0 * stone(p * 49.0 + fold * 3.0) - 1.0);

  float terrainH = (continent - 0.5) * 0.036
    + (fold - 0.5) * 0.022
    + (rubble - 0.5) * 0.0045
    + 0.003 * (scarp - 0.5) * shear;

  float j = 0.13 * (detail - 0.5);
  float basins = impact(p, vec3(-0.41, 0.14, 0.82), 0.243, j)
    + impact(p, vec3(0.27, -0.26, 0.78), 0.13, j)
    + impact(p, vec3(-0.24, -0.24, 0.97), 0.069, j)
    + impact(p, vec3(0.40, 0.57, 0.88), 0.116, j)
    + impact(p, vec3(-0.87, 0.19, 0.50), 0.125, j)
    + impact(p, vec3(0.91, -0.10, 0.035), 0.178, j);

  float altitude = terrainH + basins - 0.007 * gouge + 0.003 * spine - 0.003 * streaks;
  return vec4(
    altitude,
    sat(gouge + 0.49 * streaks),
    sat(0.4 * spine + rubble * 0.4 + detail * 0.27),
    continent
  );
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 v = sampleMacroTerrain(p);
  float hC = v.x;

  vec3 upRef = abs(p.y) < 0.91 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.45) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.85);

  // 高频碎岩颗粒仅作用于反照率与冰晶光泽（不进入法线求导）
  float talus = n3(p * 108.0) - 0.5;
  float iceSheen = sat(v.z + 0.35 * talus);

  vec3 deepSlate = srgbToLin(vec3(0.08, 0.14, 0.20));
  vec3 blueIce = srgbToLin(vec3(0.64, 0.79, 0.85));
  vec3 albedo = mix(deepSlate, blueIce, smoothstep(0.27, 0.72, 0.62 * v.w + 0.38 * iceSheen + hC * 4.0));
  albedo *= (1.0 - 0.78 * v.y) * (0.94 + 0.12 * talus);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lambert = mix(smoothNdl, rawNdl, 0.72);
  float key = lambert * smoothstep(-0.11, 0.16, mu);

  float viewZ = sat(dot(N, toEye));
  vec3 H = normalize(sun + toEye);
  float glint = spow(max(0.0, dot(nDetail, H)), 28.0) * smoothstep(0.10, 0.72, iceSheen);
  float frost = spow(1.0 - viewZ, 3.0);

  vec3 keyColor = mix(srgbToLin(vec3(1.12, 0.85, 0.58)), srgbToLin(vec3(1.08, 1.12, 1.18)), sat(mu + 0.12));
  vec3 direct = keyColor * (albedo * spow(key, 0.84) + glint * key * 0.72);
  direct += srgbToLin(vec3(0.95, 0.44, 0.16)) * frost * key * 0.82;

  vec3 fill = srgbToLin(vec3(0.04, 0.09, 0.17)) * (0.28 + 0.72 * sat(dot(nDetail, -sun)));
  vec3 bounce = srgbToLin(vec3(0.11, 0.25, 0.48)) * frost * sat(abs(N.x) * 0.6 + 0.3);
  vec3 col = direct + albedo * (fill + bounce);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Horizon II (ghalo-ii) 原生 07/09 真身球体 */
export function createHorizonIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIIOrbitGlobe: invalid radius ${radius}`);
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

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ghalo-ii-native-globe';
  mesh.userData = {
    horizonIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
