/**
 * Sirius III（天狼星 III）原生 09 近轨真身球体模块
 *
 * 将专属观测器 `src/celestial-observers/sirius-3/scene.mjs` 的核心程序化视觉
 * 移植到 Three.js 原生 3D 近轨舞台：
 * - 浓郁钴蓝 / 冰白流体卷曲湍流云带与五重涡旋风暴眼
 * - 极区青绿极光、大气临边瑞利散射与晨昏线微光
 * - 多层次暖冰尘宽环（1.08R–2.70R 2048 级非周期环缝光深剖面）
 * - 球面与环面严格共面，并共享同一局部坐标系实现精准双向环影投射
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-3';
const ROUTE_ID = 'atlas-orbit:sirius-3';
const RING_INNER_RATIO = 1.08;
const RING_OUTER_RATIO = 2.70;
const RING_PROFILE_WIDTH = 2048;

function createRng(seed = 94727) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseData = null;
function getNoiseLatticeBytes() {
  if (cachedNoiseData) return cachedNoiseData;
  const image = new Uint8Array(256 * 256 * 4);
  const rand = createRng(94727);
  for (let i = 0; i < image.length; i += 4) {
    image[i] = Math.floor(rand() * 256);
    image[i + 2] = Math.floor(rand() * 256);
    image[i + 3] = 255;
  }
  for (let i = 0; i < 65536; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    image[4 * i + 1] = image[4 * (x + 256 * y)];
  }
  cachedNoiseData = image;
  return cachedNoiseData;
}

let cachedRingProfile = null;
function getRingProfileBytes() {
  if (cachedRingProfile) return cachedRingProfile;
  const width = RING_PROFILE_WIDTH;
  const map = new Uint8Array(width * 4);
  const rand = createRng(94727);
  // 复刻 sirius-3/scene.mjs 的非周期环带、缝隙与细亮环剖面（单位：行星赤道半径）
  const radii = [
    [1.12, 1.36, 0.048, 0.18, 0.09],
    [1.27, 1.465, 0.21, 0.33, 0.035],
    [1.486, 1.585, 0.52, 0.62, 0.004],
    [1.59, 1.738, 1.15, 0.91, 0.017],
    [1.74, 1.88, 1.8, 0.58, 0.017],
    [1.79, 1.908, 0.61, 0.84, 0.001],
    [1.929, 1.999, 0.059, 0.27, 0.016],
    [2.016, 2.327, 0.44, 0.81, 0.004],
    [2.332, 2.357, 0.36, 0.43, 0.003],
    [2.37, 2.432, 0.22, 0.55, 0.029],
    [2.461, 2.477, 0.106, 0.2, 0.007],
    [2.48, 2.67, 0.017, 0.1, 0.115],
  ];
  const gaps = [
    [1.33, 0.008, 0.83], [1.419, 0.013, 0.95], [1.522, 0.009, 0.95], [1.636, 0.01, 0.61],
    [1.683, 0.002, 0.98], [1.76, 0.004, 0.92], [1.87, 0.005, 0.98], [1.895, 0.001, 0.93],
    [2.123, 0.005, 0.77], [2.223, 0.017, 0.97], [2.26, 0.003, 0.96], [2.296, 0.002, 0.79],
    [2.397, 0.006, 0.9],
  ];
  const thin = [
    [1.19, 0.0012, 0.09], [1.43, 0.001, 0.51], [1.48, 0.002, 0.22], [1.938, 0.001, 0.48],
    [1.994, 0.002, 0.39], [2.226, 0.001, 0.27], [2.365, 0.0017, 0.36], [2.47, 0.001, 0.44],
    [2.526, 0.002, 0.085], [2.546, 0.001, 0.07],
  ];
  const rnd = Array.from({ length: width }, () => rand() - 0.5);
  const spectrum = (i, f) => {
    const idx = Math.floor(i / f);
    return rnd[idx] * 0.7 + rnd[(idx + 37) % width] * 0.3;
  };
  for (let i = 0; i < width; i += 1) {
    const r = ((i + 0.5) / width) * 3.0;
    const gauss = (u, w) => Math.exp(-(((r - u) / w) ** 2));
    let tau = 0;
    let warm = 0;
    for (const [lo, hi, t, h, w] of radii) {
      const v = Math.max(0, Math.min(1, (r - lo) / w, (hi - r) / w));
      if (v > 0) {
        tau += t * v;
        warm = h;
      }
    }
    const striae = spectrum(i, 1) * 0.37 + spectrum(i, 3) * 0.45
      + spectrum(i, 10) * 0.43 + spectrum(i, 26) * 0.37;
    const ripple = Math.sin(60 * Math.log(Math.abs(r - 1.91) + 0.016)) * 0.083
      + 0.072 * Math.cos(570 * r);
    tau *= Math.max(0.03, 1 + striae + ripple);
    for (const [u, w, d] of gaps) tau *= 1 - d * gauss(u, w);
    for (const [u, w, d] of thin) tau += d * gauss(u, w);
    const brightness = 0.75 + striae * 0.56 + 0.1 * Math.cos(73 * r) + ripple * 0.43;
    map[i * 4] = Math.round(Math.min(255, Math.sqrt(Math.max(0, tau) / 4) * 255));
    map[i * 4 + 1] = Math.round(255 * Math.min(1, Math.max(0, warm + striae * 0.37)));
    map[i * 4 + 2] = Math.round(255 * Math.max(0, Math.min(1, brightness)));
    map[i * 4 + 3] = 255;
  }
  cachedRingProfile = map;
  return cachedRingProfile;
}

const SHARED_NOISE_GLSL = /* glsl */ `
  const float S3_PI = 3.141592654;
  const float S3_TAU = 6.283185307;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  mat2 rot2(float t) {
    float c = cos(t);
    float s = sin(t);
    return mat2(c, s, -s, c);
  }
  vec3 grainField(vec2 p) {
    return texture2D(uGrain, (p + 0.5) / 256.0).rgb;
  }
  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 slices = grainField(i.xy + f.xy + vec2(37.0, 17.0) * i.z).rg;
    return mix(slices.x, slices.y, f.z) - 0.5;
  }
  float clouds(vec3 p) {
    return n3(p)
      + 0.55 * n3(2.08 * p + 17.0)
      + 0.32 * n3(4.13 * p - 11.0)
      + 0.19 * n3(8.45 * p)
      + 0.089 * n3(16.7 * p - 2.0);
  }
  float depthAt(vec3 band) {
    return 4.0 * band.x * band.x;
  }
  vec3 sampleRingProfile(float r) {
    return texture2D(uRingProfile, vec2(clamp(r / 3.0, 0.0, 1.0), 0.5)).rgb;
  }
`;

const GLOBE_VERTEX_SHADER = /* glsl */ `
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
    vLocalSun = normalize(vec3(dot(uLight, axisX), dot(uLight, axisY), dot(uLight, axisZ)));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLOBE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uGrain;
  uniform sampler2D uRingProfile;
  uniform float uWeatherTime;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;

  ${SHARED_NOISE_GLSL}

  void eddy(inout vec2 ll, vec2 center, vec2 size, float spin, inout float ridges) {
    vec2 d = ll - center;
    d.x = atan(sin(d.x), cos(d.x) + 1e-7);
    d /= size;
    float r = length(d);
    if (r > 2.35) return;
    float twist = spin * exp(-1.3 * r * r);
    vec2 v = rot2(twist) * d;
    ll += (v - d) * size;
    ridges += 0.32 * exp(-70.0 * (r - 0.77) * (r - 0.77))
      - 0.36 * exp(-20.0 * r * r)
      + 0.12 * exp(-3.0 * r * r) * sin(38.0 * r + v.x * 4.0);
  }

  vec3 sampleAtmospherePigment(vec3 sphere, float drift) {
    float lat = asin(clamp(sphere.y, -1.0, 1.0));
    float lon = (abs(sphere.x) + abs(sphere.z)) > 1e-5 ? atan(sphere.z, sphere.x) : 0.0;
    vec2 ll = vec2(lon + drift * 0.008, lat);
    ll.y += 0.018 * clouds(sphere * 7.0);
    ll.x += 0.018 * clouds(sphere * 11.0 + 99.0);

    float vortex = 0.0;
    eddy(ll, vec2(1.86, 0.20), vec2(0.278, 0.128), 5.0, vortex);
    eddy(ll, vec2(1.40, 0.46), vec2(0.109, 0.06), -3.8, vortex);
    eddy(ll, vec2(2.47, -0.54), vec2(0.175, 0.08), 4.4, vortex);
    eddy(ll, vec2(-0.4, -0.19), vec2(0.235, 0.145), -4.7, vortex);
    eddy(ll, vec2(-2.23, 0.61), vec2(0.206, 0.086), 4.7, vortex);

    vec3 p = vec3(cos(ll.x), sin(ll.x), ll.y);
    float shear = 0.105 * sin(ll.y * 16.0) + 0.048 * sin(ll.y * 38.0 + 0.5)
      + 0.009 * cos(ll.y * 71.0 + 0.9);
    p.xy = rot2(shear) * (p.xy * cos(ll.y));

    for (int i = 0; i < 5; i++) {
      float f = 7.0 * exp2(float(i));
      vec3 a = p * vec3(f, f, f * 1.85);
      vec2 warp = vec2(n3(a), n3(a + 44.0));
      p.xy = rot2(1.58 * warp.x / f) * p.xy;
      p.z += 0.66 * warp.y / f;
    }

    float v = p.z + 0.012 * n3(sphere * 6.0);
    float fibers = clouds(p * vec3(21.0, 21.0, 105.0));
    float streaks = clouds(p * vec3(53.0, 53.0, 220.0) + 200.0);
    float bands = 0.16 * cos(14.0 * v - 0.5) + 0.10 * sin(22.0 * v + 1.4)
      + 0.085 * cos(42.0 * v + 0.6) + 0.044 * sin(107.0 * v) + 0.061 * cos(66.0 * v - 1.7);
    float heights = 0.42 + bands + 0.26 * fibers + 0.1 * streaks + vortex;

    float polar = smoothstep(1.08, 1.56, abs(lat));
    if (polar > 0.001) {
      float jet = 0.085 * clouds(sphere * 43.0) + 0.035 * clouds(sphere * 177.0);
      heights = mix(heights, 0.23 + 0.14 * sin(48.0 * v) + jet, polar);
    }

    // 转换至线性空间下的浓郁钴蓝 -> 青蓝 -> 冰白与暖金云丝点缀
    float dark = smoothstep(0.38, 0.82, heights);
    vec3 pigment = mix(vec3(0.010, 0.036, 0.115), vec3(0.022, 0.220, 0.480), smoothstep(0.10, 0.56, heights));
    pigment = mix(pigment, vec3(0.76, 0.90, 0.96), dark);
    pigment += vec3(0.045, 0.022, -0.005) * smoothstep(0.36, 0.58, fibers + 0.3 * streaks);
    pigment += vec3(0.032, 0.062, 0.092) * (streaks + 0.35 * polar);
    return max(pigment, vec3(0.002));
  }

  float ringTransmittance(vec3 p, vec3 star) {
    if (abs(star.y) < 1e-4) return 1.0;
    float t = -p.y / star.y;
    if (t <= 0.0) return 1.0;
    float radius = length(p.xz + star.xz * t);
    if (radius > 2.72 || radius < 1.09) return 1.0;
    float opacity = depthAt(sampleRingProfile(radius));
    return exp(-opacity / max(0.08, abs(star.y)));
  }

  void main() {
    vec3 n = normalize(vLocalDir);
    vec3 star = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);

    float nl = dot(n, star);
    float nv = sat(dot(n, toEye));
    float shadow = ringTransmittance(n, star);
    float lit = pow(sat((nl + 0.075) / 1.075), 0.72);
    float limb = pow(1.0 - nv, 1.83);

    vec3 pigment = sampleAtmospherePigment(n, uWeatherTime);
    vec3 reflected = pigment * vec3(0.74, 0.97, 1.10) * (1.20 - 0.16 * limb);

    // 环反照、夜半球暗面散射与晨昏微光
    float eqGlow = exp(-6.0 * abs(n.y)) * 0.57 + 0.12;
    vec3 c = reflected * (0.018 + 0.055 * eqGlow + 0.025 * sat(nl));
    c += reflected * lit * (0.09 + 0.91 * shadow);

    float terminator = exp(-abs(nl) * 15.0);
    c += vec3(0.038, 0.105, 0.175) * terminator * 0.24 * shadow;

    float rim = smoothstep(-0.23, 0.42, nl);
    vec3 iceAtmo = vec3(0.045, 0.21, 0.82);
    c += iceAtmo * limb * (0.10 + 0.56 * rim) * (0.24 + 0.76 * shadow);
    c += vec3(0.24, 0.68, 0.98) * pow(1.0 - nv, 6.5) * (0.022 + 0.72 * rim) * (0.2 + 0.8 * shadow);

    // 极区青绿极光
    float absLat = asin(abs(n.y));
    if (absLat > 0.76 && nl < 0.4) {
      float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.z, n.x) : 0.0;
      float thin = 1.10 + 0.091 * sin(3.0 * lon + 0.72) + 0.064 * clouds(n * 11.0) + 0.026 * n3(n * 44.0);
      float ripple = sat(0.46 + 0.82 * clouds(n * 8.0) + 0.19 * n3(n * 45.0));
      float veil = (1.0 - smoothstep(-0.39, 0.04, nl)) * (0.26 + 0.87 * ripple);
      c += vec3(0.014, 0.25, 0.18) * exp(-44.0 * abs(absLat - thin)) * veil;
      c += vec3(0.008, 0.055, 0.15) * exp(-16.0 * abs(absLat - thin - 0.055)) * veil;
    }

    gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const RING_VERTEX_SHADER = /* glsl */ `
  uniform float uPlanetRadius;
  uniform vec3 uLight;
  varying vec3 vLocalUnitPos;
  varying vec3 vLocalEye;
  varying vec3 vLocalSun;
  void main() {
    vLocalUnitPos = position / max(uPlanetRadius, 1e-5);
    vec3 axisX = normalize(modelMatrix[0].xyz);
    vec3 axisY = normalize(modelMatrix[1].xyz);
    vec3 axisZ = normalize(modelMatrix[2].xyz);
    float scale = length(modelMatrix[0].xyz);
    vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 eyeVec = cameraPosition - centerWorld;
    vLocalEye = vec3(dot(eyeVec, axisX), dot(eyeVec, axisY), dot(eyeVec, axisZ)) / max(scale * uPlanetRadius, 1e-5);
    vLocalSun = normalize(vec3(dot(uLight, axisX), dot(uLight, axisY), dot(uLight, axisZ)));
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const RING_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uGrain;
  uniform sampler2D uRingProfile;
  uniform float uWeatherTime;
  varying vec3 vLocalUnitPos;
  varying vec3 vLocalEye;
  varying vec3 vLocalSun;

  ${SHARED_NOISE_GLSL}

  float planetRingShadow(vec3 p, vec3 star) {
    float span = max(0.0, -dot(star, p));
    float penumbra = 0.003 + 0.019 * span;
    return smoothstep(1.0 - penumbra, 1.0 + penumbra, length(p + star * span));
  }

  void main() {
    vec3 p = vLocalUnitPos;
    float r = length(p.xz);
    float footprint = fwidth(r);
    if (r < ${RING_INNER_RATIO.toFixed(2)} || r > ${RING_OUTER_RATIO.toFixed(2)}) discard;

    vec3 ray = normalize(p - vLocalEye);
    vec3 star = normalize(vLocalSun);
    vec3 band = sampleRingProfile(r);

    // 近距螺旋冰尾迹细节，随像素尺度平滑消隐防摩尔纹
    float eyeDist = length(p - vLocalEye);
    float nearField = (1.0 - smoothstep(0.06, 0.28, abs(vLocalEye.y))) * (1.0 - smoothstep(2.9, 5.2, eyeDist));
    float wakes = n3(p * vec3(81.0, 0.0, 109.0) + r * 340.0 + vec3(0.0, 0.0, uWeatherTime * 0.05));
    float texStrength = nearField * (1.0 - smoothstep(0.006, 0.016, footprint));

    float tau = depthAt(band) * (1.0 + texStrength * 0.9 * wakes);
    float warmth = band.g * (1.0 - 0.49 * texStrength);
    float bright = band.b + texStrength * (0.29 * wakes + 0.11 * n3(p * 381.0));

    float mu = max(0.015, abs(ray.y));
    float mu0 = max(0.04, abs(star.y));
    float alpha = 1.0 - exp(-tau / mu);
    if (alpha < 0.008) discard;

    float spot = planetRingShadow(p, star);
    bool litFace = (ray.y * star.y) < 0.0;
    float glint = pow(sat(0.5 + 0.5 * dot(ray, star)), 9.0);
    float forwardGlow = glint * (1.5 + 3.6 * exp(-2.0 * tau));
    float scatter = mu0 / (mu0 + mu);
    float reflectance = litFace ? (0.32 + 1.24 * scatter) : (0.10 + 1.12 * exp(-1.75 * tau));

    // 线性空间暖冰尘金与冷冰晶双色混成
    vec3 hue = mix(vec3(0.068, 0.25, 0.78), vec3(0.92, 0.50, 0.20), smoothstep(0.12, 0.97, warmth));
    vec3 grains = mix(hue, vec3(0.98, 0.88, 0.70), smoothstep(0.75, 1.0, bright) * 0.76);
    float albedo = bright * (0.68 + 0.39 * smoothstep(0.11, 0.55, tau));
    vec3 flux = grains * albedo * reflectance;
    flux += mix(vec3(0.36, 0.58, 0.96), vec3(0.96, 0.44, 0.14), warmth) * forwardGlow * (0.24 + 0.52 * bright);

    // 本影暗面保留微弱行星反照冷蓝光
    float shine = pow(sat(1.0 - (r - 1.05) / 1.62), 2.0);
    vec3 c = flux * (0.018 + 0.982 * spot) + vec3(0.045, 0.20, 0.76) * bright * (0.042 + 0.28 * shine);
    c += texStrength * vec3(0.14, 0.36, 0.92) * spot * smoothstep(0.28, 0.43, wakes);

    gl_FragColor = vec4(max(c, vec3(0.0)), clamp(alpha, 0.0, 0.98));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * 判断当前近轨目标是否为天狼星官方目录中的 Sirius III。
 */
export function isSirius3Orbit(target, state) {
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
    && [target.route, body.route].every((r) => r == null || r === ROUTE_ID),
  );
}

/**
 * 构造 Sirius III 原生 09 近轨真身球体与同轴暖冰尘宽环。
 * 纯程序化 DataTexture + ShaderMaterial，可在无 WebGL 上下文的 Node 环境构造。
 */
export function createSirius3OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Sirius III globe requires THREE and a positive finite radius');
  }

  const grainTex = new THREE.DataTexture(getNoiseLatticeBytes().slice(), 256, 256, THREE.RGBAFormat);
  grainTex.wrapS = THREE.RepeatWrapping;
  grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.magFilter = THREE.LinearFilter;
  grainTex.minFilter = THREE.LinearFilter;
  grainTex.generateMipmaps = false;
  grainTex.needsUpdate = true;

  const ringProfileTex = new THREE.DataTexture(
    getRingProfileBytes().slice(),
    RING_PROFILE_WIDTH,
    1,
    THREE.RGBAFormat,
  );
  ringProfileTex.wrapS = THREE.ClampToEdgeWrapping;
  ringProfileTex.wrapT = THREE.ClampToEdgeWrapping;
  ringProfileTex.magFilter = THREE.LinearFilter;
  ringProfileTex.minFilter = THREE.LinearFilter;
  ringProfileTex.generateMipmaps = false;
  ringProfileTex.needsUpdate = true;

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uGrain: { value: grainTex },
      uRingProfile: { value: ringProfileTex },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'sirius-3-native-globe';
  globe.userData.sirius3NativeOrbit = true;
  globe.userData.skipBuiltinRings = true;

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER_RATIO, radius * RING_OUTER_RATIO, 192, 4);
  ringGeo.rotateX(-Math.PI * 0.5);

  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uGrain: { value: grainTex },
      uRingProfile: { value: ringProfileTex },
      uWeatherTime: sharedWeatherTime,
      uPlanetRadius: { value: radius },
    },
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true },
  });

  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'sirius-3-native-rings';
  globe.add(ringMesh);

  let disposed = false;
  globeMat.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    ringGeo.dispose();
    ringMat.dispose();
    grainTex.dispose();
    ringProfileTex.dispose();
  });

  return globe;
}
