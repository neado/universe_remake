/**
 * Argos I（card-i · Carina d 赤道层脊与紫岩盆地卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/card-i/surface.js` 与 `render.js`：
 * - 10 座主要撞击盆地 + 多尺度 3D 陨石坑，以及极地无拉伸 3D 噪声肌理
 * - 标志性赤道细密浅金层状隆起高脊带（Iapetus 式窄脊与高频层理条纹）
 * - 紫灰岩底与粉紫白高地、赤道暖琥珀脊纹、冷紫环境微照与微弱蓝紫边缘散射
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-i';
const ROUTE_ID = 'atlas-orbit:card-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x1704ad) {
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
  const rand = createRng(0x1704ad);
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
 * 判断当前 07/09 目标是否为 Carina d 的卫星 Argos I（card-i）。
 */
export function isArgosIOrbit(target, state) {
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

// 严格对齐 surface.js 锐脊绝对值倍频公式 (z + 0.34*abs(z))
vec2 ridgedRockFbm(vec3 p) {
  float elev = 0.0;
  float rock = 0.0;
  float weight = 1.0;
  for (int i = 0; i < 4; i++) {
    float z = n3(p) * 2.0 - 1.0;
    elev += weight * (z + 0.34 * abs(z));
    rock += weight * (0.75 * z + 0.43 * abs(z));
    p = p * 2.03 + vec3(7.1, 13.3, 5.9);
    weight *= 0.65;
  }
  return vec2(elev, rock) * 0.42;
}

vec3 dirFromTexel(float cx, float cy) {
  float lon = (cx / 1536.0 - 0.5) * 6.28318530718;
  float lat = (cy / 768.0 - 0.5) * 3.14159265359;
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 单座撞击盆地（对应 surface.js basin）
vec2 applyBasin(vec2 er, vec3 p, float cx, float cy, float rPx, float phase) {
  vec3 center = dirFromTexel(cx, cy);
  float r = rPx / 244.462; // 1536 / (2*PI)
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  if (cosA < cos(min(3.14159, r * 1.75))) return er;

  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float ang = atan(dot(rel, t2), dot(rel, t1));

  float d = acos(cosA) / r + 0.027 * er.x + 0.02 * cos(phase + 6.0 * ang);
  if (d > 1.7) return er;

  float relief = min(1.0, sqrt(rPx / 34.0));
  float floorMask = max(0.0, 1.0 - sq(d));
  float rim = exp(-sq(d - 1.0) * 110.0);
  float crown = rPx > 15.0 ? exp(-sq(d) * 60.0) : 0.0;
  float apron = max(0.0, 1.0 - abs(d - 1.14) * 2.0);

  float e = er.x * (1.0 - 0.56 * floorMask) + relief * (0.66 * rim - 0.99 * floorMask + 0.47 * crown + 0.16 * apron);
  float rk = er.y + relief * (0.39 * rim - 0.42 * floorMask + 0.18 * apron);
  return vec2(e, rk);
}

// 采样中低频地貌 (height, material, beltMask)；高频颗粒仅调色不进法线
vec3 sampleArgosTerrain(vec3 p) {
  vec2 er = ridgedRockFbm(p * 3.8);

  // surface.js L52-53 10 座主要撞击盆地
  er = applyBasin(er, p, 763.0, 492.0, 67.0, 0.4);
  er = applyBasin(er, p, 947.0, 322.0, 45.0, 1.9);
  er = applyBasin(er, p, 550.0, 260.0, 87.0, 3.1);
  er = applyBasin(er, p, 1190.0, 546.0, 55.0, 4.7);
  er = applyBasin(er, p, 341.0, 266.0, 53.0, 2.2);
  er = applyBasin(er, p, 219.0, 505.0, 37.0, 5.1);
  er = applyBasin(er, p, 834.0, 612.0, 36.0, 0.9);
  er = applyBasin(er, p, 1310.0, 411.0, 31.0, 3.8);
  er = applyBasin(er, p, 1413.0, 331.0, 49.0, 1.3);
  er = applyBasin(er, p, 444.0, 547.0, 65.0, 4.2);

  // 3D 多尺度中小型陨坑场
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.0 : 19.0;
    float relWt = oct == 0 ? 0.36 : 0.18;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 31991.713);
    if (rv > 0.42) {
      vec3 cOff = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 71.9)) * 0.46 + 0.27;
      float d = length(cf - cOff) / (0.13 + 0.12 * fract(rv * 19.3));
      if (d < 1.5) {
        float fl = max(0.0, 1.0 - sq(d));
        float rim = exp(-sq(d - 1.0) * 85.0);
        er.x = er.x * (1.0 - 0.35 * fl) + relWt * (0.62 * rim - 0.90 * fl);
        er.y += relWt * (0.35 * rim - 0.38 * fl);
      }
    }
  }

  // 赤道 Iapetus 式高隆起窄脊带 (surface.js L78 & moonVertex L108)
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);
  float belt = exp(-abs(lat + 0.008 * sin(3.0 * lon) + 0.005 * er.y) * 35.0);
  float h = 0.042 * er.x + 0.099 * exp(-abs(p.y) * 22.0);
  float mat = sat(0.556 + 0.20 * er.y);
  return vec3(h, mat, belt);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 ter = sampleArgosTerrain(p);
  float hC = ter.x;
  float matG = ter.y;
  float belt = ter.z;

  // 柔和限幅切线微法线，凸显盆地与赤道隆起脊
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = sampleArgosTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleArgosTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.55);

  // 赤道层理高脊精细纹理及岩粒只加入色彩，不污染法线
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);
  float lamina = 0.5 + 0.5 * cos(320.0 * lat + 6.0 * (matG - 0.5) + 3.0 * sin(3.0 * lon));
  float beltSpec = sat(belt * (0.65 + 0.35 * lamina));
  float rockGrain = (n3(p * 88.0) - 0.5) * 0.09;
  matG = sat(matG + rockGrain * (1.0 - 0.5 * belt));

  // 严格移植 render.js L137-146 紫灰石 + 赤道暖琥珀 + 紫蓝光照明
  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float mixedNdl = mix(smoothNdl, rawNdl, 0.72);
  float light = mixedNdl * smoothstep(-0.21, 0.05, mu);

  vec3 bounceDir = normalize(vec3(0.8, 0.26, 0.46));
  float bounce = max(0.0, dot(nDetail, bounceDir));

  vec3 stoneDark = srgbToLin(vec3(0.32, 0.265, 0.41));
  vec3 stoneLight = srgbToLin(vec3(0.964, 0.886, 1.0));
  vec3 stone = mix(stoneDark, stoneLight, matG);
  stone = mix(stone, srgbToLin(vec3(0.986, 0.86, 0.69)), min(1.0, beltSpec * 1.33));

  vec3 ambNight = srgbToLin(vec3(0.118, 0.116, 0.208));
  vec3 bounceTint = srgbToLin(vec3(0.09, 0.091, 0.176));
  vec3 directTint = srgbToLin(vec3(1.15, 1.12, 1.14));

  vec3 col = stone * (ambNight * 0.65 + bounceTint * bounce + directTint * spow(light, 0.72));
  float viewZ = sat(dot(N, toEye));
  col += srgbToLin(vec3(0.088, 0.092, 0.156)) * spow(1.0 - viewZ, 3.0);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Argos I (card-i) 原生 07/09 真身球体 */
export function createArgosIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'card-i-native-globe';
  mesh.userData = {
    argosINativeOrbit: true,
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
