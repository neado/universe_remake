import {basis,BANDS} from './model.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
const noise=`
${ARTISAN_DETAIL_GLSL}
float hash(vec3 p){return artH3(p);}
float n3(vec3 p){return artN3(p);}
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
   vec3 sw=p+artWarp(p*vec3(1.0,2.4,1.0))*.11;
   float lat=asin(clamp(p.y,-.999,.999));
   float shade=max(p.x,0.);
   float lam=smoothstep(-.15,.54,p.x);
   float lowerJitter=f3(sw*vec3(12.,26.,12.));
   float macro=f3(sw*vec3(5.,13.,5.));
   float silk=artN3(sw*vec3(28.,78.,28.)+lowerJitter*2.2)-.5;
   float tint=.34*macro+.30*lowerJitter+.24*sin(20.*lat+7.*macro)+.16*sin(46.*lat+lowerJitter*5.)+.18*silk;
   vec3 base=mix(vec3(.010,.054,.21),vec3(.078,.28,.52),smoothstep(-.08,.76,tint));
   base=mix(base,vec3(.34,.68,.88),smoothstep(.60,.96,tint+silk*.25)*.62);
   float sheared=bump(lat+.29+.021*sin(7.*p.x+5.*p.z),.034)*(.4+.6*f3(sw*vec3(19.,6.,21.)));
   base+=vec3(.042,.12,.18)*sheared;
   vec2 j=q+vec2(.065*(lowerJitter-.5),.035*(macro-.5));
   float edge=length(j/vec2(.427,.182));
   float vortex=1.-smoothstep(.77,1.10,edge);
   float swirl=.5+.5*sin(18.*edge-1.7*atan(j.y,j.x)+3.*lowerJitter);
   vec3 hollow=mix(vec3(.004,.014,.068),vec3(.024,.078,.21),.26+.54*swirl);
   base=mix(base,hollow,vortex*.90);
   float rimWake=bump(edge-.975,.088)*bump(j.x+.04,.50)*smoothstep(-.13,.10,j.y);
   base+=rimWake*vec3(.06,.16,.24)*(.35+.65*lowerJitter);
   float under=bump(q.y+.205+.14*q.x+.058*sin(q.x*9.),.044)*bump(q.x-.10,.49)*smoothstep(.26,.65,lowerJitter);
   base+=under*vec3(.085,.24,.38);
   base*=.88+.24*smoothstep(-.22,.26,silk);
   float view=max(dot(normalize(V),p),0.);
   float rim=pow(1.-view,3.0);
   vec3 color=base*uGain*(.085+1.45*pow(shade,.76)+.42*lam)+vec3(.18,.52,.94)*(.05+.62*rim)*lam;
   gl_FragColor=vec4(max(color,vec3(0.)),1.);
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
   float plume=bump(y-edge-warp,.051)*bump(x+.085,.43);
   filament+=plume*mix(.34,1.,l);
   filament+=bump(y-(edge+.047+warp*.55),.023)*bump(x-.19,.32)*(.30+.68*l);
   filament+=bump(y-(edge+.101-warp*.83),.016)*bump(x-.10,.22)*(.27+.60*l);
   float secondary=bump(x+.63,.132)*bump(y+.43+.18*x,.019)*smoothstep(.28,.62,l);
   float strands=bump(y+(.54+.033*sin(x*13.)),.016)*bump(x-.43,.37)*smoothstep(.36,.64,l);
   filament+=secondary*.48+strands*.31;
   float a=smoothstep(.095,.86,filament)*.95*uGain*smoothstep(-.16,.26,p.x);
   if(a<.014)discard;
   vec3 main=mix(vec3(.52,.72,.92),vec3(1.0,.97,.92),smoothstep(.10,.78,filament));
   gl_FragColor=vec4(main*(.94+.42*uGain),a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 return {low,cloud};
}
function ring(THREE,r){
 const g=new THREE.RingGeometry(1.26*r,2.10*r,240,8);
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`varying vec2 At;void main(){At=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 uniforms:{radius:{value:r}},
 fragmentShader:`varying vec2 At;uniform float radius;${noise}
 void main(){
  vec2 xy=At/radius; float rho=length(xy), theta=atan(xy.y,xy.x);
  float arc=.24+.76*pow(max(0.,.5+.5*cos(theta-1.98)),10.);
  float radiance=.66*bump(rho-1.46,.022)+.46*bump(rho-1.72,.016)+.92*arc*bump(rho-1.93,.022);
  radiance+=.14*bump(rho-1.67,.125);
  float scatter=.48+.52*pow(.5+.5*cos(theta+.48),.64);
  float grain=.80+.20*cos(rho*160.+sin(theta*4.)*.3)*n3(vec3(xy*31.,2.));
  float a=radiance*scatter*grain;
  if(a<.006)discard;
  vec3 col=mix(vec3(.44,.66,.86),vec3(.82,.92,1.0),smoothstep(1.38,1.96,rho));
  gl_FragColor=vec4(col,min(a*1.08,.88));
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
