/**
 * Beacon I（velac-i · Vela c 浅蓝外逸层冰陨月）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/velac-i/index.js` 月球剖面与色板：
 * - 冰灰蓝月面（#c9edf5 -> #6388b6 -> #2c4672 -> #182742），覆满椭圆浅盆冰坑与亮霜坑缘
 * - 淡青蓝稀薄指数外逸层月缘辉光（#73c7eb / #93c9df）
 * - 纯 3D 球面 GLSL + 对齐偏移 256×256 DataTexture 噪声晶格，严守 5 条 GLSL 铁律
 */

const SYSTEM_ID = 'vela-pulsar';
const PARENT_ID = 'vela-c';
const BODY_ID = 'velac-i';
const ROUTE_ID = 'atlas-orbit:velac-i';
const NOISE_SIZE = 256;

function createRng(seed = 0xbec041) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xbec041);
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
 * 判断当前 07/09 目标是否为 Vela c 的卫星 Beacon I（velac-i）。
 */
export function isBeaconIOrbit(target, state) {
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

// 评估浅冰陨坑月表 (height, basinFloor, rimFrost)
vec3 sampleIceSurface(vec3 p) {
  float macro = (n3(p * 3.5) - 0.5) * 0.6 + (n3(p * 8.5 + vec3(2.1)) - 0.5) * 0.35;
  float mid = (n3(p * 19.0 + vec3(5.3)) - 0.5) * 0.18;
  float h = 0.08 * macro + 0.03 * mid;

  float floorMask = 0.0;
  float rimFrost = 0.0;
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 6.5 : 15.0;
    float wt = oct == 0 ? 1.0 : 0.55;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 31991.713);
    if (rv > 0.35) {
      vec3 off = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 71.9)) * 0.44 + 0.28;
      // 稍微呈椭圆拉伸，对应 velac-i/index.js L89 ry = 0.65 rx
      vec3 delta = (cf - off) * vec3(1.0, 1.35, 1.0);
      float rad = 0.14 + 0.14 * fract(rv * 19.3);
      float d = length(delta) / rad;
      if (d < 1.35) {
        float fl = sat((0.92 - d) * 2.4);
        float rim = exp(-sq((d - 1.0) / 0.14));
        h += wt * (0.042 * rim - 0.068 * fl);
        floorMask = max(floorMask, fl * wt * 0.72);
        rimFrost = max(rimFrost, rim * wt * 0.85);
      }
    }
  }

  return vec3(h, floorMask, rimFrost);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 surf = sampleIceSurface(p);
  float hC = surf.x;
  float floorMask = surf.y;
  float rimFrost = surf.z;

  // 柔和限幅切线梯度的微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0045;
  float h1 = sampleIceSurface(normalize(p + t1 * eps)).x;
  float h2 = sampleIceSurface(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频霜粉仅调反照率
  float frostGrain = (n3(p * 74.0) - 0.5) * 0.08;
  float baseTone = sat(0.55 + hC * 2.2 + frostGrain);

  // 严格对应 velac-i/index.js L82-90 冰灰蓝渐变与暗斑坑壁色板
  vec3 paleIce = srgbToLin(vec3(0.788, 0.929, 0.961)); // #c9edf5
  vec3 midBlue = srgbToLin(vec3(0.388, 0.533, 0.714)); // #6388b6
  vec3 deepSlate = srgbToLin(vec3(0.173, 0.275, 0.447)); // #2c4672
  vec3 basinCol = srgbToLin(vec3(0.169, 0.267, 0.384)); // #2b4462
  vec3 rimCol = srgbToLin(vec3(0.675, 0.784, 0.843));   // #acc8d7

  vec3 iceCol = mix(deepSlate, midBlue, smoothstep(0.18, 0.58, baseTone));
  iceCol = mix(iceCol, paleIce, smoothstep(0.55, 0.92, baseTone));
  iceCol = mix(iceCol, basinCol, sat(floorMask * 0.58));
  iceCol = mix(iceCol, rimCol, sat(rimFrost * 0.65));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.08, mu);

  float viewN = sat(dot(N, toEye));
  float limb = spow(1.0 - viewN, 3.2);
  vec3 nightIce = srgbToLin(vec3(0.094, 0.153, 0.259)) * 0.35; // #182742
  vec3 sunCol = srgbToLin(vec3(0.88, 0.96, 1.05));

  vec3 col = iceCol * (nightIce + sunCol * (0.06 + 1.05 * spow(lit, 0.74)));
  // 外逸层稀薄月缘微光 (#73c7eb / #93c9df)
  vec3 exosphere = mix(srgbToLin(vec3(0.451, 0.780, 0.922)), srgbToLin(vec3(0.576, 0.788, 0.875)), smoothstep(-0.2, 0.6, mu));
  col += exosphere * limb * (0.28 + 0.62 * smoothstep(-0.25, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Beacon I (velac-i) 原生 07/09 真身球体 */
export function createBeaconIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBeaconIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'velac-i-native-globe';
  mesh.userData = {
    beaconINativeOrbit: true,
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
