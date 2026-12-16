import {frame,MODES,TILT} from './model.js';
const glNoise=`
float hash3(vec3 p){p=fract(p*.3183099+vec3(.51,.27,.92));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ni(vec3 p){vec3 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);return mix(
mix(mix(hash3(a),hash3(a+vec3(1,0,0)),t.x),mix(hash3(a+vec3(0,1,0)),hash3(a+vec3(1,1,0)),t.x),t.y),
mix(mix(hash3(a+vec3(0,0,1)),hash3(a+vec3(1,0,1)),t.x),mix(hash3(a+vec3(0,1,1)),hash3(a+vec3(1,1,1)),t.x),t.y),t.z);}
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
  float lat=p.y;
  float longitude=atan(p.x,p.z);
  float streaks=ft(p*vec3(9.9,32.1,9.9)+.12);
  float billows=ft(p*vec3(25.,12.,25.)+vec3(1.,2.7,5.2));
  float eased=smoothstep(.21,.85,streaks);
  float broad=(.51+.12*cos(lat*18.+.7*sin(longitude*3.)))*.66+.34*eased;
  vec3 marine=mix(vec3(.010,.062,.184),vec3(.041,.160,.287),broad);
  float navyShade=.018*curve(lat-.22,.116);
  marine-=vec3(.005,.040,.062)*navyShade*6.;
  float south=1.-smoothstep(-.92,-.73,lat);
  float darkBorder=curve(lat+.842+.017*sin(longitude*3.+.6),.038);
  vec3 hood=mix(vec3(.012,.040,.100),vec3(.045,.124,.194),.33+.44*billows);
  marine=mix(marine,hood,south*.94)*(1.-darkBorder*.23);
  // A geographically anchored Southern latitude collar, not the limb.
  // Integer azimuthal harmonics avoid a texture seam at +/- pi.
  float displacement=.022*sin(2.*longitude+.65)+.010*cos(5.*longitude-.92)+.008*sin(8.*longitude+2.5*billows);
  float latitudeCollar=-.735+displacement+.014*(billows-.5);
  float filaments=curve(lat-latitudeCollar,.019+.011*billows);
  float veil=curve(lat-latitudeCollar+.034+.017*sin(3.*longitude),.021)*.20;
  float tuft=smoothstep(.32,.71,ft(p*vec3(38.,122.,38.)));
  float weather=.50+.27*sin(longitude*2.+1.15)+.23*sin(longitude*5.-1.54);
  float amount=filaments*(.48+.34*weather+.22*tuft)+veil;
  vec3 pale=mix(vec3(.34,.65,.82),vec3(.82,.89,.93),smoothstep(.3,.8,tuft+.19*weather));
  marine=mix(marine,pale,clamp(amount*.90,0.,.92));
  float mu0=dot(p,uSunLocal),mu=max(.075,dot(p,normalize(Observer-Body)));
  float geo=pow(mu,.52);
  float day=pow(max(mu0,0.),.61);
  float lf=mix(geo,1.,uCarinaViewing);
  float narrowHaze=pow(1.-mu,7.0)*smoothstep(-.10,.40,mu0)*.034;
  vec3 color=marine*(.073+day*1.31*lf)+vec3(.030,.201,.34)*narrowHaze;
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
}
function gauzyRings(T,r){
 const geo=new T.RingGeometry(1.24*r,1.98*r,224,10);
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{rad:{value:r}},
 vertexShader:`varying vec2 q;uniform float rad;void main(){q=position.xy/rad;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 q;${glNoise}
 void main(){
  float radius=length(q),b=atan(q.y,q.x);
  float phaseCurve=.43+.32*sin(b+.61)+.19*cos(2.*b-1.4);
  float density=.58*curve(radius-1.664,.026)+.19*curve(radius-1.464,.011)+.095*curve(radius-1.592,.126);
  float a=density*phaseCurve*(.8+.2*ni(vec3(q*27.,.53)));
  if(a<.005)discard;
  gl_FragColor=vec4(vec3(.26,.40,.56),a*.71);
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
