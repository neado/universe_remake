/**
 * 木卫三盖尼米德（Ganymede · id: 'ganymede'）太阳系原生 07+09 真身球体模块
 *
 * 科学写实级木卫三双态地貌：
 * - 古老深褐灰古陨坑暗区（标志性伽利略区 Galileo Regio、Marius Regio 等大暗板块及弧形古沟纹）
 * - 浅灰白构造拉伸交错平行沟槽带（Grooved Terrain / Uruk Sulcus）切开古老暗原
 * - Osiris、Tros 等标志性年轻雪白高反照率放射纹冰坑 + 高纬稀薄淡蓝极霜冠
 * - 严守 6 条 GLSL 铁律，无保留字冲突与高频法线噪点
 */

const NOISE_SIZE = 256;

function createRng(seed = 0x6a476ede) {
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
  const rand = createRng(0x6a476ede);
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

// 评估 Osiris / Tros 等亮白冰质放射纹撞击坑
vec2 evalIceRayCrater(vec3 p, float lonDeg, float latDeg, float rad, float seed) {
  vec3 c = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = clamp(dot(p, c), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 7.0))) return vec2(0.0);

  vec3 up = abs(c.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, c));
  vec3 t2 = cross(c, t1);
  vec3 rel = p - c * cosA;
  float phi = atan(dot(rel, t2), dot(rel, t1)) + seed;

  float d = acos(cosA) / rad;
  float dh = 0.0;
  float ice = 0.0;

  if (d < 1.55) {
    float rim = exp(-sq((d - 1.0) / 0.14));
    float bowl = sat((0.95 - d) * 2.3);
    dh += rad * 1.4 * (0.4 * rim - 0.75 * bowl);
    ice += 0.65 * rim + 0.45 * bowl;
  }
  if (d > 0.88 && d < 7.0) {
    float spokes = spow(0.5 + 0.5 * cos(phi * 17.0 + sin(phi * 5.0) + seed), 3.0);
    float fineRays = spow(0.5 + 0.5 * sin(phi * 41.0), 3.5);
    float reach = sat(1.0 - (d - 0.88) / 6.12);
    ice += spow(reach, 1.45) * (0.22 + 0.52 * spokes + 0.58 * fineRays);
  }
  return vec2(dh, sat(ice));
}

// 评估中低频双态地貌 (height, grooveTerrainMask, brightIceSpots)
vec3 sampleGanymedeSurface(vec3 p) {
  float continent = fbm4(p * 2.5 + vec3(1.7, 2.9, 4.1));
  float mid = fbm4(p * 8.2 + vec3(continent * 1.6));

  // 伽利略区 Galileo Regio（标志性巨大圆褐暗区）及周边 Marius / Nicholson 暗区板块
  vec3 galileoC = dirFromLonLatDeg(-132.0, 38.0);
  float galAng = acos(clamp(dot(p, galileoC), -1.0, 1.0)) + 0.14 * continent;
  float galileoMask = 1.0 - smoothstep(0.46, 0.58, galAng);

  vec3 mariusC = dirFromLonLatDeg(-178.0, -5.0);
  float marMask = 1.0 - smoothstep(0.32, 0.46, acos(clamp(dot(p, mariusC), -1.0, 1.0)) + 0.12 * mid);

  vec3 perroneC = dirFromLonLatDeg(48.0, 26.0);
  float perMask = 1.0 - smoothstep(0.28, 0.42, acos(clamp(dot(p, perroneC), -1.0, 1.0)) + 0.15 * continent);

  // 构造拉伸沟槽带（Grooved Terrain，如 Uruk Sulcus）切分并截断暗区
  float grooveLane1 = abs(dot(p, normalize(vec3(0.55, 0.72, 0.42))) + 0.12 * continent);
  float grooveLane2 = abs(dot(p, normalize(vec3(-0.48, 0.35, 0.80))) - 0.18 + 0.14 * mid);
  float grooveMask = sat(1.0 - smoothstep(0.18, 0.38, min(grooveLane1, grooveLane2))
    + smoothstep(0.02, 0.25, continent) * 0.65);

  // 被古暗区强占的地方保持深褐暗地
  float darkTerrain = sat(max(galileoMask, max(marMask, perMask)) * (1.0 - 0.68 * sat(1.0 - smoothstep(0.05, 0.18, grooveLane1))));
  float brightTerrain = 1.0 - darkTerrain;

  // 平行构造槽脊纹理（沟槽区鲜明，古暗区保留低频弧形沟纹）
  float sulciCoord1 = dot(p, normalize(vec3(0.55, 0.72, 0.42))) + 0.08 * continent;
  float sulciCoord2 = dot(p, normalize(vec3(-0.48, 0.35, 0.80))) + 0.08 * mid;
  float sulci = 0.5 + 0.5 * sin(sulciCoord1 * 68.0 + mid * 5.0);
  float sulci2 = 0.5 + 0.5 * cos(sulciCoord2 * 56.0 - continent * 4.0);
  float grooves = mix(sulci, sulci2, step(grooveLane2, grooveLane1));

  // 多尺度 3D 陨石坑场（暗区密度高、老化平缓；亮区密度低但坑缘露出亮冰）
  float craters = 0.0;
  float pitIce = 0.0;
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.5 : 18.0;
    float wt = (oct == 0 ? 0.08 : 0.036) * mix(1.0, 0.6, brightTerrain);
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 43758.5453);
    if (rv > 0.38) {
      vec3 off = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.1)) * 0.46 + 0.27;
      float d = length(cf - off) / (0.14 + 0.13 * fract(rv * 23.1));
      if (d < 1.38) {
        float rim = exp(-sq((d - 1.0) / 0.14));
        float bowl = sat((0.95 - d) * 2.4);
        craters += wt * (0.38 * rim - 0.72 * bowl);
        if (rv > 0.78) pitIce = max(pitIce, (0.65 * rim + 0.4 * bowl) * brightTerrain);
      }
    }
  }

  // 年轻冰质放射坑 Osiris & Tros & Phocis
  vec2 osiris = evalIceRayCrater(p, -166.0, -38.0, 0.055, 1.4);
  vec2 tros = evalIceRayCrater(p, -27.0, 11.0, 0.052, 3.8);
  vec2 c3 = evalIceRayCrater(p, 74.0, -24.0, 0.044, 5.1);

  float h = 0.05 * continent + 0.025 * mid + brightTerrain * (0.014 * (grooves - 0.5))
    + craters + osiris.x + tros.x + c3.x;
  float iceSpots = sat(pitIce + osiris.y + tros.y + c3.y);

  // 将沟槽亮暗调节传出到反照率遮罩
  float terrainFactor = sat(brightTerrain * (0.62 + 0.38 * grooves) + grooveMask * 0.12);
  return vec3(h, terrainFactor, iceSpots);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 gany = sampleGanymedeSurface(p);
  float hC = gany.x;
  float brightFactor = gany.y;
  float iceSpots = gany.z;

  // 柔和限幅切线梯度的立体微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = sampleGanymedeSurface(normalize(p + t1 * eps)).x;
  float h2 = sampleGanymedeSurface(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.3) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.52);

  // 高频冰岩微粒只调反照率
  float regolith = (n3(p * 82.0) - 0.5) * 0.07;

  // 盖尼米德经典色板：深褐灰古暗区 vs 浅灰白沟槽冰带 vs 高纬淡蓝霜冠
  vec3 darkRegio = srgbToLin(vec3(0.245, 0.215, 0.185));
  vec3 grooveAsh = srgbToLin(vec3(0.625, 0.610, 0.585));
  vec3 pureIceRay = srgbToLin(vec3(0.91, 0.945, 0.975));

  vec3 albedo = mix(darkRegio, grooveAsh, sat(brightFactor + regolith));
  // 极区微弱稀薄氧等离子体冻结霜冠
  float polarCap = smoothstep(0.64, 0.88, abs(p.y) + 0.06 * (n3(p * 6.0) - 0.5));
  albedo = mix(albedo, srgbToLin(vec3(0.70, 0.78, 0.85)), polarCap * 0.42);
  albedo = mix(albedo, pureIceRay, sat(iceSpots * 0.88));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.07, mu);

  vec3 nightIce = srgbToLin(vec3(0.020, 0.025, 0.036));
  vec3 col = albedo * (nightIce + vec3(1.03) * spow(lit, 0.75));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫三盖尼米德 (ganymede) 原生 07/09 真身球体 */
export function createSolarGanymedeGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarGanymedeGlobe: invalid radius ${radius}`);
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
  mesh.name = 'solar-ganymede-native-globe';
  mesh.userData = {
    solarGanymedeNative: true,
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
