// Seeded continuous shape. Positive radius increment is topology, not a
// texture channel. No interchange of fictitious and measured heights.
const mix=(x,y,k)=>x+(y-x)*k;
const smooth=x=>x*x*(3-2*x);
const step=(a,b,x)=>smooth(Math.max(0,Math.min(1,(x-a)/(b-a))));
function random(n){
 n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y,z,f){
 x*=f;y*=f;z*=f;
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=smooth(x-i),t=smooth(y-j),u=smooth(z-k);
 const p=i+337*j+337*337*k,q=p+337*337;
 return mix(mix(mix(random(p),random(p+1),s),mix(random(p+337),random(p+338),s),t),
   mix(mix(random(q),random(q+1),s),mix(random(q+337),random(q+338),s),t),u)-.5;
}
function twin(a,size){
 const q=Math.abs(a/size);
 // Shoulders enclose a depressed central line, with softer apron.
 return .69*(1-step(.38,1,Math.abs(q-.86)))+.22*(1-step(.5,2.9,q))-.24*(1-step(0,.55,q));
}
const belts=Array.from({length:26},(_,i)=>{
 const n=43+i*7,b=2*Math.PI*random(n),y=2*random(n+1)-1,xz=Math.sqrt(1-y*y);
 return [Math.cos(b)*xz,y, Math.sin(b)*xz, .013+.039*random(n+2), .007+.009*random(n+3),
   1.7+random(n+4)*6, .0015+.0085*Math.pow(random(n+5),2.1)];
});
export function sample(x,y,z){
 const a=noise(x,y,z,4.9),b=noise(y,z,x,11),c=noise(x,z,y,22),d=noise(y,x,z,51),e=noise(z,y,x,103);
 const grain=.0018*d+.0008*e;
 let ribbon=0,cinder=0;
 for(const [nx,ny,nz,o,wide,seed,amplitude] of belts){
  const proj=x*nx+y*ny+z*nz;
  if(Math.abs(proj-o)>.15)continue;
  const phase=(x+.48*y-.51*z)*seed;
  const w=wide*(.68+.30*Math.cos(phase)+.24*c);
  const warping=.032*a+.034*b+.016*c+.012*Math.sin(phase*4.7);
  const q=proj-o+warping;
  const weight=step(-.26,.26,a+.60*Math.sin(2.41*phase)+.36*b+.13*d);
  if(Math.abs(q)>w*4)continue;
  ribbon=Math.max(ribbon,amplitude*weight*twin(q,w));
  cinder=Math.max(cinder,weight*(1-step(w*.52,w*2.41,Math.abs(q))));
 }
 const local=step(.75,.89,z)*(1-step(.36,.57,Math.hypot(x+.010,y+.021)));
 const floor=1+.009*a+.005*b+.0019*c+grain;
 const rock=floor+ribbon*(1-local)+.013*a*(1-local);
 const tone=.61+.20*a+.19*b+.16*c+.17*d+.11*e-.33*cinder*(1-local);
 if(local<=0)return [rock,rock,rock,tone,0,0];

 // Older curved double ridges traverse the site. More than one azimuth
 // and termination; mild shear and grain continue uninterrupted through it.
 const T=(y0,tilt,f,phase,w,A)=>{
  // Irregular walls; broaden at intersections, wear down in the central
  // hollows, and split into a much weaker branch along part of each track.
  const arc=y-y0-tilt*x-.052*Math.sin(f*x+phase)-.012*b-.009*c-.006*d;
  const width=w*(.98+.30*Math.sin(13*x+phase)+.61*b+.24*c);
  const shoulder=twin(arc,width);
  const spur=.18*twin(arc-.014-.020*Math.cos(10.2*x+phase),width*.87);
  const wear=.78+.23*Math.sin(x*8+phase)+.61*b+.24*d;
  return A*(shoulder+spur*step(-.36,.36,c+.55*b))*wear;
 };
 const old=Math.max(0,T(.044,.29,9.1,1,.016,.021),
   T(-.056,.39,8.7,-.61,.013,.016),T(.137,-.63,7.3,1.7,.011,.012),
   T(-.216,-.42,11.8,.2,.010,.009));
 const tx=x+.023*c+.017*d+.009*e,ty=y+.031*b+.016*c+.009*e;
 const lobes = [
  Math.hypot((tx+.107+.37*ty)/.204,(ty+.022-.30*tx)/.181),
  Math.hypot((tx-.078-.29*ty)/.206,(ty-.016+.43*tx)/.146),
  Math.hypot((tx-.136+.39*ty)/.156,(ty-.078-.44*tx)/.113),
 ];
 const q=Math.min(...lobes)+.20*b+.155*c+.094*d+.066*e;
 const pond=local*(1-step(.69,1.18,q));
 const cut=.041*pond;
 const h=rock+local*old-cut;
 // Piecewise cover levels, feathered at uneven rocky margins. Positive
 // thickness is the only basis for the color and is independent of shadows.
 const cover=Math.max(0,1-.005+.008*b+.006*c+.0025*d+.0034*e-h)*pond;
 const thin=Math.max(0,1-.020+.011*b+.0054*c+.0021*d+.0015*e-h)*pond;
 const s=step(.00075,.014,thin);
 const f=step(.0006,.021,cover);
 return [h,h+thin,h+cover,tone+old*3.5+local*(.081*b+.13*d),s,f];
}
