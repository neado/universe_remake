/**
 * Vega-D1（vegad-i · Vega d 坑蚀多姿卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/vegad-i/terrain.js` 与 `renderer.js`：
 * - 古海琥珀盆地 (-91°,-24°)、羽痕散羽坑 (-23°,12°)、孤峰针晷环谷 (131°,16°)
 * - 叠影双生洼地 (54°,-22° / 67°,-28°)、极冠高纬浅色坑群与七珠弧形列坑链 (-164°,-17°)
 * - 暖米白高地与微蓝冷暗海反照对比，Lommel-Seeliger-like 散射，遵守 3D 切片与柔和法线规则
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-d';
const BODY_ID = 'vegad-i';
const ROUTE_ID = 'atlas-orbit:vegad-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x569ad1) {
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
  const rand = createRng(0x569ad1);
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
 * 判断当前 07/09 目标是否为 Vega d 的卫星 Vega-D1（vegad-i）。
 */
export function isVegaD1Orbit(target, state) {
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
    p = p * 2.03 + vec3(5.3, 11.7, 3.1);
    a *= 0.52;
  }
  return s;
}

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估单座地标撞击坑：mode 0=普通/双生, 1=古海盆地(basin), 2=散羽(rays), 3=高中央峰(spire)
// 传入当前高度/色度并用“覆写/叠加”模拟新坑叠旧坑
vec2 applyImpact(vec2 hc, vec3 p, float lonDeg, float latDeg, float radDeg, float age, int mode, float nSeed) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float r = radians(radDeg);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  float reach = mode == 2 ? r * 4.1 : r * 1.68;
  if (cosA < cos(min(3.14159, reach))) return hc;

  float d = acos(cosA) / r;
  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float angle = atan(dot(rel, t2), dot(rel, t1));

  float u = d * (1.0 + 0.023 * sin(6.0 * angle + lonDeg) + 0.018 * sin(13.0 * angle + latDeg));
  float rim = exp(-sq((u - 1.0) / 0.12));
  float floorMask = sat((0.97 - u) * 3.5);
  float peak = (radDeg > 2.0 && mode != 1)
    ? exp(-sq(u / 0.157)) * (mode == 3 ? 1.65 : 0.79)
    : 0.0;
  float terrace = cos((u - 0.73) * 68.0) * exp(-sq((u - 0.80) / 0.15)) * 0.045;
  float shape = 0.37 * rim - 0.68 * floorMask + peak + terrace;

  float power = spow(r, 0.77) * (1.0 - age * 0.58);
  float h = mix(hc.x, 0.02, floorMask * 0.66) + power * shape * (mode == 1 ? 0.33 : 0.51);
  float c = hc.y + (rim * 0.13 + exp(-sq((u - 1.1) / 0.32)) * 0.052 - floorMask * 0.058) * (1.0 - age);

  if (mode == 1) {
    c = c * (1.0 - floorMask * 0.74) - floorMask * (0.25 + 0.02 * cos(dot(rel, t1) * 21.0));
  }
  if (mode == 2 && u > 1.0) {
    float k = sin(angle * 25.0 + lonDeg) + cos(angle * 16.0) + cos(angle * 97.0 + 0.13 * u);
    float rays = spow(sat(k * 0.32 + 0.25), 3.0) * sat((4.1 - u) / 3.0);
    c += rays * (0.59 + 0.31 * nSeed);
  }
  return vec2(h, c);
}

// 评估完整地形 (height, colorTint, albedoBase)；不把 >50 高频噪点混入 height
vec3 sampleTerrain(vec3 p) {
  float h = fbm4(p * 3.8) * 0.24 + (n3(p * 18.0) - 0.5) * 0.055;
  float c = fbm4(p * 4.5 + vec3(2.1)) * 0.16 + (n3(p * 22.0) - 0.5) * 0.04;
  float nSeed = n3(p * 14.0);

  vec2 hc = vec2(h, c);

  // 1) 古海琥珀盆地 (-91, -24, r=26) 与 3D 远古陨坑网格（盆地之后覆写局部）
  hc = applyImpact(hc, p, -91.0, -24.0, 26.0, 0.7, 1, nSeed);

  // 中小多尺度 3D 撞击坑（避开古海中心以保持暗海平整）
  vec3 seaDir = dirFromLonLatDeg(-91.0, -24.0);
  float inSea = smoothstep(0.32, 0.42, acos(clamp(dot(p, seaDir), -1.0, 1.0)));
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.5 : 21.0;
    float wt = oct == 0 ? 0.10 : 0.048;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.38) {
      vec3 off = vec3(fract(rv * 19.1), fract(rv * 41.7), fract(rv * 89.3)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.14 + 0.13 * fract(rv * 23.7));
      if (u < 1.38) {
        float rim = exp(-sq((u - 1.0) / 0.13));
        float fl = sat((0.97 - u) * 3.4);
        hc.x += inSea * wt * (0.37 * rim - 0.68 * fl);
        hc.y += inSea * (0.11 * rim - 0.04 * fl) * 0.65;
      }
    }
  }

  // 2) 年轻标志性撞击坑（散羽、双生叠影、孤峰、极区 5 坑与七珠列坑链）
  hc = applyImpact(hc, p, -23.0, 12.0, 7.8, 0.04, 2, nSeed);    // 羽痕
  hc = applyImpact(hc, p, 54.0, -22.0, 10.6, 0.38, 0, nSeed);    // 叠影旧坑
  hc = applyImpact(hc, p, 67.0, -28.0, 8.0, 0.09, 0, nSeed);     // 叠影新坑
  hc = applyImpact(hc, p, 131.0, 16.0, 11.4, 0.09, 3, nSeed);    // 孤峰环谷

  // 高纬极区浅色坑群（仅在接近高纬时计算以提速）
  if (p.y > 0.55) {
    hc = applyImpact(hc, p, -138.0, 67.0, 7.0, 0.18, 0, nSeed);
    hc = applyImpact(hc, p, -95.0, 65.0, 9.0, 0.18, 0, nSeed);
    hc = applyImpact(hc, p, -71.0, 52.0, 4.0, 0.18, 0, nSeed);
    hc = applyImpact(hc, p, -111.0, 52.0, 4.0, 0.18, 0, nSeed);
    hc = applyImpact(hc, p, -87.0, 77.0, 3.0, 0.18, 0, nSeed);
  }

  // 七珠弧形列坑链 (-164, -17 附近)
  vec3 chainAnchor = dirFromLonLatDeg(-164.0, -17.0);
  if (dot(p, chainAnchor) > 0.80) {
    for (int i = -3; i <= 3; i++) {
      float fi = float(i);
      hc = applyImpact(
        hc, p,
        -164.0 + fi * 5.5,
        -17.0 + fi * 2.2 + 0.26 * fi * fi,
        2.25 - 0.26 * abs(fi),
        0.09, 0, nSeed
      );
    }
  }

  float albX = sat(0.68 + hc.y);
  float albY = sat(0.53 + hc.x * 0.35 + hc.y * 0.30);
  return vec3(hc.x, albX, albY);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 ter = sampleTerrain(p);
  float hC = ter.x;
  float albX = ter.y;
  float albY = ter.z;

  // 柔和限幅切线梯度的地形法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.45);

  // 高频岩尘微粒只调反照率，不进入法线求导
  float micro = n3(p * 86.0) - 0.5;
  vec3 coolDark = srgbToLin(vec3(0.52, 0.52, 0.565));
  vec3 warmHighland = srgbToLin(vec3(1.0, 0.929, 0.813));
  vec3 tint = mix(coolDark, warmHighland, smoothstep(0.16, 0.88, albY));
  tint *= (0.55 + 0.86 * albX + 0.092 * micro);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float diff = mix(smoothNdl, rawNdl, 0.72);
  float viewZ = sat(dot(N, toEye));

  // 对应 renderer.js L108-111 Lommel-Seeliger-like 散射与冷暗面
  float lambert = spow(diff, 0.72) * smoothstep(-0.04, 0.06, mu);
  float scatter = 0.68 + 0.23 / (0.30 + viewZ + diff);
  vec3 darkSide = srgbToLin(vec3(0.07, 0.10, 0.15)) * (0.54 + 0.40 * abs(nDetail.y) + 0.38 * (1.0 - viewZ));
  vec3 col = tint * (darkSide + lambert * scatter) + srgbToLin(vec3(0.035, 0.040, 0.046)) * spow(1.0 - viewZ, 4.0);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-D1 (vegad-i) 原生 07/09 真身球体 */
export function createVegaD1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaD1OrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vegad-i-native-globe';
  mesh.userData = {
    vegaD1NativeOrbit: true,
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
