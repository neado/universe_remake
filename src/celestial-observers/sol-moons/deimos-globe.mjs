/**
 * 火卫二戴摩斯（deimos · 火星外侧厚风化层平滑小卫星）原生 07+09 真身球体模块
 *
 * 结合 `src/scene/martian-moons.js`（Voltaire / Swift 陨坑坐标与风化流痕特性）与 HiRISE 视觉：
 * - 温和 1.07×0.96×0.91 三轴非球形光滑土豆轮廓，自动平滑 UV 接缝与极点法线
 * - 厚重暖灰棕风化层（Regolith）柔化覆盖平滑暗岩表面，浅平微凹的古老陨击坑
 * - 山脊高处与明亮撞击坑缘向低洼斜坡倾泻的明亮风化尘坡流痕（Bright Streamers）
 */

const NOISE_SIZE = 256;
const AXES = [1.07, 0.96, 0.91];
const VOLTAIRE_DIR = [-0.29471221, 0.93908296, 0.17682732];
const SWIFT_DIR = [-0.13939595, 0.94940659, 0.28141765];

function createRng(seed = 0xde1405) {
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
  const rand = createRng(0xde1405);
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
attribute float aElevation;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying float vElevation;

void main() {
  vObjPos = normalize(aUnitDir);
  vObjNormal = normalize(normal);
  vElevation = aElevation;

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
varying float vElevation;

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
    p = p * 2.04 + vec3(7.1, 13.9, 5.7);
    a *= 0.51;
  }
  return s;
}

float crest(float x, float w) {
  return 1.0 - smoothstep(0.0, w, abs(x));
}

// 宏观风化尘被覆盖地形、柔和浅坑（Voltaire / Swift）与高地尘流（Bright Streamers）
// 严禁把 freq > 50 细腻微尘放进高度函数，遵循铁律 4
vec4 evalTerrain(vec3 p) {
  float broad = fbm4(p * 3.8 + vec3(1.2, 2.5, 0.9));
  float mid = fbm4(p * 11.5 + vec3(broad * 1.4));

  vec3 voltaire = normalize(vec3(${VOLTAIRE_DIR.map((v) => v.toFixed(8)).join(', ')}));
  vec3 swift = normalize(vec3(${SWIFT_DIR.map((v) => v.toFixed(8)).join(', ')}));

  float erosion = 0.075 * mid + 0.035 * broad;
  float rV = 0.3065;
  float rS = 0.1613;
  float v = length(p - voltaire) / rV + erosion;
  float w = length(p - swift) / rS - erosion;

  float floorV = 1.0 - smoothstep(0.25, 1.08, v);
  float floorS = 1.0 - smoothstep(0.29, 1.02, w);
  float rimV = crest(v - 1.0, 0.36);
  float rimS = crest(w - 0.96, 0.25);

  float mantle = smoothstep(-0.22, 0.34, broad + 0.45 * mid);
  float softFloor = max(floorV, floorS);

  // 被厚重风化层掩埋柔化的浅撞击坑群
  float pitH = 0.0;
  float pitFresh = 0.0;
  float fillAtten = mix(0.62, 0.22, mantle) * (1.0 - 0.62 * softFloor);
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 5.2 : 12.8;
    float wt = oct == 0 ? 0.075 : 0.032;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.44) {
      vec3 off = vec3(fract(rv * 17.1), fract(rv * 41.3), fract(rv * 83.9)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.18 + 0.12 * fract(rv * 23.7));
      if (u < 1.38) {
        float bowl = 1.0 - smoothstep(0.32, 0.98, u);
        float rim = exp(-sq((u - 0.94) / 0.22));
        pitH += fillAtten * wt * (0.15 * rim - 0.24 * bowl);
        pitFresh += 0.18 * rim * (1.0 - mantle * 0.4);
      }
    }
  }

  float h = broad * 0.11 + mid * 0.042 + pitH
    + rV * (0.024 * rimV - 0.135 * floorV)
    + rS * (0.034 * rimS - 0.19 * floorS);

  // 明亮风化尘坡流痕（Bright Streamers）：高处隆起脊向低洼倾斜的条状亮纹
  float ridgeHigh = smoothstep(-0.012, 0.045, vElevation + 0.055 * broad + 0.028 * mid);
  float streamer = smoothstep(0.18, 0.52, abs(fbm4(p * vec3(5.5, 16.0, 5.5) + vec3(broad * 2.2))));
  float freshBright = sat(0.46 * ridgeHigh + 0.48 * rimV + 0.56 * rimS + pitFresh + 0.28 * streamer * ridgeHigh);

  return vec4(h, mantle, freshBright, softFloor);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = evalTerrain(p);
  float hC = ter.x;
  float mantle = ter.y;
  float freshBright = ter.z;
  float softFloor = ter.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = evalTerrain(normalize(p + t1 * eps)).x;
  float h2 = evalTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  // 火卫二风化层极为平滑柔顺，法线微调力度较轻
  vec3 nDetail = normalize(N - clampedGrad * 0.34);

  // 高频微尘粒仅调制反照率（遵循铁律 4）
  float dust = n3(p * 82.0) - 0.5;

  // 暖灰棕风化层基底 + 明亮风化尘坡流痕（对应 martian-moons.js L88-90）
  vec3 deepBrown = srgbToLin(vec3(0.22, 0.16, 0.125));
  vec3 warmTan = srgbToLin(vec3(0.32, 0.25, 0.205));
  vec3 brightDust = srgbToLin(vec3(0.56, 0.50, 0.44));

  vec3 oldDust = mix(deepBrown, warmTan, mantle);
  vec3 albedo = mix(oldDust, brightDust, freshBright) * (1.0 + 0.14 * dust - 0.12 * softFloor);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.10, mu);
  float viewZ = sat(dot(N, toEye));

  // 平滑风化月面散射
  float scatter = 0.74 + 0.24 / (0.34 + viewZ + incidence);
  vec3 nightFloor = srgbToLin(vec3(0.025, 0.027, 0.036)) * (0.55 + 0.40 * (1.0 - viewZ));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.60), 0.58, 1.0);

  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.08, 1.02, 0.94)) * spow(incidence, 0.72) * scatter) * ao;
  col += srgbToLin(vec3(0.028, 0.025, 0.022)) * spow(1.0 - viewZ, 4.0) * (0.20 + 0.80 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建火卫二戴摩斯（deimos）原生 07/09 真身球体 */
export function createSolarDeimosGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarDeimosGlobe: invalid radius ${radius}`);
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
  const elevations = new Float32Array(posAttr.count);
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 温和 1.07×0.96×0.91 非球形柔顺轮廓（对应风化层覆盖的鞍部与缓丘）
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    const undulation = 1.0
      + 0.032 * Math.sin(vTmp.x * 4.1 + vTmp.y * 2.5)
      + 0.022 * Math.cos(vTmp.z * 5.6 - vTmp.x * 3.4);
    const r = radius * undulation;
    elevations[i] = undulation - 1.0;
    posAttr.setXYZ(i, vTmp.x * r * AXES[0], vTmp.y * r * AXES[1], vTmp.z * r * AXES[2]);
  }
  posAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.setAttribute('aElevation', new THREE.BufferAttribute(elevations, 1));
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
  mesh.name = 'deimos-native-globe';
  mesh.userData = {
    solarDeimosNative: true,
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
