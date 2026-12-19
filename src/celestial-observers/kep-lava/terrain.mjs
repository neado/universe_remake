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
  const inner=1-smooth(.43,.78,edge), ledge=1-smooth(.81,1.01,edge), toe=1-smooth(.20,.49,edge);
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
 const pos=[],val=[],ix=[];
 for(let j=0;j<=m;j++){const b=(j/m-.5)*Math.PI,cb=Math.cos(b);for(let i=0;i<=n;i++){const a=(i/n-.5)*2*Math.PI;let h=stratigraphy(a,b);h*=smooth(.005,.27,cb)*smooth(0,.35,Math.PI-Math.abs(a));const p=at(a,b);pos.push(p.x*r*(1+h),p.y*r*(1+h),p.z*r*(1+h));val.push(h);}}
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i;ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('altitude',new T.Float32BufferAttribute(val,1));g.setIndex(ix);g.computeVertexNormals();return g;
}
