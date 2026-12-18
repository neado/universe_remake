// Deterministic unit-sphere field; all angular scales and optical depths are fictional.
export const id='arr-toxic',systemId='arrakis-dune',route='deep-approach:'+id;
export const bands=Object.freeze([
  Object.freeze({nm:550,coefficient:.18,label:'琥珀云顶 · 可见光 550 nm'}),
  Object.freeze({nm:365,coefficient:1.72,label:'云顶吸收带 · 365 nm 假彩'})
]);
const sat=x=>Math.min(1,Math.max(0,x)), lerp=(a,b,t)=>a+(b-a)*t;
export function transmission(column,mode,cosine=1){return Math.exp(-bands[mode].coefficient*column/Math.max(.2,Math.abs(cosine)));}
function hash(x,y,z){
  let h=Math.imul(x^1937,374761393)^Math.imul(y^8761,668265263)^Math.imul(z^4753,1274126177);
  h=Math.imul(h^(h>>>13),2246822519);return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const f=x-i,g=y-j,h=z-k, s=f*f*(3-2*f),t=g*g*(3-2*g),u=h*h*(3-2*h);
  const row=(y,z)=>lerp(hash(i,y,z),hash(i+1,y,z),s);
  return lerp(lerp(row(j,k),row(j+1,k),t),lerp(row(j,k+1),row(j+1,k+1),t),u);
}
function fb(x,y,z){return .58*noise(x,y,z)+.27*noise(2*z+4,2*x+7,2*y+1)+.15*noise(4*y-8,4*z,4*x+2);}
// The low deck and lofted streaks both originate in the SAME distorted flow domain.
// Twist on the unit sphere, so the survey vortex crosses no equirectangular texture seam.
export const eyeAxis=Object.freeze([.64,.195,.743]);
const satStep=(a,b,t)=>{let v=sat((t-a)/(b-a));return v*v*(3-2*v)};
// Detached anvils are local streamlines, not concentric rings. Radius, pitch,
// radial cross section and position vary separately along each ridge.
const anvils=[
  [-2.50,1.80,.220,.143,.073,.64], [.05,.99,.296,-.106,.096,2.8],
  [1.87,.69,.280,.092,.055,4.9], [-.72,1.19,.530,-.115,.067,1.8]
];
function foldedArc(theta,r,rough,crimp){
 let top=0;
 for(const [center,span,r0,pitch,depth,phase] of anvils){
   const a=theta-center,da=a>Math.PI?a-2*Math.PI:a < -Math.PI?a+2*Math.PI:a;
   const u=da/span;if(Math.abs(u)>=1)continue;
   const taper=1-satStep(.55,1,Math.abs(u));
   const ridge=r0+pitch*u+.030*Math.sin(3.6*u+phase)+.042*rough;
   const breadth=depth*(.39+.62*taper)*(.86+.32*Math.sin(4.2*u+phase)+.58*crimp);
   const q=(r-ridge)/Math.max(.008,breadth);
   // Upwind face is steep; the leeward side detaches into puffs.
   const flank=q<0?1.45:.78;
   const core=1-satStep(.14,1.0,Math.abs(q)*flank);
   top=Math.max(top,core*taper*sat(.85+rough+crimp*.73));
 }
 return top;
}
export function sampleCloud(x,y,z){
  const ex=.640217,ey=.195066,ez=.743252;
  const eastX=-.757678,eastZ=.652630;
  const a=x*eastX+z*eastZ,b=-.12730*x+.98078*y-.14780*z;
  const front=x*ex+y*ey+z*ez;
  const radial=Math.hypot(a*1.02,b*1.54);
  const dis=fb(x*7,y*7,z*7)-.5;
  const r=radial+.021*dis;
  // Curved, unevenly wound inflow converges onto a bounded eye. No pasted eye sprite.
  const curl=front>.1?1.82*Math.exp(-5.2*r*r)*(1-satStep(.60,.95,r)):0;
  const cc=Math.cos(curl),ss=Math.sin(curl);
  let yy=y+(b*(cc-1)+a*ss/1.54)*.92;
  let xx=x+(a*(cc-1)-b*1.54*ss)*eastX,zz=z+(a*(cc-1)-b*1.54*ss)*eastZ;
  const sw=fb(4*xx,6*yy,4*zz), ripple=fb(11*xx+4*sw,20*yy+1.7*sw,11*zz);
  const shear=yy+.09*(sw-.49)+.027*(ripple-.47)+.042*Math.sin(3.2*xx-4.4*zz);
  const q=2.45*xx+.85*Math.sin(3*zz+9*shear)+1.32*ripple;
  const e=fb(9*xx+q,58*shear+1.8*q,9*zz-q);
  const thread=fb(20*xx-q,133*shear+4.4*e,22*zz+q);
  const feather=1-satStep(.022,.21,Math.abs(e-.49+.13*(thread-.48)));
  const jet=.52+.22*Math.sin(17.7*shear+3.1*sw)+.11*Math.sin(32*shear-2.2*ripple)+.23*(sw-.50);
  const clear=front>0?1-satStep(.062,.123,r):0;
  const storm=satStep(.15,.58,front)*(1-satStep(.54,.85,r));
  const eddy=fb(a*13.5+4*ripple,2*b*8.5+3.8*sw,z*6);
  const localDeck=.43+.35*(sw-.5)+.33*(eddy-.48)+.30*(e-.5)+.18*(thread-.46)
       +.085*Math.sin(15*shear+5*sw)-.40*clear;
  const plume=sat(lerp(.11+.68*jet+.75*(e-.46)+.34*(thread-.46),localDeck,storm));
  const haze=sat(.22+.49*(1-jet)+.44*(sw-.48)+.33*(1-plume)+.23*clear);
  const fray=fb(a*32+2.4*sw,b*37+1.7*ripple,z*11)-.48;
  const top=foldedArc(Math.atan2(1.54*b,1.02*a),r,dis,fray);
  const cirri=sat(lerp(satStep(.39,.76,.4*ripple+.6*thread)*feather*(.38+.77*jet),top,storm));
  return [haze,plume,cirri];
}
export function bake(w=768,h=384){
  const data=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++){
    const lat=(j+.5)/h*Math.PI-Math.PI/2, y=Math.sin(lat), r=Math.cos(lat);
    for(let i=0;i<w;i++){
      const lon=(i+.5)/w*2*Math.PI,x=-r*Math.cos(lon),z=r*Math.sin(lon);
      const p=(j*w+i)*4, v=sampleCloud(x,y,z);
      for(let k=0;k<3;k++)data[p+k]=Math.round(v[k]*255);
      data[p+3]=255;
    }
  }return data;
}
