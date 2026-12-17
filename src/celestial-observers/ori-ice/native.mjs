import * as T from 'three';
import {ConvexHull} from 'three/addons/math/ConvexHull.js';
export const target='ori-ice', study={route:'deep-approach:ori-ice',system:'ancient-gate'};
const V=(x,y,z)=>new T.Vector3(x,y,z);
const fract=x=>x-Math.floor(x), hash=x=>fract(Math.sin(x*36.974+7.92)*4123.774);
const owners=new WeakSet();
function icePlates(r){
 const sites=256, points=[];
 for(let i=0;i<sites;i++){
  const y=1-2*(i+.5)/sites, a=i*2.3999632297, s=Math.sqrt(1-y*y);
  const p=V(s*Math.cos(a),y,s*Math.sin(a)).add(V(hash(i)-.5,hash(i+900)-.5,hash(1500+i)-.5).multiplyScalar(.132)).normalize();
  const u=V(0,Math.abs(p.y)>.96?0:1,Math.abs(p.y)>.96?1:0).cross(p).normalize(),v=p.clone().cross(u);
  const push=q=>{q.index=points.length;points.push(q)};
  const strain=Math.sin(5*p.x+2.3*p.y)*Math.cos(4.1*p.z-2.7*p.y);
  push(p);
  if(strain>.18||hash(i+32)>.82){const k=strain>.41?4:2;for(let j=0;j<k;j++){
    const theta=(j+hash(i+23))*2.399+.7*hash(j+i*19),span=.028+.057*hash(i*9+j);
    push(p.clone().addScaledVector(u,span*Math.cos(theta)).addScaledVector(v,span*.6*Math.sin(theta)).normalize());}}
 
 }
 const n=points.length,cells=Array.from({length:n},()=>[]);
 for(const f of new ConvexHull().setFromPoints(points).faces){
  for(const e of [f.edge,f.edge.next,f.edge.prev])cells[e.head().point.index].push(f.normal.clone());
 }
 const positions=[], loose=[], attrs=[], dirs=[];
 function record(v){for(const [a,vec] of [[positions,v.p],[loose,v.q],[dirs,v.n]])a.push(vec.x,vec.y,vec.z);attrs.push(v.edge,v.seed,v.side);}
 let count=0;
 for(let i=0;i<n;i++){
  const c=points[i],seed=hash(i+30),gyre=c.y+.35*Math.sin(c.x*4.+c.z*2.8)+.14*Math.sin(9*c.z-4*c.x);
  // A deep, diagonal ocean corridor cuts across the more continuous polar pack.
  const sea=Math.abs(gyre)<.16+.11*hash(i+4)||(Math.abs(gyre)<.49&&seed<.27);
  if(sea&&seed<.70)continue;
  const iceScale=sea?.16+.37*hash(i+3):1;
  count++;
  const basis=V(0,Math.abs(c.y)>.96?0:1,Math.abs(c.y)>.96?1:0).cross(c).normalize(),basis2=c.clone().cross(basis);
  const angle=p=>Math.atan2(p.dot(basis2),p.dot(basis));
  const corners=cells[i].sort((p,q)=>angle(p)-angle(q));
  const rim=[];for(let j=0;j<corners.length;j++){
    const p=corners[j],q=corners[(j+1)%corners.length];
    const ord=(p.x<q.x),a=ord?p:q,b=ord?q:p,side=a.clone().cross(b).normalize();
    for(let k=0;k<7;k++){const f=ord?k/7:1-k/7;
      const d=a.clone().lerp(b,f).normalize();d.addScaledVector(side,Math.sin(f*Math.PI)*Math.min(.017,a.distanceTo(b)*.17)*(.62*Math.sin(51*d.x+83*d.y)+.39*Math.cos(131*d.z-71*d.x)+.25*Math.sin(169*d.x-185*d.y))).normalize();rim.push(d);}
  }
  const vertex=(d,t,h,edge,side=0)=>{const u=c.clone().lerp(d,t*.976*iceScale).normalize(), w=c.clone().lerp(d,t*(.69+.14*seed)*iceScale).normalize();return {p:u.multiplyScalar(r*(1+h)),q:w.multiplyScalar(r*(1+h)),n:d,edge,side,seed};};
  const triangle=(a,b,c)=>{record(a);record(b);record(c)};
  const height=.005+.005*seed; const center=vertex(c,0,height*1.12,1);
  function cut(d){return [vertex(d,.71,height*.98,.66),vertex(d,.90,height*(1.12+.32*Math.sin(62*d.x+84*d.z)),.23),vertex(d,.985,height*.95,.045),vertex(d,1,height*.68,0),vertex(d,1,height*.68,0,.4),vertex(d,1,-.001,0,1)];}
  const rings=rim.map(cut);
  for(let j=0;j<rings.length;j++){
   const a=rings[j],b=rings[(j+1)%rings.length];triangle(center,a[0],b[0]);
   for(const k of [0,1,2,4]){triangle(a[k],a[k+1],b[k+1]);triangle(a[k],b[k+1],b[k]);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('opened',new T.Float32BufferAttribute(loose,3));g.setAttribute('plate',new T.Float32BufferAttribute(attrs,3));g.setAttribute('field',new T.Float32BufferAttribute(dirs,3));
 return {g,count};
}
const noise=`
float hash(vec3 a){a=fract(a*.313+vec3(.31,.13,.831));a+=dot(a,a.yxz+19.19);return fract((a.x+a.y)*a.z);}
float noise(vec3 p){vec3 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),u.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),u.x),u.y),mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),u.x),mix(hash(a+vec3(0,1,1)),hash(a+vec3(1)),u.x),u.y),u.z);}
`;
const vert=`attribute vec3 opened,plate,field;uniform float opening;varying vec3 loc,wpos,rad,details;
void main(){vec3 p=mix(position,opened,opening);loc=field;details=plate;wpos=(modelMatrix*vec4(p,1.)).xyz;rad=normalize(mat3(modelMatrix)*p);gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);}`;
const frag=`varying vec3 loc,wpos,rad,details;uniform vec3 sun;`+noise+`
void main(){
 vec3 d=normalize(loc),normal=normalize(rad),eye=normalize(cameraPosition-wpos);
 vec3 facet=normalize(cross(dFdx(wpos),dFdy(wpos)));if(dot(facet,normal)<0.)facet=-facet;
 float edge=details.x,seed=details.y,wall=details.z;
 float grain=noise(d*89.)*.63+noise(d*215.)*.24+noise(d*623.)*.13;
 float drift=noise(d*12.+vec3(seed*3.));float snow=smoothstep(.32,.78,.23*seed+.54*grain+.27*drift);
 float stria=sin(dot(d,vec3(216.,44.,-56.))+6.*noise(21.*d)+6.*seed);
 float seams=1.-smoothstep(.015,.15,abs(stria));
 vec3 blue=mix(vec3(.036,.21,.28),vec3(.60,.77,.78),snow);
 vec3 ice=mix(blue,vec3(.75,.84,.79),(.19+.30*grain)*smoothstep(.10,.44,edge));
 float line=abs(noise(d*vec3(33.,17.,62.)+seed*3.)-.48);float fracture=1.-smoothstep(.001,.025,line);
 ice*=1.-.49*fracture*(.24+.76*drift)*smoothstep(.02,.24,edge);
 ice*=1.-.37*seams*(1.-snow)*smoothstep(.04,.3,edge);
 ice=mix(ice,vec3(.78,.89,.83),.54*(1.-smoothstep(.01,.15,edge)));
 ice=mix(ice,mix(vec3(.033,.19,.23),vec3(.28,.53,.49),grain),smoothstep(.12,.6,wall));
 vec3 N=normalize(mix(normal,facet,wall>.2?.97:.68)); float light=dot(N,sun);
 vec3 col=ice*(vec3(.053,.095,.14)+vec3(1.06,1.03,.91)*max(light,0.));
 col+=vec3(.14,.21,.20)*pow(max(dot(N,normalize(sun+eye)),0.),34.)*(.3+.7*(1.-snow));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const oceanV=`varying vec3 wpos,rad,loc;void main(){loc=normal;wpos=(modelMatrix*vec4(position,1.)).xyz;rad=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);}`;
const oceanF=`varying vec3 wpos,rad,loc;uniform vec3 sun;`+noise+`
void main(){vec3 d=normalize(loc),n=normalize(rad),e=normalize(cameraPosition-wpos);float N=noise(20.*d)+.24*noise(74.*d);float wave=sin(dot(d,vec3(140.,-38.,85.))+8.*N);vec3 bump=normalize(n+vec3(.025,-.013,.022)*wave);float day=max(dot(n,sun),0.);
 vec3 col=mix(vec3(.003,.027,.053),vec3(.011,.096,.128),N*.58)*(.40+.95*day)+vec3(.14,.30,.32)*pow(1.-max(dot(n,e),0.),4.)*(.18+.82*day)+vec3(.98,.83,.56)*pow(max(dot(bump,normalize(sun+e)),0.),100.)*day;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createNativeEffect({id,systemId,route,body,radius}={}){
 if(id!==target||systemId!==study.system||route!==study.route||!Number.isFinite(radius)||radius<=0||!body?.isObject3D||owners.has(body))return null;
 const host=body.userData.planetBody,sun=body.userData.sunDir;if(!host?.isMesh||!sun?.isVector3||sun.lengthSq()<1e-8)return null;
 const {g,count}=icePlates(radius), uniforms={opening:{value:0},sun:{value:sun}};
 const ice=new T.Mesh(g,new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,side:T.DoubleSide}));ice.name='Orion / divergent floes';
 const original=host.material,water=new T.ShaderMaterial({uniforms,vertexShader:oceanV,fragmentShader:oceanF});host.material=water;host.add(ice);owners.add(body);
 let dead=false;
 const read=()=>dead?null:({mode:uniforms.opening.value,plates:count,angularReach:uniforms.opening.value?[.69,.83]:[.976,.976],label:'推演 · 冰盖开度 / '+(uniforms.opening.value?'张裂 · 深水道':'压实 · 细冰缝')+' · '+count+' 块冰筏'});
 function setMode(m){if(dead||!Number.isInteger(m)||m<0||m>1)return null;uniforms.opening.value=m;return read()}
 function dispose(){if(dead)return;dead=true;ice.removeFromParent();ice.geometry.dispose();ice.material.dispose();if(host.material===water)host.material=original;water.dispose();owners.delete(body);}
 return {getReadout:read,setMode,toggle:()=>setMode(1-uniforms.opening.value),update:()=>{},dispose};
}
