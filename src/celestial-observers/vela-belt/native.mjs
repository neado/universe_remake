import * as T from 'three';
const id0='vela-belt',sys='vela-pulsar',route0='deep-approach:'+id0;
const owners=new WeakSet();
// Sectors of a folded blast sheet. Parameterization is intrinsic to the
// system: no billboard, camera parent, HUD pass or background replacement.
export function flamePoint(a,v,k,band) {
 const p=k*2.39, t=a*8+p;
 const wave=Math.sin(t*.88+.67*Math.sin(t*1.7))+0.31*Math.sin(t*3+1.3*Math.sin(2*t));
 const drift=8*Math.sin(t*1.42+.8*Math.sin(t))+5*Math.sin(2.8*t);
 const r=515+k*64+50*wave+24*Math.sin(2.4*v+t*.4)+band*(13+drift*.5);
 const y=28*wave+(k-1)*14+24*Math.sin(t*1.5+p)+v*(24+6*Math.sin(t*.8))+band*(drift+6);
 return [Math.cos(a)*r,y,Math.sin(a)*r];
}
function surface(k,b) {
 const pos=[],uv=[],index=[],nx=256,ny=20;
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const u=i/nx,v=2*j/ny-1;
  pos.push(...flamePoint(-1.00+3.35*u,v,k,b));uv.push(u,v);
  if(i<nx&&j<ny){let h=j*(nx+1)+i;index.push(h,h+1,h+nx+1,h+1,h+nx+2,h+nx+1);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);return g;
}
const vertex='varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragment=`
varying vec2 q;uniform float seed, band;
float hash(vec2 p){return fract(sin(dot(p,vec2(27.17,113.93)))*16592.581);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float field(vec2 p){return .55*n(p)+.27*n(2.04*p+1.2)+.13*n(4.18*p+.91)+.05*n(8.7*p);}
void main(){
 float x=q.x*53.+seed,y=q.y;vec2 p=vec2(x,y);
 float warp=field(vec2(.83*x,1.4*y)+seed);
 float curls=field(vec2(x*.78,3.9*y)+warp*1.9);
 float center=.60*sin(.71*x+.76*sin(1.63*x+seed))+.14*sin(2.9*x+seed);
 float d=y-center-(curls-.5)*.92;
 float scatter=field(vec2(x*.6+d,4.*d)+seed);
 float edge=max(.009, .7*fwidth(d));
 float rim=exp(-abs(d)/(.025+edge));
 float lace=exp(-abs(d-.135-.09*sin(x*1.58)-.14*(warp-.5))/(edge+.016));
 float fork=exp(-abs(d+.11+.16*sin(1.12*x+seed)-.22*(scatter-.5))/(edge+.021));
 float fog=exp(-abs(d+.06)/.30)*smoothstep(.21,.81,curls);
 float taper=smoothstep(0.,.12,1.-abs(y))*smoothstep(0.,.04,q.x)*(1.-smoothstep(.96,1.,q.x));
 float fil=(rim+.55*lace+.43*fork)*(.24+1.45*scatter*scatter); float alpha=taper*min(.93,.92*fil+.54*fog);
 if(alpha<.004)discard;
 vec3 base=mix(vec3(.65,.112,.071),vec3(.061,.46,.52),band);
 vec3 bright=mix(vec3(1.,.59,.30),vec3(.49,.95,1.),band);
 gl_FragColor=vec4(mix(base,bright,clamp(fil*.87+.26*scatter,0.,1.)),alpha);
 #include <colorspace_fragment>
}`;
class Inertial extends T.Group{updateMatrix(){if(this.parent)this.quaternion.copy(this.parent.quaternion).invert();super.updateMatrix();}}
export function createNativeEffect({body,id,radius,systemId,route}={}){
 if(id!==id0||route!==route0||systemId!==sys||radius!==850||!body?.userData?.rockInst?.isInstancedMesh||body.userData.rockInst.count!==440||owners.has(body))return null;
 owners.add(body);const atlas=new Inertial();atlas.name='vela-belt:two-depth-shock-cooling-zone';
 let alive=true,mode=0;const layers=[new T.Group(),new T.Group()];atlas.add(...layers);
 for(let b=0;b<2;b++)for(let k=0;k<3;k++){
  const m=new T.ShaderMaterial({uniforms:{seed:{value:k*3.14+b*.65},band:{value:b}},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  const mesh=new T.Mesh(surface(k,b),m);mesh.name='vela-belt:shock-sheet/'+b+'/'+k;layers[b].add(mesh);
 }
 layers[1].visible=false;body.add(atlas);
 const getReadout=()=>alive?{mode,band:mode?'O III':'Hα',channel:'main-renderer',sheets:3,retainedStockRocks:body.userData.rockInst.count,label:'虚构内带 · 冲击冷却层　'+(mode?'[O III] 氧线 · 外侧青白细脊':'Hα 氢线 · 内侧赤铜褶层')}:null;
 const setMode=i=>{if(!alive||!(i===0||i===1))return null;layers[0].visible=i===0;layers[1].visible=i===1;mode=i;return getReadout();};
 return {getReadout,setMode,toggle:()=>setMode(1-mode),update(){},dispose(){if(!alive)return;alive=false;atlas.removeFromParent();atlas.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});atlas.clear();owners.delete(body);}};
}
