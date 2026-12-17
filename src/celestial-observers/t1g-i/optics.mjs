// One unlit fullscreen triangle. All geometry, imaging and materials here are synthetic.
import { W,H,rng } from './ice.mjs';
const vertex=`#version 300 es
void main(){
 vec2 a=vec2(gl_VertexID<<1 & 2,gl_VertexID & 2);
 gl_Position=vec4(a*2.-1.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D terrain;
uniform sampler2D stochastic;
uniform vec2 size;
uniform vec3 ref;
uniform vec3 facing;
uniform vec3 east;
uniform vec3 north;
uniform vec3 source;
uniform vec2 parent;
uniform float pRadius;
uniform float channel;
uniform float fly;
uniform float focal;
uniform float bank;
uniform float lod;
out vec4 color;
const float TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 p){
 vec2 u=floor(p), f=fract(p);
 return textureLod(stochastic,(u+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
float fbm(vec2 p) {
 float n=0.;
 mat2 rot=mat2(1.642,1.296,-1.296,1.642);
 float amp=.56;
 for(int i=0;i<7;i++) {
  n+=amp*(noise(p)-.5);
  p=rot*p+7.1; amp*=.561;
 }
 return n;
}
vec3 rand3(vec2 p) {
 vec3 a = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a += dot(a,a.yxz+33.33);
 return fract((a.xxy+a.yzz)*a.zyx);
}
vec3 stars(vec2 pos,float scale,float amount) {
 vec2 t=pos/scale;
 vec3 n=rand3(floor(t));
 vec2 r=(fract(t)-.1-.8*n.xy)*scale;
 float power=pow(n.z,7.);
 float d=length(r);
 float peak=exp(-d*d/(.18+power*1.55));
 float halo=exp(-d*.42)*.23;
 float glare=(exp(-abs(r.x)*1.86-abs(r.y)*.36)+exp(-abs(r.y)*1.86-abs(r.x)*.36))*.18;
 return mix(vec3(.57,.8,1.),vec3(1.,.76,.48),smoothstep(.23,.87,n.x))
   * power*amount*(peak+power*(halo+glare));
}
vec3 sky(vec2 xy) {
 vec2 p=(xy-size*.5)/size.y;
 vec2 q=vec2(p.x*.67+p.y*.41,p.y-.42*p.x-.03);
 float dust=fbm(q*vec2(2.,4.)+3.7);
 float wisps=fbm(q*vec2(9.,26.)+dust*vec2(-2.,4.));
 float ridge=q.y+.23*dust+.086*wisps+.098*sin(5.*q.x);
 float density=exp(-7.1*abs(ridge));
 float gases=pow(sat(.34+1.26*dust+1.16*wisps+.29*fbm(q*120.)),2.)*density;
 vec3 tint=mix(vec3(.045,.26,.41),vec3(.58,.265,.122),smoothstep(-.4,.33,q.x+dust));
 vec3 fog=vec3(.006,.011,.019)+(.075*density+.013)*tint;
 fog+=tint*gases*1.67+vec3(.038,.114,.182)*exp(-length(p+vec2(.66,.19))*4.);
 float grain=noise(xy);
 fog+=(grain-.5)*(.018+gases*.075);
 float skyWeight=.18+density*.99+.41*wisps;
 vec2 k=xy*900./size.y;
 vec3 distant=stars(k,8.,.24)+stars(k+12.2,15.,.53)+stars(k+3.7,27.,.52);
 return fog+distant*skyWeight+stars(k+11.5,57.,1.);
}
vec3 planet(vec2 uv,vec3 space) {
 float r=length(uv);
 vec3 n=vec3(uv,sqrt(max(0.,1.-r*r)));
 float incidence=dot(n,source);
 float phase=sat(incidence+.12);
 float glint=exp(-33.*abs(r-1.))*phase;
 vec3 mist=mix(vec3(.16,.48,1.),vec3(1.,.69,.39),sat(phase*1.2));
 vec3 glow=mist*(glint*1.4+exp(-5.*abs(r-1.))*phase*.25);
 float exposure=fly>.5?.68:.94;
 if(r>1.)return space+glow*exposure;
 float t=fbm(uv*vec2(5.,16.)+n.z*vec2(5.,3.));
 float cloud=fbm(vec2(n.x+uv.y*.25,n.y+uv.x*.25)*vec2(17.,54.)+t*3.);
 vec3 p=mix(vec3(.15,.21,.29),vec3(.85,.70,.56),sat(.29+1.12*t+cloud*.68));
 float dark=max(0.,dot(n,vec3(-.65,.55,.33)));
 return exposure*(p*(.08*dark+pow(phase,.73))+.5*glow+mist*phase*pow(1.-n.z,2.));
}
vec2 sampleMap(vec2 uv,float level){return textureLod(terrain,uv,level).rg;}
float iceHeight(vec2 uv,float level){return sampleMap(uv,level).y*31.875-16.;}
vec3 body(vec3 n) {
 float cosLat=max(.025,length(n.xz));
 vec2 uv=vec2(.5+atan(n.x,n.z)/TAU,.5-asin(clamp(n.y,-1.,1.))*2./TAU);
 vec3 e=normalize(vec3(n.z+.0000001,0.,-n.x));
 vec3 v=cross(n,e);
 vec3 sun=source.x*east+source.y*north+source.z*facing;
 vec3 rim=normalize(east*(-.95*source.x)-north*.37+facing*.34);
 float level=clamp(lod+.14-.56*log2(cosLat),0.,4.);
 vec2 d=exp2(level)*vec2(1./4096.,1./2048.);
 vec2 data=sampleMap(uv,level);
 float h=data.y*31.875-16.;
 float w=iceHeight(uv-vec2(d.x,0.),level);
 float x=iceHeight(uv+vec2(d.x,0.),level);
 float y=iceHeight(uv-vec2(0.,d.y),level);
 float z=iceHeight(uv+vec2(0.,d.y),level);
 float slope=.328*exp2(-level);
 vec2 micro=uv*vec2(4096.,2048.);
 vec2 fine=fly>.5?vec2(noise(micro*1.46)-.5,noise(micro*2.46)-.5)*.25:vec2(0.);
 vec3 normal=normalize(n+fine.x*e+fine.y*v+e*((w-x)*slope/max(.36,cosLat))+v*((z-y)*slope));
 float ao=clamp(1.+min(0.,(4.*h-w-x-y-z)*.10),.33,1.);
 float mu=dot(n,sun);
 float cover=1.;
 vec2 stepDir=vec2(dot(sun,e)/(4096.*cosLat),-dot(sun,v)/2048.);
 float dist=1.1;
 for(int i=0;i<8;i++) {
   float obstruction=iceHeight(uv+dist*stepDir,max(level,log2(dist)-2.5))-h;
   float rise=dist*(mu*1.22+dist*(.5/652.));
   cover=min(cover,smoothstep(-1.3,.4,(rise-obstruction)/sqrt(dist)));
   dist*=1.69;
 }
 float lambert=sat(dot(normal,sun));
 float relief=max(0.,dot(normal,rim));
 float shadow=cover*smoothstep(-.11,.08,mu);
 float incidence=lambert*shadow;
 float viewN=sat(dot(n,facing));
 float fresnel=pow(1.-viewN,3.);
 float A=data.x;
 float exposed=smoothstep(.21,.89,A);
 vec3 ice=mix(vec3(.05,.275,.39),vec3(.97,.99,1.),exposed);
 float fracture=sat((.54-A)*2.33)*sat(.56-.16*h);
 float sublimation=sat(.52-.17*h)*(.14+.86*(1.-exposed));
 float cyan=sat(1.25*fracture+.57*sublimation);
 ice=mix(ice,vec3(.024,.43,.56)*(1.-.48*fracture),cyan*.51);

 ice*=max(.56,.58+A*.56);
 vec3 light=vec3(1.,.922,.808);
 vec3 fill=vec3(.28,.55,.76);
 float iceGlare=pow(sat(dot(normal,normalize(sun+facing))),31.);
 float ambient=.014+.093*sat(dot(n,rim))+.069*relief;
 vec3 daylight=light*.908*pow(incidence,.69);
 vec3 bounce=.076*fill*sat(mu+.39)+fill*ambient;
 vec3 tint=ice*(daylight+bounce)*ao;
 tint+=vec3(.016,.162,.22)*cyan*sat(mu+.36)*ao;
 tint+=vec3(.012,.052,.106)*sat(mu+.72)*(1.-lambert);
 tint+=vec3(.014,.043,.079)*clamp(1.-abs(mu*2.68),0.,1.)*ao;
 tint+=vec3(.009,.054,.076)*(1.-exposed)*sat(1.-abs(mu*1.04))*ao;
 tint+=vec3(.008,.044,.054)*sublimation*sat(1.-mu)*sat(.36+mu);

 tint+=shadow*iceGlare*light*(.084+.21*(1.-A));
 tint+=fresnel*vec3(.13,.42,.64)*(.054+.52*relief)*ao;
 tint+=fresnel*vec3(.78,.44,.22)*incidence;
 if(channel>.5){
  float height=sat(h*.075+.53);
  float spacing=abs(fract(h*.38)-.5);
  vec3 levels=mix(vec3(.025,.07,.18),vec3(.03,.57,.69),smoothstep(.14,.62,height));
  levels=mix(levels,vec3(1.,.64,.24),smoothstep(.6,.85,height));
  float rings=smoothstep(.01,.115,spacing);
  tint=levels*(.32+.47*lambert+.46*incidence)*(.76+.24*rings)*ao;
 }
 return max(vec3(0.),tint);
}
float reliefDistance(vec3 p) {
  vec3 n=normalize(p);
  vec2 uv=vec2(.5+atan(n.x,n.z)/TAU,.5-asin(clamp(n.y,-1.,1.))*2./TAU);
  return length(p)-1.-iceHeight(uv,0.)*.00114;
}
// True grazing incidence observation: trace an elevated perspective camera
// through the shell, then refine the first crossing. No horizon cutout image.
bool horizon(vec2 xy,out vec3 hit){
 vec2 p=(xy-size*.5)/(size.y*focal);
 float angle=bank;
 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
 const float dip=.674;
 vec3 eye=facing*1.184;
 vec3 rd=normalize((north*cos(dip)-facing*sin(dip))*.974+east*p.x+(north*sin(dip)+facing*cos(dip))*p.y);
 float projection=dot(-eye,rd);
 float minimum=dot(eye,eye)-projection*projection;
 if(minimum>1.037 || projection<0.)return false;
 float near=projection-sqrt(max(1.037-minimum,0.));
 float far=projection-sqrt(max(.962-minimum,0.));
 float stride=(far-near)/48.;
 float t=near;
 for(int i=0;i<49;i++) {
   if(reliefDistance(eye+t*rd)<0.){
     float a=t-stride,b=t;
     for(int j=0;j<6;j++){
       float m=.5*(a+b);
       if(reliefDistance(eye+m*rd)<0.)b=m;
       else a=m;
     }
     hit=normalize(eye+b*rd);return true;
   }
   t+=stride;
 }
 return false;
}
void main() {
 vec2 xy=gl_FragCoord.xy;
 vec2 p=(xy-ref.xy)/ref.z;
 float ds=dot(p,p);
 vec3 outRGB;
 vec3 n;
 bool inside=ds<1.;
 if(fly>.5)inside=horizon(xy,n);
 else n=p.x*east+p.y*north+sqrt(max(0.,1.-ds))*facing;
 if(inside) {
   outRGB=body(normalize(n));
 }else{
   outRGB=sky(xy);
   vec2 moon=(xy-parent)/pRadius;
   if(length(moon)<3.)outRGB=planet(moon,outRGB);
 }
 if(fly<.5&&channel<.5){
   vec2 radial=normalize(source.xy);
   float du=length(p-radial*1.009);
   float flare=exp(-du*5.2)*.376+exp(-du*26.)*.57+exp(-du*1.41)*.13;
   outRGB+=vec3(1.,.58,.24)*flare;
   outRGB+=vec3(.81,.54,.32)*exp(-27.*abs(sqrt(ds)-1.))*sat(dot(p,source.xy))*sat(dot(p,source.xy))*.17;
 }
 color=vec4(outRGB,1.);
}`;
export function observe(canvas, data) {
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 unavailable');
 function compile(type,source){
   const sh=gl.createShader(type);
   gl.shaderSource(sh,source);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   return sh;
 }
 const program=gl.createProgram();
 for(const [stage,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
   const shader=compile(stage,src);gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const uniform=s=>gl.getUniformLocation(program,s);
 const textures=[];
 function upload(name,idx,format,w,h,pixels) {
   const texture=gl.createTexture();
   textures.push(texture);gl.activeTexture(gl.TEXTURE0+idx);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,idx===0?gl.RG:gl.RED,gl.UNSIGNED_BYTE,pixels);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,idx===0?gl.CLAMP_TO_EDGE:gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(uniform(name),idx);
 }
 const random=rng(8358);
 upload('terrain',0,gl.RG8,W,H,data);
 upload('stochastic',1,gl.R8,256,256,Uint8Array.from({length:256*256},()=>random()*256));
 function draw(state){
   const {width:w,height:h}=canvas;
   const {lon,lat,sun,pitch,zoom,x=.622,y=.52}=state;
   const cx=Math.cos(lon),sx=Math.sin(lon),cy=Math.cos(lat),sy=Math.sin(lat);
   const narrow=w/h<1.18, radius=Math.min(w*(narrow?.456:.32),h*(narrow?.338:.417))*zoom;
   gl.viewport(0,0,w,h);
   gl.uniform2f(uniform('size'),w,h);
   gl.uniform3f(uniform('ref'),w*(narrow?.5:x),h*(narrow?.516:y),radius);
   gl.uniform3f(uniform('facing'),sx*cy,sy,cx*cy);
   gl.uniform3f(uniform('east'),cx,0,-sx);
   gl.uniform3f(uniform('north'),-sx*sy,cy,-cx*sy);
   gl.uniform3f(uniform('source'),Math.sin(sun)*Math.cos(pitch),Math.sin(pitch),Math.cos(sun)*Math.cos(pitch));
   gl.uniform2f(uniform('parent'),w*(state.fly?(state.index===4?.31:.71):narrow?.77:.218),h*(state.fly?(state.index===4?.755:.813):narrow?.824:.628));
   gl.uniform1f(uniform('pRadius'),Math.min(w*.103,h*(state.fly?.047:.078)));
   gl.uniform1f(uniform('channel'),state.mode==='relief'?1:0);
   gl.uniform1f(uniform('lod'),state.fly?-1:Math.log2(652/radius));
   gl.uniform1f(uniform('fly'),state.fly?1:0);
   gl.uniform1f(uniform('focal'),zoom);
   gl.uniform1f(uniform('bank'),state.index===4?.213:-.139);
   gl.drawArrays(gl.TRIANGLES,0,3);
 }
 function dispose(){
   for(const t of textures)gl.deleteTexture(t);
   gl.useProgram(null);
   gl.deleteProgram(program);
 }
 return {draw,dispose};
}
