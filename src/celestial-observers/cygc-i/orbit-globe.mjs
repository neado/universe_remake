/**
 * Swan I（cygc-i · Cygnus c 银灰冷青冰岩卫星）原生 07+09 真身球体模块
 *
 * 严格结合 `src/celestial-observers/cygc-i/index.js` 的配色与地貌特征：
 * - 银白高地霜壳（#edf0ed）、浅蓝灰冰原（#bacad9）、风化灰蓝陆架（#788ca4）与暗靛盆地（#3a485c）
 * - 多座带亮白环缘（#e0ecf8）与暗灰底（#61758c）的标志性撞击坑与年轻辐射纹坑，及 3D 多尺度球面陨坑群
 * - 天鹅座双星冷暖双辉照耀，叠加蓝绿海星母星 Cygnus c 的柔和青绿星照补光
 */

const SYSTEM_ID = 'cygnus-binary';
const PARENT_ID = 'cygnus-c';
const BODY_ID = 'cygc-i';
const ROUTE_ID = 'atlas-orbit:cygc-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x5357414e) {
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
  const rand = createRng(0x5357414e);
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
 * 判断当前 07/09 目标是否为 Cygnus c 的卫星 Swan I（cygc-i）。
 */
export function isSwanIOrbit(target, state) {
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
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.06 + vec3(6.7, 13.9, 5.3);
    a *= 0.52;
  }
  return s;
}

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估单座地标撞击坑 (deltaH, deltaAlbedo, ejectaRays)
vec3 evalSwanCrater(vec3 p, float lonDeg, float latDeg, float radRad, float depth, float hasRays) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  float reach = radRad * (hasRays > 0.5 ? 3.2 : 1.55);
  if (cosA < cos(min(3.14159, reach))) return vec3(0.0);

  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float phi = atan(dot(rel, t2), dot(rel, t1));

  float u = (acos(cosA) / radRad) * (1.0 + 0.022 * sin(5.0 * phi + lonDeg) + 0.014 * cos(11.0 * phi));
  float dh = 0.0;
  float da = 0.0;
  float ray = 0.0;

  if (u < 1.50) {
    float rim = exp(-sq((u - 1.0) / 0.14));
    float bowl = sat((0.97 - u) * 2.8);
    float peak = radRad > 0.12 ? exp(-sq(u / 0.18)) * 0.65 : 0.0;
    dh += depth * (0.34 * rim - 0.72 * bowl + peak);
    da += 0.24 * rim - 0.19 * bowl + 0.18 * peak;
  }

  if (hasRays > 0.5 && u > 0.95 && u < 3.2) {
    float fan = max(0.0, 0.55 * sin(phi * 19.0 + lonDeg) + 0.45 * cos(phi * 33.0));
    ray = spow(fan, 2.0) * sat((3.2 - u) / 2.25) * 0.34;
  }

  return vec3(dh, da, ray);
}

// 评估 Swan I 宏观冰岩地形 (height, albedo, frostRidge)；高频微粒不入 height
vec3 sampleTerrain(vec3 p) {
  float macro = fbm4(p * 3.1 + vec3(1.7, 3.3, 0.9));
  float mid = fbm4(p * 9.8 + vec3(4.1, 1.5, 6.2));
  float ridgeNoise = 1.0 - abs(2.0 * n3(p * 14.5 + macro * 1.4) - 1.0);

  // 2 条斜贯冰壳表面的浅裂隙纹理
  float riftA = abs(dot(p, normalize(vec3(0.42, 0.78, -0.46))) + 0.14 * macro + 0.05 * mid);
  float rift = 1.0 - smoothstep(0.008, 0.038, riftA);

  float h = 0.022 * macro + 0.011 * mid + 0.009 * ridgeNoise - 0.018 * rift;
  float alb = sat(0.56 + 0.32 * macro + 0.18 * mid + 0.08 * ridgeNoise - 0.22 * rift);

  vec3 acc = vec3(0.0);
  // 5 座主要特征撞击坑
  acc += evalSwanCrater(p, -22.0, 14.0, 0.24, 0.026, 1.0);
  acc += evalSwanCrater(p, 74.0, -18.0, 0.29, 0.028, 0.0);
  acc += evalSwanCrater(p, 146.0, 26.0, 0.16, 0.020, 1.0);
  acc += evalSwanCrater(p, -112.0, -32.0, 0.21, 0.023, 0.0);
  acc += evalSwanCrater(p, 16.0, 58.0, 0.18, 0.021, 0.0);

  // 黄金角分布风格的多尺度密集撞击坑群（对应 index.js craters）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.2 : 20.5;
    float dp = oct == 0 ? 0.009 : 0.004;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.34) {
      vec3 cOff = vec3(fract(rv * 13.7), fract(rv * 41.9), fract(rv * 83.1)) * 0.46 + 0.27;
      float u = length(cf - cOff) / (0.14 + 0.13 * fract(rv * 23.3));
      if (u < 1.38) {
        float rim = exp(-sq((u - 1.0) / 0.15));
        float bowl = sat((0.97 - u) * 2.8);
        acc.x += dp * (0.34 * rim - 0.72 * bowl);
        acc.y += 0.20 * rim - 0.16 * bowl;
      }
    }
  }

  h += acc.x;
  alb = sat(alb + acc.y + acc.z);
  return vec3(h, alb, ridgeNoise);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 ter = sampleTerrain(p);
  float hC = ter.x;
  float alb = ter.y;
  float ridgeNoise = ter.z;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.60);

  // 高频晶体细砾仅调制反照率
  float micro = (n3(p * 84.0) - 0.5) * 0.075;
  alb = sat(alb + micro);

  // 严格对应 cygc-i/index.js 渐变色谱：#3a485c -> #788ca4 -> #bacad9 -> #edf0ed
  vec3 darkBasin = srgbToLin(vec3(0.227, 0.282, 0.361));
  vec3 slateRegolith = srgbToLin(vec3(0.471, 0.549, 0.643));
  vec3 paleFrost = srgbToLin(vec3(0.729, 0.792, 0.851));
  vec3 pureIce = srgbToLin(vec3(0.929, 0.941, 0.929));

  vec3 base = mix(darkBasin, slateRegolith, smoothstep(0.14, 0.42, alb));
  base = mix(base, paleFrost, smoothstep(0.40, 0.72, alb));
  base = mix(base, pureIce, smoothstep(0.70, 0.95, alb));
  base *= 0.92 + 0.14 * ridgeNoise;

  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float inc = mix(smoothInc, rawInc, 0.72);
  float horizon = smoothstep(-0.06, 0.07, mu);

  float viewZ = sat(dot(N, toEye));
  // 偏 Lommel-Seeliger 的冰岩卫星散射 + 蓝绿海星 Cygnus c 母星青绿补光
  float lambert = spow(inc * horizon, 0.70);
  float scatter = 0.72 + 0.24 / (0.30 + viewZ + inc);

  vec3 starTint = srgbToLin(vec3(0.96, 0.98, 1.04));
  // 来自相反方向母星 Cygnus c 的青绿/海蓝补光
  float parentFacing = sat(dot(nDetail, normalize(vec3(-sun.x * 0.6, 0.35, -sun.z * 0.6))));
  vec3 parentShine = srgbToLin(vec3(0.08, 0.24, 0.30)) * (0.14 + 0.46 * parentFacing);
  vec3 darkSide = srgbToLin(vec3(0.025, 0.044, 0.080)) * (0.55 + 0.45 * (1.0 - viewZ)) + parentShine * 0.36;

  vec3 col = base * (darkSide + starTint * lambert * scatter);

  // 冷冰缘散射（对应 stroke="#d2dff3"）
  float limb = spow(1.0 - viewZ, 3.6);
  col += limb * srgbToLin(vec3(0.32, 0.56, 0.78)) * (0.12 + 0.58 * max(0.0, mu + 0.2));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Swan I (cygc-i) 原生 07+09 真身球体 */
export function createSwanIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSwanIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'cygc-i-native-globe';
  mesh.userData = {
    swanINativeOrbit: true,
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
