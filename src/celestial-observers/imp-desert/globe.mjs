import { RED_MAP_0,RED_MAP_1 } from './maps.mjs';
import { bodyFrame,exact,regime,ID,SYSTEM } from './model.mjs';

const common=/* glsl */`
uniform sampler2D uTerrain;
uniform float uReady,uReliefPower;
varying vec3 localP,localSun,localEye;
vec2 az(vec3 n){return vec2(atan(n.z,n.x)*.159154943+.5,asin(clamp(n.y,-1.,1.))*.318309886+.5);}
vec3 getRef(vec3 n){return texture2D(uTerrain,az(n)).rgb;}
float heightOf(vec3 s){return (s.r*256.+s.g)*(.059/257.)-.020-(1.-uReliefPower)*s.b*.040;}
`;
const vs=/* glsl */`
uniform vec3 uSun;
${common}
void main(){
 localP=normalize(position);
 mat3 t=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 float h=uReady>.5?heightOf(getRef(localP)):0.;
 vec4 wp=modelMatrix*vec4(position*(1.+h),1.);
 vec3 e=cameraPosition-wp.xyz;
 localSun=vec3(dot(uSun,t[0]),dot(uSun,t[1]),dot(uSun,t[2]));
 localEye=vec3(dot(e,t[0]),dot(e,t[1]),dot(e,t[2]));
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
const fs=/* glsl */`
${common}
vec3 normalOf(vec3 n,float height){
 vec3 t=vec3(-n.z,0.,n.x);
 float k=length(t);
 if(k<.02)return n;
 t/=k;
 vec3 b=cross(t,n);
 float a=.00365*max(k,.4),e=.0038;
 float dx=heightOf(getRef(normalize(n+a*t)))-heightOf(getRef(normalize(n-a*t)));
 float dy=heightOf(getRef(normalize(n+e*b)))-heightOf(getRef(normalize(n-e*b)));
 return normalize(n-t*dx/(2.*a*(1.+height))-b*dy/(2.*e*(1.+height)));
}
float terrainShade(vec3 n,float relief,vec3 L){
 if(dot(n,L)<0.)return 0.;
 vec3 start=n*(1.+relief);float block=0.;float d=.006;
 for(int i=0;i<8;i++){
  vec3 m=start+L*d;float r=length(m);
  block=max(block,1.+heightOf(getRef(m/r))-r);
  d*=1.43;
 }
 return 1.-smoothstep(.00031,.0027,block)*.83;
}
void main(){
 vec3 n=normalize(localP), L=normalize(localSun), V=normalize(localEye);
 float shell=pow(1.-max(dot(n,V),.0),5.3);
 vec3 rust=vec3(.247,.088,.061), quartz=vec3(.334,.153,.100);
 if(uReady>.5){
  vec3 s=getRef(n);
  float h=heightOf(s);
  float strata=.46+.18*sin(9.*n.x + 8.*n.y + 3.*n.z)+.17*sin(27.*n.x-14.*n.y+11.*n.z);
  float matRoot=smoothstep(.004,.62,s.b);
  float valley=(1.-smoothstep(-.0105,-.0045,h)) * (1.-matRoot);
  float fleck=.5+.5*sin(n.y*221.+8.*sin(77.*n.z)+n.x*163.);
  vec3 floors=mix(rust,quartz,strata);
  floors=mix(floors,vec3(.097,.079,.089),valley*.53);
  vec3 bedrock=mix(vec3(.217,.172,.153),vec3(.317,.275,.238),clamp(.30+strata*.24+(fleck-.5)*.14,0.,1.));
  vec3 stone=mix(floors,bedrock,matRoot*.74);
  vec3 g=normalOf(n,h);
  float d=max(0.,dot(g,L)),guide=max(0.,dot(n,L));
  float vis=d>.025 && guide<.66?terrainShade(n,h,L):1.;
  float light=.105+1.11*d*vis + .05 * guide;
  vec3 edge=vec3(.098,.041,.025)*shell*guide*.32;
  gl_FragColor=vec4(stone*light+edge,1.);
 }else{
  gl_FragColor=vec4(rust*(.11+.97*max(0.,dot(n,L))),1.);
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function buildRedSand(T,spec,starPos){
 if(!exact(SYSTEM,spec)||!Number.isFinite(spec.radius)||spec.radius<=0)throw new RangeError('Red Sand catalog scope');
 const group=new T.Group();
 group.position.set(...spec.pos);
 const sun=starPos.clone().sub(group.position).normalize();
 const u={uSun:{value:sun.clone()},uTerrain:{value:null},uReady:{value:0},uReliefPower:{value:1}};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs});
 const geom=new T.SphereGeometry(spec.radius,168,108);
 geom.computeBoundingSphere();geom.boundingSphere.radius*=1.039;
 const globe=new T.Mesh(geom,mat), basis=new T.Matrix4();
 const setFrame=dir=>{
  if(!dir?.lengthSq())return;
  const {x,y,z}=bodyFrame(T,dir);
  globe.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
  u.uSun.value.copy(dir).normalize();
 };
 setFrame(sun);group.add(globe);
 group.userData.planetBody=globe;group.userData.sunDir=sun;
 let key='native',pending=0,disposed=false;
 const textures=[];
 const setRegime=mode=>{
  const choice=regime(mode);
  if(!choice||disposed)return false;
  key=mode;
  u.uTerrain.value=textures[choice.texture]??null;
  u.uReady.value=pending===2?1:0;
  u.uReliefPower.value=choice.relief;
  return true;
 };
 if(typeof globalThis.Image==='function'){
  const loader=new T.TextureLoader();
  for(const source of [RED_MAP_0,RED_MAP_1]){
   const t=loader.load(source,()=>{
    if(!disposed){pending++;setRegime(key);}
   });
   t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=false;
   textures.push(t);
  }
  setRegime(key);
 }
 mat.addEventListener('dispose',()=>{disposed=true;textures.forEach(t=>t.dispose());});
 group.userData.redSand={setRegime,ready:()=>pending===2&&!disposed,id:ID};
 return {group,disposables:[geom,mat],update:(_elapsed,nextSun)=>setFrame(nextSun)};
}
