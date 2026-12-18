/**
 * Keel I（carc-i · Carina c 中央峰放射坑链岩月）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/carc-i/terrain.mjs` 与 `optics.mjs`：
 * - 6 座标志性撞击盆地：含 (-6°,10°) 高耸中央峰主坑、(122°,18°) 亮放射纹坑与 (-91°,-23°) 古盆地
 * - 8 连珠斜向撞击坑链（lon 15°+5.3i, lat -20°-3.2i）及全 3D 无接缝多尺度陨石坑群
 * - 暖赭棕到银白石高地反照，配浅蓝微光月缘散射及微弱 Carina c 暖橙红补光
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-c';
const BODY_ID = 'carc-i';
const ROUTE_ID = 'atlas-orbit:carc-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x4b45454c) {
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
  const rand = createRng(0x4b45454c);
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
 * 判断当前 07/09 目标是否为 Carina c 的卫星 Keel I（carc-i）。
 */
export function isKeelIOrbit(target, state) {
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

float fbm4(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * (n3(p) - 0.5);
    p = p * 2.05 + vec3(7.1, 13.3, 5.9);
    a *= 0.54;
  }
  return s;
}

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估单一撞击结构 (deltaH, deltaAlbedo)，严格对应 terrain.mjs impact()
vec2 evalImpact(vec3 p, float lonDeg, float latDeg, float rad, float depth, float ray, float roll) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  float reach = rad * (ray > 0.01 ? 3.7 : 1.45);
  if (cosA < cos(min(3.14159, reach))) return vec2(0.0);

  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float phi = atan(dot(rel, t2), dot(rel, t1)) + roll;

  float planar = acos(cosA) / rad;
  float d = planar * (1.0 + 0.021 * sin(5.0 * phi) + 0.013 * sin(13.0 * phi) + 0.012 * cos(27.0 * phi));
  float dh = 0.0;
  float da = 0.0;

  if (d < 1.45) {
    float floorMask = sat((0.983 - d) * 2.3);
    float lip = max(0.0, 1.0 - abs(d - 1.0) * 4.7);
    float peak = rad > 0.097 ? max(0.0, 1.0 - d * 3.9) : 0.0;
    float terraces = rad > 0.07 ? 0.042 * sin(49.0 * d) * floorMask * (1.0 - floorMask) * 4.0 : 0.0;
    dh += depth * (sq(lip) * 0.31 - floorMask * (0.87 + 0.13 * floorMask) + peak * 0.81 + terraces);
    da += 0.18 * lip - 0.071 * floorMask + 0.23 * peak;
  }

  if (ray > 0.01 && d > 0.92 && d < 3.7) {
    float streak = max(0.0, 0.54 * cos(phi * 27.0 + sin(phi * 43.0) * 0.8) + 0.5 * sin(phi * 45.0) + 0.41 * cos(phi * 112.0));
    da += ray * sq((3.7 - d) / 2.78) * (0.15 + streak);
  }

  return vec2(dh, da);
}

// 采样用于计算微法线的中低频高程与反照率 (height, albedo)；不混入 >50 沙砾噪点
vec2 sampleTerrain(vec3 p) {
  float nMacro = fbm4(p * 3.4);
  float nMid = fbm4(p * 11.0 + vec3(4.2));
  float h = 0.014 * nMacro + 0.006 * nMid;
  float alb = 0.50 + 0.28 * nMacro + 0.11 * nMid;

  vec2 acc = vec2(0.0);
  // terrain.mjs L66-71 6 座标志性撞击盆地
  acc += evalImpact(p, -6.0, 10.0, 0.242, 0.024, 0.24, 0.4);
  acc += evalImpact(p, 122.0, 18.0, 0.138, 0.017, 0.68, 1.9);
  acc += evalImpact(p, -91.0, -23.0, 0.281, 0.025, 0.04, 3.1);
  acc += evalImpact(p, -75.0, -33.0, 0.202, 0.021, 0.0, 4.7);
  acc += evalImpact(p, 143.0, -38.0, 0.193, 0.016, 0.22, 2.3);
  acc += evalImpact(p, -146.0, 58.0, 0.140, 0.019, 0.17, 5.2);

  // 8 连珠撞击坑链 (lon 15 + 5.3i, lat -20 - 3.2i)
  vec3 chainAnchor = dirFromLonLatDeg(33.5, -31.2);
  if (dot(p, chainAnchor) > 0.72) {
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      acc += evalImpact(
        p,
        15.0 + fi * 5.3,
        -20.0 - fi * 3.2 + 0.55 * sin(fi * 1.9),
        0.038 + 0.016 * fract(sin(fi * 7.3) * 4375.5),
        0.0085, 0.0, fi
      );
    }
  }

  // 3D 多尺度中小型陨坑场
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.5 : 22.0;
    float dp = oct == 0 ? 0.007 : 0.003;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.40) {
      vec3 cOff = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.1)) * 0.46 + 0.27;
      float d = length(cf - cOff) / (0.14 + 0.12 * fract(rv * 23.1));
      if (d < 1.38) {
        float fl = sat((0.97 - d) * 2.3);
        float lip = max(0.0, 1.0 - abs(d - 1.0) * 4.7);
        acc.x += dp * (sq(lip) * 0.31 - fl * 0.87);
        acc.y += 0.14 * lip - 0.05 * fl;
      }
    }
  }

  return vec2(h + acc.x, sat(alb + acc.y));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 ter = sampleTerrain(p);
  float hC = ter.x;
  float alb = ter.y;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.65);

  // 高频岩屑纹理仅参与反照率
  float fineGrit = (n3(p * 82.0) - 0.5) * 0.06;
  alb = sat(alb + fineGrit);

  float cosSun = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, cosSun);
  float mixedInc = mix(smoothInc, rawInc, 0.72);
  float sunlight = smoothstep(-0.08, 0.06, cosSun);
  float direct = sunlight * spow(mixedInc, 0.56);

  float occ = 0.79 + 0.21 * smoothstep(-0.027, 0.004, hC);
  float rho = 0.47 + alb * 0.91;

  // 严格对应 optics.mjs L104-120 光照色调
  vec3 scatter = srgbToLin(vec3(0.078, 0.098, 0.146)) * (0.24 + 0.76 * max(0.0, cosSun + 0.72));
  vec3 fillDir = normalize(vec3(-1.0, 0.28, 0.02));
  vec3 fill = srgbToLin(vec3(0.25, 0.092, 0.047)) * spow(max(0.0, dot(nDetail, fillDir)), 1.8);
  vec3 rock = mix(srgbToLin(vec3(0.75, 0.62, 0.52)), srgbToLin(vec3(0.99, 0.96, 0.92)), smoothstep(0.22, 0.94, alb));
  vec3 sunTint = srgbToLin(vec3(0.96, 0.98, 1.03));

  vec3 col = rho * occ * (rock * sunTint * direct + scatter + fill);
  col = col / (1.0 + 0.30 * col);

  float viewN = sat(dot(N, toEye));
  float limb = spow(1.0 - viewN, 4.0) * (0.11 + 0.36 * max(0.0, cosSun));
  col += limb * srgbToLin(vec3(0.35, 0.64, 0.91));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Keel I (carc-i) 原生 07/09 真身球体 */
export function createKeelIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'carc-i-native-globe';
  mesh.userData = {
    keelINativeOrbit: true,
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
