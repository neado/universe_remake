// Sirius III (sirius-3 · 天狼星 III 宽环气巨星) 原生 07 沙盘与 09 超级近轨「刀锋精雕 · 混合流体」模块
// - 第 0 帧：零延迟返回兜底纹理，Node 环境优化环表生成 < 15ms 完成实例化；
// - 异步热升级（128 行粗分片，首片 80ms，浏览器 < 1.2s 秒出）：
//   1) 4096×1 非周期宽环（1.08R–2.70R，含 13 条高对比窄环缝、10 条细亮环与对数涟漪）；
//   2) 2048×1024 原装 `scene.mjs` 5 涡旋 + 5 级平流级联宏观云带图集，与球体片元端实时
//      「3D 多倍频域翘曲湍流细丝 + 涡旋剪切波纹 + 高层冰晶云脊自阴影 + ACES 反差补偿」混合渲染，
//      令 09 超级近轨贴脸放大依然保持刀锋级锐利云丝与犀利双向环影！

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-3';
const ROUTE_ID = 'atlas-orbit:sirius-3';
const RING_INNER_RATIO = 1.08;
const RING_OUTER_RATIO = 2.70;
const RING_PROFILE_WIDTH = 4096;
const WEATHER_W = 2048;
const WEATHER_H = 1024;
const BAKE_ROWS_PER_SLICE = 128;

function createRng(seed = 94727) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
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
  const radii = [
    [1.12, 1.36, 0.048, 0.18, 0.09],
    [1.27, 1.465, 0.21, 0.33, 0.035],
    [1.486, 1.585, 0.56, 0.62, 0.004],
    [1.59, 1.738, 1.24, 0.91, 0.017],
    [1.74, 1.88, 1.92, 0.58, 0.017],
    [1.79, 1.908, 0.64, 0.84, 0.001],
    [1.929, 1.999, 0.062, 0.27, 0.016],
    [2.016, 2.327, 0.48, 0.81, 0.004],
    [2.332, 2.357, 0.38, 0.43, 0.003],
    [2.37, 2.432, 0.24, 0.55, 0.029],
    [2.461, 2.477, 0.112, 0.2, 0.007],
    [2.48, 2.67, 0.019, 0.1, 0.115],
  ];
  const gaps = [
    [1.33, 0.008, 0.88], [1.419, 0.013, 0.97], [1.522, 0.009, 0.97], [1.636, 0.01, 0.68],
    [1.683, 0.002, 0.99], [1.76, 0.004, 0.95], [1.87, 0.005, 0.99], [1.895, 0.001, 0.96],
    [2.123, 0.005, 0.84], [2.223, 0.017, 0.98], [2.26, 0.003, 0.98], [2.296, 0.002, 0.85],
    [2.397, 0.006, 0.94],
  ];
  const thin = [
    [1.19, 0.0012, 0.11], [1.43, 0.001, 0.58], [1.48, 0.002, 0.26], [1.938, 0.001, 0.54],
    [1.994, 0.002, 0.44], [2.226, 0.001, 0.32], [2.365, 0.0017, 0.42], [2.47, 0.001, 0.50],
    [2.526, 0.002, 0.10], [2.546, 0.001, 0.085],
  ];
  const rnd = new Float32Array(width);
  for (let i = 0; i < width; i += 1) rnd[i] = rand() - 0.5;
  const spectrum = (i, f) => {
    const idx = (i / f) | 0;
    return rnd[idx] * 0.7 + rnd[(idx + 37) % width] * 0.3;
  };
  for (let i = 0; i < width; i += 1) {
    const r = ((i + 0.5) / width) * 3.0;
    if (r < 1.05 || r > 2.75) {
      map[i * 4 + 3] = 255;
      continue;
    }
    let tau = 0;
    let warm = 0;
    for (let k = 0; k < radii.length; k += 1) {
      const [lo, hi, t, h, w] = radii[k];
      if (r <= lo || r >= hi) continue;
      const v = Math.min(1, (r - lo) / w, (hi - r) / w);
      tau += t * v;
      warm = h;
    }
    const striae = spectrum(i, 1) * 0.41 + spectrum(i, 3) * 0.47
      + spectrum(i, 10) * 0.44 + spectrum(i, 26) * 0.37;
    const ripple = Math.sin(60 * Math.log(Math.abs(r - 1.91) + 0.016)) * 0.092
      + 0.081 * Math.cos(570 * r);
    tau *= Math.max(0.025, 1 + striae + ripple);
    for (let k = 0; k < gaps.length; k += 1) {
      const [u, w, d] = gaps[k];
      const dist = Math.abs(r - u);
      if (dist < w * 4.0) {
        const z = dist / w;
        tau *= 1 - d * Math.exp(-z * z);
      }
    }
    for (let k = 0; k < thin.length; k += 1) {
      const [u, w, d] = thin[k];
      const dist = Math.abs(r - u);
      if (dist < w * 4.0) {
        const z = dist / w;
        tau += d * Math.exp(-z * z);
      }
    }
    const brightness = 0.78 + striae * 0.62 + 0.12 * Math.cos(73 * r) + ripple * 0.48;
    map[i * 4] = Math.round(Math.min(255, Math.sqrt(Math.max(0, tau) / 4) * 255));
    map[i * 4 + 1] = Math.round(255 * Math.min(1, Math.max(0, warm + striae * 0.39)));
    map[i * 4 + 2] = Math.round(255 * Math.max(0, Math.min(1, brightness)));
    map[i * 4 + 3] = 255;
  }
  cachedRingProfile = map;
  return cachedRingProfile;
}

let cachedWeatherTex = null;
let weatherReady = false;
let weatherScheduled = false;
const pendingMaterials = new Set();

function createFallbackWeatherTex(THREE) {
  const data = new Uint8Array([28, 122, 192, 138]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128 行粗分片异步烘焙原装 `scene.mjs` 五重涡旋 + 五级级联宏观流体底图：
 * 将细极高频丝带与涡旋微脊交由片元 GPU 实时 3D 域翘曲精雕，既保证浏览器 < 1.2s 秒出，
 * 又赋予 09 超级近轨无尽的像素级刀锋细节。
 */
function bakeWeatherAtlasAsync(onReady) {
  const grain = getNoiseLatticeBytes();
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rampJS = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  // 内联零分配查表 3D 值噪声（复用 (37, 17) 切片晶格）
  function n3JS(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    let fx = x - ix;
    let fy = y - iy;
    let fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);

    let ux = ix + fx + 37 * iz;
    let vy = iy + fy + 17 * iz;
    ux = ux - Math.floor(ux * (1 / 256)) * 256;
    vy = vy - Math.floor(vy * (1 / 256)) * 256;
    const x0 = Math.floor(ux) & 255;
    const y0 = Math.floor(vy) & 255;
    const x1 = (x0 + 1) & 255;
    const y1 = (y0 + 1) & 255;
    const tx = ux - Math.floor(ux);
    const ty = vy - Math.floor(vy);

    const o00 = (x0 + (y0 << 8)) << 2;
    const o10 = (x1 + (y0 << 8)) << 2;
    const o01 = (x0 + (y1 << 8)) << 2;
    const o11 = (x1 + (y1 << 8)) << 2;

    const r0 = grain[o00] + (grain[o10] - grain[o00]) * tx;
    const r1 = grain[o01] + (grain[o11] - grain[o01]) * tx;
    const rVal = (r0 + (r1 - r0) * ty) * (1 / 255);

    const g0 = grain[o00 + 1] + (grain[o10 + 1] - grain[o00 + 1]) * tx;
    const g1 = grain[o01 + 1] + (grain[o11 + 1] - grain[o01 + 1]) * tx;
    const gVal = (g0 + (g1 - g0) * ty) * (1 / 255);

    return rVal + (gVal - rVal) * fz - 0.5;
  }

  function cloudsMacroJS(px, py, pz) {
    return n3JS(px, py, pz)
      + 0.55 * n3JS(2.08 * px + 17, 2.08 * py + 17, 2.08 * pz + 17)
      + 0.32 * n3JS(4.13 * px - 11, 4.13 * py - 11, 4.13 * pz - 11);
  }

  const eddies = [
    [1.86, 0.20, 0.278, 0.128, 5.0],
    [1.40, 0.46, 0.109, 0.060, -3.8],
    [2.47, -0.54, 0.175, 0.080, 4.4],
    [-0.40, -0.19, 0.235, 0.145, -4.7],
    [-2.23, 0.61, 0.206, 0.086, 4.7],
  ];

  // 在 768×384 宏观格点上精确解算 5 涡旋 + 5 级级联流体场，随后高速双线性插值输出 2048×1024 图集（< 1.1s 秒出，与 GPU 3D 实时丝带无缝衔接）
  const MAC_W = 768;
  const MAC_H = 384;
  const TAU = Math.PI * 2;
  const INV_TAU = 1 / TAU;
  const PI = Math.PI;
  const macroBytes = new Uint8Array(MAC_W * MAC_H * 4);
  const pixels = new Uint8Array(WEATHER_W * WEATHER_H * 4);

  const cosLon = new Float32Array(MAC_W);
  const sinLon = new Float32Array(MAC_W);
  const lonArr = new Float32Array(MAC_W);
  for (let i = 0; i < MAC_W; i++) {
    const lon = (i / MAC_W - 0.5) * TAU;
    lonArr[i] = lon;
    cosLon[i] = Math.cos(lon);
    sinLon[i] = Math.sin(lon);
  }

  const outX0 = new Int32Array(WEATHER_W);
  const outX1 = new Int32Array(WEATHER_W);
  const outTx = new Float32Array(WEATHER_W);
  for (let i = 0; i < WEATHER_W; i++) {
    const fx = (i / WEATHER_W) * MAC_W;
    const x0 = Math.floor(fx) % MAC_W;
    outX0[i] = x0;
    outX1[i] = (x0 + 1) % MAC_W;
    outTx[i] = fx - Math.floor(fx);
  }

  let mRow = 0;
  let outRow = 0;

  function stepBake() {
    if (mRow < MAC_H) {
      const endM = Math.min(MAC_H, mRow + 128);
      for (let j = mRow; j < endM; j += 1) {
        const lat = (j / (MAC_H - 1) - 0.5) * PI;
        const cl = Math.cos(lat);
        const sy = Math.sin(lat);
        const polar = rampJS(1.08, 1.56, Math.abs(lat));
        const rowOffset = j * MAC_W;

        for (let i = 0; i < MAC_W; i += 1) {
          const sx = cosLon[i] * cl;
          const sz = sinLon[i] * cl;

          let llx = lonArr[i] + 0.018 * cloudsMacroJS(sx * 11 + 99, sy * 11 + 99, sz * 11 + 99);
          let lly = lat + 0.018 * cloudsMacroJS(sx * 7, sy * 7, sz * 7);

          let vortex = 0;
          for (let eIdx = 0; eIdx < 5; eIdx += 1) {
            const [cx, cy, sxE, syE, spin] = eddies[eIdx];
            let dx = llx - cx;
            dx -= TAU * Math.round(dx * INV_TAU);
            dx /= sxE;
            const dy = (lly - cy) / syE;
            const r2 = dx * dx + dy * dy;
            if (r2 <= 5.5225) {
              const r = Math.sqrt(r2);
              const twist = spin * Math.exp(-1.3 * r2);
              const cT = Math.cos(twist);
              const sT = Math.sin(twist);
              const vx = cT * dx - sT * dy;
              const vy = sT * dx + cT * dy;
              llx += (vx - dx) * sxE;
              lly += (vy - dy) * syE;
              const dRing = r - 0.77;
              vortex += 0.36 * Math.exp(-75 * dRing * dRing)
                - 0.42 * Math.exp(-22 * r2)
                + 0.14 * Math.exp(-3 * r2) * Math.sin(42 * r + vx * 4);
            }
          }

          const cLat = Math.cos(lly);
          let px = Math.cos(llx) * cLat;
          let py = Math.sin(llx) * cLat;
          let pz = lly;
          const shear = 0.105 * Math.sin(lly * 16) + 0.048 * Math.sin(lly * 38 + 0.5) + 0.009 * Math.cos(lly * 71 + 0.9);
          const cSh = Math.cos(shear);
          const sSh = Math.sin(shear);
          const rx = cSh * px - sSh * py;
          const ry = sSh * px + cSh * py;
          px = rx;
          py = ry;

          for (let oct = 0; oct < 5; oct += 1) {
            const f = 7 * (1 << oct);
            const wx = n3JS(px * f, py * f, pz * f * 1.85);
            const wy = n3JS(px * f + 44, py * f + 44, pz * f * 1.85 + 44);
            const rotA = 1.58 * wx / f;
            const cR = Math.cos(rotA);
            const sR = Math.sin(rotA);
            const nx = cR * px - sR * py;
            const ny = sR * px + cR * py;
            px = nx;
            py = ny;
            pz += 0.66 * wy / f;
          }

          const v = pz + 0.012 * n3JS(sx * 6, sy * 6, sz * 6);
          const fibers = cloudsMacroJS(px * 21, py * 21, pz * 105);
          const bands = 0.18 * Math.cos(14 * v - 0.5) + 0.11 * Math.sin(22 * v + 1.4)
            + 0.095 * Math.cos(42 * v + 0.6) + 0.048 * Math.sin(107 * v) + 0.068 * Math.cos(66 * v - 1.7);
          let heights = 0.42 + bands + 0.28 * fibers + vortex;

          if (polar > 0.001) {
            const jet = 0.09 * cloudsMacroJS(sx * 43, sy * 43, sz * 43);
            heights = lerp(heights, 0.22 + 0.16 * Math.sin(48 * v) + jet, polar);
          }

          const dark = rampJS(0.36, 0.80, heights);
          const midT = rampJS(0.08, 0.54, heights);
          let rC = lerp(0.022, 0.105, midT);
          let gC = lerp(0.095, 0.475, midT);
          let bC = lerp(0.245, 0.715, midT);
          rC = lerp(rC, 0.93, dark);
          gC = lerp(gC, 0.98, dark);
          bC = lerp(bC, 1.00, dark);
          const goldMix = rampJS(0.34, 0.56, fibers);
          rC += 0.14 * goldMix;
          gC += 0.08 * goldMix;
          bC -= 0.02 * goldMix;

          const idx = (rowOffset + i) << 2;
          macroBytes[idx] = Math.round(clamp01(rC) * 255);
          macroBytes[idx + 1] = Math.round(clamp01(gC) * 255);
          macroBytes[idx + 2] = Math.round(clamp01(bC) * 255);
          macroBytes[idx + 3] = Math.round(clamp01(heights) * 255);
        }
      }
      mRow = endM;
      setTimeout(stepBake, 0);
      return;
    }

    // 双线性扩展至 2048×1024 输出纹理（128 行/片快速完成）
    const endOut = Math.min(WEATHER_H, outRow + BAKE_ROWS_PER_SLICE * 2);
    for (let j = outRow; j < endOut; j++) {
      const fy = (j / (WEATHER_H - 1)) * (MAC_H - 1);
      const y0 = Math.floor(fy);
      const y1 = Math.min(MAC_H - 1, y0 + 1);
      const ty = fy - y0;
      const wTop = 1 - ty;
      const r0 = y0 * MAC_W;
      const r1 = y1 * MAC_W;
      const outBase = j * WEATHER_W;
      for (let i = 0; i < WEATHER_W; i++) {
        const x0 = outX0[i];
        const x1 = outX1[i];
        const tx = outTx[i];
        const w00 = (1 - tx) * wTop;
        const w10 = tx * wTop;
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;
        const p00 = (r0 + x0) << 2;
        const p10 = (r0 + x1) << 2;
        const p01 = (r1 + x0) << 2;
        const p11 = (r1 + x1) << 2;
        const outIdx = (outBase + i) << 2;
        pixels[outIdx] = (macroBytes[p00] * w00 + macroBytes[p10] * w10 + macroBytes[p01] * w01 + macroBytes[p11] * w11 + 0.5) | 0;
        pixels[outIdx + 1] = (macroBytes[p00 + 1] * w00 + macroBytes[p10 + 1] * w10 + macroBytes[p01 + 1] * w01 + macroBytes[p11 + 1] * w11 + 0.5) | 0;
        pixels[outIdx + 2] = (macroBytes[p00 + 2] * w00 + macroBytes[p10 + 2] * w10 + macroBytes[p01 + 2] * w01 + macroBytes[p11 + 2] * w11 + 0.5) | 0;
        pixels[outIdx + 3] = (macroBytes[p00 + 3] * w00 + macroBytes[p10 + 3] * w10 + macroBytes[p01 + 3] * w01 + macroBytes[p11 + 3] * w11 + 0.5) | 0;
      }
    }
    outRow = endOut;
    if (outRow < WEATHER_H) {
      setTimeout(stepBake, 0);
    } else {
      onReady(pixels);
    }
  }

  setTimeout(stepBake, 80);
}

function scheduleWeatherUpgrade(THREE, material) {
  if (weatherReady && cachedWeatherTex) {
    material.uniforms.uWeatherTex.value = cachedWeatherTex;
    material.uniforms.uHasWeather.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (weatherScheduled) return;
  weatherScheduled = true;

  if (typeof window !== 'undefined') {
    bakeWeatherAtlasAsync((pixels) => {
      const tex = new THREE.DataTexture(pixels, WEATHER_W, WEATHER_H, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedWeatherTex = tex;
      weatherReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uWeatherTex) {
          mat.uniforms.uWeatherTex.value = tex;
          mat.uniforms.uHasWeather.value = 1.0;
        }
      }
      pendingMaterials.clear();
    });
  }
}

const SHARED_NOISE_GLSL = /* glsl */ `
  const float S3_PI = 3.141592654;
  const float S3_TAU = 6.283185307;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  float spow(float x, float e) { return pow(max(x, 1e-5), e); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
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
  vec3 queryRingProfile(float r) {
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
    float lLen = length(uLight);
    vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
    vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLOBE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uGrain;
  uniform sampler2D uRingProfile;
  uniform sampler2D uWeatherTex;
  uniform float uHasWeather;
  uniform float uWeatherTime;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;

  ${SHARED_NOISE_GLSL}

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float ringTransmittance(vec3 p, vec3 star) {
    if (abs(star.y) < 1e-4) return 1.0;
    float t = -p.y / star.y;
    if (t <= 0.0) return 1.0;
    float radius = length(p.xz + star.xz * t);
    if (radius > 2.72 || radius < 1.09) return 1.0;
    float opacity = depthAt(queryRingProfile(radius));
    return exp(-opacity / max(0.08, abs(star.y)));
  }

  /**
   * 3D 对象空间实时多倍频程流体域翘曲（4 层旋转湍流丝带 + 纬向剪切波纹）
   * 返回 vec2(filamentHeight, streakRidge)，彻底消除 09 近轨贴脸时的 2K 贴图软糊感。
   */
  vec2 evalTurbulentFilaments(vec3 n, float eqBand) {
    float latShear = 0.11 * sin(n.y * 18.0) + 0.045 * sin(n.y * 44.0 + 0.6) + 0.018 * cos(n.y * 89.0);
    float drift = uWeatherTime * (0.0045 + 0.0035 * exp(-7.0 * n.y * n.y));
    vec3 p = n;
    p.xz = rot2(latShear + drift) * p.xz;

    // 4 层渐进旋转域翘曲平流
    float amp = 0.55;
    vec3 q = p * vec3(11.0, 42.0, 11.0);
    for (int k = 0; k < 4; k++) {
      vec2 w = vec2(n3(q), n3(q + vec3(29.3, 13.7, 41.1)));
      q.xz = rot2(w.x * 1.45 * amp) * q.xz;
      q.y += w.y * 2.3 * amp;
      q = q * 1.92 + vec3(5.2, -3.1, 7.7);
      amp *= 0.64;
    }

    float silkA = n3(q * vec3(0.42, 0.85, 0.42));
    float silkB = n3(q * vec3(0.95, 1.85, 0.95) + 19.0);
    float cirrus = n3(p * vec3(48.0, 175.0, 48.0) + vec3(silkA * 1.8, silkB * 2.6, 0.0));
    float microWisp = n3(p * vec3(115.0, 340.0, 115.0) - vec3(cirrus * 1.6, 0.0, silkA * 1.6));

    float shearRipple = sin(q.y * 0.42 + silkA * 3.8 + cirrus * 2.4);
    float filament = (silkA * 0.46 + silkB * 0.34 + cirrus * 0.42 + microWisp * 0.28) * (0.68 + 0.32 * eqBand);
    float ridge = clamp(shearRipple * 0.5 + 0.5 + cirrus * 0.55, 0.0, 1.0);
    return vec2(filament, ridge);
  }

  void main() {
    vec3 n = normalize(vLocalDir);
    vec3 star = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);

    float nl = dot(n, star);
    float nv = sat(dot(n, toEye));
    float shadow = ringTransmittance(n, star);
    float lit = spow(sat((nl + 0.065) / 1.065), 0.78);
    float limb = spow(1.0 - nv, 1.85);

    float eqBand = exp(-3.5 * n.y * n.y);
    float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.z, n.x) : 0.0;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    vec2 point = vec2(lon / S3_TAU + uWeatherTime * 0.0014, lat / S3_PI) + 0.5;

    vec3 macroSrgb = vec3(0.18, 0.48, 0.74);
    float macroH = 0.45;
    if (uHasWeather > 0.5) {
      vec4 gas = texture2D(uWeatherTex, point);
      macroSrgb = gas.rgb;
      macroH = gas.a;
    } else {
      float band = 0.5 + 0.38 * cos(16.0 * n.y) + 0.14 * n3(n * 9.0);
      macroH = sat(band);
      macroSrgb = mix(vec3(0.025, 0.11, 0.26), vec3(0.84, 0.94, 0.99), macroH);
    }

    // 实时 3D 高频域翘曲丝带
    vec2 filC = evalTurbulentFilaments(n, eqBand);
    vec3 tanLight = normalize(star - n * clamp(nl, -0.95, 0.95) + vec3(1e-5));
    vec2 filSun = evalTurbulentFilaments(normalize(n + tanLight * 0.0032), eqBand);

    float fineH = clamp(macroH + filC.x * 0.34, 0.0, 1.0);
    // 高层冷白冰晶云脊顺光迎风微阴影，增强层叠云盖立体锐度
    float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.8, 0.46, 1.18);

    // 将宏观图集色带与实时刀锋细丝色相耦合，并做 ACES 反差补偿
    vec3 deepCobalt = vec3(0.016, 0.072, 0.195);
    vec3 cyanStream = vec3(0.095, 0.45, 0.72);
    vec3 ivoryJet = vec3(0.95, 0.985, 1.00);
    vec3 amberBand = vec3(0.82, 0.68, 0.48);

    vec3 streakHue = mix(deepCobalt, cyanStream, smoothstep(0.18, 0.58, fineH));
    streakHue = mix(streakHue, ivoryJet, smoothstep(0.54, 0.86, fineH + filC.y * 0.14));
    // 低纬急流掺入微量赤道琥珀高空氨硫薄丝
    float ochreWisp = smoothstep(0.45, 0.88, filC.y) * smoothstep(0.15, 0.48, macroH) * eqBand;
    streakHue = mix(streakHue, amberBand, ochreWisp * 0.24);

    vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.62);
    // 锐化暗带压黑与亮云冠对比
    pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.34 * filC.y) * cloudSlopeShadow, 0.008, 1.0);

    vec3 reflected = srgbToLin(pigmentSrgb) * vec3(0.70, 0.98, 1.14) * (1.28 - 0.18 * limb);

    // 暗面环照微弱次级散射压深反差
    float eqGlow = exp(-6.0 * abs(n.y)) * 0.52 + 0.08;
    vec3 c = reflected * (0.014 + 0.048 * eqGlow + 0.02 * sat(nl));
    c += reflected * lit * (0.06 + 0.94 * shadow) * 1.12;

    float terminator = exp(-abs(nl) * 17.0);
    c += srgbToLin(vec3(0.11, 0.26, 0.38)) * terminator * 0.22 * shadow;

    float rim = smoothstep(-0.20, 0.44, nl);
    vec3 iceAtmo = srgbToLin(vec3(0.20, 0.49, 0.96));
    c += iceAtmo * limb * (0.08 + 0.62 * rim) * (0.20 + 0.80 * shadow);
    c += srgbToLin(vec3(0.48, 0.86, 1.0)) * spow(1.0 - nv, 7.2) * (0.02 + 0.85 * rim) * (0.18 + 0.82 * shadow);

    // 极区青绿极光
    float absLat = asin(abs(n.y));
    if (absLat > 0.76 && nl < 0.4) {
      float lonA = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.z, n.x) : 0.0;
      float thin = 1.10 + 0.091 * sin(3.0 * lonA + 0.72) + 0.064 * clouds(n * 11.0) + 0.026 * n3(n * 44.0);
      float ripple = sat(0.46 + 0.82 * clouds(n * 8.0) + 0.19 * n3(n * 45.0));
      float veil = (1.0 - smoothstep(-0.39, 0.04, nl)) * (0.26 + 0.87 * ripple);
      c += srgbToLin(vec3(0.042, 0.49, 0.39)) * exp(-44.0 * abs(absLat - thin)) * veil;
      c += srgbToLin(vec3(0.018, 0.15, 0.32)) * exp(-16.0 * abs(absLat - thin - 0.055)) * veil;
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
    float lLen = length(uLight);
    vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
    vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));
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
    float penumbra = 0.0028 + 0.017 * span;
    return smoothstep(1.0 - penumbra, 1.0 + penumbra, length(p + star * span));
  }

  void main() {
    vec3 p = vLocalUnitPos;
    float r = length(p.xz);
    if (r < ${RING_INNER_RATIO.toFixed(2)} || r > ${RING_OUTER_RATIO.toFixed(2)}) discard;

    vec3 viewVec = p - vLocalEye;
    float eyeDist = length(viewVec);
    vec3 ray = viewVec / max(eyeDist, 1e-5);
    vec3 star = normalize(vLocalSun);
    vec3 band = queryRingProfile(r);

    // 解析式环面像素足迹估计（零 dFdx/dFdy 噪点风险，近距平滑淡入螺旋冰尾迹）
    float footprint = eyeDist * 0.0014 / max(0.08, abs(ray.y));
    float nearField = (1.0 - smoothstep(0.06, 0.28, abs(vLocalEye.y))) * (1.0 - smoothstep(2.9, 5.2, eyeDist));
    float wakes = n3(p * vec3(72.0, 0.0, 96.0) + r * 310.0 + vec3(0.0, 0.0, uWeatherTime * 0.05));
    float texStrength = nearField * (1.0 - smoothstep(0.006, 0.018, footprint));

    float tau = depthAt(band) * (1.0 + texStrength * 0.92 * wakes);
    float warmth = band.g * (1.0 - 0.45 * texStrength);
    float bright = band.b + texStrength * (0.32 * wakes + 0.10 * n3(p * 180.0));

    float mu = max(0.015, abs(ray.y));
    float mu0 = max(0.04, abs(star.y));
    float alpha = 1.0 - exp(-tau / mu);
    if (alpha < 0.008) discard;

    float spot = planetRingShadow(p, star);
    bool litFace = (ray.y * star.y) < 0.0;
    float glint = spow(sat(0.5 + 0.5 * dot(ray, star)), 9.5);
    float forwardGlow = glint * (1.6 + 3.8 * exp(-2.0 * tau));
    float scatter = mu0 / (mu0 + mu);
    float reflectance = litFace ? (0.34 + 1.28 * scatter) : (0.10 + 1.15 * exp(-1.75 * tau));

    vec3 hue = srgbToLin(mix(vec3(0.26, 0.56, 1.0), vec3(1.12, 0.76, 0.48), smoothstep(0.12, 0.97, warmth)));
    vec3 grains = mix(hue, srgbToLin(vec3(1.0, 0.95, 0.86)), smoothstep(0.72, 1.0, bright) * 0.80);
    float albedo = bright * (0.70 + 0.42 * smoothstep(0.11, 0.55, tau));
    vec3 flux = grains * albedo * reflectance;
    flux += srgbToLin(mix(vec3(0.65, 0.82, 1.0), vec3(1.0, 0.67, 0.35), warmth)) * forwardGlow * (0.26 + 0.54 * bright);

    float shine = sq(sat(1.0 - (r - 1.05) / 1.62));
    vec3 c = flux * (0.014 + 0.986 * spot) + srgbToLin(vec3(0.21, 0.48, 0.92)) * bright * (0.036 + 0.28 * shine);
    c += texStrength * srgbToLin(vec3(0.42, 0.68, 1.0)) * spot * smoothstep(0.26, 0.44, wakes);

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
 * 构造 Sirius III 原生 09/07 真身球体与同轴暖冰尘宽环。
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

  const fallbackWeatherTex = createFallbackWeatherTex(THREE);
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uGrain: { value: grainTex },
      uRingProfile: { value: ringProfileTex },
      uWeatherTex: { value: weatherReady && cachedWeatherTex ? cachedWeatherTex : fallbackWeatherTex },
      uHasWeather: { value: weatherReady && cachedWeatherTex ? 1.0 : 0.0 },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  scheduleWeatherUpgrade(THREE, globeMat);

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'sirius-3-native-globe';
  globe.userData.sirius3NativeOrbit = true;
  globe.userData.nativeTrueFormGlobe = true;
  globe.userData.skipBuiltinRings = true;

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER_RATIO, radius * RING_OUTER_RATIO, 192, 4);
  ringGeo.rotateX(-Math.PI * 0.5);
  ringGeo.computeBoundingSphere();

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
  });

  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'sirius-3-native-rings';
  ringMesh.userData = {
    sirius3NativeRing: true,
    nativeTrueFormGlobe: true,
  };
  globe.add(ringMesh);

  let disposed = false;
  globeMat.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(globeMat);
    fallbackWeatherTex.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    grainTex.dispose();
    ringProfileTex.dispose();
  });

  return globe;
}
