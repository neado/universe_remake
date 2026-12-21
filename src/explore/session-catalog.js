import { SOLAR_BODIES } from '../world-data.js';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';

export const scales = [
  [0,'宇宙网'], [1,'巨引源'], [2,'拉尼亚凯亚'], [3,'本超星系团'], [4,'本星系群'],
  [5,'银河系'], [10,'猎户臂'], [6,'太阳邻域'], [7,'恒星系'], [8,'太阳系'], [9,'地表远征'],
];
const names = {
  mercury:'水星', venus:'金星', earth:'地球', mars:'火星', jupiter:'木星', saturn:'土星',
  uranus:'天王星', neptune:'海王星', moon:'月球', io:'木卫一', europa:'木卫二', ganymede:'木卫三',
  callisto:'木卫四', enceladus:'土卫二', titan:'土卫六', triton:'海卫一', phobos:'火卫一', deimos:'火卫二',
  miranda:'天卫五', ariel:'天卫一', umbriel:'天卫二', titania:'天卫三', oberon:'天卫四',
  mimas:'土卫一', tethys:'土卫三', dione:'土卫四', rhea:'土卫五', iapetus:'土卫八',
  proteus:'海卫八', nereid:'海卫二',
};
const features = {
  io:'熔岩热点与喷发辉光', enceladus:'南极裂隙与冰羽流', triton:'冰面与暗色喷流',
  europa:'冰壳裂纹', ganymede:'明暗分区与沟槽', callisto:'撞击坑密集的古老表面',
  uranus:'浅青色雾层与低对比云带', neptune:'深蓝云带与涡旋',
  jupiter:'分纬度流动的云带与大红斑', saturn:'环面分带、环缝与本影',
  moon:'月海与撞击坑', titan:'浓厚的橙色雾层',
};
export const label = body => names[body.id] ?? body.name;
export const canLand = body => Boolean(body) && body.landable !== false
  && !['gas-giant','ice-giant'].includes(body.kind)
  && !['jupiter','saturn','uranus','neptune'].includes(body.id);
export const solarSystem = { id:'sol', name:'太阳系', planets:SOLAR_BODIES, origin:'太阳系目录 · 科学示意' };

const phenomena = {
  'gargantua-bh':'black-hole', 'dyson-horizon':'dyson-array',
  'vela-pulsar':'pulsar', 'cygnus-binary':'binary-accretion',
};
export function sectorPrimary(sector) {
  return sector.wonders.find(w => w.isStarAnchor || w.isPulsar || w.isDysonAnchor);
}
export function sectorSystem(sector, presetId) {
  const preset = presetId && getStarSystemPreset(presetId);
  if (preset) return { ...preset, origin:'恒星目录 · 行星外观为模拟' };
  // The flight map uses cinematic distances. Only IDs, grouping and appearance
  // are carried over. These compressed orbits are explicitly labelled in the UI.
  const bodies = sector.wonders.filter(w => w.planetType);
  const parents = bodies.filter(w => !w.parentId || !bodies.some(p => p.id === w.parentId));
  const planets = parents.map((p,i) => {
    const gas = p.planetType === 'gas', ice = p.planetType === 'iceGiant';
    const orbit = 21 + 19*i;
    return {
      id:p.id, name:p.name, color:p.color, orbit, period:(orbit/36)**1.5,
      planetType:p.planetType, planetVariant:p.planetVariant, hasRing:Boolean(p.ring),
      expeditionSite:{type:p.planetType},
      material:ice || p.planetType === 'ice' ? 'ice' : p.planetType === 'ocean' ? 'ocean' : 'rocky',
      kind:gas ? 'gas-giant' : ice ? 'ice-giant' : 'terrestrial',
      radius:gas || ice ? 4.2 : 1.65, landable:!gas && !ice,
      moons:bodies.filter(w => w.parentId === p.id).map((w,j) => ({
        id:w.id, name:w.name, radius:.33, phase:j*2.4, color:w.color,
        planetType:w.planetType, planetVariant:w.planetVariant,
        expeditionSite:{type:w.planetType,parentColor:p.color,ring:Boolean(p.ring)},
      })),
    };
  });
  const primary = sectorPrimary(sector);
  return { id:sector.id, flightSector:sector, name:sector.name.split(' · ')[0], origin:'科幻星域 · 压缩轨道示意',
    hazard:sector.isBlackHole ? 60 : 0, planets,
    star:{color:sector.starColor, name:primary.name, starType:primary.kind,
      spectralClass:sector.spectral.split(' · ')[0], phenomenon:phenomena[sector.id]} };
}

export function members(spec) {
  return spec.planets.flatMap(body => [{body}, ...(body.moons ?? []).map(moon => ({body:moon, parent:body}))]);
}

export function describeBody(body, parent) {
  if (!body) return '拖动旋转 · 滚轮或双指缩放';
  return [parent && label(parent) + '的卫星', features[body.id],
    body.realRadiusKm && '目录半径 ' + body.realRadiusKm.toLocaleString('zh-CN') + ' km',
    !canLand(body) && '仅限轨道观测'].filter(Boolean).join(' · ') || '轨道与外观为模拟';
}
