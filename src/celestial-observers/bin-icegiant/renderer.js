import { SHADOW } from './model.js';

// Orthographic view. All geometry and visibility tests happen in one
// unrolled observer frame; the positive z-axis points towards the eye.
const vertex = `#version 300 es
void main(){
  vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*q-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D atlas;
uniform vec2 pixels,center,lights;
uniform vec3 N,B,R;
uniform float size,roll,lon,clock,starfield;
out vec4 outColor;

const float PI=3.14159265359;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float wave(float x,float width){return exp(-sq(x/width));}
float gate(float x,float a,float b,float f){
  return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x));
}
mat2 rot(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
vec3 noise3(vec2 p){return textureLod(atlas,(p+.5)/1024.,0.).xyz;}
float n(vec2 p){return noise3(p).x-.5;}
float fractal(vec2 p) {
  mat2 M=mat2(1.61,1.29,-1.29,1.61);
  float a=n(p);
  p=M*p+19.;a+=.55*n(p);
  p=M*p+3.;a+=.302*n(p);
  p=M*p-7.;a+=.166*n(p);
  p=M*p+27.;a+=.092*n(p);
  p=M*p+6.;a+=.05*n(p);
  return a;
}
vec3 stars(vec2 p,float density,float power){
  vec2 cell=floor(p);
  vec3 seed=noise3(cell);
  vec2 d=fract(p)-.12-.76*seed.xy;
  float r=length(d);
  float radius=mix(.018,.063,sq(seed.z));
  float beam=wave(d.x,.005)*wave(d.y,.23)+wave(d.y,.007)*wave(d.x,.25);
  float a=wave(r,radius)+.086*wave(r,.16)+beam*.32*step(.89,seed.z);
  return step(1.-density,seed.z)*a*power*
    mix(vec3(.42,.65,1.),vec3(1.,.79,.54),seed.x);
}
vec3 galaxy(vec2 v) {
  vec2 uv=rot(.58+starfield)*v+vec2(.085*starfield,.03);
  vec2 p=uv*vec2(2.1,5.);
  float twist=fractal(p*1.4+5.);
  p+=vec2(fractal(p+4.),twist)*.64;
  float gas=fractal(p*3.5)+.22*fractal(p*23.);
  float band=wave(uv.y+.115*twist+.026*gas,.23);
  float filament=wave(twist+.25*gas,.079)*.13;
  float dust=pow(sat(.37+.56*gas+filament),2.);
  float rim=wave(.22+gas,.038)*.085;
  vec3 color=mix(vec3(.055,.175,.43),vec3(.61,.25,.12),smoothstep(-.48,.47,uv.x+twist*.5));
  vec3 sky=vec3(.005,.013,.034)+color*band*(.033+dust+rim)+vec3(.012,.014,.025)*twist;
  sky+=vec3(.58,.69,.82)*sat(1.-abs(twist))*band*pow(sat(gas+.16),4.)*.24;
  sky+=stars(uv*91.,.13+.6*band,.62)*(.36+.57*band);
  sky+=stars(uv*42.+8.,.066,.98);
  sky+=stars(uv*16.+.6,.035,2.45);
  return sky;
}
vec3 star(vec2 d,vec3 hue,float e) {
  float r=length(d);
  float glow=.009/(r+.009)+.37*wave(r,.065);
  vec2 a=abs(rot(.12)*d);
  vec2 b=abs(rot(.86)*d);
  float streak=wave(a.y,.0008)*wave(a.x,.19)+wave(a.x,.001)*wave(a.y,.076);
  float crossRay=wave(min(b.x,b.y),.0012)*wave(r,.06);
  return e*(hue*(glow+.43*streak+.5*crossRay)+
    (vec3(.7)+hue)*wave(r,.012)+.13*hue*wave(r,.24));
}

// Broad radial zones are shared by the dust itself and the projected shadows.
float zones(float r) {
  return .12*gate(r,1.18,1.41,.045)+.3*gate(r,1.404,1.452,.005)
    +.46*gate(r,1.50,1.62,.014)+.25*gate(r,1.710,1.748,.004)
    +.56*gate(r,1.84,1.964,.012)+.24*gate(r,2.04,2.096,.009)
    +.67*gate(r,2.21,2.226,.003)+.33*gate(r,2.252,2.266,.003)
    +.16*gate(r,2.336,2.345,.003);
}
float transmission(vec3 p,vec3 L){
  float h=dot(N,L);
  if(abs(h)<.00001) return 1.;
  float t=-dot(N,p)/h;
  if(t<=0.) return 1.;
  return 1.-${SHADOW}*zones(length(p+t*L));
}
float clearOfGlobe(vec3 p,vec3 ray) {
  float d=max(0.,-dot(p,ray));
  return smoothstep(.974,1.026,length(p+d*ray));
}
vec3 dustPlane(vec3 scene,vec3 p,float view) {
  float r=length(p);
  if(r<1.12||r>2.39) return scene;
  float h=zones(r);
  float az=atan(p.x,p.z*N.y-p.y*N.z);
  float arc=wave(az-1.28,.52)+wave(az+2.75,.37);
  float grain=noise3(p.xz*350.+vec2(clock*.4,0.)).x;
  float bands=fractal(vec2(83.*r,6.))+.32*n(vec2(800.*r,4.));
  float zone=h*(.70+.43*bands+.16*sin(r*269.));
  float fine=wave(r-1.54,.004)+wave(r-1.73,.004)+wave(r-1.89,.006)
    +wave(r-2.081,.003)+wave(r-2.16,.006)+.9*wave(r-2.256,.003);
  float haze=.012*gate(r,1.22,2.31,.09)+wave(r-2.345,.014)*arc*.43;
  float tau=(max(0.,zone)+haze+.36*fine)*(1.+.32*grain);
  float fog=1.-exp(-tau*.93/sqrt(.09+view));
  float glitter=pow(sat((grain-.55)*2.25),7.)*(2.+arc*4.);
  float blue=clearOfGlobe(p,B)*lights.x;
  float red=clearOfGlobe(p,R)*lights.y;
  // The distant point sources light either side of optically thin dust.
  float phase=.25+.75*smoothstep(-2.,2.,p.x);
  vec3 lit=vec3(.033,.054,.095)+vec3(.479,.755,1.06)*blue*
    (1.12-.88*phase+.30*abs(dot(B,N)))+vec3(.917,.732,.603)*red*
    (.32+phase+.15*abs(dot(R,N)));
  vec3 col=lit*(.47+.33*bands+.28*grain+.61*fine+glitter);
  return mix(scene,col,fog)+lit*(haze+.06*fine);
}

// A local elliptic deflection. Stir one bright flank into a darker core;
// the wrapped longitude ensures dragging through +/- pi has no label seam.
float wrap(float a){return mod(a+PI,2.*PI)-PI;}
vec3 spiral(inout vec2 p,vec2 origin,vec2 width,float spin) {
  float slant=origin.y>.45?.28:origin.x>.35?-.36:.09;
  vec2 d=rot(slant)*vec2(wrap(p.x-origin.x),p.y-origin.y)/width;
  float r=length(d);
  float angle=spin*exp(-.78*sq(r));
  vec2 v=rot(angle)*d;
  p+=rot(-slant)*((v-d)*width);
  return vec3(r,v);
}
vec3 weather(vec2 st) {
  float y=st.y;
  float blink=clock*.013;
  // Entrainment along the vortex wall, resolved independently from the
  // elongated wind streaks. The extra eddies prevent a smooth vector swirl.
  vec2 edge=vec2(cos(st.x),sin(st.x))*cos(y)+vec2(y*.17,y*.94);
  float eddy=fractal(edge*41.+blink)+.48*fractal(edge*126.);
  float wall=wave(length(rot(.28)*vec2(wrap(st.x+.54),y-.54)/vec2(.279,.139))-.93,.42);
  st+=vec2(.009,.006)*eddy*(.36+wall);
  vec3 eye=spiral(st,vec2(-.54,.54),vec2(.279,.139),5.05+.07*sin(blink));
  vec3 twin=spiral(st,vec2(.335,.256),vec2(.224,.114),-4.35);
  vec3 back=spiral(st,vec2(2.62,-.22),vec2(.31,.162),-4.3);
  spiral(st,vec2(.64,-.36),vec2(.23,.108),-3.5);
  spiral(st,vec2(-1.36,.08),vec2(.17,.097),3.4);
  spiral(st,vec2(-.86,-.65),vec2(.29,.13),4.1);
  // Periodic domains: fine bands shear around the axis with latitude.
  float lat=st.y;
  float a=st.x+blink*sin(7.*lat);
  vec2 belt=vec2(cos(a),sin(a))*cos(lat);
  vec2 u=belt*vec2(4.,2.1)+vec2(lat*3.,lat*17.);
  float curl=fractal(u+9.);
  float wind=fractal(u*1.7+vec2(curl,.71*curl)+blink);
  float ridge=lat+.054*curl+.023*wind;
  vec2 w=vec2(6.6*sin(a-1.)+1.93*wind,93.*ridge);
  float silk=fractal(w);
  float high=fractal(w*2.8+vec2(6.*curl,silk*1.21));
  float cap=smoothstep(.87,1.47,abs(lat));
  float strata=.52+.13*sin(15.*ridge)+.093*sin(37.*ridge+1.2)
    +.053*sin(85.*ridge+1.4*silk)+.146*silk+.23*curl;
  float dark=max(wave(eye.x+.125*wind,.76),wave(back.x+.13*wind,.71));
  dark=max(dark,wave(twin.x+.09*wind,.66));
  float vane=.74*wave(twin.x-.92+.17*wind,.34)*sat(.64+twin.y)+wave(eye.x-.98+.21*wind,.28)*sat(.5+eye.z*.55)
    +wave(back.x-1.+.13*wind,.24)*sat(.62+back.y);
  float clouds=wind*.23+.27*silk+.22*high+.22*curl+vane*.57
    +.37*wave(ridge+.31,.037)+.19*wave(ridge-.74,.055)
    +.22*wave(ridge+.64,.013);
  float white=smoothstep(.195,.52,clouds+eddy*.12*wall)*(1.-dark);
  white+=wall*.27*sat(.36+eddy)*smoothstep(.1,.38,clouds);
  float veil=smoothstep(.19,.69,silk+high*.28)*(.035+.16*strata);
  float body=sat(strata-.93*dark+.19*cap);
  vec3 sea=mix(vec3(.008,.038,.18),vec3(.045,.21,.65),sat(2.*body));
  sea=mix(sea,vec3(.19,.72,.91),sat(2.15*body-1.));
  sea=mix(sea,vec3(.026,.125,.32),cap*.73);
  sea=sea*(1.-.16*white)+vec3(.64,.81,.95)*veil;
  vec3 frost=vec3(.98,1.07,1.12)*(.95+.26*high+.25*eddy);
  return mix(sea,frost,sat(white));
}

vec3 world(vec3 p) {
  float yy=clamp(dot(N,p),-1.,1.);
  float lat=asin(yy);
  float az=atan(p.x,dot(p,vec3(0.,-N.z,N.y)))+lon;
  vec3 gas=weather(vec2(az,lat));
  float cool=dot(B,p), warm=dot(R,p);
  float blue=lights.x*transmission(p,B);
  float red=lights.y*transmission(p,R);
  vec3 ice=vec3(.74,1.07,1.39);
  vec3 fire=vec3(1.32,.63,.3);
  vec3 light=ice*blue*pow(sat(cool),.66)+fire*red*pow(sat(warm),.67);
  vec3 color=gas*(light+vec3(.048,.083,.17));
  // Soft forward scattering and a distinct warm grazing limb.
  float edge=pow(1.-p.z,3.);
  color+=edge*(.115*vec3(.18,.52,1.)+ice*blue*sat(.16+cool)*1.35
    +fire*red*sat(.17+warm)*1.8);
  color+=fire*red*sat(.2+warm)*(.24+.68*gas.r)*(1.-sat(cool*3.));
  color+=blue*ice*.17*wave(cool,.09)*(.18+.58*gas.b);
  // Fictional field-aligned streamers, not an X-1 detection.
  vec2 d=vec2(sin(az),cos(az));
  float oval=abs(lat)-1.055-.059*sin(3.*az)-.043*fractal(d*4.);
  float knots=.36+.75*noise3(d*36.+clock*.15).x+.24*n(d*193.);
  float arc=wave(oval,.021)*knots+wave(oval+.058,.08)*knots*.24;
  vec3 ribbon=mix(vec3(.155,.85,.72),vec3(.27,.38,1.3),smoothstep(-.012,.058,-oval));
  float streamer=wave(oval-.044,.067)*pow(knots,3.)*sat(.55+sin(4.*az));
  return color+ribbon*(arc+.34*streamer)*sat(1.24-light.g)*(.92+.85*sat(cos(az*2.)));
}
void main() {
  vec2 v=(gl_FragCoord.xy-.5*pixels)/pixels.y;
  vec2 q=rot(-roll)*(v-center)/size;
  float r=length(q);
  float z=sqrt(max(0.,1.-r*r));
  vec3 color;
  if(r>1.) {
    color=galaxy(v);
    if(B.z<-.4&&R.z<-.4) {
      vec2 hot=center+rot(roll)*normalize(R.xy)*(size+.132);
      vec2 cold=center+rot(roll)*normalize(B.xy)*(size+.053);
      color+=star(v-hot,vec3(1.,.324,.092),lights.y)+star(v-cold,vec3(.26,.66,1.),lights.x);
    }
    vec2 u=q/r;
    vec3 glow=vec3(.173,.501,1.)*lights.x*sat(dot(u,B.xy)+.08)
      +vec3(1.15,.39,.14)*lights.y*sat(dot(u,R.xy)+.08);
    color+=glow*(.92*exp(-145.*(r-1.))+.22*exp(-27.*(r-1.))
      +.055*exp(-8.*(r-1.)));
  } else {
    color=world(vec3(q,z));
  }
  if(abs(N.z)>.0001) {
    float hit=-q.y*N.y/N.z;
    if(r>1.||hit>z) color=dustPlane(color,vec3(q,hit),abs(N.z));
  }
  vec3 mapped=1.-exp(-color*vec3(1.26,1.20,1.12));
  mapped+=vec3(.08,.115,.18)*pow(sat(color.b-.48),2.);
  mapped+=vec3(.23,.108,.028)*pow(sat(color.r-.48),2.);
  mapped+=.012*n(gl_FragCoord.xy);
  outColor=vec4(mapped,1.);
}`;

// No network requests, images or shared three.js state. The texture is an
// independent seeded random lattice, not a baked view or environment map.
export function createRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if(!gl) throw new Error('请启用 WebGL 2，或退出继续飞行');
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  const data=new Uint8Array(1024*1024*3);
  let seed=64157;
  for(let i=0;i<data.length;i++) {
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
    data[i]=seed&255;
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1024,1024,0,gl.RGB,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const u=Object.fromEntries(['pixels','center','size','N','B','R','roll','lon','clock','lights','starfield']
    .map(name=>[name,gl.getUniformLocation(program,name)]));
  return {
    draw(cam,time,lights,index) {
      const {width,height}=canvas;
      gl.viewport(0,0,width,height);
      gl.uniform2f(u.pixels,width,height);
      gl.uniform2f(u.center,cam.x,cam.y);
      gl.uniform1f(u.size,cam.radius);
      gl.uniform1f(u.roll,cam.roll);
      gl.uniform1f(u.lon,cam.lon);
      gl.uniform3fv(u.N,cam.axis);
      gl.uniform3fv(u.B,cam.blue);
      gl.uniform3fv(u.R,cam.red);
      gl.uniform1f(u.clock,time);
      gl.uniform2fv(u.lights,lights);
      gl.uniform1f(u.starfield,index*.72+cam.lon*.06);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose() {
      gl.deleteTexture(tex);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
