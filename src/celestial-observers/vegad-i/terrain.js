// Fictional, repeatable selenography. Distances below are angular, not measured km.
export const stations = Object.freeze([
  // Longitude and latitude locate the optical axis. Phase is star–moon–observer.
  ['合照', '伴月初升', '与金色母星同框。拉大相角，让亮面逐渐收成一弯细弧。', 0, 5, 52, 1, 0.15],
  ['羽痕', '散羽坑', '白色溅射纹从坑缘向外散开。小相角下，明暗纹理比阴影醒目。', -23, 12, 25, 4.1, 0.18],
  ['叠影', '双生洼地', '两道坑缘相交。顺着缺口，找出后来叠上去的那一圈。', 60, -25, 67, 4.7, -0.42],
  ['孤峰', '针晷环谷', '把相角推近直角，追踪坑底中央峰投下的长影。', 131, 16, 79, 5.8, 0.09],
  ['极区', '极冠坑群', '旋看高纬的浅色坑群。亮色只是示意，不能据此判定有冰。', -108, 66, 59, 2.1, 1.12],
  ['古海', '琥珀盆地', '低反照率的平原比环形高地暗。“海”指地貌，并非液态水。', -91, -24, 40, 2.5, -0.75],
  ['珠链', '七珠列坑', '七座小坑沿弧线排开。碎块连续撞击是一种可能的解释。', -164, -17, 63, 4.3, 0.88],
  ['月弦', '背光掠过', '月缘只余一弧。暗面用了补光示意，不能当成实测亮度。', 173, 22, 143, 1.13, -0.36],
].map(([label, title, note, lon, lat, phase, zoom, roll]) =>
  Object.freeze({ label, title, note, lon, lat, phase, zoom, roll })));

export function illuminated(phase) {
  return (1 + Math.cos(phase * Math.PI / 180)) * 0.5;
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b-a)*t;
const smooth = t => t*t*(3-2*t);
const bell = x => Math.exp(-x*x);

// Periodic value noise. Vary the scale across octaves without an antimeridian seam.
function layer(out, width, scale, amp, random, grain) {
  const h = width/2, n = width/scale, m = h/scale;
  const grid = Float32Array.from({length:n*(m+1)}, () => random()*2-1);
  const col = Float32Array.from({length:width}, (_, i) => smooth(i%scale/scale));
  for (let y = 0; y < h; ++y) {
    const iy = Math.floor(y/scale)*n, fy = smooth(y%scale/scale);
    const w = amp*Math.min(1, Math.sin(Math.PI*y/h)*4);
    for (let x = 0; x < width; x++) {
      const a = iy + Math.floor(x/scale), b = a+1 < iy+n ? a+1 : iy;
      const value = lerp(lerp(grid[a],grid[b],col[x]),lerp(grid[a+n],grid[b+n],col[x]),fy);
      out[y*width+x] += w * (grain ? Math.abs(value)-0.35 : value);
    }
  }
}

export async function makeTerrain(width = 2048, yieldFrame = async () => {}) {
  const count = width*width/2, pixels = new Uint8Array(count*4);
  const height = new Float32Array(count), color = new Float32Array(count);
  const deg = width/360;
  let seed = 0x569ad1;
  function random() {
    seed = (Math.imul(seed, 1664525)+1013904223) >>> 0;
    return seed/4294967296;
  }
  for (let s=256; s>=1; s/=2) {
    layer(height, width, s, Math.pow(s * 2048/width, 0.55)*0.136, random, s<=32);
    layer(color, width, s, s>32 ? 0.092 : 0.040, random, false);
    if (s%4 === 0) await yieldFrame();
  }

  // Displace a local tangent patch. The larger bowls have rims, terraced walls,
  // central peaks, a dark melt floor and a dust skirt; young impacts overprint old ones.
  function impact(lon, lat, radius, age = 0.4, type = '') {
    const tx = (lon+180)*deg, ty = (lat+90)*deg, r = radius*deg;
    const sx = Math.cos(lat*Math.PI/180);
    const reach = r*(type==='rays'?4.1:1.68);
    const x0 = Math.floor(tx-reach/sx), x1 = Math.ceil(tx+reach/sx);
    const y0 = Math.max(0,Math.floor(ty-reach)), y1 = Math.min(width/2-1,Math.ceil(ty+reach));
    const phase = random()*6.28;
    const mean = height[Math.round(ty)*width+(Math.round(tx)+width)%width];
    const power = Math.pow(r*2048/width,0.77)*(1-age*0.58);
    for (let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
      const i=y*width+((x+width)%width);
      const dx=(x-tx)*sx/r, dy=(y-ty)/r;
      const d=Math.sqrt(dx*dx+dy*dy);
      if(d>reach/r) continue;
      const angle = Math.atan2(dy,dx);
      const u = d*(1+0.023*Math.sin(6*angle+phase)+0.018*Math.sin(13*angle+phase));
      const rim = bell((u-1)/0.12), floor = clamp((0.97-u)*3.5);
      const peak = (radius>2 && type!=='basin') ? bell(u/0.157)*(type==='spire'?1.65:0.79) : 0;
      const terrace = Math.cos((u-.73)*68)*bell((u-.8)/.15)*.045;
      const shape = 0.37*rim - 0.68*floor + peak + terrace;
      height[i] = lerp(height[i],mean,floor*.66) + power*shape*(type==='basin'?0.33:0.51);
      color[i] += (rim*0.13 + bell((u-1.1)/.32)*.052 - floor*.058)*(1-age);
      if(type==='basin') color[i] = color[i]*(1-floor*.74) - floor*(.25+.02*Math.cos(dx*21));
      if(type==='rays' && u>1) {
        const k = Math.sin(angle*25+phase)+Math.cos(angle*16)+Math.cos(angle*97+.13*u);
        const rays = Math.pow(clamp(k*.32+.25),3)*clamp((4.1-u)/3);
        color[i] += rays*(.59+random()*.31);
      }
    }
  }

  impact(-91,-24,26,0.7,'basin');
  for(let i=0;i<24000;i++) {
    const size=.13+Math.pow(random(),7)*(i<240?7:i<2800?2.55:0.86);
    const lat = Math.asin(random()*2-1)*180/Math.PI;
    if(Math.abs(lat)+size*1.75<89) {
      const lon=random()*360-180, age=random();
      // Leave a younger resurfaced strip around the fragment train and a quiet
      // basin floor. Preserve the seed stream and the older scarred highlands.
      const dx=((lon+164+540)%360-180)/5.5;
      const onTrain = Math.abs(dx)<4.1+size/5.5 && Math.abs(lat+17-dx*2.2-.26*dx*dx)<6+size;
      const inSea = Math.hypot((lon+91)*.91,lat+24)<21+size;
      if(!onTrain && !inSea) impact(lon,lat,size,age);
      else if(inSea && size>.6 && size<1.75 && i%2===0) impact(lon,lat,size,.85);
      else random();
    }
    if(i%4000===0) await yieldFrame();
  }
  impact(-23,12,7.8,.04,'rays');
  impact(54,-22,10.6,.38);
  impact(67,-28,8,.09);
  impact(131,16,11.4,.09,'spire');
  for(const [lon,lat,r] of [[-138,67,7],[-95,65,9],[-71,52,4],[-111,52,4],[-87,77,3]])
    impact(lon,lat,r,.18);
  for(let i=-3;i<=3;i++) impact(-164+i*5.5,-17+i*2.2+.26*i*i,2.25-.26*Math.abs(i),.09);
  for(let i=0;i<count;i++) {
    const encoded = Math.round(clamp((height[i]+24)/48)*65535);
    pixels[i*4] = encoded >> 8;
    pixels[i*4+1] = encoded & 255;
    pixels[i*4+2] = clamp(.68+color[i]+(random()-.5)*.095)*255;
    pixels[i*4+3] = clamp(.53+height[i]*.1+color[i]*.3)*255;
  }
  return { pixels, width, height:width/2 };
}
