import {SphereGeometry,Float32BufferAttribute,ShaderMaterial,Vector3,DataTexture,RGBAFormat,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter} from 'three';
import {terrainGrid} from './terrain-grid.mjs';
export const id='arr-moon',route='deep-approach:arr-moon',system='arrakis-dune';
const owners=new WeakSet(),clamp=x=>Math.max(0,Math.min(1,x)),sq=x=>x*x;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const up=new Vector3(0,1,0);
// Deliberately sparse geography: one young compound basin, three broad older scars,
// a few secondaries, not a Fibonacci field of uniformly distributed cookie cutters.
const sites=[[-.90,.30,.30,.43,1],[-.98,-.12,-.31,.22,2],[-.42,-.62,.64,.17,4],[-.1,.78,.61,.24,2.8],
 [.72,-.37,.48,.32,5],[.5,.3,-.75,.24,.7],[.05,-.91,-.3,.19,6],[-.51,.77,-.40,.1,3],
 [-.46,-.18,.87,.095,4.7],[-.19,-.33,.93,.05,2.1],[-.38,-.34,.86,.06,1.5],[-.47,.77,.38,.065,4],[-.73,-.61,-.24,.06,7],
 [.8,.5,.3,.08,3],[.39,-.8,-.45,.11,2]];
const basins=sites.map(([x,y,z,r,k],i)=>{const n=new Vector3(x,y,z).normalize(),u=up.clone().cross(n).normalize(),v=n.clone().cross(u);return {n,u,v,r,k,i}});
const gauss=x=>Math.exp(-x*x);
const ad=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// These families have unequal runout, deposition width and azimuth. The broad
// north-east train bifurcates and the far rays cut across other basins.
const trains=[[.10,.135,3.7,1],[.37,.063,3.2,.62],[-.20,.076,3,.59],[2.69,.16,2.65,.88],[-1.61,.115,2.9,.92],[-1.34,.052,3.1,.64],[1.08,.10,2.25,.52]];
const frac=x=>x-Math.floor(x);
function stone(x,y,z,scale){
 const X=x*scale,Y=y*scale,Z=z*scale,i=Math.floor(X),j=Math.floor(Y),k=Math.floor(Z),a=smooth(0,1,X-i),b=smooth(0,1,Y-j),c=smooth(0,1,Z-k);
 const h=(dx,dy,dz)=>{let v=Math.imul(i+dx,374761393)+Math.imul(j+dy,668265263)+Math.imul(k+dz,1274126177);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295};
 const bottom=(1-b)*((1-a)*h(0,0,0)+a*h(1,0,0))+b*((1-a)*h(0,1,0)+a*h(1,1,0)),top=(1-b)*((1-a)*h(0,0,1)+a*h(1,0,1))+b*((1-a)*h(0,1,1)+a*h(1,1,1));return (bottom*(1-c)+top*c)-.5;
}
export function relief(x,y,z){
 const broken=stone(x,y,z,19),facet=stone(x+.13,y,z,45),shatter=stone(x,y+.31,z,92);
 const upland=Math.sin(3.8*x+3.4*y-2.7*z+.5*Math.sin(6*y))*.5+.5,fold=Math.sin(8.2*x+5.4*z+3.1*y);
 let h=.009*(upland-.5)+.0045*fold+.0025*Math.sin(18*x-11*y+2*fold)*Math.cos(13*z+3*x)+.019*broken+.010*facet+.004*shatter;
 let ray=0,floor=0,wall=0,blocks=0;
 for(const {n,u,v,r,k,i} of basins){
  const dp=Math.min(1,x*n.x+y*n.y+z*n.z),dist2=2*(1-dp);
  if(dist2>sq((i?1.34:3.7)*r))continue;
  let a=Math.atan2(x*v.x+y*v.y+z*v.z,x*u.x+y*u.y+z*u.z);
  const lip=1+.064*Math.sin(3*a+k)+.037*Math.cos(5*a-.4*k)+.018*Math.sin(9*a+2*k);
  const t=Math.sqrt(Math.max(0,dist2))/(r*lip);
  const slump=.5+.5*Math.cos(a-.72*k),wf=1-smooth(.42,.72,t);
  if(t<1.38){
   // Three unequal shelves, asymmetric rim failure and a central ridge made of
   // two masses. Heights produce vertex displacement, normals and real silhouette.
   const b0=.46+.06*Math.sin(2*a+k)+.070*broken,b1=.63+.080*slump+.035*Math.sin(4*a)+.060*facet,b2=.83+.059*Math.cos(3*a)+.055*broken;
   const terraces=.075*smooth(b0,b0+.048,t)+.089*smooth(b1,b1+.038,t)+.106*smooth(b2,b2+.047,t);
   const breached=1-.81*gauss(ad(a,-1.25)/.28)-.55*gauss(ad(a,1.98)/.18);
   const rim=gauss((t-.995-.029*broken)/(.061+.06*slump))*(.072+.091*(1-slump))*breached*(1+.75*facet+.66*broken);
   const crown=gauss((t-1.01)/.09)*(.010*Math.sin(13*a+k)+.007*Math.cos(21*a));
   const px=x*u.x+y*u.y+z*u.z,py=x*v.x+y*v.y+z*v.z;
   const peak=(ox,oy,wx,wy,ht)=>{const X=(px/r-ox)/wx,Y=(py/r-oy)/wy;return ht*Math.max(0,1-Math.max(Math.abs(X+.30*Y),Math.abs(Y-.38*X),Math.abs(.85*X-.72*Y)))};
   const massif=i===0?Math.max(peak(-.11,.07,.21,.31,.205),peak(.049,-.03,.18,.18,.147),peak(-.24,-.06,.105,.17,.112)):0;
   const benchRubble=(i===0?1:.55)*(smooth(.37,.60,t)*(1-smooth(.89,1.24,t)))*(.022*Math.abs(Math.sin(16*a+2.1*Math.sin(5*a)))*(1+1.2*broken)+.019*facet);
   const strataDark=Math.max(gauss((t-b0)/.045),gauss((t-b1)/.052),gauss((t-b2)/.047));
   const bowl=i===0?-.27+terraces:-.203*(1-smooth(.42,.99,t));
   h+=r*(bowl+rim+crown+massif+benchRubble)*(1-smooth(1.15,1.38,t));
   floor=Math.max(floor,wf*(i===0?1:.53)*(1-smooth(.035,.155,massif))+.18*strataDark);floor=clamp(floor);wall=Math.max(wall,(1-smooth(1.03,1.31,t))*smooth(.52,.76,t));
   blocks=Math.max(blocks,.5*(1+Math.sin(21*a+13*t))*(1-smooth(1.02,1.33,t))*smooth(.63,.89,t));
  }
  if(i===0&&t>.89){const start=smooth(.89,1.13,t),broad=(1-smooth(1.06,1.65,t))*(.048+.095*slump);
   let rays=0;for(const [az,w,end,power]of trains){if(t>=end)continue;
    const aim=az+.038*Math.sin(2.45*t+az)+.028*(t-1)*Math.cos(az);
    const lane=ad(a,aim)/(w*(.85+.16*t));
    if(Math.abs(lane)>2.45)continue;
    const fingers=.72+.28*Math.cos(5.1*lane+.6*Math.sin(2.8*t));
    rays=Math.max(rays,power*Math.exp(-lane*lane)*fingers*(1-smooth(1.07,end,t)));
   }
   ray=clamp(start*(broad+rays*(1.22+.59*broken+.35*facet)));
  }
 }
 return [h,ray,floor,wall,upland,blocks];
}
let unitData;
function bakeUnit(){
 const g=new SphereGeometry(1,200,120),p=g.attributes.position,f=new Float32Array(p.count*4),w=new Float32Array(p.count);
 const bytes=atob(terrainGrid);
 if(bytes.length!==7*p.count)throw Error('arr-moon relief grid is incomplete');
 for(let i=0;i<p.count;i++){const j=i*7,iv=bytes.charCodeAt(j)|(bytes.charCodeAt(j+1)<<8),height=(iv>=32768?iv-65536:iv)/32768;
  const r=1+height;p.setXYZ(i,r*p.getX(i),r*p.getY(i),r*p.getZ(i));for(let k=0;k<4;k++)f[4*i+k]=bytes.charCodeAt(j+2+k)/255;w[i]=bytes.charCodeAt(j+6)/255;}
 g.computeVertexNormals();g.setAttribute('facies',new Float32BufferAttribute(f,4));g.setAttribute('rubble',new Float32BufferAttribute(w,1));return g;
}
export function buildTerrain(radius){unitData??=bakeUnit();const g=unitData.clone();g.scale(radius,radius,radius);g.computeBoundingSphere();return g;}
// One repeating mipmapped microrelief tile; its slopes perturb the light response,
// not the direction or size of macro rays. Unlike repeated 3D FBM in the legacy
// pixel shader this does not pay dozens of hash evaluations per covered fragment.
let tileData;
function tile(){
 const S=128,N=S*S;if(!tileData){const h=new Float32Array(N);let seed=2026;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const noise=(n,a)=>{const v=Float32Array.from({length:n*n},rand);for(let y=0;y<S;y++)for(let x=0;x<S;x++){let u=x*n/S,j=y*n/S,b=Math.floor(u),c=Math.floor(j);u=smooth(0,1,u-b);j=smooth(0,1,j-c);let at=(i,k)=>v[(i%n)+n*(k%n)];h[x+y*S]+=a*((1-j)*((1-u)*at(b,c)+u*at(b+1,c))+j*((1-u)*at(b,c+1)+u*at(b+1,c+1)));}};
 noise(8,.37);noise(21,.30);noise(54,.21);noise(96,.12);
 tileData=new Uint8Array(N*4);const at=(x,y)=>h[(x+S)%S+S*((y+S)%S)];for(let y=0;y<S;y++)for(let x=0;x<S;x++){const j=4*(x+y*S);tileData[j]=255*h[j/4];tileData[j+1]=255*clamp(.5+1.9*(at(x+1,y)-at(x-1,y)));tileData[j+2]=255*clamp(.5+1.9*(at(x,y+1)-at(x,y-1)));tileData[j+3]=255;}}
 const t=new DataTexture(tileData,S,S,RGBAFormat);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const vs=`attribute vec4 facies;attribute float rubble;varying vec4 F;varying float W;varying vec3 N;varying vec2 U;
void main(){F=facies;W=rubble;U=uv;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fs=`uniform vec3 sun;uniform float exposure;uniform sampler2D fines;varying vec4 F;varying float W;varying vec3 N;varying vec2 U;
void main(){vec3 micro=texture2D(fines,U*vec2(23.,12.)).rgb;vec3 strata=texture2D(fines,U*vec2(6.,3.)+vec2(.34,.12)).rgb;
vec3 n=normalize(N),axis=normalize(cross(vec3(.019,1.,.012),n)),side=cross(n,axis);
float rough=.32+.48*F.z+.35*W-.11*F.y;
n=normalize(n+rough*((micro.g-.5)*axis+(micro.b-.5)*side));
float noL=dot(n,normalize(sun)),l=pow(max(noL,0.),.89);
vec3 upland=mix(vec3(.173,.082,.05),vec3(.40,.224,.134),.24+.47*F.w+.25*strata.r);
vec3 rock=mix(upland,vec3(.087,.060,.052)*(.63+.64*strata.r),.93*F.y);
rock=mix(rock,vec3(.458,.313,.207)*(.75+.45*strata.r),.39*F.z);
rock*=.66+.43*micro.r+.25*strata.r+.20*W;
float ejecta=clamp(F.x*(.84+.25*strata.r+.12*micro.r),0.,1.);
rock=mix(rock,vec3(.84,.68,.47)*(.69+.34*strata.r),exposure*ejecta);
gl_FragColor=vec4(rock*(vec3(.109,.131,.154)+vec3(1.25,1.12,1.)*l)*(1.-.15*F.y),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function createNativeEffect({body,id:bodyId,route:rr,systemId,radius}={}){
 const globe=body?.userData?.planetBody;if(bodyId!==id||rr!==route||systemId!==system||!globe?.isMesh||!Number.isFinite(radius)||radius<=0||owners.has(globe))return null;
 const t0=performance.now(),geometry=buildTerrain(radius),tex=tile(),stockG=globe.geometry,stockM=globe.material;
 const mat=new ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{sun:stockM?.uniforms?.uLight??{value:new Vector3(-.92,.1,-.36).normalize()},exposure:{value:.96},fines:{value:tex}}});
 globe.geometry=geometry;globe.material=mat;owners.add(globe);const buildMs=performance.now()-t0;
 let mode=0,disposed=false; const runtime=globe.userData.arrMoonRevision={change:0};
 function getReadout(){return {mode,ejectaContrast:mat.uniforms.exposure.value,vertices:geometry.attributes.position.count,basins:sites.length,primaryRadius:.43,buildMs:+buildMs.toFixed(2),label:'赤岩卫星 · 塌阶主盆地 / '+(mode?'风化射纹':'新鲜射纹')+' · 模型'};}
 function setMode(n){if(disposed||![0,1].includes(n))return false;if(n!==mode)runtime.change++;mode=n;mat.uniforms.exposure.value=n?.09:.96;return true;}
 return {getReadout,setMode,toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),update(){},dispose(){if(disposed)return;disposed=true;globe.geometry=stockG;globe.material=stockM;owners.delete(globe);delete globe.userData.arrMoonRevision;geometry.dispose();tex.dispose();mat.dispose();}};
}
