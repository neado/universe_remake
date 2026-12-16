import * as THREE from 'three';

/**
 * 太阳系冰巨星（天王星 / 海王星）差异化大气着色器与卫星扩展地质现象模块
 *
 * - 天王星（Uranus）：淡青碧蓝甲烷雾霾 + 亮白北极极帽（Polar Hood）+ 极领环 + JWST 亮白高空甲烷云斑
 * - 海王星（Neptune）：近可见光蓝绿色大气 + 高速纬向急流云带 + 旅行者时期暗斑与高空亮云示意
 * - 卫星扩展活动现象：Io 夜面熔岩火山脉冲、Enceladus 南极冰蓝虎纹裂隙、Titan 北极蓝紫甲烷极涡、Triton 淡粉蓝氮气薄雾、Miranda 断层脊纹
 *
 * 硬约束：零外部贴图/GLB 依赖、0 每帧堆分配、无大角度 sin 哈希（防 D3D11 X4000 警告）。
 */

const _tmpDir = new THREE.Vector3();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function readVec3Into(src, fx, fy, fz, out) {
  if (src && typeof src.x === 'number' && typeof src.y === 'number' && typeof src.z === 'number') {
    if (Number.isFinite(src.x) && Number.isFinite(src.y) && Number.isFinite(src.z)) {
      out.set(src.x, src.y, src.z);
      return true;
    }
  }
  out.set(fx, fy, fz);
  return false;
}

/** 无大角度 sin() 哈希的 3D 平滑噪声与 FBM（严格兼容 D3D11） */
const SAFE_NOISE_GLSL = /* glsl */ `
float hash31Safe(vec3 p) {
  vec3 q = fract(p * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise3Safe(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31Safe(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31Safe(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31Safe(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31Safe(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31Safe(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31Safe(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31Safe(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31Safe(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm3Safe(vec3 p) {
  float sum = 0.0;
  float amp = 0.52;
  sum += noise3Safe(p) * amp;
  p = p * 2.04 + vec3(11.3, 5.7, 17.1);
  amp *= 0.5;
  sum += noise3Safe(p) * amp;
  p = p * 2.03 + vec3(3.1, 13.7, 7.9);
  amp *= 0.5;
  sum += noise3Safe(p) * amp;
  return sum;
}
`;

/**
 * 1. 天王星（Uranus）差异化冰巨星大气材质
 * 特征：柔和淡青蓝甲烷雾霾 + 显著亮白北极极帽（Polar Hood）+ 极领环 + 低对比丝绸云带 + 偶发亮白高空甲烷云斑
 */
export function createUranusAtmosphereMaterial(options = {}) {
  const sunDir = new THREE.Vector3(1, 0, 0);
  readVec3Into(options.sunDir, 1, 0, 0, sunDir);
  if (sunDir.lengthSq() > 1e-6) sunDir.normalize();
  else sunDir.set(1, 0, 0);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir },
    uQuality: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uQuality;

      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      ${SAFE_NOISE_GLSL}

      void main() {
        vec3 p = normalize(vLocalDir);
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x);

        // 天王星丝绸般极低对比纬向微带（顺赤道缓慢差速流动）
        float drift = uTime * .018 + .09*sin(uTime*.13)*cos(lat*2.);
        vec3 sampleP = vec3(
          cos(lon + drift) * cos(lat),
          p.y * 2.4,
          sin(lon + drift) * cos(lat)
        );
        float microBand = sin(lat * 11.0 + fbm3Safe(sampleP * 2.8) * 1.15) * 0.5 + 0.5;
        float fineHaze = fbm3Safe(sampleP * 5.2 + vec3(0.0, uTime * 0.008, 0.0));

        // 基底淡青碧蓝甲烷光谱（高反照率、清冽通透）
        vec3 equatorialCyan = vec3(0.54, 0.85, 0.90);
        vec3 midLatAqua = vec3(0.42, 0.78, 0.85);
        vec3 deepTeal = vec3(0.32, 0.67, 0.77);

        vec3 baseCol = mix(midLatAqua, equatorialCyan, smoothstep(0.18, 0.85, microBand) * 0.62);
        baseCol = mix(baseCol, deepTeal, smoothstep(0.35, 0.88, abs(lat)) * 0.35);
        baseCol += (fineHaze - 0.5) * 0.045;

        // 标志性北极亮白极帽（Polar Hood）与淡青绿极领环（Polar Collar）
        float northPole = smoothstep(0.54, 1.12, lat + (fineHaze - 0.5) * 0.08);
        float collar = exp(-pow(abs(lat - 0.56) / 0.14, 2.0));
        vec3 hoodCol = vec3(0.84, 0.96, 0.97);
        vec3 collarCol = vec3(0.66, 0.92, 0.91);
        baseCol = mix(baseCol, collarCol, collar * 0.38);
        baseCol = mix(baseCol, hoodCol, northPole * 0.68);

        // 南极柔和冷灰蓝阴影
        float southPole = 1. - smoothstep(-1.18, -0.62, lat);
        baseCol = mix(baseCol, vec3(0.36, 0.68, 0.78), southPole * 0.32);

        // JWST 观测风格高空亮白甲烷云斑（稀少但锐利清晰）
        float spotLonA = mod(lon - uTime * 0.055 + 3.14159265, 6.2831853) - 3.14159265;
        float spotA = exp(-(pow(abs(lat - 0.42) / 0.065, 2.0) + pow(abs(spotLonA - 0.85) / 0.14, 2.0)));
        float spotLonB = mod(lon - uTime * 0.042 + 5.2, 6.2831853) - 3.14159265;
        float spotB = exp(-(pow(abs(lat + 0.24) / 0.052, 2.0) + pow(abs(spotLonB + 1.10) / 0.11, 2.0)));
        float brightCloud = clamp((spotA * 0.85 + spotB * 0.62) * (0.65 + 0.35 * fineHaze), 0.0, 1.0);
        baseCol = mix(baseCol, vec3(0.95, 0.99, 1.0), brightCloud * 0.72);

        // 光照 + 柔散甲烷大气边缘散射（边缘略带冰蓝亮边）
        float ndl = dot(N, L);
        float day = smoothstep(-0.18, 0.72, ndl);
        float wrapDiff = max(0.0, (ndl + 0.24) / 1.24);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.6);

        vec3 lit = baseCol * (0.05 + 0.95 * pow(wrapDiff, 0.92));
        vec3 limbCol = vec3(0.60, 0.92, 0.98);
        lit += limbCol * rim * (0.10 + 0.38 * day);

        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.FrontSide,
  });

  let clock = 0;

  function update(dt, ctx) {
    const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    clock += safeDt;
    uniforms.uTime.value = clock;
    if (ctx) {
      if (ctx.sunDir) {
        readVec3Into(ctx.sunDir, 1, 0, 0, _tmpDir);
        if (_tmpDir.lengthSq() > 1e-6) {
          _tmpDir.normalize();
          uniforms.uSunDir.value.copy(_tmpDir);
        }
      }
      if (ctx.quality !== undefined) {
        uniforms.uQuality.value = ctx.quality === 'low' || ctx.quality === 'eco' ? 0.65 : 1.0;
      }
    }
  }

  return {
    material,
    uniforms,
    update,
    dispose() {
      material.dispose();
    },
  };
}

/**
 * 2. 海王星（Neptune）差异化冰巨星大气材质
 * 特征：近可见光蓝绿色大气，略比天王星偏蓝。暗斑和高空亮云为参考旅行者时期的表现模型，不是天气预报。
 */
export function createNeptuneAtmosphereMaterial(options = {}) {
  const sunDir = new THREE.Vector3(1, 0, 0);
  readVec3Into(options.sunDir, 1, 0, 0, sunDir);
  if (sunDir.lengthSq() > 1e-6) sunDir.normalize();
  else sunDir.set(1, 0, 0);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir },
    uQuality: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uQuality;

      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      ${SAFE_NOISE_GLSL}

      void main() {
        vec3 p = normalize(vLocalDir);
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x);

        // 太阳系最快超音速纬向急流：赤道逆向高速剪切、高纬顺向高速带
        float jetSpeed = mix(-0.14, 0.08, smoothstep(0.18, 0.78, abs(lat)));
        float lonJet = lon + .026*uTime + jetSpeed*sin(.21*uTime);

        vec3 flowP = vec3(cos(lonJet) * cos(lat), p.y * 3.8, sin(lonJet) * cos(lat));
        float shear = fbm3Safe(flowP * 3.4);
        // Sample the advected sphere directly. Fractional longitude
        // multipliers produce a visible cut where atan wraps at +/- pi.
        float fineStreak = fbm3Safe(flowP * vec3(3.1,6.6,3.1) + .83*shear);

        // Layered near-visible blue-green, slightly bluer than Uranus.
        // Irwin et al. 2024 (doi:10.1093/mnras/stad3761) compare the two
        // without the pronounced blue boost of historic Voyager releases.
        // These linear RGB colors are illustrative, not fitted spectra.
        float bandWave = sin(lat * 16.0 + shear * 2.1) * 0.5 + 0.5;
        float narrowJet = sin(lat * 30.0 - shear * 1.5) * 0.5 + 0.5;

        vec3 deepAqua = vec3(0.275, 0.503, 0.617);
        vec3 midAqua = vec3(0.380, 0.656, 0.753);
        vec3 brightAqua = vec3(0.510, 0.767, 0.850);
        vec3 darkBand = vec3(0.225, 0.402, 0.505);

        vec3 baseCol = mix(deepAqua, midAqua, .16 + .66*smoothstep(.14,.89,bandWave + .47*(fineStreak-.5)));
        baseCol = mix(baseCol, brightAqua, smoothstep(0.55, 0.92, narrowJet) * 0.24);
        // 南北中纬较暗云带
        float darkBelt = exp(-pow(abs(abs(lat) - 0.58) / 0.14, 2.0));
        baseCol = mix(baseCol, darkBand, darkBelt * 0.58);
        baseCol += (fineStreak - 0.5) * vec3(0.05, 0.08, 0.12);

        // 标志性大暗斑（Great Dark Spot）反气旋涡旋（南纬约 -20°）
        float gdsLon = mod(lon - uTime * 0.036 + 3.14159265, 6.2831853) - 3.14159265;
        float dLat = (lat + 0.34) / 0.145;
        float dLon = (gdsLon - 0.35) / 0.31;
        float gdsR2 = dLat * dLat + dLon * dLon;
        float gdsMask = exp(-gdsR2 * 1.65);
        float gdsSwirl = fbm3Safe(vec3(dLon * 2.4, dLat * 2.4, uTime * 0.18));
        vec3 gdsCoreCol = vec3(0.125, 0.265, 0.355) + vec3(0.025, 0.035, 0.05) * gdsSwirl;
        baseCol = mix(baseCol, gdsCoreCol, clamp(gdsMask * 0.92, 0.0, 0.92));

        // 大暗斑边缘紧贴的亮白高空甲烷伴生卷云（Companion Clouds）
        float compA = exp(-(pow(abs(lat + 0.21) / 0.042, 2.0) + pow(abs(gdsLon - 0.26) / 0.24, 2.0)));
        float compB = exp(-(pow(abs(lat + 0.46) / 0.038, 2.0) + pow(abs(gdsLon - 0.48) / 0.19, 2.0)));
        float companion = clamp((compA + compB * 0.8) * (0.55 + 0.45 * fineStreak), 0.0, 1.0);

        // “小滑板（Scooter）”高速亮白甲烷云团与细长高空卷云丝
        float scooterLon = mod(lon - uTime * 0.085 + 2.4, 6.2831853) - 3.14159265;
        float scooter = exp(-(pow(abs(lat + 0.68) / 0.045, 2.0) + pow(abs(scooterLon + 0.45) / 0.12, 2.0)));
        float cirrusBandMask = exp(-pow(abs(lat - 0.38) / 0.12, 2.0)) + exp(-pow(abs(lat + 0.12) / 0.09, 2.0)) * 0.75;
        float cirrusNoise = smoothstep(.55,.79,fbm3Safe(flowP*vec3(5.3,14.,5.3)+fineStreak*1.31));
        float highCirrus = clamp(companion * 0.95 + scooter * 0.90 + cirrusBandMask * cirrusNoise * 0.72, 0.0, 1.0);

        vec3 methaneIceCol = vec3(0.86, 0.94, 1.0);
        baseCol = mix(baseCol, methaneIceCol, highCirrus * 0.82);

        // 光照 + 与云层同色系的大气散射亮边。
        float ndl = dot(N, L);
        float day = smoothstep(-0.18, 0.65, ndl);
        float wrapDiff = max(0.0, (ndl + 0.18) / 1.18);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.5);

        vec3 lit = baseCol * (0.045 + 0.955 * pow(wrapDiff, 0.95));
        vec3 limbCol = vec3(0.49, 0.76, 0.91);
        lit += limbCol * rim * (0.12 + 0.48 * day);

        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.FrontSide,
  });

  let clock = 0;

  function update(dt, ctx) {
    const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    clock += safeDt;
    uniforms.uTime.value = clock;
    if (ctx) {
      if (ctx.sunDir) {
        readVec3Into(ctx.sunDir, 1, 0, 0, _tmpDir);
        if (_tmpDir.lengthSq() > 1e-6) {
          _tmpDir.normalize();
          uniforms.uSunDir.value.copy(_tmpDir);
        }
      }
      if (ctx.quality !== undefined) {
        uniforms.uQuality.value = ctx.quality === 'low' || ctx.quality === 'eco' ? 0.65 : 1.0;
      }
    }
  }

  return {
    material,
    uniforms,
    update,
    dispose() {
      material.dispose();
    },
  };
}

/**
 * 3. 卫星差异化扩展活动现象与地貌氛围升级
 * 在不破坏原有 satellite-phenomena.js 羽流的基础上，补充标志性天文观测特征：
 * - 木卫一 Io：夜面火山口熔岩微红脉冲自发光壳层
 * - 土卫二 Enceladus：南极四道冰蓝发光“虎纹（Tiger Stripes）”裂隙弧带
 * - 土卫六 Titan：北极高空蓝紫色甲烷极涡（Polar Vortex）
 * - 海卫一 Triton：稀薄淡粉蓝氮气边缘薄雾大气层
 * - 天卫五 Miranda：标志性 Verona Rupes 冰悬崖脊环与细碎冰壳高光
 */
export function upgradeSatellitePhenomena(moon, moonMesh, radius) {
  if (!moon || !moonMesh || !(radius > 0)) return null;
  // Formal Io keeps its compact heating in the surface shader, not a
  // duplicate whole-globe glow layer. Other previews keep their own profiles.
  if (moonMesh.userData.updateIoPlume || moonMesh.userData.naturalTitanHaze) return null;
  const updaters = [];

  if (moon.id === 'io') {
    // 夜面活火山口熔岩红光微脉冲（仅在背阳面清晰浮现）
    const lavaUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(1, 0, 0) },
    };
    const lavaMat = new THREE.ShaderMaterial({
      uniforms: lavaUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vLocalDir;
        varying vec3 vWorldNormal;
        void main() {
          vLocalDir = normalize(position);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        varying vec3 vLocalDir;
        varying vec3 vWorldNormal;

        float spot(vec3 p, vec3 c, float w) {
          float d = length(p - normalize(c));
          return exp(-pow(d / max(w, 0.01), 2.0));
        }

        void main() {
          vec3 p = normalize(vLocalDir);
          float ndl = dot(normalize(vWorldNormal), normalize(uSunDir));
          float nightMask = smoothstep(0.18, -0.22, ndl);

          float p1 = spot(p, vec3(0.20, 0.10, 0.97), 0.085) * (0.75 + 0.25 * sin(uTime * 2.8));
          float p2 = spot(p, vec3(-0.52, 0.16, 0.83), 0.075) * (0.75 + 0.25 * sin(uTime * 3.4 + 1.2));
          float p3 = spot(p, vec3(0.42, -0.28, 0.86), 0.070) * (0.75 + 0.25 * sin(uTime * 2.2 + 2.5));
          float p4 = spot(p, vec3(-0.78, -0.18, -0.59), 0.090) * (0.75 + 0.25 * sin(uTime * 3.1 + 4.0));
          float p5 = spot(p, vec3(0.58, 0.34, -0.74), 0.072) * (0.75 + 0.25 * sin(uTime * 2.6 + 5.1));

          float heat = clamp(p1 + p2 + p3 + p4 + p5, 0.0, 1.4);
          float alpha = clamp(heat * (0.22 + 0.78 * nightMask) * 0.78, 0.0, 0.85);
          if (alpha < 0.005) discard;

          vec3 lavaCol = mix(vec3(1.0, 0.26, 0.04), vec3(1.0, 0.82, 0.32), clamp(heat * 0.7, 0.0, 1.0));
          gl_FragColor = vec4(lavaCol, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const lavaShell = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, 32, 24), lavaMat);
    lavaShell.name = 'io-night-lava-hotspots';
    moonMesh.add(lavaShell);
    updaters.push((t, sunDir) => {
      lavaUniforms.uTime.value = t;
      if (sunDir) lavaUniforms.uSunDir.value.copy(sunDir);
    });
  } else if (moon.id === 'enceladus') {
    // 南极四道冰蓝“虎纹（Tiger Stripes）”裂隙微光层
    const stripeUniforms = { uTime: { value: 0 } };
    const stripeMat = new THREE.ShaderMaterial({
      uniforms: stripeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vLocalDir;
        void main() {
          vec3 p = normalize(vLocalDir);
          float southCap = smoothstep(-0.68, -0.84, p.y);
          if (southCap < 0.005) discard;
          float u = p.x * 0.88 + p.z * 0.47;
          float v = -p.x * 0.47 + p.z * 0.88;
          float lenMask = 1.0 - smoothstep(0.28, 0.48, abs(v));
          float s1 = exp(-pow((u + 0.24 + 0.03 * sin(v * 9.0)) / 0.022, 2.0));
          float s2 = exp(-pow((u + 0.08 - 0.025 * sin(v * 8.0 + 1.0)) / 0.022, 2.0));
          float s3 = exp(-pow((u - 0.08 + 0.03 * cos(v * 7.5)) / 0.022, 2.0));
          float s4 = exp(-pow((u - 0.24 - 0.02 * sin(v * 10.0)) / 0.022, 2.0));
          float pulse = 0.78 + 0.22 * sin(uTime * 1.9 + u * 8.0);
          float glow = clamp((s1 + s2 + s3 + s4) * lenMask * southCap * pulse, 0.0, 1.0);
          if (glow < 0.01) discard;
          vec3 col = mix(vec3(0.32, 0.76, 1.0), vec3(0.84, 0.97, 1.0), glow);
          gl_FragColor = vec4(col, glow * 0.68);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const stripeShell = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.014, 32, 24), stripeMat);
    stripeShell.name = 'enceladus-tiger-stripes';
    moonMesh.add(stripeShell);
    updaters.push((t) => {
      stripeUniforms.uTime.value = t;
    });
  } else if (moon.id === 'titan') {
    // 北极高空蓝紫色甲烷极涡（卡西尼号经典特征）
    const vortexUniforms = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0, 0) } };
    const vortexMat = new THREE.ShaderMaterial({
      uniforms: vortexUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
      vertexShader: /* glsl */ `
        varying vec3 vPole, vN;
        void main() {
          vPole = normal;
          vN = mat3(modelMatrix) * normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSun;
        varying vec3 vPole, vN;
        void main() {
          vec2 uv = normalize(vPole).xz;
          float r = length(uv);
          float angle = atan(uv.y,uv.x+.00001);
          float drift = angle + r*5.7 - uTime*.047;
          float wind = sin(drift*3.)*.017 + sin(drift*7.+r*23.)*.007;
          float edge = r+wind*smoothstep(.04,.18,r);
          float sun = smoothstep(-.12,.42,dot(normalize(vN),normalize(uSun)));
          float alpha = (1.-smoothstep(.27,.52,edge))*.68*sun;
          if (alpha < 0.005) discard;
          vec3 col = mix(vec3(.045,.091,.20),vec3(.32,.44,.59),smoothstep(.04,.39,edge));
          col *= .96+.045*sin(edge*71.)+.035*cos(edge*129.);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const vortex = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.006, 64, 18, 0, Math.PI * 2, 0, .62), vortexMat);
    vortex.name = 'titan-north-polar-vortex';
    moonMesh.add(vortex);
    updaters.push((t, sunDir) => {
      vortexUniforms.uTime.value = t;
      if (sunDir) vortexUniforms.uSun.value.copy(sunDir);
    });
  } else if (moon.id === 'triton') {
    // 海卫一稀薄淡粉蓝氮气边缘薄雾大气层
    const tritonUniforms = { uSunDir: { value: new THREE.Vector3(1, 0, 0) } };
    const tritonMat = new THREE.ShaderMaterial({
      uniforms: tritonUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vWorldN;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        varying vec3 vWorldN;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vWorldN);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = max(0.0, dot(N, V));
          float day = smoothstep(-0.20, 0.45, dot(N, normalize(uSunDir)));
          float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.8);
          float edgeFade = smoothstep(0.0, 0.34, ndv);
          float alpha = clamp(rim * edgeFade * (0.16 + 0.52 * day), 0.0, 0.52);
          if (alpha < 0.005) discard;
          vec3 col = mix(vec3(0.68, 0.80, 0.96), vec3(0.92, 0.78, 0.82), 0.35);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const haze = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.055, 32, 24), tritonMat);
    haze.name = 'triton-nitrogen-haze';
    moonMesh.userData.hasLimbHaze = true;
    moonMesh.add(haze);
    updaters.push((_t, sunDir) => {
      if (sunDir) tritonUniforms.uSunDir.value.copy(sunDir);
    });
  } else if (moon.id === 'miranda' && !moonMesh.userData.naturalMirandaTerrain) {
    // 天卫五 Verona Rupes 冰崖断层反光脊带
    const cliffMat = new THREE.MeshBasicMaterial({
      color: '#cbe8f6',
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cliffArc = new THREE.Mesh(new THREE.RingGeometry(radius * 1.015, radius * 1.032, 36, 1, 0.2, Math.PI * 0.72), cliffMat);
    cliffArc.name = 'miranda-verona-rupes-glint';
    cliffArc.rotation.set(0.62, 0.45, -0.3);
    moonMesh.add(cliffArc);
  }

  if (updaters.length === 0) return null;

  const updateExtended = (time, sunDir) => {
    for (let i = 0; i < updaters.length; i += 1) {
      updaters[i](time, sunDir);
    }
  };
  moonMesh.userData.updateExtendedPhenomena = updateExtended;
  return updateExtended;
}
