import * as T from 'three';
const {sin,cos,abs,exp,PI}=Math, TAU=PI*2,cl=x=>Math.max(0,Math.min(1,x)), smooth=x=>(x=cl(x),x*x*(3-2*x)),tri=x=>Math.asin(sin(x))*2/PI;
const wrap=x=>Math.atan2(sin(x),cos(x));
const rnd=x=>{let t=sin(3.19+x*91.73)*48576.44;return t-Math.floor(t)};
export const spine=x=>.14+.245*sin(2*x+.6)+.105*tri(5*x+.5)+.035*tri(13*x)+.011*tri(37*x+1.3);
const spread=x=>.027+.035*(.5+.5*sin(3*x+.4))+.055*exp(-14*(wrap(x-.77))**2);
const tip=x=>smooth((x+.4)/.55)*smooth((2.27-x)/.62);
function field(x,y){
 const a=spine(x),w=spread(x),p=wrap(x),g=tip(p);
 const raw=y-a;
 let d=abs(raw)-w,dy=Math.sign(raw),dx=-dy*(spine(x+.002)-spine(x-.002))/.004,act=.034+.07*(.5+.5*sin(x*3+.6));
 // A zipper-like branch rejoins the parent lead, leaving a long pressure island.
 const b=a+( .32+.065*tri(7*x-1))*g, br=y-b,bd=abs(br)-(.027+.008*sin(8*x))*g;
 if(g>.02 && bd<d){d=bd;dy=Math.sign(br);dx=-dy*(.59*cos(x*2)+.36*cos(5*x));act=.047*g}
 // Oblique subsidiary fractures die inland: static interior, activated at their mouths.
 for(const [anchor,sign,reach,skew] of [[-.35,1,.7,.75],[.34,-1,.61,-.48],[.92,1,.78,-.36],[1.65,-1,.52,.41],[-1.63,-1,.54,-.53],[2.55,1,.66,.41]]){
  const v=(y-spine(anchor))*sign;
  if(v<0||v>reach)continue;
  const h=wrap(x-anchor-skew*v-.050*tri(21*v+anchor)-.010*tri(61*v)),t=1-v/reach;
  const sd=abs(h)*Math.max(.36,cos(y))-.023*t;
  if(sd<d){d=sd;dx=Math.sign(h);dy=-dx*skew*sign;act=.046*t*t;}
 }
 return {d,dx,dy,act};
}
export function leadTerrain(r,sun){
 const F=sun.clone().normalize(),R=new T.Vector3().crossVectors(F,new T.Vector3(0,1,0)).normalize(),U=new T.Vector3().crossVectors(R,F).normalize();
 const dir=(x,y)=>F.clone().multiplyScalar(cos(y)*cos(x)).addScaledVector(R,cos(y)*sin(x)).addScaledVector(U,sin(y));
 const pos=[],op=[],att=[],uv=[],idx=[];
 const bank=x=>exp(-(((Math.max(0,x)-.019)/.019)**2));
 function vtx(x,y,depth=0,shard=0,bias=0){
   const f=field(x,y),c=dir(x,y),rock=.5+.5*tri(121*x+.8*tri(27*y))*tri(95*y-8*x);
   const rid=bank(f.d)*(.55+.45*tri(x*17+4*y));
   const h=depth<0?depth:.0042+.0014*sin(x*8+y*6)*cos(y)**2+.0006*tri(x*53-y*34)*cos(y)**2+.007*rid*(.33+1.1*rock)+depth;
   const mov=f.act*exp(-Math.max(f.d,0)/.14)*(.50+.5*smooth((.82+cos(x-.78))/.8));
   const L=Math.hypot(f.dx,f.dy)||1;
   const to=dir(x+mov*f.dx/L/Math.max(.36,cos(y)),Math.max(-1.567,Math.min(1.567,y+mov*f.dy/L)));
   for(const [a,z] of [[pos,c],[op,to]])a.push(z.x*r*(1+h),z.y*r*(1+h),z.z*r*(1+h));
   att.push(f.d,rid,shard+bias);uv.push(c.x,c.y,c.z);
   return pos.length/3-1;
 }
 const nx=290,ny=148, v=[], out=new Map();let number=0;
 function edge(a,b){const key=a.i<b.i?a.i+':'+b.i:b.i+':'+a.i;if(out.has(key))return out.get(key);
 const t=a.d/(a.d-b.d);const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;const z={x,y,k:vtx(x,y),base:vtx(x,y,-.002,1)};out.set(key,z);return z}
 for(let j=0;j<=ny;j++){const l=[];for(let i=0;i<=nx;i++){const x=-PI+TAU*i/nx,y=-PI/2+PI*j/ny,d=field(x,y).d;l.push({i:j*(nx+1)+i,x,y,d,k:d>=0?vtx(x,y):null});}v.push(l)}
 function face(a,b,c){let poly=[],ed=[];for(const [u,w] of [[a,b],[b,c],[c,a]]){
  if(u.d>=0)poly.push(u.k);if((u.d>=0)!==(w.d>=0)){const h=edge(u,w);poly.push(h.k);ed.push(h);}}
 for(let n=1;n<poly.length-1;n++)idx.push(poly[0],poly[n],poly[n+1]);
 if(ed.length===2){idx.push(ed[0].k,ed[1].k,ed[1].base,ed[0].k,ed[1].base,ed[0].base)}
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let a=v[j][i],b=v[j][i+1],c=v[j+1][i],d=v[j+1][i+1];face(a,c,b);face(c,d,b)}
 // Tabular pressure blocks, folded keels and floating brash. These are
 // individual solids, clustered along banks rather than a tiling of the sphere.
 for(let i=1;i<=2700;i++){
  const x=TAU*rnd(i)-PI,branch=i%4===0,near=branch?(.32+.065*tri(7*x-1))*tip(wrap(x)):0;
  const side=rnd(i+521)>.51?1:-1, width=branch?.025:spread(x),t=rnd(i+157);
  const rubble=t<.27,off=rubble?(rnd(i+71)*1.77-.885)*width:side*(width+.021+.016*tri(15*x+1))+(rnd(i+83)-.5)*.05;
  const y=spine(x)+near+off;
  if(rnd(i+660)>.53+.47*sin(17*x+3*side)*cos(9*x))continue;
  const s=(.0014+.009*rnd(i+54)**2)*(rubble?1.42:1),long=s*(1.5+3.4*rnd(i+482));
  const angle=.4*tri(6*x)+.75*(rnd(i+87)-.5), ca=cos(angle),sa=sin(angle);
  const raise=rubble?.0002:.0038+.013*rnd(i+202);
  const foot=[],top=[];const n=4+Math.floor(rnd(i+93)*4);
  for(let k=0;k<n;k++){const a=TAU*(k+.32*rnd(i+132*k))/n,xx=long*cos(a),yy=s*sin(a);const dx=xx*ca-yy*sa,dy=xx*sa+yy*ca;
  foot.push(vtx(x+dx,y+dy,-.001,1));top.push(vtx(x+dx*.91,y+dy*.92,raise+.3*xx,2));}
  for(let k=0;k<n;k++){const h=(k+1)%n;if(k>0&&k<n-1)idx.push(top[0],top[k],top[h]);idx.push(top[k],top[h],foot[h],top[k],foot[h],foot[k]);}number++;
 }
 const g=new T.BufferGeometry();for(const [k,a] of [['position',pos],['opened',op],['field',uv],['plate',att]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));g.setIndex(idx);
 return {g,count:number};
}
