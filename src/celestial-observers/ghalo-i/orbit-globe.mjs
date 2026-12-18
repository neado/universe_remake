/**
 * Horizon I（ghalo-i · 吸积尘环巨星卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/ghalo-i/illustration.js` 与 `model.js`：
 * - 暖象牙金沙岩质无大气月面（sRGB 基准 #dec8a4 / #e9d9b6），暗侧带冷灰青底色
 * - 3 座带长射线溅射纹（ejecta rays）的主地标撞击盆地与多尺度 3D 陨石坑分布
 * - 全程 3D 球面无接缝 GLSL + (37, 17) Z 切片对齐 256×256 DataTexture 噪声晶格，无外部贴图或 DOM 依赖
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-halo';
const BODY_ID = 'ghalo-i';
const ROUTE_ID = 'atlas-orbit:ghalo-i';
const NOISE_SIZE = 256;

function createRng(seed = 0xdec8a4) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xdec8a4);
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

/**
 * 判断当前 07/09 目标是否为吸积尘环巨星的卫星 Horizon I（ghalo-i）。
 */
export function isHorizonIOrbit(target, state) {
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

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.50;
  for (int i = 0; i < 3; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.07 + vec3(9.7, 5.3, 13.1);
    a *= 0.51;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估主地标撞击盆地与射线溅射扇面（对应 illustration.js L14 & L66-69）
vec2 evalLandmarkCrater(vec3 p, float lon, float lat, float rad, float fine) {
  vec3 center = dirFromLonLat(lon, lat);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 3.2))) return vec2(0.0);

  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float phi = atan(dot(rel, t2), dot(rel, t1));

  // 略微椭圆化的环形山廓（对应 illustration.js L19 (y-cy)*1.13）
  float d = acos(cosA) / rad * (1.0 + 0.055 * cos(2.0 * phi) + 0.03 * fine);
  float dh = 0.0;
  float da = 0.0;

  if (d < 1.52) {
    float bowl = exp(-sq(d) * 3.4);
    float rim = exp(-sq((d - 0.89) / 0.185));
    float peak = exp(-sq(d / 0.16)) * 0.18 * sat((rad - 0.12) * 5.0);
    dh += rad * (-0.52 * bowl + 0.17 * rim + peak);
    da += 0.16 * rim - 0.09 * bowl + 0.08 * peak;
  }

  if (d > 0.95 && d < 3.2) {
    float rayAngle = 28.0 * phi + fine * 3.0;
    float rayFan = spow(max(0.0, cos(rayAngle)), 14.0);
    float radialFade = sat((3.2 - d) / 2.25);
    da += rayFan * radialFade * 0.32;
  }

  return vec2(dh, da);
}

// 宏观高度与反照率场（高频 >50 噪点不进此处，遵循铁律 4）
vec2 sampleMacroTerrain(vec3 p) {
  float macro = fbm3(p * 3.4 + vec3(2.4, 1.8, 0.9));
  float mid = fbm3(p * 7.5 + vec3(5.1, 3.2, 4.7));
  float detail = n3(p * 21.0 + vec3(3.1, 0.7, 2.2)) - 0.5;
  float h = macro * 0.18 + mid * 0.08 + detail * 0.045;
  float a = 0.52 + macro * 0.36 + mid * 0.16 + detail * 0.12;

  vec2 lm = vec2(0.0);
  lm += evalLandmarkCrater(p, -0.32, -0.30, 0.24, mid);
  lm += evalLandmarkCrater(p, 0.38, 0.18, 0.17, macro);
  lm += evalLandmarkCrater(p, 0.16, 0.54, 0.21, detail);
  lm += evalLandmarkCrater(p, -2.15, 0.24, 0.20, mid);
  lm += evalLandmarkCrater(p, 2.42, -0.36, 0.18, macro);

  // 3D 程序化多尺度陨石坑群（对应 illustration.js 27 处中小型陨坑）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.5 : 18.0;
    float wt = oct == 0 ? 0.12 : 0.055;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.36) {
      vec3 off = vec3(fract(rv * 17.3), fract(rv * 41.9), fract(rv * 83.7)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.13 * fract(rv * 29.1));
      if (u < 1.48) {
        float bowl = exp(-sq(u) * 3.4);
        float rim = exp(-sq((u - 0.89) / 0.19));
        lm.x += wt * (-0.52 * bowl + 0.17 * rim);
        lm.y += 0.10 * rim - 0.06 * bowl;
      }
    }
  }

  h += lm.x;
  a = clamp(a + lm.y + h * 0.42, 0.20, 1.0);
  return vec2(h, a);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 macro = sampleMacroTerrain(p);
  float hC = macro.x;
  float alb = macro.y;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.41);

  // 高频岩尘细粒仅作用于反照率
  float grit = n3(p * 88.0) - 0.5;
  alb = clamp(alb + 0.08 * grit, 0.18, 1.0);

  // 对应 illustration.js L84 暖沙金月面色调
  vec3 mareSand = srgbToLin(vec3(0.62, 0.54, 0.44));
  vec3 highlandGold = srgbToLin(vec3(1.04, 0.95, 0.80));
  vec3 albedoCol = mix(mareSand, highlandGold, smoothstep(0.24, 0.88, alb));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.06, 0.08, mu);
  float viewZ = sat(dot(N, toEye));

  // 无大气粗糙月面 Lommel-Seeliger-like 散射与冷暗底色
  float day = spow(incidence, 0.73);
  float scatter = 0.72 + 0.24 / (0.32 + viewZ + incidence);
  float specularRim = max(0.0, incidence - 0.62) * 0.18;
  vec3 nightFloor = srgbToLin(vec3(0.065, 0.095, 0.125)) * (0.58 + 0.35 * (1.0 - viewZ));
  vec3 col = albedoCol * (nightFloor + day * scatter * 0.96 + specularRim);
  col += srgbToLin(vec3(0.04, 0.036, 0.030)) * spow(1.0 - viewZ, 4.0) * (0.25 + 0.75 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Horizon I (ghalo-i) 原生 07/09 真身球体 */
export function createHorizonIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'ghalo-i-native-globe';
  mesh.userData = {
    horizonINativeOrbit: true,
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
