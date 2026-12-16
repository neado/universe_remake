import {ID,FILTERS,olympusBasis} from './model.js';
import {olympusMap,RELIEF} from './terrain.js';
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
uniform int uInspect;
void main(){
 vec3 p=normalize(vLocal), s=normalize(vSun), eye=normalize(vEye);
 vec4 t=texture2D(uOlympus,toMap(p));
 vec3 a=normalize(cross(abs(p.y)<.998?vec3(0.,1.,0.):vec3(1.,0.,0.),p)), b=cross(p,a);
 vec2 slopes=(t.ba-.5)*1.4;
 vec3 n=normalize(p-(slopes.x*a+slopes.y*b)*.97);
 float diffuse=max(dot(n,s),0.);
 float horizon=dot(p,s), mu=max(dot(p,eye),.07);
 float day=smoothstep(-.047,.033,horizon);
 float lit=day*(.71*diffuse+.38*diffuse/max(.34,mu+diffuse));
 vec3 darker=vec3(.068,.103,.150);
 vec3 brighter=vec3(.61,.68,.68);
 vec3 albedo=mix(darker,brighter,clamp((t.g-.21)*1.45,0.,1.));
 albedo*=.93+.17*t.r;
 if(uInspect==1) albedo=vec3(.39,.42,.44);
 vec3 col=albedo*(.055+1.13*lit);
 col+= vec3(.004,.009,.017)*(1.-day)*smoothstep(0.,.64,mu);
 if(uInspect==2){
  // An explicitly unlit reflectance diagnostic. Normals continue to
  // determine the actual geometry, not the contrast in this layer.
  col=vec3(.077+t.g*.73);
 }
 gl_FragColor=vec4(col,1.);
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
