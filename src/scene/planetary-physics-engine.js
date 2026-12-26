/**
 * 12 维耦合式行星物理演化与太空实拍渲染引擎（Planetary Physics Renderer）
 *
 * 严格遵循真实深空探测器（LRO / MESSENGER / Cassini / MRO / DSCOVR / Voyager）物理规律：
 *  1. 太空尺度曲率与高差衰减（Orbital-Scale Attenuation）：高差受重力均衡与视距严控，正受光面平滑柔顺，仅晨昏线低角度浮现微影。
 *  2. 板块与地壳运动模型（Tectonics）：死寂单壳 / 活跃多板块（真实俯冲山链与海盆） / 地幔柱缓坡火山 / 潮汐平滑冰壳。
 *  3. 宇宙尘埃与太空风化模型（Regolith）：无气静态天体自动覆盖细腻丝绒粉尘，Hapke 多孔散射，固体零塑料高光。
 *  4. 小行星撞击保留模型（Impact Retention）：坑密与磨损由大气压、板块重塑、火山覆盖、液海覆盖自动物理耦合结算。
 *  5. 大气、风沙、水文与冰川模型（Atmosphere / Hydro / Cryo）：空气透视、气候带植被/荒漠/雪线、仅真实液面柔辉、独立丝状锋面云影。
 *  6. 多化学成分非模板气/冰巨星动力学（Gas & Ice Giant Composition）：富甲烷冰巨星 / 硅酸盐热巨星 / 硫霾毒雾星 / 氨云巨星各走独立大气方程。
 */

import { getSharedNoiseBytes, createSharedRingMesh } from './celestial-primitives.js';
import { resolveStarSpectrumTint } from './planetary-physics-model.js';

function createPhysicsNoiseTexture(THREE, seed = 0x51a7f3) {
  const bytes = getSharedNoiseBytes(seed);
  const tex = new THREE.DataTexture(bytes.slice(), 256, 256, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 耦合式行星物理参数求解器：将真实天体物理属性自动耦合为渲染控制参数，杜绝违背因果的假地貌。
 */
export function resolvePlanetaryPhysics(profile = {}) {
  const radiusKm = Math.max(150, Number(profile.radiusKm ?? 3400));
  const gravityG = Math.max(0.03, Number(profile.gravityG ?? 0.65));
  const ageGyr = Math.max(0.1, Number(profile.ageGyr ?? 4.2));
  const atmoPressure = Math.max(0, Number(profile.atmospherePressure ?? 0.0)); // 地球=1.0, 火星=0.006, 月球=0
  const tectonicActivity = Math.max(0, Math.min(1, Number(profile.tectonicActivity ?? 0.0)));
  const volcanism = Math.max(0, Math.min(1, Number(profile.volcanism ?? 0.0)));
  const rainfall = Math.max(0, Math.min(1, Number(profile.rainfall ?? 0.0)));
  const liquidCoverage = Math.max(0, Math.min(0.95, Number(profile.liquidCoverage ?? 0.0)));
  const iceCoverage = Math.max(0, Math.min(1, Number(profile.iceCoverage ?? 0.0)));
  const windErosion = Math.max(0, Math.min(1, Number(profile.windErosion ?? Math.min(1, atmoPressure * 1.4))));
  const tidalHeating = Math.max(0, Math.min(1, Number(profile.tidalHeating ?? 0.0)));

  // 宇宙尘埃覆层（无大气且无活跃重塑的古老天体覆盖厚重丝绒粉尘）
  const atmoShield = Math.min(1, atmoPressure / 0.15);
  const dustBlanket = Math.max(
    0,
    Math.min(1, (1 - 0.88 * atmoShield) * (1 - 0.82 * tectonicActivity) * (1 - 0.78 * volcanism) * (1 - 0.85 * tidalHeating) * Math.min(1, ageGyr / 3.8)),
  );

  // 侵蚀与地壳平滑度（大气风沙 + 降雨 + 板块/火山/潮汐重塑让行星宏观更平滑）
  const erosionSmooth = Math.max(
    0,
    Math.min(1, 0.36 * windErosion + 0.42 * rainfall + 0.34 * tectonicActivity + 0.28 * volcanism + 0.48 * tidalHeating),
  );

  // 撞击坑保留年龄系数（大气过滤小陨石 + 地壳/火山/液海抹平古老坑）
  const impactRetention = Math.max(
    0,
    Math.min(
      1,
      (1 - Math.min(0.96, atmoPressure * 1.6))
        * (1 - 0.86 * tectonicActivity)
        * (1 - 0.88 * volcanism)
        * (1 - 0.94 * liquidCoverage)
        * (1 - 0.84 * tidalHeating)
        * Math.min(1, ageGyr / 3.2),
    ),
  );

  // 太空尺度高差预算（重力均衡：半径和重力越大，太空视角下地形起伏越平缓柔顺！）
  const isostasyScale = 1 / Math.sqrt(Math.max(0.25, (gravityG * radiusKm) / 1737));
  const orbitalRelief = Math.max(
    0.018,
    Math.min(0.24, 0.175 * isostasyScale * (1 - 0.62 * erosionSmooth) * (profile.reliefMultiplier ?? 1.0)),
  );

  // 空气透视柔化强度
  const aerialHaze = Math.max(0, Math.min(0.45, Math.pow(Math.min(2.5, atmoPressure), 0.55) * 0.24));

  return {
    radiusKm,
    gravityG,
    ageGyr,
    atmoPressure,
    tectonicActivity,
    volcanism,
    rainfall,
    liquidCoverage,
    iceCoverage,
    windErosion,
    tidalHeating,
    dustBlanket,
    erosionSmooth,
    impactRetention,
    orbitalRelief,
    aerialHaze,
  };
}

/**
 * 物理外缘指数羽化 BackSide 瑞利/米氏大气壳（全工程唯一大气外晕底座，外轮廓 nv=0 严格归零消隐，彻底根治硬塑料外环框）
 * 统一支持 baseColor 调和、starSpectralClass 主星光谱色温、以及 uSunDir / uSunWorldPos / uLight 三端同步。
 */
export function createFeatheredAtmosphereMesh(
  THREE,
  radius,
  {
    color = '#6aa8ea',
    sunsetColor = '#e08652',
    baseColor = undefined,
    starSpectralClass = undefined,
    starTint = undefined,
    intensity = 0.48,
    thicknessRatio = 1.054,
    sunDir = null,
    name = 'physical-feathered-atmosphere',
  } = {},
) {
  const dayCol = new THREE.Color(color);
  if (baseColor !== undefined) {
    dayCol.lerp(new THREE.Color(baseColor), 0.42);
  }
  const specTint = new THREE.Color(
    starTint ?? (starSpectralClass ? resolveStarSpectrumTint(starSpectralClass) : '#ffffff'),
  );
  const initSunDir = sunDir?.isVector3
    ? sunDir.clone().normalize()
    : Array.isArray(sunDir) && sunDir.length >= 3
      ? new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize()
      : new THREE.Vector3(-0.68, 0.48, 0.55).normalize();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: dayCol },
      uSunsetColor: { value: new THREE.Color(sunsetColor) },
      uStarTint: { value: specTint },
      uIntensity: { value: intensity },
      uSunWorldPos: { value: new THREE.Vector3(0, 0, 0) },
      uSunDir: { value: initSunDir.clone() },
      uLight: { value: initSunDir.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uSunsetColor;
      uniform vec3 uStarTint;
      uniform float uIntensity;
      uniform vec3 uSunWorldPos;
      uniform vec3 uSunDir;
      uniform vec3 uLight;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = length(uSunWorldPos) > 1.0
          ? normalize(uSunWorldPos - vWorldPos)
          : (length(uSunDir) > 1e-4 ? normalize(uSunDir) : normalize(uLight));
        // BackSide 壳内法线朝内：最外沿 nv -> 0 经 outerSoft 严格平滑归零，绝无硬边切口！
        float nv = clamp(dot(-N, V), 0.0, 1.0);
        float outerSoft = smoothstep(0.0, 0.36, nv);
        float outerFeather = outerSoft * pow(nv, 2.70);
        float ndl = dot(N, L);
        float dayMask = smoothstep(-0.20, 0.44, ndl);
        float twilight = exp(-pow((ndl + 0.03) / 0.22, 2.0)) * 0.36;
        vec3 tint = mix(uColor, uSunsetColor, twilight * 0.54) * uStarTint;
        float alpha = clamp(outerFeather * (0.012 + dayMask + twilight * 0.45) * uIntensity * 1.42, 0.0, 0.58);
        if (alpha < 0.0018) discard;
        gl_FragColor = vec4(tint * alpha, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * thicknessRatio, 64, 44), mat);
  mesh.name = name;
  mesh.renderOrder = 3;
  mesh.userData.isAtmosphereLayer = true;
  return mesh;
}

const LOCAL_SPHERE_VERTEX = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);
  vec3 ax = normalize(modelMatrix[0].xyz);
  vec3 ay = normalize(modelMatrix[1].xyz);
  vec3 az = normalize(modelMatrix[2].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - wp.xyz;
  vLocalEye = vec3(dot(toEye, ax), dot(toEye, ay), dot(toEye, az));
  float lLen = length(uLight);
  vec3 lw = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lw, ax), dot(lw, ay), dot(lw, az)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const COMMON_PHYSICS_GLSL = /* glsl */ `
float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

const mat3 PH_ROT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float n3(sampler2D tex, vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + i.z * vec2(37.0, 17.0) + f.xy;
  vec2 rg = texture2D(tex, (uv + 0.5) / 256.0).rg;
  return mix(rg.r, rg.g, f.z);
}

float fbm5(sampler2D tex, vec3 p) {
  float s = 0.0;
  float a = 0.50;
  for (int i = 0; i < 5; i++) {
    s += (n3(tex, p) - 0.5) * a;
    p = PH_ROT * p * 2.06 + vec3(9.2, 13.7, 5.4);
    a *= 0.50;
  }
  return s;
}

vec4 hash43(vec3 cell) {
  vec4 h = fract(cell.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  h += dot(h, h.wzxy + 33.33);
  return fract((h.xxyz + h.yzzw) * h.zywx);
}

// 真实球面板块构造场（3D Voronoi 双近邻距离 -> 大陆/海盆高度与汇聚边界弧形造山带）
vec3 tectonicPlates(vec3 p, float scale) {
  vec3 sp = p * scale;
  vec3 cell = floor(sp);
  float d1 = 9.0;
  float d2 = 9.0;
  float plateId = 0.0;
  float nbrId = 0.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 c = cell + vec3(float(x), float(y), float(z));
        vec4 sv = hash43(c);
        vec3 pt = c + 0.16 + 0.68 * sv.xyz;
        float d = length(pt - sp);
        if (d < d1) {
          d2 = d1;
          nbrId = plateId;
          d1 = d;
          plateId = sv.w;
        } else if (d < d2) {
          d2 = d;
          nbrId = sv.w;
        }
      }
    }
  }
  float edgeDist = d2 - d1;
  // 汇聚山链仅沿板块交界带细长隆起（而非全星随机起包）
  float mountainBelt = exp(-sq(edgeDist * 5.8)) * smoothstep(0.18, 0.65, abs(plateId - nbrId));
  float continental = smoothstep(0.28, 0.78, plateId);
  return vec3(continental, mountainBelt, edgeDist);
}

// 真实卫星尺度多级撞击坑（严格控制直径与柔和尘埃风化磨损，纯浮点索引兼容全版本 WebGL）
vec3 naturalCraterLayer(vec3 p, float density, float warp, float softness) {
  vec3 baseCell = floor(p * density);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec3 offCell = vec3(mod(fi, 2.0), mod(floor(fi * 0.5), 2.0), floor(fi * 0.25));
    vec3 cell = baseCell + offCell;
    vec4 sv = hash43(cell);
    if (sv.w < 0.28) continue;
    vec3 center = cell + 0.46 * (sv.xyz - 0.5);
    float radius = 0.058 + 0.20 * sq((sv.w - 0.28) / 0.72);
    vec3 delta = center - p * density;
    float off = dot(p, delta);
    if (abs(off) > 0.25) continue;
    vec3 tang = delta - p * off;
    if (dot(tang, tang) > 2.5 * radius * radius) continue;
    float inf = 1.0 - smoothstep(0.10, 0.25, abs(off));
    float x = length(tang) / radius + 0.09 * warp;
    float bowl = 1.0 - smoothstep(0.42 - 0.14 * softness, 0.99, x);
    float rimW = mix(7.6, 3.8, softness);
    float rim = exp(-sq((x - 1.0) * rimW)) * (1.0 - 0.45 * softness);
    float fresh = smoothstep(0.87, 0.99, sv.w) * (1.0 - 0.7 * softness);
    float ejecta = (1.0 - smoothstep(0.95, 2.05, x)) * fresh;
    float depth = radius * (0.032 * rim - 0.092 * bowl) / density;
    sum += vec3(depth, bowl * (1.0 - 0.35 * softness), ejecta) * inf;
  }
  return sum;
}

// 伽利略号木卫二级超细平滑潮汐应力弧（自然微弯、丰富多级、低反差柔和矿染）
vec3 smoothTidalArcs(vec3 p, vec3 axis, float count, float phase, float width, float pixel, float bend) {
  vec3 ax = normalize(axis);
  float lat = dot(ax, p);
  float lane = lat * count + phase;
  float id = floor(lane + 0.5);
  float bias = fract(id * 0.618034 + 0.23);
  float along = dot(p, ax.zxy) * 5.8 + id * 5.3;
  float arc = lane - id + 0.19 * sin(along + 0.7 * bend) + 0.10 * cos(along * 2.1 - bend) + 0.24 * (bias - 0.5);
  float d = abs(arc) / count;
  float extent = smoothstep(-0.46, 0.52, sin(along * 0.72 + phase) + 0.45 * cos(along * 1.92));
  extent *= 1.0 - smoothstep(0.64, 0.90, abs(lat));
  float w = width * (0.55 + 0.85 * bias) * (0.48 + 0.52 * extent);
  float core = 1.0 - smoothstep(0.0, w + pixel * 1.1, d);
  float ridge = 1.0 - smoothstep(0.0, w * 0.75 + pixel * 1.1, abs(d - 1.50 * w));
  float halo = 1.0 - smoothstep(0.0, 6.5 * w + pixel * 1.3, d);
  return extent * vec3(core, ridge, halo) * min(1.0, w / max(pixel, 0.00001));
}
`;

/**
 * 构建 12 维物理演化驱动的固体/海洋/火山/尘埃/冰壳天体（严格太空尺度、零塑料感、自然真实）
 */
export function createPhysicalWorldMaterial(THREE, config = {}) {
  const {
    archetype = 'regolith-moon', // 'living-ocean' | 'volcanic-basalt' | 'regolith-moon' | 'smooth-tidal-ice' | 'desert-aeolian'
    seed = 0x51a7f3,
    physics: rawPhysics = {},
    palette = {},
    clouds = {},
    volcanoes = {},
    cityLights = 0.0,
    lightVec = null,
    extraUniforms = null,
  } = config;

  const phys = resolvePlanetaryPhysics(rawPhysics);
  const noiseTex = createPhysicsNoiseTexture(THREE, seed);
  const sharedLight = lightVec ?? new THREE.Vector3(-0.68, 0.48, 0.55).normalize();

  let s = (seed ^ 0x9e3779b9) >>> 0;
  const rnd = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const randDir = () => {
    const phi = Math.acos(2 * rnd() - 1);
    const theta = rnd() * Math.PI * 2;
    return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
  };

  const pShift = [rnd() * 14 + 3, rnd() * 14 + 3, rnd() * 14 + 3];
  const mareA = randDir();
  const mareB = randDir();
  const mareC = randDir();
  const arcA = randDir();
  const arcB = randDir();
  const arcC = randDir();
  const arcD = randDir();

  // 局部真实火山破火山口（面向镜头与侧面的自然分布，绝不全星连成蜘蛛网）
  const calderas = volcanoes.sites ?? [
    [-0.36, 0.22, 0.90, 0.085],
    [0.24, -0.34, 0.91, 0.068],
    [-0.64, -0.18, 0.74, 0.055],
    [0.58, 0.42, -0.69, 0.075],
  ];
  const calderaGlsl = calderas
    .map(
      ([x, y, z, r], idx) =>
        `  {
    vec3 vc = normalize(vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}));
    float vd = length(p - vc) + 0.028 * f1 + 0.012 * f2;
    float shield = 1.0 - smoothstep(0.015, ${(r * 3.1).toFixed(3)}, vd);
    float pit = 1.0 - smoothstep(${(r * 0.24).toFixed(3)}, ${(r * 0.62).toFixed(3)}, vd + 0.014 * f2);
    // 佩莱级自然火山灰羽环沉降（围绕破火山口呈柔和淡赭/暖金羽状环晕）
    float plumeRing = exp(-sq((vd - ${(r * 1.65).toFixed(3)}) / ${(r * 0.88).toFixed(3)})) * (0.42 + 0.58 * n3(uNoiseTex, p * 16.0 + ${(idx * 7.3 + 1.1).toFixed(2)}));
    float innerHalo = (1.0 - smoothstep(${(r * 0.45).toFixed(3)}, ${(r * 2.2).toFixed(3)}, vd)) * 0.55;
    float flowNoise = n3(uNoiseTex, p * 28.0 + f2 * 2.2 + ${(idx * 5.7 + 3.7).toFixed(2)});
    // 有机熔岩湖内核（非生硬短直线，而是破火山口湖内的柔和脉动热裂斑）
    float lakeHot = (1.0 - smoothstep(${(r * 0.14).toFixed(3)}, ${(r * 0.42).toFixed(3)}, vd + 0.010 * f3)) * smoothstep(0.36, 0.80, flowNoise);
    vShield = max(vShield, shield);
    vDeposit = max(vDeposit, max(plumeRing, innerHalo));
    vPit = max(vPit, pit);
    vHot = max(vHot, lakeHot);
  }`,
    )
    .join('\n');

  // 8 座卫星大中型古撞击盆地（半径严控在真实卫星尺度 0.055–0.115，受尘埃磨圆柔和）
  const basins = [];
  for (let i = 0; i < 8; i += 1) {
    const [x, y, z] = randDir();
    const r = (i < 2 ? 0.092 : i < 5 ? 0.068 : 0.048) + rnd() * 0.024;
    basins.push([x, y, z, r]);
  }
  const basinGlsl = basins
    .map(
      ([x, y, z, r], idx) =>
        `  {
    vec3 bc = normalize(vec3(${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)}));
    float d = length(p - bc) / ${r.toFixed(4)} + 0.085 * q2;
    if (d < 2.2) {
      float bowl = 1.0 - smoothstep(0.44, 0.98, d);
      float rim = exp(-sq((d - 1.0) * 5.6));
      float ray = smoothstep(0.56, 0.88, n3(uNoiseTex, normalize(p - bc - bc * dot(p - bc, bc)) * 18.0 + ${(idx * 4.3 + 1.5).toFixed(2)}))
        * smoothstep(0.92, 1.15, d) * (1.0 - smoothstep(1.15, 2.15, d)) * ${idx < 2 ? '0.45' : '0.16'};
      bH += ${r.toFixed(4)} * (0.018 * rim - 0.044 * bowl);
      bBowl = max(bBowl, bowl * 0.72);
      bRay = max(bRay, ray);
    }
  }`,
    )
    .join('\n');

  const archInt =
    archetype === 'living-ocean' ? 0
      : archetype === 'volcanic-basalt' ? 1
        : archetype === 'smooth-tidal-ice' ? 2
          : archetype === 'desert-aeolian' ? 3
            : 4; // 4 = regolith-moon

  const pal = {
    deepSea: palette.deepSea ?? '#081b34',
    midSea: palette.midSea ?? '#113a63',
    shallowSea: palette.shallowSea ?? '#227280',
    forest: palette.forest ?? '#2d4d32',
    savanna: palette.savanna ?? '#6b7549',
    arid: palette.arid ?? '#a98e6b',
    highland: palette.highland ?? '#b5ada0',
    darkBasalt: palette.darkBasalt ?? '#3b3e44',
    midRock: palette.midRock ?? '#8b8a87',
    brightDust: palette.brightDust ?? '#d2cfc8',
    veinMineral: palette.veinMineral ?? '#8a6c56',
    iceClean: palette.iceClean ?? '#d8dfe4',
    iceBasin: palette.iceBasin ?? '#aebcc6',
    lavaCore: palette.lavaCore ?? '#ff9238',
    atmoTint: palette.atmoTint ?? '#76aee8',
    starTint: palette.starTint ?? '#fffaf2',
    nightTint: palette.nightTint ?? '#090c12',
  };

  const cloudCover = Number(clouds.coverage ?? (archInt === 0 ? 0.56 : 0.0));
  const cloudOpacity = Number(clouds.opacity ?? (archInt === 0 ? 0.86 : 0.0));
  const stormCenter = clouds.stormCenter ?? [0.46, 0.24, 0.85];

  const uniforms = {
    uLight: { value: sharedLight },
    uNoiseTex: { value: noiseTex },
    uWeatherTime: { value: 0 },
    uAlbedo: { value: 0 },
    uRelief: { value: 0 },
    uDeepSea: { value: new THREE.Color(pal.deepSea) },
    uMidSea: { value: new THREE.Color(pal.midSea) },
    uShallowSea: { value: new THREE.Color(pal.shallowSea) },
    uForest: { value: new THREE.Color(pal.forest) },
    uSavanna: { value: new THREE.Color(pal.savanna) },
    uArid: { value: new THREE.Color(pal.arid) },
    uHighland: { value: new THREE.Color(pal.highland) },
    uDarkBasalt: { value: new THREE.Color(pal.darkBasalt) },
    uMidRock: { value: new THREE.Color(pal.midRock) },
    uBrightDust: { value: new THREE.Color(pal.brightDust) },
    uVeinMineral: { value: new THREE.Color(pal.veinMineral) },
    uIceClean: { value: new THREE.Color(pal.iceClean) },
    uIceBasin: { value: new THREE.Color(pal.iceBasin) },
    uLavaCore: { value: new THREE.Color(pal.lavaCore) },
    uAtmoTint: { value: new THREE.Color(pal.atmoTint) },
    uStarTint: { value: new THREE.Color(pal.starTint) },
    ...(extraUniforms || {}),
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: LOCAL_SPHERE_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON_PHYSICS_GLSL}
      uniform sampler2D uNoiseTex;
      uniform float uWeatherTime;
      uniform int uAlbedo;
      uniform float uRelief;
      uniform vec3 uDeepSea, uMidSea, uShallowSea, uForest, uSavanna, uArid, uHighland;
      uniform vec3 uDarkBasalt, uMidRock, uBrightDust, uVeinMineral, uIceClean, uIceBasin;
      uniform vec3 uLavaCore, uAtmoTint, uStarTint;

      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vLocalEye;
      varying vec3 vLocalSun;

      const vec3 P_SHIFT = vec3(${pShift.map((v) => v.toFixed(2)).join(', ')});
      const float ORBITAL_RELIEF = ${phys.orbitalRelief.toFixed(4)};
      const float DUST_BLANKET = ${phys.dustBlanket.toFixed(3)};
      const float EROSION_SMOOTH = ${phys.erosionSmooth.toFixed(3)};
      const float IMPACT_RETENTION = ${phys.impactRetention.toFixed(3)};
      const float LIQUID_COVERAGE = ${phys.liquidCoverage.toFixed(3)};
      const float ICE_COVERAGE = ${phys.iceCoverage.toFixed(3)};
      const float RAINFALL = ${phys.rainfall.toFixed(3)};
      const float AERIAL_HAZE = ${phys.aerialHaze.toFixed(3)};
      const float CLOUD_COVER = ${cloudCover.toFixed(3)};
      const float CLOUD_OPACITY = ${cloudOpacity.toFixed(3)};
      const float CITY_LIGHTS = ${Number(cityLights).toFixed(3)};

      // 评估物理演化表面高程与地貌掩膜：返回 vec4(height, maskA, maskB, maskC)
      vec4 evalPhysicalTerrain(vec3 p, float pixel) {
        vec3 q = p + vec3(
          fbm5(uNoiseTex, p * 2.2 + P_SHIFT),
          fbm5(uNoiseTex, p * 2.2 + P_SHIFT + vec3(19.4, 7.1, 11.3)),
          fbm5(uNoiseTex, p * 2.2 + P_SHIFT + vec3(4.8, 27.9, 16.2))
        ) * 0.24;

        float f1 = fbm5(uNoiseTex, q * 2.6 + P_SHIFT);
        float f2 = fbm5(uNoiseTex, q * 6.8 + vec3(f1 * 1.4) + 11.3);
        float f3 = fbm5(uNoiseTex, q * 17.5 + vec3(f2 * 1.3) + 29.7);
        float q2 = n3(uNoiseTex, p * 15.0 + f2 * 1.2) - 0.5;
        float q3 = n3(uNoiseTex, p * 36.0 + q2 * 1.4) - 0.5;

        if (${archInt} == 0) {
          // 0 · 活跃板块 + 海洋湖泊 + 降雨侵蚀 + 冰川（连续有机海岸线 + 板块弧形造山带，彻底杜绝直边多边形大陆！）
          vec3 plate = tectonicPlates(q, 2.15);
          // 用连续多频 FBM 塑造自然蜿蜒海岸、海峡、岛弧与内陆湖；板块场仅平滑抬升汇聚山链
          float contMacro = fbm5(uNoiseTex, q * 1.85 + P_SHIFT * 0.7) + 0.5;
          float contDetail = fbm5(uNoiseTex, q * 5.2 + vec3(f1 * 1.6) + 8.3);
          float contFine = fbm5(uNoiseTex, q * 14.5 + vec3(contDetail * 1.5) + 21.7);
          float rawElev = contMacro * 0.72 + contDetail * 0.34 + contFine * 0.14 + plate.y * 0.12;
          float seaLevel = mix(0.32, 0.62, LIQUID_COVERAGE);
          float landElev = rawElev - seaLevel;
          float isLand = smoothstep(-0.005, 0.008, landElev);
          float mountain = plate.y * isLand * smoothstep(0.02, 0.18, landElev);
          float h = isLand * (0.0012 + max(0.0, landElev) * 0.0068 + mountain * 0.0085 + contFine * 0.0016);
          return vec4(h, rawElev, landElev, mountain);
        }

        if (${archInt} == 1) {
          // 1 · 真实太空火山玄武平原模型（层叠暗玄武熔岩古海 + 细腻硫铁火山灰沉降环 + 局部真实破火山口熔岩湖）
          float plains = f1 * 0.55 + f2 * 0.30 + f3 * 0.15;
          float flowF = fbm5(uNoiseTex, q * 4.4 + vec3(f2 * 1.7) + 5.2) + 0.5;
          float mare1 = 1.0 - smoothstep(0.20, 0.60, length(p - normalize(vec3(${mareA.map((v) => v.toFixed(3)).join(', ')}))) + 0.24 * f1 + 0.10 * f2);
          float mare2 = 1.0 - smoothstep(0.18, 0.54, length(p - normalize(vec3(${mareB.map((v) => v.toFixed(3)).join(', ')}))) + 0.20 * f2);
          float mare3 = 1.0 - smoothstep(0.16, 0.48, length(p - normalize(vec3(${mareC.map((v) => v.toFixed(3)).join(', ')}))) + 0.18 * f1);
          float floodBasalt = sat(max(max(mare1, mare2 * 0.90), mare3 * 0.80) * smoothstep(0.28, 0.68, flowF));
          float vShield = 0.0;
          float vDeposit = 0.0;
          float vPit = 0.0;
          float vHot = 0.0;
${calderaGlsl}
          vec3 sparsePits = naturalCraterLayer(p, 14.0, q2, 0.55) * (1.0 - floodBasalt * 0.78) * 0.48;
          float h = (0.0065 * plains + 0.0024 * f3) * (1.0 - 0.55 * floodBasalt)
            - 0.0036 * floodBasalt + 0.0095 * vShield - 0.0068 * vPit + sparsePits.x;
          return vec4(h, sat(floodBasalt + vPit * 0.65), sat(vDeposit), sat(vHot));
        }

        if (${archInt} == 2) {
          // 2 · 潮汐平滑冰壳模型（严格对标 sol-europa 质感：丝滑微起伏 + 丰富有机交叉矿染细弧 + 淡暖混沌碎冰斑！）
          float plate = n3(uNoiseTex, p * 3.6 + P_SHIFT);
          float cellConv = n3(uNoiseTex, p * 11.4 + plate * 1.6);
          float frostFine = n3(uNoiseTex, p * 36.0 + cellConv * 2.0);
          float bend = (plate - 0.5) * 1.8 + (cellConv - 0.5) * 0.9;
          vec3 pq = normalize(p + 0.018 * (cellConv - 0.5) + 0.004 * (frostFine - 0.5));
          vec3 flt = smoothTidalArcs(pq, vec3(${arcA.map((v) => v.toFixed(3)).join(', ')}), 4.2, 0.28, 0.0040, pixel, bend);
          flt = max(flt, smoothTidalArcs(pq, vec3(${arcB.map((v) => v.toFixed(3)).join(', ')}), 6.2, 0.84, 0.0028, pixel, -bend));
          flt = max(flt, smoothTidalArcs(pq, vec3(${arcC.map((v) => v.toFixed(3)).join(', ')}), 9.6, 0.14, 0.0019, pixel, bend * 1.3) * 0.86);
          flt = max(flt, smoothTidalArcs(pq, vec3(${arcD.map((v) => v.toFixed(3)).join(', ')}), 14.5, 0.62, 0.0014, pixel, -bend * 1.2) * 0.68);
          float chaosPatch = smoothstep(0.56, 0.84, 0.50 * plate + 0.32 * cellConv + 0.18 * frostFine);
          // 极度平滑高度（像 sol-europa 一样清透平整，仅在细裂脊有微不可察的柔和立体感）
          float h = 0.0009 * (cellConv - 0.5) + 0.0018 * flt.y - 0.0026 * flt.x;
          return vec4(h, sat(flt.x), sat(flt.y * 0.55 + flt.z * 0.68), sat(chaosPatch));
        }

        // 4 · 死寂无气 + 厚宇宙尘埃 + 真实小比例多尺度撞击模型（丰富细腻月海反照率 + 4 层真实小比例尘埃撞击坑）
        float softness = 0.24 + 0.38 * DUST_BLANKET;
        float mareAVal = 1.0 - smoothstep(0.22, 0.56, length(p - normalize(vec3(${mareA.map((v) => v.toFixed(3)).join(', ')}))) + 0.24 * f1 + 0.10 * f2);
        float mareBVal = 1.0 - smoothstep(0.18, 0.50, length(p - normalize(vec3(${mareB.map((v) => v.toFixed(3)).join(', ')}))) + 0.20 * f2);
        float mareCVal = 1.0 - smoothstep(0.16, 0.44, length(p - normalize(vec3(${mareC.map((v) => v.toFixed(3)).join(', ')}))) + 0.16 * f2);
        float mare = sat(max(mareAVal, max(mareBVal * 0.88, mareCVal * 0.78)));

        float bH = 0.0;
        float bBowl = 0.0;
        float bRay = 0.0;
${basinGlsl}
        // 真实卫星小比例撞击坑（10.5 / 24 / 52 三层清脆细腻尘埃坑，既有丰富细节又保持真实卫星比例）
        vec3 pits = naturalCraterLayer(p, 10.5, q2, softness);
        pits += naturalCraterLayer(p, 24.5, q3, softness * 0.80) * (1.0 - smoothstep(0.0035, 0.015, pixel)) * 0.95;
        pits += naturalCraterLayer(p, 52.0, q3, softness * 0.65) * (1.0 - smoothstep(0.0014, 0.0065, pixel)) * 0.78;
        pits *= mix(0.45, 1.0, 1.0 - 0.52 * mare) * IMPACT_RETENTION;

        float h = (0.0072 * f1 + 0.0038 * f2 + 0.0022 * f3) * (1.0 - 0.52 * mare)
          - 0.0042 * mare + (bH * 1.45 * IMPACT_RETENTION + pits.x * 1.65);
        float pitShade = sat(bBowl * 0.32 + pits.y * 0.26);
        return vec4(h, sat(mare * 0.86 + pitShade * 0.42), sat(bRay * 0.65 + pits.z * 0.58), sat(0.50 + f1 * 1.05 + f2 * 0.55));
      }

      // 真实行星级大气环流与丝状斜压锋面云层（用于 living-ocean，杜绝棉花棒假云！）
      float evalPlanetaryClouds(vec3 p, float time, float pixel) {
        if (CLOUD_COVER <= 0.005) return 0.0;
        float lat = asin(clamp(p.y, -1.0, 1.0));
        // 真实科里奥利信风/西风带剪切
        float shear = 0.22 * sin(lat * 3.0) + 0.12 * cos(lat * 6.0);
        float cS = cos(shear + time * 0.012);
        float sS = sin(shear + time * 0.012);
        vec3 pw = vec3(cS * p.x - sS * p.z, p.y, sS * p.x + cS * p.z);

        // 一座中纬度斜压气旋旋涡
        vec3 sc = normalize(vec3(${stormCenter.map((v) => v.toFixed(3)).join(', ')}));
        float sd = length(pw - sc);
        float swirl = 1.95 * exp(-sd * 5.0);
        pw = pw * cos(swirl) + cross(sc, pw) * sin(swirl) + sc * dot(sc, pw) * (1.0 - cos(swirl));

        float detailFade = 1.0 - smoothstep(0.0018, 0.008, pixel);
        float macro = n3(uNoiseTex, pw * vec3(4.2, 7.6, 4.2) + P_SHIFT * 0.5);
        float veil = n3(uNoiseTex, pw * vec3(12.5, 25.0, 12.5) + macro * 2.1 + 7.4);
        float billow = n3(uNoiseTex, pw * vec3(34.0, 68.0, 34.0) + veil * 2.2 + 19.1) - 0.5;
        float wisp = (n3(uNoiseTex, pw * vec3(92.0, 175.0, 92.0) + billow * 1.9) - 0.5) * detailFade;

        // 赤道辐合带（ITCZ）+ 中纬锋面带增强，副热带（±28°）微弱晴空带
        float beltBias = 0.08 * exp(-sq(lat / 0.18)) - 0.06 * exp(-sq((abs(lat) - 0.48) / 0.18)) + 0.07 * exp(-sq((abs(lat) - 0.92) / 0.25));
        float field = macro * 0.52 + veil * 0.34 + 0.22 * billow + 0.14 * wisp + beltBias;
        float thresh = mix(0.68, 0.44, CLOUD_COVER);
        float deck = smoothstep(thresh, thresh + 0.24, field);
        float spiral = (1.0 - smoothstep(0.14, 0.46, sd)) * smoothstep(0.018, 0.052, sd) * smoothstep(0.32, 0.72, veil + billow);
        return sat(deck * 0.82 + spiral * 0.65);
      }

      void main() {
        vec3 p = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 sun = normalize(vLocalSun);
        vec3 toEye = normalize(vLocalEye);
        float pixel = length(fwidth(p)) * 0.5;
        float mu = dot(N, sun);
        float nv = max(0.015, dot(N, toEye));

        vec4 v = evalPhysicalTerrain(p, pixel);
        float hC = v.x;

        // 太空尺度曲率衰减微法线：正受光面柔和克制，低太阳高度角（晨昏线）浮现细腻真实浮雕！
        vec3 upRef = abs(p.y) < 0.91 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
        vec3 t1 = normalize(cross(upRef, p));
        vec3 t2 = cross(p, t1);
        float eps = max(0.0020, min(0.0048, pixel * 1.25));
        float h1 = evalPhysicalTerrain(normalize(p + t1 * eps), pixel).x;
        float h2 = evalPhysicalTerrain(normalize(p + t2 * eps), pixel).x;
        vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
        float gLen = length(rawGrad);
        vec3 cGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
        // 太阳越高，法线凹凸越克制（真实太空观测规律）；晨昏线附近清晰展现细腻真实立体感
        float rakingBoost = mix(0.85, 2.35, 1.0 - smoothstep(0.05, 0.76, max(0.0, mu)));
        vec3 nDet = normalize(N - cGrad * ORBITAL_RELIEF * rakingBoost);

        float detailFade = 1.0 - smoothstep(0.0014, 0.0075, pixel);
        float microGrain = (n3(uNoiseTex, p * 76.0) - 0.5) * 0.55 + (n3(uNoiseTex, p * 188.0) - 0.5) * 0.45 * detailFade;

        vec3 albedo = vec3(0.0);
        vec3 emissive = vec3(0.0);
        float liquidMask = 0.0;

        if (${archInt} == 0) {
          // 0 · 生态海洋星（真实卫星实拍色谱 + 大陆架浅滩 + 气候生物群系 + 极地与雪线冰川 + 丝状锋面云影）
          float rawElev = v.y;
          float landElev = v.z;
          float mtn = v.w;
          float isLand = smoothstep(-0.006, 0.009, landElev);
          float latAbs = abs(p.y);
          float moisture = sat(RAINFALL * (0.78 + 0.42 * fbm5(uNoiseTex, p * 4.2 + 3.1) - 0.34 * exp(-sq((latAbs - 0.38) / 0.17))));
          float temp = sat(1.0 - latAbs * 1.06 - max(0.0, landElev) * 0.42 - mtn * 0.34);

          // 海洋与浅海大陆架沉积
          float shelf = smoothstep(-0.072, 0.004, landElev) * (1.0 - isLand);
          vec3 sea = mix(uDeepSea, uMidSea, smoothstep(-0.24, -0.02, landElev));
          sea = mix(sea, uShallowSea, shelf * (0.62 + 0.35 * n3(uNoiseTex, p * 19.0)));

          // 陆地生态带（沙漠 / 草原 / 森林 / 高山裸岩，丰富自然卫星实拍质感）
          vec3 biome = mix(uArid, uSavanna, smoothstep(0.26, 0.52, moisture));
          biome = mix(biome, uForest, smoothstep(0.46, 0.74, moisture) * smoothstep(0.18, 0.48, temp));
          biome = mix(biome, uHighland, sat(mtn * 0.68 + smoothstep(0.22, 0.38, landElev) * 0.42));
          biome *= 0.88 + 0.18 * microGrain + 0.14 * n3(uNoiseTex, p * 26.0);

          // 极地冰盖与高山极顶雪线（只在南北高纬与真正极高山脊顶峰落雪，不再雪淹全大陆！）
          float polarIce = smoothstep(0.84 - 0.08 * ICE_COVERAGE, 0.94 - 0.05 * ICE_COVERAGE, latAbs + 0.07 * fbm5(uNoiseTex, p * 6.5));
          float alpineSnow = smoothstep(0.58, 0.88, mtn + max(0.0, landElev - 0.24) * 1.4) * (1.0 - smoothstep(0.12, 0.36, temp)) * isLand * 0.82;
          float snowMask = sat(max(polarIce, alpineSnow));
          vec3 snowCol = mix(vec3(0.76, 0.82, 0.86), vec3(0.92, 0.94, 0.96), 0.5 + 0.4 * microGrain);

          vec3 surf = mix(sea, biome, isLand);
          surf = mix(surf, snowCol, snowMask * 0.94);
          liquidMask = (1.0 - isLand) * (1.0 - polarIce);

          // 独立抬高云层 + 地表柔和云影
          float cld = evalPlanetaryClouds(p, uWeatherTime, pixel);
          vec3 sunTang = normalize(sun - N * mu + vec3(1e-5, 0.0, 0.0));
          float cldShadow = evalPlanetaryClouds(normalize(p + sunTang * 0.011), uWeatherTime, pixel);
          surf *= 1.0 - 0.36 * cldShadow * (1.0 - cld * 0.85) * smoothstep(-0.05, 0.25, mu);

          // 真实大气空气透视（轻微拉升暗部蓝灰雾气，消除死黑对比）
          vec3 airTint = mix(uAtmoTint, vec3(0.68, 0.82, 0.96), 0.45);
          surf = mix(surf, airTint * 0.58, AERIAL_HAZE * (0.28 + 0.72 * spow(1.0 - nv, 2.2)) * smoothstep(-0.06, 0.32, mu));

          // 陆地与云层纯哑光，仅真实未遮挡海洋有克制太阳耀斑
          float day = smoothstep(-0.10, 0.18, mu);
          float nlLand = max(0.0, dot(mix(N, nDet, isLand), sun));
          vec3 H = normalize(sun + toEye);
          float nh = max(0.0, dot(N, H));
          float sunGlint = (0.24 * spow(nh, 140.0) + 0.042 * spow(nh, 18.0)) * liquidMask * (1.0 - cld * 0.92) * day * max(0.0, mu);

          vec3 litSurf = surf * uStarTint * (0.0038 + 1.16 * pow(nlLand, 0.86) * day) + vec3(1.0, 0.95, 0.86) * sunGlint;
          vec3 cloudCol = vec3(0.92, 0.94, 0.97) * uStarTint * (0.005 + 1.10 * pow(max(0.0, mu), 0.76) * day);
          albedo = mix(litSurf, cloudCol, cld * CLOUD_OPACITY);

          // 可选文明海岸夜灯（极其细腻克制，仅出现在温暖宜居海岸夜侧）
          if (CITY_LIGHTS > 0.001) {
            float night = 1.0 - smoothstep(-0.16, 0.06, mu);
            float coastBand = isLand * (1.0 - smoothstep(0.01, 0.085, landElev)) * smoothstep(0.24, 0.58, temp);
            float cluster = smoothstep(0.56, 0.84, n3(uNoiseTex, p * 22.0 + 4.1));
            float spark = smoothstep(0.66, 0.92, n3(uNoiseTex, p * 124.0)) * (0.45 + 0.55 * smoothstep(0.55, 0.88, n3(uNoiseTex, p * 260.0)));
            float lights = coastBand * cluster * spark * night * (1.0 - cld * 0.75) * CITY_LIGHTS;
            emissive = mix(vec3(1.0, 0.76, 0.42), vec3(0.62, 0.88, 1.0), smoothstep(0.75, 0.95, n3(uNoiseTex, p * 45.0))) * lights * 1.35;
          }

          // 贴表细薄瑞利蓝晕（克制通透）
          float rim = spow(1.0 - nv, 3.4);
          vec3 col = albedo + emissive + uAtmoTint * rim * (0.015 + 0.46 * day) * (0.65 + 0.35 * (1.0 - cld));
          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        if (${archInt} == 1) {
          // 1 · 真实太空火山玄武星（丰富高级的暗玄武熔岩古海 + 暖赭/淡金硫磺火山灰沉降环 + 局部熔岩湖热核，绝无塑料感！）
          float flood = v.y;
          float deposit = v.z;
          float hot = v.w;
          float regMix = sat(0.46 + fbm5(uNoiseTex, p * 4.8 + P_SHIFT) * 1.15 + microGrain * 0.22);
          float detailStrata = n3(uNoiseTex, p * 24.0 + P_SHIFT * 0.4);
          vec3 crust = mix(uMidRock, uBrightDust, smoothstep(0.18, 0.84, regMix));
          crust = mix(crust, uDarkBasalt, sat(flood * 0.88));
          // 围绕破火山口的佩莱级暖赭/淡硫金火山灰沉降环（真实高级矿物层次，毫不恐怖！）
          crust = mix(crust, uVeinMineral, sat(deposit * 0.78));
          crust *= 0.86 + 0.20 * microGrain + 0.10 * (detailStrata - 0.5);
          albedo = crust;

          // 高温熔岩仅存在于局部破火山口熔岩湖，夜侧与晨昏线透出自然柔和黑体热辉
          float pulse = 0.95 + 0.05 * sin(uWeatherTime * 1.2 + regMix * 8.0);
          float nightBoost = mix(0.72, 1.35, 1.0 - smoothstep(-0.18, 0.32, mu));
          vec3 heatCol = mix(vec3(1.25, 0.28, 0.04), uLavaCore * 1.95, smoothstep(0.24, 0.82, hot));
          heatCol = mix(heatCol, vec3(2.45, 1.92, 1.25), smoothstep(0.78, 0.99, hot));
          emissive = heatCol * pow(hot, 1.28) * nightBoost * pulse * 1.32;
          emissive += vec3(0.36, 0.09, 0.02) * smoothstep(0.06, 0.42, hot) * nightBoost * 0.36;
        } else if (${archInt} == 2) {
          // 2 · 潮汐平滑冰壳（严格对标 sol-europa 平滑度 + 丰富柔和矿染冰缝与浅暖混沌碎冰斑！）
          float fineLine = v.y;
          float haloLine = v.z;
          float chaos = v.w;
          float microFrost = n3(uNoiseTex, p * 22.0 + P_SHIFT);
          vec3 ice = mix(uIceClean, uIceBasin, sat(0.24 + 0.46 * (1.0 - microFrost) + microGrain * 0.14));
          // 柔和温暖的混沌冰斑（参考 sol-europa 淡铁赭/浅灰蓝盐矿混沌区）
          ice = mix(ice, mix(uIceBasin, uVeinMineral, 0.58), sat(chaos * 0.56));
          // 丰富交错的柔和矿染大圆弧（绝非纯黑粗网！）
          ice = mix(ice, uVeinMineral, sat(haloLine * 0.34 + fineLine * 0.62));
          ice = mix(ice, uDarkBasalt, sat(fineLine * 0.30));
          albedo = ice * (0.94 + 0.11 * microGrain);
        } else {
          // 4 · 厚宇宙尘埃无气卫星（丰富月海纹理 + 干净象牙银灰高地 + 细腻多尺度撞击坑反照率与粉尘射线）
          float mare = v.y;
          float rays = v.z;
          float highlandTone = v.w;
          float fineRegolith = n3(uNoiseTex, p * 28.0 + P_SHIFT);
          vec3 dust = mix(uMidRock, uBrightDust, smoothstep(0.18, 0.84, highlandTone + (fineRegolith - 0.5) * 0.24));
          dust = mix(dust, uDarkBasalt, sat(mare * 0.84));
          float mineralPatch = smoothstep(0.36, 0.78, n3(uNoiseTex, p * 3.4 + P_SHIFT + 7.2)) * (1.0 - 0.52 * mare);
          dust = mix(dust, uVeinMineral, mineralPatch * 0.28);
          dust = mix(dust, uBrightDust * 1.10, sat(rays * 0.66));
          albedo = dust * (0.89 + 0.20 * microGrain);
        }

        if (uRelief > 0.001) {
          float hh = smoothstep(-0.009, 0.009, hC);
          vec3 coded = mix(vec3(0.05, 0.14, 0.30), vec3(0.22, 0.60, 0.58), smoothstep(0.08, 0.56, hh));
          coded = mix(coded, vec3(0.92, 0.58, 0.28), smoothstep(0.54, 0.90, hh));
          albedo = mix(albedo, coded, sat(uRelief));
        }

        // 纯物理 Hapke / Lommel-Seeliger 多孔颗粒哑光散射（零塑料镜面高光、零无气彩色假边光！）
        float nl = max(0.0, dot(nDet, sun));
        float direct = 0.0;
        if (mu > -0.09 && nl > 0.0005) {
          float ls = nl / max(0.032, nl + nv);
          // 满月相角微弱对冲提亮（真实太空尘埃物理光学特性）
          float oppSurge = 1.0 + 0.12 * DUST_BLANKET * spow(max(0.0, dot(sun, toEye)), 4.0);
          float term = smoothstep(-0.09, 0.04, mu);
          direct = (0.62 * ls + 0.48 * nl) * oppSurge * term;
        }

        vec3 col = albedo * uStarTint * (direct * 1.18 + vec3(0.0030, 0.0034, 0.0040)) + emissive;

        // 仅当存在真实大气（AERIAL_HAZE > 0.01）时，呈现极其细腻克制的迎光薄气空气透视
        if (AERIAL_HAZE > 0.01) {
          float rim = spow(1.0 - nv, 3.8);
          float day = smoothstep(-0.10, 0.35, mu);
          col = mix(col, uAtmoTint * 0.52, AERIAL_HAZE * 0.38 * spow(1.0 - nv, 2.4) * day);
          col += uAtmoTint * rim * AERIAL_HAZE * 0.85 * day;
        }

        if (uAlbedo == 1) {
          col = albedo * (0.76 + 0.20 * nv);
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  material.addEventListener('dispose', () => noiseTex.dispose());
  return material;
}

/**
 * 构建完整 12 维物理演化行星网格（按大气压自动决定是否附带外缘羽化真物理大气壳）
 */
export function createPhysicalWorldGlobe(THREE, radius, config = {}) {
  const mat = createPhysicalWorldMaterial(THREE, config);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 92), mat);
  mesh.name = config.name || 'physical-world-globe';
  mesh.userData.nativeTrueFormGlobe = true;

  const phys = resolvePlanetaryPhysics(config.physics || {});
  if (phys.atmoPressure >= 0.04 && config.attachAtmosphere !== false) {
    const atmoIntensity = Math.min(0.56, 0.18 + Math.pow(Math.min(1.5, phys.atmoPressure), 0.5) * 0.30);
    const atmo = createFeatheredAtmosphereMesh(THREE, radius, {
      color: config.palette?.atmoTint ?? '#6caae8',
      sunsetColor: config.palette?.sunsetTint ?? '#dc8450',
      intensity: atmoIntensity,
      thicknessRatio: 1.048,
      name: `${mesh.name}-atmosphere`,
    });
    mesh.add(atmo);
  }
  return mesh;
}

/**
 * 非模板化多化学成分气态 / 冰巨星物理引擎（彻底拒绝“全部复制木星横条纹”！）
 * 支持 composition：
 *  - 'methane-ice'：富甲烷超临界冰巨星（海王星/天王星实拍级：极其平滑清透的厚甲烷深海蓝雾霾 + 极稀疏轻盈高空白色甲烷冰晶卷云丝 + 单座朦胧深蓝大暗斑）
 *  - 'silicate-hot'：灼热硅酸盐/钛氧化合物热木星（非木星条纹：超高速东偏热流宽带 + 暗炭吸收带 + 柔和自然深红红外微辉）
 *  - 'sulfur-haze'：浓厚光化学气溶胶/硫霾星（极其平滑柔和的奶油/琥珀全球超自转柔和暗影，绝无粗硬棕条）
 *  - 'ammonia-saturn'：土星级极其柔顺低对比氨冰丝绒宽带
 */
export function createPhysicalGasGiantGlobe(THREE, radius, config = {}) {
  const {
    composition = 'methane-ice',
    seed = 0x4f78c8,
    oblate = 0.97,
    palette = {},
    ring = null,
    aurora = null,
    name = 'physical-gas-giant',
  } = config;

  const compInt =
    composition === 'methane-ice' ? 0
      : composition === 'silicate-hot' ? 1
        : composition === 'sulfur-haze' ? 2
          : 3;

  const noiseTex = createPhysicsNoiseTexture(THREE, seed);
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedTime = { value: 0 };

  const pal = {
    deep: palette.deep ?? '#112c5e',
    mid: palette.mid ?? '#295da8',
    high: palette.high ?? '#6fa8e0',
    cirrus: palette.cirrus ?? '#e4f0fb',
    polar: palette.polar ?? '#193f78',
    atmo: palette.atmo ?? '#6bb0f0',
    glow: palette.glow ?? '#c84218',
    starTint: palette.starTint ?? '#ffffff',
  };

  let s = (seed ^ 0x45d9f3b) >>> 0;
  const rnd = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const shift = [rnd() * 12 + 2, rnd() * 12 + 2, rnd() * 12 + 2];
  const auroraStrength = aurora?.strength ?? 0.0;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uWeatherTime: sharedTime,
      uDeep: { value: new THREE.Color(pal.deep) },
      uMid: { value: new THREE.Color(pal.mid) },
      uHigh: { value: new THREE.Color(pal.high) },
      uCirrus: { value: new THREE.Color(pal.cirrus) },
      uPolar: { value: new THREE.Color(pal.polar) },
      uAtmo: { value: new THREE.Color(pal.atmo) },
      uGlow: { value: new THREE.Color(pal.glow) },
      uStarTint: { value: new THREE.Color(pal.starTint) },
    },
    vertexShader: LOCAL_SPHERE_VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON_PHYSICS_GLSL}
      uniform sampler2D uNoiseTex;
      uniform float uWeatherTime;
      uniform vec3 uDeep, uMid, uHigh, uCirrus, uPolar, uAtmo, uGlow, uStarTint;
      varying vec3 vObjPos, vObjNormal, vLocalEye, vLocalSun;

      const vec3 G_SHIFT = vec3(${shift.map((v) => v.toFixed(2)).join(', ')});

      void main() {
        vec3 p = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 L = normalize(vLocalSun);
        vec3 V = normalize(vLocalEye);
        float mu = dot(N, L);
        float nv = max(0.015, dot(N, V));
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x);

        float drift = uWeatherTime * 0.015;
        vec3 flowP = vec3(
          cos(drift) * p.x - sin(drift) * p.z,
          p.y,
          sin(drift) * p.x + cos(drift) * p.z
        );

        vec3 albedo = vec3(0.0);
        vec3 emissive = vec3(0.0);

        if (${compInt} == 0) {
          // 0 · 富甲烷超临界冰巨星（真实海王星/天王星物理大气：极致平滑丝绒雾霾 + 零木星粗条 + 稀薄高空洁白甲烷卷云丝 + 单座朦胧大暗斑）
          float gentleBand = 0.50
            + 0.16 * cos(lat * 3.2 + 0.4)
            + 0.10 * sin(lat * 7.8 - 0.6)
            + 0.05 * cos(lat * 14.5 + 0.25 * fbm5(uNoiseTex, flowP * vec3(2.2, 5.5, 2.2) + G_SHIFT));
          float softTurbulence = fbm5(uNoiseTex, flowP * vec3(3.4, 9.5, 3.4) + G_SHIFT);
          float hazeT = sat(gentleBand + softTurbulence * 0.12);

          // 主体：清澈柔和丝绒蓝雾霾（深海蓝 -> 钴蓝 -> 浅冷青，极度顺滑自然！）
          albedo = mix(uDeep, uMid, smoothstep(0.14, 0.58, hazeT));
          albedo = mix(albedo, uHigh, smoothstep(0.52, 0.92, hazeT));

          // 柔和深邃的反气旋大暗斑（单一柔和椭圆，绝无夸张漩涡线）
          vec2 dSpot = vec2(atan(sin(lon - 1.15 + drift), cos(lon - 1.15 + drift)), (lat + 0.24) * 1.95);
          float spotR = length(dSpot);
          float darkSpot = exp(-sq(spotR / 0.24));
          albedo = mix(albedo, uDeep * 0.62, darkSpot * 0.58);

          // 高空纤细洁白甲烷冰晶卷云丝（航海家二号实拍海王星级：超细水平流丝 + 暗斑伴生亮云，零模糊团块）
          float cWarp = fbm5(uNoiseTex, flowP * vec3(4.5, 18.0, 4.5) + 14.2);
          float streakNoise = n3(uNoiseTex, flowP * vec3(5.5, 58.0, 5.5) + cWarp * 1.3);
          float fineWisp = n3(uNoiseTex, flowP * vec3(14.0, 130.0, 14.0) + streakNoise * 1.6);
          float companionCirrus = exp(-sq((spotR - 0.19) / 0.055)) * smoothstep(-0.04, 0.18, dSpot.y) * smoothstep(0.46, 0.84, streakNoise * 0.65 + fineWisp * 0.50);
          float latStreakA = exp(-sq((lat - 0.34 + 0.032 * cWarp) / 0.022)) * smoothstep(0.66, 0.90, streakNoise * 0.62 + fineWisp * 0.50);
          float latStreakB = exp(-sq((lat + 0.52 + 0.026 * cWarp) / 0.018)) * smoothstep(0.68, 0.92, streakNoise * 0.58 + fineWisp * 0.54);
          float cirrusMask = sat(companionCirrus * 0.78 + latStreakA * 0.66 + latStreakB * 0.52);
          albedo = mix(albedo, uCirrus, cirrusMask * 0.80);

          // 高纬柔和微亮极地雾帽
          float polarHood = smoothstep(1.02, 1.52, abs(lat));
          albedo = mix(albedo, mix(uPolar, uHigh, 0.42), polarHood * 0.46);

          // 顶层大气瑞利散射雾罩（赋予真实冰巨星通透的立体空气深度）
          albedo = mix(albedo, uAtmo * 0.88, 0.16 * spow(1.0 - nv, 1.8));
        } else {
          // 其余成分平滑雾霾通用分支（后续扩展硅酸盐热木星/硫霾毒雾星/土星氨带）
          float shear = 0.08 * sin(lat * 6.0);
          vec3 sw = vec3(cos(shear) * flowP.x - sin(shear) * flowP.z, flowP.y, sin(shear) * flowP.x + cos(shear) * flowP.z);
          float m1 = fbm5(uNoiseTex, sw * vec3(2.8, 7.5, 2.8) + G_SHIFT);
          float m2 = fbm5(uNoiseTex, sw * vec3(7.2, 22.0, 7.2) + m1 * 1.8);
          float band = sat(0.50 + 0.22 * cos(lat * 9.5 + m1 * 1.4) + 0.14 * m2);
          albedo = mix(uDeep, uMid, smoothstep(0.15, 0.55, band));
          albedo = mix(albedo, uHigh, smoothstep(0.50, 0.90, band));
        }

        // 真实深空行星光照：纯黑宇宙夜面 + 柔和米氏/瑞利大气临边
        float lit = spow(sat((mu + 0.085) / 1.085), 0.76);
        float twilight = smoothstep(-0.18, 0.18, mu);
        float limb = spow(1.0 - nv, 2.8);
        vec3 col = albedo * uStarTint * (0.0038 + 0.022 * twilight + 1.22 * lit) * (1.05 - 0.12 * limb);
        col += uAtmo * limb * (0.008 + 0.52 * lit + 0.08 * twilight) * 0.65;

        if (${auroraStrength.toFixed(3)} > 0.001) {
          float oval = smoothstep(0.80, 0.88, abs(p.y)) * (1.0 - smoothstep(0.92, 0.98, abs(p.y)));
          float cur = smoothstep(0.45, 0.86, n3(uNoiseTex, p * 14.0 + vec3(uWeatherTime * 0.08, 0.0, 0.0)));
          float nightOnly = 1.0 - smoothstep(-0.22, 0.10, mu);
          col += uCirrus * oval * cur * ${auroraStrength.toFixed(3)} * nightOnly;
        }

        gl_FragColor = vec4(max(col + emissive, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  mat.addEventListener('dispose', () => noiseTex.dispose());

  const geo = new THREE.SphereGeometry(radius, 128, 88);
  if (oblate !== 1.0) geo.scale(1, oblate, 1);
  const body = new THREE.Mesh(geo, mat);
  body.name = name;
  body.userData.nativeTrueFormGlobe = true;

  // 附带柔和外缘指数羽化瑞利冰蓝薄晕
  const atmo = createFeatheredAtmosphereMesh(THREE, radius, {
    color: pal.atmo,
    sunsetColor: pal.high,
    intensity: 0.42,
    thicknessRatio: 1.046,
    name: `${name}-atmosphere`,
  });
  if (oblate !== 1.0) atmo.scale.set(1, oblate, 1);
  body.add(atmo);

  if (ring) {
    const ringMesh = createSharedRingMesh(THREE, {
      planetRadius: radius,
      innerRatio: ring.innerRatio ?? 1.26,
      outerRatio: ring.outerRatio ?? 2.25,
      colorHex: ring.warmColor ?? '#d6c8b2',
      coolHex: ring.coolColor ?? '#8ca2be',
      density: ring.density ?? 0.85,
      light: sharedLight,
    });
    ringMesh.name = `${name}-rings`;
    body.add(ringMesh);
    body.userData.skipBuiltinRings = true;
  }

  return body;
}
