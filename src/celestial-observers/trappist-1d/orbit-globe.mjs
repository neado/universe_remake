/**
 * TRAPPIST-1d（trappist-1d · TRAPPIST-1 潮汐锁定晨昏湿地行星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（15 °C 晨昏线薄水汽层、#c28a6b）设定：
 * - 向日半球：长期受潮汐锁定炙烤的赤褐干涸岩石高原、裂谷与古陨石盆地
 * - 晨昏过渡带（Terminator Belt）：浅洼地中蓄积的淡青浅水湿地与湿润暗橄榄绿洲环带
 * - 背日半球：极寒冻结的银青冰盖原野与裂谷霜纹；晨昏处飘浮稀疏薄水汽云丝
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1d';
const ROUTE_ID = 'atlas-orbit:trappist-1d';
const NOISE_SIZE = 256;

function createRng(seed = 0xc28a6b) {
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
  const rand = createRng(0xc28a6b);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1d。
 */
export function isTrappist1dOrbit(target, state) {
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
uniform float uWeatherTime;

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
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.06 + vec3(7.9, 13.3, 4.7);
    a *= 0.51;
  }
  return s;
}

// 宏观陆地、盆地与晨昏过渡地形（高频 >50 颗粒噪点不入此处，遵循铁律 4）
vec4 evalTerrain(vec3 p, vec3 sun) {
  float continent = fbm3(p * 2.6 + vec3(2.1, 0.9, 3.4));
  float ridge = fbm3(p * 7.8 + vec3(continent * 1.4));
  float crag = 1.0 - abs(fbm3(p * 17.5) * 2.0);

  float h = continent * 0.28 + ridge * 0.12 + crag * 0.045;

  // 古撞击盆地（晨昏区盆地蓄水成为浅青湖沼）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 6.4 : 15.0;
    float wt = oct == 0 ? 0.11 : 0.045;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.48) {
      vec3 off = vec3(fract(rv * 15.3), fract(rv * 37.7), fract(rv * 79.1)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.12 * fract(rv * 23.1));
      if (u < 1.35) {
        float bowl = 1.0 - smoothstep(0.52, 0.96, u);
        float rim = exp(-sq((u - 0.96) * 8.0));
        h += wt * (0.18 * rim - 0.34 * bowl);
      }
    }
  }

  // 潮汐锁定分区：向日赤褐高地 (mu > 0.18) / 晨昏带湿地 (-0.08..0.20) / 背日冰原 (mu < -0.10)
  float mu = dot(p, sun);
  float beltMod = mu + 0.12 * continent + 0.05 * ridge;
  float twilightBelt = exp(-sq((beltMod - 0.05) / 0.19));
  float nightIce = 1.0 - smoothstep(-0.18, 0.04, beltMod);
  float wetland = sat(twilightBelt * smoothstep(0.06, -0.08, h));

  return vec4(h, sat(0.5 + continent * 1.8), wetland, nightIce);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = evalTerrain(p, sun);
  float hC = ter.x;
  float plateTone = ter.y;
  float wetland = ter.z;
  float nightIce = ter.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalTerrain(normalize(p + t1 * eps), sun).x;
  float h2 = evalTerrain(normalize(p + t2 * eps), sun).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.30) / gLen : vec3(0.0);
  // 晨昏湿地湖泊表面较平缓
  vec3 nDetail = normalize(N - clampedGrad * (0.45 * (1.0 - 0.72 * wetland)));

  // 高频砂砾纹理仅调反照率
  float grit = n3(p * 84.0) - 0.5;

  // 向日赤褐干涸高地 (#c28a6b) -> 晨昏淡青湿地与浅水 -> 背日银青冰盖
  vec3 aridRed = srgbToLin(vec3(0.64, 0.36, 0.25));
  vec3 ochreSand = srgbToLin(vec3(0.84, 0.58, 0.42));
  vec3 marshTeal = srgbToLin(vec3(0.16, 0.44, 0.46));
  vec3 iceSheet = srgbToLin(vec3(0.72, 0.84, 0.92));

  vec3 groundCol = mix(aridRed, ochreSand, smoothstep(0.18, 0.84, plateTone + 0.14 * grit));
  groundCol = mix(groundCol, marshTeal, sat(wetland * 1.15));
  groundCol = mix(groundCol, iceSheet, sat(nightIce * (0.72 + 0.25 * plateTone)));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.10, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.0);

  // M8V 超冷红矮星微暖照耀
  vec3 m8Star = srgbToLin(vec3(1.16, 0.78, 0.58));
  vec3 nightAmbient = srgbToLin(vec3(0.022, 0.044, 0.082)) * (0.45 + 0.55 * nightIce);
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.62), 0.58, 1.0);

  vec3 col = groundCol * (nightAmbient + m8Star * 0.98 * spow(incidence, 0.68)) * ao;

  // 晨昏带湿地浅水反光
  vec3 halfVec = normalize(sun + toEye);
  float spec = spow(sat(dot(nDetail, halfVec)), 42.0) * wetland * smoothstep(-0.08, 0.18, mu);
  col += srgbToLin(vec3(1.0, 0.74, 0.52)) * spec * 0.36;

  // 晨昏线薄水汽云丝（随 uWeatherTime 缓慢顺风环绕晨昏带漂移）
  vec3 vaporP = p * 4.2 + vec3(uWeatherTime * 0.012, 0.0, -uWeatherTime * 0.009);
  float beltMask = exp(-sq((mu - 0.05) / 0.32));
  float vapor = smoothstep(0.06, 0.34, fbm3(vaporP)) * beltMask;
  vec3 vaporCol = mix(srgbToLin(vec3(0.18, 0.28, 0.38)), srgbToLin(vec3(0.95, 0.82, 0.72)), smoothstep(-0.15, 0.25, mu));
  col = mix(col, vaporCol, vapor * 0.58);

  // 薄水汽层青蓝—暖橙晨昏临边散射
  vec3 rimTint = mix(srgbToLin(vec3(0.42, 0.72, 0.88)), srgbToLin(vec3(0.94, 0.52, 0.30)), exp(-sq(mu * 3.8)));
  col += rimTint * fresnel * (0.12 + 0.88 * smoothstep(-0.26, 0.42, mu)) * 0.48;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1d 原生 07/09 真身球体 */
export function createTrappist1dOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1dOrbitGlobe: invalid radius ${radius}`);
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
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'trappist-1d-native-globe';
  mesh.userData = {
    trappist1dNativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
