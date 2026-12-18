/**
 * 土卫八伊阿珀托斯（iapetus · 太阳系土星阴阳脸奇异卫星）原生 07+09 真身球体模块
 *
 * 结合 Cassini 探测实测特征与 `src/scene/iapetus-milon.js`（Milon 撞击坑坐标系约定）：
 * - 前导半球（+X 方向）深红褐/暗焦油碳质沉积物卡西尼暗区（Cassini Regio），
 *   与后随半球（-X 方向）高反照率霜白亮冰原（Roncevaux Terra / Saragossa Terra）形成羽状热迁移交界
 * - 沿赤道（y ≈ 0）贯穿高达 20 km 级的标志性锯齿赤道山脊（Equatorial Ridge），在几何轮廓与法线上均有清晰体现
 * - 含 Turgis（卡西尼暗区中心巨型撞击盆地）、Engelier 与 Milon（67.9°N, 270.2°W）等标志性陨击坑
 */

const NOISE_SIZE = 256;

function createRng(seed = 0x1a9e705) {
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
  const rand = createRng(0x1a9e705);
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

/** 平滑 SphereGeometry UV 接缝与两极法线，避免微浮雕位移后出现接缝线 */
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
    p = p * 2.06 + vec3(8.1, 13.7, 5.3);
    a *= 0.51;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估大中型地标撞击盆地（返回 vec2(heightDelta, brightRimEjecta)）
vec2 evalBasin(vec3 p, vec3 center, float chordRad, float wearAmp, float brightRim, float wearNoise) {
  float dist = length(p - center) / chordRad;
  if (dist > 1.55) return vec2(0.0);
  float r = dist + 0.075 * wearNoise;
  float lip = 1.0 - smoothstep(0.0, 0.23, abs(r - 1.0));
  float wall = 1.0 - smoothstep(0.58, 0.96, r);
  float terrace = 1.0 - smoothstep(0.40, 0.66, r);
  float peak = 1.0 - smoothstep(0.04, 0.25, r);
  float dh = (lip * (0.074 + 0.036 * wearNoise) - wall * 0.244 - terrace * 0.065 + peak * 0.098) * wearAmp;
  float ejecta = (lip * 0.45 + peak * 0.35) * brightRim;
  return vec2(dh, ejecta);
}

// 宏观阴阳脸地形、锯齿赤道山脊与大撞击盆地（freq > 50 噪点不入此函数，遵循铁律 4）
vec4 evalTerrain(vec3 p) {
  float broad = fbm4(p * 3.1 + vec3(1.6, 2.4, 0.9));
  float mid = fbm4(p * 8.4 + vec3(broad * 1.4));
  float detail = n3(p * 24.0 + vec3(mid)) - 0.5;

  // 标志性赤道山脊（Equatorial Ridge，Cassini 暗区端最为雄伟，局部断裂成锯齿状峰脊）
  float eqBand = exp(-sq((p.y + 0.015 * sin(atan(p.z, p.x) * 3.0)) / 0.046));
  float ridgeBreak = smoothstep(-0.35, 0.35, fbm4(p * 14.0 + vec3(4.2, 1.1, 7.3)));
  float ridgeCrest = exp(-sq(p.y / 0.018)) * (0.45 + 0.55 * ridgeBreak);
  float cassiniSide = smoothstep(-0.25, 0.45, p.x);
  float eqRidgeH = (eqBand * 0.14 + ridgeCrest * 0.18) * (0.38 + 0.62 * cassiniSide);

  float h = broad * 0.18 + mid * 0.08 + detail * 0.035 + eqRidgeH;

  // 标志性撞击盆地：Turgis (暗区核心巨大盆地)、Engelier、Milon (67.9N, 270.2W)、Gerin
  vec2 bAcc = vec2(0.0);
  bAcc += evalBasin(p, normalize(vec3(0.92, 0.28, 0.26)), 0.36, 0.42, 0.32, mid);         // Turgis
  bAcc += evalBasin(p, normalize(vec3(-0.74, -0.58, 0.34)), 0.31, 0.38, 0.55, broad);     // Engelier
  bAcc += evalBasin(p, vec3(-0.37625352, 0.92653226, 0.00131340), 0.162, 0.34, 0.48, mid); // Milon
  bAcc += evalBasin(p, normalize(vec3(-0.56, -0.68, -0.48)), 0.28, 0.35, 0.50, detail);   // Gerin

  // 3D 多尺度陨石坑群
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.2 : 17.5;
    float wt = oct == 0 ? 0.105 : 0.045;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.40) {
      vec3 off = vec3(fract(rv * 15.7), fract(rv * 39.3), fract(rv * 87.1)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.12 * fract(rv * 23.1));
      if (u < 1.38) {
        float bowl = 1.0 - smoothstep(0.50, 0.96, u);
        float rim = exp(-sq((u - 0.96) * 8.0));
        bAcc.x += wt * (0.20 * rim - 0.32 * bowl);
        bAcc.y += 0.14 * rim;
      }
    }
  }

  h += bAcc.x;

  // Cassini Regio 阴阳脸热迁移羽状边界（+X 为暗区中心，与高纬极区保留霜白冰盖）
  float polarIceBoost = smoothstep(0.62, 0.92, abs(p.y)) * 0.48;
  float plumeEdge = p.x + 0.38 * broad + 0.16 * mid + 0.08 * detail - polarIceBoost;
  float darkRegio = smoothstep(-0.14, 0.16, plumeEdge);
  // 亮区中侵入的暗色热迁移斑点 + 暗区中暴露的小块亮冰坑缘
  float darkSpeckle = smoothstep(0.18, 0.38, mid + 0.35 * broad) * (1.0 - darkRegio) * 0.42;
  float brightCrater = sat(bAcc.y) * 0.55;
  float cassiniMask = sat(darkRegio + darkSpeckle - brightCrater * 0.45);

  return vec4(h, cassiniMask, sat(eqBand + ridgeCrest), sat(0.5 + broad * 1.5));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = evalTerrain(p);
  float hC = ter.x;
  float cassiniMask = ter.y;
  float eqRidgeMask = ter.z;
  float regTone = ter.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = evalTerrain(normalize(p + t1 * eps)).x;
  float h2 = evalTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.40) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频冰尘碎屑仅作用于反照率
  float grit = n3(p * 86.0) - 0.5;

  // Cassini Regio 深红褐焦油暗区 vs Roncevaux Terra 霜白亮冰原
  vec3 tarDark = srgbToLin(vec3(0.11, 0.068, 0.058));
  vec3 rustRegio = srgbToLin(vec3(0.24, 0.145, 0.118));
  vec3 darkCol = mix(tarDark, rustRegio, sat(0.35 + 0.65 * regTone + 0.16 * grit));

  vec3 frostMid = srgbToLin(vec3(0.68, 0.74, 0.80));
  vec3 brightIce = srgbToLin(vec3(0.92, 0.95, 0.97));
  vec3 iceCol = mix(frostMid, brightIce, sat(0.32 + 0.68 * regTone + 0.14 * grit));

  vec3 albedo = mix(iceCol, darkCol, cassiniMask);
  // 赤道山脊顶脊露出的暗岩/微亮冰线对比
  albedo = mix(albedo, mix(brightIce, rustRegio, cassiniMask * 0.75), eqRidgeMask * 0.36);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.09, mu);
  float viewZ = sat(dot(N, toEye));

  // 无大气 Lommel-Seeliger-like 散射，凸显土卫八极高的双面反照率比（~10:1）
  float day = spow(incidence, 0.74);
  float scatter = 0.70 + 0.28 / (0.34 + viewZ + incidence);
  vec3 nightFloor = srgbToLin(vec3(0.030, 0.042, 0.064)) * (0.58 + 0.38 * (1.0 - viewZ));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.64), 0.56, 1.0);

  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.04, 0.98, 0.90)) * day * scatter) * ao;
  col += srgbToLin(vec3(0.032, 0.038, 0.048)) * spow(1.0 - viewZ, 4.0) * (0.20 + 0.80 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建土卫八伊阿珀托斯（iapetus）原生 07/09 真身球体 */
export function createSolarIapetusGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarIapetusGlobe: invalid radius ${radius}`);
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
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 在几何体赤道注入温和真实的赤道山脊轮廓凸起（约 +2.6% 高度）
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    const az = Math.atan2(vTmp.z, vTmp.x);
    const eqDist = Math.abs(vTmp.y + 0.014 * Math.sin(az * 3.0));
    const ridgeBand = Math.exp(-((eqDist / 0.048) ** 2));
    const cassiniBoost = 0.45 + 0.55 * Math.max(0, Math.min(1, (vTmp.x + 0.35) / 0.8));
    const notch = 0.72 + 0.28 * Math.cos(az * 7.0 + 1.1 * Math.sin(az * 3.0));
    const rScale = 1.0 + 0.026 * ridgeBand * cassiniBoost * notch;
    posAttr.setXYZ(i, vTmp.x * radius * rScale, vTmp.y * radius * rScale, vTmp.z * radius * rScale);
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
  mesh.name = 'iapetus-native-globe';
  mesh.userData = {
    solarIapetusNative: true,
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
