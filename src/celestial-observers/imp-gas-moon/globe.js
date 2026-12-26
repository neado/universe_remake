import {ID,FILTERS,olympusBasis} from './model.js';
import {olympusMap,RELIEF} from './terrain.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
const field=/* glsl */`
uniform sampler2D uOlympus;
const float reliefAmp=${RELIEF};
varying vec3 vLocal,vSun,vEye;
vec2 toMap(vec3 p){return vec2(atan(p.x,p.z)*.15915494309+.5,asin(clamp(p.y,-1.,1.))*.31830988618+.5);}
`;
const vertex=/* glsl */`
${field}
uniform vec3 uLight;
void main(){
 vLocal=normalize(position);
 vec4 wp=modelMatrix*vec4(position*(1.+reliefAmp*(texture2D(uOlympus,toMap(vLocal)).r-.48)),1.);
 mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 vec3 v=cameraPosition-wp.xyz;
 vEye=vec3(dot(v,basis[0]),dot(v,basis[1]),dot(v,basis[2]));
 vSun=vec3(dot(uLight,basis[0]),dot(uLight,basis[1]),dot(uLight,basis[2]));
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
const fragment=/* glsl */`
${field}
${ARTISAN_DETAIL_GLSL}
uniform int uInspect;
void main(){
 vec3 p=normalize(vLocal), s=normalize(vSun), eye=normalize(vEye);
 vec4 t=texture2D(uOlympus,toMap(p));
 vec3 a=normalize(cross(abs(p.y)<.998?vec3(0.,1.,0.):vec3(1.,0.,0.),p)), b=cross(p,a);
 vec3 mGrad=artMicroGrad(p,a,b);
 float grit=artN3(p*78.)-.5, micro=artN3(p*192.)-.5;
 float vein=artStone(p*10.5+artWarp(p)*1.8);
 vec2 slopes=(t.ba-.5)*1.4;
 vec3 n=normalize(p-(slopes.x*a+slopes.y*b)*.96-mGrad*.58);
 float diffuse=max(dot(n,s),0.);
 float horizon=dot(p,s), mu=max(dot(p,eye),.05);
 float day=smoothstep(-.065,.065,horizon);
 float lit=day*(.74*diffuse+.36*diffuse/max(.30,mu+diffuse));
 // 帝国核心冷钢蓝冰崖 + 暖琥珀星环反照折湾岩阶
 vec3 darker=vec3(.048,.082,.138);
 vec3 midTone=vec3(.30,.42,.52);
 vec3 brighter=vec3(.78,.86,.90);
 float shadeT=clamp((t.g-.18)*1.45+.18*(vein-.5),0.,1.);
 vec3 albedo=mix(darker,midTone,smoothstep(0.,.55,shadeT));
 albedo=mix(albedo,brighter,smoothstep(.45,1.,shadeT));
 albedo=mix(albedo,vec3(.52,.40,.32),smoothstep(.60,.92,vein)*.26);
 albedo*=(.90+.18*t.r)*(.91+.18*grit+.09*micro);
 if(uInspect==1) albedo=vec3(.42,.45,.48)*(.92+.16*grit);
 vec3 H=normalize(s+eye);
 float glint=pow(max(0.,dot(n,H)),32.)*smoothstep(.25,.85,t.g)*day*.44;
 float rim=pow(1.-mu,3.1);
 vec3 keyCol=mix(vec3(1.14,.92,.72),vec3(1.04,1.08,1.15),clamp(horizon+.18,0.,1.));
 vec3 col=albedo*(.040+1.22*lit*keyCol)+vec3(.82,.92,1.0)*glint;
 col+=albedo*vec3(.042,.084,.16)*(.32+.68*clamp(dot(n,-s),0.,1.));
 col+=vec3(.42,.74,.98)*rim*(.05+.42*smoothstep(-.20,.46,horizon));
 col+=vec3(.92,.66,.40)*rim*(.02+.22*day);
 if(uInspect==2){
  col=vec3(.077+t.g*.73);
 }
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function buildOlympusMoon(THREE,spec,starPos){
 const {width,height,data}=olympusMap(), tex=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
 tex.wrapS=THREE.RepeatWrapping;
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const initial=starPos.clone().sub(new THREE.Vector3(...spec.pos)).normalize();
 const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
  uniforms:{uOlympus:{value:tex},uLight:{value:initial.clone()},uInspect:{value:0}}});
 mat.addEventListener('dispose',()=>tex.dispose());
 const group=new THREE.Group(), geometry=new THREE.SphereGeometry(spec.radius,160,106);
 geometry.computeBoundingSphere();geometry.boundingSphere.radius=spec.radius*1.03;
 const body=new THREE.Mesh(geometry,mat);
 body.name='olympus-terraces-native-moon';
 group.name='olympus-terraces-orbit-node';group.position.set(...spec.pos);group.add(body);
 group.userData.planetBody=body;
 const orient=new THREE.Matrix4();
 const update=(_t,dir)=>{
  if(!dir?.isVector3||dir.lengthSq()<1e-8)return;
  const {x,y,z}=olympusBasis(THREE,dir);
  body.quaternion.setFromRotationMatrix(orient.makeBasis(x,y,z));
  mat.uniforms.uLight.value.copy(dir);
 };
 group.userData.olympusTerraces={id:ID,setMode(mode){
  if(!Object.hasOwn(FILTERS,mode))return false;
  mat.uniforms.uInspect.value=Object.keys(FILTERS).indexOf(mode);
  return true;
 }};
 update(0,initial);
 return {group,body,update};
}
