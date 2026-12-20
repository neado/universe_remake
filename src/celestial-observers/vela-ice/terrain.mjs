import * as T from 'three';
export const id='vela-ice', systemId='vela-pulsar', route='deep-approach:'+id;
const pi=Math.PI,s=Math.sin,c=Math.cos,abs=Math.abs,exp=Math.exp,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const gauss=(d,w)=>exp(-((d/w)**2));
const tips=[-1.66,-.87,-.18,.52,1.35];const bulges=[.12,.15,.24,.16];
export function trace(x){
 let arc=0;for(let i=0;i<4;i++){const t=(x-tips[i])/(tips[i+1]-tips[i]);if(t>=0&&t<=1){arc=bulges[i]*4*t*(1-t);break}}
 return -.085+.19*s(x*1.48)+arc+.009*s(19*x+.5)+.003*s(45*x);
}
// The terrace train is part of the planet's one connected height field.
// Each tabular bed has a pitched top, chipped plan outline and a lower talus toe.
// Sparse longitude bins keep distant plains independent of terrace count.
const beds=Array.from({length:48},()=>[]);export const bedCount=58;
{let seed=61057;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const lobes=[[-1.10,-.74],[-.62,-.31],[-.17,.14],[.27,.62],[.69,.98]];
 for(let i=0;i<bedCount;i++){const [l,r]=lobes[i%5];let x=l+(r-l)*rnd(),side=rnd()<.64?1:-1;
  const y=trace(x)+side*(.057+.085*rnd()),le=.023+.054*rnd(),w=.011+.029*rnd(),ang=(rnd()-.5)*.92,h=.005+.016*rnd(),skew=(rnd()-.5)*.43;
  const tile={x,y,side,le,w,ca:c(ang),sa:s(ang),h,skew};const idx=t=>Math.floor((t+pi)*48/(2*pi));
  for(let j=idx(x-le-w-.03);j<=idx(x+le+w+.03);j++)beds[j]?.push(tile);}}
function terraces(x,y,op){let h=0,cap=0,toe=0;const group=beds[Math.floor((x+pi)*48/(2*pi))];if(!group)return [0,0,0];
 for(const f of group){const xx=x-f.x,yy=y-f.y-f.side*(op-1)*.021;const a=(xx*f.ca+yy*f.sa)/f.le,b=(-xx*f.sa+yy*f.ca)/f.w,c0=a+f.skew*b;
  const edge=Math.max(Math.abs(c0)*.91,Math.abs(b-.08*c0),.68*Math.abs(c0)+.51*Math.abs(b+.22*c0));if(edge>=1.18)continue;
  const deck=1-smooth(.56,1.03,edge),bank=1-smooth(.62,1.18,edge);
  h=Math.max(h,f.h*(deck*(.69+.18*c0+.12*b)+.21*bank));cap=Math.max(cap,deck);toe=Math.max(toe,bank-deck);
 }return [h,cap,toe];}
export function terrainAt(x,y,open=1){
 const D=y-trace(x),A=smooth(-1.65,-1.29,x)*(1-smooth(1.06,1.36,x));
 const breakup=.72+.14*s(x*12.7)+.09*s(26.1*x+.3)+.045*s(x*68);
 const split=(.013+.033*open)*(.87+.24*s(x*8+.7)+.10*s(x*26));
 const steps=.0025*s(76*x+7*y)+.0011*s(147*x)+.005*s(31*x+.9*s(8*x));
 const d=D+steps,wall1=gauss(d-split,.016+.012*breakup),wall2=gauss(d+split*1.23,.022+.006*c(7*x));
 const esc=(gauss(d-split-.025,.044)+gauss(d+split+.037,.048))*.28;
 const slot=gauss(d,split*.7+.0005),branch=(D+.19+.12*s(x*4.3))/.018;
 const toes=gauss(branch,1)*smooth(-.72,-.42,x)*(1-smooth(.09,.29,x));
 const spin=.0035*s(x*8+y*5)*s(14*y-3*x)+.0017*s(22*x-14*y)*s(11*y);
 const shelf=A>.001?terraces(x,y,open):[0,0,0];const spur=gauss(d-split-.041-.018*s(14*x),.019)*(.52+.48*s(19*x+1.1));const h=spin+shelf[0]+A*((.056*wall1+.041*wall2+.038*esc+.013*spur)*breakup-(.005+.014*open)*slot+.019*toes);
 return [h,A*slot,Math.min(1,A*(wall1+wall2)*.7+A*toes*.3+shelf[1]*.45+shelf[2]*.05)];
}
export function basis(){const Z=new T.Vector3(1,.28,-.14).normalize(),X=new T.Vector3(0,1,0).cross(Z).normalize(),Y=Z.clone().cross(X).normalize();return {X,Y,Z}}
const B=basis();
export function ray(x,y){return B.Z.clone().multiplyScalar(c(x)*c(y)).addScaledVector(B.X,s(x)*c(y)).addScaledVector(B.Y,s(y));}
function knots(points){const o=[points[0][0]];for(let i=1;i<points.length;i++){let [a]=points[i-1],[b,n]=points[i];for(let j=1;j<=n;j++)o.push(a+(b-a)*j/n)}return o;}
export function surface(r,lite=false){
 const xs=knots([[-pi],[-1.66,lite?13:28],[1.36,lite?70:252],[pi,lite?15:32]]);
 const ts=knots([[-1],[-.19,lite?11:23],[-.09,lite?5:18],[.09,lite?20:56],[.19,lite?5:14],[1,lite?11:23]]);
 const n=xs.length*ts.length,p=new Float32Array(n*3),b=new Float32Array(n*3),feature=new Float32Array(n*4),loc=new Float32Array(n*3),ix=[];let i=0;
 for(const x of xs){const center=trace(x);for(const t of ts){const y=center+t*(pi/2-(t<0?-1:1)*center),q=ray(x,y),hi=terrainAt(x,y,1),lo=terrainAt(x,y,0);q.toArray(loc,i*3);q.clone().multiplyScalar(r*(1+hi[0])).toArray(p,i*3);q.multiplyScalar(r*(1+lo[0])).toArray(b,i*3);feature.set([hi[1],hi[2],lo[1],lo[2]],i*4);++i;}}
 const m=ts.length;for(let j=0;j<xs.length-1;j++)for(let k=0;k<m-1;k++){let a=j*m+k;ix.push(a,a+m,a+1,a+1,a+m,a+m+1)}
 const g=new T.BufferGeometry();g.setIndex(ix);g.setAttribute('position',new T.BufferAttribute(b,3));g.computeVertexNormals();g.setAttribute('shutN',g.getAttribute('normal').clone());g.setAttribute('shut',g.getAttribute('position'));g.setAttribute('position',new T.BufferAttribute(p,3));g.computeVertexNormals();g.setAttribute('field',new T.BufferAttribute(feature,4));g.setAttribute('unit',new T.BufferAttribute(loc,3));g.computeBoundingSphere();return g;
}
export function flyby(group,r,u){
 const C=group.getWorldPosition(new T.Vector3()),x=-1.03+1.75*u; const dy=.27+.10*c(4*u);
 const dist=1+.29+2.58*(1-u)**3+1.93*u**5, camWorld=C.clone().addScaledVector(ray(x,trace(x)+dy),r*dist);
 const aim=x+.30-.24*u,lookWorld=C.clone().addScaledVector(ray(aim,trace(aim)-.011),r*clamp(1.25-dist*.22,.18,1));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),side=fwdWorld.clone().cross(B.Y).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,r*(.29+dist*.16)).addScaledVector(camUpWorld,-1.05).addScaledVector(side,-1.65);
 return {velaIce:true,camWorld,lookWorld,shipWorld,fwdWorld,camUpWorld,bank:.025*s(5*u),fov:45,thrustBoost:.12};
}
