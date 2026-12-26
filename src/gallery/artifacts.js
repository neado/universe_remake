/**
 * 程序化顶级造物与宇宙奇观清单（零外部 GLB 依赖，全部复用主引擎实时生成）
 */
export const GALLERY_ARTIFACTS = [
  {
    id: 'frost-starship',
    title: '十二芒霜珠主舰',
    tag: '旗舰 · 程序造物',
    desc: '游戏默认跨星系主力舰，冷珠白陶瓷环翼、霜珠星格花丝与十二芒光核（已同步真实旋翼驱动与主星高光）。',
    source: 'src/scene/frost-starship.js',
    bloom: true,
    camScale: 1.28,
    load: async () => {
      const { createFrostStarship } = await import('../scene/frost-starship.js');
      const ship = createFrostStarship();
      if (ship.userData?.keyStar?.set) {
        ship.userData.keyStar.set(0.68, 0.48, 0.56, 1.0);
      }
      if (typeof ship.userData?.advance === 'function') {
        ship.userData.advance(0.04, 0.36, false);
      }
      return {
        object: ship,
        update(dt) {
          if (typeof ship.userData?.advance === 'function') {
            ship.userData.advance(dt, 0.36, false);
          }
        },
      };
    },
  },
  {
    id: 'elysanthem-skiff',
    title: 'ELYSANTHEM 降落艇',
    tag: '穿梭艇 · 程序造物',
    desc: '翼身融合冷珠白摆渡艇，内嵌全景舷窗、香槟金脊线与双通道导光。',
    source: 'src/scene/elysanthem-skiff.js',
    bloom: true,
    camScale: 1.4,
    load: async () => {
      const { createElysanthemSkiff } = await import('../scene/elysanthem-skiff.js');
      const skiff = createElysanthemSkiff('full');
      return { object: skiff };
    },
  },
  {
    id: 'filigree-star-core',
    title: '花丝水晶星核',
    tag: '星核 · 32 尖 240 面',
    desc: '水晶庭院基地屋顶与主舰同源核心，32 个星尖、240 晶面与香槟金花丝包边。',
    source: 'src/explore/filigree-star-core.js',
    bloom: true,
    camScale: 1.35,
    load: async () => {
      const { createFiligreeStarCore } = await import('../explore/filigree-star-core.js');
      const core = createFiligreeStarCore();
      const obj = core?.isObject3D ? core : core?.group ?? core;
      return {
        object: obj,
        update(dt) {
          obj.rotation.y += dt * 0.35;
        },
      };
    },
  },
  {
    id: 'diamond-star-core',
    title: '钻石切面星核',
    tag: '星核 · 高折射变体',
    desc: '高反差几何切面水晶能源核心变体，星光反射锐利冷冽。',
    source: 'src/explore/diamond-star-core.js',
    bloom: true,
    camScale: 1.35,
    load: async () => {
      const { createDiamondStarCore } = await import('../explore/diamond-star-core.js');
      const core = createDiamondStarCore();
      const obj = core?.isObject3D ? core : core?.group ?? core;
      return {
        object: obj,
        update(dt) {
          obj.rotation.y += dt * 0.38;
        },
      };
    },
  },
  {
    id: 'refractive-star-core',
    title: '折射透镜星核',
    tag: '星核 · 光学变体',
    desc: '模拟内部多重反射与透射色散的量子能源核心。',
    source: 'src/explore/refractive-star-core.js',
    bloom: true,
    camScale: 1.35,
    load: async () => {
      const { createRefractiveStarCore } = await import('../explore/refractive-star-core.js');
      const core = createRefractiveStarCore();
      const obj = core?.isObject3D ? core : core?.group ?? core;
      return {
        object: obj,
        update(dt) {
          obj.rotation.y += dt * 0.32;
        },
      };
    },
  },
  {
    id: 'homeport-miniature',
    title: '双弧生态母港巨环',
    tag: '巨构 · 微缩全景',
    desc: '10:1 直径宽度比的帝国核心生态巨环，瓷白肩翼、香槟金压顶与连续圆柱内壁海洋云层。',
    source: 'src/scene/homeport-miniature.js',
    bloom: true,
    camScale: 1.25,
    load: async (THREE) => {
      const { createHomeportMiniature } = await import('../scene/homeport-miniature.js');
      const port = createHomeportMiniature(THREE);
      const obj = port?.isObject3D ? port : port?.group ?? port;
      return {
        object: obj,
        update(dt) {
          obj.rotation.y += dt * 0.14;
        },
      };
    },
  },
  {
    id: 'relativistic-black-hole',
    title: '克尔相对论黑洞 · 卡冈图雅',
    tag: '极端奇观 · 引力透镜',
    desc: '示意性引力透镜视界、锐利光子环与多普勒红蓝移吸积盘，展现黑洞周围扭曲星光。',
    source: 'src/scene/black-hole.js',
    bloom: true,
    camScale: 1.15,
    load: async () => {
      const { createRelativisticBlackHole } = await import('../scene/black-hole.js');
      const bh = createRelativisticBlackHole(2.4, 9.8);
      const obj = bh?.isObject3D ? bh : bh?.group ?? bh;
      return {
        object: obj,
        update(dt, elapsed) {
          if (typeof bh?.update === 'function') bh.update(elapsed, dt);
          else if (bh?.clockUniform) bh.clockUniform.value = elapsed;
          else if (bh?.uniforms?.seconds) bh.uniforms.seconds.value = elapsed;
        },
      };
    },
  },
  {
    id: 'vela-pulsar-wonder',
    title: '船帆座毫秒脉冲星',
    tag: '极端奇观 · 相对论喷流',
    desc: '直接复用主图谱极端奇观（createExtremeStarPhenomenon("pulsar")），呈现高速旋转中子星、双极相对论蓝白喷流与赤道磁层电离盘。',
    source: 'src/scene/extreme-wonders.js',
    bloom: true,
    camScale: 1.25,
    load: async () => {
      const { createExtremeStarPhenomenon } = await import('../scene/extreme-wonders.js');
      const fx = createExtremeStarPhenomenon('pulsar', 4.5);
      return {
        object: fx.group,
        update(dt, elapsed) {
          fx.update(elapsed, dt);
        },
      };
    },
  },
  {
    id: 'cygnus-binary-wonder',
    title: '天鹅座密近吸积双星',
    tag: '极端奇观 · 洛希瓣吸积桥',
    desc: '复用主图谱双星吸积奇观（binary-accretion）：沸腾红巨星、炽热蓝巨星、洛希瓣物质流桥与吸积盘撞击热点。',
    source: 'src/scene/extreme-wonders.js',
    bloom: true,
    camScale: 1.32,
    load: async () => {
      const { createExtremeStarPhenomenon } = await import('../scene/extreme-wonders.js');
      const fx = createExtremeStarPhenomenon('binary-accretion', 4.5);
      return {
        object: fx.group,
        update(dt, elapsed) {
          fx.update(elapsed, dt);
        },
      };
    },
  },
  {
    id: 'dyson-horizon-wonder',
    title: '卡尔达肖夫 II 戴森双弧巨阵',
    tag: '极端奇观 · 恒星采集巨构',
    desc: '复用主图谱戴森阵列（dyson-array）：四层错落珠白双弧采集翼环绕沸腾对流恒星光球，呈现 II 型文明恒星能源工程。',
    source: 'src/scene/extreme-wonders.js',
    bloom: true,
    camScale: 1.22,
    load: async () => {
      const { createExtremeStarPhenomenon } = await import('../scene/extreme-wonders.js');
      const fx = createExtremeStarPhenomenon('dyson-array', 4.5);
      return {
        object: fx.group,
        update(dt, elapsed) {
          fx.update(elapsed, dt);
        },
      };
    },
  },
  {
    id: 'crab-nebula-wonder',
    title: '蟹状星云 M1 超新星丝状遗迹',
    tag: '极端奇观 · 多波段深潜',
    desc: '复用主图谱 M1 超新星辐射场（supernova-nebula），支持在光学丝状、近红外、射电同步辐射与钱德拉 X 射线四波段间实时切换。',
    source: 'src/scene/extreme-wonders.js',
    bloom: true,
    camScale: 1.22,
    load: async () => {
      const { createExtremeStarPhenomenon } = await import('../scene/extreme-wonders.js');
      const fx = createExtremeStarPhenomenon('supernova-nebula', 4.5);
      fx.group.userData.galleryModes = {
        label: '观测波段',
        options: [
          { id: '0', label: '多波段合成' },
          { id: '1', label: '可见光 Hα 丝状' },
          { id: '2', label: '红外尘壳' },
          { id: '3', label: 'X 射线脉冲星风' },
        ],
        current: '0',
        set(id) {
          fx.setBand?.(Number(id));
          this.current = id;
        },
      };
      return {
        object: fx.group,
        update(dt, elapsed) {
          fx.update(elapsed, dt);
        },
      };
    },
  },
  {
    id: 'ancient-stargate-portal',
    title: '苍穹白玉星门圣殿',
    tag: '极端奇观 · 量子跃迁门',
    desc: '复用主图谱与深空探索同源星门奇观（ancient-stargate），白玉双环浮雕包裹清透旋转量子跃迁能量膜。',
    source: 'src/scene/extreme-wonders.js',
    bloom: true,
    camScale: 1.32,
    load: async () => {
      const { createExtremeStarPhenomenon } = await import('../scene/extreme-wonders.js');
      const fx = createExtremeStarPhenomenon('ancient-stargate', 4.5);
      return {
        object: fx.group,
        update(dt, elapsed) {
          fx.update(elapsed, dt);
        },
      };
    },
  },
];
