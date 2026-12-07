import * as THREE from 'three';

/**
 * 太阳系 360° 深空全景穹顶（真实 60.2° 银道面 + Great Rift 暗尘埃带 + 5 处标志性深空星云 + 银道调制星场）。
 * 100% 程序化 GLSL 实现，零外部贴图依赖，分块 Web 与离线单文件版均原生生效。
 */
export function createSolarDeepBackdrop({ radius = 3800 } = {}) {
  const group = new THREE.Group();
  group.name = 'solar-deep-backdrop';

  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
    uQuality: { value: 2.0 }, // 2: high, 1: balanced, 0: eco
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldDir;
    void main() {
      vWorldDir = normalize(position);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;

    varying vec3 vWorldDir;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uQuality;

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
      float core = smoothstep(0.085 * sizeScale, 0.0, dist);
      float halo = exp(-dist * (18.0 / max(0.35, sizeScale))) * 0.32;
      float lum = (core + halo) * (0.45 + 0.55 * rnd.y) * bandBoost;

      // 多光谱色温：蓝白 O/B -> 纯白 A/F -> 暖金 G/K -> 琥珀 M
      vec3 starCol = mix(vec3(0.68, 0.82, 1.0), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.55, rnd.z));
      starCol = mix(starCol, vec3(1.0, 0.78, 0.52), smoothstep(0.68, 1.0, rnd.z));
      return starCol * lum;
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
      float darkDust = smoothstep(0.42, 0.78, fbm(samplePos * 1.85 + vec3(5.1), max(2, octaves - 1)));
      float density = mask * structure * (1.0 - 0.42 * darkDust);

      vec3 col = mix(outerColor, coreColor, smoothstep(0.25, 0.92, radial * 0.65 + n2 * 0.35));
      return col * density;
    }

    void main() {
      vec3 dir = normalize(vWorldDir);
      vec3 gDir = toGalacticFrame(dir);
      int oct = uQuality > 1.5 ? 4 : (uQuality > 0.5 ? 3 : 2);

      // 1. 真空深空底色（极克制深蓝黑，保持高对比度）
      vec3 col = vec3(0.0035, 0.0055, 0.0125);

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
      float cloudFbm = fbm(galCoord + vec3(1.7, 0.3, -2.1), oct);
      float fineCloud = fbm(galCoord * 2.3 + vec3(cloudFbm * 1.6), max(2, oct - 1));
      float riftNoise = fbm(gDir * vec3(5.8, 22.0, 5.8) + vec3(0.0, 3.4, 1.2), oct);
      float riftBand = exp(-(galLat * galLat) / (2.0 * 0.042 * 0.042));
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

      // 3. 五处标志性深空星云（克制不喧宾夺主，分布于全景与特写可见天区）
      // (1) 猎户座 M42 绯红/玫紫发射星云
      col += evalNebula(
        dir, vec3(-0.46, -0.22, -0.86), 0.28,
        vec3(0.98, 0.45, 0.62), vec3(0.52, 0.12, 0.38),
        vec3(1.2, 4.5, -2.3), 0.0, oct
      ) * 0.28 * uIntensity;

      // (2) 船底座 Carina 暖金/青蓝电离星云
      col += evalNebula(
        dir, vec3(-0.72, -0.38, -0.58), 0.32,
        vec3(0.96, 0.72, 0.38), vec3(0.18, 0.52, 0.78),
        vec3(-3.7, 1.8, 5.2), 0.0, oct
      ) * 0.26 * uIntensity;

      // (3) 昴宿星团 Pleiades 淡冰蓝反射星云
      col += evalNebula(
        dir, vec3(-0.28, 0.38, -0.88), 0.24,
        vec3(0.68, 0.88, 1.0), vec3(0.20, 0.42, 0.76),
        vec3(7.1, -2.9, 3.4), 0.0, max(2, oct - 1)
      ) * 0.25 * uIntensity;

      if (uQuality > 0.5) {
        // (4) 天鹅座面纱超新星残骸 Veil Nebula（纤细丝状激波弧）
        col += evalNebula(
          dir, vec3(0.42, -0.32, -0.85), 0.26,
          vec3(0.46, 0.86, 1.0), vec3(0.88, 0.36, 0.30),
          vec3(-5.4, -6.1, 2.7), 1.0, max(2, oct - 1)
        ) * 0.24 * uIntensity;

        // (5) 泻湖/三叶琥珀橙发射云团（银心旁侧）
        col += evalNebula(
          dir, vec3(0.76, -0.22, 0.61), 0.25,
          vec3(1.0, 0.62, 0.30), vec3(0.60, 0.20, 0.30),
          vec3(2.9, 8.3, -4.1), 0.0, max(2, oct - 1)
        ) * 0.24 * uIntensity;
      }

      // 4. 银道密度调制的多光谱深空星场
      float bandStarBoost = 0.55 + 1.35 * bandProfile * (1.0 - 0.65 * darkRift);
      col += starLayer(dir, 58.0, 0.968, 1.15, bandStarBoost) * (0.75 + 0.25 * uIntensity);
      col += starLayer(dir, 124.0, 0.955, 0.85, bandStarBoost) * 0.55;
      if (uQuality > 0.5) {
        col += starLayer(dir, 235.0, 0.942, 0.68, bandStarBoost) * 0.34;
      }

      // 轻微电影级高光压缩，确保真空背景不发灰
      col = col / (1.0 + col * 0.28);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const skyGeo = new THREE.SphereGeometry(radius, 56, 40);
  const skyMat = new THREE.ShaderMaterial({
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
