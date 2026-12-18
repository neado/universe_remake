/**
 * Argos II（card-ii · Carina d 冷青冰裂板块卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/card-ii/render.js`：
 * - 分层冰壳褶皱板块（plates/fold/ridges）、螺旋倾斜双缝海蓝冰隙裂谷带（seam/rift）
 * - 板块间暗丝网脉（filaments）、斑驳浅褐风化冰面与 3 倍频无接缝 3D 撞击坑
 * - 深冰灰蓝到亮冰青白的冷冽色调与纤细临边蓝光，严格限幅微法线
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-ii';
const ROUTE_ID = 'atlas-orbit:card-ii';
const NOISE_SIZE = 256;

function createRng(seed = 0x42acd27) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x42acd27);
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
 * 判断当前 07/09 目标是否为 Carina d 的卫星 Argos II（card-ii）。
 */
export function isArgosIIOrbit(target, state) {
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

float evalCraterGrid(vec3 p) {
  vec3 cell = floor(p);
  float x = n3(cell + vec3(0.5));
  vec3 delta = fract(p) - 0.5 + vec3(0.13, -0.11, 0.08) * (x - 0.5);
  float r = length(delta) / (0.17 + 0.22 * x);
  float rim = exp(-sq((r - 0.83) / 0.093));
  return (0.29 * rim - 0.58 * (1.0 - smoothstep(0.2, 0.85, r)) + 0.14 * exp(-sq(r * 6.0))) * smoothstep(0.16, 0.64, x);
}

// 评估中低频冰岩板块地貌 (height, tint, rift, warmAndSeam)；遵循铁律 4，不包含高频沙粒
vec4 samplePlates(vec3 n) {
  vec3 q = n + vec3(2.4, 7.1, 1.3);
  float plates = n3(q * 3.8);
  float fold = n3(q * 9.0 + plates * 0.77);
  float ridges = n3(q * 22.0 + fold * 1.11);
  float flake = n3(q * 36.0 + ridges * 0.5);

  float base = 0.44 * plates + 0.34 * fold + 0.16 * ridges + 0.06 * flake;

  float seam = fract(1.62 * q.y + 0.52 * q.x - 0.29 * q.z + 0.17 * (fold - 0.5) + 0.054 * (ridges - 0.5) + 0.012 * (flake - 0.5)) - 0.5;
  float rift = exp(-sq(seam / 0.016)) + 0.55 * exp(-sq((seam + 0.044) / 0.011));
  float filaments = exp(-sq((0.54 - ridges + 0.113 * (flake - 0.5)) / 0.046));
  float slab = exp(-sq((0.46 - plates + 0.21 * (fold - 0.5)) / 0.039));

  // 中低频陨坑（剔除 55x 超高频坑，防止法线黑斑）
  float crater = evalCraterGrid(q * 5.4) + 0.34 * evalCraterGrid(q * 16.8);

  float h = (base - 0.5) * 0.028 - 0.0022 * rift + 0.0014 * slab - 0.0008 * filaments + 0.011 * crater;
  float tint = sat((base - 0.25) * 1.69 + 0.27 * crater - 0.16 * filaments);
  float seamLip = exp(-sq((seam - 0.018) / 0.006));
  return vec4(h, tint, sat(0.82 * rift + 0.28 * slab), seamLip);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 pl = samplePlates(p);
  float hC = pl.x;
  float tint = pl.y;
  float riftMask = sat(pl.z);
  float seamLip = pl.w;

  // 柔和限幅切线微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = samplePlates(normalize(p + t1 * eps)).x;
  float h2 = samplePlates(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.3) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.55);

  // 高频细纹与冰砂只调制反照率
  vec3 q = p + vec3(2.4, 7.1, 1.3);
  float plates = n3(q * 3.8);
  float fold = n3(q * 9.0 + plates * 0.77);
  float ridges = n3(q * 22.0 + fold * 1.11);
  float sand = n3(p * 120.0);

  vec3 iceDark = srgbToLin(vec3(0.185, 0.255, 0.395));
  vec3 iceBright = srgbToLin(vec3(0.795, 0.88, 0.988));
  vec3 paint = mix(iceDark, iceBright, tint);
  paint = mix(paint, srgbToLin(vec3(0.093, 0.226, 0.36)), sat(riftMask * 0.94));
  paint += srgbToLin(vec3(0.21, 0.175, 0.139)) * smoothstep(0.52, 0.83, plates) * smoothstep(0.28, 0.57, ridges);
  paint += (0.06 * seamLip + 0.06 * (sand - 0.5));

  float mu = dot(N, sun);
  float day = max(0.0, mu);
  float rawSlope = max(0.0, dot(nDetail, sun));
  float slope = mix(day, rawSlope, 0.72) * smoothstep(-0.08, 0.08, mu);

  float viewN = sat(dot(N, toEye));
  float edge = spow(1.0 - viewN, 3.0);
  float glint = spow(sat(dot(nDetail, normalize(sun + toEye))), 24.0) * 0.14;

  // 严格对应 card-ii/render.js L106-109 光照色调
  vec3 ambDir = normalize(vec3(0.57, 0.74, 0.42));
  vec3 ambient = srgbToLin(vec3(0.024, 0.043, 0.091)) + srgbToLin(vec3(0.05, 0.071, 0.13)) * max(0.0, dot(N, ambDir));
  vec3 direct = srgbToLin(vec3(0.985, 0.992, 1.0)) * paint * (0.37 * day + 0.75 * slope);
  vec3 col = ambient * (0.39 + paint * 0.83) + (direct + glint * day);
  col += edge * srgbToLin(vec3(0.05, 0.091, 0.18)) * (0.25 + day);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Argos II (card-ii) 原生 07/09 真身球体 */
export function createArgosIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'card-ii-native-globe';
  mesh.userData = {
    argosIINativeOrbit: true,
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
