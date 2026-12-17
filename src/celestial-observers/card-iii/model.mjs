// Coordinates, relief and lighting are art-directed, not an ephemeris or a DEM.
export const observerId = 'card-iii';
export const routes = Object.freeze(['atlas-orbit:card-iii']);
export const alias = 'moon:carina:card-iii';
export const modes = Object.freeze(['光影','反照率','等高线']);
export const scenes = Object.freeze([
  // radius and center Y in viewport heights, yaw & latitude in radians;
  // alpha = local solar elevation at the reticle, azimuth along +screen X.
  {key:'ringrise',title:'星环升起',name:'RINGRISE',radius:1.76,y:-1.78,yaw:-.04,lat:-1.02,alpha:12,mode:0,
    hint:'拖动地表寻找坑链，改变光角，观察坑缘的影子。'},
  {key:'rays',title:'白羽辐射纹',name:'EJECTA',radius:.36,y:.035,yaw:.06,lat:-.04,alpha:64,mode:0,
    hint:'高角度照明下，白色射纹从撞击点向四周散开。'},
  {key:'limb',title:'夜侧薄弧',name:'CRESCENT',radius:.48,y:.10,yaw:1.34,lat:.12,alpha:-38,mode:0,
    hint:'准星已在夜侧，东侧高地仍截获一线蓝光。'},
  {key:'sunrise',title:'破晓坑心',name:'FIRST LIGHT',radius:1.58,y:.05,yaw:-.23,lat:.05,alpha:7,mode:0,
    hint:'把光角从 7° 拉至 45°，比较中央峰与坑底的可见度。'},
  {key:'pair',title:'双生环壁',name:'OVERLAP',radius:1.08,y:.03,yaw:-1.10,lat:-.09,alpha:25,mode:0,
    hint:'寻找第二次撞击切断旧坑壁的位置。'},
  {key:'plume',title:'溅射物图谱',name:'ALBEDO',radius:.64,y:.0,yaw:.87,lat:-.30,alpha:45,mode:1,
    hint:'移除明暗效应，只看假想表面的相对反射率。'},
  {key:'relief',title:'沉降盆地',name:'ISOLINES',radius:.92,y:.04,yaw:2.56,lat:.15,alpha:18,mode:2,
    hint:'青色低地，琥珀色高地。线越密，模型坡面越陡。'},
  {key:'far',title:'背面残照',name:'FAR SIDE',radius:.45,y:-.035,yaw:-2.53,lat:-.60,alpha:3,mode:0,
    hint:'沿明暗交界线转动背面高原，寻找孤立的亮峰。'},
].map(Object.freeze));

export const clamp = (x,min,max) => Math.max(min,Math.min(x,max));
export function lightAt(radius, centerY, degrees) {
  const y = centerY < -1 ? -.175 : centerY;
  const ny = clamp((y - centerY) / radius,-1,1);
  const rad = degrees * Math.PI / 180;
  const L = [Math.cos(rad), ny*Math.sin(rad), Math.sqrt(1-ny*ny)*Math.sin(rad)];
  return {y, L, shadow:degrees>0 ? 1/Math.tan(rad) : null};
}

export function camera(scene, aspect) {
  const scale = scene.radius < .60 ? Math.min(1,aspect*1.2) : 1;
  const radius = scene.radius*scale, y = scene.y;
  return {radius, ...lightAt(radius,y,scene.alpha), centerY:y};
}
