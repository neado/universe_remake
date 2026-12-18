/**
 * 海卫八普罗透斯（proteus · 太阳系海王星最大不规则内卫星）原生 07+09 真身球体模块
 *
 * 结合 JPL NAIF 三轴超椭球轮廓（`src/scene/proteus-limb.js` A=218, B=208, C=201）
 * 与 `src/scene/proteus-observation.js`（法罗斯 Pharos 巨型撞击盆地）：
 * - 深炭灰暗淡多面体冰岩大卫星（反照率 ~0.09），配切面脊棱与交错深沟槽（Grooves/Scarps）
 * - 标志性法罗斯（Pharos）巨型平底撞击盆地（中心 (-0.61988, 0.48148, 0.61988)，直径约 255 km）与多尺度陨击坑群
 * - 严格遵守 6 条 GLSL 铁律：零片元 `modelMatrix`、零裸 `pow`、(37, 17) Z 切片对齐、高频仅入反照率
 */

const NOISE_SIZE = 256;
const AXES = { a: 218, b: 208, c: 201, exp: 2.32 };

function createRng(seed = 0x9407e05) {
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
  const rand = createRng(0x9407e05);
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

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
attribute vec3 aUnitDir;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(aUnitDir);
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
  float a = 0.50;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.06 + vec3(9.3, 15.1, 6.7);
    a *= 0.51;
  }
  return s;
}

// 评估 Pharos 巨型撞击盆地（对应 proteus-observation.js L71-82）
vec2 evalPharosBasin(vec3 p, float broad, float mid) {
  vec3 basinAxis = normalize(vec3(-0.61988, 0.48148, 0.61988));
  float angular = length(p - basinAxis);
  if (angular > 0.96) return vec2(0.0);
  float d = angular / 0.602 + 0.090 * broad + 0.025 * mid;
  float lipRange = (d - 0.96) / 0.146;
  float lip = exp(-sq(lipRange));
  float floorEdge = sat((d - 0.39) / 0.56);
  float floorBowl = 1.0 - floorEdge * floorEdge * (3.0 - 2.0 * floorEdge);
  return vec2(0.105 * lip - 0.22 * floorBowl, lip * 0.16 - floorBowl * 0.12);
}

// 宏观炭灰多面体脊棱、深沟槽与 Pharos 盆地（freq > 50 高频碎屑不入此函数）
vec4 evalTerrain(vec3 p) {
  float broad = fbm4(p * 3.8 + vec3(2.2, 1.4, 3.7));
  float mid = fbm4(p * 11.0 + vec3(broad * 1.5));

  // 多面体切面脊棱与交错深构造沟槽（Scarps & Grooves）
  float scarpA = abs(dot(p, normalize(vec3(0.58, 0.42, -0.70))) - 0.14 + broad * 0.18);
  float scarpB = abs(dot(p, normalize(vec3(-0.36, -0.78, 0.51))) + 0.22 - mid * 0.12);
  float scarpC = abs(dot(p, normalize(vec3(0.76, -0.44, 0.48))) - 0.08 + broad * 0.14);
  float groove = min(scarpA, min(scarpB, scarpC));
  float trough = exp(-sq(groove / 0.028));
  float ridgeCrest = exp(-sq((groove - 0.042) / 0.020));

  vec2 pharos = evalPharosBasin(p, broad, mid);
  float outsidePharos = 0.55 + 0.45 * smoothstep(0.15, 0.65, length(p - normalize(vec3(-0.61988, 0.48148, 0.61988))));

  // 多尺度暗岩撞击坑群
  float pitH = 0.0;
  float pitA = 0.0;
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 6.6 : 15.8;
    float wt = oct == 0 ? 0.115 : 0.050;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.38) {
      vec3 off = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.3)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.12 * fract(rv * 29.1));
      if (u < 1.35) {
        float bowl = 1.0 - smoothstep(0.42, 0.95, u);
        float rim = exp(-sq((u - 0.92) / 0.16));
        pitH += outsidePharos * wt * (0.20 * rim - 0.34 * bowl);
        pitA += outsidePharos * (0.11 * rim - 0.07 * bowl);
      }
    }
  }

  float h = broad * 0.15 + mid * 0.065 + pharos.x + pitH - trough * 0.095 + ridgeCrest * 0.048;
  float tone = sat(0.50 + broad * 0.85 + mid * 0.45 + pharos.y + pitA + ridgeCrest * 0.12 - trough * 0.16);
  return vec4(h, tone, trough, ridgeCrest);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = evalTerrain(p);
  float hC = ter.x;
  float tone = ter.y;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalTerrain(normalize(p + t1 * eps)).x;
  float h2 = evalTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.38) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.50);

  // 高频炭灰风化砾石仅调制反照率（遵循铁律 4）
  float gravel = n3(p * 64.0) - 0.5;
  float grit = n3(p * 136.0) - 0.5;

  // 深炭灰暗淡冰岩色调
  vec3 charcoal = srgbToLin(vec3(0.14, 0.15, 0.17));
  vec3 ashGrey = srgbToLin(vec3(0.36, 0.39, 0.42));
  vec3 albedo = mix(charcoal, ashGrey, smoothstep(0.16, 0.88, tone + 0.14 * gravel + 0.08 * grit));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.10, mu);
  float viewZ = sat(dot(N, toEye));

  // 无大气深暗小卫星 Lommel-Seeliger 散射
  float scatter = mix(incidence, 2.0 * incidence / max(0.30, incidence + viewZ + 0.18), 0.48);
  vec3 nightFloor = srgbToLin(vec3(0.020, 0.025, 0.036)) * (0.55 + 0.40 * (1.0 - viewZ));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.65), 0.54, 1.0);

  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.04, 1.02, 1.00)) * scatter * 1.10) * ao;
  col += srgbToLin(vec3(0.022, 0.026, 0.034)) * spow(1.0 - viewZ, 4.0) * (0.20 + 0.80 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建海卫八普罗透斯（proteus）原生 07/09 真身球体 */
export function createSolarProteusGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarProteusGlobe: invalid radius ${radius}`);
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

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const posAttr = geometry.attributes.position;
  const normAttr = geometry.attributes.normal;
  const unitDirs = new Float32Array(posAttr.count * 3);
  const scale = radius / AXES.a;
  const slope = (x) => Math.sign(x) * (Math.abs(x) ** (AXES.exp - 1));
  const pharosAxis = new THREE.Vector3(-0.61988, 0.48148, 0.61988).normalize();
  const vDir = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  // 复刻 JPL 三轴超椭球块状体形 + Pharos 盆地微微实体凹陷，并用解析法线保持零接缝
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = normAttr.getX(i);
    const y = normAttr.getY(i);
    const z = normAttr.getZ(i);
    unitDirs[i * 3] = x;
    unitDirs[i * 3 + 1] = y;
    unitDirs[i * 3 + 2] = z;

    const dx = slope(x);
    const dy = slope(y);
    const dz = slope(z);
    const r = scale / ((x * dx + y * dy + z * dz) ** (1 / AXES.exp));

    vDir.set(x, y, z);
    const ang = vDir.distanceTo(pharosAxis);
    let dent = 1.0;
    if (ang < 0.65) {
      const t = ang / 0.602;
      const bowl = Math.max(0, 1 - Math.min(1, t * t));
      dent = 1.0 - 0.036 * bowl + 0.010 * Math.exp(-(((t - 0.96) / 0.146) ** 2));
    }
    posAttr.setXYZ(i, AXES.a * x * r * dent, AXES.c * y * r * dent, AXES.b * z * r * dent);
    nVec.set(dx / AXES.a, dy / AXES.c, dz / AXES.b).normalize();
    normAttr.setXYZ(i, nVec.x, nVec.y, nVec.z);
  }
  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.computeBoundingSphere();

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'proteus-native-globe';
  mesh.userData = {
    solarProteusNative: true,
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
