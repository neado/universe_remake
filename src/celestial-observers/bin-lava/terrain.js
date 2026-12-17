// Fictional topography and two least-cost fields. Coordinates in model radii.
export const SIDE=384,SPAN=.84;
const fade=x=>x*x*(3-2*x),mix=(a,b,x)=>a+(b-a)*x;
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,t)=>fade(clamp((t-a)/(b-a)));
function hash(seed){
 let n=Math.imul(seed^(seed>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)*2.3283064365386963e-10;
}
function n(x,y,k,z=0){
 const a=x*k,b=y*k,c=z*k,i=Math.floor(a),j=Math.floor(b),l=Math.floor(c);
 const u=fade(a-i),v=fade(b-j),w=fade(c-l),p=i+j*859+l*3769,q=p+3769;
 return mix(mix(mix(hash(p),hash(p+1),u),mix(hash(p+859),hash(p+860),u),v),
   mix(mix(hash(q),hash(q+1),u),mix(hash(q+859),hash(q+860),u),v),w)-.5;
}
const lake=[[-.336,.075],[-.246,.184],[-.108,.236],[.01,.213],[.139,.25],[.206,.197],[.213,.156],[.32,.108],[.343,.009],[.277,-.047],[.244,-.163],[.181,-.156],[.078,-.207],[-.036,-.188],[-.107,-.222],[-.187,-.175],[-.286,-.168],[-.314,-.108],[-.298,-.005]];
const mesa=[[-.194,.036],[-.16,.101],[-.089,.112],[-.044,.058],[.036,.087],[.079,.056],[.147,.077],[.196,.015],[.155,-.033],[.094,-.032],[.07,-.11],[.006,-.096],[-.051,-.047],[-.124,-.063]];
function distance(x,y,poly){
 let d=1,inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const p=poly[i],a=x-p[0],b=y-p[1],u=poly[j][0]-p[0],v=poly[j][1]-p[1];
  const t=clamp((a*u+b*v)/(u*u+v*v)),dx=a-u*t,dy=b-v*t;
  d=Math.min(d,dx*dx+dy*dy);
  if((p[1]>y)!==(poly[j][1]>y)&&a<b*u/v)inside=!inside;
 }
 return Math.sqrt(d)*(inside?-1:1);
}
// Shared by the raised rock mesh and propagation mask.
export function shore(x,y){
 const u=x+.033*n(x,y,18)+.014*n(y,x,55)+.005*n(x,y,143);
 const v=y+.026*n(y-.03,x,27)+.012*n(x,y,71)+.004*n(y,x,176);
 const a=distance(u,v,lake),b=Math.min(distance(u,v,mesa),
    Math.hypot(u+.21,(v+.092)*1.55)-.023,Math.hypot((u-.123)*1.67,v-.15)-.027,
    Math.hypot((u-.179)*.88,v+.092)-.014);
 return Math.max(a,-b); // negative on mobile lake floor
}
export function lithology(x,y,z){
 const warp=n(x,y,6,z),a=x+.066*warp,b=y+.041*n(z,x,9,y);
 const f=n(a,b,4,z),h=n(b,z,13,a),k=n(a,b,37,z),r=n(z,x,75,y);
 const cliffs=1-Math.abs(2*n(a+.15*h,b,18,z));
 const tuff=smooth(.04,.2,f+.31*h+.16*k);
 const near=smooth(.81,.94,z);
 let height=.032*f+.018*h+(.009*k+.006*r+.012*cliffs*cliffs)*(.26+.74*near)+.004*tuff;
 let ash=.41+.48*f+.38*warp+.29*h+(.21*k+.12*r)*(.32+.68*near)+.17*tuff;
 if(z>.78){
  const d=shore(x,y);
  const apron=.029+.026*h+.022*k+.012*r;
  const off=.44*smooth(.001,.68*apron,d)+.56*smooth(.64*apron,apron+.015,d);
  const field=smooth(apron,.096,d);
  const lip=.011*(1-smooth(apron,.081,d))*(.62+.94*h+.49*k);
  const island=1-smooth(.13,.27,Math.sqrt(x*x+y*y));
  const crag=.018*island+.012*cliffs*cliffs+.009*r+.016*h+.013*k;
  height=mix(-.021+.0013*r,mix(lip+crag,height,field),off);
  ash=mix(.07+.07*r,mix(.39+.28*k+.21*r+.27*h+.32*warp,ash,field),off);
 }
 return [1+height,clamp(ash)];
}
// Eight-direction weighted sweeps, excluding diagonals across dry corners.
function propagate(cost,seedX,seedY,delay,rate){
 const w=SIDE,arrival=new Float32Array(w*w).fill(Infinity);
 const i=Math.floor((seedX/SPAN+.5)*w)+w*Math.floor((seedY/SPAN+.5)*w);
 if(!cost[i])throw Error('seed outside lake');
 arrival[i]=delay*w;
 for(let iteration=0;iteration<5;iteration++){
  for(const dx of [1,-1])for(const dy of [1,-1]){
   for(let y=dy===1?1:w-2;y>0&&y<w-1;y+=dy)for(let x=dx===1?1:w-2;x>0&&x<w-1;x+=dx){
    const k=y*w+x;
    if(!cost[k])continue;
    const left=k-dx,down=k-w*dy;
    const along=Math.min(arrival[left],arrival[down])+cost[k]*rate;
    const diag=Math.min(cost[left]&&cost[down]?arrival[down-dx]:Infinity,
      cost[k+dx]&&cost[down]?arrival[down+dx]:Infinity)+Math.SQRT2*cost[k]*rate;
    arrival[k]=Math.min(arrival[k],along,diag);
   }
  }
 }
 return arrival;
}
export function bake(){
 const w=SIDE,pixels=new Uint8Array(w*w*4),cost=new Float32Array(w*w);
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
  const x=((i+.5)/w-.5)*SPAN,y=((j+.5)/w-.5)*SPAN,k=j*w+i;
  const d=shore(x,y);
  if(d>=0)continue;
  const veining=n(x,y,68)+.48*n(x,y,181),ragged=n(y,x,111);
  cost[k]=1+.46*n(y,x,15)+.52*n(x,y,53)+.17*ragged+.31*smooth(-.024,0,d);
  pixels[4*k+1]=Math.round(255*smooth(0,.005,-d));
  pixels[4*k+2]=Math.round(255*clamp(.55+.76*veining+.13*ragged));
  pixels[4*k+3]=Math.round(255*(1-smooth(.007,.123,Math.abs(veining+.12*ragged))));
 }
 const north=propagate(cost,-.249,.085,0,1),south=propagate(cost,-.238,-.108,.087,.85);
 let end=0;
 for(let k=0;k<w*w;k++)if(cost[k]){
  const t=Math.min(north[k],south[k]);
  if(Number.isFinite(t))end=Math.max(end,t);
  else pixels[4*k+1]=0;
 }
 for(let k=0;k<w*w;k++)if(pixels[4*k+1])pixels[4*k]=Math.round(pixels[4*k+1]*Math.min(north[k],south[k])/end);
 return {pixels,north,south,end};
}
// Tileable grit. Sampled along three axes, independently of the basin.
export function roughness(){
 const w=256,pixels=new Uint8Array(w*w*4);
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const k=y*w+x,u=x/w,v=y/w;
  let f=0;
  for(let cells=4;cells<=128;cells*=2){
   const a=u*cells,b=v*cells,i=Math.floor(a),j=Math.floor(b),p=fade(a-i),q=fade(b-j);
   const at=(dx,dy)=>hash(((i+dx)%cells)+((j+dy)%cells)*859+cells*253);
   const h=mix(mix(at(0,0),at(1,0),p),mix(at(0,1),at(1,1),p),q)-.5;
   f+=(1-Math.abs(h*2))*.58/Math.pow(cells/4,.53);
  }
  pixels[4*k+2]=Math.round(255*clamp(f-.56));pixels[4*k+3]=255;
 }
 for(let i=0;i<w*w;i++){
  const k=i%w,j=i-k;
  pixels[4*i]=128+.49*(pixels[4*(j+(k+1)%w)+2]-pixels[4*(j+(k+w-1)%w)+2]);
  pixels[4*i+1]=128+.49*(pixels[4*((i+w)%(w*w))+2]-pixels[4*((i+w*w-w)%(w*w))+2]);
 }
 return pixels;
}

