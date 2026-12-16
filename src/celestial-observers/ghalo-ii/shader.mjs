export const vertex = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
export const fragment = `
precision highp float;
uniform vec2 uSize;
uniform vec3 uMoon, uGiant, uHole;
uniform vec2 uSpin;
uniform float uOpen, uGain, uMode, uGuides, uLens;
float hash(float a){return fract(sin(a)*43758.5453);}
float hn(vec3 p){return hash(dot(p,vec3(21.73,147.63,82.41)));}
float n3(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hn(i),hn(i+vec3(1,0,0)),f.x),
                 mix(hn(i+vec3(0,1,0)),hn(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hn(i+vec3(0,0,1)),hn(i+vec3(1,0,1)),f.x),
                 mix(hn(i+vec3(0,1,1)),hn(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fractal(vec3 p){return .53*n3(p)+.26*n3(p*2.03+1.7)+.135*n3(p*4.13+6.)+.072*n3(p*8.4+7.);}
float strip(float x,float mid,float w){return 1.-smoothstep(w*.14,w,abs(x-mid));}
float blur(float x,float w){return exp(-x*x/max(.0001,w*w));}
vec3 turn(vec3 n){
  vec2 a=uSpin;float c=cos(a.x),s=sin(a.x);
  n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
  c=cos(a.y);s=sin(a.y);return vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z);
}
mat2 rotate(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
float field(vec2 q,float scale,float cutoff){
  vec2 c=q*scale,i=floor(c),f=fract(c);float k=dot(i,vec2(38.1,243.8));
  float seed=hash(k+661.);vec2 xy=.20+.60*vec2(hash(k+21.),hash(k+53.));
  vec2 d=f-xy;return blur(length(d),.072+.032*seed)*smoothstep(cutoff,.998,seed);
}
vec3 sky(vec2 q){
  vec2 sq=rotate(.57)*(q+vec2(.37,.19)); float dust=fractal(vec3(sq*2.4,2.));
  vec3 outColor=vec3(.005,.009,.020)+vec3(.014,.029,.051)*blur(sq.y,.51)*dust;
  outColor+=vec3(.010,.011,.022)*blur(sq.y+.34,.34)*n3(vec3(sq*2.9,17.));
  vec3 stars=vec3(.52,.67,1.)*field(q,61.,.75)
     +vec3(1.,.84,.58)*field(q+vec2(2.7,6.1),103.,.91)*.5;
  return outColor+stars*.69;
}
vec3 energy(float strength,float color){
  return mix(vec3(1.05,.27,.061),vec3(1.32,1.0,.64),color)*strength;
}
float noiseMix(vec2 p){return n3(vec3(p*14.,1.));}
vec3 lensView(vec2 q,vec3 bg){
  vec2 p=rotate(-.13)*(q-uHole.xy)/uHole.z;
  float d=length(p), aa=max(.012,1.9/(uHole.z*uSize.y));
  float theta=atan(p.y,p.x+.000001);
  if(d>4.15)return bg;
  if(uLens>.5){
    vec2 bends=(q-uHole.xy)*(1.+.17/max(.82,d*d));
    bg=mix(sky(uHole.xy+bends),bg,smoothstep(1.02,2.9,d));
  }
  // Each glow curve is a qualitative compositing aid, not null-geodesic tracing.
  float asym=.38+.68*smoothstep(-.72,.9,-p.x/max(1.,d));
  float dirt=.53+.38*fractal(vec3(p.x*4.2,p.y*15.7,4.5));
  float farShape=length(vec2(p.x*.84,(p.y-.02)*1.10));
  float farArc=0.;
  if(uLens>.5){
    farArc=(blur(farShape-1.15,.035+aa)*.82+blur(farShape-1.23,.044+aa)*.43+blur(farShape-1.36,.105)*.27);
    farArc*=smoothstep(-.35,.42,p.y)+.28*(1.-smoothstep(-.41,.18,p.y));
    farArc*=.64+.36*cos(theta*2.+.4);
  }
  float band=length(vec2(p.x,p.y/uOpen));
  float diskAlpha=smoothstep(1.11,1.25,band)*(1.-smoothstep(3.25,3.76,band));
  // Fade subpixel ring harmonics near the thin projected disk, avoiding moiré.
  float bandFoot=2./(uHole.z*uSize.y)*length(vec2(p.x,p.y/(uOpen*uOpen)))/max(band,.1);
  float striations=.53+.21*sin(band*97.+dirt*4.)*(1.-smoothstep(.9,2.6,bandFoot*97.))
    +.19*sin(band*41.+theta*2.)*(1.-smoothstep(.9,2.6,bandFoot*41.))+.15*noiseMix(p);
  float near=.87-smoothstep(1.3,3.7,band)*.68;
  float shadow=1.-smoothstep(1.-aa,1.+aa,d);
  vec3 result=mix(bg,vec3(.0013,.0018,.003),shadow);
  result+=energy(dirt*asym*farArc*.90,.62);
  if(p.y<=0. || shadow<.03)result+=energy(2.0*diskAlpha*striations*near*asym,.66+.16*near);
  result+=energy(.075*blur(p.y*(4.1+.4*abs(p.x)),.34)*blur(p.x,2.45)*(1.-shadow),.21);
  return result;
}

vec3 horizonBody(vec2 q,vec3 base){
  vec2 v=(q-uGiant.xy)/uGiant.z, w=rotate(-.40)*v;
  float d2=dot(v,v), r=length(w/vec2(1.,.31));
  float coverage=smoothstep(1.14,1.19,r)*(1.-smoothstep(2.15,2.22,r));
  float gap=1.-.89*strip(r,1.66,.042);
  float ringFoot=2./(uGiant.z*uSize.y)*length(vec2(w.x,w.y/(.31*.31)))/max(r,.1);
  float rings=coverage*gap*(.51+.22*sin(r*79.)*(1.-smoothstep(1.,3.,ringFoot*79.))
    +.12*sin(r*148.)*(1.-smoothstep(1.,3.,ringFoot*148.))+.12*n3(vec3(r*42.,4.,2.)));
  if(d2<1.){
    vec3 N=vec3(v,sqrt(max(0.,1.-d2))); float mu=max(0.,dot(N,normalize(vec3(-.51,.69,.33))));
    float t=w.y*16.5+fractal(vec3(w.x*2.9,w.y*18.,N.z))*1.13;
    vec3 bands=mix(vec3(.13,.061,.034),vec3(.74,.47,.27),.50+.21*sin(t)+.12*sin(t*2.7)+.13*sin(t*.42));
    base=bands*(.11+.98*mu)+vec3(.11,.07,.035)*pow(1.-N.z,7.)*mu;
  }
  if (d2>1. || w.y<0.) {
    vec3 ring=mix(vec3(.25,.15,.085),vec3(.78,.50,.29),.40+.29*sin(r*26.));
    base=mix(base,ring,rings*.71);
  }
  return base;
}
float ridge(vec3 p){
  vec3 sc=vec3(p.x*.47+p.z*.24,p.y,p.z);
  float a=sc.y*17.9+sc.x*9.+fractal(sc*5.6)*3.3;
  float b=sc.y*5.5-sc.z*4.1+fractal(sc*3.4+2.)*2.9;
  return (1.-smoothstep(.05,.30,abs(sin(a))))*(.18+.82*pow(abs(sin(b)),1.3));
}
float crater(vec3 p,vec3 center,float r){
  float f=length(p-center)/r;
  return -.07*(1.-smoothstep(.25,.85,f))+.115*blur(f-.87,.12);
}
float detail(vec3 p){
  float c=(fractal(p*5.65)-.53)*.15-ridge(p)*.048;
  c+=crater(p,normalize(vec3(-.26,.11,.85)),.24)
    +crater(p,normalize(vec3(.61,-.19,.78)),.15)
    +crater(p,normalize(vec3(.27,.62,.71)),.115)
    +crater(p,normalize(vec3(-.53,-.58,.68)),.13);
  return c+.015*n3(p*91.);
}
vec3 ice(vec3 normal,vec2 xy){
  vec3 p=turn(normal), light=turn(normalize(vec3(-.72,.57,.45)));
  float h=detail(p); vec3 t=normalize(cross(abs(p.y)>.94?vec3(1,0,0):vec3(0,1,0),p)),b=cross(p,t);
  vec3 N=normalize(p-1.41*((detail(normalize(p+t*.007))-h)*t+(detail(normalize(p+b*.007))-h)*b));
  float daylight=max(0.,dot(N,light))*smoothstep(-.09,.14,dot(p,light));
  float base=fractal(p*10.8);
  float fractures=ridge(p);
  vec3 c=mix(vec3(.055,.098,.164),vec3(.39,.59,.71),smoothstep(.18,.79,base));
  c*=1.-.39*fractures;
  c+=vec3(.055,.113,.18)*blur(base-.57,.089)*pow(max(0.,dot(N,light)),.88);
  float tint=pow(max(0.,dot(p,turn(vec3(.70,-.62,0)))),3.);
  float sh=1.;
  if(uMode==3.)sh=.035+.965*smoothstep(1.08,1.27,length(xy-vec2(.54,-.03)));
  return c*(.037+sh*(.09+1.02*daylight))
    +vec3(.18,.082,.027)*tint*(.07+.33*sh)*pow(1.-normal.z,2.);
}
void main(){
  vec2 q=(2.*gl_FragCoord.xy-uSize.xy)/uSize.y;
  vec3 bg=sky(q);
  bg=lensView(q,bg);
  bg=horizonBody(q,bg);
  vec2 xy=(q-uMoon.xy)/uMoon.z;
  float d=length(xy), t=atan(xy.y,xy.x+.00001);
  float curve=1.+.02*sin(t*3.+.67)+.012*sin(t*5.+.32)+.007*cos(t*9.);
  float aa=1.8/(uMoon.z*uSize.y);
  if(d<curve+aa){
    vec2 dir=xy/curve;
    vec3 surf=normalize(vec3(dir,sqrt(max(0.,1.-dot(dir,dir)))));
    bg=mix(bg,ice(surf,xy),1.-smoothstep(curve-aa,curve+aa,d));
  }
  if(uGuides>.5){
    float a=strip(d,curve+.055,.0065)*step(.82,abs(cos(t*2.)));
    float d2=length((q-uHole.xy)/uHole.z);
    float h=strip(d2,1.57,.012)*step(.90,abs(cos(atan(q.y-uHole.y,q.x-uHole.x+.00001)*1.7)));
    bg+=vec3(.20,.47,.66)*a*.41+vec3(.60,.34,.16)*h*.25;
  }
  bg*=1.-.17*clamp(length(q*vec2(.55,.84))-.34,0.,1.);
  gl_FragColor=vec4(pow(vec3(1.)-exp(-max(bg,vec3(0.))*uGain),vec3(.86)),1.);
}
`;
