// Local teaching model. No HRSC/MOLA samples or physical units; this is not
// a reconstruction of either Mars or the native fictional global mesh.
const clamp = t => Math.min(1, Math.max(0, t));
const smooth = (a, b, x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const mix = (a, b, t) => a + (b-a)*t;
const TAU = 2*Math.PI;
const hash = (x, y) => ((Math.imul(x ^ 0x6db7, 0x1b873593) ^ Math.imul(y ^ 0x1cc7, 0x85ebca6b)) >>> 0)/4294967295;
function noise(x, y) {
  const i=Math.floor(x), j=Math.floor(y), u=smooth(0,1,x-i), v=smooth(0,1,y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}

export const MODES = Object.freeze([
  ['image','模拟影像','影像把地面色调和阴影混在一起。先把两个暗处记下来。'],
  ['albedo','地面色调','去掉光照。暗沙仍暗；这个通道不显示阴影，也不能据此判定矿物。'],
  ['left','左侧掠光','去掉地面色调。左侧来光，坡壁投下暗影。'],
  ['right','右侧掠光','同一地形，右侧来光；阴影移到对侧，峡谷位置不动。'],
  ['height','相对高程','伪彩只显示模型相对高度。低的是峡底，不是暗沙本身。'],
].map(Object.freeze));

export const CUTS = Object.freeze([
  Object.freeze({ value: 24, title:'A 峡谷窄段' }),
  Object.freeze({ value: 63, title:'B 峡谷与暗沙' }),
]);

const centreOfSand = y => .756 + .061*(y-.58) + .010*Math.sin(TAU*(1.4*y));
export function sampleCarinaC(x, y) {
  x=clamp(x);y=clamp(y);
  const grain = noise(x*156+24.7,y*167+11.9);
  const rock = noise(x*17.5+8.4,y*22.7+5.3);
  const broad = noise(x*6.6+18.2,y*5.4+6.9);
  const ribs = Math.sin(TAU*(9*y+.9*broad+1.7*x));
  const centre = .39 + .069*Math.sin(TAU*(.82*y+.09)) + .018*Math.sin(TAU*2.5*y);
  const broadening = smooth(.18,.72,y);
  const skew = .011*ribs + .015*(rock-.5);
  const distance = Math.abs(x-centre+skew);
  const extent = .060 + .076*broadening + .009*Math.sin(TAU*2.1*y);
  const gorge = 1-smooth(.31,1.04,distance/extent);
  // Spurs and terraces vary the trench shape without copying Martian banks.
  const bench = (1-smooth(.03,.062,Math.abs(x-centre+.053)))*smooth(.51,.88,gorge)
    *smooth(.37,.51,y)*(1-smooth(.75,.94,y));
  const floor = .085*(rock-.5) + .025*(grain-.5);
  const plateau = .748 + .052*(broad-.5) + .031*(rock-.5) + .010*(grain-.5)
    + .020*Math.sin(TAU*(x*.72+y*.04));
  const z = clamp(plateau - ((.50+.102*broadening)-floor)*gorge + .104*bench);
  const ySand = y - .633;
  const sand = 1-smooth(.49,1.14,Math.hypot((x-centreOfSand(y))/.141,ySand/.223)+.23*(rock-.48));
  const strata = .5+.5*Math.sin(TAU*(z*13.8+rock*.21+.11*y));
  const dunes = Math.sin(TAU*(x*76+y*9+.47*broad+.17*rock))*.078*sand;
  const reflectance = clamp(.67 + .122*(rock-.5) + .075*(grain-.5)
    + gorge*.135*(strata-.5) - .36*sand + dunes);
  return { z, reflectance, sand, gorge, centre };
}

export function cutCarinaC(position, count=201) {
  const y=clamp(position/100), centre=sampleCarinaC(0,y).centre, sandX=centreOfSand(y);
  const vertices=Array.from({length:count},(_,i)=>sampleCarinaC(i/(count-1),y).z);
  return { y, centre, sandX, canyon:sampleCarinaC(centre,y), sand:sampleCarinaC(sandX,y), vertices };
}

// Parallel rays 27° above the panel horizon at a relative vertical scale.
// A scanline horizon gives geometric terrain occlusion. No atmosphere.
const elevation = 27*Math.PI/180;
const vertical = .22;
const lightSlope = Math.tan(elevation)/vertical;
const across = Math.cos(elevation), up = Math.sin(elevation);

export function buildCarinaCMap(width=620, height=252) {
  const count=width*height;
  const z=new Float32Array(count), albedo=new Float32Array(count), sand=new Float32Array(count);
  const west=new Float32Array(count), east=new Float32Array(count);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i, a=sampleCarinaC(i/(width-1),j/(height-1));
    z[k]=a.z;albedo[k]=a.reflectance;sand[k]=a.sand;
  }
  for(let j=0;j<height;j++){
    const row=j*width;
    let wH=-1e6,eH=-1e6;
    for(let ix=0;ix<width;ix++){
      for(let side=0;side<2;side++){
        const i=side===0?ix:width-1-ix;
        const serial=side===0?west:east;
        const sign=side===0?1:-1, k=row+i, x=i/(width-1);
        const rise=sign*x*lightSlope+z[k], horizon=side===0?wH:eH;
        const shadow=smooth(-.002,.018,horizon-rise);
        if(side===0)wH=Math.max(wH,rise);else eH=Math.max(eH,rise);
        const dx=(z[row+Math.min(width-1,i+1)]-z[row+Math.max(0,i-1)])*(width-1)*vertical*.5;
        const dy=(z[Math.min(height-1,j+1)*width+i]-z[Math.max(0,j-1)*width+i])*(height-1)*vertical*.5;
        const diffuse=Math.max(0,(sign*dx*across+up)/Math.sqrt(1+dx*dx+dy*dy));
        serial[k]=clamp((.22+.9*diffuse)*(1-.76*shadow));
      }
    }
  }
  return {width,height,z,albedo,sand,west,east};
}

const heightColors=[[.07,[19,28,77]],[.26,[31,91,119]],[.48,[70,155,151]],[.68,[174,159,105]],[.78,[234,195,133]],[.95,[253,242,206]]];
function heightColor(h) {
  for(let i=1;i<heightColors.length;i++){
    const [upper,b]=heightColors[i];
    if(h<=upper){
      const [lower,a]=heightColors[i-1],t=clamp((h-lower)/(upper-lower));
      return a.map((value,j)=>mix(value,b[j],t));
    }
  }
  return heightColors.at(-1)[1];
}

export function rasterCarinaC(map, mode) {
  const {z,albedo,sand,west,east,width,height}=map;
  const pixels=new Uint8ClampedArray(width*height*4);
  for(let k=0;k<z.length;k++){
    const i=k*4, h=z[k];
    if(mode==='height'){
      const [r,g,b]=heightColor(h), m=(h-.07)*15;
      const contour=smooth(.035,.16,Math.abs(m-Math.round(m)));
      const w=.70+.30*contour;
      pixels[i]=r*w;pixels[i+1]=g*w;pixels[i+2]=b*w;
    }else if(mode==='right'||mode==='left'){
      const w=mode==='right'?east[k]:west[k];
      pixels[i]=26+225*w;pixels[i+1]=30+204*w;pixels[i+2]=34+181*w;
    }else{
      const w=mode==='image'?.39+1.04*west[k]:1;
      const v=albedo[k]*w;
      pixels[i]=22+264*v;pixels[i+1]=18+163*v+13*sand[k];pixels[i+2]=18+90*v+13*sand[k];
    }
    pixels[i+3]=255;
  }
  return pixels;
}
