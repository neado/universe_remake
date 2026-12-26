import {frame,MODES,TILT} from './model.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
const glNoise=`
${ARTISAN_DETAIL_GLSL}
float hash3(vec3 p){return artH3(p);}
float ni(vec3 p){return artN3(p);}
float ft(vec3 p){return .56*ni(p)+.29*ni(p*2.13)+.15*ni(p*4.32);}
float curve(float q,float width){return exp(-(q*q)/(width*width));}
`;
function globeMat(T,r){
 return new T.ShaderMaterial({uniforms:{rad:{value:r},uCarinaViewing:{value:0},uSunLocal:{value:new T.Vector3(Math.cos(TILT),-Math.sin(TILT),0)}},
 vertexShader:`varying vec3 Body,Observer;
 void main(){
  Body=position;
  vec3 distance=cameraPosition-modelMatrix[3].xyz;
  Observer=vec3(dot(modelMatrix[0].xyz,distance),dot(modelMatrix[1].xyz,distance),dot(modelMatrix[2].xyz,distance));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying vec3 Body,Observer;
 uniform float uCarinaViewing;
 uniform vec3 uSunLocal;${glNoise}
 void main(){
  vec3 p=normalize(Body);
  vec3 sw=p+artWarp(p*vec3(1.0,2.2,1.0))*.11;
  float lat=p.y;
  float longitude=atan(p.x,p.z);
  float macro=artStone(sw*vec3(3.4,9.5,3.4)+2.1)-.5;
  float meso=artStone(sw*vec3(9.5,28.0,9.5)+macro*2.4)-.5;
  float silk=artN3(sw*vec3(28.,78.,28.)+meso*2.2)-.5;
  float billows=ft(sw*vec3(24.,12.,24.)+vec3(1.,2.7,5.2));
  float yB=lat+macro*.13+meso*.052;
  float broad=clamp(.50+.26*cos(yB*24.+.85*sin(longitude*3.+macro*4.))+.14*sin(yB*56.+meso*5.)+silk*.24,0.,1.);
  // 深海蓝宝石到清澈青瓷冰蓝丝绸对流云带
  vec3 deepOcean=vec3(.009,.042,.158);
  vec3 azure=vec3(.048,.22,.42);
  vec3 frostCirrus=vec3(.44,.78,.94);
  vec3 marine=mix(deepOcean,azure,smoothstep(.10,.62,broad));
  marine=mix(marine,frostCirrus,smoothstep(.58,.94,broad+silk*.28)*.72);
  float navyShade=.024*curve(lat-.20,.11);
  marine-=vec3(.005,.040,.065)*navyShade*5.;
  float south=1.-smoothstep(-.92,-.73,lat);
  float darkBorder=curve(lat+.842+.017*sin(longitude*3.+.6),.038);
  vec3 hood=mix(vec3(.014,.052,.145),vec3(.085,.22,.34),.32+.48*billows);
  marine=mix(marine,hood,south*.92)*(1.-darkBorder*.26);
  // 南极高纬亮云带环领（保留原生构造并强化丝绸云羽层次）
  float displacement=.022*sin(2.*longitude+.65)+.010*cos(5.*longitude-.92)+.008*sin(8.*longitude+2.5*billows);
  float latitudeCollar=-.735+displacement+.014*(billows-.5);
  float filaments=curve(lat-latitudeCollar,.021+.012*billows);
  float veil=curve(lat-latitudeCollar+.034+.017*sin(3.*longitude),.024)*.28;
  float tuft=smoothstep(.28,.74,ft(sw*vec3(38.,118.,38.)));
  float weather=.50+.27*sin(longitude*2.+1.15)+.23*sin(longitude*5.-1.54);
  float amount=filaments*(.52+.34*weather+.24*tuft)+veil;
  vec3 pale=mix(vec3(.42,.74,.92),vec3(.92,.96,1.0),smoothstep(.25,.80,tuft+.20*weather));
  marine=mix(marine,pale,clamp(amount*.94,0.,.95));
  marine*=.88+.24*smoothstep(-.22,.26,silk+meso*.4);

  float mu0=dot(p,uSunLocal),mu=max(.06,dot(p,normalize(Observer-Body)));
  float geo=pow(mu,.50);
  float day=pow(max(mu0,0.),.64);
  float lf=mix(geo,1.,uCarinaViewing);
  float rim=pow(1.-mu,3.0);
  vec3 color=marine*(.048+day*1.36*lf);
  color+=vec3(.24,.66,1.0)*rim*(.07+.58*smoothstep(-.18,.48,mu0));
  color+=vec3(.65,.88,1.0)*pow(1.-mu,6.0)*smoothstep(-.10,.45,mu0)*.26;
  gl_FragColor=vec4(max(color,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
}
function gauzyRings(T,r){
 const geo=new T.RingGeometry(1.24*r,2.04*r,240,10);
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{rad:{value:r}},
 vertexShader:`varying vec2 q;uniform float rad;void main(){q=position.xy/rad;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 q;${glNoise}
 void main(){
  float radius=length(q),b=atan(q.y,q.x);
  float phaseCurve=.55+.28*sin(b+.61)+.17*cos(2.*b-1.4);
  float density=.68*curve(radius-1.664,.032)+.34*curve(radius-1.464,.016)+.42*curve(radius-1.84,.020)+.14*curve(radius-1.592,.14);
  float ripple=.80+.20*cos(radius*140.+sin(b*3.)*.4);
  float a=density*phaseCurve*ripple*(.82+.18*ni(vec3(q*28.,.53)));
  if(a<.005)discard;
  vec3 col=mix(vec3(.38,.62,.84),vec3(.78,.90,1.0),smoothstep(1.38,1.92,radius));
  gl_FragColor=vec4(col,min(a*.88,.88));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const m=new T.Mesh(geo,mat);m.rotation.x=-Math.PI*.5;m.name='carina-polar:thin-ring';return m;
}
export function buildCarinaPolar(T,spec,star){
 const group=new T.Group(),equator=new T.Group(),axes=new T.Matrix4();
 const body=new T.Mesh(new T.SphereGeometry(spec.radius,104,72),globeMat(T,spec.radius));
 body.name='carina-polar:collar-cloud-deck';const ring=gauzyRings(T,spec.radius);
 equator.add(body,ring);group.add(equator);group.position.set(...spec.pos);group.userData.planetBody=body;
 let mode='natural';
 const update=(_elapsed,nextSun)=>{
  if(!nextSun)return;
  const {x,north,z,sun}=frame(T,nextSun);
  equator.quaternion.setFromRotationMatrix(axes.makeBasis(x,north,z));
  body.material.uniforms.uSunLocal.value.set(sun.dot(x),sun.dot(north),sun.dot(z));
 };
 group.userData.carinaPolar={body,ring,get mode(){return mode;},setMode(k){
  if(!Object.hasOwn(MODES,k))return false;mode=k;
  body.material.uniforms.uCarinaViewing.value=k==='normalized'?1:0;return true;
 }};
 update(0,star.clone().sub(group.position));
 return {group,update};
}
