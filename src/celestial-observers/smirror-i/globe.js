import { ECHO_I, PARENT, ECHO_HEIGHT, ECHO_SUN, LIGHT_ANGLE, SECTIONS, echoPixels, sutureCenter } from './terrain.js';
import { ARTISAN_DETAIL_GLSL } from '../../scene/celestial-primitives.js';

const terrainGLSL = /* glsl */`
uniform sampler2D uEchoMap;
const float HI = ${ECHO_HEIGHT};
vec4 echoTex(vec3 n){
  return texture2D(uEchoMap,vec2(atan(n.x,n.z)*.159154943+.5,asin(clamp(n.y,-1.,1.))*.318309886+.5));
}
float echoH(vec3 n){ return HI*(echoTex(n).r-.41); }
`;
const vary = /* glsl */`
uniform vec3 uLight;
uniform vec3 uCompareLight;
uniform int uEchoMode;
varying vec3 eN,eToEye,eSun,eCompare;
`;
const vertex = /* glsl */`
${terrainGLSL}
${vary}
void main(){
  eN=normalize(position);
  mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  vec4 wp=modelMatrix*vec4(position*(1.+echoH(eN)),1.);
  vec3 v=cameraPosition-wp.xyz;
  eToEye=vec3(dot(v,basis[0]),dot(v,basis[1]),dot(v,basis[2]));
  eSun=vec3(dot(uLight,basis[0]),dot(uLight,basis[1]),dot(uLight,basis[2]));
  eCompare=uCompareLight;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
const fragment = /* glsl */`
${terrainGLSL}
${vary}
${ARTISAN_DETAIL_GLSL}
void main(){
  vec3 n=normalize(eN), v=normalize(eToEye);
  vec3 g=normalize(cross(abs(n.y)<.98?vec3(0,1,0):vec3(1,0,0),n)), r=cross(n,g);
  const float e=.006;
  float dx=(echoH(normalize(n+e*g))-echoH(normalize(n-e*g)))/(2.*e);
  float dy=(echoH(normalize(n+e*r))-echoH(normalize(n-e*r)))/(2.*e);
  vec3 mGrad=artMicroGrad(n,g,r);
  vec3 N=normalize(n-g*dx-r*dy-mGrad*.56);
  vec4 c=echoTex(n);
  float grit=artN3(n*76.)-.5, micro=artN3(n*188.)-.5;
  float fold=artStone(n*10.2+artWarp(n)*1.7);
  vec3 ice=mix(vec3(.075,.155,.245),vec3(.82,.91,.96),clamp((c.g-.26)*1.55+.16*(fold-.5),0.,1.));
  vec3 granular=mix(vec3(.16,.18,.22),vec3(.62,.52,.44),clamp(c.g+.18*grit,0.,1.));
  vec3 rock=mix(ice,granular,min(.62,pow(c.b,1.12)*.74));
  rock*=.90+.18*grit+.09*micro;
  vec3 L=normalize(uEchoMode==0?eSun:eCompare);
  float horizon=dot(n,L), inc=max(0.,dot(N,L)), eye=max(.03,dot(n,v));
  vec3 along=normalize(L-horizon*n+vec3(.0002,0.,0.));
  float nearBlock=(echoH(normalize(n+.022*along))-HI*(c.r-.41))/.022;
  float day=smoothstep(-.055,.065,horizon);
  float escapeShadow=1.-.72*smoothstep(.025,.27,nearBlock-horizon)
    * (1.-smoothstep(.14,.63,horizon));
  float diffuse=mix(max(0.,horizon),inc,uEchoMode==0?.82:.98);
  float matte=(.72*diffuse + .34*diffuse/max(.29,diffuse+eye))*day*escapeShadow;
  vec3 H=normalize(L+v);
  float iceSpec=pow(max(0.,dot(N,H)),34.)*(1.-c.b*.7)*day*escapeShadow*.52;
  float rim=pow(1.-eye,3.1);
  vec3 keyCol=mix(vec3(1.10,.92,.76),vec3(1.02,1.08,1.16),clamp(horizon+.15,0.,1.));
  vec3 lit=rock*(matte*(uEchoMode==0?1.24:1.88)*keyCol+.042*(.52+.48*day))+vec3(.78,.92,1.0)*iceSpec;
  lit*=1.-c.a*.22;
  lit+=rock*vec3(.042,.088,.165)*(.30+.70*clamp(dot(N,-L),0.,1.));
  lit+=vec3(.38,.74,.98)*rim*(.05+.46*smoothstep(-.20,.45,horizon));
  if(uEchoMode==3)lit=vec3(.08+.70*c.g)*(.64+.35*pow(eye,.43));
  gl_FragColor=vec4(max(lit,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createEchoGlobe(THREE, radius){
  const {width,height,pixels}=echoPixels();
  const map=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat);
  map.wrapS=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;
  map.needsUpdate=true;
  const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
    uEchoMap:{value:map},uEchoMode:{value:0},
    uLight:{value:new THREE.Vector3(...ECHO_SUN).normalize()},
    uCompareLight:{value:new THREE.Vector3(1,0,0)},
  }});
  mat.addEventListener('dispose',()=>map.dispose());
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,224,144),mat);
  mesh.geometry.computeBoundingSphere();mesh.geometry.boundingSphere.radius=radius*1.03;
  mesh.userData.echoI=ECHO_I;
  return mesh;
}

export function echoFov(stage,first,aspect) {
  if(!stage?.echoI)return null;
  if(stage.echoI.lens==='detail')return aspect<.72 ? 64 : (first?41:45);
  return aspect<.72 ? 92 : (first?67:62);
}

export function frameEchoOrbit(THREE, stage, {originX,originZ,aspect}){
  const globe=stage.primary, parent=stage.group.getObjectByName('grand-orbit-parent:'+PARENT);
  if(globe?.userData?.echoI!==ECHO_I||!parent)return;
  const R=stage.scale.radius;
  const wide=(a)=>THREE.MathUtils.smoothstep(a,.48,1.45);
  const pose=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16,.08,-.24));
  globe.quaternion.copy(pose);
  stage.frameParent=ratio=>{
    const w=wide(ratio), range=R*16.4, bearing=.10+.54*w, elevation=.43-.255*w;
    parent.position.set(originX+Math.sin(bearing)*Math.cos(elevation)*range,
      Math.sin(elevation)*range,originZ-Math.cos(bearing)*Math.cos(elevation)*range);
    globe.position.set(originX+R*(-.04-.25*w),R*(-.22+.10*w),originZ-R*(2.72-.19*w));
  };
  stage.frameParent(aspect);
  const initialUpdate=stage.update;
  stage.update=(...params)=>{
    const angle=globe.rotation.y;
    initialUpdate(...params);
    globe.rotation.y=angle;
  };
  const controls={lens:'wide', compare:'natural', site:'twins', apply(view,compare,site){
    const section=SECTIONS[site];
    if(!section || !['wide','detail'].includes(view))return false;
    const mode=['natural','east','west','albedo'].indexOf(compare);
    if(mode<0)return false;
    const y=section.latitudeY, x=sutureCenter(y), z=Math.sqrt(1-x*x-y*y);
    const n=new THREE.Vector3(x,y,z);
    const side=new THREE.Vector3(z,0,-x).normalize();
    const uplift=LIGHT_ANGLE*Math.PI/180;
    globe.material.uniforms.uCompareLight.value.copy(side).multiplyScalar((compare==='west'?-1:1)*Math.cos(uplift)).addScaledVector(n,Math.sin(uplift));
    globe.material.uniforms.uEchoMode.value=mode;
    if(view==='detail'){
      // The selected intersection occupies the same projected point when
      // the light is reversed. Orbit camera and ship input remain untouched.
      const towards=new THREE.Vector3(.07,-.015,1).normalize();
      globe.quaternion.setFromUnitVectors(n,towards);
      globe.rotateOnWorldAxis(towards,-.23);
    }else globe.quaternion.copy(pose);
    Object.assign(controls,{lens:view,compare,site});
    return true;
  }};
  stage.echoI=controls;
}
