/**
 * Argos III（card-iii · Carina d 双长放射纹与 16 坑链岩月）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/card-iii/terrain.mjs` 与 `renderer.mjs`：
 * - 5 座标志大坑含 (-0.23, 0.05) 与 (0.95, -0.25) 两座长达 6R 放射羽纹年轻坑（抹平坑内旧地形）
 * - (-0.76, 0.05) 16 连珠斜向撞击坑链 + 全 3D 无接缝多尺度陨石坑群
 * - 深蓝灰暗石与银白高地反照率，配 Carina 蓝白主光与紫蓝极微弱环境补光
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-iii';
const ROUTE_ID = 'atlas-orbit:card-iii';
const NOISE_SIZE = 256;

function createRng(seed = 0x8e92a4) {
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
  const rand = createRng(0x8e92a4);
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
 * 判断当前 07/09 目标是否为 Carina d 的卫星 Argos III（card-iii）。
 */
export function isArgosIIIOrbit(target, state) {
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
    p = p * 2.04 + vec3(5.7, 13.1, 2.9);
    a *= 0.56;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估单一地标撞击结构（按顺序叠加/覆盖已有 H 与 A）
vec2 applyCrater(vec2 ha, vec3 p, float lon, float lat, float r, float rays, float seed) {
  vec3 center = dirFromLonLat(lon, lat);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  float span = r * (rays > 0.5 ? 6.2 : 1.7);
  if (cosA < cos(min(3.14159, span))) return ha;

  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float theta = atan(dot(rel, t2), dot(rel, t1)) + seed;

  float d = acos(cosA) / r;
  float u = d * (1.0 + 0.028 * sin(5.0 * theta) + 0.014 * sin(11.0 * theta) + 0.011 * cos(23.0 * theta + seed));

  float H = ha.x;
  float A = ha.y;
  float depth = min(0.23, 0.044 * spow(r * 326.0, 0.42));

  if (u < 1.65) {
    float rim = exp(-sq(u - 1.0) * 58.0);
    float floorVal = -min(0.92, max(0.0, (0.95 - u) * 2.4));
    float peak = r > 0.055 ? 0.69 * exp(-sq(u) * 38.0) * (0.91 + 0.23 * sin(theta * 4.0)) : 0.0;
    if (rays > 0.5 || r > 0.105) {
      float bury = smoothstep(0.0, 1.0, (1.21 - u) * 3.0);
      H *= 1.0 - 0.82 * bury;
      A *= 1.0 - 0.64 * bury;
    }
    H += depth * (floorVal + peak + 0.53 * rim + 0.09 * cos(u * 41.0) * exp(-sq(u - 0.85) * 21.0));
    A += depth * (0.92 * rim + 0.34 * floorVal) + 0.035 * exp(-sq(u - 1.14) * 17.0);
  }

  if (rays > 0.5 && u > 1.0) {
    float ang = theta + 0.009 * sin(u * 2.0 + theta * 4.0);
    float lobe = spow(0.5 + 0.5 * sin(ang * 13.0 + 1.1 * sin(ang * 4.0)), 3.0);
    float fil = spow(0.5 + 0.5 * cos(ang * 57.0 + sin(ang * 17.0) * 0.9), 3.0);
    float gain = 0.19 + 0.43 * lobe + 0.42 * fil;
    float reach = 3.4 + 2.4 * (0.5 + 0.5 * sin(ang * 7.0 + seed));
    float falloff = max(0.0, 1.0 - (u - 1.0) / (reach - 1.0));
    A += spow(falloff, 1.65) * gain * 0.82;
  }

  return vec2(H, A);
}

// 采样中低频地形 (height, albedo)；严禁混入 >50 沙粒噪点到 height
vec2 sampleLunarTerrain(vec3 p) {
  float polarMask = smoothstep(0.0, 0.25, 1.0 - abs(p.y));
  float nLo = fbm4(p * 3.5);
  float nHi = fbm4(p * 14.0 + vec3(3.1));
  float H = (0.14 * nLo + 0.055 * nHi) * (0.35 + 0.65 * polarMask);
  float A = 0.54 + (0.28 * nLo + 0.12 * nHi) * (0.45 + 0.55 * polarMask);

  vec2 ha = vec2(H, A);

  // 古老与背景 3D 陨石坑场
  vec3 cAnchor = dirFromLonLat(-0.23, 0.05);
  float protectFresh = smoothstep(0.10, 0.15, acos(clamp(dot(p, cAnchor), -1.0, 1.0)));
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.5 : 21.5;
    float wt = oct == 0 ? 0.08 : 0.036;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 43758.5453);
    if (rv > 0.36) {
      vec3 off = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 71.9)) * 0.46 + 0.27;
      float d = length(cf - off) / (0.14 + 0.13 * fract(rv * 19.3));
      if (d < 1.55) {
        float rim = exp(-sq(d - 1.0) * 52.0);
        float fl = -min(0.9, max(0.0, (0.95 - d) * 2.3));
        ha.x += protectFresh * wt * (fl + 0.53 * rim);
        ha.y += protectFresh * wt * (0.85 * rim + 0.3 * fl);
      }
    }
  }

  // terrain.mjs L84-97 五座标志盆地及 16 连坑链
  ha = applyCrater(ha, p, 2.54, 0.15, 0.29, 0.0, 1.2);
  ha = applyCrater(ha, p, -1.22, -0.085, 0.201, 0.0, 2.7);
  ha = applyCrater(ha, p, -0.948, -0.032, 0.116, 0.0, 4.1);
  ha = applyCrater(ha, p, -0.23, 0.05, 0.119, 1.0, 0.8);
  ha = applyCrater(ha, p, 0.95, -0.25, 0.096, 1.0, 3.5);

  vec3 chainAnchor = dirFromLonLat(-0.58, 0.15);
  if (dot(p, chainAnchor) > 0.82) {
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      ha = applyCrater(
        ha, p,
        -0.76 + 0.023 * fi,
        0.05 + 0.013 * fi + 0.004 * sin(fi),
        0.0115 + 0.002 * sin(fi * 2.1),
        0.0, fi
      );
    }
  }

  return vec2(ha.x, sat(ha.y));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 ter = sampleLunarTerrain(p);
  float hC = ter.x;
  float alb = ter.y;

  // 柔和限幅切线梯度的地形法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = sampleLunarTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleLunarTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频岩砂只调反照率
  float grain = n3(p * 95.0) - 0.5;
  vec3 darkRock = srgbToLin(vec3(0.14, 0.16, 0.23));
  vec3 brightHigh = srgbToLin(vec3(0.95, 0.94, 0.96));
  vec3 rock = mix(darkRock, brightHigh, alb);
  rock += srgbToLin(vec3(0.068, 0.047, 0.012)) * grain;

  float mu = dot(N, sun);
  float rawLocal = max(0.0, dot(nDetail, sun));
  float smoothLocal = max(0.0, mu);
  float flux = smoothstep(-0.08, 0.06, mu) * mix(smoothLocal, rawLocal, 0.72);

  // 严格对应 renderer.mjs L121-123 光照与补光色板
  vec3 direct = srgbToLin(vec3(0.94, 0.986, 1.115)) * spow(flux, 0.54);
  float viewZ = sat(dot(N, toEye));
  vec3 fill = srgbToLin(vec3(0.053, 0.065, 0.102)) * (0.6 + 0.4 * viewZ)
    + srgbToLin(vec3(0.045, 0.043, 0.083)) * max(0.0, nDetail.y);

  vec3 col = rock * (direct + fill);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Argos III (card-iii) 原生 07/09 真身球体 */
export function createArgosIIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIIIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'card-iii-native-globe';
  mesh.userData = {
    argosIIINativeOrbit: true,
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
