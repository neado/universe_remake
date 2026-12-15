/**
 * ELYSANTHEM 同源星门能量膜着色器（对标 28,000 km 生态母港端面护盾极简光学语言）
 *
 * 设计原则：
 * - 彻底摒弃旧版不透明紫黄噪点大饼，保持中央清透，直接透出背后深空星空与星系纵深
 * - 沿用母港端面护盾同源配色：冰蓝量子光（0.55, 0.85, 1.0）× 香槟暖金细丝（1.0, 0.88, 0.62）
 * - 由外缘高精密封环、φ 黄金比率同心谐振金丝、极轻量子涟漪与视角菲涅耳琉璃厚感构成
 * - 严格兼容 D3D11（无大角度 sin 哈希、无除零、无未初始化变量），零外部资产、0 每帧 GC
 */

export function createElysanthemGatePortalMaterial(THREE, options = {}) {
  const accentHex = options.accentColor ?? 0x8cd8ff;
  const goldHex = options.goldColor ?? 0xffe09e;
  const opacityScale = typeof options.opacityScale === 'number' && Number.isFinite(options.opacityScale)
    ? Math.max(0.1, Math.min(2.0, options.opacityScale))
    : 1.0;

  const uniforms = {
    uTime: { value: 0 },
    uIceColor: { value: new THREE.Color(accentHex) },
    uGoldColor: { value: new THREE.Color(goldHex) },
    uOpacityScale: { value: opacityScale },
    uShipProximity: { value: 0 },
    uCrossFlash: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv * 2.0 - 1.0;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uIceColor;
      uniform vec3 uGoldColor;
      uniform float uOpacityScale;
      uniform float uShipProximity;
      uniform float uCrossFlash;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float safeGauss(float x, float sigma) {
        float d = x / max(sigma, 0.0005);
        return exp(-d * d);
      }

      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;

        float ang = atan(vUv.y, vUv.x);

        // 视角菲涅耳：正对门面几乎完全清透，大掠射角时呈现极薄的冰蓝琉璃折射层次
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(normalize(vWorldNormal), viewDir));
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.4);

        // 1) 与母港端面护盾同源的精密外缘密封环（冰蓝主环 + 内侧香槟金微丝）
        float outerSeal = safeGauss(1.0 - r, 0.022);
        float innerGoldFiligree = safeGauss(r - 0.915, 0.0085) * (0.72 + 0.28 * cos(ang * 12.0 - uTime * 0.42));
        float harmonicRingA = safeGauss(r - 0.618, 0.0055) * (0.55 + 0.45 * cos(ang * 6.0 + uTime * 0.28));
        float harmonicRingB = safeGauss(r - 0.382, 0.0045) * (0.45 + 0.55 * sin(ang * 12.0 - uTime * 0.36));

        // 2) 12 处对称准晶方位刻度微芒（贴近门环内缘，保持极简建筑秩序感）
        float spoke = pow(max(0.0, cos(ang * 6.0)), 24.0);
        float tickMask = smoothstep(0.84, 0.94, r) * (1.0 - smoothstep(0.95, 0.995, r));
        float ticks = spoke * tickMask;

        // 3) 极克制、缓慢向内脉动的量子涟漪（低饱和微弱通透，绝不遮挡背后深空）
        float wave1 = sin(r * 18.0 + uTime * 1.65) * 0.5 + 0.5;
        float wave2 = sin(r * 31.0 + uTime * 2.40 - cos(ang * 3.0) * 0.6) * 0.5 + 0.5;
        float ripple = (wave1 * 0.65 + wave2 * 0.35) * smoothstep(0.08, 0.92, r);

        // 4) 中心微弱奇点针光（收敛而非发白糊团）
        float corePin = safeGauss(r, 0.045) * (0.35 + 0.25 * sin(uTime * 1.9));

        // 5) 飞船贴近或穿门时激活的清透能量涟漪（对齐母港端面穿盾体验）
        float interactBoost = clamp(uShipProximity * 0.45 + uCrossFlash, 0.0, 1.2);
        float interactWave = (sin(r * 26.0 - uTime * 5.8) * 0.5 + 0.5) * interactBoost * (0.35 + 0.65 * r);

        // 统一母港冰蓝 × 香槟暖金光学混色
        float goldWeight = clamp(
          innerGoldFiligree * 0.95 + harmonicRingA * 0.72 + ticks * 0.85 + corePin * 0.65,
          0.0,
          1.0
        );
        vec3 baseTint = mix(uIceColor, uGoldColor, goldWeight);

        float edgeVeil = (0.028 + 0.095 * fresnel) * smoothstep(0.18, 0.98, r);
        float structure = outerSeal * 0.44
          + innerGoldFiligree * 0.26
          + harmonicRingA * 0.11
          + harmonicRingB * 0.065
          + ticks * 0.24
          + ripple * (0.042 + 0.048 * fresnel)
          + corePin * 0.16
          + interactWave * 0.22;

        float edgeFade = 1.0 - smoothstep(0.972, 1.0, r);
        float alpha = clamp((edgeVeil + structure) * edgeFade * uOpacityScale, 0.0, 0.62);
        if (alpha < 0.003) discard;

        vec3 col = baseTint * (0.85 + 0.38 * outerSeal + 0.42 * ticks + 0.35 * interactBoost);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return {
    material,
    uniforms,
    dispose() {
      material.dispose();
    },
  };
}
