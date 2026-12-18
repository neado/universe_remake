// Brecciated mother rock: ruled by depositional horizons cut by an oblique shear.
// There is no polar lattice, single impact centre, projected decal or extra draw.
import * as T from 'three';
const mix=(a,b,t)=>a+(b-a)*t, sat=x=>Math.min(1,Math.max(0,x));
const line=(x,keys)=>{let i=1;while(i<keys.length-1&&keys[i][0]<x)i++;
 const [x0,y0]=keys[i-1],[x1,y1]=keys[i];return mix(y0,y1,sat((x-x0)/(x1-x0)));};
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u);};
const rip=(x,y)=>.49*Math.sin(7*x+2.4*y)+.31*Math.sin(9.6*y-3.1*x)+.20*Math.sin(19.1*x+11*y);
const top=[[0,.50],[.08,.53],[.15,.74],[.24,.71],[.38,.95],[.50,.71],[.65,.73],[.72,.51],[.82,.61],[.92,.39],[1,.27]];
const bottom=[[0,-.35],[.09,-.53],[.18,-.48],[.27,-.73],[.42,-.80],[.50,-.70],[.55,-.85],[.64,-.71],[.70,-.32],[.77,-.39],[.85,-.30],[.92,-.35],[1,-.12]];
// Heights in stratigraphic coordinates. The narrow pairs straddle physical ledges.
const fullU=[0,.04,.08,.12,.16,.20,.24,.28,.32,.36,.40,.44,.48,.52,.56,.575,.592,.615,.65,.69,.73,.77,.81,.85,.89,.93,.97,1];
const fullV=[0,.045,.09,.145,.196,.217,.240,.28,.33,.383,.397,.422,.472,.52,.555,.583,.61,.675,.73,.755,.775,.81,.87,.93,.968,1];
const minerals={
 slate:new T.Color(0x73848e),schist:new T.Color(0xb6beb6),basalt:new T.Color(0x686668),
 silt:new T.Color(0xb39d85),calcite:new T.Color(0xe2d8bd),oxide:new T.Color(0x97775b),char:new T.Color(0x524c50)
};
const spike=(v,c,w)=>Math.exp(-Math.pow((v-c)/w,2));
function horizon(u,v){
 // Strike and bed thickness meander laterally, including a folded lens near the left.
 return Math.sin(Math.PI*v)*(.09*Math.sin(u*5.1+.25)+.042*Math.sin(u*11.4-2*v)+
  .09*Math.exp(-Math.pow((u-.27)/.16,2))*Math.sin(6.4*v)-.095*smooth(.578,.612,u));
}
function surface(u,v){
 const left=-1.03+.19*Math.abs(v-.46)*1.8+.054*Math.sin(9*v-.6),right=.95-.21*Math.abs(v-.55)*1.7+.058*Math.sin(10*v);
 const crooked=(.067*Math.sin(4.2*v-1.3)+.024*Math.sin(13*v+.5)+.021*Math.abs(Math.sin(15*v+.4)))*Math.sin(Math.PI*u);
 const x=mix(left,right,u)+crooked, y=mix(line(u,bottom),line(u,top),v)+horizon(u,v);
 const shoulder=.15*Math.sin(3*x+.6*y)+.09*Math.sin(5.4*y-2*x)-.16*x+.23*y;
 const ridges=1-Math.abs(Math.sin(6.2*x-8.7*y+1.35*Math.sin(3.7*x+4.3*y)));
 const wear=.047*rip(x,y)+.023*Math.sin(25*x-8*y)+.070*ridges*Math.sin(7*y+2*x);
 const flake=spike(u,.30,.21)*spike(v,.75,.19)*(.11*ridges+.08*Math.sin(8*x+4*y));
 const chip=spike(u,.76,.18)*spike(v,.27,.13)*(.11+.055*rip(x,y));
 const ledges=.125*smooth(.195,.222,v)-.08*smooth(.385,.402,v)+
   .105*smooth(.553,.585,v)-.12*smooth(.753,.778,v);
 const lens=.11*Math.exp(-Math.pow((u-.31)/.24,2))*spike(v,.443,.055);
 const fissure=spike(u,.591,.014)*(.035+.105*Math.sin(Math.PI*v));
 const breakAway=-.135*smooth(.577,.603,u)*(.29+.60*v+.23*Math.sin(8*v+.6))-fissure;
 const branch=-.085*spike((u-.295)+.40*(v-.54)+.018*Math.sin(13*v),0,.026)*spike(v,.55,.21);
 const edge=smooth(0,.1,Math.min(u,1-u,v,1-v));
 const z=.46+shoulder+wear+flake-chip+ledges+lens+breakAway+branch-.12*(1-edge);
 return [x,y,z];
}
function lithology(u,v,x,y){
 const seam=.009*Math.sin(u*7+.3)+.005*Math.sin(14*u+3*v);
 const l=v+seam, c=minerals.silt.clone();
 c.lerp(minerals.oxide,.35+.34*Math.sin(10*u+2*v)**2)
 .lerp(minerals.slate,smooth(.212,.253,l)*(1-smooth(.391,.45,l))*.89)
 .lerp(minerals.schist,smooth(.40,.442,l)*(1-smooth(.53,.60,l))*.79)
 .lerp(minerals.basalt,smooth(.57,.605,l)*(1-smooth(.735,.795,l))*.88)
 .lerp(minerals.schist,smooth(.762,.79,l)*.67);
 const pinch=.3+.7*Math.sin(3.4*u+.38)**2;
 const pale=(.60*spike(l,.222,.020)+.63*spike(l,.421,.018)*pinch+
 .76*spike(l,.758,.022)*(.45+.55*Math.sin(4*u+1)**2));
 c.lerp(minerals.calcite,sat(pale)).lerp(minerals.char,sat(.80*spike(u,.591,.015)+.27*spike(l,.384,.018)));
 const intrusions=smooth(.18,.80,rip(x*1.28+1.3,y*1.55-.1)+.36*Math.sin(8*y+3*x));
 const oxidePocket=spike(u,.22,.14)*spike(v,.71,.18)+.65*spike(u,.83,.15)*spike(v,.31,.12);
 c.lerp(minerals.basalt,intrusions*.49).lerp(minerals.oxide,sat(oxidePocket)*.58)
  .lerp(minerals.char,.42*spike((u-.295)+.40*(v-.54)+.018*Math.sin(13*v),0,.026)*spike(v,.55,.21));
 return c.multiplyScalar(.87+.17*rip(x,y)+.12*Math.sin(5*x-9*y));
}
export function faultWall(lod=0){
 const us=lod===0?fullU:lod===1?[0,.16,.31,.53,.60,.80,1]:[0,.25,.62,1];
 const vs=lod===0?fullV:lod===1?[0,.221,.41,.59,.76,1]:[0,.39,1];

 const verts=[],faces=[];const widths=us.length,heights=vs.length,front=[],back=[];
 const add=(p,c,uv)=>{let i=verts.length;verts.push({p:new T.Vector3(...p),c,uv,n:new T.Vector3()});return i;};
 const tri=(a,b,c)=>faces.push([a,b,c]);
 function quad(a,b,c,d,diag){if(diag){tri(a,b,d);tri(a,d,c);}else{tri(a,b,c);tri(b,d,c);}}
 for(let j=0;j<heights;j++){const f=[],b=[];for(let i=0;i<widths;i++){
   const u=us[i],v=vs[j],q=surface(u,v);
   if(lod===1){q[0]+=.15*q[1];q[1]=q[1]*(.73+.34*(1-u))+.14*Math.sin(4*u);q[2]+=.13*q[0];}
   if(lod===2){q[0]+=.22*q[1];q[1]=q[1]*(.48+.65*u)-.17*q[0];q[2]=q[2]*.76-.18*q[0];}
   const [x,y,z]=q,uv=[.5+.44*x,.5+.51*y];
   f.push(add([x,y,z],lithology(u,v,x,y),uv));
   b.push(add([.79*x-.10,.79*y+.028,-.77+.10*y+.07*rip(x,y)],
     minerals.basalt.clone().multiplyScalar(.69+.10*rip(x,y)),[uv[0],uv[1]+.13]));
 }front.push(f);back.push(b);}
 for(let j=0;j<heights-1;j++)for(let i=0;i<widths-1;i++){
   const diag=Math.sin(i*3.1+j*1.7)>0;
   quad(front[j][i],front[j][i+1],front[j+1][i],front[j+1][i+1],diag);
   quad(back[j][i+1],back[j][i],back[j+1][i+1],back[j+1][i],!diag);
 }
 const boundary=[];
 for(let i=0;i<widths;i++)boundary.push([i,0]);
 for(let j=1;j<heights;j++)boundary.push([widths-1,j]);
 for(let i=widths-2;i>=0;i--)boundary.push([i,heights-1]);
 for(let j=heights-2;j>0;j--)boundary.push([0,j]);
 // Duplicate only the rim normals (closed positions) for a fresh, sharp break.
 const rows=[];
 for(const w of (lod===0?[0,.075,.14,.39,.53,.56,.79,1]:[0,.37,1])){
   const row=[];
   for(const [i,j] of boundary){
     const v=verts[front[j][i]],b=verts[back[j][i]],p=v.p.clone().lerp(b.p,w);
     const swell=(w===0||w===1)?0:Math.sin(w*Math.PI)*(.15+.044*rip(p.x,p.y))+
       .065*spike(w,.39,.15)-.05*spike(w,.54,.068);
     const radial=new T.Vector2(p.x,p.y).normalize();p.x+=swell*radial.x;p.y+=swell*radial.y;
     const sx=us[i],sv=vs[j];const c=lithology(sx,sv,p.x,p.y);
     c.lerp(minerals.basalt,.43+.36*w).lerp(minerals.char,.27*spike(w,.53,.04));
     c.lerp(minerals.oxide,.40*spike(sv,.33,.12)*spike(w,.58,.26));
     c.multiplyScalar(.81+.13*rip(p.x+w,p.y));
     row.push(add(p.toArray(),c,[v.uv[0]+.2*w,v.uv[1]+.31*w]));
   }rows.push(row);
 }
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<boundary.length;i++){
   const b=(i+1)%boundary.length;quad(rows[j][b],rows[j][i],rows[j+1][b],rows[j+1][i],(i+j)%2===0);
 }
 for(const [a,b,c] of faces){
  const n=verts[b].p.clone().sub(verts[a].p).cross(verts[c].p.clone().sub(verts[a].p));
  for(const i of [a,b,c])verts[i].n.add(n);
 }
 for(const v of verts)v.n.normalize();
 const p=[],n=[],color=[],uv=[];
 for(const t of faces)for(const i of t){const v=verts[i];p.push(...v.p.toArray());n.push(...v.n.toArray());color.push(v.c.r,v.c.g,v.c.b);uv.push(...v.uv);}
 const g=new T.BufferGeometry();
 for(const [k,a,stride] of [['position',p,3],['normal',n,3],['color',color,3],['uv',uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,stride));
 g.computeBoundingSphere();return g;
}
