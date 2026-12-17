// Camera-local spherical mesh. Its parameterization is almost screen-uniform,
// then continues past the tangent rather than undersampling the far horizon.
const common = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 resolution;
uniform vec3 eyeState; // radius, tilt, roll
uniform vec3 optics;   // focal length, relief exaggeration, star radius
uniform vec3 sun;
uniform mat3 surface;
uniform sampler2D noiseTex;
uniform sampler2D field;
uniform sampler2D picture;
uniform int mode;
uniform float cutoff;
out vec4 color;
float sat(float x){return clamp(x,0.,1.);}

float bell(float x){return exp(-x*x);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 eye(){return vec3(0.,0.,eyeState.x);}
vec3 ray(vec2 screen){
  vec3 d=vec3(turn(eyeState.z)*screen,-optics.x);
  d.yz=turn(eyeState.y)*d.yz;
  return normalize(d);
}
vec3 intersect(vec2 uv){
  vec3 d=ray((uv*2.-1.)*resolution/resolution.y*1.30);
  float L=sqrt(eyeState.x*eyeState.x-1.);
  float k=L*length(d.xy)/max(-d.z,.01);
  float c=min(k,.96);
  float a=atan(c,L);
  float b=asin(eyeState.x*sin(a))-a;
  float slope=(eyeState.x/sqrt(1.-c*c)-1.)*L/(L*L+c*c);
  b+=clamp(k-.96,0.,.37)*slope;
  return vec3(d.xy/max(.000001,length(d.xy))*sin(b),cos(b));
}
float n(vec3 p){
  vec3 i=floor(p);
  vec3 f=fract(p); f=f*f*(3.-2.*f);
  // Two consecutive z slices, packed with an offset into one bilinear lookup.
  vec2 samples=textureLod(noiseTex,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/512.,0.).rg;
  return mix(samples.x,samples.y,f.z)*2.-1.;
}
const mat3 warp=mat3(.0,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float mass(vec3 p){
  float f=.53*n(p); p=warp*p*2.03+19.;
  f+=.28*n(p); p=warp*p*2.01;
  f+=.145*n(p); p=warp*p*2.09;
  return f+.08*n(p);
}
float ribs(vec3 p){
  float s=.51*abs(n(p)); p=warp*p*2.07+16.;
  s+=.31*abs(n(p)); p=warp*p*2.12;
  s+=.19*abs(n(p)); p=warp*p*2.03;
  return s+.11*abs(n(p));
}
`;

export const quad = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

export const geology = common + `
in vec2 uv;
void main(){
  vec3 p=surface*intersect(uv);
  vec3 q=p*3.25;
  vec3 broad=vec3(mass(q),mass(q+75.),mass(q+15.));
  vec3 folded=q+broad*.48;
  vec3 tear=vec3(mass(folded*2.5),mass(folded*3.+94.),n(folded*4.));
  vec3 u=folded+.13*tear;
  float grain=mass(u*35.);
  float blocks=ribs(u*13.);
  float rough=ribs(u*47.);
  float haze=mass(u*4.);
  float scar=u.y+.22*sin(u.x*2.3)+.11*sin(4.*u.z)+grain*.037;
  float basin=n(u*.91+38.)+.28*haze+.05*grain;
  float river=abs(scar)-.132-.09*tear.x;
  float forks=abs(basin)-.034-.038*tear.y;
  float jag=rough*.077+blocks*.113-.073;
  float trench=min(river,forks)+jag;
  float edge=smoothstep(-.025,.085,trench);
  float deposit=smoothstep(.0,.46,trench);
  float k=mass(u*11.+3.);
  float crack=abs(k+.18*grain)-.015;
  float strata=ribs(u*3.+.16*tear);
  float fractures=bell(crack*38.)*(1.-smoothstep(-.1,.6,trench))*smoothstep(-.15,.23,haze);
  float raft=mass(vec3(u.x*5.,u.y*10.,u.z*7.)+broad*2.)-.46*blocks-.25*rough;
  float islands=mass(u*23.+k)+grain*.32;
  float crust=smoothstep(-.36,-.02,raft+.135*grain+.23*islands);
  float rafts=smoothstep(.24,.425,islands+.35*rough);
  crust=max(crust,.88*rafts);
  // Anisotropic cooling rafts track the sill; knotted wrinkles are
  // contours of a warped flow coordinate, not stripes in image space.
  float lane=mix(scar,basin,smoothstep(-.13,.08,river-forks));
  float along=(u.x+u.z*.33)*9.;
  float wave=mass(vec3(along*.6,lane*20.,u.z*7.));
  float path=lane*49.+wave*2.+grain*.12;
  float ropes=.5+.5*sin(path*5.3+1.8*mass(u*64.)+sin(path*2.)*2.);
  float rind=mass(vec3(along*2.35,path*3.,u.z*27.));
  float seams=smoothstep(.25,.45,.086*ropes+.78*rind+.12*wave);
  crust=max(crust,.74*seams);
  float freeze=smoothstep(-.135,.035,trench+.045*grain);
  float rubble=blocks*.23+rough*.11+.025*grain;
  float islet=(1.-edge)*crust*crust;
  float rock=sat(edge+.85*islet);
  float highland=smoothstep(.1,.59,strata+.12*grain+.12*haze);
  float cliff=.104+.18*highland+.21*deposit+.11*haze+rubble;
  float h=cliff*edge+.106*islet*(.8+rubble)+.013*(.8+haze+grain);
  float turbulence=.14*grain+.16*haze+.13*k-.086;
  turbulence+=.104*wave+.042*(ropes-.6)+.072*islands;
  turbulence+=.092*bell((river-forks)*9.);
  float melt=sat(1.-.72*freeze-.82*crust+turbulence+.11*(1.-blocks));
  float heat=.054+.051*(haze+.6)+.025*rough;
  heat+=.075*(1.-deposit)+.055*highland;
  heat+=.75*fractures*edge+.19*bell(trench*9.);
  heat=mix(heat,.28+.72*melt,1.-edge);
  float facing=max(dot(intersect(uv),sun),0.);
  float T=pow(pow(mix(460.,2410.,sat(heat))/2500.,4.)+facing*.027,.25);
  color=vec4(sat(h),sat(T),sat(.33+grain*.36+rough*.5+strata*.2),rock);
}`;

// Adjacent triangle strips share field samples. Occlusion is real depth,
// including overlapping slopes, broken cliff silhouettes and hidden pools.
export const mesh = common.replace('out vec4 color;', '') + `
out vec2 uv;
out vec3 point;
void main(){
  ivec2 shape=textureSize(field,0);
  ivec2 at=ivec2(gl_VertexID/2,gl_InstanceID+(gl_VertexID%2));
  uv=(vec2(at)+.5)/vec2(shape);
  float z=texelFetch(field,at,0).r;
  point=intersect(uv)*(1.+z*optics.y);
  vec3 d=point-eye();
  d.yz=turn(-eyeState.y)*d.yz;
  d.xy=turn(-eyeState.z)*d.xy;
  gl_Position=vec4(d.xy*optics.x*(resolution.y/resolution),-d.z-.005,-d.z);
}`;

export const shade = common + `
in vec2 uv;
in vec3 point;
const vec3 fire=vec3(1.,.235,.045);
vec3 blackbody(float t){
  float r=smoothstep(.43,.815,t);
  float g=smoothstep(.52,1.015,t);
  float b=smoothstep(.71,1.025,t);
  return vec3(r*1.10,g*.71,b*.47);
}
float planck(float t,float microns){
  float a=5.7551/microns;
  return (exp(a)-1.)/(exp(a/max(.12,t))-1.);
}
void main(){
  vec4 f=texture(field,uv);
  vec3 up=normalize(point);
  vec3 v=normalize(eye()-point);
  vec3 normal=normalize(cross(dFdx(point),dFdy(point)));
  if(dot(normal,up)<0.)normal=-normal;
  vec3 h=normalize(v+sun);

  vec3 micro=surface*point;
  float detail=n(micro*1050.)*.12+mass(micro*380.)*.21;
  float old=f.z+detail;
  float T=sat(f.g+detail*.11);
  float mu=max(dot(up,v),0.);
  float facing=dot(up,sun);
  float daylight=smoothstep(-.09,.16,facing);
  float skyLight=dot(up,normal)*.5+.5;
  float direct=max(dot(normal,sun),0.)*daylight;
  float back=pow(max(dot(sun,-v),0.),14.);
  float fresnel=pow(1.-max(dot(v,normal),0.),4.);
  float spec=pow(max(dot(h,normal),0.),24.)*(.14+fresnel)*daylight;
  vec3 lit=vec3(1.,.68,.46)*direct+vec3(.17,.30,.52)*skyLight;
  float weathering=clamp(old*old,.04,1.);
  vec3 col=lit*(.070+.344*weathering)+vec3(1.,.73,.42)*spec;
  col*=.43+.57*f.a;
  col*=.55+.45*sat((dot(up,normal)+.16)*1.5);
  col+=blackbody(T);
  float scoria=sin(65.*f.z+10.*detail);
  col+=vec3(.09,.030,.011)*scoria*smoothstep(.55,.88,T);
  // Warm indirect light on nearby fragmented faces. Mips of
  // the same field approximate horizon heat over progressively wider areas.
  float bounce=0.;
  for(int j=2;j<=6;j++){
    float avg=textureLod(field,uv,float(j)).g;
    bounce+=max(avg-T*.50-.18,0.)*.245;
  }
  col+=fire*bounce*(1.24-skyLight*.75)*(.3+.86*old);
  float rim=exp(-7.*mu);
  float scatter=(.24+back*1.45)*(rim*.82+.23*exp(-mu*2.5));
  col+=vec3(1.,.37,.11)*scatter*(.42+.58*daylight);
  if(mode==1){
    float intensity=pow(planck(T,2.),.47);
    col=mix(vec3(.027,.055,.085),vec3(1.,.87,.47),intensity);
    col+=vec3(.54,-.01,.03)*sin(intensity*3.14159);
  }else if(mode==2){
    float intensity=pow(planck(T,4.5),.53);
    col=mix(vec3(.026,.016,.07),vec3(.53,.91,1.),intensity);
    col+=vec3(.16,.01,.35)*sin(intensity*3.14159);
  }else if(mode==3){
    col=vec3(.36,.50,.61)*(.09+.86*weathering)*(.28+.72*skyLight);
    col+=vec3(.25)*max(dot(normal,normalize(vec3(-.6,.1,.44))),0.);
    col=mix(col,vec3(1.,.20,.06)+blackbody(T)*.45,smoothstep(cutoff-.003,cutoff+.003,T));
  }
  color=vec4(col,T);
}`;

export const finish = common + `
in vec2 uv;
vec3 stars(vec2 at){
  vec2 tile=floor(at);
  vec3 seed=textureLod(noiseTex,tile/512.+.5/512.,0.).rba;
  vec2 d=(fract(at)-seed.yz)*22.;
  float lum=pow(seed.x,13.);
  float point=bell(length(d)*1.32)*lum;
  return mix(vec3(.7,.86,1.),vec3(1.,.71,.47),seed.y)*(point+lum*lum*.10*exp(-length(d)*.62));
}
vec3 sky(vec3 d,vec2 coords,float dist){
  vec3 w=surface*d;
  float cloud=mass(w*4.2);
  float band=bell((w.y+.42*w.x-.30+cloud*.18)*4.);
  float filament=ribs(w*13.+cloud);
  vec3 dust=mix(vec3(.043,.065,.09),vec3(.2,.10,.04),smoothstep(-.3,.45,cloud));
  vec3 nebula=dust*band*(.25+filament+cloud)*(.4+mass(w*65.));
  vec3 speck=stars(coords*42.+121.)+stars(coords*28.+941.)*.65;
  float gap=max(0.,dist-1.);
  vec3 halo=vec3(.96,.28,.05)*(.34*exp(-gap*40.)+.13*exp(-gap*12.));
  return vec3(.013,.024,.041)+nebula*1.48+speck+halo;
}
void main(){
  vec2 coords=(uv-.5)*resolution/resolution.y;
  vec3 d=ray(2.*coords);
  float impact=length(cross(eye(),d));
  float r=length(d-sun);
  float size=optics.z;
  vec4 base=textureLod(picture,uv,0.);
  bool empty=base.a<.01;
  vec3 col=empty?sky(d,coords,impact):base.rgb;
  if(mode==0){
    vec3 bloom=vec3(0.);
    for(int j=1;j<=6;j++){
      vec3 src=textureLod(picture,uv,float(j)).rgb;
      bloom+=src*max(0.,src.r-.08)*.095;
    }
    col+=bloom*vec3(.82,.51,.31);
    float fog=pow(max(dot(d,sun),0.),7.);
    col+=vec3(.089,.060,.038)*fog;
    float strength=empty?1.:.25;
    float disk=(1.-smoothstep(.99,1.02,r/size))*(empty?1.:0.);
    vec3 corona=vec3(1.,.52,.145)*exp(-r*5.5)+vec3(1.,.86,.58)*exp(-r*19.)*1.48;
    col+=strength*corona+vec3(1.,.95,.85)*disk;
  }
  float grain=textureLod(noiseTex,gl_FragCoord.xy/512.,0.).a-.5;
  color=vec4(col*(1.-.24*dot(coords,coords))+grain*.023,1.);
}`;
