/**
 * 木卫四卡利斯托（Callisto · id: 'callisto'）太阳系原生 07+09 真身球体模块
 *
 * 科学写实级木卫四撞击饱和地貌：
 * - 深暗炭褐灰硅酸尘冰外壳（太阳系最古老均匀暗壳）
 * - 招牌「瓦尔哈拉（Valhalla）」巨大同心多环撞击盆地（明亮平坦中心 + ~14 道清晰同心环脊）与「阿斯加德（Asgard）」多环盆地
 * - 密布全星的高亮雪白水冰撞击碎钻斑点（高频冰点仅调制反照率，杜绝法线噪点）
 * - 严守 6 条 GLSL 铁律，无保留字冲突、无片元 modelMatrix
 */

const NOISE_SIZE = 256;

function createRng(seed = 0xca111570) {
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
  const rand = createRng(0xca111570);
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
    s += a * (n3(p) - 0.5);
    p = p * 2.03 + vec3(7.1, 13.3, 5.9);
    a *= 0.52;
  }
  return s;
}

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * sin(lon), sin(lat), cl * cos(lon));
}

// 评估瓦尔哈拉/阿斯加德大型同心多环撞击盆地 (deltaH, iceRingGlow)
vec2 evalMultiRingBasin(vec3 p, float lonDeg, float latDeg, float innerRad, float outerRad, float ringFreq, float warp) {
  vec3 c = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = clamp(dot(p, c), -1.0, 1.0);
  if (cosA < cos(min(3.14159, outerRad * 1.1))) return vec2(0.0);

  float ang = acos(cosA) + warp * 0.035;
  float centerMask = 1.0 - smoothstep(innerRad * 0.65, innerRad, ang);
  float zone = smoothstep(innerRad * 0.72, innerRad * 1.05, ang) * (1.0 - smoothstep(outerRad * 0.72, outerRad, ang));

  // 向外间距略增的同心断裂环脊
  float radialPhase = log(max(ang / innerRad, 1.0)) * ringFreq;
  float rings = max(0.0, sin(radialPhase)) * zone;
  float sharpCrest = spow(rings, 2.5);

  float dh = 0.022 * sharpCrest - 0.018 * centerMask;
  float ice = 0.42 * centerMask + 0.52 * sharpCrest;
  return vec2(dh, ice);
}

// 评估中低频卡利斯托地质场 (height, mediumIceCraters)
vec2 sampleCallistoMacro(vec3 p) {
  float macro = fbm4(p * 3.0);
  float mid = fbm4(p * 9.5 + vec3(3.1, 1.7, 5.3));
  float h = 0.045 * macro + 0.022 * mid;
  float iceSpots = 0.0;

  // 瓦尔哈拉 (Valhalla) & 阿斯加德 (Asgard) 多环盆地
  vec2 valhalla = evalMultiRingBasin(p, -56.0, 15.0, 0.21, 0.94, 24.0, mid);
  vec2 asgard = evalMultiRingBasin(p, -140.0, 32.0, 0.13, 0.48, 19.0, macro);
  h += valhalla.x + asgard.x * 0.75;
  iceSpots = max(iceSpots, max(valhalla.y, asgard.y * 0.85));

  // 中低频撞击坑群
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.5 : 19.5;
    float wt = oct == 0 ? 0.055 : 0.026;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 43758.5453);
    if (rv > 0.34) {
      vec3 off = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.1)) * 0.46 + 0.27;
      float d = length(cf - off) / (0.14 + 0.13 * fract(rv * 23.1));
      if (d < 1.35) {
        float rim = exp(-sq((d - 1.0) / 0.14));
        float bowl = sat((0.94 - d) * 2.4);
        h += wt * (0.36 * rim - 0.65 * bowl);
        // 年轻亮冰点坑穿透暗尘
        if (rv > 0.62) {
          float spot = (0.75 * rim + 0.55 * bowl) * smoothstep(0.62, 0.95, rv);
          iceSpots = max(iceSpots, spot);
        }
      }
    }
  }

  return vec2(h, sat(iceSpots));
}

// 繁星般高频小水冰坑（仅作用于反照率，绝不进法线）
float sampleIcePeppering(vec3 p, float scale) {
  vec3 gp = p * scale;
  vec3 cell = floor(gp);
  vec3 cf = fract(gp);
  float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  if (rv < 0.62) return 0.0;
  vec3 off = vec3(fract(rv * 19.3), fract(rv * 47.1), fract(rv * 83.7)) * 0.44 + 0.28;
  float r = 0.07 + 0.10 * fract(rv * 29.1);
  float d = length(cf - off) / r;
  return d < 1.1 ? (1.0 - smoothstep(0.25, 1.05, d)) * smoothstep(0.62, 0.98, rv) : 0.0;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 mac = sampleCallistoMacro(p);
  float hC = mac.x;
  float macIce = mac.y;

  // 柔和限幅切线微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = sampleCallistoMacro(normalize(p + t1 * eps)).x;
  float h2 = sampleCallistoMacro(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频“黑丝绒上的碎钻”水冰小点与暗尘斑驳纹理（纯反照率）
  float icePepper = max(sampleIcePeppering(p, 26.0), sampleIcePeppering(p + vec3(1.7), 44.0) * 0.85);
  float dustVar = (n3(p * 68.0) - 0.5) * 0.07;

  vec3 darkCarbon = srgbToLin(vec3(0.185, 0.165, 0.145));
  vec3 midDust = srgbToLin(vec3(0.325, 0.295, 0.255));
  vec3 valhallaIce = srgbToLin(vec3(0.76, 0.74, 0.70));
  vec3 freshIcePin = srgbToLin(vec3(0.95, 0.96, 0.97));

  float tone = sat(0.45 + 1.8 * hC + dustVar);
  vec3 albedo = mix(darkCarbon, midDust, tone);
  albedo = mix(albedo, valhallaIce, sat(macIce * 0.82));
  albedo = mix(albedo, freshIcePin, sat(icePepper * 0.92));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.07, mu);

  vec3 nightDark = srgbToLin(vec3(0.014, 0.016, 0.022));
  vec3 col = albedo * (nightDark + vec3(1.06) * spow(lit, 0.78));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫四卡利斯托 (callisto) 原生 07/09 真身球体 */
export function createSolarCallistoGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarCallistoGlobe: invalid radius ${radius}`);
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
  mesh.name = 'solar-callisto-native-globe';
  mesh.userData = {
    solarCallistoNative: true,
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
