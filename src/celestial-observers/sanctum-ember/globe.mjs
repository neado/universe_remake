import { ID, SITES, LIGHTS } from './model.mjs';

const base= /* glsl */`
uniform sampler2D uEmberColor, uEmberRelief;
uniform float uEmberReady;
varying vec3 embLocal, embSun, embEye;
vec2 embUV(vec3 n){
  return vec2(atan(n.z,n.x)*.159154943+.5,asin(clamp(n.y,-1.,1.))*.318309886+.5);
}
float embH(vec3 n){
  vec2 p=texture2D(uEmberRelief,embUV(n)).rg;
  return ((p.r*256.+p.g)/257.)*.04-.025;
}
`;
const vertex=/* glsl */`
uniform vec3 uLight;
${base}
void main(){
  embLocal=normalize(position);
  mat3 m=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  float h=uEmberReady>.5?embH(embLocal):0.;
  vec4 wp=modelMatrix*vec4(position*(1.+h),1.);
  vec3 e=cameraPosition-wp.xyz;
  embSun=vec3(dot(uLight,m[0]),dot(uLight,m[1]),dot(uLight,m[2]));
  embEye=vec3(dot(e,m[0]),dot(e,m[1]),dot(e,m[2]));
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
const fragment= /* glsl */`
uniform int uEmberLightMode;
${base}
vec3 embNormal(vec3 n,float h){
  vec3 t=vec3(-n.z,0.,n.x);
  float k=length(t);
  if(k<.025)return n;
  t/=k;
  vec3 b=cross(t,n);
  float dx=.0031*max(.28,k),dy=.0031;
  float h1=embH(normalize(n+t*dx));
  float h2=embH(normalize(n-t*dx));
  float h3=embH(normalize(n+b*dy));
  float h4=embH(normalize(n-b*dy));
  return normalize(n-(h1-h2)*t/(2.*dx*(1.+h))-(h3-h4)*b/(2.*dy*(1.+h)));
}
float embVisibility(vec3 n,float h,vec3 light){
  if(dot(n,light)<0.)return 0.;
  vec3 p=n*(1.+h);
  float stepLength=.0031;
  float block=0.;
  for(int i=0;i<13;i++){
    vec3 ray=p+light*stepLength;
    float distanceFromCenter=length(ray);
    block=max(block,embH(ray/distanceFromCenter)+1.-distanceFromCenter);
    stepLength*=1.31;
  }
  return 1.-smoothstep(.00020,.00145,block);
}
void main(){
  vec3 n=normalize(embLocal),L=normalize(embSun),V=normalize(embEye);
  if(uEmberReady<.5){
    gl_FragColor=vec4(vec3(.30,.14,.069)*(.18+.82*max(0.,dot(n,L))),1.);
  }else {
    vec3 rock=texture2D(uEmberColor,embUV(n)).rgb;
    if(uEmberLightMode==3){
      gl_FragColor=vec4(rock,1.);
    }else{
      vec3 up=embNormal(n,embH(n));
      float direct=max(0.,dot(L,up));
      float lowFog=pow(1.-max(.0,dot(n,V)),6.0);
      bool low=uEmberLightMode==1||uEmberLightMode==2;
      float shadow=low&&direct>.015?embVisibility(n,embH(n),L):1.;
      float lit=low?.13+2.30*direct*shadow:.065+1.16*direct;
      vec3 dust=vec3(.14,.079,.036)*(.14*lowFog*max(.10,dot(n,L)+.39));
      gl_FragColor=vec4(rock*lit+dust,1.);
    }
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
function makeLimb(THREE,radius){
  const limb=new THREE.Mesh(new THREE.SphereGeometry(radius*1.0175,72,46),new THREE.ShaderMaterial({
    vertexShader:`varying vec3 p,n;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform vec3 uLight;varying vec3 p,n;void main(){vec3 N=normalize(n);float mu=abs(dot(N,normalize(cameraPosition-p)));float c=1.-mu;float daylight=.22+.78*smoothstep(-.22,.48,dot(N,normalize(uLight)));float veil=pow(clamp(c,0.,1.),5.3)*smoothstep(.005,.16,mu);gl_FragColor=vec4(.88,.48,.22,veil*daylight*.27);}`,
    side:THREE.BackSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{uLight:{value:new THREE.Vector3(-.6,.4,.6).normalize()}},
  }));
  limb.name='sanctum-ember-dust-limb';
  return limb;
}
export function createEmberGlobe(THREE,radius){
  if(!Number.isFinite(radius)||radius<=0)throw new RangeError('Invalid Ember radius');
  const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
    uLight:{value:new THREE.Vector3(-.58,.48,.66).normalize()},uEmberLightMode:{value:0},
    uEmberColor:{value:null},uEmberRelief:{value:null},uEmberReady:{value:0},
  }});
  const model=new THREE.Mesh(new THREE.SphereGeometry(radius,168,112),mat);
  model.geometry.computeBoundingSphere();
  model.geometry.boundingSphere.radius=radius*1.018;
  const dust=makeLimb(THREE,radius);
  model.add(dust);model.userData.emberOrbit=ID;model.userData.emberDust=dust;
  if(typeof globalThis.Image==='function'){
    let dead=false,ready=0,color=null,relief=null;
    const mark=()=>{if(!dead&&++ready===2)mat.uniforms.uEmberReady.value=1;};
    mat.addEventListener('dispose',()=>{dead=true;color?.dispose();relief?.dispose();});
    import('./terrain-map.mjs').then(({EMBER_COLOR,EMBER_RELIEF})=>{
      if(dead)return;
      const tl=new THREE.TextureLoader();
      color=tl.load(EMBER_COLOR,mark);
      relief=tl.load(EMBER_RELIEF,mark);
      for(const tex of [color,relief])tex.wrapS=THREE.RepeatWrapping;
      color.colorSpace=THREE.SRGBColorSpace;
      relief.minFilter=THREE.LinearFilter;relief.magFilter=THREE.LinearFilter;relief.generateMipmaps=false;
      mat.uniforms.uEmberColor.value=color;mat.uniforms.uEmberRelief.value=relief;
    }).catch(()=>{});
  }
  return model;
}
export function setEmberView(globe,site,light){
  if(globe?.userData?.emberOrbit!==ID||!Object.hasOwn(SITES,site)||!LIGHTS.includes(light))return false;
  const s=SITES[site],uniforms=globe.material.uniforms;
  globe.rotation.set(s.lat,s.lon-Math.PI/2,s.roll,'ZXY');
  uniforms.uEmberLightMode.value=LIGHTS.indexOf(light);
  if(light==='left')uniforms.uLight.value.set(-.987,.067,.151).normalize();
  else if(light==='right')uniforms.uLight.value.set(.978,.117,.163).normalize();
  else uniforms.uLight.value.copy(globe.userData.emberNatural);
  globe.userData.emberDust.visible=light==='natural';
  globe.userData.emberDust.material.uniforms.uLight.value.copy(uniforms.uLight.value);
  return true;
}
export function frameEmberOrbit(stage,{originX,originZ}){
  const p=stage?.primary;
  if(p?.userData?.emberOrbit!==ID)return false;
  const r=stage.scale.radius;
  p.position.set(originX-.09*r,-.055*r,originZ-2.45*r);
  p.userData.emberNatural=p.material.uniforms.uLight.value.clone();
  setEmberView(p,'global','natural');
  const nativeUpdate=stage.update;
  stage.update=(...args)=>{
    const chosen=p.rotation.y;
    nativeUpdate(...args);p.rotation.y=chosen;
  };
  return true;
}
