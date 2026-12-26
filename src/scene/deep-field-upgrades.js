import * as THREE from 'three';
import { getSharedNoiseBytes } from './celestial-primitives.js';

function createPlanckCMBTexture(_random) {
  const w = 512, h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const sharedBytes = getSharedNoiseBytes(0x504c4e4b);

  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const r0 = (iy & 255) * 256, r1 = ((iy + 1) & 255) * 256;
    const a = sharedBytes[(r0 + (ix & 255)) * 4] / 255;
    const b = sharedBytes[(r0 + ((ix + 1) & 255)) * 4] / 255;
    const c = sharedBytes[(r1 + (ix & 255)) * 4] / 255;
    const d = sharedBytes[(r1 + ((ix + 1) & 255)) * 4] / 255;
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * Math.PI * 2;
      // 球面无缝三维投影采样，还原 Planck 声学峰多尺度各向异性 (ΔT/T ~ 10^-5)
      const sx = Math.cos(ang) * cosLat * 5.2 + 12.0;
      const sy = Math.sin(lat) * 5.2 + 12.0;
      const sz = Math.sin(ang) * cosLat * 5.2 + 12.0;
      let val =
        noise(sx, sy + sz * 0.5) * 0.44 +
        noise(sx * 2.2 + 3.1, sy * 2.2 - sz * 0.7) * 0.30 +
        noise(sx * 4.8 - 1.7, sy * 4.8 + sz * 1.1) * 0.16 +
        noise(sx * 9.5 + 5.2, sy * 9.5 - sz * 1.9) * 0.10;

      // 真实观测特征：波江座方向 CMB 冷斑 (CMB Cold Spot, ΔT ≈ -150 μK)
      const coldDx = (x / w) - 0.62;
      const coldDy = v - 0.68;
      const coldDist2 = coldDx * coldDx * 2.6 + coldDy * coldDy * 4.8;
      const coldDip = Math.exp(-coldDist2 * 24.0) * 0.42;
      val = Math.min(1, Math.max(0, val - coldDip));

      // Planck 伪彩色谱：深冷钴蓝 -> 青碧 -> 暖金 -> 橙红热点
      const idx = (y * w + x) * 4;
      if (val < 0.45) {
        const t = val / 0.45;
        img.data[idx] = 22 + t * 38;
        img.data[idx + 1] = 54 + t * 108;
        img.data[idx + 2] = 152 + t * 48;
      } else {
        const t = (val - 0.45) / 0.55;
        img.data[idx] = 60 + t * 188;
        img.data[idx + 1] = 162 + t * 36 - t * t * 64;
        img.data[idx + 2] = 200 - t * 142;
      }
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 00 可观测宇宙：全天球 Planck 宇宙微波背景退耦面 (z ≈ 1100, 46.5 Gly) — 外观呈通透球界，内观无缝不遮挡 */
export function attachCMBShell(field, random, radius = 178) {
  const cmbTex = createPlanckCMBTexture(random);
  const geo = new THREE.SphereGeometry(radius, 64, 40);

  // 1. 外侧通透菲涅尔球壳：从宇宙外俯瞰清晰勾勒 930 亿光年可观测球界，中心高度通透不挡宇宙网
  const outerMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: cmbTex } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(normalize(vWorldNormal), viewDir));
        float limb = pow(1.0 - ndv, 2.5);
        float rim = pow(1.0 - ndv, 6.0);
        vec3 cmb = texture2D(uMap, vUv).rgb;
        vec3 col = mix(cmb * 0.62, vec3(0.55, 0.78, 1.0) * 0.72 + cmb * 0.45, rim);
        float alpha = clamp(0.014 + limb * 0.165 + rim * 0.14, 0.0, 0.28);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 2. 内侧微弱背景辉光：深入可观测宇宙内部时，在极远处呈现真实的 Planck 微波背景天穹
  const innerMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: cmbTex } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float edge = pow(1.0 - abs(dot(normalize(vWorldNormal), viewDir)), 2.8);
        vec3 cmb = texture2D(uMap, vUv).rgb;
        vec3 tinted = mix(vec3(0.04, 0.07, 0.15), cmb * 0.56, 0.52);
        float alpha = clamp(0.022 + edge * 0.085, 0.0, 0.11);
        gl_FragColor = vec4(tinted, alpha);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  field.add(new THREE.Mesh(geo, innerMat));
  field.add(new THREE.Mesh(geo, outerMat));
}

/**
 * 广义相对论时空引力曲率势阱（Spacetime Gravitational Curvature Well）：
 * 依据引力势能剖面 y(r) = -depth / (1 + (r/r0)^2) 构建径向测地线与同心等势环，
 * 直观呈现大质量星系团/黑洞对周围三维时空的弯曲效应。
 */
export function createSpacetimeCurvatureWell(
  center = [0, 0, 0],
  radius = 48,
  colorHex = 0x567aa0,
  depth = 16,
  opacity = 0.075
) {
  const group = new THREE.Group();
  group.position.set(center[0], center[1], center[2]);
  const r0 = radius * 0.34;
  const wellY = (r) => -depth / (1 + (r / r0) ** 2);

  // 同心等势测地环（4 层，外缘逐层淡出，克制不抢星系主体）
  const ringCount = 4;
  for (let i = 1; i <= ringCount; i++) {
    const r = (i / ringCount) * radius;
    const y = wellY(r);
    const pts = [];
    for (let s = 0; s <= 48; s++) {
      const a = (s / 48) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const ringMat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: opacity * (1.15 - (i / ringCount) * 0.65),
      depthWrite: false,
    });
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
  }

  // 径向弯曲时空测地线（8 条极细微弱引导线）
  const spokeMat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: opacity * 0.72,
    depthWrite: false,
  });
  const spokeCount = 8;
  for (let k = 0; k < spokeCount; k++) {
    const a = (k / spokeCount) * Math.PI * 2;
    const cosA = Math.cos(a), sinA = Math.sin(a);
    const pts = [];
    for (let s = 0; s <= 24; s++) {
      const r = (s / 24) * radius;
      pts.push(new THREE.Vector3(cosA * r, wellY(r), sinA * r));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), spokeMat));
  }

  return group;
}

/**
 * 真实观测驱动的连续河系形态基因组（8D Continuous Observational Galaxy Genome）Shader：
 * - 每个星系实例拥有独立的 8 维连续天体物理参数（aMeta + aGenome）：
 *   1. 核球占比 B/T ∈ [0.03, 0.92] 与 Sérsic 指数 n ∈ [0.9, 5.2]（从无核盘星系 M33 到巨核草帽星系 M104）
 *   2. 连续棒旋强度 f_bar ∈ [0, 1]（SA 无棒 -> SAB 弱椭圆棒 -> SB 强棒核 + 棒端 Ansae 亮结 + 内共振环）
 *   3. 连续对数螺距角 p ∈ [9°, 34°]、旋臂分支数 m ∈ {1,2,3,4,5} 及外盘旋臂分叉（Bifurcation）与尘埃羽支（Spurs）
 *   4. m=1 偏心不对称度（Lopsidedness A1，如 M101 单侧延伸旋臂）与侧视积分号翘曲盘（Integral-Sign Disk Warp）
 *   5. 比恒星形成率 sSFR（涵盖星系团贫气“红旋涡”到纤维丝富气极端蓝星暴）与椭圆星系等照度扭转/盒状参数 a4
 *   6. 宇宙学红移 K-修正（随共动距离 d 产生真实光谱暖移与高红移早期星系团块化演化）
 *   7. 特殊观测特征：M51 涡状星系式伴星系（Whirlpool Companion）、活动星系核（AGN/Seyfert 亮核）与 M87 式双极相对论射电喷流
 */
export function createResolvedGalaxies(entries, pixelRatio = 1.5, scale = 5.6, opacity = 0.94) {
  const count = entries.length;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const metas = new Float32Array(count * 4);   // [angle, tilt, type, seed]
  const genomes = new Float32Array(count * 4); // [bulgeBT, barAndPitch, asymAndSfr, redshiftAndPeculiar]

  const fract = (v) => v - Math.floor(v);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const e = entries[i];
    positions[i * 3] = e.x;
    positions[i * 3 + 1] = e.y;
    positions[i * 3 + 2] = e.z;
    c.set(e.color ?? '#cfe2ff');
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = e.size ?? 1.1;
    alphas[i] = e.opacity ?? 0.86;

    const s1 = fract(i * 0.6180339887 + 0.13);
    const s2 = fract(i * 0.3819660113 + 0.29);
    const s3 = fract(i * 0.7548776662 + 0.47);
    const s4 = fract(i * 0.5698402909 + 0.71);
    const t = e.type ?? 0;

    metas[i * 4] = e.angle ?? (s1 * Math.PI * 2);
    metas[i * 4 + 1] = e.tilt ?? (0.22 + s2 * 0.78);
    metas[i * 4 + 2] = t;
    metas[i * 4 + 3] = s1;

    // 1. 核球比 B/T：椭圆(2)/透镜(3) 偏高，双旋臂(0)/棒旋(1) 跨度大，多臂(4)/不规则(6) 偏小（甚至无核）
    const defaultBT = t === 2 ? (0.65 + s2 * 0.30)
      : t === 3 ? (0.38 + s2 * 0.36)
        : t === 4 ? (0.04 + s2 * 0.22)
          : t === 6 ? (0.02 + s2 * 0.12)
            : (0.08 + Math.pow(s2, 1.3) * 0.58);
    const bulgeBT = e.bulgeBT ?? defaultBT;

    // 2. 连续棒旋强度 (SA -> SAB -> SB) 与螺距角编码
    const barStrength = t === 1 ? (0.52 + s3 * 0.48)
      : (t === 0 || t === 4) ? (s3 > 0.55 ? (s3 - 0.55) * 1.1 : 0.0)
        : 0.0;
    const barAndPitch = Math.floor(barStrength * 99.0) + s4 * 0.98;

    // 3. m=1 偏心不对称度 (Lopsidedness A1) 与比恒星形成率 sSFR（含贫气红旋涡与富气蓝星暴）
    const lopsided = (t === 2 || t === 3) ? s3 * 0.08 : (s3 > 0.35 ? (s3 - 0.35) * 0.62 : 0.04);
    const sSFR = t === 2 ? (0.04 + s4 * 0.14)
      : t === 3 ? (0.12 + s4 * 0.28)
        : (s2 < 0.14 ? 0.22 + s4 * 0.20 : 0.52 + s4 * 0.48); // ~14% 贫气红旋涡 (Anemic Red Spirals)
    const asymAndSfr = Math.floor(lopsided * 99.0) + sSFR * 0.98;

    // 4. 径向共动距离导出宇宙学红移 z_norm ∈ [0, 1] + 特殊观测天体标记（伴星系 / AGN / 射电喷流）
    const distNorm = e.redshift ?? Math.min(1.0, Math.hypot(e.x, e.y, e.z) / 174.0);
    // peculiarFlag: 0=普通, 1=M51伴星系(14%旋涡), 2=Seyfert亮AGN核(8%), 3=M87双极相对论喷流(5%椭圆)
    let peculiar = 0;
    if ((t === 0 || t === 1 || t === 4) && s4 > 0.86) peculiar = 1;
    else if (t === 2 && s4 > 0.92) peculiar = 3;
    else if (s3 > 0.92) peculiar = 2;
    const redshiftAndPeculiar = peculiar + distNorm * 0.95;

    genomes[i * 4] = bulgeBT;
    genomes[i * 4 + 1] = barAndPitch;
    genomes[i * 4 + 2] = asymAndSfr;
    genomes[i * 4 + 3] = redshiftAndPeculiar;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(metas, 4));
  geo.setAttribute('aGenome', new THREE.BufferAttribute(genomes, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uScale: { value: scale },
      uOpacity: { value: opacity },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      attribute vec4 aMeta;
      attribute vec4 aGenome;
      uniform float uScale;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      varying vec4 vMeta;
      varying vec4 vGenome;
      varying float vDetail;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(14.0, -mv.z);
        float pt = aSize * uScale * uPixelRatio * 195.0 / dist;
        gl_PointSize = clamp(pt, 1.5, 58.0 * uPixelRatio);
        vDetail = smoothstep(3.2 * uPixelRatio, 9.5 * uPixelRatio, gl_PointSize);
        vColor = aColor;
        vAlpha = aAlpha;
        vMeta = aMeta;
        vGenome = aGenome;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      varying vec4 vMeta;
      varying vec4 vGenome;
      varying float vDetail;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      vec3 blackbodySpectrum(float tempNorm) {
        vec3 coolK = vec3(1.0, 0.74, 0.48);   // ~3600K K/M 老年红巨星
        vec3 solarG = vec3(1.0, 0.94, 0.86);  // ~5800K G 型黄星
        vec3 hotOB = vec3(0.60, 0.80, 1.0);   // ~16000K OB 蓝超巨星
        return tempNorm < 0.5
          ? mix(coolK, solarG, tempNorm * 2.0)
          : mix(solarG, hotOB, (tempNorm - 0.5) * 2.0);
      }

      void main() {
        vec2 p = (gl_PointCoord - vec2(0.5)) * 2.0;
        float rFull = length(p);
        if (rFull > 1.0) discard;

        // 解码 8D 河系形态基因组
        float gType = vMeta.z;
        float gSeed = vMeta.w * 43.0;
        float chirality = vMeta.w > 0.5 ? 1.0 : -1.0;

        float bulgeBT = vGenome.x;
        float barStrength = floor(vGenome.y) / 99.0;
        float pitchNorm = fract(vGenome.y);
        float pitch = 2.5 + pitchNorm * 5.2; // 涵盖松散 Sc (2.5) 到紧卷 Sa (7.7)

        float lopsided = floor(vGenome.z) / 99.0;
        float sSFR = fract(vGenome.z);

        float peculiar = floor(vGenome.w);
        float zRedshift = fract(vGenome.w);

        float ca = cos(vMeta.x), sa = sin(vMeta.x);
        vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

        // 侧视翘曲盘（Integral-Sign Disk Warp，如 ESO 510-G13）：大半径处盘面呈 S 型微弯
        float warpAmp = (1.0 - vMeta.y) * 0.22 * (chirality);
        q.y += warpAmp * q.x * abs(q.x);

        float tilt = gType > 2.5 && gType < 3.5 ? 1.0 : max(0.24, vMeta.y);
        vec2 disk = vec2(q.x, q.y / tilt);

        // m=1 偏心不对称畸变（Lopsidedness：真实星系中超过 30% 单侧旋臂更延展）
        float rawTheta = atan(disk.y, disk.x);
        float lopFactor = 1.0 - lopsided * 0.42 * cos(rawTheta - gSeed);
        vec2 asymDisk = disk * lopFactor;
        float r = length(asymDisk);

        // 五次方连续径向消光窗：彻底根除肥皂泡圆边
        float radialFade = pow(1.0 - smoothstep(0.26, 0.95, r), 2.15);
        float spriteFade = pow(1.0 - smoothstep(0.40, 0.98, rFull), 1.85);
        float edgeWindow = radialFade * spriteFade;

        float distantDot = (exp(-rFull * rFull * 10.5) * 0.92 + exp(-rFull * rFull * 3.6) * 0.22) * spriteFade;

        // 连续 Sérsic 核球剖面：B/T 越大，核球越宽亮、Sérsic 指数越陡峭
        float sersicExp = mix(1.05, 1.55, bulgeBT);
        float bulgeScale = mix(5.8, 3.1, bulgeBT);
        float bulge = exp(-pow(r * bulgeScale, sersicExp)) * (0.35 + 1.35 * bulgeBT);

        float pattern = 0.0;
        float hiiKnot = 0.0;
        float dustAbsorb = 1.0;
        float jetGlow = 0.0;
        float companionGlow = 0.0;

        float theta = rawTheta * chirality;
        // 高红移早期星系团块化演化：zRedshift 越高，FBM 团块对比度越强
        float clumpContrast = 0.45 + 0.35 * zRedshift;
        float clumpy = (1.0 - clumpContrast * 0.55) + clumpContrast * vnoise(asymDisk * 5.4 + gSeed);
        float clumpyFine = vnoise(asymDisk * 11.5 - gSeed * 0.7);

        if (gType < 1.5 || (gType > 3.5 && gType < 4.5)) {
          // 统一连续旋涡序列：涵盖 SA / SAB / SB 及 m=2, 3, 4 连续分支与外盘分叉 (Arm Bifurcation)
          float mArm = (gType > 3.5)
            ? (pitchNorm > 0.62 ? 4.0 : pitchNorm > 0.25 ? 3.0 : 5.0)
            : (pitchNorm > 0.84 ? 3.0 : 2.0);

          // 连续棒结构 (SA -> SAB -> SB + 棒端 Ansae 亮结)
          float barAngle = gSeed * 0.4;
          vec2 barP = vec2(
            asymDisk.x * cos(barAngle) - asymDisk.y * sin(barAngle),
            asymDisk.x * sin(barAngle) + asymDisk.y * cos(barAngle)
          );
          float barLen = 0.16 + barStrength * 0.20;
          float barBody = barStrength * exp(-abs(barP.y) * (16.0 - barStrength * 4.0)) * exp(-pow(abs(barP.x) / barLen, 3.4));
          float ansae = barStrength * exp(-pow((abs(barP.x) - barLen * 0.88) * 14.0, 2.0)) * exp(-abs(barP.y) * 18.0) * 0.55;
          float innerRing = barStrength * exp(-pow((r - barLen * 0.94) * 13.0, 2.0)) * 0.38;

          float rArm = max(0.001, r - barStrength * 0.18);
          float twist = pitch * log(rArm * 5.6 + 1.0) + (clumpy - 0.85) * 0.45;
          float phase = mArm * theta - twist;
          float mainArms = pow(0.5 + 0.5 * cos(phase), 1.9 + 0.7 * (1.0 - sSFR));

          // 外盘旋臂分叉 (Bifurcation) 与次级羽毛支臂 (Feathers / Spurs)
          float spurTwist = (pitch * 1.45) * log(r * 7.2 + 1.0);
          float bifurcation = pow(0.5 + 0.5 * cos(mArm * 2.0 * theta - spurTwist + gSeed), 2.4) * smoothstep(0.30, 0.58, r);
          float feathers = smoothstep(0.42, 0.88, vnoise(vec2(r * 9.0, theta * 2.8 - twist * 0.45) + gSeed));
          float arms = mix(mainArms, max(mainArms, bifurcation * 0.78), 0.55) * (0.72 + 0.48 * feathers);

          float armStart = 0.04 + barStrength * 0.14;
          float armEnv = smoothstep(armStart, armStart + 0.14, r) * exp(-r * (2.05 + bulgeBT * 0.55));

          // 旋臂内凹侧暗尘埃消光带 + 旋臂间尘埃丝
          float lane = pow(0.5 + 0.5 * cos(phase + 0.78), 3.4) * smoothstep(0.07, 0.46, r) * exp(-r * 2.5);
          dustAbsorb = 1.0 - lane * (0.35 + 0.32 * sSFR);

          hiiKnot = smoothstep(0.84, 1.12, clumpy + clumpyFine * 0.38) * arms * armEnv * sSFR * 1.25;
          pattern = (bulge + barBody * 1.05 + ansae + innerRing + arms * armEnv * 1.18 * clumpy) * dustAbsorb;

          // M51 涡状星系式伴星系 (Whirlpool Dwarf Companion)：位于一条主旋臂末端
          if (peculiar > 0.5 && peculiar < 1.5) {
            float compAngle = gSeed;
            vec2 compPos = vec2(cos(compAngle), sin(compAngle)) * 0.56;
            float dComp = length(disk - compPos);
            companionGlow = exp(-dComp * 13.5) * 1.25;
            pattern += companionGlow;
          }
        } else if (gType < 2.5) {
          // Type 2: 椭圆星系连续序列 (E0..E7 + 盒状/盘状等照度参数 a4 + 等照度扭转 Isophotal Twist)
          float twistA = r * (fract(gSeed) - 0.5) * 1.2;
          vec2 eq = vec2(disk.x * cos(twistA) - disk.y * sin(twistA), disk.x * sin(twistA) + disk.y * cos(twistA));
          float a4 = (pitchNorm - 0.5) * 0.14; // a4 > 0 盘状椭圆, a4 < 0 盒状椭圆
          float boxR = length(eq) * (1.0 - a4 * cos(4.0 * atan(eq.y, eq.x)));
          float deVauc = exp(-3.4 * pow(boxR + 0.004, 0.36 + bulgeBT * 0.12));
          pattern = deVauc * 1.32 + bulge * 0.52;

          // M87 / Centaurus A 式双极相对论同步辐射喷流
          if (peculiar > 2.5) {
            float jetAxis = abs(q.x);
            float jetLen = abs(q.y);
            jetGlow = exp(-jetAxis * 28.0) * smoothstep(0.02, 0.18, jetLen) * exp(-jetLen * 3.2) * (0.8 + 0.4 * sin(jetLen * 24.0));
            pattern += jetGlow * 0.95;
          }
        } else if (gType < 3.5) {
          // Type 3: 侧视透镜 / 草帽 / 盒状花生核星系 (Edge-On S0 / Sa / Boxy-Peanut Bulge)
          float diskThick = 11.5 + pitchNorm * 6.5;
          float edgeDisk = exp(-abs(q.y) * diskThick) * exp(-abs(q.x) * 2.75) * 1.45;
          // 盒状花生核 (Boxy/Peanut X-shaped Bulge，如 NGC 128 / 银河系侧视核球)
          float peanut = 1.0 - 0.18 * pitchNorm * cos(4.0 * atan(q.y * 1.4, q.x));
          float spheroidBulge = exp(-length(q * vec2(1.9, 2.5)) * peanut * (3.4 + (1.0 - bulgeBT) * 2.2)) * (0.85 + 0.85 * bulgeBT);
          float dustOffset = (pitchNorm - 0.35) * 0.035;
          float eqLane = 1.0 - (0.65 + 0.25 * sSFR) * exp(-pow((q.y - dustOffset) * 36.0, 2.0)) * smoothstep(0.84, 0.10, abs(q.x));
          pattern = (edgeDisk + spheroidBulge) * eqLane;
          bulge = spheroidBulge * eqLane;
        } else if (gType < 5.5) {
          // Type 5: 碰撞环状 / 极环 / 车轮星系 (Hoag / Cartwheel / Polar-Ring，环半径与偏心率连续变化)
          float ringR = 0.38 + pitchNorm * 0.18;
          vec2 ringCenter = asymDisk - vec2(lopsided * 0.18, 0.0); // 碰撞偏心核（如车轮星系核偏离环中心）
          float core = exp(-length(ringCenter) * 8.4) * (0.9 + 0.7 * bulgeBT);
          float outerRing = exp(-pow((r - ringR) * (9.5 + sSFR * 4.0), 2.0)) * (0.68 + 0.56 * clumpy);
          float spokes = pow(0.5 + 0.5 * cos(5.0 * theta - r * 3.5), 3.0) * smoothstep(0.10, ringR, r) * (1.0 - smoothstep(ringR, ringR + 0.08, r)) * (0.15 + 0.25 * barStrength);
          hiiKnot = outerRing * smoothstep(0.72, 1.05, clumpy) * sSFR;
          pattern = core + outerRing * 1.18 + spokes;
          bulge = core;
        } else if (gType < 6.5) {
          // Type 6: 麦哲伦不规则星系与蓝致密矮星系 (Irr I / BCD — 连续碎裂度与偏心棒)
          vec2 irrP = asymDisk - vec2(0.08 * chirality, -0.05);
          float irrBar = barStrength * exp(-abs(irrP.y + irrP.x * 0.38) * 7.5) * exp(-irrP.x * irrP.x * 5.5) * 0.9;
          float patchA = vnoise(irrP * (3.6 + pitchNorm * 2.5) + gSeed);
          float patchB = vnoise(irrP * 9.2 - gSeed);
          float clumps = smoothstep(0.28, 0.84, patchA * 0.62 + patchB * 0.38) * exp(-length(irrP) * 2.15);
          hiiKnot = smoothstep(0.58, 0.90, patchB) * clumps * (0.8 + 0.6 * sSFR);
          pattern = irrBar * patchA + clumps * 1.28;
          bulge = irrBar * 0.4;
        } else {
          // Type 7: 相互作用双星系并合序列 (从早期接触潮汐桥到晚期双长潮汐尾 Arp 242 / NGC 4038)
          float sep = 0.11 + pitchNorm * 0.12;
          vec2 c1 = asymDisk - vec2(-sep, 0.05 * chirality);
          vec2 c2 = asymDisk - vec2(sep * (0.75 + lopsided), -0.06 * chirality);
          float r1 = length(c1), r2 = length(c2);
          float massRatio = 0.65 + 0.35 * bulgeBT;
          float cores = exp(-r1 * 7.4) * 1.18 + exp(-r2 * 8.2) * massRatio;
          float a1 = atan(c1.y, c1.x) * chirality;
          float a2 = atan(c2.y, c2.x) * chirality;
          float tail1 = pow(0.5 + 0.5 * cos(a1 - log(r1 * 4.5 + 1.0) * 3.1), 3.0) * smoothstep(0.07, 0.24, r1) * exp(-r1 * 2.3);
          float tail2 = pow(0.5 + 0.5 * cos(a2 - log(r2 * 4.8 + 1.0) * 3.4 + 3.14159), 3.0) * smoothstep(0.07, 0.24, r2) * exp(-r2 * 2.4) * massRatio;
          hiiKnot = (tail1 + tail2 + exp(-length(asymDisk) * 5.2) * 0.65) * clumpy * sSFR;
          pattern = cores + (tail1 + tail2) * 1.18 * clumpy;
          bulge = cores * 0.72;
        }

        // Seyfert / 类星体活动星系核 (AGN) 极亮中心点核
        float agnCore = (peculiar > 1.5) ? exp(-r * r * 180.0) * 1.35 : 0.0;
        pattern = (pattern + agnCore) * edgeWindow;

        float intensity = mix(distantDot, pattern, vDetail);
        if (intensity < 0.003) discard;

        // 连续恒星族群黑体光谱 + 宇宙学红移 K-修正 (Cosmological Redshift K-Correction)
        float diskTemp = clamp(0.20 + sSFR * 0.76 - zRedshift * 0.24, 0.12, 0.96);
        float coreTemp = clamp(0.14 - zRedshift * 0.08, 0.04, 0.32);
        vec3 bulgeSpec = blackbodySpectrum(coreTemp);
        vec3 armSpec = blackbodySpectrum(diskTemp);
        vec3 baseCol = mix(armSpec, vColor, 0.28);
        vec3 coreCol = mix(bulgeSpec, vColor, 0.22);

        float coreWeight = clamp((bulge + companionGlow * 0.8) / max(0.15, pattern + 0.05) + (1.0 - vDetail) * 0.22, 0.0, 1.0);
        vec3 finalCol = mix(baseCol, coreCol, coreWeight);

        // Hα 656.3nm 玫瑰红电离氢星暴区 + OIII 500.7nm 青绿发射线微调
        vec3 hiiColor = mix(vec3(0.96, 0.38, 0.60), vec3(0.45, 0.92, 0.88), fract(gSeed * 3.7) * 0.32);
        finalCol = mix(finalCol, hiiColor, clamp(hiiKnot * 0.54 * vDetail, 0.0, 0.50));

        // AGN 蓝白电离核与双极同步辐射喷流青蓝增亮
        if (agnCore + jetGlow > 0.01) {
          finalCol = mix(finalCol, vec3(0.68, 0.92, 1.0), clamp((agnCore + jetGlow * 1.4) * vDetail, 0.0, 0.75));
        }

        // 远距宇宙学红移暖移 (Cosmological Redshift Dimming & Warming)
        vec3 redshiftTint = vec3(1.06, 0.86, 0.68);
        finalCol *= mix(vec3(1.0), redshiftTint, zRedshift * 0.55);

        // 柔和胶片高光压缩
        finalCol = finalCol / (vec3(1.0) + finalCol * 0.28);

        float alpha = clamp(intensity * vAlpha * uOpacity, 0.0, 0.88);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  return new THREE.Points(geo, mat);
}

/**
 * 00 可观测宇宙（真正 3D 球形大尺度结构）：
 * - 完整 3D 球体内均匀分布的 26 个超星系团枢纽（非扁平 2D 盘）
 * - 显式 3D 宇宙巨洞（Cosmic Voids）排斥区，形成鲜明的空洞 vs 宇宙长城对比
 * - 暗物质纤维（紫蓝/靛紫）、温热星系际气体（WHIM 青/品红/金）、放大可解析多光谱河外星系
 */
/**
 * 辅助：创建极细天体测量视界环（用于标注宇宙事件视界 ~16.5 Gly 与粒子视界/CMB 46.5 Gly）
 */
function createCosmologicalHorizonRing(radius, colorHex, opacity = 0.16, tiltX = 0, tiltZ = 0, segments = 128) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const line = new THREE.Line(geo, mat);
  line.rotation.set(tiltX, 0, tiltZ);
  return line;
}

/**
 * 辅助：宇宙学猜想层——永恒暴胀（Eternal Inflation）视界外多重宇宙泡微弱回声
 * 位于可观测宇宙 CMB 球壳之外，极低透明度菲涅尔边缘，仅作理论假说意象，不喧宾夺主
 */
function createInflationBubbleEcho(center, radius, colorHex = 0x6a78d8, peakAlpha = 0.068) {
  const geo = new THREE.SphereGeometry(radius, 36, 24);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uPeakAlpha: { value: peakAlpha },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPeakAlpha;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(normalize(vWorldNormal), viewDir));
        float rim = pow(1.0 - ndv, 3.8);
        float alpha = rim * uPeakAlpha;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * (0.7 + rim * 0.6), alpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(center[0], center[1], center[2]);
  return mesh;
}

export function buildObservableUniverse(field, random, pixelRatio = 1.5, helpers = {}) {
  const { fieldCurve, fieldLines, fieldHalo, starPoints } = helpers;
  // 尺度标定：R_cmb = 178 对应可观测半径 46.5 Gly (直径 930 亿光年)
  const R_WEB = 152;
  const R_REION = 170;
  const R_CMB = 178;

  // 1. 定义 14 个显式 3D 宇宙巨洞（含真实观测的牧夫座巨洞 Boötes Void 与波江座超空洞/CMB冷斑），
  //    贯穿整个可观测宇宙球体，排斥星系至洞壁形成真实泡沫状三维宇宙网
  const voids = [
    { c: new THREE.Vector3(32, 24, 24), r: 24 },      // 牧夫座巨洞 Boötes Void (z≈0.052)
    { c: new THREE.Vector3(-86, -74, -56), r: 42 },   // 波江座超空洞 (对应 CMB 冷斑方向)
    { c: new THREE.Vector3(-56, -34, 48), r: 34 },
    { c: new THREE.Vector3(44, -52, -48), r: 36 },
    { c: new THREE.Vector3(-52, 52, -48), r: 35 },
    { c: new THREE.Vector3(4, 78, 28), r: 32 },
    { c: new THREE.Vector3(16, -82, 20), r: 32 },
    { c: new THREE.Vector3(-20, -12, -88), r: 35 },
    { c: new THREE.Vector3(98, -14, 54), r: 34 },
    { c: new THREE.Vector3(-104, 22, -16), r: 36 },
    { c: new THREE.Vector3(24, 18, 108), r: 34 },
    { c: new THREE.Vector3(-34, 106, -32), r: 34 },
    { c: new THREE.Vector3(82, -76, -18), r: 33 },
    { c: new THREE.Vector3(-18, -98, 66), r: 32 },
  ];

  const pushOutOfVoids = (v, maxR = R_WEB) => {
    for (const vd of voids) {
      const dx = v.x - vd.c.x, dy = v.y - vd.c.y, dz = v.z - vd.c.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < vd.r) {
        const push = (vd.r + 2.6) / Math.max(0.01, d);
        v.set(vd.c.x + dx * push, vd.c.y + dy * push, vd.c.z + dz * push);
      }
    }
    const len = v.length();
    if (len > maxR) v.multiplyScalar(maxR / len);
    return v;
  };

  // 2. 全可观测球体 4 层黄金螺旋均匀分布 68 个立体超星系团枢纽（彻底覆盖全宇宙而非局部斑块）
  const nodes = [new THREE.Vector3(0, 0, 0)]; // 中心：本地超星系团 / 拉尼亚凯亚 (z ≈ 0)
  const totalNodes = 68;
  for (let i = 1; i < totalNodes; i++) {
    const u = (i + 0.5) / totalNodes;
    const phi = Math.acos(1 - 2 * u);
    const theta = i * 2.39996323;
    const band = i % 4;
    const shellFrac = band === 0 ? 0.28 : band === 1 ? 0.52 : band === 2 ? 0.76 : 0.95;
    const shellR = shellFrac * R_WEB * (0.88 + random() * 0.14);
    const v = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta) * shellR,
      Math.cos(phi) * shellR,
      Math.sin(phi) * Math.sin(theta) * shellR
    );
    pushOutOfVoids(v, R_WEB);
    nodes.push(v);
  }

  // 3. 按三维邻近拓扑连接全宇宙暗物质纤维骨架（每节点连 3 个最近邻，形成连绵 3D 泡沫海绵网）
  const edgeSet = new Set();
  const filaments = [];
  for (let i = 0; i < nodes.length; i++) {
    const dists = [];
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      dists.push({ j, d: nodes[i].distanceTo(nodes[j]) });
    }
    dists.sort((a, b) => a.d - b.d);
    const degree = i === 0 ? 6 : 3;
    for (let k = 0; k < degree; k++) {
      const j = dists[k].j;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (edgeSet.has(key) || dists[k].d > R_WEB * 0.72) continue;
      edgeSet.add(key);
      const a = nodes[i], b = nodes[j];
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      mid.x += (random() - 0.5) * 22;
      mid.y += (random() - 0.5) * 22;
      mid.z += (random() - 0.5) * 22;
      pushOutOfVoids(mid, R_WEB);
      filaments.push({
        anchors: [a.toArray(), mid.toArray(), b.toArray()],
        width: i === 0 || j === 0 ? 7.6 : 4.6 + random() * 3.0,
        greatWall: false,
      });
    }
  }

  // 3b. 真实观测到的宇宙长城（Great Walls）按共动距离由近及远分布
  const greatWalls = [
    // 斯隆长城 (Sloan Great Wall, z≈0.073, ~1.0 Gly)
    { anchors: [[-62, 24, 16], [-42, 14, 34], [-16, -6, 48], [14, -16, 42]], width: 8.4, greatWall: true },
    // BOSS 宇宙长城 (BOSS Great Wall, z≈0.47, ~5.8 Gly)
    { anchors: [[38, 62, -48], [74, 54, -44], [96, 32, -26]], width: 9.2, greatWall: true },
    // 武仙-北冕座长城 (Hercules-Corona Borealis Great Wall, ~10 Gly, z ≈ 1.6-2.1)
    { anchors: [[42, 102, -88], [92, 68, -56], [126, 22, -16], [116, -24, 34]], width: 10.5, greatWall: true },
    // 南极长城 (South Pole Wall)
    { anchors: [[-36, -86, 62], [28, -94, 46], [84, -78, 12]], width: 8.4, greatWall: true },
  ];
  for (const gw of greatWalls) filaments.push(gw);

  // 4. 分层生成：暗物质丝状骨架（深靛紫/幽蓝） + WHIM 温热星系际介质 + 8D 连续观测形态河外星系群
  const dmPoints = [];
  const galaxyEntries = [];
  const dmPalette = ['#3d4da2', '#5b52ba', '#4474be', '#6e58b4', '#38689e'];
  const gasPalette = ['#8f5ad4', '#4ea8d8', '#d88c6a', '#6b7ce0', '#58c8cc'];
  const galaxyPalette = ['#9cc8ff', '#ffe2b8', '#b8d6ff', '#f0c898', '#c4dcf8', '#e8c49a', '#8ebeff'];
  const highZPalette = ['#ffbe78', '#ff9d66', '#ffd296', '#e8885c', '#c8a8ff'];

  const tmp = new THREE.Vector3();
  const scatter = () => random() + random() + random() - 1.5;

  for (const fil of filaments) {
    const curve = fieldCurve(fil.anchors);
    const isGW = fil.greatWall;
    const dmCount = isGW ? 280 : 125;
    for (let i = 0; i < dmCount; i++) {
      const t = random();
      curve.getPointAt(t, tmp);
      const taper = 0.46 + Math.sin(t * Math.PI) * 0.54;
      const spread = fil.width * taper;
      const isGas = random() < (isGW ? 0.36 : 0.28);
      tmp.x += scatter() * spread * (isGas ? 1.5 : 1.0);
      tmp.y += scatter() * spread * (isGas ? 1.5 : 1.0);
      tmp.z += scatter() * spread * (isGas ? 1.5 : 1.0);
      pushOutOfVoids(tmp, R_WEB);
      dmPoints.push({
        x: tmp.x, y: tmp.y, z: tmp.z,
        size: isGas ? (isGW ? 7.8 : 6.2) + random() * 6.4 : 0.72 + random() ** 2 * 1.85,
        opacity: isGas ? (isGW ? 0.088 : 0.056) : 0.34 + random() * 0.38,
        color: isGas
          ? gasPalette[Math.floor(random() * gasPalette.length)]
          : dmPalette[Math.floor(random() * dmPalette.length)],
      });
    }

    // 沿纤维分布的可解析河外星系（随径向共动距离自动过渡到高红移星暴/并合形态）
    const galCount = isGW ? 46 : 16;
    for (let g = 0; g < galCount; g++) {
      const t = random();
      curve.getPointAt(t, tmp);
      const spread = fil.width * 0.92;
      tmp.x += scatter() * spread;
      tmp.y += scatter() * spread;
      tmp.z += scatter() * spread;
      pushOutOfVoids(tmp, R_WEB);
      const rFrac = tmp.length() / R_WEB;
      const roll = random();
      // 形态-红移演化：近邻多规则旋涡/棒旋，高红移外层增加不规则(6)与潮汐并合(7)比例
      const type = rFrac > 0.75
        ? (roll < 0.22 ? 6 : roll < 0.40 ? 7 : roll < 0.62 ? 4 : roll < 0.78 ? 0 : roll < 0.90 ? 1 : 2)
        : (roll < 0.24 ? 0 : roll < 0.44 ? 1 : roll < 0.62 ? 4 : roll < 0.74 ? 3 : roll < 0.84 ? 2 : roll < 0.90 ? 6 : roll < 0.95 ? 5 : 7);
      galaxyEntries.push({
        x: tmp.x, y: tmp.y, z: tmp.z,
        size: (isGW ? 0.92 : 0.72) + random() ** 1.65 * 1.85,
        opacity: 0.62 + random() * 0.34,
        color: type === 2 ? '#ffe0b0' : galaxyPalette[Math.floor(random() * galaxyPalette.length)],
        angle: random() * Math.PI * 2,
        tilt: 0.26 + random() * 0.74,
        type,
      });
    }
  }

  // 5. 全宇宙 68 个超星系团枢纽（核心 cD 巨椭圆 + 活动星系核/类星体）
  const quasarPoints = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const major = i < 14;
    const clusterGalCount = major ? 24 : 10;
    for (let k = 0; k < clusterGalCount; k++) {
      const r = major ? 12.5 : 8.2;
      const gx = n.x + scatter() * r;
      const gy = n.y + scatter() * r;
      const gz = n.z + scatter() * r;
      const roll = random();
      const type = roll < 0.52 ? 2
        : roll < 0.68 ? 3
          : roll < 0.78 ? 7
            : roll < 0.90 ? 1 : 0;
      galaxyEntries.push({
        x: gx, y: gy, z: gz,
        size: (major ? 0.96 : 0.76) + random() ** 1.8 * 1.55,
        opacity: 0.68 + random() * 0.28,
        color: type === 2 ? '#ffe0ae' : galaxyPalette[Math.floor(random() * galaxyPalette.length)],
        angle: random() * Math.PI * 2,
        tilt: 0.42 + random() * 0.58,
        type,
      });
    }
    if (major) {
      fieldHalo(field, n.toArray(), i % 2 === 0 ? '#ffd8a4' : '#9eb8ff', i === 0 ? 58 : 38, i === 0 ? 48 : 32, i === 0 ? 0.28 : 0.16);
      quasarPoints.push({
        x: n.x + (random() - 0.5) * 7,
        y: n.y + (random() - 0.5) * 7,
        z: n.z + (random() - 0.5) * 7,
        size: 3.2 + random() * 1.6,
        opacity: 0.92,
        color: i % 3 === 0 ? '#9ef4ff' : '#dceeff',
      });
    }
  }

  // 6. 高红移壳层：宇宙正午类星体峰 + 再电离与宇宙黎明 (Epoch of Reionization & Cosmic Dawn, z ≈ 6–11, r = 148..170)
  const eorPoints = [];
  const protoCount = 420;
  for (let i = 0; i < protoCount; i++) {
    const u = random() * 2 - 1;
    const phi = Math.acos(u);
    const theta = random() * Math.PI * 2;
    const r = R_WEB + (R_REION - R_WEB) * (0.08 + random() * 0.90);
    const px = Math.sin(phi) * Math.cos(theta) * r;
    const py = Math.cos(phi) * r;
    const pz = Math.sin(phi) * Math.sin(theta) * r;
    // JWST 观测到的高红移致密原星系（团块状不规则/并合，强 K-改正偏暖橙红）
    galaxyEntries.push({
      x: px, y: py, z: pz,
      size: 0.58 + random() ** 1.7 * 1.15,
      opacity: 0.52 + random() * 0.32,
      color: highZPalette[Math.floor(random() * highZPalette.length)],
      angle: random() * Math.PI * 2,
      tilt: 0.45 + random() * 0.55,
      type: random() < 0.62 ? 6 : 7,
      redshift: 0.78 + random() * 0.22,
    });
  }
  // 高红移极亮类星体 (z ≈ 2–7) + 再电离期电离氢 H II 气泡微光
  for (let i = 0; i < 165; i++) {
    const u = random() * 2 - 1;
    const phi = Math.acos(u);
    const theta = random() * Math.PI * 2;
    const r = R_WEB * 0.88 + random() * (R_REION - R_WEB * 0.88);
    quasarPoints.push({
      x: Math.sin(phi) * Math.cos(theta) * r,
      y: Math.cos(phi) * r,
      z: Math.sin(phi) * Math.sin(theta) * r,
      size: 1.9 + random() * 1.6,
      opacity: 0.72 + random() * 0.24,
      color: random() < 0.55 ? '#8feaff' : '#ffcf94',
    });
  }
  for (let i = 0; i < 240; i++) {
    const u = random() * 2 - 1;
    const phi = Math.acos(u);
    const theta = random() * Math.PI * 2;
    const r = R_REION - 6 + random() * 10;
    eorPoints.push({
      x: Math.sin(phi) * Math.cos(theta) * r,
      y: Math.cos(phi) * r,
      z: Math.sin(phi) * Math.sin(theta) * r,
      size: 11.0 + random() * 12.0,
      opacity: 0.042 + random() * 0.032,
      color: i % 2 === 0 ? '#4088a8' : '#7a58b8',
    });
  }

  // 7. 暗物质三维神经脊线 + 暗物质/热气体 + 再电离辉光 + 类星体 + 全宇宙可解析河外星系群
  const spineLines = filaments.slice(0, 48).map(({ anchors }) =>
    fieldCurve(anchors).getPoints(28).map(p => p.toArray())
  );
  field.add(fieldLines(spineLines, '#7c94e8', 0.12));
  field.add(starPoints(dmPoints, 2.45, 0.88, pixelRatio));
  field.add(starPoints(eorPoints, 2.8, 0.75, pixelRatio));
  field.add(starPoints(quasarPoints, 3.4, 0.94, pixelRatio));
  field.add(createResolvedGalaxies(galaxyEntries, pixelRatio, 5.4, 0.95));

  // 本地超星系团引力曲率势阱
  field.add(createSpacetimeCurvatureWell([0, 0, 0], 34, 0x527aa6, 13, 0.055));

  // 8. 宇宙学视界标尺环（观测 + ΛCDM 物理预言）
  // 8a. 宇宙事件视界 (~16.5 Gly, r ≈ 64)：受暗能量 Λ 加速膨胀限制，今日发出的光永不可达之界
  field.add(createCosmologicalHorizonRing(64, 0x58c4e8, 0.16, 0.12, -0.08));
  field.add(createCosmologicalHorizonRing(64, 0x58c4e8, 0.09, Math.PI * 0.5, 0.18));
  // 8b. 粒子视界 / CMB 退耦面 (46.5 Gly, r = 178)
  field.add(createCosmologicalHorizonRing(R_CMB, 0x8fb8ff, 0.20, 0.08, 0.04));
  field.add(createCosmologicalHorizonRing(R_CMB, 0xd8b482, 0.11, Math.PI * 0.5, -0.14));

  // 9. 全天球 Planck CMB 退耦面球壳 (r = 178, z ≈ 1100)
  attachCMBShell(field, random, R_CMB);

  // 10. 宇宙学猜想层：永恒暴胀 (Eternal Inflation) 视界外多重宇宙泡微弱回声（克制低透明，位于可观测视界之外）
  field.add(
    createInflationBubbleEcho([-240, 145, -110], 112, 0x6c7ee6, 0.072),
    createInflationBubbleEcho([268, -118, -145], 126, 0x56a8d8, 0.062),
    createInflationBubbleEcho([190, 185, 165], 96, 0x8b68cc, 0.055),
    createInflationBubbleEcho([-215, -172, 140], 104, 0x4c94b8, 0.052),
  );

  return createFlowTracers(field, filaments.slice(0, 22), random, { color: 0xbcd4ff, perCurve: 5, speed: 0.042, size: 2.3, opacity: 0.22 });
}

/** 01 巨引源 & 02 拉尼亚凯亚：沿引力纤维曲线流动的细腻示踪粒子流 */
export function createFlowTracers(
  field,
  paths,
  random,
  { color = 0xf2ddb8, perCurve = 16, speed = 0.11, size = 3.8, opacity = 0.42 } = {}
) {
  const curves = paths.map(({ anchors, width = 8, height = 0.7 }) => ({
    curve: new THREE.CatmullRomCurve3(anchors.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
    spread: width * 0.28,
    height,
  }));

  const count = curves.length * perCurve;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const offsets = new Float32Array(count * 3);

  const gauss = () => (random() + random() + random() - 1.5) * 0.85;

  for (let i = 0; i < count; i++) {
    const spec = curves[i % curves.length];
    phases[i] = random();
    speeds[i] = speed * (0.72 + random() * 0.56);
    sizes[i] = size * (0.48 + random() ** 1.6 * 0.92);
    alphas[i] = 0.55 + random() * 0.45;
    offsets[i * 3] = gauss() * spec.spread;
    offsets[i * 3 + 1] = gauss() * spec.spread * spec.height;
    offsets[i * 3 + 2] = gauss() * spec.spread;
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const phaseAttr = new THREE.BufferAttribute(phases, 1);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aPhase', phaseAttr);
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

  const pixelRatio = field.userData?.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float edgeFade = smoothstep(0.0, 0.16, aPhase) * smoothstep(1.0, 0.80, aPhase);
        vAlpha = aAlpha * edgeFade;
        float pt = aSize * uPixelRatio * 150.0 / max(45.0, -mvPosition.z);
        gl_PointSize = clamp(pt, 1.2, 11.0 * uPixelRatio);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 26.0);
        float halo = exp(-r2 * 7.5) * 0.42;
        float intensity = (core + halo) * vAlpha * uOpacity;
        vec3 col = mix(uColor, vec3(1.0), core * 0.32);
        gl_FragColor = vec4(col, intensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  field.add(points);

  const tmp = new THREE.Vector3();
  const writePositions = () => {
    for (let i = 0; i < count; i++) {
      const p = phases[i];
      const spec = curves[i % curves.length];
      spec.curve.getPointAt(p, tmp);
      const taper = 0.45 + Math.sin(p * Math.PI) * 0.55;
      positions[i * 3] = tmp.x + offsets[i * 3] * taper;
      positions[i * 3 + 1] = tmp.y + offsets[i * 3 + 1] * taper;
      positions[i * 3 + 2] = tmp.z + offsets[i * 3 + 2] * taper;
    }
    posAttr.needsUpdate = true;
    phaseAttr.needsUpdate = true;
  };
  writePositions();

  return function updateTracers(dt) {
    for (let i = 0; i < count; i++) {
      phases[i] = (phases[i] + dt * speeds[i]) % 1.0;
    }
    writePositions();
  };
}

/**
 * 宏大深空天幕：多层视差星海（3600 颗真实黑体色温微星 + 亮星十字衍射芒）+ 柔和深空星云帷幕
 */
export function createCosmicGrandeurVeil(random, pixelRatio = 1.5, intensity = 1.0) {
  const group = new THREE.Group();

  // 1. 深空分形星云天球帷幕（深靛蓝 / 幽青 / 微琥珀宇宙尘埃背景，绝不遮挡前景结构）
  const veilMat = new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uIntensity;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), u.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), u.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }
      float fbm(vec3 p) {
        return noise(p) * 0.54 + noise(p * 2.15) * 0.28 + noise(p * 4.5) * 0.18;
      }
      void main() {
        vec3 d = normalize(vDir);
        float n1 = fbm(d * 2.2 + vec3(1.4, -0.8, 2.1));
        float n2 = fbm(d * 3.8 - vec3(2.3, 1.7, -0.9));
        float band = exp(-pow((d.y * 0.78 - d.x * 0.36 + d.z * 0.22) * 2.6, 2.0));
        vec3 deepBlue = vec3(0.012, 0.032, 0.075) * smoothstep(0.42, 0.82, n1);
        vec3 cyanVeil = vec3(0.016, 0.056, 0.088) * smoothstep(0.48, 0.88, n2) * (0.45 + 0.55 * band);
        vec3 warmDust = vec3(0.065, 0.042, 0.026) * smoothstep(0.56, 0.90, n1 * n2 * 1.8) * band;
        vec3 col = (deepBlue + cyanVeil + warmDust) * uIntensity;
        gl_FragColor = vec4(col, 0.72);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 22), veilMat);
  dome.renderOrder = -10;
  group.add(dome);

  // 2. 2200 颗多层深度真实光谱微星（陡峭星等幂律 + 亮星微弱十字星芒，消除满屏雪花）
  const count = 2200;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const palette = [
    new THREE.Color('#9ec4ff'),
    new THREE.Color('#cadfff'),
    new THREE.Color('#f4f7ff'),
    new THREE.Color('#ffe5be'),
    new THREE.Color('#ffb884'),
  ];

  for (let i = 0; i < count; i++) {
    const r = 235 + random() * 265;
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = palette[Math.min(palette.length - 1, Math.floor(Math.pow(random(), 0.9) * palette.length))];
    const bright = random() > 0.94 ? 0.96 : 0.18 + Math.pow(random(), 2.2) * 0.42;
    colors[i * 3] = c.r * bright;
    colors[i * 3 + 1] = c.g * bright;
    colors[i * 3 + 2] = c.b * bright;
    sizes[i] = random() > 0.965 ? (2.6 + random() * 1.9) : (0.45 + Math.pow(random(), 3.2) * 1.35);
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      varying float vBright;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        vBright = step(2.6, aSize);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(80.0, -mv.z)), 0.9, 9.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vBright;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 24.0);
        float spike = vBright * (exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 5.0)) * 0.45;
        gl_FragColor = vec4(vColor, clamp(core + spike, 0.0, 1.0));
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const starField = new THREE.Points(starGeo, starMat);
  starField.renderOrder = -9;
  group.add(starField);
  return group;
}
