// Each camera is described by longitude, latitude (radians) and approach (0..1).
// The same coordinates drive both the light in the shader and the shutter window.
export const SITES = [
  {
    id: 'rings', name: '土星', en: 'Saturn', title: '星环之海', wonder: 'saturn-cassini',
    origin: [0, .32, .25], target: [0, .024, .58], axes: [1], tolerance: [.036],
    guide: '飞向环面', moment: '环面掠影', prompt: '让星环收成一道细线',
    detail: '从侧面望去，横跨视野的冰粒环只剩一线微光。环上的宽缝是卡西尼缝。',
  },
  {
    id: 'eclipse', name: '日全食', en: 'Total eclipse', title: '白昼尽头', wonder: 'sol-prominence',
    origin: [-.28, .06, .18], target: [0, 0, .48],
    guide: '追随月影', moment: '日冕现身', prompt: '让月影遮住整个太阳',
    detail: '月球遮住耀眼的光球，日冕的长流线才显现出来。沿着暗缘，能看见红色的日珥。',
  },
  {
    id: 'beacon', name: '船帆座脉冲星', en: 'Vela pulsar', title: '深空灯塔', wonder: 'vela-pulsar-jets',
    origin: [.36, -.22, .22], target: [0, .32, .6], axes: [1], tolerance: [.13],
    guide: '拦截脉冲', moment: '灯束过境', prompt: '进入光束扫过的纬度',
    detail: '磁极和自转轴有夹角，辐射束会随星体自转扫过视线。这里放慢了脉冲节奏，并用可见光描绘辐射。',
  },
  {
    id: 'lens', name: '卡冈图雅黑洞', en: 'Gargantua', title: '光的弯折', wonder: 'gargantua-singularity',
    origin: [-.13, .44, .02], target: [.12, .085, .68], axes: [2, 1], tolerance: [.19, .095],
    guide: '抵近黑洞', moment: '双重光弧', prompt: '让吸积盘的光弧环绕黑洞',
    detail: '强引力让吸积盘背面的光绕过黑洞，形成上下两道弧。这里用虚构黑洞和简化光路演示这一现象。',
  },
];

export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));

// In solar radii. Leave a small margin for the uneven lunar limb.
export const MOON_RADIUS = 1.15;
export const MOON_SHIFT = 4.05;

export function sighting(index, pose, time) {
  const site = SITES[index];
  if (site.id === 'eclipse') {
    const margin = (MOON_RADIUS - 1.002) / MOON_SHIFT;
    const separation = Math.hypot(pose[0], pose[1]);
    const ready = separation <= margin;
    const direction = Math.abs(pose[0]) > Math.abs(pose[1])
      ? (pose[0] < 0 ? '向右拖动' : '向左拖动') : (pose[1] < 0 ? '向上拖动' : '向下拖动');
    const span = Math.hypot(site.origin[0], site.origin[1]) - margin;
    return { pulse: 0, ready, waiting: false, direction: ready ? '' : direction, progress: clamp(1 - (separation - margin) / span) };
  }
  const phase = time * .86 - pose[0];
  const pulse = site.id === 'beacon'
    ? Math.pow(.5 + .5 * Math.cos(phase), 10) * Math.exp(-30 * (pose[1] - site.target[1]) ** 2) : 0;
  let progress = 1, direction = '';
  for (const [i, axis] of site.axes.entries()) {
    const diff = site.target[axis] - pose[axis];
    const miss = Math.abs(diff) - site.tolerance[i];
    if (miss <= 0) continue;
    const span = Math.abs(site.origin[axis] - site.target[axis]) - site.tolerance[i];
    progress = Math.min(progress, clamp(1 - miss / span));
    direction ||= (diff > 0 ? ['向右拖动', '向上拖动', '向前推进'] : ['向左拖动', '向下拖动', '向后退'])[axis];
  }
  const waiting = site.id === 'beacon' && !direction && pulse < .38;
  return { pulse, waiting, ready: !direction && !waiting, direction, progress: waiting ? .91 + pulse * .2 : progress };
}
