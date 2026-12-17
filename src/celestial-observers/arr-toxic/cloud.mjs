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
export function sampleCloud(x,y,z){
  const drift=2.7*y+.43*Math.sin(9*y)+.85*(fb(2.6*x,2.6*y,2.6*z)-.5);
  const c=Math.cos(drift),s=Math.sin(drift);
  const a=x*c-z*s,b=x*s+z*c;
  const swell=fb(3*a+.8*y,5*y,3*b-1.7);
  const curl=fb(7*a,13*y+3*swell,7*b+1.9*swell);
  const eye=.65*fb(8*a+2*curl,6*y,8*b)+.35*fb(17*a,19*y,17*b);
  const phase=17*y+9*swell+3.3*curl;
  const filaments=.5+.5*Math.sin(3.4*phase+6*eye);
  const plume=sat(.52+.32*Math.sin(phase)+.27*(curl-.5)+.12*filaments);
  const absorber=sat(.10+.78*plume*plume+.33*(eye-.38));
  const fine=.52*filaments+.48*fb(33*a+curl,48*y,33*b);
  return [absorber,plume,fine];
}
export function bake(w=640,h=320){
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
