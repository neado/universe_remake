import {CROWN_FROST_ID,CROWN_FROST_PARENT,CROWN_FROST_SUN,CROWN_FROST_LATS,CROWN_HEIGHT,crownFloorMap} from './frost.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
const field=/* glsl */`
uniform sampler2D uFloor;
const float floorHeight=${CROWN_HEIGHT};
varying vec3 fP,fL,fV;
vec2 surfaceUV(vec3 p){
 return vec2(atan(p.x,p.z)*.15915494309+.5,asin(clamp(p.y,-1.,1.))*.31830988618+.5);
}
`;
const vertex=/* glsl */`
${field}
uniform vec3 uLight;
void main(){
 fP=normalize(position);
 float h=floorHeight*(texture2D(uFloor,surfaceUV(fP)).r-.40);
 vec4 vertexPos=modelMatrix*vec4(position*(1.+h),1.);
 mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 vec3 v=cameraPosition-vertexPos.xyz;
 fV=vec3(dot(v,basis[0]),dot(v,basis[1]),dot(v,basis[2]));
 fL=vec3(dot(uLight,basis[0]),dot(uLight,basis[1]),dot(uLight,basis[2]));
 gl_Position=projectionMatrix*viewMatrix*vertexPos;
}
`;
const fragment=/* glsl */`
${field}
${ARTISAN_DETAIL_GLSL}
uniform float uFrostLat;
uniform float uBare;
void main(){
 vec3 p=normalize(fP),L=normalize(fL),eye=normalize(fV);
 vec2 uv=surfaceUV(p);
 vec4 t=texture2D(uFloor,uv);
 vec3 e=normalize(cross(abs(p.y)<.9999?vec3(0.,1.,0.):vec3(1.,0.,0.),p));
 vec3 north=cross(p,e);
 vec3 mGrad=artMicroGrad(p,e,north);
 float grit=artN3(p*78.)-.5, micro=artN3(p*192.)-.5;
 float vein=1.-abs(2.*artStone(p*11.5+artWarp(p)*1.8)-1.);
 float longitude=(uv.x-.5)*6.28318530718, latitude=(uv.y-.5)*180.;
 float margin=uFrostLat+6.8*sin(3.*longitude+.52)+3.8*sin(7.*longitude-1.32)
    +1.64*cos(15.*longitude+.26)+.67*sin(23.*longitude-1.19);
 float marginDist=latitude-margin;
 float edgeDrift=1.16*sin(39.*longitude+.83*latitude)+6.2*(t.g-.47)+3.3*(t.r-.42)+4.5*(vein-.5);
 float primaryCoat=smoothstep(-2.5,2.45,marginDist+edgeDrift);
 float specks=.32*smoothstep(.49,.64,t.g)*exp(-pow((marginDist+4.4)/5.2,2.));
 float coating=(primaryCoat+specks*(1.-primaryCoat))*(1.-uBare);
 float grain=clamp(.58*t.g+.28*t.r+.14*vein,0.,1.);
 float fringe=exp(-pow((marginDist-2.9+edgeDrift*.65)/5.,2.))*(.29+.71*coating)*(1.-uBare);
 float mottling=smoothstep(.26,.68,t.g+.24*(vein-.5));
 // 深海蓝灰玄武底盘 + 苍穹星门清澈冰霜冠层 + 蓝金矿脉层次
 vec3 darkFloor=mix(vec3(.026,.056,.092),vec3(.24,.36,.44),pow(clamp(t.g+.18*grit,0.,1.),1.35));
 darkFloor=mix(darkFloor,vec3(.36,.27,.22),smoothstep(.56,.90,vein)*.32);
 vec3 milky=mix(vec3(.34,.56,.68),vec3(.88,.93,.96),smoothstep(.20,.74,grain+.16*grit));
 milky*=.86+.20*mottling+.14*grit+.07*micro;
 vec3 surface=mix(darkFloor,milky,coating*.93);
 surface=mix(surface,vec3(.44,.70,.78)*(.82+.32*mottling),.34*fringe);
 surface*=.90+.18*grit+.08*micro;

 vec2 slope=t.ba-.5;
 vec3 n=normalize(p-.92*(slope.x*e+slope.y*north)-mGrad*.54);
 float horizon=dot(p,L),inc=max(0.,dot(n,L)), vis=max(.04,dot(p,eye));
 float day=smoothstep(-.065,.065,horizon);
 float diffuse=inc*(.76+.34/max(.30,inc+vis))*day;
 vec3 H=normalize(L+eye);
 float iceGlint=pow(max(0.,dot(n,H)),34.)*(.28+.72*coating)*day*.48;
 float rim=pow(1.-vis,3.1);
 vec3 keyCol=mix(vec3(1.12,.92,.74),vec3(1.02,1.08,1.15),clamp(horizon+.18,0.,1.));
 vec3 col=surface*(.036+1.16*diffuse*keyCol)+vec3(.80,.94,1.0)*iceGlint;
 col+=surface*vec3(.04,.09,.17)*(.30+.70*clamp(dot(n,-L),0.,1.));
 col+=vec3(.36,.74,.96)*rim*(.05+.46*smoothstep(-.20,.45,horizon));
 col+=vec3(.92,.76,.54)*rim*(.02+.22*day);
 col*=1.-.12*(1.-t.g)*coating;
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function createCrownFrostGlobe(THREE,r){
 const {data,width,height}=crownFloorMap();
 const map=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
 map.wrapS=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
  uFloor:{value:map},uLight:{value:new THREE.Vector3(...CROWN_FROST_SUN).normalize()},
  uFrostLat:{value:CROWN_FROST_LATS.balanced},uBare:{value:0},
 }});
 material.addEventListener('dispose',()=>map.dispose());
 const globe=new THREE.Mesh(new THREE.SphereGeometry(r,152,104),material);
 globe.geometry.computeBoundingSphere();globe.geometry.boundingSphere.radius=1.03*r;
 globe.userData.crownFrost=CROWN_FROST_ID;
 return globe;
}
export function crownFrostFov(stage,first,aspect){
 if(!stage?.crownFrostLens)return null;
 if(stage.crownFrostLens.mode==='fringe')return aspect<.69?71:(first?42:46);
 if(stage.crownFrostLens.mode==='pole')return aspect<.69?88:(first?64:61);
 return aspect<.69?91:(first?68:65);
}
export function frameCrownFrost(THREE,stage,{originX,originZ,aspect}){
 const globe=stage.primary,parent=stage.group.getObjectByName('grand-orbit-parent:'+CROWN_FROST_PARENT);
 if(globe?.userData?.crownFrost!==CROWN_FROST_ID||!parent)return;
 const r=stage.scale.radius;
 const home=new THREE.Quaternion().setFromEuler(new THREE.Euler(.47,.10,-.26));
 const front=new THREE.Vector3(.04,.04,1).normalize();
 const fringe=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(-.20,.47,.86).normalize(),front);
 const pole=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(.06,.96,.27).normalize(),front);
 const lens={
  mode:'wide',coat:'balanced',
  set(mode,coat){
   const pose={wide:home,fringe,pole}[mode];
   if(!pose||(!Object.hasOwn(CROWN_FROST_LATS,coat)&&coat!=='bare'))return false;
   const u=globe.material.uniforms;
   u.uBare.value=+(coat==='bare');
   if(coat!=='bare')u.uFrostLat.value=CROWN_FROST_LATS[coat];
   globe.quaternion.copy(pose);Object.assign(lens,{mode,coat});return true;
  },
 };
 const update=stage.update;
 stage.update=(...args)=>{const angle=globe.rotation.y;update(...args);globe.rotation.y=angle;};
 stage.crownFrostLens=lens;lens.set('wide','balanced');
 stage.frameParent=ratio=>{
  const wide=THREE.MathUtils.smoothstep(ratio,.48,1.48);
  const bearing=.095+wide*.495,elevation=.53-.38*wide, range=(35.8-4.2*wide)*r;
  parent.scale.setScalar(.74+.10*wide);
  parent.position.set(originX+range*Math.cos(elevation)*Math.sin(bearing),range*Math.sin(elevation),
    originZ-range*Math.cos(elevation)*Math.cos(bearing));
  globe.position.set(originX-(.035+wide*.26)*r,(-.19+.12*wide)*r,originZ-(2.80-.34*wide)*r);
 };
 stage.frameParent(aspect);
}
