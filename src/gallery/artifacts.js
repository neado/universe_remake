/**
 * 程序化顶级造物与宇宙奇观清单（零外部 GLB 依赖，全部实时生成）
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
    load: async (THREE) => {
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
    title: '克尔相对论黑洞',
    tag: '致密奇观 · 引力透镜',
    desc: '示意性引力透镜视界与多普勒发光吸积盘，展现黑洞周围扭曲星光。',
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
          else if (bh?.uniforms?.seconds) bh.uniforms.seconds.value = elapsed;
        },
      };
    },
  },
];
