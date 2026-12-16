import { getStarSystemPreset } from '../../data/star-systems-catalog.js';
export const ID='scrown-i';
export const SYSTEM='elysian-sanctum';
export const HOST='sanctum-crown';
export const ROUTE='atlas-orbit:scrown-i';
const author=getStarSystemPreset(SYSTEM).planets.find(p=>p.id===HOST);
const target=author.moons.find(p=>p.id===ID);
const authored=m=>m?.id===ID&&['name','color','radius','phase'].every(k=>m[k]===target[k]);
export function getSanctumIHost(system,raw) {
  const body=raw?.body??raw;
  if (system?.id!==SYSTEM||system.isCatalogPreset!==true||system.procedural||
      raw?.id!==ID||raw.isMoon!==true||raw.isStar||raw.procedural||raw.parentId!==HOST||
      body?.isStar||body?.procedural||!authored(body)||
      [raw.systemId,body.systemId].some(id=>id!=null&&id!==SYSTEM)) return null;
  const host=system.planets?.find(p=>p.id===HOST);
  return host?.kind===author.kind&&host.moons?.some(authored)?host:null;
}
export const SOURCES=Object.freeze({
  overlap:'https://science.nasa.gov/photojournal/ejecta-from-copernicus/',
  secondaries:'https://science.nasa.gov/photojournal/scouring-secondary-ejecta/',
  peaks:'https://lroc.im-ldi.com/images/428',
});
export const VIEWS=Object.freeze(Object.fromEntries(Object.entries({
  home:['全貌 · 双叠坑带','全貌 · 双叠坑带','wide',1,1,0,0,0],
  overlap:['接触区 · 完整地形','近景 · 新坑截断旧坑缘','detail',1,1,0,0,0],
  before:['重建 · 后一次撞击以前','反事实 · 只重建较古老坑缘','detail',0,0,0,0,0],
  relief:['对照 · 保留新坑、隐去射纹','反事实 · 同地形，无较浅射纹','detail',1,0,0,0,0],
  peak:['中央峰簇 · 低角度光','斜光示意 · 峰簇和台阶','detail',1,1,1,0,0],
  secondaries:['浅色射纹与小坑链','斜视 · 顺射纹辨认次级小坑链','detail',1,1,0,.39,-.07],
  limb:['斜望边缘 · 对照起伏','斜望边缘 · 空间轮廓','wide',1,1,2,.54,.05],
}).map(([key,[menu,status,lens,event,rays,lamp,yaw,pitch]])=>[key,Object.freeze({menu,status,lens,event,rays,lamp,yaw,pitch})])));
