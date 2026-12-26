// Continuous body-local cloud field. Both the elevated shell and the lower
// deck sample the same field, along different rays. No picture textures.
import {LATITUDE,LONGITUDE} from './model.js';

export const vertex=`
varying vec3 localPos;
varying vec3 localEye;
void main(){
  localPos=position;
  vec3 dir=cameraPosition-modelMatrix[3].xyz;
  localEye=vec3(dot(normalize(modelMatrix[0].xyz),dir),
    dot(normalize(modelMatrix[1].xyz),dir),dot(normalize(modelMatrix[2].xyz),dir))/length(modelMatrix[0].xyz);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const base=`
varying vec3 localPos;
varying vec3 localEye;
uniform vec3 uReliefSun;
float hash(vec2 p){
  vec3 t=fract(p.xyx*vec3(.1031,.11369,.13787));
  t+=dot(t,t.yzx+19.19);
  return fract((t.x+t.y)*t.z);
}
float reliefNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){
  mat2 m=mat2(1.85,.91,-.91,1.85);
  float a=.55*reliefNoise(p);
  p=m*p+3.6;a+=.26*reliefNoise(p);
  p=m*p+2.7;a+=.13*reliefNoise(p);
  return a+.06*reliefNoise(m*p+3.);
}
float gauss(float x){ return exp(-x*x); }
vec2 cylinder(vec3 n){return vec2(atan(n.z,n.x),asin(clamp(n.y,-1.,1.)));}
float plumes(vec3 n){
  vec2 q=cylinder(n)-vec2(${LONGITUDE},${LATITUDE});
  if(abs(q.x)>.97||abs(q.y)>.51)return 0.;
  float x=q.x,y=q.y;
  float pulse=fb(q*vec2(13.,38.)+vec2(3.1,2.3));
  float grain=fb(q*vec2(77.,265.)+9.);
  float edge=fb(q*vec2(23.,154.)+34.);
  float fine=fb(q*vec2(155.,407.));
  // Two plume heads feed torn, wind-sheared strands stretching westward.
  float shear=.038*x+.009*sin(13.*x)*gauss((x+.04)*3.)+.036*(pulse-.5)+.008*(grain-.5);
  float h=y-shear;
  float breath=.57+.62*edge+.33*(pulse-.5);
  float crest=gauss(h/(.013*breath))*gauss((x-.013)*4.7);
  float curl=gauss((h-.015-.23*pow(abs(x+.065),1.54))/.006)*gauss((x+.174)*7.);
  float fan=gauss((h+.026+.018*cos(12.*x)+.2*x*x)/.008)*gauss((x-.064)*5.8);
  float nearCloud=gauss((h-.006)/.027)*gauss((x-.045)*13.);
  float tufts=gauss((h-.044+.017*sin(12.*x))/.014)*gauss((x-.196)*12.);
  float wisps=gauss((h-.11-.072*sin(2.8*x))/.006)*gauss((x+.28)*6.);
  float remote=gauss((h+.30+.023*sin(6.*x))/.012)*gauss((x+.28)*5.);
  float shafts=.44*gauss((h+.14+.019*sin(7.*x))/.009)*gauss((x-.23)*4.3);
  float bias=(edge-.5)*.58+(grain-.5)*.91+(fine-.5)*.38;
  float body=(crest+curl*.73+fan*.78+nearCloud*.72+tufts*.79+wisps*.62+remote*.54+shafts);
  return smoothstep(.05,1.07,body*(1.12+bias*1.41))+body*.092;
}
`;
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export const cloud=base+`
void main(){
  vec3 n=normalize(localPos);
  float a=plumes(n);
  if(a<.008)discard;
  float m=dot(n,uReliefSun);
  // Billow texture remains visible even in the optically thick cores.
  vec2 cell=cylinder(n)*vec2(95.,197.);
  float billow=fb(cell+2.4*fb(cell*.45));
  float lum=(.018+1.3*sqrt(max(0.,m)))*(.67+.59*billow);
  // Tops face the illumination on the lower, starward side.
  float rim=smoothstep(.22,.94,billow)*(.59-.31*a);
  vec3 rgb=mix(vec3(.29,.54,.74),vec3(.92,.92,.84),smoothstep(.1,1.09,.72*a+rim));
  gl_FragColor=vec4(rgb*lum,min(1.,a));
`+finish;
export const deck=base+`
uniform float uIceCloudLift, uIceCloudShadow;
void main(){
  vec3 n=normalize(localPos);
  vec3 viewDir=normalize(localEye-localPos);
  float mu=dot(n,uReliefSun),eye=max(.0,dot(viewDir,n));
  // Exact first intersection with the higher spherical cloud surface.
  float r=1.+uIceCloudLift;
  float t=sqrt(mu*mu+r*r-1.)-mu;
  vec3 intercept=(n+t*uReliefSun)/r;
  float shadow=min(1.,plumes(intercept))*uIceCloudShadow*smoothstep(.0,.17,mu);

  // A single entraining eddy and latitude-dependent zonal bands; weather is
  // painted as a stationary observation, not a time integration.
  vec2 coord=cylinder(n);
  vec2 a=(coord-vec2(.51,-.33))*vec2(3.75,7.81);
  a.y+=.21*a.x;
  a.y+=.14*sin(a.x*3.84+1.9*a.y)*exp(-.89*dot(a,a))+.12*a.x*a.x*exp(-.63*dot(a,a));
  float radial=length(a);
  float twist=2.5*exp(-.94*radial*radial);
  mat2 rot=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
  vec2 swirled=rot*a;
  vec2 g=coord+(swirled-a)*vec2(.25,.13);
  // Fade the non-periodic detail before the back meridian and the poles.
  float front=smoothstep(-1.,-.57,n.x)*(1.-smoothstep(.90,1.,abs(n.y)));
  float roll=fb(g*vec2(7.7,19.)+12.19);
  float cirrus=fb(g*vec2(18.,79.)+21.*roll);
  g.y+=front*(.036*(roll-.5)+.006*(cirrus-.5));
  float jet=fb(g*vec2(3.2,33.9));
  float ribbon=fb(g*vec2(7.3,173.)+.24*cirrus);
  float lace=fb(g*vec2(46.,525.)+1.62*ribbon);
  float turbulence=front*(.37*(jet-.5)+.28*(ribbon-.5)+.11*(lace-.5)+.12*(roll-.5));
  float y=g.y;
  float broad=.49+.20*cos(y*12.-1.6)+.085*sin(y*31.+.77)-.18*gauss((y+.155)/.042);
  vec3 deep=vec3(.008,.044,.152),blue=vec3(.062,.265,.475),aqua=vec3(.26,.58,.76);
  float value=broad+turbulence*1.55;
  vec3 ocean=mix(deep,blue,smoothstep(-.16,.68,value));
  ocean=mix(ocean,aqua,smoothstep(.46,1.08,value));
  float vortex=length(swirled+vec2(.05,-.05))+.22*(roll-.5)+.071*(cirrus-.5);
  float lip=gauss((vortex-.97)/.093)*smoothstep(-.78,.56,swirled.x)*(.22+cirrus*.40);
  ocean=mix(ocean,vec3(.28,.62,.80),lip);
  ocean=mix(ocean,vec3(.004,.024,.115)*(.67+jet),1.-smoothstep(.43,.98,vortex));
  float shreds=gauss((vortex-1.11)/.23)*smoothstep(.34,.84,roll)*smoothstep(.42,.86,jet+.59*(ribbon-.5));
  ocean=mix(ocean,vec3(.74,.90,.96),shreds*.72);
  float day=pow(max(mu,.0),.64)*1.38;
  float phase=.52+.48*pow(eye,.44);
  float haze=smoothstep(-.16,.36,mu)*pow(1.-eye,3.1);
  vec3 color=ocean*(.036+day*phase+.095*smoothstep(-.16,.14,mu));
  color*=1.-vec3(.90,.82,.64)*shadow;
  color+=vec3(.22,.64,.96)*haze*.58;
  gl_FragColor=vec4(max(color,vec3(0.)),1.);
`+finish;

export const rings=base+`
uniform float uReliefRadius;
void main(){
  vec3 q=localPos/uReliefRadius;
  float d=length(q.xz);
  float az=atan(q.z,q.x);
  float w=max(.004,min(.028,.48*fwidth(d)));
  float band=gauss((d-1.59)/(.011+w))*.58+gauss((d-1.91)/(.009+w))*.82;
  float mist=gauss((d-1.668)/.096)*.16+gauss((d-1.395)/.058)*.085;
  float arc=.75+.22*sin(3.*az+1.8)+.08*cos(7.*az+.3)+.28*gauss((az-.64)*9.);
  float a=(band+mist)*arc*(.90+.20*reliefNoise(q.xz*42.));
  if(a<.003)discard;
  vec3 v=normalize(localEye-localPos);
  float lum=.68+.62*pow(max(0.,-dot(v,uReliefSun)),2.);
  float k=max(0.,-dot(q,uReliefSun));
  float lit=smoothstep(.97,1.04,length(q+k*uReliefSun));
  vec3 c=mix(vec3(.38,.62,.84),vec3(.82,.86,.92),smoothstep(1.56,1.94,d));
  gl_FragColor=vec4(c*lum*(.05+.95*lit),min(a*1.12,.92));
`+finish;
