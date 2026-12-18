import * as T from 'three';
export const F=new T.Vector3(680,8,420).normalize(), R=F.clone().cross(new T.Vector3(0,1,0)).normalize(), U=R.clone().cross(F).normalize();
export const at=(a,b)=>F.clone().multiplyScalar(Math.cos(a)*Math.cos(b)).addScaledVector(R,Math.sin(a)*Math.cos(b)).addScaledVector(U,Math.sin(b));
const sat=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{let t=sat((x-a)/(b-a));return t*t*(3-2*t)};
export const spine=a=>.135*Math.sin(2.8*a+.24)+.071*Math.sin(7.0*a-.50)-.04;
export const pits=[[-1.01,.10,.13,.70],[-.70,.22,.17,.92],[-.38,.12,.085,.81],[-.08,.185,.122,1.02],[.22,.12,.09,.82],[.54,.31,.16,1.04],[.98,.173,.112,.95],[1.35,.23,.16,1.08],[1.72,.14,.067,.72],[1.98,.09,.07,.8]];
// Connected roof-collapse zone, not a texture or a tessellated network. The
// intact inter-pit saddles persist as rock bridges above a separate reservoir.
export function stratigraphy(l,b){
 const wig=Math.sin(l*13+Math.sin(b*25))*Math.sin(b*21+l*9),base=.009*Math.sin(l*8+b*10)+.006*Math.sin(b*22+Math.sin(l*7))+.0035*wig;
 const ab=b-spine(l);let depth=0,rim=0;
 for(const [c,w,h,d] of pits){
  let x=(l-c)/w,y=(ab+.018*Math.sin(13*c)+.27*(l-c))/h;
  let edge=Math.hypot(x,y)+.084*Math.sin(10*l+14*b)+.075*Math.sin(35*l-25*b)+.039*Math.sin(71*b+17*l);
  const inner=(1-smooth(.62,1.025,edge)), tier=(1-smooth(.84,1.12,edge)), talus=(1-smooth(.37,.78,edge));
  depth=Math.max(depth,d*(.088*inner+.030*tier+.054*talus));rim=Math.max(rim,.014*Math.exp(-((edge-1.12)**2)/.043));
 }
 const channel=.019*Math.exp(-((ab/.053)**2))*smooth(-1.3,-.6,l)*(1-smooth(1.9,2.3,l));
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
