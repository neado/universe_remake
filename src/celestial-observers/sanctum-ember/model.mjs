export const ID='sanctum-ember';
export const SYSTEM='elysian-sanctum';
export const CANYON_SOURCE='https://science.nasa.gov/photojournal/wallrock-and-light-toned-layering-in-candor-chasma/';
export const DUNE_SOURCE='https://science.nasa.gov/photojournal/ripple-movement-on-sand-dune-in-nili-patera-mars/';
export const BOUNDARY='琥珀遗迹沙星是虚构自然行星。NASA HiRISE 拍到火星 Candor 峡谷的暗壁与浅色层、Nili Patera 的暗沙覆盖浅岩；本星地形、反照率和尘光均是游戏推演，不是实测。';
export const SITES=Object.freeze({
  global:Object.freeze({lon:1.5,lat:.06,roll:-.19,zoom:1,description:'识别断谷、亮台地和南侧暗沙海'}),
  canyon:Object.freeze({lon:1.28,lat:.18,roll:-.19,zoom:2.55,description:'沿着断谷，在相同机位对比坑壁阴影与本底亮层'}),
  dunes:Object.freeze({lon:1.85,lat:-.365,roll:.16,zoom:3.12,description:'暗沙不等于阴影；找出亮岩与暗色沙丘脊'}),
  upland:Object.freeze({lon:-1.48,lat:.27,roll:.28,zoom:1,description:'巡查另一半球的老撞击台地与沙海边缘'}),
});
export const LIGHTS=Object.freeze(['natural','left','right','reflectance']);
export function emberTarget(system,dest){
  if(system?.id!==SYSTEM || dest?.id!==ID || dest?.isMoon===true || dest?.isStar===true ||
    (dest.systemId!=null&&dest.systemId!==SYSTEM) || (dest.body?.id&&dest.body.id!==ID)) return null;
  return system.planets?.find(p=>p.id===ID)??null;
}
export function setEmberLens(camera,baseline,site){
  if(!camera?.isPerspectiveCamera||!(baseline>0)||!Object.hasOwn(SITES,site)) return false;
  const zoom=baseline*SITES[site].zoom;
  if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
  return true;
}
