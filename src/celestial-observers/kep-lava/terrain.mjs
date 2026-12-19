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
export function crust(r,n=380,m=192){
 const pos=[],val=[],ix=[], extra=new Map(), cells=new Uint8Array(n*m);
 // Keep the original grid away from the vent system. Refine ONLY cells on
 // the surveyed walls, connecting each fine boundary to its coarse neighbor.
 const vertex=(X,Y)=>{const a=(X/(4*n)-.5)*2*Math.PI,b=(Y/(4*m)-.5)*Math.PI,p=at(a,b);
 const h=stratigraphy(a,b)*smooth(.005,.27,Math.cos(b))*smooth(0,.35,Math.PI-Math.abs(a));
 pos.push(p.x*r*(1+h),p.y*r*(1+h),p.z*r*(1+h));val.push(h);return val.length-1;};
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)vertex(4*i,4*j);
 const point=(x,y)=>{if(!(x%4||y%4))return y/4*(n+1)+x/4;
 const key=y*(4*n+1)+x;if(!extra.has(key))extra.set(key,vertex(x,y));return extra.get(key);};
 for(let j=0;j<m;j++){const b=((j+.5)/m-.5)*Math.PI;
 if(Math.abs(b)>.57)continue;
 for(let i=0;i<n;i++){const a=((i+.5)/n-.5)*2*Math.PI,ab=b-spine(a);
 for(const [c,w,h,d,off,skew] of pits){if(Math.abs(a-c)>1.52*w+.018||Math.abs(ab-off+skew*(a-c))>1.52*h+.018)continue;
 const e=outline(a,b,c,w,h,off,skew);if(e>.12 && e<1.48){cells[j*n+i]=1;break;}}}}
 const refined=(i,j)=>i>=0&&i<n&&j>=0&&j<m&&cells[j*n+i], quad=(x,y,k)=>{let a=point(x,y),b=point(x,y+k),c=point(x+k,y),d=point(x+k,y+k);ix.push(a,b,c,c,b,d);};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const X=4*i,Y=4*j;
 if(refined(i,j)){for(let h=0;h<4;h++)for(let w=0;w<4;w++)quad(X+w,Y+h,1);continue;}
 const steps=[refined(i-1,j),refined(i,j+1),refined(i+1,j),refined(i,j-1)];
 if(!steps.some(Boolean)){quad(X,Y,4);continue;}
 const ring=[],cx=point(X+2,Y+2);for(const [k,[dx,dy,ux,uy]] of [[0,0,0,1],[0,4,1,0],[4,4,0,-1],[4,0,-1,0]].entries())
 for(let h=0;h<4;h+=steps[k]?1:4)ring.push(point(X+dx+ux*h,Y+dy+uy*h));
 for(let k=0;k<ring.length;k++)ix.push(cx,ring[k],ring[(k+1)%ring.length]);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('altitude',new T.Float32BufferAttribute(val,1));g.setIndex(ix);g.computeVertexNormals();
 g.userData.refinedCells=cells.reduce((a,b)=>a+b,0);return g;
}
