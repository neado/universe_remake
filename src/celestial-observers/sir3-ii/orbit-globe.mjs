/**
 * Canis II（sir3-ii · 青冰蓝白冰脊断崖卫星）原生 07+09 真身球体模块
 *
 * 移植自 `src/celestial-observers/sir3-ii/terrain.mjs` 与 `shader.mjs`：
 * - 11 条斜列弧形冰脊断崖系统（en echelon chasm complex，含下盘暗槽与高起亮冰崖壁）
 * - 8 座带放射纹与台阶壁的主要撞击坑及多尺度 3D 陨石坑场
 * - 标志性青冰蓝白配色（深青海蓝基底 + 青绿冰槽 + 亮白冰晶闪耀与 Lommel-Seeliger 散射）
 */

const SYSTEM_ID = 'sirius';
const PARENT_ID = 'sirius-3';
const BODY_ID = 'sir3-ii';
const ROUTE_ID = 'atlas-orbit:sir3-ii';

function createRng(seed = 14022027) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(14022027);
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < 65536; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

const VERTEX_SHADER = /* glsl */ `
  uniform vec3 uLight;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;
  void main() {
    vLocalDir = normalize(position);
    vec3 axisX = normalize(modelMatrix[0].xyz);
    vec3 axisY = normalize(modelMatrix[1].xyz);
    vec3 axisZ = normalize(modelMatrix[2].xyz);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 toEye = cameraPosition - worldPos.xyz;
    vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));
    float lightLen = length(uLight);
    vec3 wLight = lightLen > 1e-6 ? (uLight / lightLen) : vec3(-0.68, 0.48, 0.55);
    vLocalSun = normalize(vec3(dot(wLight, axisX), dot(wLight, axisY), dot(wLight, axisZ)));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uNoiseTex;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;

  float sat(float x) { return clamp(x, 0.0, 1.0); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }

  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = (i.xy + f.xy + vec2(37.0, 17.0) * i.z + 0.5) / 256.0;
    vec2 s = texture2D(uNoiseTex, uv).rg;
    return mix(s.x, s.y, f.z);
  }

  float fbm(vec3 p) {
    return n3(p) * 0.54 + n3(p * 2.11 + 6.3) * 0.27
      + n3(p * 4.37 - 4.8) * 0.13 + n3(p * 9.03 + 13.1) * 0.06;
  }

  vec3 degToVec(float lonDeg, float latDeg) {
    float lon = lonDeg * 0.01745329252;
    float lat = latDeg * 0.01745329252;
    float c = cos(lat);
    return normalize(vec3(sin(lon) * c, sin(lat), cos(lon) * c));
  }

  // 带射线的大撞击坑
  vec2 impactRayCrater(vec3 p, vec3 center, float rad, float age, float rays, float phase, float fold, float grit) {
    float mu = clamp(dot(p, center), -1.0, 1.0);
    float ang = acos(mu);
    float extent = rays > 0.0 ? 3.6 : 1.55;
    if (ang > rad * extent) return vec2(0.0);
    vec3 east = normalize(cross(abs(center.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), center));
    vec3 north = cross(center, east);
    vec2 dv = vec2(dot(p, east), dot(p, north)) / max(rad, 1e-4);
    float d0 = length(dv);
    float erode = (0.05 + age * 0.1) * fold + (0.022 + age * 0.05) * grit;
    float d = d0 + erode * min(d0, 1.0);

    float df = 0.0;
    float dz = 0.0;
    if (rays > 0.0 && d > 0.91) {
      float a = atan(dv.y, dv.x) + erode * 0.31 + 0.008 * grit;
      float fan = max(0.0, sin(16.0 * a + phase) + 0.68 * cos(31.0 * a + 3.0)
        + 0.48 * sin(53.0 * a + 2.1) + 0.42 * sin(127.0 * a + phase) - 0.22);
      float w = clamp((3.6 - d) / 2.6, 0.0, 1.0);
      df += rays * 0.55 * fan * w * w * (0.64 + grit * 0.68);
    }
    if (d <= 1.55) {
      float depth = min(0.022, rad * 0.24) * (1.0 - age * 0.53);
      float wall = clamp((d - 0.42) / 0.56, 0.0, 1.0);
      float hasPeak = rad > 0.085 ? 1.0 : 0.0;
      float steps = hasPeak * 0.039 * sin((d + 0.018 * grit) * 50.0) * wall * (1.0 - wall) * 4.0;
      float rim = max(0.0, 1.0 - abs(d - 1.0) / (d > 1.0 ? 0.37 : 0.18));
      float peak = hasPeak * 0.55 * clamp(1.0 - 4.6 * abs(d + erode), 0.0, 1.0);
      float pit = 1.0 - smoothstep(0.0, 1.0, wall) - peak - steps;
      float rough = 0.26 * grit + 0.14 * fold;
      float pile = (0.25 + rough * 0.42) * rim * rim + 0.032 * clamp(1.0 - (d - 1.0) / 0.53, 0.0, 1.0) * clamp((d - 0.94) / 0.15, 0.0, 1.0);
      dz += depth * (pile - pit + rough * 0.15 * wall * rim);
      df += 0.33 * rim - 0.12 * max(0.0, pit) + 0.4 * peak;
    }
    return vec2(dz, df);
  }

  // 斜列弧形冰脊断崖
  vec2 scarpArc(float lon, float lat, float startLon, float endLon, float baseLat, float slope, float width, float drop, float arc, float uplift, float fold, float grit) {
    if (lon < startLon - 0.1 || lon > endLon + 0.1) return vec2(0.0);
    float t = clamp((lon - startLon) / max(endLon - startLon, 1e-4), 0.0, 1.0);
    float taper = min(1.0, sqrt(t * (1.0 - t)) * 3.45);
    if (taper < 0.001) return vec2(0.0);
    float center = baseLat + slope * lon + arc * (t * (1.0 - t) - 0.18);
    float v = (lat - center) + 0.042 * uplift + 0.023 * fold + 0.004 * grit;
    float f = v / max(width * (0.40 + 0.60 * taper) * (0.94 + 0.44 * uplift + 0.35 * fold), 1e-4);
    if (abs(f) > 3.65) return vec2(0.0);
    float floorMask = smoothstep(0.0, 1.0, clamp(1.66 - abs(f) * 1.47, 0.0, 1.0));
    float rim = max(0.0, 1.0 - abs(f - 1.03) * 0.8);
    float scuff = max(0.0, 1.0 - abs(f + 0.95) * 1.72);
    float fresh = max(0.0, 1.0 - abs(f - 0.76) * 1.4);
    float dz = taper * drop * (0.56 * rim + 0.30 * scuff - floorMask + 0.079 * cos(13.0 * f + 0.44 * grit) * fresh)
      * (0.94 + fold * 0.22 + grit * 0.08);
    float df = taper * (fresh * 0.91 + scuff * 0.37 - floorMask * 0.22);
    return vec2(dz, df);
  }

  vec2 microCraters(vec3 p, float freq) {
    vec3 cell = p * freq;
    vec3 b = floor(cell);
    vec3 f = fract(cell);
    float dz = 0.0;
    float df = 0.0;
    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 off = vec3(float(i), float(j), float(k));
          vec3 id = b + off;
          float s = n3(id * 1.73 + 2.1);
          vec3 c = off + 0.5 + 0.24 * (vec3(n3(id + 5.1), n3(id + 14.3), n3(id + 31.7)) - 0.5);
          float r = mix(0.14, 0.34, s * s);
          float d = length(f - c) / r;
          if (d < 1.35) {
            float rimT = (d - 0.97) * 5.5;
            float rim = exp(-(rimT * rimT));
            float pit = 1.0 - smoothstep(0.45, 0.92, d);
            dz += (0.28 * rim - 0.55 * pit) * r / freq;
            df += 0.22 * rim - 0.10 * pit;
          }
        }
      }
    }
    return vec2(dz, df);
  }

  void main() {
    vec3 p = normalize(vLocalDir);
    vec3 sun = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);
    float pixel = length(fwidth(p));
    float detail = 1.0 - smoothstep(0.002, 0.014, pixel);

    float uplift = fbm(p * 3.8 + 2.1) - 0.5;
    float fold = fbm(p * 11.4 - 4.7) - 0.5;
    float grit = (n3(p * 52.0 + 8.3) - 0.5) * 0.7 + (n3(p * 145.0) - 0.5) * 0.3 * detail;
    float lith = abs(fold + 0.8 * uplift + 0.13 * grit);

    float z = 0.014 * uplift + 0.003 * fold - 0.004 * lith + 0.0011 * grit;
    float fresh = 0.36 + 0.25 * fold + 0.31 * uplift + 0.10 * grit - 0.19 * lith;

    // 8 座标志性大撞击坑（含明亮放射纹）
    vec2 c0 = impactRayCrater(p, degToVec(-31.0, 18.0), 0.310, 0.64, 0.27, 1.1, fold, grit);
    vec2 c1 = impactRayCrater(p, degToVec(22.0, -14.0), 0.184, 0.22, 0.56, 2.4, fold, grit);
    vec2 c2 = impactRayCrater(p, degToVec(56.0, 28.0), 0.115, 0.10, 0.75, 0.7, fold, grit);
    vec2 c3 = impactRayCrater(p, degToVec(-132.0, -15.0), 0.348, 0.34, 0.36, 3.8, fold, grit);
    vec2 c4 = impactRayCrater(p, degToVec(152.0, 37.0), 0.213, 0.35, 0.00, 0.0, fold, grit);
    vec2 c5 = impactRayCrater(p, degToVec(119.0, -27.0), 0.128, 0.06, 0.76, 4.9, fold, grit);
    vec2 c6 = impactRayCrater(p, degToVec(-12.0, -19.0), 0.096, 0.02, 0.93, 1.8, fold, grit);
    vec2 c7 = impactRayCrater(p, degToVec(18.0, 42.0), 0.071, 0.01, 0.88, 5.4, fold, grit);
    vec2 cSum = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7;
    z += cSum.x;
    fresh += cSum.y;

    // 11 条斜列弧形冰脊断崖（近两极顺滑收敛）
    float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
    float lat = asin(clamp(p.y, -1.0, 1.0));
    float poleFade = 1.0 - smoothstep(0.95, 1.38, abs(lat));
    if (poleFade > 0.001) {
      vec2 s = vec2(0.0);
      s += scarpArc(lon, lat, -1.40, 0.60, 0.018, -0.40, 0.043, 0.021, 0.79, uplift, fold, grit);
      s += scarpArc(lon, lat, -0.98, 1.36, 0.024, -0.52, 0.041, 0.021, -0.53, uplift, fold, grit);
      s += scarpArc(lon, lat, -0.85, 1.07, -0.078, -0.51, 0.020, 0.008, -0.21, uplift, fold, grit);
      s += scarpArc(lon, lat, -0.43, 0.83, -0.183, -0.22, 0.011, 0.007, 0.65, uplift, fold, grit);
      s += scarpArc(lon, lat, -1.53, -0.10, 0.22, -0.33, 0.015, 0.010, 0.38, uplift, fold, grit);
      s += scarpArc(lon, lat, -0.10, 1.35, 0.058, -0.61, 0.009, 0.007, 0.92, uplift, fold, grit);
      s += scarpArc(lon, lat, -0.72, 0.82, 0.11, 0.31, 0.013, 0.007, 0.11, uplift, fold, grit);
      s += scarpArc(lon, lat, -0.81, 0.22, 0.14, 0.31, 0.007, 0.004, 0.13, uplift, fold, grit);
      s += scarpArc(lon, lat, 0.05, 0.83, 0.076, 0.48, 0.009, 0.005, -0.12, uplift, fold, grit);
      s += scarpArc(lon, lat, -1.10, -0.36, 0.06, -0.22, 0.008, 0.004, 0.31, uplift, fold, grit);
      s += scarpArc(lon, lat, -2.61, -1.23, -0.12, 0.18, 0.020, 0.011, -0.96, uplift, fold, grit);
      z += s.x * poleFade;
      fresh += s.y * poleFade;
    }

    // 3D 小撞击坑层
    vec2 m1 = microCraters(p, 9.0);
    vec2 m2 = microCraters(p + 0.41, 21.0);
    z += (m1.x + m2.x * 0.5) * 0.42;
    fresh += (m1.y + m2.y * 0.5) * 0.55;

    // 高频冰裂片凹凸
    float fissure = (n3(p * 110.0) - 0.5) * detail;
    float h = z + fissure * 0.0016;
    vec3 dx = dFdx(p);
    vec3 dy = dFdy(p);
    vec3 ax = cross(dy, p);
    vec3 ay = cross(p, dx);
    float det = dot(dx, ax);
    vec3 grad = (ax * dFdx(h) + ay * dFdy(h)) * sign(det) / max(abs(det), 1e-10);
    grad *= inversesqrt(1.0 + 0.002 * dot(grad, grad));
    vec3 N = normalize(p - 1.15 * grad);

    float ndl = dot(p, sun);
    float cosine = dot(N, sun);
    float incidence = max(0.0, cosine);
    float day = smoothstep(-0.13, 0.05, ndl);
    float retro = incidence / max(0.16, incidence + sat(dot(N, toEye)));
    float direct = (0.65 * pow(incidence, 0.94) + 0.40 * retro) * day;

    float fr = sat(fresh);
    vec3 deepCyan = srgbToLin(vec3(0.063, 0.16, 0.24));
    vec3 midCyan = srgbToLin(vec3(0.42, 0.57, 0.65));
    vec3 brightIce = srgbToLin(vec3(0.95, 0.99, 1.0));
    vec3 ridgeAqua = srgbToLin(vec3(0.12, 0.61, 0.68));

    vec3 albedo = mix(deepCyan, midCyan, smoothstep(0.0, 0.38, fr));
    albedo = mix(albedo, brightIce, smoothstep(0.33, 0.85, fr));
    albedo = mix(albedo, ridgeAqua, 0.51 * smoothstep(0.47, 0.82, fr) * (1.0 - smoothstep(-0.002, 0.012, z)));

    float sparkle = pow(sat(dot(N, normalize(sun + toEye))), 63.0) * fr;
    float slopeRefl = pow(sat(0.5 + 0.5 * dot(toEye, N)), 0.48);
    vec3 fill = (0.018 + 0.015 * slopeRefl) * srgbToLin(vec3(0.70, 0.86, 1.0)) + vec3(0.008, 0.032, 0.065);
    vec3 result = albedo * (fill + direct * vec3(1.22, 1.08, 0.98))
      + (0.14 * day * sparkle) * vec3(0.85, 0.94, 1.0);
    result *= 1.0 + detail * (fissure * 0.24);

    gl_FragColor = vec4(max(result, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * 判断当前目标是否为 Sirius III 的卫星 Canis II（sir3-ii）。
 */
export function isCanisIIOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset !== true || sys.procedural)) return false;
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

/**
 * 构造 Canis II 原生 07+09 真身球体。
 */
export function createCanisIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Canis II globe requires THREE and a positive finite radius');
  }
  const noiseTex = new THREE.DataTexture(getNoiseBytes().slice(), 256, 256, THREE.RGBAFormat);
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    extensions: { derivatives: true },
  });

  const geometry = new THREE.SphereGeometry(radius, 80, 56);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sir3-ii-native-globe';
  mesh.userData = {
    canisIINativeOrbit: true,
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
