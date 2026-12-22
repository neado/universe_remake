import {heightQ} from './shore-height.mjs';
import * as T from 'three';
export const F=new T.Vector3(680,8,420).normalize(), R=F.clone().cross(new T.Vector3(0,1,0)).normalize(), U=R.clone().cross(F).normalize();
export const at=(a,b)=>F.clone().multiplyScalar(Math.cos(a)*Math.cos(b)).addScaledVector(R,Math.sin(a)*Math.cos(b)).addScaledVector(U,Math.sin(b));
const sat=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{let t=sat((x-a)/(b-a));return t*t*(3-2*t)};
export const spine=a=>.135*Math.sin(2.8*a+.24)+.071*Math.sin(7.0*a-.50)-.04;
// longitude, half-length, half-width, collapse depth, transverse offset, skew.
// One breached lake head, a choked shoulder, an unbroken central roof and
// subsidiary lateral sinks. The surface survey follows the same camera path.
export const pits=[[-1.04,.092,.060,.44,.08,.22],[-.75,.205,.092,.66,-.078,.30],[-.46,.079,.046,.4,-.012,-.38],[-.13,.265,.133,.91,-.010,-.20],[.15,.088,.057,.42,.109,.14],[.585,.306,.181,1.26,.014,.36],[.775,.111,.109,.88,-.117,-.60],[1.074,.071,.058,.50,.097,-.4],[1.366,.241,.103,.87,-.054,-.25],[1.693,.103,.052,.49,.050,.37],[1.99,.065,.049,.37,-.02,0]];
export function outline(l,b,c,w,h,off,skew){
 const x=(l-c)/w,y=(b-spine(l)-off+skew*(l-c))/h;
 return Math.hypot(x*(1+.10*Math.tanh(y)),y)+.085*Math.sin(17*l+18*b)+.074*Math.sin(39*l-29*b)+.035*Math.sin(76*b+23*l);
}
// Connected roof-collapse zone, not a texture or a tessellated network. The
// intact inter-pit saddles persist as rock bridges above a separate reservoir.
export function stratigraphy(l,b){
 const wig=Math.sin(l*13+Math.sin(b*25))*Math.sin(b*21+l*9),base=.009*Math.sin(l*8+b*10)+.006*Math.sin(b*22+Math.sin(l*7))+.0035*wig;
 const ab=b-spine(l);let depth=0,rim=0;
 for(const [c,w,h,d,off,skew] of pits){
  if(Math.abs(l-c)>1.52*w||Math.abs(ab-off+skew*(l-c))>1.52*h)continue;
  const edge=outline(l,b,c,w,h,off,skew);
  // Bench runout changes along a fault. Keep the outer crown and drainage basin.
  const bedding=.043*Math.sin(24*l+15*b)+.023*Math.sin(41*b-13*l);
  const inner=1-smooth(.43+bedding,.78+.5*bedding,edge), ledge=1-smooth(.81-.5*bedding,1.01+.35*bedding,edge), toe=1-smooth(.20,.49,edge);
  // Leeward ledges persist as high-water benches after the pool withdraws.
  const flank=.90+.11*Math.sin((l-c)/w*1.8+off*5)+.07*wig;
  depth=Math.max(depth,d*flank*(.089*inner+.047*ledge+.035*toe));
  rim=Math.max(rim,.018*Math.exp(-((edge-1.09)**2)/.029)*(1-smooth(1.25,1.42,edge)));
 }
 const channel=.007*Math.exp(-((ab/.064)**2))*smooth(-1.3,-.6,l)*(1-smooth(1.9,2.3,l));
 // Eroded shield calderas away from the active drainage; these are cold.
 const shields=[[-.74,.55,.20,.052],[-.39,.91,.128,.031],[.56,.71,.226,.067],[1.52,.44,.112,.032],[-.45,-.65,.24,.041],[.67,-.66,.16,.039]];
 let shieldsH=0;for(const [cx,cy,w,h] of shields){let k=Math.hypot((l-cx)*Math.cos(cy)*.90,b-cy)/w+.07*wig;shieldsH+=h*(Math.exp(-.9*k*k)-.62*Math.exp(-7.5*k*k))+.012*Math.exp(-((k-.62)**2)/.027);}
 const spur=.35*Math.sin(21*l)+.25*Math.sin(46*l-9*b);const scarf=.015*Math.exp(-(((ab-.21-.021*spur)/.034)**2))*smooth(-1.2,-.5,l)*(1-smooth(1.6,2.1,l));
 return base+rim+shieldsH+scarf-depth-channel;
}

// Bake only radial offsets, never images. The same topology and full model
// are used by the offline baker and for noncanonical diagnostic grids.
export function buildCrust(r,n,m,heights){
 const cells=new Uint8Array(n*m), pitch=n*4+1;
 let fine=0,medium=0;
 for(let j=0;j<m;j++){const b=((j+.5)/m-.5)*Math.PI;if(Math.abs(b)>.57)continue;
 for(let i=0;i<n;i++){const a=((i+.5)/n-.5)*2*Math.PI,ab=b-spine(a);
 for(let k=0;k<pits.length;k++){const [c,w,h,d,off,skew]=pits[k];
 if(Math.abs(a-c)>1.52*w+.018||Math.abs(ab-off+skew*(a-c))>1.52*h+.018)continue;
 const e=outline(a,b,c,w,h,off,skew);if(e<=.12||e>=1.48)continue;
 // Keep the close pass's overlapping master/choke walls at the R3 resolution;
 // other sinks retain fine rim crests, with half steps on their shoulders.
 if((k===5||k===6)&&e>.31&&e<1.32||(e>.83&&e<1.08)){cells[j*n+i]=4;break;}cells[j*n+i]=2;
 }
 const d=cells[j*n+i];if(d===4)fine++;else if(d===2)medium++;}}
 const span=(i,j)=>i>=0&&i<n&&j>=0&&j<m?cells[j*n+i]||1:1;
 // Integer lattice lookup, no floating keys and no duplicates at T-joints.
 const slots=new Int32Array(pitch*(m*4+1)), xy=[],indices=[];
 const point=(x,y)=>{const k=x+y*pitch;let h=slots[k];if(!h){xy.push(k);h=slots[k]=xy.length;}return h-1;};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
 const d=span(i,j),step=4/d,x0=4*i,y0=4*j;
 const L=span(i-1,j),T=span(i,j+1),R=span(i+1,j),B=span(i,j-1);
 for(let sy=0;sy<d;sy++)for(let sx=0;sx<d;sx++){
 const x=x0+sx*step,y=y0+sy*step;
 let l=sx===0&&L>d?L/d:1,t=sy===d-1&&T>d?T/d:1,q=sx===d-1&&R>d?R/d:1,b=sy===0&&B>d?B/d:1;
 if(l+t+q+b===4){let a=point(x,y),b=point(x,y+step),c=point(x+step,y),d=point(x+step,y+step);indices.push(a,b,c,c,b,d);continue;}
 // A center vertex is integer for d=1 or 2 (d=4 needs no finer neighbor).
 const mid=point(x+step/2,y+step/2);let first=-1,last=-1;const spoke=(a,h)=>{const v=point(a,h);if(first<0)first=v;else indices.push(mid,last,v);last=v;};
 for(let k=0;k<l;k++)spoke(x,y+step*k/l);for(let k=0;k<t;k++)spoke(x+step*k/t,y+step);for(let k=0;k<q;k++)spoke(x+step,y+step-step*k/q);for(let k=0;k<b;k++)spoke(x+step-step*k/b,y);indices.push(mid,last,first);
 }}
 if(heights&&heights.length!==xy.length)throw new Error('kep-lava height bake/topology mismatch');
 const lon=Array.from({length:pitch},(_,x)=>(x/(4*n)-.5)*2*Math.PI),lat=Array.from({length:4*m+1},(_,y)=>(y/(4*m)-.5)*Math.PI);
 const A=lon.map(a=>at(a,0)),cc=lat.map(Math.cos),ss=lat.map(Math.sin),pos=new Float32Array(xy.length*3),alt=new Float32Array(xy.length);
 for(let i=0;i<xy.length;i++){const k=xy[i],y=Math.floor(k/pitch),x=k-y*pitch;
 const h=heights?heights[i]/131072:stratigraphy(lon[x],lat[y])*smooth(.005,.27,cc[y])*smooth(0,.35,Math.PI-Math.abs(lon[x]));
 const v=A[x],cr=cc[y]*(1+h)*r,sr=ss[y]*(1+h)*r,j=i*3;pos[j]=v.x*cr+U.x*sr;pos[j+1]=v.y*cr+U.y*sr;pos[j+2]=v.z*cr+U.z*sr;alt[i]=h;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('altitude',new T.BufferAttribute(alt,1));g.setIndex(new T.BufferAttribute(new Uint32Array(indices),1));g.computeVertexNormals();
 // Normalized signed shorts are converted to [-1,1] on vertex fetch.
 const normal=g.attributes.normal.array,packed=new Int16Array(normal.length);for(let i=0;i<normal.length;i++)packed[i]=Math.round(normal[i]*32767);
 g.setAttribute('normal',new T.BufferAttribute(packed,3,true));g.userData={refinedCells:fine+medium,fine,medium};return g;
}
let cachedH;
export function crust(r,n=380,m=192){
 if(n!==380||m!==192)return buildCrust(r,n,m,null);
 if(!cachedH){const s=atob(heightQ);cachedH=new Int16Array(s.length/2);for(let i=0;i<cachedH.length;i++)cachedH[i]=s.charCodeAt(2*i)|(s.charCodeAt(2*i+1)<<8);}
 return buildCrust(r,n,m,cachedH);
}
