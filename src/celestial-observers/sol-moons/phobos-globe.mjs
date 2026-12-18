/**
 * 火卫一福波斯（phobos · 火星内侧碳质不规则卫星）原生 07+09 真身球体模块
 *
 * 结合 `src/scene/martian-moons.js`（Stickney & Limtoc 精确方向与沟槽形态）与 HiRISE 视觉：
 * - 温和 1.08×0.96×0.90 三轴非球形小行星土豆轮廓，Stickney 处带温和实体凹陷，并自动平滑接缝与极点法线
 * - 深褐灰低反照率碳质小行星基底、标志性斯蒂克尼（Stickney）偏心巨坑与坑壁滑坡条纹 + Limtoc 嵌套次级坑
 * - 环绕球面的两族平行潮汐应力沟槽群（Grooves），严格遵守 6 条 GLSL 铁律
 */

const NOISE_SIZE = 256;
const AXES = [1.08, 0.96, 0.90];
const STICKNEY_DIR = [-0.72256969, 0.16057104, 0.67239124];
const LIMTOC_DIR = [-0.60464113, 0.34858973, 0.71616639];

function createRng(seed = 0x940b05) {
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
  const rand = createRng(0x940b05);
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

/** 平滑 SphereGeometry UV 接缝与两极法线 */
function smoothSphereSeamNormals(geometry, vTmp, sumTmp) {
  const { widthSegments, phiLength, thetaStart, thetaLength } = geometry.parameters;
  if (phiLength !== 2 * Math.PI || thetaStart !== 0 || thetaLength !== Math.PI) return;
  const stride = Math.max(3, Math.floor(widthSegments)) + 1;
  const pos = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let row = 0; row < pos.count; row += stride) {
    const pole = row === 0 || row === pos.count - stride;
    const step = pole ? 1 : stride - 1;
    sumTmp.set(0, 0, 0);
    for (let i = row; i < row + stride; i += step) {
      sumTmp.add(vTmp.fromBufferAttribute(normal, i));
    }
    sumTmp.normalize();
    for (let i = row; i < row + stride; i += step) {
      normal.setXYZ(i, sumTmp.x, sumTmp.y, sumTmp.z);
    }
  }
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
    p = p * 2.05 + vec3(11.3, 6.7, 14.9);
    a *= 0.51;
  }
  return s;
}

float crest(float x, float w) {
  return 1.0 - smoothstep(0.0, w, abs(x));
}

// 平行潮汐应力沟槽家族（移植自 martian-moons.js furrows，严格去除 freq > 50）
float evalFurrowFamily(vec3 p, vec3 axis, float shift, float bendScale, float mid) {
  vec3 refUp = abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tA = normalize(cross(refUp, axis));
  float along = dot(p, tA);
  float crossCoord = dot(p, axis) + shift + bendScale * along * along + 0.012 * mid;
  float channels = crest(crossCoord, 0.016)
    + 0.78 * crest(crossCoord - 0.048, 0.013)
    + 0.66 * crest(crossCoord + 0.064, 0.018)
    + 0.48 * crest(crossCoord + 0.112, 0.013)
    + 0.42 * crest(crossCoord - 0.102, 0.014);
  float chainMask = smoothstep(-0.18, 0.35, fbm4(p * 12.0 + axis * 5.0));
  return channels * (1.0 - smoothstep(0.45, 0.85, abs(along))) * (0.45 + 0.55 * chainMask);
}

// 宏观碳质岩石地形、Stickney/Limtoc 盆地与沟槽群（freq > 50 噪点不入此函数）
vec4 evalTerrain(vec3 p) {
  float broad = fbm4(p * 4.2 + vec3(1.7, 3.1, 0.6));
  float mid = fbm4(p * 14.0 + vec3(broad * 1.6));

  vec3 stickney = normalize(vec3(${STICKNEY_DIR.map((v) => v.toFixed(8)).join(', ')}));
  vec3 limtoc = normalize(vec3(${LIMTOC_DIR.map((v) => v.toFixed(8)).join(', ')}));

  float dStick = length(p - stickney);
  vec3 offset = p - stickney * dot(p, stickney);
  vec3 spoke = offset / max(0.08, length(offset));
  float wall = smoothstep(0.12, 0.28, dStick) * (1.0 - smoothstep(0.42, 0.56, dStick));
  float debris = fbm4(spoke * 14.0 + 2.5 * p + mid * 0.6);
  float slide = wall * debris;
  float shoulder = crest(dStick - 0.48 + 0.04 * mid, 0.11)
    * smoothstep(-0.35, 0.65, dot(spoke, normalize(vec3(0.6, 0.55, 0.35))) + broad * 0.6);

  // Stickney 内缘嵌套坑 Limtoc
  float rLim = 0.1805;
  float dLim = length(p - limtoc) / rLim + 0.05 * mid;
  float limBasin = 1.0 - smoothstep(0.28, 1.0, dLim);
  float limLip = crest(dLim - 0.99, 0.24);

  // 环绕火卫一的潮汐应力沟槽群（避开 Stickney 中心内部）
  float g1 = evalFurrowFamily(p, normalize(vec3(0.09, 0.72, 0.69)), -0.34, 0.03, mid);
  float g2 = evalFurrowFamily(p, normalize(vec3(0.62, -0.77, 0.17)), 0.26, -0.025, broad);
  float g3 = evalFurrowFamily(p, normalize(vec3(-0.42, 0.36, -0.83)), -0.08, 0.02, mid);
  float grooves = sat(g1 + g2 + g3 * 0.75) * smoothstep(0.42, 0.58, dStick);

  // 多尺度暗岩撞击坑群
  float pitH = 0.0;
  float pitA = 0.0;
  float stickWeight = mix(0.25, 1.0, smoothstep(0.32, 0.54, dStick)) * (1.0 - limBasin * 0.85);
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 5.8 : 14.2;
    float wt = oct == 0 ? 0.11 : 0.048;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.38) {
      vec3 off = vec3(fract(rv * 15.7), fract(rv * 39.1), fract(rv * 87.3)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.12 * fract(rv * 23.1));
      if (u < 1.35) {
        float bowl = 1.0 - smoothstep(0.42, 0.95, u);
        float rim = exp(-sq((u - 0.92) / 0.16));
        pitH += stickWeight * wt * (0.20 * rim - 0.34 * bowl);
        pitA += stickWeight * (0.10 * rim - 0.06 * bowl);
      }
    }
  }

  float h = broad * 0.14 + mid * 0.065 + 0.06 * shoulder + 0.04 * slide
    + rLim * (0.048 * limLip - 0.24 * limBasin) - 0.085 * grooves + pitH;
  float exposed = sat(shoulder * 0.82 + 0.42 * limLip + 0.52 * sat(slide + 0.2));
  return vec4(h, exposed, grooves, sat(0.5 + broad * 1.4 + pitA));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = evalTerrain(p);
  float hC = ter.x;
  float exposed = ter.y;
  float grooves = ter.z;
  float tone = ter.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalTerrain(normalize(p + t1 * eps)).x;
  float h2 = evalTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.38) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频碳质风化粉尘仅调反照率
  float dust = n3(p * 76.0) - 0.5;

  // 深褐灰碳质基底与 Stickney 坑壁较浅灰岩碎屑（对应 martian-moons.js L65）
  vec3 darkCarbon = srgbToLin(vec3(0.21, 0.16, 0.135));
  vec3 freshRim = srgbToLin(vec3(0.36, 0.34, 0.32));
  vec3 albedo = mix(darkCarbon, freshRim, exposed) * (0.86 + 0.32 * tone + 0.16 * dust) * (1.0 - 0.22 * grooves);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.10, mu);
  float viewZ = sat(dot(N, toEye));

  // 低反照率小行星 Lommel-Seeliger-like 散射 + 火星暖微反射底光
  float scatter = 0.72 + 0.26 / (0.32 + viewZ + incidence);
  vec3 nightFloor = srgbToLin(vec3(0.024, 0.026, 0.036)) * (0.55 + 0.40 * (1.0 - viewZ));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.65), 0.52, 1.0);

  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.08, 1.01, 0.94)) * spow(incidence, 0.72) * scatter) * ao;
  col += srgbToLin(vec3(0.026, 0.024, 0.024)) * spow(1.0 - viewZ, 4.0) * (0.20 + 0.80 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建火卫一福波斯（phobos）原生 07/09 真身球体 */
export function createSolarPhobosGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarPhobosGlobe: invalid radius ${radius}`);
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
  const unitDirs = new Float32Array(posAttr.count * 3);
  const stickneyDir = new THREE.Vector3(...STICKNEY_DIR).normalize();
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 温和 1.08×0.96×0.90 三轴非球形土豆轮廓 + Stickney 局部真实凹陷
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    let r = radius * (
      1.0
      + 0.036 * Math.sin(vTmp.x * 4.5 + vTmp.y * 2.8)
      + 0.024 * Math.cos(vTmp.z * 6.2 - vTmp.x * 3.9)
    );
    const ang = vTmp.angleTo(stickneyDir);
    if (ang < 0.56) {
      const t = ang / 0.56;
      const bowl = Math.cos(t * Math.PI * 0.5);
      r *= 1.0 - 0.14 * bowl * bowl + 0.018 * Math.exp(-(((t - 0.88) / 0.10) ** 2));
    }
    posAttr.setXYZ(i, vTmp.x * r * AXES[0], vTmp.y * r * AXES[1], vTmp.z * r * AXES[2]);
  }
  posAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.computeVertexNormals();
  smoothSphereSeamNormals(geometry, vTmp, sumTmp);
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
  mesh.name = 'phobos-native-globe';
  mesh.userData = {
    solarPhobosNative: true,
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
