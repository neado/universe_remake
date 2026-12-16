import { getStarSystemPreset } from '../../data/star-systems-catalog.js';
export const ID='dshep-ii', SYSTEM='dyson-horizon', PARENT='dyson-shepherd', ROUTE='atlas-orbit:dshep-ii';
const host=getStarSystemPreset(SYSTEM).planets.find(p=>p.id===PARENT);
const moon=host.moons.find(m=>m.id===ID);
export function getHeliosM2(system,raw) {
  const body=raw?.body??raw;
  if (system?.id!==SYSTEM||system.isCatalogPreset!==true||system.procedural||
      raw?.isMoon!==true||raw.isStar||raw.procedural||body?.procedural||body?.isStar||
      raw.id!==ID||body?.id!==ID||raw.parentId!==PARENT||
      [raw.systemId,body.systemId].some(x=>x!=null&&x!==SYSTEM)||
      (body!==moon&&!['name','color','radius','phase'].every(k=>body[k]===moon[k]))) return null;
  const current=system.planets?.find(p=>p.id===PARENT);
  if (!current||current.kind!==host.kind||!current.moons?.some(m=>m.id===ID&&['name','color','radius','phase'].every(k=>m[k]===moon[k]))) return null;
  return current;
}
export const SOURCES=Object.freeze({
  slopes:'https://science.nasa.gov/resource/the-transition-zone/',
  shadows:'https://science.nasa.gov/resource/dark-stained-iapetus/',
});
export const HELIOS_M2_PRESETS=Object.freeze(Object.fromEntries(Object.entries({
 home: ['全貌 · 自然光','全貌｜自然光','wide',0,0],
 detail:['盆地 · 特写','对准扇形围岩｜自然光','close',0,0],
 west:  ['左侧低角度照明','特写｜左侧斜光（模拟）','close',1,0],
 east:  ['右侧低角度照明','特写｜右侧斜光（模拟）','close',2,0],
 bare:  ['同照明 · 去暗覆盖','特写｜反事实：移除暗覆盖','close',3,0],
 flat:  ['只看反照差异','特写｜均匀光示意','close',4,0],
 old:   ['转向旧撞击面','侧面｜老撞击区','wide',0,1.14],
 limb:  ['低角度冰缘','冰缘｜左侧斜光（模拟）','wide',1,-.67],
}).map(([key,[label,status,framing,band,longitude]])=>[key,Object.freeze({label,status,framing,band,longitude})])));
