/**
 * 复用自深空探索版（explore-scene.js / explore-app.js / explore.html）的
 * 完整星舰眼视光与环带定制预设库。
 */

export const RIBBON_LIGHTING_STYLES = {
  pearl: { label: '珠白金边', color: 0xe9e0d3, roughness: 0.36, metalness: 0.46, reflection: 1.17, accent: [1, 0.80, 0.55] },
  gold: { label: '暖金抛光', color: 0xdca75e, roughness: 0.25, metalness: 0.62, reflection: 1.38, accent: [1, 0.84, 0.56] },
  silver: { label: '冷银缎面', color: 0xb7d1e4, roughness: 0.44, metalness: 0.48, reflection: 1.03, accent: [0.80, 0.90, 1] },
  graphite: { label: '石墨铜纹', color: 0x554e49, roughness: 0.52, metalness: 0.32, reflection: 0.82, accent: [0.95, 0.72, 0.52] },
  rose: { label: '玫瑰金与珠粉', color: 0xdfa9a4, roughness: 0.36, metalness: 0.50, reflection: 1.16, accent: [1, 0.82, 0.80] },
  jade: { label: '青玉与香槟金', color: 0x7fb7a4, roughness: 0.40, metalness: 0.42, reflection: 1.08, accent: [0.86, 0.96, 0.88] },
  indigo: { label: '靛蓝与月银', color: 0x596cb1, roughness: 0.31, metalness: 0.58, reflection: 1.27, accent: [0.76, 0.82, 1] },
  ivory: { label: '暖象牙哑光', color: 0xf5e8ce, roughness: 0.62, metalness: 0.18, reflection: 0.75, accent: [1, 0.92, 0.76] },
  reference: { label: '珠白与香槟金', color: 0xeee7db, roughness: 0.49, metalness: 0.34, reflection: 0.92, accent: [1, 0.85, 0.65] },
  cyan: { label: '冷银与冰青边光', color: 0xb8cbd0, roughness: 0.49, metalness: 0.34, reflection: 0.96, accent: [0.69, 0.92, 0.95] },
  ultraviolet: { label: '珠银与淡紫边光', color: 0xc3bbce, roughness: 0.51, metalness: 0.32, reflection: 0.92, accent: [0.86, 0.76, 0.96] },
  solar: { label: '暖珠白与琥珀边光', color: 0xe1cdb2, roughness: 0.50, metalness: 0.35, reflection: 0.94, accent: [1, 0.82, 0.61] },
  ghost: { label: '陶瓷银与冷白光', color: 0xcadbe8, roughness: 0.54, metalness: 0.28, reflection: 0.90, accent: [0.71, 0.89, 1] },
  garden: { label: '暖象牙、香槟金与苔绿', color: 0xe5dcc4, roughness: 0.51, metalness: 0.35, reflection: 0.94, accent: [1, 0.81, 0.53] },
  silk: { label: '冷珠白与暖金', color: 0xd5dce5, roughness: 0.46, metalness: 0.37, reflection: 1.0, accent: [1, 0.84, 0.63] },
  'pearl-star': { label: '冷珠白与浅银金', color: 0xd5dde8, roughness: 0.51, metalness: 0.29, reflection: 0.87, accent: [1, 0.88, 0.72] },
  'hyper-scifi': { label: '超未来 · 星云双色铂金', color: 0xeae7e2, roughness: 0.24, metalness: 0.56, reflection: 1.48, accent: [0.68, 0.88, 1.0], hyperScifi: 1 },
};

export const RIBBON_PRESETS = {
  'filigree-star': { label: '霜珠星格 · 十二芒雕花', profile: 2, thickness: 1, lighting: 'pearl-star', speed: 1, core: 'filigree-star' },
  'hyper-scifi': { label: '超未来 · 棱镜圣环', profile: 2, thickness: 1, lighting: 'hyper-scifi', speed: 1.5, core: 'filigree-star' },
  'pearl-star': { label: '霜珠星格', profile: 1, thickness: 1, lighting: 'pearl-star', speed: 1, core: 'pearl-star' },
  'sculpted-star': { label: '霜珠星格 · 优化模型', profile: 2, thickness: 1, lighting: 'pearl-star', speed: 1, core: 'sculpted-star' },
  'diamond-star': { label: '霜珠星格 · 钻石星核', profile: 2, thickness: 1, lighting: 'pearl-star', speed: 1, core: 'diamond-star' },
  original: { label: '原版 · 珠白准晶', profile: 0, thickness: 0, lighting: 'pearl', speed: 1, core: 'quasicrystal' },
  reference: { label: '参考图 · 珠白金丝', profile: 0, thickness: 1, lighting: 'reference', speed: 1, core: 'reference' },
  cyan: { label: '超未来 · 冷光航行', profile: 0, thickness: 1, lighting: 'cyan', speed: 1.75, core: 'reference' },
  ultraviolet: { label: '超未来 · 紫外棱镜', profile: 0, thickness: 1, lighting: 'ultraviolet', speed: 1.5, core: 'reference' },
  solar: { label: '超未来 · 日冕脉冲', profile: 0, thickness: 1.5, lighting: 'solar', speed: 1.75, core: 'reference' },
  ghost: { label: '超未来 · 银白隐航', profile: 0, thickness: 0.5, lighting: 'ghost', speed: 1.75, core: 'minimal' },
  garden: { label: '象牙金庭 · 图一', profile: 1, thickness: 1.5, lighting: 'garden', speed: 1, core: 'cathedral' },
  silk: { label: '月白金丝 · 图二', profile: 1, thickness: 1, lighting: 'silk', speed: 1.25, core: 'tracery' },
  palace: { label: '曜金星宫', profile: 0, thickness: 1.5, lighting: 'gold', speed: 1.5, core: 'astrolabe' },
  glacier: { label: '冰银远航', profile: 0, thickness: 1, lighting: 'silver', speed: 2, core: 'glacier' },
  jade: { label: '翡翠星庭', profile: 0, thickness: 1.5, lighting: 'jade', speed: 1.5, core: 'jade' },
  violet: { label: '靛蓝夜航', profile: 0, thickness: 2, lighting: 'indigo', speed: 2, core: 'violet' },
  armor: { label: '石墨重装', profile: 0, thickness: 3.5, lighting: 'graphite', speed: 2.25, core: 'amber' },
  ivory: { label: '象牙白昼', profile: 0, thickness: 0.5, lighting: 'ivory', speed: 1.25, core: 'minimal' },
};

export const SHIP_VARIANTS = {
  elysanthem: { label: '经典均衡 · ELYSANTHEM' },
  nightwing: { label: '夜翼高速 · Nightwing' },
  solaris: { label: '太阳神宽翼 · Solaris' },
};

export const INSPECT_SHOTS = {
  hull: { label: '全景', pos: [6.4, 2.8, 7.2] },
  ribbon: { label: '缎带微距', pos: [3.2, 1.35, 3.8] },
  core: { label: '星核直视', pos: [1.55, 0.58, 1.95] },
};
