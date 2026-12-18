/**
 * Canis I（sir3-i · 断环盆地冰月）原生 07+09 真身球体模块
 *
 * 移植自 `src/celestial-observers/sir3-i/render.js`：
 * - 招牌「Broken Crown」断环大盆地（(lon=0.26, lat=0.19)，塌陷缺口壁、中央峰环、阶地与浅色放射状喷射纹）
 * - 4 座大型伴生撞击盆地与多尺度 3D 球面陨石坑
 * - 北半球正弦弯曲半地堑平行裂隙群（6 道平行断槽与抬升脊）
 * - 冰灰蓝底配暖白高地矿物反照率与微弱 Sirius III 冷蓝伴照
 */

const SYSTEM_ID = 'sirius';
const PARENT_ID = 'sirius-3';
const BODY_ID = 'sir3-i';
const ROUTE_ID = 'atlas-orbit:sir3-i';

function createRng(seed = 166579) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(166579);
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

  const float C1_TAU = 6.283185307;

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

  float fbm4(vec3 p) {
    return n3(p) * 0.52 + n3(p * 2.13 + 7.4) * 0.27
      + n3(p * 4.41 - 3.9) * 0.14 + n3(p * 9.17 + 11.2) * 0.07;
  }

  vec3 sphericalBasis(float lon, float lat) {
    float c = cos(lat);
    return normalize(vec3(sin(lon) * c, sin(lat), cos(lon) * c));
  }

  // 在单位球面局部切平面求解大盆地，避免极区压缩接缝
  vec2 crownBasin(vec3 p, vec3 center, float rad, float strength, bool isMain, float rock, float fray) {
    float mu = clamp(dot(p, center), -1.0, 1.0);
    float ang = acos(mu);
    float outerFade = 1.0 - smoothstep(rad * 1.95, rad * 2.28, ang);
    if (outerFade <= 0.0) return vec2(0.0);
    vec3 east = normalize(cross(abs(center.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), center));
    vec3 north = cross(center, east);
    vec2 uv = vec2(dot(p, east), dot(p, north)) / max(rad, 1e-4);
    float q0 = length(uv);
    float a = atan(uv.y, uv.x);
    float q = q0 + 0.095 * (n3(p * (4.0 / rad)) - 0.5) + fray * 0.041 + rock * 0.013;

    float rim = smoothstep(0.70, 0.961, q) * (1.0 - smoothstep(0.97, 1.29, q));
    float bowl = 1.0 - smoothstep(0.58, 0.955, q);
    float field = 1.0 - smoothstep(0.55, 1.50, q);
    float rough = clamp(0.55 + (fray - 0.5) * 0.8 + (rock - 0.5) * 0.35, 0.1, 1.2);

    float elev = 0.385 * rim - 0.618 * bowl;
    float fresh = 0.14 * rim - 0.124 * bowl + 0.09 * (fray - 0.5) + 0.06 * (rock - 0.5);

    if (isMain) {
      float edge = 1.0 - smoothstep(0.09, 0.33, abs(a + 0.50 + 0.085 * cos(22.0 * q)));
      float flutes = n3(p * 26.0 + 3.1);
      float fractured = clamp(0.72 + 1.3 * (flutes - 0.5) + 0.29 * sin(7.0 * a), 0.1, 1.4);
      float crown = smoothstep(0.145, 0.296, q) * (1.0 - smoothstep(0.31, 0.421, q)) * fractured;
      float terrace = smoothstep(0.46, 0.62, q) * (1.0 - smoothstep(0.62, 0.711, q));
      float shelf = smoothstep(0.656, 0.72, q) * (1.0 - smoothstep(0.75, 0.82, q));
      float spray = (1.0 - smoothstep(1.0, 1.6, q)) * smoothstep(0.85, 1.0, q)
        * max(0.0, n3(vec3(cos(a * 12.0), sin(a * 12.0), q * 6.0) * 3.0) - 0.35);

      // 断环外围放射状浅色碎屑丝缕
      float rayNoise = n3(vec3(cos(a * 18.0), sin(a * 18.0), q * 4.0) * 5.0);
      float dust = smoothstep(0.88, 1.08, q) * (1.0 - smoothstep(1.06, 2.05, q));
      float sweep = smoothstep(0.42, 0.72, rayNoise);
      float broken = (1.0 - smoothstep(0.017, 0.092, abs(a + 0.53 + (rayNoise - 0.5) * 0.25)))
        * smoothstep(0.48, 0.92, q) * (1.0 - smoothstep(1.04, 1.65, q));

      elev += 0.48 * crown + 0.205 * terrace + 0.15 * shelf + 0.19 * rim * flutes
        + 0.11 * rough * (rim + crown) - 0.53 * edge * rim + dust * 0.18 * sweep - 0.32 * broken;
      fresh += 0.15 * crown + 0.11 * terrace + 0.44 * spray - 0.25 * edge * rim
        + dust * 0.26 * sweep - 0.11 * broken;
    } else if (rad > 0.10) {
      elev += 0.39 * (1.0 - smoothstep(0.02, 0.26, q)) * rough;
    }
    return vec2(elev * strength * rad * 1.45, fresh * field * strength) * outerFade;
  }

  vec2 impactField3D(vec3 p, float freq) {
    vec3 cell = p * freq;
    vec3 base = floor(cell);
    vec3 frac = fract(cell);
    float sumH = 0.0;
    float sumA = 0.0;
    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 off = vec3(float(i), float(j), float(k));
          vec3 id = base + off;
          float s = n3(id * 1.37 + 4.2);
          vec3 center = off + 0.5 + 0.26 * (vec3(n3(id + 11.1), n3(id + 27.3), n3(id + 49.7)) - 0.5);
          float r = mix(0.16, 0.36, s * s);
          float d = length(frac - center) / r;
          if (d < 1.35) {
            float rimT = (d - 0.96) * 5.2;
            float rim = exp(-(rimT * rimT));
            float bowl = 1.0 - smoothstep(0.45, 0.92, d);
            float age = smoothstep(0.15, 0.95, n3(id * 0.71 - 3.0));
            sumH += (0.28 * rim - 0.52 * bowl) * r * age;
            sumA += (0.14 * rim - 0.09 * bowl) * age;
          }
        }
      }
    }
    return vec2(sumH / freq, sumA);
  }

  void main() {
    vec3 n = normalize(vLocalDir);
    vec3 sun = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);
    float pixel = length(fwidth(n));
    float smallMask = 1.0 - smoothstep(0.0025, 0.015, pixel);

    float wx = n3(n * 2.4 + 1.1);
    float wy = n3(n * 4.8 + 47.0);
    vec3 warped = normalize(n + 0.08 * vec3(wy - 0.5, wx - 0.5, (wx - wy) * 0.5));
    float macro = fbm4(warped * 4.2);
    float fray = n3(n * 26.0 + 3.0);
    float rock = n3(n * 62.0 - 5.0);
    float dust = n3(n * 185.0 + 9.0) * smallMask;

    float h = 0.022 * (macro - 0.5) + 0.004 * (fray - 0.5);
    float albedo = 0.63 + 0.24 * (macro - 0.5) + 0.08 * (fray - 0.5) + 0.05 * (rock - 0.5) + 0.06 * (dust - 0.5);

    // 主断环盆地 + 4 大撞击盆地
    vec2 b0 = crownBasin(n, sphericalBasis(0.26, 0.19), 0.345, 1.15, true, rock, fray);
    vec2 b1 = crownBasin(n, sphericalBasis(0.72, 0.54), 0.130, 0.93, false, rock, fray);
    vec2 b2 = crownBasin(n, sphericalBasis(-0.205, -0.21), 0.150, 0.99, false, rock, fray);
    vec2 b3 = crownBasin(n, sphericalBasis(0.58, 0.025), 0.082, 1.00, false, rock, fray);
    vec2 b4 = crownBasin(n, sphericalBasis(-0.92, 0.82), 0.190, 1.11, false, rock, fray);
    h += (b0.x + b1.x + b2.x + b3.x + b4.x) * 0.16;
    albedo += (b0.y + b1.y + b2.y + b3.y + b4.y) * 0.85;

    // 多尺度 3D 陨石坑场
    vec2 cMid = impactField3D(n, 7.5);
    vec2 cFine = impactField3D(n + 0.37, 17.5);
    h += (cMid.x + cFine.x * 0.6) * 0.14;
    albedo += (cMid.y + cFine.y * 0.6) * 0.45;

    // 北半球正弦弯曲半地堑平行裂隙群
    float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    float grabenEnv = (1.0 - smoothstep(0.51, 1.01, abs(lon + 0.61))) * smoothstep(0.22, 0.51, lat);
    if (grabenEnv > 0.001) {
      float baseLine = lat - 0.84 - 0.41 * (lon + 0.55) - 0.066 * sin(lon * 8.0) - 0.02 * sin(lon * 25.0)
        + 0.016 * (n3(n * 18.0) - 0.5);
      float gSum = 0.0;
      float aSum = 0.0;
      for (int gi = 0; gi < 6; gi++) {
        float off = gi == 0 ? -0.116 : gi == 1 ? -0.063 : gi == 2 ? -0.034 : gi == 3 ? 0.043 : gi == 4 ? 0.051 : 0.143;
        float dist = (baseLine - off * (1.0 + 0.17 * cos(15.0 * lon + off * 3.0))) * 45.0;
        float trench = 1.0 - smoothstep(0.2, 3.6, abs(dist));
        float ridgeLine = 1.0 - smoothstep(1.0, 5.6, abs(dist + 4.0));
        gSum += 0.0045 * (1.63 * ridgeLine - 2.97 * trench);
        aSum += 0.09 * ridgeLine - 0.21 * trench;
      }
      h += grabenEnv * gSum;
      albedo += grabenEnv * aSum;
    }

    // 切线空间微凹凸法线（滤除超高频噪声并对屏幕导数限幅，避免晨昏线掠射胡椒盐噪点）
    vec3 dx = dFdx(n);
    vec3 dy = dFdy(n);
    vec3 ax = cross(dy, n);
    vec3 ay = cross(n, dx);
    float det = dot(dx, ax);
    float dhx = clamp(dFdx(h), -0.012, 0.012);
    float dhy = clamp(dFdy(h), -0.012, 0.012);
    vec3 grad = abs(det) > 1e-7 ? ((ax * dhx + ay * dhy) * sign(det) / abs(det)) : vec3(0.0);
    grad *= inversesqrt(1.0 + 0.85 * dot(grad, grad));
    vec3 N = normalize(n - 0.26 * grad);

    float ndl = dot(n, sun);
    float diffuse = mix(max(0.0, ndl), max(0.0, dot(N, sun)), 0.72);
    float day = smoothstep(-0.08, 0.14, ndl);
    float direct = day * pow(max(diffuse, 1e-5), 0.66);

    float alb = sat(albedo);
    vec3 coolIce = srgbToLin(vec3(0.47, 0.534, 0.611));
    vec3 warmFrost = srgbToLin(vec3(0.976, 0.931, 0.856));
    vec3 mineral = mix(coolIce, warmFrost, smoothstep(0.31, 0.78, alb));
    float occ = 0.54 + 0.46 * smoothstep(-0.04, 0.015, h);

    vec3 key = mix(srgbToLin(vec3(1.0, 0.755, 0.49)), srgbToLin(vec3(1.0, 0.983, 0.93)), smoothstep(-0.07, 0.46, ndl));
    vec3 blueFill = srgbToLin(vec3(0.29, 0.60, 0.917));
    float ambient = 0.046 + 0.14 * max(0.0, N.y + 0.21) + 0.08 * max(0.0, N.x);
    vec3 indirect = blueFill * ambient * occ * 0.24;

    vec3 color = mineral * (0.28 + 0.85 * alb) * (key * direct * 1.48 + indirect) + vec3(0.002, 0.004, 0.009);
    float glaze = pow(max(1e-5, dot(N, normalize(sun + toEye))), 35.0);
    color += key * day * (0.04 + 0.10 * smoothstep(0.3, 0.9, alb)) * glaze;

    gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * 判断当前目标是否为 Sirius III 的卫星 Canis I（sir3-i）。
 */
export function isCanisIOrbit(target, state) {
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
 * 构造 Canis I 原生 07+09 真身球体。
 */
export function createCanisIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Canis I globe requires THREE and a positive finite radius');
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
  mesh.name = 'sir3-i-native-globe';
  mesh.userData = {
    canisINativeOrbit: true,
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
