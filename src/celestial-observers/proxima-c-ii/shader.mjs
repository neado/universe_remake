export default `precision highp float;
uniform vec2 uSize;
uniform vec3 uMoon;     // canvas center in half-height units, then radius
uniform vec3 uView;     // yaw, pitch, angle scale for guides
uniform vec3 uLight;    // light vector, view coordinates
uniform float uGain;
uniform float uMode;
uniform float uGuide;

float hash(float n) { return fract(sin(n)*43758.5453); }
float h3(vec3 p) { return hash(dot(p,vec3(127.1,311.7,74.7))); }
float noise(vec3 p) {
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),
                mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),
                mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p) {
  return .50*noise(p)+.25*noise(p*2.04+.3)+.13*noise(p*4.11+.7)+.075*noise(p*8.35+1.7)+.04*noise(p*16.9);
}
vec3 orient(vec3 p){
  float a=uView.x,b=uView.y;
  p=vec3(cos(a)*p.x+sin(a)*p.z,p.y,-sin(a)*p.x+cos(a)*p.z);
  return vec3(p.x,cos(b)*p.y-sin(b)*p.z,sin(b)*p.y+cos(b)*p.z);
}

float stars(vec2 uv, float scale, float threshold){
  vec2 cells=uv*scale, i=floor(cells), f=fract(cells);
  float k=dot(i,vec2(31.73,251.8));
  vec2 place=.20+.60*vec2(hash(k+4.8),hash(k+31.9));
  float d=length(f-place), seed=hash(k+83.7);
  return smoothstep(threshold,1.,seed)*exp(-d*d/(.003+.01*seed*seed));
}
float ellipse(vec2 p, vec2 axes){return length(p/axes);}
float strok(float a,float center,float width){return 1.-smoothstep(width*.25,width,abs(a-center));}
vec3 backdrop(vec2 q){
  vec3 base=vec3(.008,.014,.025)+vec3(.017,.027,.040)*exp(-.58*dot(q+vec2(.05,.24),q+vec2(.05,.24)));
  float band=exp(-pow((q.y-q.x*.17+.08)*2.,2.));
  base+=vec3(.005,.008,.016)*band*(.3+fbm(vec3(q*1.6,4.)));
  base+=stars(q,48.,.82)*vec3(.16,.24,.36)+stars(q+19.,92.,.72)*vec3(.095,.117,.16);
  vec2 parent=uMode==1.?vec2(-.47,.11):vec2(-.81,-.37);
  float radius=uMode==1.?.30:.17;
  if(uMode==4.){parent=vec2(-.57,.06);radius=.25;}
  vec2 v=(q-parent)/radius;
  vec2 w=vec2(v.x*.90+v.y*.44,-v.x*.44+v.y*.90);
  float ring=ellipse(w,vec2(1.,.255));
  float pr=dot(v,v);
  bool nearRing=w.y<0.;
  float rings=smoothstep(1.20,1.26,ring)*(1.-smoothstep(2.05,2.13,ring));
  rings*=.38+.38*sin(ring*73.)*sin(ring*19.)+.21*noise(vec3(ring*41.,5.,1.));
  rings*=1.-.77*strok(ring,1.58,.036);
  if (rings>0. && (pr>1. || nearRing)) base=mix(base,vec3(.32,.39,.47),rings*.55);
  if (pr<1. && (!nearRing || rings<.001)) {
    vec3 n=vec3(v,sqrt(1.-pr));
    float k=max(0.,dot(n,normalize(vec3(-.8,.49,.44))));
    float m=fbm(vec3(v.x*1.3,v.y*15.,n.z*2.));
    float b=.35+.20*sin((v.y+v.x*.06+.078*m)*24.)+.13*sin(v.y*48.)+m*.28;
    vec3 c=mix(vec3(.055,.108,.164),vec3(.32,.52,.66),b);
    base=c*(.065+.94*k);
    base+=vec3(.14,.29,.53)*pow(1.-n.z,6.)*(.15+.7*k);
  }
  return base;
}

float crater(vec3 p, vec3 center, float r){
  float d=length(p-center)/r;
  return -.095*(1.-smoothstep(.26,.80,d))+.13*exp(-pow((d-.90)*8.,2.));
}
float fracture(vec3 p,float b){
  float wav=p.y*9.5+p.x*4.3+fbm(p*3.1)*3.4+sin(p.z*8.)*.38;
  float terrain=abs(sin(wav));
  return (1.-smoothstep(.03,.22,terrain))*b;
}
vec3 basin(){return normalize(vec3(.49,-.13,.85));}
float heightMap(vec3 p){
  float n=fbm(p*4.0);
  float relief=fracture(p,1.)*(.32+.66*noise(p*4.+9.));
  float h=(n-.45)*.14-relief*.063;
  h+=crater(p,basin(),.32)+crater(p,normalize(vec3(-.74,.37,.63)),.19);
  h+=crater(p,normalize(vec3(.11,.50,.86)),.125)+crater(p,normalize(vec3(.75,.57,.32)),.16);
  h+=crater(p,normalize(vec3(-.32,-.66,.72)),.20);
  h+=crater(p,normalize(vec3(.44,-.66,.61)),.10);
  for(int i=0;i<12;i++){
    float t=float(i)*7.31;
    vec3 center=normalize(vec3(hash(t+3.)*2.-1.,hash(t+1.)*2.-1.,hash(t+117.)*2.-1.));
    h+=.39*crater(p,center,.06+.075*hash(t+17.));
  }
  return h+.013*noise(p*72.);
}
vec3 surface(vec3 n,vec3 L,float shadow,float depth){
  vec3 p=orient(n), light=orient(L);
  vec3 tx=normalize(cross(abs(p.y)>.93?vec3(1,0,0):vec3(0,1,0),p));
  vec3 ty=cross(p,tx);
  float h=heightMap(p);
  const float k=.006;
  vec3 bumped=normalize(p-1.20*((heightMap(normalize(p+k*tx))-h)*tx+(heightMap(normalize(p+k*ty))-h)*ty));
  float incident=max(0.,dot(bumped,light));
  incident=pow(incident,.87)*smoothstep(-.045,.058,dot(p,light));
  float n0=fbm(p*8.+3.);
  float n1=fbm(p*35.+91.);
  float cracks=fracture(p,1.);
  vec3 rock=mix(vec3(.090,.128,.175),vec3(.39,.49,.58),smoothstep(.20,.76,n0)*.82+.12*n1);
  rock*=1.-.35*cracks;
  vec3 a=basin();
  float d=length(p-a);
  float angle=atan(dot(p,normalize(cross(a,vec3(1,0,0)))),dot(p,normalize(cross(cross(a,vec3(1,0,0)),a))));
  float rays=pow(.5+.5*sin(angle*12.+sin(angle*7.)*2.3),4.);
  float copper=smoothstep(.27,.39,d)*(1.-smoothstep(.54,.88,d))*(.16+.75*rays)*(.35+.65*n0);
  vec3 warm=vec3(.53,.317,.204);
  rock=mix(rock,warm,copper*.71);
  float glare=pow(max(0.,dot(bumped,normalize(light+orient(vec3(0,0,1))))),33.)*.22;
  float refl=.018+.018*pow(1.-depth,2.);
  vec3 color=rock*(refl+(.20+1.14*incident)*shadow)*vec3(1.14,1.025,.92);
  color+=vec3(.33,.29,.235)*glare*shadow*incident;
  return color;
}
void main(){
  vec2 q=(2.*gl_FragCoord.xy-uSize.xy)/uSize.y;
  vec3 color=backdrop(q);
  vec2 pt=(q-uMoon.xy)/uMoon.z;
  float d=length(pt),theta=atan(pt.y,pt.x);
  float outline=1.+.020*sin(theta*3.+1.)+.011*sin(theta*7.-1.2)+.009*sin(theta*11.);
  float edge=1.7/(uMoon.z*uSize.y);
  if(d<outline+edge){
    vec2 d0=pt/outline;
    float v=sqrt(max(0.,1.-dot(d0,d0)));
    vec3 n=normalize(vec3(d0,v));
    float shadow=1.;
    if(uMode==4.) {
      float s=length(pt-vec2(.51,.02));
      shadow=.033+.967*smoothstep(1.20,1.35,s);
    }
    vec3 solid=surface(n,normalize(uLight),shadow,v);
    color=mix(color,solid,1.-smoothstep(outline-edge,outline+edge,d));
  }
  if(uGuide>.5){
    float orbital=ellipse(q-vec2(-.19,-.02),vec2(1.23,.78));
    float trace=strok(orbital,1.0,.0035)*(.20+.65*step(.35,fract(theta*31.3)));
    trace*=smoothstep(outline+.025,outline+.08,d);
    float guide=strok(d,outline+.046,.007)*(step(.75,abs(cos(theta*2.+.48))));
    float fiducial=1.-smoothstep(.007,.013,length(q-uMoon.xy-uMoon.z*vec2(.3,.24)));
    color+=vec3(.15,.30,.35)*(trace*.34+guide*.60+fiducial*.46);
  }
  color*=1.-.22*max(0.,length(q*vec2(.52,.75))-.25);
  color=vec3(1.)-exp(-color*uGain);
  gl_FragColor=vec4(pow(max(vec3(0.),color),vec3(.84)),1.);
}`;
