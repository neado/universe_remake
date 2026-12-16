import {OBLATE,REFERENCE,LAT_A,LAT_B,DEFAULT,normalize,clamp} from './model.js';
const W=1152,H=576;
const mix=(a,b,f)=>a+(b-a)*f;
const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f);};
function hash(x,y,z){
 let q=Math.imul(x,21895189)^Math.imul(y,72855111)^Math.imul(z,92116997);
 q=Math.imul(q^(q>>>16),0x7feb352d);q=Math.imul(q^(q>>>15),0x846ca68b);
 return ((q^(q>>>16))>>>0)/0xffffffff;
}
function noise(x,y,z){
 const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
 const a=smooth(0,1,x-X),b=smooth(0,1,y-Y),c=smooth(0,1,z-Z);
 const layer=k=>mix(mix(hash(X,Y,k),hash(X+1,Y,k),a),mix(hash(X,Y+1,k),hash(X+1,Y+1,k),a),b);
 return mix(layer(Z),layer(Z+1),c);
}
const ellipse=(x,y)=>Math.hypot(x,y);
const turn=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
const g=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,2));
// These are synthetic elongated cloud vortices; the texture is derived from no spacecraft map.
const CELLS=[
 [1.29,.22,.38,.102, 1,.84],[1.91,-.225,.51,.140,-1,1.0],
 [.60,-.105,.27,.078,1,.89],[1.21,.54,.245,.086,-1,.82],
 [2.43,.33,.279,.085,1,.73],[-.90,-.30,.45,.134,-1,.87],
 [-2.22,.25,.37,.095,1,.87],[2.38,-.52,.37,.10,1,.57],
];
function evaluateVortices(lon,lat,out){
 let cloud=0,warm=0;
 for(const [a,b,w,h,s,amp] of CELLS){
  if(Math.abs(lat-b)>h*2.0)continue;
  const y=(lat-b)/h, x=turn(lon-a)/w+.19*s*y;
  if(Math.abs(x)>2.05)continue;
  const r=ellipse(x,y), t=Math.atan2(y,x), core=g(r,0,.46);
  const gust=Math.sin(13*r+s*t*2.9-s*7.4*Math.exp(-r*.99));
  cloud+=amp*(.34*g(r,.78,.22)+.11*gust*g(r,.72,.53)-.33*core+.053*g(r,1.18,.27));
  warm+=amp*(b<-.14?.63:.18)*g(r,.44,.51);
 }
 out.cloud=cloud;out.warm=clamp(warm);
}
let texels;
function atmosphere(){
 if(texels)return texels;
 const b=new Uint8Array(W*H*4), swirl={cloud:0,warm:0};
 for(let j=0;j<H;j++){
  const lat=(j+.5)/H*Math.PI-Math.PI/2, y=Math.sin(lat), s=Math.cos(lat);
  for(let i=0;i<W;i++){
   const lon=(i+.5)/W*2*Math.PI-Math.PI, x=Math.sin(lon)*s, z=Math.cos(lon)*s;
   const n=noise(x*6+3,y*22,z*6), finer=noise(x*27,y*105+4,z*27), dust=noise(x*68,y*178,z*68+7);
   const jet=lat+.020*Math.sin(lon*4+lat*13+.6)+.031*(n-.5)+.012*Math.cos(lon*9-lat*19);
   const lace=.14*Math.sin(27*jet)+.11*Math.cos(54*jet+.6)+.045*Math.sin(112*jet+.1);
   const traces=.12*(finer-.5)+.053*(dust-.5);
   evaluateVortices(lon,lat,swirl);
   let tone=clamp(.52+lace+traces+swirl.cloud+.10*(n-.5));
   const ivory=clamp(.06+ .33*g(jet,-.30,.14)+.20*g(jet,.50,.10)+.20*swirl.warm);
   const cold=[mix(.035,.47,tone),mix(.069,.646,tone),mix(.135,.745,tone)];
   const warm=[mix(.118,.693,tone),mix(.104,.594,tone),mix(.087,.449,tone)];
   const i4=(j*W+i)*4;
   for(let k=0;k<3;k++)b[i4+k]=Math.round(clamp(mix(cold[k],warm[k],ivory)+swirl.warm*[.17,.049,-.026][k])*255);
   b[i4+3]=255;
  }
 }
 texels=b;return b;
}
const V=`
uniform float radius;
uniform vec3 uLight;
varying vec3 vP,vN,vEye,vSolar;
void main(){
 vP=position/radius;vN=normal;
 vec3 e=cameraPosition-modelMatrix[3].xyz;
 vec3 X=normalize(modelMatrix[0].xyz),Y=normalize(modelMatrix[1].xyz),Z=normalize(modelMatrix[2].xyz);
 vSolar=vec3(dot(X,uLight),dot(Y,uLight),dot(Z,uLight));
 vEye=vec3(dot(X,e),dot(Y,e),dot(Z,e))/radius;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const F=`
uniform sampler2D clouds;
uniform vec2 uRingSpan;
uniform float uRingDepth;
uniform float phase;
uniform float referenceMode;
uniform float showTracers;
varying vec3 vP,vN,vEye,vSolar;
const float PI=3.14159265359, F=${OBLATE}, anchor=${REFERENCE}, latA=${LAT_A}, latB=${LAT_B};
float g(float x,float c,float s){float t=(x-c)/s;return exp(-t*t);}
float rate(float lat){
 return .435*g(lat,latA,.138)-.399*g(lat,latB,.123)+.275*g(lat,-.39,.20)-.210*g(lat,.62,.17)-.088*g(lat,-.77,.20);
}
float shift(float lat){return phase*mix(rate(lat),.135,referenceMode);}
float angdiff(float u,float w){return mod(u-w+PI,2.*PI)-PI;}
float spot(float lon,float lat,float b){
 return 1.-smoothstep(.84,1.17,length(vec2(angdiff(lon,anchor+shift(b))/.030,(lat-b)/.014)));
}
float shortTrace(float lon,float lat,float b){
 float l=angdiff(lon,anchor), offsetLon=shift(b),lo=min(0.,offsetLon),hi=max(0.,offsetLon);
 return (1.-smoothstep(.006,.012,abs(lat-b)))*smoothstep(lo-.008,lo+.006,l)*(1.-smoothstep(hi-.006,hi+.008,l));
}
void main(){
 vec3 q=normalize(vec3(vP.x,vP.y/F,vP.z)),N=normalize(vN),L=normalize(vSolar),V=normalize(vEye-vP);
 float lat=asin(clamp(q.y,-1.,1.)),lon=atan(q.x,q.z);
 vec3 tex=texture2D(clouds,vec2((lon-shift(lat))/(2.*PI)+.5,lat/PI+.5)).rgb;
 float mu=dot(N,L), day=max(0.,mu), limb=pow(1.-max(0.,dot(N,V)),3.2);
 float ringShade=1.;
 if(vP.y*L.y<0.){
  float ringRadius=length(vP.xz-vP.y*L.xz/(sign(L.y)*max(.035,abs(L.y))));
  float R=(ringRadius-uRingSpan.x)/uRingSpan.y;
  float band=smoothstep(.00,.08,R)*(1.-smoothstep(.86,1.,R));
  float gap=smoothstep(.022,.070,abs(R-.58));
  ringShade=1.-band*gap*uRingDepth;
 }
 float illum=.034+.085*smoothstep(-.21,.12,mu)+1.19*pow(day,.79)*ringShade;
 vec3 color=tex*illum*(1.-.21*limb);
 color+=vec3(.14,.28,.45)*limb*(.15+.64*sqrt(day))*(.71+.29*ringShade);
 if(showTracers>.5){
  float meridian=(1.-smoothstep(.005,.013,abs(angdiff(lon,anchor))))*smoothstep(-.20,-.13,lat)*(1.-smoothstep(.39,.47,lat));
  float bA=spot(lon,lat,latA),bB=spot(lon,lat,latB);
  float aT=shortTrace(lon,lat,latA),bT=shortTrace(lon,lat,latB);
  color=mix(color,vec3(.65,.74,.90),meridian*.63);
  color=mix(color,vec3(1.0,.54,.105),clamp(bA+.64*aT,0.,1.));
  color=mix(color,vec3(.091,.94,1.),clamp(bB+.64*bT,0.,1.));
 }
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createOlympusGlobeMaterial(T,w,sunDir){
 const map=new T.DataTexture(atmosphere(),W,H,T.RGBAFormat,T.UnsignedByteType);
 map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;
 map.wrapS=T.RepeatWrapping;map.needsUpdate=true;
 const mat=new T.ShaderMaterial({vertexShader:V,fragmentShader:F,uniforms:{
  radius:{value:w.radius},uLight:{value:sunDir.clone()},uWeatherTime:{value:0},
  uRingSpan:{value:new T.Vector2(1.32,1.10)},uRingDepth:{value:w.ringShadowStrength??.25},
  clouds:{value:map},phase:{value:0},referenceMode:{value:0},showTracers:{value:0}
 }});
 mat.addEventListener('dispose',()=>map.dispose());
 const o={...DEFAULT};
 const set=partial=>{
  Object.assign(o,normalize({...o,...partial}));
  mat.uniforms.phase.value=o.phase;
  mat.uniforms.referenceMode.value=Number(o.reference==='solid');
  mat.uniforms.showTracers.value=Number(o.guides);
  return {...o};
 };
 mat.userData.olympus={set,settings:()=>({...o}),reset:()=>set(DEFAULT)};
 return mat;
}
