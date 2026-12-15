import * as THREE from 'three';

/**
 * 太阳系 360° 深空全景穹顶（真实 60.2° 银道面 + Great Rift 暗尘埃带 + 5 处标志性深空星云 + 银道调制星场）。
 * 100% 程序化 GLSL 实现，零外部贴图依赖，分块 Web 与离线单文件版均原生生效。
 */
// An unlit sky has no light-count or fog variants. Use a single program for
// the linear solar composer and sRGB orbit canvas, including chase mode.
// Keep the output decision on the material so the solar preview clone inherits it.
class DeepSkyMaterial extends THREE.RawShaderMaterial {
  onBeforeRender(renderer) {
    this.uniforms.uCanvas.value = renderer.getRenderTarget() === null;
  }
}

export function createSolarDeepBackdrop({ radius = 3800 } = {}) {
  const group = new THREE.Group();
  group.name = 'solar-deep-backdrop';

  const uniforms = {
    uCanvas: { value: false },
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
    uQuality: { value: 2.0 }, // 2: high, 1: balanced, 0: eco
    uDetailBlend: { value: 1.0 }, // 完整星云/河外星系分阶段平滑淡入权重（0..1）
  };

  const vertexShader = /* glsl */ `
    precision highp float;
    attribute vec3 position;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    varying vec3 vWorldDir;
    void main() {
      vWorldDir = normalize(position);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;
    precision highp int;
    #include <colorspace_pars_fragment>
    #include <tonemapping_pars_fragment>
    uniform bool uCanvas;

    varying vec3 vWorldDir;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uQuality;
    uniform float uDetailBlend;

    // --- 3D Hash & Value Noise ---
    float hash31(vec3 p) {
      p = fract(p * vec3(443.8975, 397.2973, 491.1871));
      p += dot(p, p.yxz + 19.19);
      return fract((p.x + p.y) * p.z);
    }

    vec3 hash33(vec3 p) {
      p = vec3(
        dot(p, vec3(127.1, 311.7, 74.7)),
        dot(p, vec3(269.5, 183.3, 246.1)),
        dot(p, vec3(113.5, 271.9, 124.6))
      );
      return fract(sin(p) * 43758.5453123);
    }

    float noise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      vec3 u = f * f * (3.0 - 2.0 * f);

      float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

      float nx00 = mix(n000, n100, u.x);
      float nx10 = mix(n010, n110, u.x);
      float nx01 = mix(n001, n101, u.x);
      float nx11 = mix(n011, n111, u.x);

      float nxy0 = mix(nx00, nx10, u.y);
      float nxy1 = mix(nx01, nx11, u.y);
      return mix(nxy0, nxy1, u.z);
    }

    float fbm(vec3 p, int octaves) {
      float sum = 0.0;
      float amp = 0.5;
      float freq = 1.0;
      for (int i = 0; i < 5; i++) {
        if (i >= octaves) break;
        sum += amp * noise3(p * freq);
        freq *= 2.07;
        amp *= 0.5;
      }
      return sum;
    }

    // 丝状激波噪声（用于超新星面纱与星云纤维）
    float ridgeFbm(vec3 p, int octaves) {
      float sum = 0.0;
      float amp = 0.55;
      float freq = 1.0;
      for (int i = 0; i < 4; i++) {
        if (i >= octaves) break;
        float n = 1.0 - abs(noise3(p * freq) * 2.0 - 1.0);
        sum += amp * n * n;
        freq *= 2.15;
        amp *= 0.5;
      }
      return sum;
    }

    // 旋转矩阵：将黄道坐标系方向转换到倾角 60.2° 的真实银道坐标系
    vec3 toGalacticFrame(vec3 d) {
      // 1) 绕 Y 轴偏转，让银心与银道带斜穿太阳系默认全景视野
      float yaw = -0.58;
      float cy = cos(yaw), sy = sin(yaw);
      vec3 d1 = vec3(d.x * cy - d.z * sy, d.y, d.x * sy + d.z * cy);
      // 2) 绕 X 轴倾斜 60.2° (1.0507 rad)
      float inc = 1.0507;
      float cx = cos(inc), sx = sin(inc);
      return vec3(d1.x, d1.y * cx - d1.z * sx, d1.y * sx + d1.z * cx);
    }

    // 3D 单元格亚像素抗锯齿恒星层
    vec3 starLayer(vec3 dir, float scale, float densityThreshold, float sizeScale, float bandBoost) {
      vec3 p = dir * scale;
      vec3 id = floor(p);
      vec3 f = fract(p) - 0.5;
      vec3 rnd = hash33(id);
      if (rnd.x < densityThreshold) return vec3(0.0);

      vec3 offset = (rnd - 0.5) * 0.65;
      float dist = length(f - offset);
      float core = 1.0 - smoothstep(0.0, 0.085 * sizeScale, dist);
      float halo = exp(-dist * (18.0 / max(0.35, sizeScale))) * 0.32;
      float lum = (core + halo) * (0.45 + 0.55 * rnd.y) * bandBoost;

      // 多光谱色温：蓝白 O/B -> 纯白 A/F -> 暖金 G/K -> 琥珀 M
      vec3 starCol = mix(vec3(0.68, 0.84, 1.0), vec3(1.0, 0.98, 0.94), smoothstep(0.0, 0.55, rnd.z));
      starCol = mix(starCol, vec3(1.0, 0.76, 0.48), smoothstep(0.68, 1.0, rnd.z));

      // 最亮的前 ~2% 恒星叠加极细微 JWST 风格 6 芒光学衍射芒
      if (sizeScale > 1.0 && rnd.y > 0.86) {
        vec2 dp = (f - offset).xy;
        float s0 = exp(-abs(dp.y) * 95.0) * exp(-abs(dp.x) * 14.0);
        float s1 = exp(-abs(dp.x * 0.866 + dp.y * 0.5) * 95.0) * exp(-abs(dp.x * 0.5 - dp.y * 0.866) * 14.0);
        float s2 = exp(-abs(dp.x * 0.866 - dp.y * 0.5) * 95.0) * exp(-abs(dp.x * 0.5 + dp.y * 0.866) * 14.0);
        lum += (s0 + s1 + s2) * 0.24 * bandBoost;
      }
      return starCol * lum;
    }

    // 真实深空河外星系（M31 仙女座 / 大、小麦哲伦云）程序化天文摄影渲染
    vec3 evalDeepGalaxy(vec3 dir, vec3 centerDir, vec3 upRef, float angRadius, float tilt, vec3 coreCol, vec3 armCol, float isIrregular) {
      vec3 c = normalize(centerDir);
      float cosA = dot(dir, c);
      float minCos = cos(angRadius);
      if (cosA < minCos) return vec3(0.0);

      vec3 right = normalize(cross(upRef, c));
      vec3 up = cross(c, right);
      vec2 p = vec2(dot(dir, right), dot(dir, up)) / sin(angRadius);
      p.y /= max(0.20, tilt);
      float r = length(p);
      if (r > 1.0) return vec3(0.0);

      float bulge = exp(-r * r * 16.0);
      float disk = exp(-r * 3.2) * (1.0 - smoothstep(0.65, 1.0, r));
      float n = fbm(dir * 26.0 + c * 7.0, 3);
      if (isIrregular > 0.5) {
        float fragments = noise3(dir * 104.0 + c);
        float bar = exp(-abs(p.y + .24 * p.x - .18 * n) * 6.0) * exp(-p.x * p.x * 3.2);
        float knots = smoothstep(.46, .75, .66 * n + .34 * fragments);
        float veil = (1.0 - smoothstep(.58, 1., r)) * (.34 + .66 * n);
        return (mix(armCol, coreCol, bar) * (disk * .43 + bar * .42)
          + armCol * knots * (.18 + .54 * fragments)) * veil;
      }
      float theta = atan(p.y, p.x);
      float phase = 2.0 * theta - log(r + 0.07) * 5.4 + (n - .5) * 1.8;
      float spiral = 0.5 + 0.5 * cos(phase);
      float arms = pow(spiral, 1.8) * (0.55 + 0.45 * n) * smoothstep(0.08, 0.35, r);
      vec3 col = mix(armCol, coreCol, clamp(bulge * 1.15 + (1.0 - r) * 0.22, 0.0, 1.0));
      // Offset absorbing lanes from the luminous arms. The near side of an
      // inclined disk can silhouette the bulge without a black outline.
      float lane = smoothstep(.38, .98, cos(phase - .82)) * smoothstep(.1, .35, r);
      float dust = lane * (.42 + .65 * n) * (1.0 - smoothstep(.48, .94, r));
      dust += .48 * exp(-abs(p.y + .14 - .19 * n) * 16.) * disk * (1.0 - tilt);
      col *= exp(-dust * vec3(.70, 1.0, 1.34));
      return col * (bulge * .92 + disk * (.31 + arms * 1.28));
    }

    // 单一深空星云评估
    vec3 evalNebula(
      vec3 dir,
      vec3 centerDir,
      float angRadius,
      vec3 coreColor,
      vec3 outerColor,
      vec3 noiseOffset,
      float filamentMode,
      int octaves
    ) {
      float cosA = dot(dir, normalize(centerDir));
      float minCos = cos(angRadius);
      if (cosA < minCos) return vec3(0.0);

      float radial = clamp((cosA - minCos) / (1.0 - minCos), 0.0, 1.0);
      float mask = pow(radial, 1.55);

      vec3 samplePos = dir * 11.5 + noiseOffset;
      float n1 = fbm(samplePos, octaves);
      float n2 = filamentMode > 0.5
        ? ridgeFbm(samplePos * 1.45 + vec3(2.3, -1.7, 0.9), octaves)
        : fbm(samplePos * 2.1 + vec3(n1 * 1.35), octaves);

      float structure = filamentMode > 0.5
        ? smoothstep(0.36, 0.92, n2) * (0.55 + 0.45 * n1)
        : smoothstep(0.26, 0.82, n1 * 0.55 + n2 * 0.45);

      // 内部电离暗丝遮蔽，增强体积层次
      float darkDust = smoothstep(0.42, 0.78, fbm(samplePos * 1.85 + vec3(5.1), octaves > 2 ? octaves - 1 : 2));
      // Shock fronts are thin interrupted arcs, emission clouds have
      // illuminated boundaries beside a denser foreground dust lane.
      float density = mask * structure;
      vec3 col = mix(outerColor, coreColor, smoothstep(0.25, 0.92, radial * 0.65 + n2 * 0.35));
      if (filamentMode > .5) {
        vec3 axis = normalize(cross(normalize(centerDir), vec3(.18, 1., -.2)));
        float flank = dot(dir, axis) / sin(angRadius);
        float segment = smoothstep(.24, .68, abs(flank) + .44 * (n1 - .5));
        float front = radial - .44 - .59 * (n1 - .5) - .075 * n2;
        float outer = exp(-abs(front) * 47.) * smoothstep(.15, .61, n2);
        float inner = exp(-abs(front - .11 + .18 * darkDust) * 62.);
        float threads = (outer + .53 * inner * n2) * segment;
        density = .26 * density + threads;
        col = mix(outerColor, coreColor, smoothstep(-.02, .07, front + .08 * (n2 - .5)));
      }
      vec3 extinction = exp(-darkDust * vec3(.74, 1.03, 1.34));
      return col * density * extinction;
    }

    void main() {
      vec3 dir = normalize(vWorldDir);
      vec3 gDir = toGalacticFrame(dir);
      int oct = uQuality > 1.5 ? 4 : (uQuality > 0.5 ? 3 : 2);
      int detailOct = oct > 2 ? oct - 1 : 2;

      // Procedural sky in linear light, shared by the chart and orbit.
      vec3 col = vec3(0.0018, 0.0028, 0.0068);

      // 2. 60.2° 银道面与银心核球
      float galLat = gDir.y; // sin(b)
      float galLon = atan(gDir.z, gDir.x); // 银心在 lon = 0 (+X)
      float coreAlign = max(0.0, gDir.x);
      float bandWidth = mix(0.115, 0.22, pow(coreAlign, 1.8));
      float bandProfile = exp(-(galLat * galLat) / (2.0 * bandWidth * bandWidth));

      // 银心椭球核球
      float bulge = exp(-dot(vec2(gDir.y * 2.35, gDir.z * 1.35), vec2(gDir.y * 2.35, gDir.z * 1.35)) * 7.5) * smoothstep(-0.2, 0.85, gDir.x);

      // 银盘星云云絮与暗尘埃裂谷 (Great Rift)
      vec3 galCoord = gDir * vec3(4.2, 16.0, 4.2);
      #ifdef SOLAR_PREVIEW
      // Same sky coordinates and first octave during initial program linking.
      float cloudFbm = noise3(galCoord + vec3(1.7, 0.3, -2.1));
      float fineCloud = noise3(galCoord * 2.3 + vec3(cloudFbm * 1.6));
      float riftNoise = noise3(gDir * vec3(5.8, 22.0, 5.8) + vec3(0.0, 3.4, 1.2));
      #else
      float cloudFbm = fbm(galCoord + vec3(1.7, 0.3, -2.1), oct);
      float fineCloud = fbm(galCoord * 2.3 + vec3(cloudFbm * 1.6), detailOct);
      float riftNoise = fbm(gDir * vec3(5.8, 22.0, 5.8) + vec3(0.0, 3.4, 1.2), oct);
      #endif
      float ridgeLat = galLat + .065 * (cloudFbm - .5) + .028 * (fineCloud - .5);
      float riftBand = exp(-(ridgeLat * ridgeLat) / (2.0 * 0.042 * 0.042));
      float darkRift = smoothstep(0.40, 0.72, riftNoise) * riftBand;

      vec3 outerArmCol = vec3(0.14, 0.22, 0.42);
      vec3 midDiskCol = vec3(0.32, 0.40, 0.58);
      vec3 bulgeCol = vec3(0.86, 0.66, 0.44);

      vec3 milkyWay = mix(outerArmCol, midDiskCol, smoothstep(0.32, 0.76, cloudFbm * 0.6 + fineCloud * 0.4));
      milkyWay = mix(milkyWay, bulgeCol, clamp(bulge * 1.15, 0.0, 1.0));

      float mwMask = bandProfile * (0.42 + 0.58 * cloudFbm) + bulge * 0.85;
      mwMask *= (1.0 - 0.78 * darkRift);
      col += milkyWay * mwMask * 0.25 * uIntensity;

      // 银盘局部粉蓝 H-II 恒星形成区微光
      float hii = smoothstep(0.62, 0.85, fineCloud) * bandProfile * (1.0 - darkRift);
      col += vec3(0.46, 0.20, 0.36) * hii * 0.14 * uIntensity;

      #ifndef SOLAR_PREVIEW
      float detailFade = clamp(uDetailBlend, 0.0, 1.0);
      vec3 deepDetail = vec3(0.0);
      // 3. 五处标志性深空星云（克制不喧宾夺主，分布于全景与特写可见天区）
      // (1) 猎户座 M42 绯红/玫紫发射星云
      deepDetail += evalNebula(
        dir, vec3(-0.46, -0.22, -0.86), 0.28,
        vec3(0.98, 0.45, 0.62), vec3(0.52, 0.12, 0.38),
        vec3(1.2, 4.5, -2.3), 0.0, oct
      ) * 0.28 * uIntensity;

      // (2) 船底座 Carina 暖金/青蓝电离星云
      deepDetail += evalNebula(
        dir, vec3(-0.72, -0.38, -0.58), 0.32,
        vec3(0.96, 0.72, 0.38), vec3(0.18, 0.52, 0.78),
        vec3(-3.7, 1.8, 5.2), 0.0, oct
      ) * 0.26 * uIntensity;

      // (3) 昴宿星团 Pleiades 淡冰蓝反射星云
      deepDetail += evalNebula(
        dir, vec3(-0.28, 0.38, -0.88), 0.24,
        vec3(0.68, 0.88, 1.0), vec3(0.20, 0.42, 0.76),
        vec3(7.1, -2.9, 3.4), 0.0, detailOct
      ) * 0.25 * uIntensity;

      if (uQuality > 0.5) {
        // (4) 天鹅座面纱超新星残骸 Veil Nebula（纤细丝状激波弧）
        deepDetail += evalNebula(
          dir, vec3(0.42, -0.32, -0.85), 0.26,
          vec3(0.46, 0.86, 1.0), vec3(0.88, 0.36, 0.30),
          vec3(-5.4, -6.1, 2.7), 1.0, detailOct
        ) * 0.24 * uIntensity;

        // (5) 鹰状星云 M16 / 创生之柱暖琥珀-青蓝电离柱（银心旁侧）
        deepDetail += evalNebula(
          dir, vec3(0.76, -0.22, 0.61), 0.25,
          vec3(1.0, 0.68, 0.34), vec3(0.24, 0.54, 0.78),
          vec3(2.9, 8.3, -4.1), 0.0, detailOct
        ) * 0.26 * uIntensity;

        // (6) 深空可观测河外星系：仙女座大星系 M31 + 大小麦哲伦云
        deepDetail += evalDeepGalaxy(
          dir, vec3(-0.34, 0.52, 0.78), vec3(0.2, 1.0, 0.1), 0.095, 0.28,
          vec3(1.0, 0.90, 0.74), vec3(0.58, 0.74, 0.98), 0.0
        ) * 0.42 * uIntensity;
        deepDetail += evalDeepGalaxy(
          dir, vec3(0.18, -0.64, -0.74), vec3(0.0, 1.0, 0.2), 0.11, 0.62,
          vec3(0.96, 0.88, 0.78), vec3(0.56, 0.76, 0.98), 1.0
        ) * 0.28 * uIntensity;
        deepDetail += evalDeepGalaxy(
          dir, vec3(0.36, -0.72, -0.58), vec3(0.1, 1.0, 0.0), 0.068, 0.55,
          vec3(0.94, 0.86, 0.76), vec3(0.54, 0.72, 0.94), 1.0
        ) * 0.22 * uIntensity;
      }
      col += deepDetail * detailFade;

      #endif
      // 4. 银道密度调制的多光谱深空星场
      float bandStarBoost = 0.55 + 1.35 * bandProfile * (1.0 - 0.65 * darkRift);
      col += starLayer(dir, 58.0, 0.968, 1.15, bandStarBoost) * (0.75 + 0.25 * uIntensity);
      col += starLayer(dir, 124.0, 0.955, 0.85, bandStarBoost) * 0.55;
      if (uQuality > 0.5) {
        col += starLayer(dir, 235.0, 0.942, 0.68, bandStarBoost) * 0.34;
      }

      // 轻微电影级高光压缩，确保真空背景不发灰
      col = col / (1.0 + col * 0.28);
      gl_FragColor = uCanvas ? sRGBTransferOETF(vec4(ACESFilmicToneMapping(col), 1.0)) : vec4(col, 1.0);
    }
  `;

  const skyGeo = new THREE.SphereGeometry(radius, 56, 40);
  const skyMat = new DeepSkyMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });

  const dome = new THREE.Mesh(skyGeo, skyMat);
  dome.name = 'solar-deep-galaxy-dome';
  dome.renderOrder = -20;
  dome.frustumCulled = false;
  group.add(dome);

  group.userData.update = (time, cameraPosition, qualityMode = 'high', intensityScale = 1.0) => {
    if (cameraPosition) {
      group.position.copy(cameraPosition);
    }
    uniforms.uTime.value = time;
    uniforms.uIntensity.value = intensityScale;
    uniforms.uQuality.value = qualityMode === 'eco' ? 0.0 : qualityMode === 'balanced' ? 1.0 : 2.0;
  };

  return group;
}
