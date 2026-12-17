// WebGL 2 passes: distant filaments, ribbons, solid surface with depth shadows,
// depth-tested vent ribbons & free particles. Display-referred colours, not flux.
const camera = `
uniform vec3 rightward, upward, eye;
uniform vec2 center, size;
uniform float zoom;
vec4 project(vec3 p){
  vec2 xy=vec2(dot(p,rightward),dot(p,upward))*zoom;
  return vec4(2.*(center+xy*vec2(size.y/size.x,1.))-1.,-dot(eye,p)/64.,1.);
}
`;
export const screen = `
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*uv-1.,1.,1.);
}`;
export const sky =
  camera +
  `
in vec2 uv;
uniform sampler2D mist;
uniform float flow;
out vec4 colour;
void main(){
  vec2 screen=(uv-.5)*vec2(size.x/size.y,1.);
  vec2 p=(uv-center)*vec2(size.x/size.y,1.)/zoom;
  vec3 r=eye*2.8+screen.x*rightward+screen.y*upward;
  vec2 f=vec2(r.x+.53*r.z,r.y+.42*r.z);
  vec4 a=texture(mist,f*.18), b=texture(mist,f*.41+.3*a.rg);
  vec4 c=texture(mist,.84*f+.1*b.rb);
  float field=a.r+.34*b.r+.18*c.r;
  float band=smoothstep(.61,1.38,field);
  float smoke=.021+.19*band*band;
  float w=abs(field-.956-.16*c.r);
  vec3 bg=vec3(.007,.018,.04)+smoke*mix(vec3(.26,.49,.96),vec3(.74,.28,.28),a.g);
  bg+=.084*exp(-w*54.)*band*mix(vec3(.1,.5,.88),vec3(.81,.35,.2),b.r);
  float d=length(p);
  vec4 v=texture(mist,.148*p);
  float near=exp(-.87*max(0.,d-1.));
  bg+=vec3(.07,.43,.51)*near*(.39+.32*v.r+.15*v.g)*flow;
  bg+=vec3(.14,.48,.72)*exp(-1.36*length(p+vec2(.75,-.18)))*flow*.38;
  bg*=1.-.4*dot(screen,screen);
  colour=vec4(bg+(c.a-.5)*.014,1.);
}`;
const lightCamera = `
uniform vec3 lightX,lightY,sun;
vec3 shadowAt(vec3 p){return vec3(dot(p,lightX),dot(p,lightY),-dot(sun,p))*.535;}
`;
export const cast =
  lightCamera +
  `
layout(location=0) in vec3 pos;
void main(){gl_Position=vec4(shadowAt(pos),1.);}
`;
export const solid =
  camera +
  lightCamera +
  `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 slope;
layout(location=2) in float albedo;
out vec3 v,vn,shadow;
out float rock;
void main(){
  gl_Position=project(pos);
  shadow=shadowAt(pos)*.5+.5;
  v=pos; vn=slope;rock=albedo;
}`;
export const surfaceLight = `
in vec3 v,vn,shadow;
in float rock;
uniform vec3 sun,eye;
uniform sampler2D mist;
uniform highp sampler2DShadow depths;
out vec4 colour;
vec4 tri(vec3 q,vec3 w){
  return texture(mist,q.xy)*w.z+texture(mist,q.yz)*w.x+texture(mist,q.zx)*w.y;
}
void main(){
  vec3 base=normalize(vn);
  // World-locked blend weights. Weakly displace the material across strata.
  vec3 weights=abs(v);weights*=weights; weights/=max(.0001,dot(weights,vec3(1.)));
  vec4 field=tri(v*.33,weights),mid=tri(v*1.64,weights);
  float strata=dot(v,vec3(.58,.48,-.39))+.37*field.r+.043*mid.r;
  vec4 layers=texture(mist,vec2((v.x-v.y+v.z)*.61,strata*3.8));
  vec4 grain=tri(v*8.,weights);
  float gap=(1.-smoothstep(.0,.07,abs(field.r-.42+.08*mid.g)));
  float edge=(1.-smoothstep(.0,.06,abs(layers.r-.49+.1*grain.g)));
  float height=.017*field.r+.008*mid.r+.002*mid.g+.003*layers.r+.00145*grain.g-.002*gap-.00085*edge;
  vec3 x=dFdx(v),y=dFdy(v), yr=cross(y,base),rx=cross(base,x);
  float det=dot(x,yr);
  vec3 gradient=(yr*dFdx(height)+rx*dFdy(height))*sign(det)/max(abs(det),.00000001);
  vec3 n=normalize(base-.64*gradient/(1.+.49*length(gradient)));
  float nl=dot(n,sun), view=max(.0,dot(eye,n));
  float falloff=.00036+.00121*(1.-max(.0,dot(base,sun)));
  float shade=0.;
  for(int j=0;j<4;j++){
    vec2 delta=(vec2(j%2,j/2)-.5)/1750.;
    shade+=.25*texture(depths,vec3(shadow.xy+delta,shadow.z-falloff));
  }
  float ridge=smoothstep(.38,.72,field.g-.15*gap+.28*(layers.r-.5));
  float ice=smoothstep(.47,.79,.84*field.b+.36*mid.r-.165+.17*edge+.055*grain.g);
  float cavities=mix(.56,1.1,ridge)*(.68+.54*layers.r)*(.66+.57*grain.g)*(.89+.22*grain.a);
  vec3 ash=mix(vec3(.41,.35,.29),vec3(.75,.69,.61),mid.g);
  vec3 mineral=mix(ash,vec3(.66,.84,.90),ice)*(.72+.53*field.g);
  float bounce=clamp(.46+.49*n.y-.3*n.z+.36*n.x,.04,1.);
  vec3 ambient=vec3(.052,.123,.215)*(.31+.84*bounce)+vec3(.037,.019,.009);
  // A diffuse sky on the dark side; a hard primary and grazing frost glints.
  float limb=pow(1.-view,3.);
  vec3 diffuse=(.91*max(.0,nl)+.19*sqrt(max(.0,nl)))*vec3(1.18,1.09,.96);
  vec3 spec=vec3(.78,.91,1.)*pow(max(.0,dot(n,normalize(eye+sun))),36.)*(.065+.31*ice);
  vec3 rgb=(mineral*(ambient+shade*diffuse)+spec*shade)*rock*cavities;
  rgb+=vec3(.096,.19,.31)*limb*(.24+.5*bounce);
  rgb+=vec3(.02,.039,.055)*max(0.,n.x);
  colour=vec4(rgb,1.);
}`;
export const strands =
  camera +
  `
layout(location=0) in vec3 point;
layout(location=1) in vec3 tangent;
layout(location=2) in vec3 crossSection;
layout(location=3) in vec3 type;
layout(location=4) in vec3 derivative;
out vec2 locus;
flat out vec3 lane;
out float transmission;
void main(){
  vec3 crossDir=cross(eye,tangent); crossDir/=max(.24,length(crossDir));
  gl_Position=project(point+crossDir*crossSection.z*crossSection.y);
  // Fade the apparent fold when a curved sheet turns edge-on.
  transmission=smoothstep(.025,.45,abs(dot(cross(eye,derivative),crossDir)));
  if(type.x<1.5)transmission*=smoothstep(.78,1.9,length(point));
  locus=crossSection.xy; lane=type; lane.z*=mix(.36,1.,smoothstep(.04,.56,length(cross(eye,tangent))));
}`;
export const emission = `
uniform sampler2D mist;
uniform float age,flow;
in vec2 locus;
flat in vec3 lane;
in float transmission;
out vec4 colour;
void main(){
  float t=locus.x, y=locus.y;
  float isDust=step(.5,lane.x)*(1.-step(1.5,lane.x));
  float jet=step(1.5,lane.x);
  vec2 p=vec2(t*3.6-age*.056,y*.32+lane.y);
  vec4 s=texture(mist,p*vec2(.35,.74));
  vec4 q=texture(mist,p*vec2(.55,2.)+vec2(.37*s.r,.15*s.b));
  vec4 e=texture(mist,vec2(p.x*.44+s.g*.065,(y+.45*q.b+.13*s.g)*1.2));
  float taper=smoothstep(0.,mix(.023,.016,jet),t)*(1.-smoothstep(.58,1.,t));
  float freq=mix(2.84,1.02,isDust);
  float w=y+(.21+.14*jet+.12*isDust)*(s.r-.5)+.06*(q.g-.5);
  float core=exp(-freq*2.*w*w);
  float rib=exp(-16.*abs(y+.47*s.r-.25+q.r*.19-.1));
  float light=core*(.08+.91*q.r+.56*e.r+.26*e.g)+mix(.64,.11,isDust)*rib;
  light*=.5+1.53*s.r;
  light*=mix(exp(-1.18*t),exp(-3.45*t),jet)*taper*lane.z*(1.-smoothstep(.64,.99,abs(y)));
  vec3 cold=mix(vec3(.013,.12,1.04),vec3(.29,.88,1.09),.84*s.b+.35*core);
  vec3 warm=mix(vec3(.92,.34,.087),vec3(1.,.85,.58),q.b);
  vec3 tint=mix(mix(cold,warm,isDust),vec3(.61,.84,1.),jet);
  colour=vec4(tint*light*flow*transmission,1.);
}`;
export const mote =
  camera +
  `
layout(location=0) in vec3 point;
layout(location=1) in vec3 tint;
layout(location=2) in vec3 parameters;
layout(location=3) in vec3 drift;
out vec3 hue;
flat out float star;
uniform float age;
void main(){
  star=parameters.z;
  float r=parameters.x;
  vec3 p=point+drift*age;
  if(star>.5){
    vec3 d=vec3(dot(p,rightward),dot(p,upward),dot(p,eye));
    gl_Position=vec4(d.xy*vec2(size.y/size.x,1.)*2.2,.93*d.z,d.z);
  }else{
    gl_Position=project(p);
    r*=clamp(pow(zoom*4.,.54),.7,2.55);
  }
  gl_PointSize=clamp(r*size.y/900.,1.,120.);
  hue=tint*parameters.y;
}`;
export const spark = `
in vec3 hue;
flat in float star;
out vec4 colour;
void main(){
  vec2 f=gl_PointCoord-.5;
  float q=length(f),k=exp(-q*q*21.);
  if(star>1.5){
    k=exp(-q*12.)*.35+exp(-q*q*1024.)+.2*exp(-min(abs(f.x),abs(f.y))*115.-q*5.);
  }
  if(star<-.5) k=exp(-q*q*15.)*.39;
  colour=vec4(hue*k,1.);
}`;
