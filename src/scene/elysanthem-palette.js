import * as THREE from 'three';

/**
 * ELYSANTHEM 巨构统一材质与几何语言规范（精确对标双弧星港 Twin-Arc Starport）
 *
 * 适用于全项目除星港、星门、星舰、母港巨环外的全部人造物体：
 * - 主图谱 08 太阳系深空观测阵（createTwinArcObservatory）
 * - 主图谱 09 地表观测站主楼、天线塔、停机坪、悬浮中枢、浮台跑酷平台与建筑冠饰
 * - 探索版科考前哨站、共鸣信标、环内公共建筑与非主舰人造设施的色板基准
 *
 * 精确色板（同步自 tools/blender/build_megastructures.py -> build_station 双弧星港）：
 * - PearlSilk（珠白陶瓷外壳）  : rgb(0.86, 0.90, 0.96) -> #dce6f5，高洁冷珠白 + 柔清漆高光
 * - AzureGlass（深蓝玻璃内壁） : rgb(0.012, 0.046, 0.095) -> #05162c，深海透蓝 + 温和蓝辉光（绝不黑糊）
 * - GoldFrame（细金色镶边）    : rgb(0.93, 0.59, 0.23) -> #ed9a3e，饱和暖香槟细金边缘
 * - WarmWindow（内嵌暖色舷窗） : rgb(0.95, 0.69, 0.36) -> #f5b35e，克制暖琥珀舷窗光
 * - GuideBeam（极细冰蓝引航灯）: #7fe6ff，克制冷青引航微光
 */

export const ELYSANTHEM_PALETTE = Object.freeze({
  pearlColor: 0xdce6f5,
  pearlEmissive: 0x1a2330,
  coldPearlColor: 0xc8d8eb,
  subframeColor: 0x132438,
  azureGlassColor: 0x071d38,
  azureGlassEmissive: 0x0b2c54,
  goldColor: 0xeba14a,
  goldEmissive: 0x5c340e,
  goldLiteColor: 0xf4c986,
  warmWindowColor: 0xf6b963,
  guideCyanColor: 0x7ae8ff,
});

/**
 * 按《ELYSANTHEM 的弧面、留白与光》与 frost-starship 棚拍反光范式，为四色核心材质注入有界棚拍级光学响应：
 * - 在无外部 IBL 环境贴图或深空背光面时仍保持流动丝绸高光与清晰层间明暗；
 * - 所有新增反光按剩余亮度（1 - rgb * 0.64）平滑收束，彻底杜绝强光面洗成死白或暗侧发灰。
 */
function injectElysanthemStudioFinish(material, role) {
  if (!material || material.userData?._elysanthemStudioRole === role) return material;
  material.userData = { ...(material.userData || {}), _elysanthemStudioRole: role };
  const snippetByRole = {
    pearl: `
      vec3 elN = normalize(vNormal);
      vec3 elV = normalize(vViewPosition);
      vec3 elR = reflect(-elV, elN);
      float elRim = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.35);
      float elSky = smoothstep(-0.35, 1.05, 0.72 * elN.y + 0.28 * elN.z - 0.48 * elN.x);
      float elBand = 1.0 - smoothstep(0.0, 0.14, abs(dot(elR, normalize(vec3(-0.26, 0.66, 0.70))) - 0.62));
      float elGlint = pow(max(0.0, dot(elR, normalize(vec3(-0.68, 0.36, 0.54)))), 30.0);
      vec3 elStudio = mix(vec3(0.035, 0.065, 0.125), vec3(0.15, 0.18, 0.24), elSky) * 0.52
        + vec3(0.46, 0.40, 0.30) * elBand * 0.44
        + vec3(1.0, 0.88, 0.68) * (elGlint * 0.48 + elRim * 0.26);
      gl_FragColor.rgb += elStudio * max(vec3(0.0), 1.0 - gl_FragColor.rgb * 0.64);
      #include <dithering_fragment>
    `,
    coldPearl: `
      vec3 elN = normalize(vNormal);
      vec3 elV = normalize(vViewPosition);
      vec3 elR = reflect(-elV, elN);
      float elRim = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.5);
      float elBand = 1.0 - smoothstep(0.0, 0.16, abs(dot(elR, normalize(vec3(-0.22, 0.64, 0.74))) - 0.58));
      vec3 elStudio = vec3(0.32, 0.44, 0.62) * elBand * 0.36 + vec3(0.76, 0.88, 1.0) * elRim * 0.22;
      gl_FragColor.rgb += elStudio * max(vec3(0.0), 1.0 - gl_FragColor.rgb * 0.66);
      #include <dithering_fragment>
    `,
    gold: `
      vec3 elN = normalize(vNormal);
      vec3 elV = normalize(vViewPosition);
      vec3 elR = reflect(-elV, elN);
      float elRim = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.1);
      float elGlint = pow(max(0.0, dot(elR, normalize(vec3(-0.62, 0.42, 0.66)))), 22.0);
      float elSheen = 1.0 - smoothstep(0.0, 0.22, abs(dot(elR, normalize(vec3(0.34, 0.64, 0.68))) - 0.52));
      vec3 elAdd = vec3(1.0, 0.82, 0.50) * (elGlint * 0.68 + elSheen * 0.34 + elRim * 0.28);
      gl_FragColor.rgb += elAdd * max(vec3(0.0), 1.0 - gl_FragColor.rgb * 0.52);
      #include <dithering_fragment>
    `,
    glass: `
      vec3 elN = normalize(vNormal);
      vec3 elV = normalize(vViewPosition);
      vec3 elR = reflect(-elV, elN);
      float elFres = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.8);
      float elSpec = pow(max(0.0, dot(elR, normalize(vec3(-0.55, 0.52, 0.65)))), 42.0);
      vec3 elAdd = vec3(0.14, 0.46, 0.82) * elFres * 0.44 + vec3(0.64, 0.88, 1.0) * elSpec * 0.52;
      gl_FragColor.rgb += elAdd * max(vec3(0.0), 1.0 - gl_FragColor.rgb * 0.58);
      #include <dithering_fragment>
    `,
  };
  const body = snippetByRole[role];
  if (!body) return material;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', body);
  };
  material.customProgramCacheKey = () => `Elysanthem_Studio_${role}_v1`;
  return material;
}

/** 创建双弧星港同源「珠白陶瓷外壳」物理材质（约 75% 主体留白洁净曲面 + 有界棚拍反光） */
export function createElysanthemCeramic(overrides = {}) {
  return injectElysanthemStudioFinish(new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.pearlColor,
    emissive: ELYSANTHEM_PALETTE.pearlEmissive,
    emissiveIntensity: 0.22,
    metalness: 0.14,
    roughness: 0.24,
    clearcoat: 0.68,
    clearcoatRoughness: 0.14,
    ...overrides,
  }), 'pearl');
}

/** 创建双弧星港同源「冷银珠白副壳」材质（用于次级退台与金属衔接） */
export function createElysanthemColdPearl(overrides = {}) {
  return injectElysanthemStudioFinish(new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.coldPearlColor,
    emissive: 0x182a3e,
    emissiveIntensity: 0.18,
    metalness: 0.24,
    roughness: 0.28,
    clearcoat: 0.52,
    clearcoatRoughness: 0.18,
    ...overrides,
  }), 'coldPearl');
}

/** 创建双弧星港同源「深蓝玻璃内壁」材质（低金属通透深海蓝 + 温和蓝辉光 + 琉璃菲涅耳） */
export function createElysanthemAzureGlass(overrides = {}) {
  return injectElysanthemStudioFinish(new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.azureGlassColor,
    emissive: ELYSANTHEM_PALETTE.azureGlassEmissive,
    emissiveIntensity: 0.62,
    metalness: 0.23,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    ...overrides,
  }), 'glass');
}

/** 创建双弧星港同源「香槟细金镶边」材质（带金属拉丝棚拍反光，暗空下依然锐利） */
export function createElysanthemGoldTrim(overrides = {}) {
  return injectElysanthemStudioFinish(new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.goldColor,
    emissive: ELYSANTHEM_PALETTE.goldEmissive,
    emissiveIntensity: 0.42,
    metalness: 0.80,
    roughness: 0.22,
    ...overrides,
  }), 'gold');
}

/** 创建双弧星港同源「深蓝钛结构基座」材质 */
export function createElysanthemSubframe(overrides = {}) {
  return new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.subframeColor,
    emissive: 0x0a1626,
    emissiveIntensity: 0.18,
    metalness: 0.46,
    roughness: 0.30,
    ...overrides,
  });
}

/** 创建双弧星港同源「内嵌暖色舷窗」材质 */
export function createElysanthemWarmWindow(overrides = {}) {
  return new THREE.MeshBasicMaterial({
    color: ELYSANTHEM_PALETTE.warmWindowColor,
    toneMapped: false,
    ...overrides,
  });
}

/** 创建双弧星港同源「极细冰蓝引航灯」材质 */
export function createElysanthemGuideLight(overrides = {}) {
  return new THREE.MeshBasicMaterial({
    color: ELYSANTHEM_PALETTE.guideCyanColor,
    toneMapped: false,
    ...overrides,
  });
}

/**
 * 构造收尖长弧几何（严格沿用双弧星港弧宽曲线 w(t) = wMin + wAmp * sin²(πt) 与圆润端头）
 */
function buildTaperedArcRibbonGeometry({
  radius = 1.0,
  spanRad = Math.PI * 0.78,
  wMin = 0.06,
  wAmp = 0.22,
  hMin = 0.04,
  hAmp = 0.09,
  elevation = 0.0,
  side = 1,
  uSegs = 48,
  vSegs = 12,
}) {
  const positions = [];
  const indices = [];

  for (let i = 0; i <= uSegs; i += 1) {
    const t = i / uSegs;
    const angle = (t - 0.5) * spanRad;
    const taper = Math.sin(Math.PI * t) ** 2;
    const cap = Math.sqrt(Math.max(0.002, 1 - Math.max(0, 1 - Math.min(t, 1 - t) * 42) ** 2));
    const hw = (wMin + wAmp * taper) * cap;
    const hh = (hMin + hAmp * Math.sqrt(taper)) * cap;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    for (let j = 0; j < vSegs; j += 1) {
      const phi = (j / vSegs) * Math.PI * 2;
      const rx = Math.cos(phi) * hw;
      const ry = Math.sin(phi) * hh * (0.76 + 0.24 * Math.abs(Math.sin(phi)));
      const r = radius + rx;
      positions.push(
        side * r * ca,
        elevation + ry,
        side * r * sa,
      );
    }
  }

  for (let i = 0; i < uSegs; i += 1) {
    const baseA = i * vSegs;
    const baseB = (i + 1) * vSegs;
    for (let j = 0; j < vSegs; j += 1) {
      const nj = (j + 1) % vSegs;
      indices.push(baseA + j, baseB + j, baseB + nj, baseA + j, baseB + nj, baseA + nj);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构建双弧星港同源「ELYSANTHEM 深空双弧天文观测阵」
 * 用于替代 08 太阳系地球轨道旧式 JWST 金箔方盒观测站：
 * - 两道上下错层的 138° 珠白陶瓷收尖长弧（保留开放视野，正面大面积留白）
 * - 内凹深蓝玻璃光学回廊 + 香槟细金唇缘镶边 + 内嵌暖琥珀观测窗
 * - 中央镂空悬置轻薄深蓝主镜晶盘与细金校准双环（无杂乱块体、无塑料感）
 */
export function createTwinArcObservatory(scale = 1.0) {
  const root = new THREE.Group();
  root.name = 'elysanthem-twin-arc-observatory';

  const pearl = createElysanthemCeramic();
  const glass = createElysanthemAzureGlass();
  const gold = createElysanthemGoldTrim();
  const warm = createElysanthemWarmWindow();
  const guide = createElysanthemGuideLight();

  const spanRad = THREE.MathUtils.degToRad(138);
  const arcRadius = 1.18;
  const elev = 0.16;

  for (const side of [-1, 1]) {
    const yOff = -side * elev;
    // 主珠白陶瓷收尖弧壳
    const shell = new THREE.Mesh(
      buildTaperedArcRibbonGeometry({
        radius: arcRadius,
        spanRad,
        wMin: 0.055,
        wAmp: 0.21,
        hMin: 0.042,
        hAmp: 0.095,
        elevation: yOff,
        side,
        uSegs: 44,
        vSegs: 12,
      }),
      pearl,
    );
    shell.name = side < 0 ? 'Observatory_UpperArc' : 'Observatory_LowerArc';
    root.add(shell);

    // 内凹深蓝玻璃观测廊带（贴合内弧面）
    const gallery = new THREE.Mesh(
      buildTaperedArcRibbonGeometry({
        radius: arcRadius - 0.13,
        spanRad: spanRad * 0.84,
        wMin: 0.018,
        wAmp: 0.055,
        hMin: 0.022,
        hAmp: 0.048,
        elevation: yOff,
        side,
        uSegs: 32,
        vSegs: 8,
      }),
      glass,
    );
    gallery.name = side < 0 ? 'Observatory_UpperGallery' : 'Observatory_LowerGallery';
    root.add(gallery);

    // 上下双道香槟细金镶边（沿内/外弧缘走线）
    for (const rOff of [-0.15, 0.16]) {
      const pts = [];
      for (let k = 0; k <= 28; k += 1) {
        const t = k / 28;
        const a = (t - 0.5) * spanRad * 0.94;
        const taper = Math.sin(Math.PI * t) ** 2;
        const rr = arcRadius + rOff * (0.42 + 0.58 * taper);
        pts.push(new THREE.Vector3(side * rr * Math.cos(a), yOff + (rOff < 0 ? 0.036 : -0.028) * Math.sqrt(Math.max(0.05, taper)), side * rr * Math.sin(a)));
      }
      const trim = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.014, 5, false),
        gold,
      );
      root.add(trim);
    }

    // 极细两端收尖暖色观测舷窗光缝（严格遵循《ELYSANTHEM》梭形收束，摒弃方块 BoxGeometry）
    const slitGeo = buildTaperedArcRibbonGeometry({
      radius: 0.048,
      spanRad: 0.68,
      wMin: 0.002,
      wAmp: 0.009,
      hMin: 0.002,
      hAmp: 0.007,
      elevation: 0,
      side: 1,
      uSegs: 12,
      vSegs: 6,
    });
    for (let w = 0; w < 7; w += 1) {
      const t = 0.20 + (w / 6) * 0.60;
      const a = (t - 0.5) * spanRad;
      const rr = arcRadius - 0.172;
      const win = new THREE.Mesh(slitGeo, warm);
      win.position.set(side * rr * Math.cos(a), yOff, side * rr * Math.sin(a));
      win.rotation.y = -a + (side < 0 ? Math.PI : 0);
      root.add(win);
    }

    // 两端极细收尖冰蓝导引光槽（摒弃圆球灯）
    for (const endT of [0.075, 0.925]) {
      const a = (endT - 0.5) * spanRad;
      const beacon = new THREE.Mesh(
        buildTaperedArcRibbonGeometry({
          radius: arcRadius - 0.02,
          spanRad: 0.11,
          wMin: 0.003,
          wAmp: 0.014,
          hMin: 0.003,
          hAmp: 0.009,
          elevation: yOff,
          side,
          uSegs: 12,
          vSegs: 6,
        }),
        guide,
      );
      beacon.rotation.y = -a;
      root.add(beacon);
    }
  }

  // 中央完全镂空悬置的极简双弧深蓝光学晶环与收尖香槟金校准细弧（保留核心负空间与通行视窗）
  for (const s of [-1, 1]) {
    const lensArc = new THREE.Mesh(
      buildTaperedArcRibbonGeometry({
        radius: 0.44,
        spanRad: Math.PI * 0.76,
        wMin: 0.008,
        wAmp: 0.036,
        hMin: 0.006,
        hAmp: 0.016,
        elevation: s * 0.028,
        side: s,
        uSegs: 28,
        vSegs: 8,
      }),
      glass,
    );
    const goldArc = new THREE.Mesh(
      buildTaperedArcRibbonGeometry({
        radius: 0.52,
        spanRad: Math.PI * 0.68,
        wMin: 0.004,
        wAmp: 0.011,
        hMin: 0.004,
        hAmp: 0.009,
        elevation: -s * 0.035,
        side: s,
        uSegs: 24,
        vSegs: 6,
      }),
      gold,
    );
    goldArc.rotation.z = s * 0.24;
    root.add(lensArc, goldArc);
  }

  root.scale.setScalar(scale);
  return root;
}
