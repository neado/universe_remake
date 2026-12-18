/**
 * Sirius II（天狼星 II · 炽漠岩星）原生 07+09 真身球体模块
 *
 * 移植自 `src/celestial-observers/sirius-2/planet.mjs`：
 * - 3D 球面分层沉积岩阶地（19 级风成岩台）+ 褶皱断崖
 * - 弯弧大峡谷与分叉支谷中的脉动炽热熔岩裂隙（及周边热晕）
 * - 8 座标志性撞击盆地与多尺度硅尘涡羽（含太阳投影本影与铁锈/微蓝大气临边）
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-2';
const ROUTE_ID = 'atlas-orbit:sirius-2';

function createRng(seed = 0x53495232) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedLatticeBytes = null;
function getLatticeBytes() {
  if (cachedLatticeBytes) return cachedLatticeBytes;
  const rand = createRng(0x53495232);
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 1] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < 65536; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 3] = bytes[4 * (x + 256 * y)];
  }
  cachedLatticeBytes = bytes;
  return cachedLatticeBytes;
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
  uniform sampler2D uLattice;
  uniform float uWeatherTime;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;

  float sq(float x) { return x * x; }
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float ridge(float x) { return 1.0 - abs(2.0 * x - 1.0); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }

  vec4 sampleLat(vec2 p) {
    return texture2D(uLattice, (p + 0.5) / 256.0);
  }

  float N(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
    vec2 a = sampleLat(uv).ra;
    return mix(a.x, a.y, f.z);
  }

  vec3 V(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv0 = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
    vec2 uv1 = uv0 + vec2(37.0, 17.0);
    return mix(sampleLat(uv0).rgb, sampleLat(uv1).rgb, f.z) - 0.5;
  }

  const mat3 SPIN = mat3(0.80, 0.60, 0.0, -0.36, 0.48, 0.80, 0.48, -0.64, 0.60);
  float fb(vec3 p) {
    float f = 0.0;
    float k = 0.55;
    for (int j = 0; j < 6; j++) {
      f += k * N(p);
      p = SPIN * p * 2.09 + 12.1;
      k *= 0.465;
    }
    return f;
  }

  float crater(vec3 n, vec3 c, float radius) {
    float d = length(n - normalize(c)) / radius;
    return 0.176 * exp(-sq((d - 0.94) * 9.0))
      - 0.195 * (1.0 - smoothstep(0.55, 0.93, d))
      + 0.118 * exp(-sq(d * 6.0));
  }

  struct Sirius2Rock {
    float h;
    float floorMask;
    float lava;
    float hot;
    float sand;
    float smoke;
  };

  Sirius2Rock evalRock(vec3 n, float detail) {
    vec3 m = n + 0.16 * V(n * 4.2) + 0.063 * V(n * 10.3) + 0.018 * V(n * 34.0) + 0.007 * V(n * 75.0);
    float bed = fb(m * 3.5 + 4.0);
    float lint = fb(n * 53.0);
    float grains = N(n * 280.0) * detail + 0.5 * (1.0 - detail);

    float arc = dot(m, vec3(0.71, -0.81, 0.09)) - 0.12 + 0.095 * sin(m.y * 7.0 + 1.25);
    float f = abs(arc + 0.030 * (lint - 0.5) + 0.016 * (N(n * 81.0) - 0.5));
    float side = abs(arc - 0.27 * sin(3.0 * m.x + 0.31) - 0.035 + 0.024 * (lint - 0.5));
    float abyss = min(f, side + 0.074);
    float valley = 1.0 - smoothstep(0.04, 0.14, abyss);

    float outcrop = ridge(fb(m * 11.8) * 1.6 - 0.29);
    float fold = 1.0 - abs(2.0 * fb(35.0 * m + V(m * 24.0) * 0.7) - 1.0);
    float stone = N(m * 112.0 + 8.0);
    float talus = smoothstep(0.13, 0.48, outcrop);
    float rise = smoothstep(0.35, 0.64, bed);
    float band = bed * 19.0;
    float shelf = (floor(band) + smoothstep(0.23, 0.78, fract(band))) / 19.0;

    float h = 0.73 * shelf + 0.19 * rise + 0.040 * lint + 0.005 * grains;
    h += talus * (0.042 * fold + 0.016 * stone);
    h += (1.0 - outcrop) * (0.067 + rise * 0.085) + 0.14 * exp(-sq((abyss - 0.115) * 23.0));
    h -= valley * 0.27;
    h += 0.028 * (1.0 - smoothstep(0.1, 0.7, valley)) * sin(12.0 * m.y + 45.0 * fb(m * 4.0) + 1.7 * lint);
    h -= 0.063 * exp(-f * 49.0);

    vec3 v = n + 0.008 * V(n * 19.0) + 0.003 * V(n * 88.0);
    h += crater(v, vec3(-0.49, 0.54, 0.74), 0.238) + crater(v, vec3(-0.3, 0.61, 0.77), 0.065);
    h += crater(v, vec3(-0.58, -0.32, 0.90), 0.114) + crater(v, vec3(0.57, 0.22, 0.91), 0.093);
    h += crater(v, vec3(0.53, 0.62, 0.70), 0.18) + crater(v, vec3(0.71, -0.48, 0.68), 0.19);
    h += crater(v, vec3(-0.26, 0.94, -0.14), 0.25) + crater(v, vec3(-0.41, 0.88, -0.32), 0.064);

    float molten = fb(n * 7.5 + 7.0) + 0.23 * (lint - 0.44) + 0.11 * (grains - 0.5);
    float channel = min(f, side * 1.77 + 0.006) + 0.0045 * grains;
    float primary = (1.0 - smoothstep(0.003, 0.016, channel)) * smoothstep(0.32, 0.68, molten);
    float cracks = abs(fb(m * 10.0) - 0.502);
    float feeder = (1.0 - smoothstep(0.0, 0.035, cracks)) * smoothstep(0.36, 0.61, molten) * smoothstep(0.23, 0.67, 1.0 - abyss);
    float conduit = smoothstep(0.33, 0.69, fb(n * 3.0 + 19.0));
    float oasis = exp(-sq(distance(n, normalize(vec3(0.14, 0.035, 1.0))) * 4.4));
    float belt = clamp(0.08 + 0.7 * conduit + oasis, 0.0, 1.0);
    float flow = max(primary, feeder * 0.47 * valley) * belt;
    float halo = smoothstep(0.24, 0.68, molten)
      * (exp(-channel * 23.0) + 0.26 * exp(-cracks * 13.0) * smoothstep(0.19, 0.8, 1.0 - abyss));

    // 局地风成硅尘羽
    vec3 c = normalize(vec3(-0.345, -0.074, 0.91));
    vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), c));
    vec3 b = cross(c, t);
    vec2 q = vec2(dot(n, t), dot(n, b));
    q.y = 1.27 * q.y + 0.38 * q.x;
    q += 0.044 * V(n * 7.6).yz + 0.013 * V(n * 36.0).xy;
    float rq = length(q);
    float rotA = 4.5 * exp(-rq * 3.4) + 0.32 * V(n * 11.0).x + uWeatherTime * 0.012;
    q = mat2(cos(rotA), sin(rotA), -sin(rotA), cos(rotA)) * q;
    vec3 w = vec3(q * vec2(5.5, 14.0), 3.5);
    float plumeF = fb(w + V(w * 0.7) * 2.87 + V(w * 2.16) * 0.92);
    float rarefied = exp(-sq((rq - 0.24) * 4.14)) * smoothstep(0.25, 0.88, dot(c, n));
    float windShear = smoothstep(0.33, 0.61, fb(6.0 * n + V(20.0 * n) * 0.35));
    float smoke = smoothstep(0.35, 0.71, plumeF) * rarefied * (0.39 + 0.61 * windShear)
      * (1.0 - 0.67 * smoothstep(0.56, 0.76, h * 0.77));

    float sand = bed + 0.17 * (lint - 0.5) + 0.058 * (stone - 0.5) - 0.16 * valley;
    return Sirius2Rock(h, valley, flow, halo * belt * (0.2 + 0.8 * valley), sand, smoke);
  }

  void main() {
    vec3 n = normalize(vLocalDir);
    vec3 sun = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);
    float z = sat(dot(n, toEye));
    float pixel = length(fwidth(n));
    float detail = 1.0 - smoothstep(0.002, 0.014, pixel);

    Sirius2Rock k = evalRock(n, detail);
    float h = k.h * 0.77;

    // 切线空间微凹凸法线
    vec3 dx = dFdx(n);
    vec3 dy = dFdy(n);
    vec3 a = cross(dy, n);
    vec3 b = cross(n, dx);
    float det = dot(dx, a);
    vec3 grad = (a * dFdx(h) + b * dFdy(h)) * sign(det) / max(abs(det), 1e-10);
    grad *= inversesqrt(1.0 + 0.002 * dot(grad, grad));
    vec3 geom = normalize(n - 0.036 * grad);

    float mu = dot(n, sun);
    float day = smoothstep(-0.14, 0.22, mu);
    float lambert = max(0.0, dot(geom, sun)) * day;
    float ambient = clamp(dot(n, geom), 0.0, 1.0);
    float fine = (N(n * 310.0) - 0.5) * detail;

    vec3 darkBasalt = srgbToLin(vec3(0.089, 0.102, 0.141));
    vec3 ironRust = srgbToLin(vec3(0.673, 0.334, 0.205));
    vec3 paleSand = srgbToLin(vec3(0.95, 0.80, 0.62));
    vec3 rust = mix(darkBasalt, ironRust, smoothstep(0.261, 0.57, k.sand));
    rust = mix(rust, paleSand, smoothstep(0.472, 0.691, k.sand));
    float strata = 1.0 - smoothstep(0.06, 0.24, abs(fract(h * 23.0) - 0.49));
    rust *= 1.0 - 0.064 * strata + 0.123 * fine;

    float trench = clamp(0.46 + h * 0.73, 0.31, 1.0);
    vec3 body = rust * (1.28 * lambert + 0.032) * (0.68 + 0.32 * ambient) * trench + vec3(0.004, 0.006, 0.014);
    float rim = max(0.0, 1.0 - z);
    body += srgbToLin(vec3(0.043, 0.083, 0.129)) * smoothstep(0.0, 0.44, mu) * ambient;
    body += srgbToLin(vec3(0.083, 0.128, 0.182)) * sq(rim) * (0.26 + 0.67 * max(0.0, mu));

    // 炽热熔岩裂隙与周围暗红热晕
    float lava = sqrt(min(0.99, k.lava + 0.175 * k.hot));
    lava = lava * lava;
    float pulse = 0.94 + 0.06 * sin(uWeatherTime * 1.4 + k.sand * 8.0);
    body += k.hot * vec3(0.22, 0.032, 0.006) * pulse;
    body += vec3(1.55, 0.16, 0.012) * lava * pulse + vec3(1.2, 0.95, 0.38) * sq(lava) * pulse;

    // 硅尘羽与低轨微光
    vec3 dustCol = mix(srgbToLin(vec3(0.42, 0.298, 0.255)), srgbToLin(vec3(0.96, 0.76, 0.54)), clamp(0.67 + k.smoke * 0.5, 0.0, 1.0));
    body = mix(body, dustCol, clamp(k.smoke * day * 0.82, 0.0, 0.82));

    float flight = 1.0 - smoothstep(0.01, 0.64, z);
    body += srgbToLin(vec3(0.99, 0.48, 0.23)) * day * flight * 0.22;
    body += vec3(0.16, 0.035, 0.008) * exp(-sq(mu * 5.0)) * smoothstep(-0.21, 0.3, mu);
    body += srgbToLin(vec3(0.58, 0.735, 1.0)) * exp(-z * 8.0) * (0.04 + 0.90 * max(mu, 0.0));
    body += srgbToLin(vec3(0.92, 0.575, 0.30)) * exp(-z * 6.0) * max(mu, 0.0) * 0.65;

    gl_FragColor = vec4(max(body, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * 判断当前目标是否为天狼星官方目录中的 Sirius II。
 */
export function isSirius2Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset !== true || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

/**
 * 构造 Sirius II 原生 07+09 真身球体。
 */
export function createSirius2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Sirius II globe requires THREE and a positive finite radius');
  }
  const latticeTex = new THREE.DataTexture(getLatticeBytes().slice(), 256, 256, THREE.RGBAFormat);
  latticeTex.wrapS = THREE.RepeatWrapping;
  latticeTex.wrapT = THREE.RepeatWrapping;
  latticeTex.magFilter = THREE.LinearFilter;
  latticeTex.minFilter = THREE.LinearFilter;
  latticeTex.generateMipmaps = false;
  latticeTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uLattice: { value: latticeTex },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    extensions: { derivatives: true },
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sirius-2-native-globe';
  mesh.userData = {
    sirius2NativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    latticeTex.dispose();
  });

  return mesh;
}
