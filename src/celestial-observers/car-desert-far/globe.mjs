import { IRON_TONE,IRON_RELIEF } from './maps.mjs';
import { ID,SYSTEM,exact,basis,optics } from './model.mjs';
const base=/* glsl */`
uniform sampler2D uTone,uTerrain;
uniform float uReady,uAmplitude;
varying vec3 lp,ls,le;
vec2 uvRef(vec3 n){return vec2(atan(n.z,n.x)*.159154943+.5,asin(clamp(n.y,-1.,1.))*.318309886+.5);}
vec3 elev(vec3 n){return texture2D(uTerrain,uvRef(n)).rgb;}
float heightOf(vec3 t){return (t.r*256.+t.g)*(.061/257.)-.039 + uAmplitude*t.b;}
`;
const vertex=/* glsl */`
uniform vec3 uSun;
${base}
void main(){
 lp=normalize(position);
 mat3 M=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 vec4 p=modelMatrix*vec4(position*(1.+(uReady>.5?heightOf(elev(lp)):0.)),1.);
 vec3 eye=cameraPosition-p.xyz;
 ls=vec3(dot(uSun,M[0]),dot(uSun,M[1]),dot(uSun,M[2]));
 le=vec3(dot(eye,M[0]),dot(eye,M[1]),dot(eye,M[2]));
 gl_Position=projectionMatrix*viewMatrix*p;
}
`;
const fragment=/* glsl */`
uniform bool uRay,uFlat;
${base}
vec3 slope(vec3 n, float h){
 vec3 t=vec3(-n.z,0.,n.x);
 float k=length(t);
 if(k<.023)return n;
 t/=k;
 vec3 b=cross(t,n);
 float xa=.00405*max(k,.36),ya=.004;
 float dx=heightOf(elev(normalize(n+t*xa)))-heightOf(elev(normalize(n-t*xa)));
 float dy=heightOf(elev(normalize(n+b*ya)))-heightOf(elev(normalize(n-b*ya)));
 return normalize(n-dx*t/(2.*xa*(1.+h))-dy*b/(2.*ya*(1.+h)));
}
float blocked(vec3 n,float h,vec3 L){
 if(dot(n,L)<.002)return .0;
 vec3 a=n*(1.+h);float depth=0.,k=.0038;
 for(int i=0;i<11;i++){
  vec3 ray=a+L*k;
  float r=length(ray);
  depth=max(depth,1.+heightOf(elev(ray/r))-r);
  k*=1.32;
 }
 return 1.-smoothstep(.00020,.00145,depth)*.93;
}
void main(){
 vec3 n=normalize(lp),L=normalize(ls),V=normalize(le);
 if(uReady<.5){gl_FragColor=vec4(vec3(.15,.072,.044)*(.15+.90*max(.0,dot(n,L))),1.);}
 else {
  vec3 material=texture2D(uTone,uvRef(n)).rgb;
  if(uFlat){gl_FragColor=vec4(material,1.);}
  else {
   if(uRay)L=normalize(vec3(-.91,.38,.235));
   float h=heightOf(elev(n));
   vec3 normal=slope(n,h);
   float d=max(.0,dot(normal,L)),baseSun=max(.0,dot(n,L));
   float sh=uRay&&d>.015?blocked(n,h,L):1.;
   float brightness=uRay?.14+1.67*d*sh:.097+1.22*d;
   vec3 dust=vec3(.091,.035,.019)*pow(1.-max(.0,dot(n,V)),5.0)*baseSun*.40;
   gl_FragColor=vec4(material*brightness+(uRay?vec3(0.):dust),1.);
  }
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function buildIronBasin(T,spec,starPos){
 if(!exact(SYSTEM,spec)||!Number.isFinite(spec.radius)||spec.radius<=0)throw new RangeError('Exact Iron Basin scope required');
 const group=new T.Group();
 group.position.set(...spec.pos);
 const sun=starPos.clone().sub(group.position).normalize();
 const u={uSun:{value:sun.clone()},uTone:{value:null},uTerrain:{value:null},uReady:{value:0},uAmplitude:{value:-.015},uRay:{value:false},uFlat:{value:false}};
 const material=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment});
 const geometry=new T.SphereGeometry(spec.radius,184,116);
 geometry.computeBoundingSphere();geometry.boundingSphere.radius*=1.044;
 const globe=new T.Mesh(geometry,material), m=new T.Matrix4();
 const steer=dir=>{
  if(!dir?.lengthSq())return;
  const {x,y,z}=basis(T,dir);
  globe.quaternion.setFromRotationMatrix(m.makeBasis(x,y,z));
  u.uSun.value.copy(dir).normalize();
 };
 steer(sun);group.add(globe);
 group.userData.planetBody=globe;group.userData.sunDir=sun;
 let count=0,disposed=false;
 const maps=[];
 if(typeof globalThis.Image==='function'){
  const tl=new T.TextureLoader();
  for(const [i,data] of [IRON_TONE,IRON_RELIEF].entries()){
   const a=tl.load(data,()=>{if(!disposed&&++count===2)u.uReady.value=1;});
   a.wrapS=T.RepeatWrapping;
   if(i===0)a.colorSpace=T.SRGBColorSpace;
   else{a.minFilter=T.LinearFilter;a.magFilter=T.LinearFilter;a.generateMipmaps=false;}
   maps.push(a);
  }
  u.uTone.value=maps[0];u.uTerrain.value=maps[1];
 }
 const setMode=k=>{
  const mode=optics(k);
  if(!mode||disposed)return false;
  u.uAmplitude.value=mode.amplitude;u.uRay.value=mode.ray;u.uFlat.value=mode.flat;
  return true;
 };
 material.addEventListener('dispose',()=>{disposed=true;for(const a of maps)a.dispose();});
 group.userData.ironBasin={id:ID,ready:()=>count===2&&!disposed,setMode};
 return {group,disposables:[geometry,material],update:(_t,nextSun)=>steer(nextSun)};
}
