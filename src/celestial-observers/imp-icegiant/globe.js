import {basis,BANDS} from './model.js';
const noise=`
float hash(vec3 p){p=fract(p*.3183099+vec3(.51,.21,.87));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 p){vec3 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);return mix(
mix(mix(hash(a),hash(a+vec3(1,0,0)),t.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),t.x),t.y),
mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),t.x),mix(hash(a+vec3(0,1,1)),hash(a+vec3(1,1,1)),t.x),t.y),t.z);}
float f3(vec3 q){return .53*n3(q)+.29*n3(q*2.14)+.118*n3(q*4.34)+.062*n3(q*8.32);}
vec2 vortexCoord(vec3 p){
 float lat=asin(clamp(p.y,-.999,.999));
 float lon=atan(p.x,p.z);
 float lx=lon-.462;
 float ly=lat-.254;
 return vec2(lx*.985+ly*.171,ly*.985-lx*.171);
}
float bump(float x,float s){return exp(-x*x/(s*s));}
`;
const vertex=`
varying vec3 P,V;
void main(){P=normalize(position);V=normalize(cameraPosition-modelMatrix[3].xyz);
  V=vec3(dot(modelMatrix[0].xyz,V),dot(modelMatrix[1].xyz,V),dot(modelMatrix[2].xyz,V));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
function materials(THREE){
 const low=new THREE.ShaderMaterial({uniforms:{uGain:{value:1.0}},vertexShader:vertex,fragmentShader:`
  varying vec3 P,V;uniform float uGain;${noise}
  void main(){
   vec3 p=normalize(P); vec2 q=vortexCoord(p);
   float lat=asin(clamp(p.y,-.999,.999));
   float shade=max(p.x,0.);
   float lam=smoothstep(-.135,.56,p.x);
   float lowerJitter=f3(p*vec3(13.,25.,13.));
   float macro=f3(p*vec3(5.,13.,5.));
   float tint=.40*macro+.35*lowerJitter+.25*sin(17.*lat+8.*macro);
   vec3 base=mix(vec3(.014,.072,.23),vec3(.054,.192,.345),smoothstep(-.04,.79,tint));
   float sheared=bump(lat+.29+.021*sin(7.*p.x+5.*p.z),.032)*(.4+.6*f3(p*vec3(19.,5.,21.)));
   base+=vec3(.012,.046,.061)*sheared;
   vec2 j=q+vec2(.065*(lowerJitter-.5),.035*(macro-.5));
   float edge=length(j/vec2(.427,.182));
   float vortex=1.-smoothstep(.77,1.10,edge);
   float swirl=.5+.5*sin(18.*edge-1.7*atan(j.y,j.x)+3.*lowerJitter);
   vec3 hollow=mix(vec3(.006,.015,.060),vec3(.018,.048,.128),.26+.50*swirl);
   base=mix(base,hollow,vortex*.89);
   float rimWake=bump(edge-.975,.088)*bump(j.x+.04,.50)*smoothstep(-.13,.10,j.y);
   base+=rimWake*vec3(.020,.045,.064)*(.30+.70*lowerJitter);
   float under=bump(q.y+.205+.14*q.x+.058*sin(q.x*9.),.042)*bump(q.x-.10,.49)*smoothstep(.27,.65,lowerJitter);
   base+=under*vec3(.036,.116,.213);
   float view=max(dot(normalize(V),p),0.);
   float rim=pow(1.-view,3.4);
   vec3 color=base*uGain*(.11+1.47*pow(shade,.78)+.49*lam)+vec3(.014,.033,.078)*(.05+.61*rim)*lam;
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const cloud=new THREE.ShaderMaterial({uniforms:{uGain:{value:1.0}},vertexShader:vertex,transparent:true,depthWrite:false,fragmentShader:`
  varying vec3 P,V;uniform float uGain;${noise}
  void main(){
   vec3 p=normalize(P);vec2 q=vortexCoord(p);
   float x=q.x,y=q.y;
   float filament=0., l=f3(vec3(x*25.,y*48.,1.9));
   float edge=.196+.073*cos(x*4.5)-.125*x;
   float warp=.019*sin(x*28.9+.37)+.025*(l-.5)+.014*sin(x*12.4);
   // Offshore-looking veils are sparse streaks on one elevated shell, not land.
   float plume=bump(y-edge-warp,.051)*bump(x+.085,.43);
   filament+=plume*mix(.34,1.,l);
   filament+=bump(y-(edge+.047+warp*.55),.023)*bump(x-.19,.32)*(.30+.68*l);
   filament+=bump(y-(edge+.101-warp*.83),.016)*bump(x-.10,.22)*(.27+.60*l);
   float secondary=bump(x+.63,.132)*bump(y+.43+.18*x,.019)*smoothstep(.28,.62,l);
   float strands=bump(y+(.54+.033*sin(x*13.)),.016)*bump(x-.43,.37)*smoothstep(.36,.64,l);
   filament+=secondary*.48+strands*.31;
   float a=smoothstep(.105,.89,filament)*.94*uGain*smoothstep(-.14,.27,p.x);
   if(a<.014)discard;
   vec3 main=mix(vec3(.42,.58,.77),vec3(.97,.93,.84),smoothstep(.10,.80,filament));
   gl_FragColor=vec4(main*(.89+.41*uGain),a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 return {low,cloud};
}
function ring(THREE,r){
 const g=new THREE.RingGeometry(1.26*r,2.10*r,208,8);
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`varying vec2 At;void main(){At=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 uniforms:{radius:{value:r}},
 fragmentShader:`varying vec2 At;uniform float radius;${noise}
 void main(){
  vec2 xy=At/radius; float rho=length(xy), theta=atan(xy.y,xy.x);
  float arc=.17+.83*pow(max(0.,.5+.5*cos(theta-1.98)),14.);
  float radiance=.56*bump(rho-1.46,.019)+.38*bump(rho-1.72,.013)+.88*arc*bump(rho-1.93,.018);
  radiance+=.09*bump(rho-1.67,.118);
  float scatter=.36+.55*pow(.5+.5*cos(theta+.48),.64);
  float grain=.78+.22*n3(vec3(xy*31.,2.));
  float a=radiance*scatter*grain;
  if(a<.007)discard;
  gl_FragColor=vec4(vec3(.35,.49,.62),min(a*1.00,.80));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(g,m);
 mesh.name='outer-azure:thin-segmented-rings';mesh.rotation.set(-1.28,.04,-.38);return mesh;
}
export function buildAzure(THREE,spec,star){
 const group=new THREE.Group(),orient=new THREE.Group(),axes=new THREE.Matrix4();
 const r=spec.radius,mat=materials(THREE);
 const planet=new THREE.Mesh(new THREE.SphereGeometry(r,104,72),mat.low);
 planet.name='outer-azure:lower-cloud-top';
 const high=new THREE.Mesh(new THREE.SphereGeometry(r*1.030,104,72),mat.cloud);
 high.name='outer-azure:elevated-cloud-feathers';
 const rings=ring(THREE,r);
 orient.add(planet,high,rings);group.add(orient);group.position.set(...spec.pos);
 group.userData.planetBody=planet;
 let band='visible';
 const setBand=k=>{if(!Object.hasOwn(BANDS,k))return false;band=k;
  mat.low.uniforms.uGain.value=BANDS[k].lower;mat.cloud.uniforms.uGain.value=BANDS[k].upper;return true;};
 const update=(_elapsed,sun)=>{
  if(!sun)return;
  const {x,y,z}=basis(THREE,sun);
  orient.quaternion.setFromRotationMatrix(axes.makeBasis(x,y,z));
 };
 update(0,star.clone().sub(group.position));
 group.userData.outerAzure={setBand,get band(){return band;},planet,high,rings};
 return {group,update};
}
