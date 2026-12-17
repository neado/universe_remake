// Two snapshots of a fictional volcanic basin, not a forecast for Vela.
export const target = 'vela-lava', system = 'vela-pulsar', route = 'deep-approach:vela-lava';
export const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const ages = Object.freeze([1,16]); // model hours
export const kappa = 8e-7; // m^2/s, illustrative constant thermal diffusivity
export const coolingScale = hours=>2*Math.sqrt(kappa*3600*hours); // characteristic diffusion length, not literal crust depth
const seeds=Array.from({length:89},(_,i)=>{
  const y=1-(2*i+1)/89, a=i*2.399963229728653, r=Math.sqrt(1-y*y);
  return [r*Math.cos(a),y,r*Math.sin(a)];
});
export function plateAt(x,y,z) {
  // Geodesic nearest-neighbour boundaries on a distorted unit sphere; no UV seam.
  let X=x+.042*Math.sin(7*y+3*z)+.019*Math.sin(16*z-6*x);
  let Y=y+.039*Math.sin(5*z-5*x)+.014*Math.cos(17*x+7*y);
  let Z=z+.04*Math.cos(6*x+4*y)+.016*Math.sin(15*y-3*z);
  const l=Math.hypot(X,Y,Z); X/=l;Y/=l;Z/=l;
  let a=-2,b=-2,id=0;
  seeds.forEach(([sx,sy,sz],i)=>{const v=X*sx+Y*sy+Z*sz;if(v>a){b=a;a=v;id=i;}else if(v>b)b=v;});
  return {distance:clamp((a-b)*19.4),id, tilt: Math.sin(73.19*id), basin: clamp(.5+.3*Math.sin(x*4.3-y*3.2+z*.7)+.2*Math.cos(z*6.4+x*3))};
}
export function opening(mode,basin){ return (.13+.33*basin)*(mode===0?1:.21); }
