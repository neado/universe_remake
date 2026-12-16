export const ECHO_I = 'smirror-i';
export const PARENT = 'sanctum-mirror';
export const SYSTEM = 'elysian-sanctum';

export const SOURCES = Object.freeze([
  ['NASA / Galileo · 木卫二成对冰脊', 'https://science.nasa.gov/science-research/3d-view-of-double-ridges-on-europa/'],
  ['NASA / Cassini · 土卫二平行冰沟', 'https://science.nasa.gov/photojournal/frozen-fractures/'],
]);
export const BOUNDARY = 'Echo I 是苍穹圣殿星系的虚构天然卫星。这里的地形、照明与相对高差是游戏模型；木卫二和土卫二只作外形与观察方法类比。交切关系不提供绝对年代，也不能证明地下海洋或具体成分。';
export const ECHO_SUN = [-.59, .43, .68];
// Fixed world azimuths, at the same 9° altitude above the diagnostic site.
export const LIGHT_ANGLE = 9;
export const SECTIONS = Object.freeze({
  twins: { label: 'A · 双脊与中槽', latitudeY: -.30, description: '双峰之间是凹槽，而非一条颜色线。反向照明时，槽两侧的明暗互换。' },
  crossing: { label: 'B · 交切带', latitudeY: .27, description: '在这个模型中，老脊在两侧被截断；这只能判断此处的相对顺序。' },
});

export function echoIdentity(system, target) {
  const body = target?.body ?? target;
  if (system?.id !== SYSTEM || system.isCatalogPreset !== true ||
      target?.id !== ECHO_I || body?.id !== ECHO_I || target.parentId !== PARENT ||
      target.isMoon !== true || target.procedural || body.procedural || target.isStar || body.isStar ||
      (target.systemId != null && target.systemId !== SYSTEM) ||
      (body.systemId != null && body.systemId !== SYSTEM) ||
      (body.parentId != null && body.parentId !== PARENT) ||
      (target.route != null && target.route !== 'atlas-orbit:' + ECHO_I)) return null;
  return system.planets?.find(p => p.id === PARENT && p.moons?.some(m => m.id === ECHO_I)) ?? null;
}
const clamp = x => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const gauss = x => Math.exp(-x * x);
function h(x, y, z) {
  let a = Math.imul(x, 0x55ccfabc) ^ Math.imul(y, 0x387afb43) ^ Math.imul(z, 0x6ed9eba1);
  a = Math.imul(a ^ a >>> 16, 0x45d9f3b);
  return ((a ^ a >>> 16) >>> 0) / 4294967295;
}
function noise(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
  const u = smooth(0, 1, x-a), v = smooth(0, 1, y-b), w = smooth(0, 1, z-c);
  return mix(mix(mix(h(a,b,c),h(a+1,b,c),u),mix(h(a,b+1,c),h(a+1,b+1,c),u),v),
    mix(mix(h(a,b,c+1),h(a+1,b,c+1),u),mix(h(a,b+1,c+1),h(a+1,b+1,c+1),u),v),w);
}
export function sutureCenter(y) {
  return -.055 + .27*y + .14*Math.sin(3.3*y+.06) + .046*Math.sin(9*y+.34);
}
const older = [
  [-.64,.22,.047, 1.3, .80], [-.31,-.17,.080, 0.4, .68], [-.09,.18,.032, 1.9, .57],
  [.14,.49,.088, -.4, .95], [.38,.29,.066, 1.1, .9], [.57,.10,.048, 2.0, .63],
  [.71,-.31,.048, 1.2, .41],
];
const scars = [
  [-.52,.18,.105,.7], [-.62,-.42,.052,.39], [.48,.48,.061,.35],
  [.64,-.36,.14,.66], [.19,-.64,.037,.45], [-.69,.38,.044,.4],
];
// One sealed synthetic terrain. R: normalized elevation, G: albedo,
// B: dark granular confining material, A: regional crevasse occlusion.
export function sampleEchoTerrain(x, y, z, out = new Float32Array(4)) {
  const small = noise(x*83+2,y*83-7,z*83+3);
  const middle = noise(x*38-2,y*38+5,z*38);
  const broad = noise(x*7.2,y*8.8,z*7.6);
  const terrace = noise(x*15-3,y*19+4,z*14+8);
  const front = smooth(-.34,.25,z);
  const delta = x - sutureCenter(y) + .013*(terrace-.5) + .005*(middle-.5);
  const w = .017 + .008*gauss((y+.28)/.51) + .004*Math.sin(9*y);
  const s = smooth(-.99,-.82,y)*(1-smooth(.78,1,y))*front;
  const segments = .69 + .31*noise(8*x+4,20*y,8*z);
  const stepped = smooth(.25,.65,noise(13*x+6,23*y-6,9*z));
  const collapse = .20+.80*smooth(.17,.37,Math.abs(y+.03));
  const crestL = gauss((delta+w)/(.012+.004*small));
  const crestR = gauss((delta-w*(1.04+.22*stepped))/(.013+.006*terrace));
  const cleft = gauss(delta/(.011+.003*middle));
  const spread = gauss(delta/(w*2.85));
  let relief = s*segments*(.94*crestL*(.66+.34*collapse) + 1.02*crestR - .36*cleft + .13*spread);
  let lineDark = s*(.45*cleft + .21*spread)*(.59+.41*stepped);
  let seams = 0;
  for (const [k, slope, curve, phase, q] of older) {
    const offset = y - k - slope*x - curve*Math.sin(5*x+phase) + (middle-.5)*.018;
    const available = 1 - .96*spread*s;
    const strength = q * (.48+.52*noise(x*14+phase,y*12,z*8)) *
      ( .45 + .55*front ) * smooth(-1.01,-.75,x) * (1-smooth(.66,.99,x)) * available;
    const vein = gauss(offset/(.014+.006*terrace));
    const edges = gauss((Math.abs(offset)-.023)/.012);
    relief += (.37*edges-.21*vein)*strength;
    seams += vein*strength;
  }
  const branch = x - .53 + .22*y + .062*Math.sin(6*y);
  const branchMask = front*smooth(-.80,-.53,y)*(1-smooth(-.02,.42,y));
  relief += .28*branchMask*gauss((Math.abs(branch)-.016)/.013);
  seams += .55*branchMask*gauss(branch/.018);

  let pits=0;
  for (const [x0,y0,r,q] of scars) {
    const dx=(x-x0)*1.08,dy=y-y0;
    const rr=Math.hypot(dx,dy)/r + (middle-.5)*.14 + (terrace-.5)*.14;
    const rim=gauss((rr-1)/.20)*(1-.44*clamp(10*dx-5*dy));
    const inside=(1-smooth(.60,1,rr)) * front * q;
    relief += .26*q*rim*front - .28*inside;
    pits += .16*inside;
  }
  // Separate the smoother southern sheet from broken blocks on the old,
  // north-eastern ice. These are fictional morphological regions, not minerals.
  const lithology = smooth(.39,.68,.65*broad+.35*terrace);
  const blockMask= smooth(.05,.51,y)*smooth(-.03,.58,x)*front;
  const terraced = blockMask * (.32*gauss((terrace-.46)/.075) - .45*gauss((terrace-.29)/.071));
  relief += (broad-.47)*.34+(terrace-.49)*.19+(small-.52)*(.055+blockMask*.14)+terraced;
  lineDark += seams*.48+blockMask*.14;
  out[0]=clamp(.41+.38*relief);
  out[1]=clamp(.72+(broad-.50)*.27+(terrace-.50)*.15+(small-.5)*.105
    -.18*lineDark-.31*lithology-.13*pits+.085*s*(crestL+crestR));
  out[2]=clamp(.08+lineDark*.90+lithology*.29+pits*.39+blockMask*.12);
  out[3]=clamp(.23*seams+.40*s*cleft+pits+.19*blockMask);
  return out;
}
export const ECHO_HEIGHT = .037;
export function reliefProfile(key, count = 121) {
  const spec = SECTIONS[key];
  if (!spec || !Number.isInteger(count) || count<2 || count>1001) throw new RangeError('Echo I profile: invalid section');
  const y=spec.latitudeY, center=sutureCenter(y), samples=[];
  for(let i=0;i<count;i++){
    const offset=-.18+.36*i/(count-1), x = center+offset;
    const z = Math.sqrt(Math.max(0,1-x*x-y*y));
    const [height, albedo] = sampleEchoTerrain(x,y,z);
    samples.push({offset, altitude: (height-.41)*ECHO_HEIGHT, albedo});
  }
  return samples;
}
let baked;
export function echoPixels() {
  if (baked) return baked;
  const width=1024,height=512, pixels=new Uint8Array(width*height*4), values=new Float32Array(4);
  const ux=new Float64Array(width), uz=new Float64Array(width);
  for(let i=0;i<width;i++){
    const lon=2*Math.PI*((i+.5)/width-.5);ux[i]=Math.sin(lon);uz[i]=Math.cos(lon);
  }
  for(let j=0;j<height;j++){
    const lat=Math.PI*((j+.5)/height-.5), c=Math.cos(lat),y=Math.sin(lat);
    for(let i=0;i<width;i++){
      sampleEchoTerrain(c*ux[i],y,c*uz[i],values);
      const k=(j*width+i)*4;
      for(let ch=0;ch<4;ch++)pixels[k+ch]=Math.round(values[ch]*255);
    }
  }
  baked={width,height,pixels};
  return baked;
}
