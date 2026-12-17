// Orthographic orbit camera; a real, displaced limb and shadow both use the same
// digital elevation model. No baked illumination, sky plate or image overlay.
export const vertex = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position=vec4(p*2.0-1.0,0.,1.);
}`;

export const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 color;
uniform vec2 size;
uniform vec4 view; // longitude, latitude, source angle, apparent radius
uniform vec4 framing; // center, roll, solar elevation
uniform vec4 giant; // center, radius, ring tilt
uniform int mode;
uniform sampler2D plate;

const float PI = 3.141592654;
const float TAU = 2.*PI;
const vec3 blue = vec3(.27,.62,1.);
float sat(float x) {return clamp(x,0.,1.);}
float sq(float x) {return x*x;}
float bell(float x) {return exp(-x*x);}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
mat3 rotX(float a){float s=sin(a),c=cos(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 rotY(float a){float s=sin(a),c=cos(a);return mat3(c,0,-s,0,1,0,s,0,c);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.;
  const mat2 M=mat2(1.66,1.22,-1.22,1.66);
  for(int i=0;i<6;i++) {
    v += (noise(p)-.5)*exp2(-.87*float(i)); p = M*p+3.81;
  }
  return v;
}
vec3 pointStars(vec2 p,float scale,float seed){
  vec2 cell=floor(p*scale),uv=fract(p*scale);
  float brightness=hash(cell+seed);
  if(brightness<.73)return vec3(0);
  vec2 center=vec2(hash(cell-.78*seed),hash(cell+.59*seed))*.8+.1;
  vec2 d=(uv-center)*900./scale;
  float h=dot(d,d);
  float magnitude=pow(sat((brightness-.73)/.27),6.);
  float glow=exp(-h/(.42+1.1*magnitude))*(.17+1.04*magnitude)+.088*magnitude*exp(-h*.064);
  return mix(vec3(.40,.67,1.),vec3(1.,.76,.51),hash(cell*3.65))*glow;
}
vec3 space(vec2 p) {
  float density=fbm(p*vec2(3.7,5.)+28.);
  vec3 col=vec3(.008,.014,.029)+(.5+density)*vec3(.007,.014,.022);
  col += pointStars(p,101.,13.)*.43 + pointStars(p,26.,213.)*.83;
  return col;
}

// Ring plane tipped towards us. Measure the optical depth along the camera
// ray; exclude ring particles in the primary's shadow cylinder.
float belt(float d) {
  float bands=.48+.27*sin(d*21.)+.12*sin(d*48.)+.06*cos(d*227.)+.1*sin(d*660.);
  float main=smoothstep(1.17,1.64,d)*(1.-smoothstep(2.14,2.16,d));
  float inner=smoothstep(1.27,1.28,d)*(1.-smoothstep(1.39,1.44,d));
  float outer=smoothstep(2.183,2.195,d)*(1.-smoothstep(2.48,2.5,d));
  float opaque=main*(.60+bands*.5)+outer*(.30+.32*bands)+.17*inner;
  opaque*=1.-.78*bell((d-1.862)/.013)-.96*bell((d-2.37)/.009);
  return sat(opaque + .24*bell((d-2.61)/.008));
}
vec3 giantScene(vec2 p,vec3 sky,vec3 light){
  if(giant.z<=.0)return sky;
  vec2 g=rot(-giant.w)*(p-giant.xy)/giant.z;
  vec3 l=normalize(vec3(rot(-giant.w)*light.xy,light.z));
  float r=length(g);
  if(r>2.75)return sky;
  const float incline=.245;
  float tilt=sqrt(1.-incline*incline);
  vec3 nPole=vec3(0.,tilt,incline);
  vec3 ringPoint=vec3(g,-tilt*g.y/incline);
  float rd=length(ringPoint);
  float depth=belt(rd);
  float orientation=dot(l,ringPoint);
  float shadow=mix(1.,smoothstep(.94,1.04,dot(ringPoint,ringPoint)-sq(orientation)),step(orientation,0.));
  float shimmer=.65+.23*noise(vec2(105.*rd,1.7))+.08*cos(rd*141.);
  vec3 comet=mix(vec3(.91,.81,.68),vec3(1.,.56,.26),.53+sin(rd*18.)*.32);
  vec3 ring=comet*(.10+.80*shadow)*shimmer;
  float mu=dot(nPole,l);
  vec3 col=sky;
  if(ringPoint.z<0.)col=mix(col,ring,depth);
  float edge=.72/(min(size.x,size.y)*giant.z);
  if(r<1.+edge) {
    vec3 n=normalize(vec3(g,sqrt(max(0.,1.-r*r))));
    float s=dot(n,l);
    vec2 uv=vec2(atan(n.x,n.z),dot(n,nPole));
    float jet=fbm(uv*vec2(4.2,18.));
    float swirl=fbm(uv*vec2(16.,47.)+jet*vec2(1.7,1.1));
    float flow=uv.y+.033*jet+.018*swirl;
    float strip=.40+.2*sin(21.*flow+1.4)+.26*sin(10.5*flow)+.11*sin(83.*flow)
                     +.057*cos(223.*flow)+.034*sin(367.*flow)+.032*sin(600.*flow);
    vec3 cloud=mix(vec3(.085,.20,.40),vec3(.34,.74,.91),sat(strip+swirl*.56));
    cloud=mix(cloud,vec3(.90,.93,.90),smoothstep(.49,1.08,strip+.27*jet+.47*swirl));
    float t=abs(mu)<.0001?-1.:-dot(nPole,n)/mu;
    float eclipse=t>0.?belt(length(n+t*l)):0.;
    float incoming=pow(sat(s),.64)*(1.-.82*eclipse);
    float rim=pow(1.-n.z,3.3);
    col=mix(col,cloud*(.034+incoming)+vec3(.006,.014,.03)
       +(.024+.51*smoothstep(-.21,.46,s))*rim*vec3(.37,.78,1.),1.-smoothstep(1.-edge,1.+edge,r));
  }
  if(ringPoint.z>=0.)col=mix(col,ring,depth);
  float scatter=exp(-max(0.,r-1.)*21.)*.24+exp(-max(0.,r-1.)*6.)*.092;
  col+=blue * smoothstep(-.50,.83,dot(normalize(g+.0001),l.xy))*scatter*smoothstep(.94,1.,r);
  return col;
}

vec2 uvOf(vec3 n) {
  return vec2(atan(n.x,n.z)/TAU,asin(clamp(n.y,-1.,1.))/PI)+.5;
}
float altitude(vec3 samplePoint) {
  return (textureLod(plate,uvOf(normalize(samplePoint)),0.).r-.5)*.125;
}

// Step across the shell, then refine the front-most intersection. Slopes facing
// away from the camera can hide the lower valley and the far limb.
float hit(vec2 screen, mat3 toBody) {
  float base=1.-dot(screen,screen);
  float start=sqrt(max(0.,base+.07));
  float stop=sqrt(max(0.,base-.095));
  float stepLength=(start-stop)/19.;
  float farZ=start;
  for(int i=0;i<=19;i++) {
    float z=start-stepLength*float(i);
    vec3 p=toBody*vec3(screen,z);
    float h=altitude(p);
    if(z*z-base<=h*(2.+h)){
      float lo=z, hi=farZ;
      for(int j=0;j<5;j++) {
        float mid=(lo+hi)*.5;
        float hm=altitude(toBody*vec3(screen,mid));
        if(mid*mid-base<=hm*(2.+hm))lo=mid;else hi=mid;
      }
      return .5*(lo+hi);
    }
    farZ=z;
  }
  return -1.;
}

float sunlight(vec3 p,vec3 source){
  float v=1.;
  float t=.0019;
  for(int j=0;j<17;j++){
    vec3 q=p+t*source;
    float clear=length(q)-1.;
    if(clear>.036)break;
    float gap=clear-altitude(q);
    v=min(v,smoothstep(-.0009-.026*t,.00025+.021*t,gap));
    if(v==0.)break;
    t=t*1.265+.0017;
  }
  return v;
}

vec3 ice(vec3 p, vec3 eye, vec3 light, vec3 bounce){
  vec3 n=normalize(p);
  vec2 uv=uvOf(n);
  vec4 sampleData=textureLod(plate,uv,0.);
  float h=sampleData.r-.5;
  float fresh=sampleData.g;
  vec3 east=normalize(vec3(n.z,0,-n.x));
  vec3 north=cross(n,east);
  vec2 slope=sampleData.ba*2.-1.;
  vec3 normal=normalize(east*slope.x+north*slope.y+n*sqrt(max(.001,1.-dot(slope,slope))));
  // A surface-locked high-frequency facet layer, strongest at oblique range.
  float detail=smoothstep(430.,1460.,view.w*min(size.x,size.y));
  vec2 local=vec2(n.x+n.z*.52,n.y-n.z*.41);
  float fissure=noise(local*vec2(1051.,761.))-.5;
  float shard=noise(local*vec2(1974.,2222.)+fissure*.74)-.5;
  normal=normalize(normal+detail*.155*(fissure*east+shard*north));
  float sun=dot(n,light);
  float cosine=dot(normal,light);
  float incidence=max(.0,cosine);
  float day=smoothstep(-.13,.05,sun);
  float vis=day>0.&&cosine>0.?sunlight(p,light):0.;
  float earthshine=sat(dot(bounce,normal))*.65+sat(dot(bounce,n))*.35;
  float slopeReflectance=pow(sat(.5+.5*dot(eye,normal)),.48);
  vec3 fill=(.02+.019*slopeReflectance)*vec3(.70,.86,1.) + vec3(.037,.15,.26)*(.28+.72*earthshine);
  vec3 albedo=mix(vec3(.063,.16,.24),vec3(.42,.57,.65),smoothstep(.0,.38,fresh));
  albedo=mix(albedo,vec3(.97,1.05,1.13),smoothstep(.33,.85,fresh));
  float retro=incidence/max(.16,incidence+sat(dot(normal,eye)));
  albedo=mix(albedo,vec3(.12,.61,.68),.51*smoothstep(.47,.82,fresh)*(1.-smoothstep(.025,.1,h)));
  float direct=(.65*pow(incidence,.94)+.40*retro)*vis*day;
  float sparkle=pow(sat(dot(normal,normalize(light+eye))),63.)*sat(fresh);
  vec3 result=albedo*(fill + direct*vec3(1.31,1.14,1.01))
              + (.15*day*vis*sparkle)*vec3(.9,.96,1.);
  float banding=sin(h*243.+fissure+shard);
  float face=1.-smoothstep(.54,.93,dot(normal,n));
  result*=1.+detail*(fissure*.17+shard*.14+face*banding*.090);
  if(mode==1){
    vec3 basin=mix(vec3(.03,.044,.18),vec3(.03,.39,.53),smoothstep(-.27,-.047,h));
    vec3 crest=mix(vec3(.29,.68,.65),vec3(1.,.66,.31),smoothstep(.0,.095,h));
    vec3 rgb=mix(basin,crest,smoothstep(-.065,.024,h));
    float relief=.69+.49*dot(normal,normalize(eye+light));
    float line=1.-smoothstep(.025,.12,abs(fract(h*17.+.5)-.5));
    return rgb*relief*(1.-.32*line);
  }
  return result/(1.+.13*result);
}

void main(){
  vec2 p=(gl_FragCoord.xy-.5*size)/min(size.x,size.y);
  vec2 q=rot(-framing.z)*(p-framing.xy)/view.w;
  vec3 source=normalize(vec3(sin(view.z),framing.w,cos(view.z)));
  mat3 toBody=rotY(view.x)*rotX(-view.y);
  vec3 light=toBody*vec3(rot(-framing.z)*source.xy,source.z);
  vec3 bounce=toBody*normalize(vec3(rot(-framing.z)*(giant.xy-framing.xy),.16));
  float z=dot(q,q)<1.07?hit(q,toBody):-1.;
  vec3 rgb;
  if(z>=0.)rgb=ice(toBody*vec3(q,z),toBody[2],light,bounce);
  else rgb=giantScene(p,space(p),source);
  rgb*=1.-.21*smoothstep(.56,1.28,length(p));
  rgb+=(hash(gl_FragCoord.xy)-.5)*.007;
  color=vec4(clamp(rgb,0.,1.),1.);
}`;
