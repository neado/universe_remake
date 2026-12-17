import { weather } from './native-weather.mjs';

// Measure in units of the cloud radius, in the non-spinning equatorial
// frame. The sphere still spins in Explore; the BRDF and ring don't.
export const vertex = `
uniform float radius;
uniform mat3 toEquator;
varying vec3 pos, sight;
void main() {
  vec3 rel = mat3(modelMatrix)*position;
  pos = toEquator*rel/radius;
  sight = toEquator*(cameraPosition-modelMatrix[3].xyz-rel);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const common = `
uniform sampler2D lattice;
uniform vec3 coldStar, warmStar;
uniform vec2 flux;
uniform float phase;
varying vec3 pos, sight;
float sat(float x) {return clamp(x,0.,1.);}
float sq(float x) {return x*x;}
float wave(float x,float width){return exp(-sq(x/width));}
float layer(float x,float a,float b,float k){
  return smoothstep(a-k,a+k,x)*(1.-smoothstep(b-k,b+k,x));
}
// Same radial optical depth law on the ring and at the cloud's
// ray-plane intersection. Radius and gaps are in native scene units/R.
float density(float r){
  float d=.12*layer(r,1.33,1.49,.04)+.36*layer(r,1.455,1.503,.008)
    +.61*layer(r,1.55,1.712,.013)+.36*layer(r,1.744,1.789,.006)
    +.75*layer(r,1.856,2.022,.014)+.34*layer(r,2.09,2.146,.009)
    +.84*layer(r,2.21,2.229,.004)+.52*layer(r,2.271,2.286,.005)
    +.34*layer(r,2.365,2.377,.004);
  return d*(.88+.08*sin(122.*r+.81*sin(135.*r))+.04*sin(277.*r));
}
const vec3 blue=vec3(.43,.91,1.55);
const vec3 red=vec3(1.80,.67,.25);
`;

export const globe = common + weather + `
uniform float shadowDepth;

float path(vec3 p,vec3 L) {
  if (abs(L.y)<.0001 || L.y*p.y>=0.) return 1.;
  float dist=length(p.xz-p.y*L.xz/L.y);
  return 1.-shadowDepth*min(1.,density(dist)/max(.2,abs(L.y)));
}
void main(){
  vec3 p=normalize(pos), eye=normalize(sight);
  float lat=asin(clamp(p.y,-1.,1.));
  float lon=atan(p.x,p.z)-2.80+phase*.008;
  vec3 clouds=weather(vec2(lon,lat));
  float b=dot(p,coldStar), r=dot(p,warmStar);
  vec3 B=flux.x*blue*path(p,coldStar);
  vec3 R=flux.y*red*path(p,warmStar);
  vec3 light=B*pow(sat(b),.68)+R*pow(sat(r),.73);
  float mu=sat(dot(p,eye));
  vec3 c=clouds*(light*(.38+.49*sqrt(mu))+vec3(.039,.052,.087));
  // The red star catches the high methane clouds as the cold terminator sets.
  c+=R*sat(r+.12)*(.054+.21*clouds.r)*(1.-smoothstep(-.14,.32,b));
  c+=B*.062*wave(b,.11)*(.13+.75*clouds.b);
  c+=pow(1.-mu,5.3)*(B*sat(b+.24)*.85+R*sat(r+.17)*.83+vec3(.007,.021,.128));
  float oval=abs(lat)-1.056-.063*sin(3.*lon)-.022*sin(11.*lon);
  float soft=wave(oval,.062)*(.2+.7*sat(.9-light.g));
  c+=soft*vec3(.018,.22,.245);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const ring = common + `
float visibleStar(vec3 p,vec3 L) {
  return smoothstep(.976,1.024,length(p+L*max(0.,-dot(p,L))));
}
void main(){
  float r=length(pos.xz);
  float dr=clamp(fwidth(r)*.46,.0001,.06);
  // Footprint-filtering avoids turning the outer pair into a dashed line.
  float tau=.5*density(r)+.25*density(r-dr)+.25*density(r+dr);
  float a=atan(pos.x,pos.z);
  float arc=pow(sat(cos(a-1.3)),16.)+pow(sat(cos(a+2.7)),8.);
  float fine=1.-smoothstep(.00055,.008,dr);
  float grain=texture2D(lattice,pos.xz*1.65+phase*.001).g;
  float belts=texture2D(lattice,vec2(r*.61,.35)).r;
  float ticks=.09*sin(547.*r+2.*belts)+.08*sin(1159.*r)+.035*sin(2412.*r);
  float dust=layer(r,1.34,2.36,.04)*.021+wave(r-2.37,.019)*arc*.18;
  tau=tau*(.72+.53*belts+fine*(ticks+.28*(grain-.5)))+dust;
  float grazing=abs(normalize(sight).y);
  float alpha=1.-exp(-tau*1.11/sqrt(.066+grazing));
  float b=visibleStar(pos,coldStar)*flux.x;
  float rL=visibleStar(pos,warmStar)*flux.y;
  vec3 lit=vec3(.016,.028,.053)
    +b*vec3(.30,.75,1.24)*(.61+.48*cos(a+1.12))
    +rL*vec3(1.18,.59,.29)*(.6-.39*cos(a+1.12));
  float ice=pow(grain,15.)*(1.+3.*arc)*fine;
  vec3 c=lit*(.36+.41*belts+ice+fine*(.29*grain+ticks));
  gl_FragColor=vec4(c,clamp(alpha,0.,.91));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const veilVertex = `
varying vec2 vUv;
varying vec3 radial;
void main(){
  vUv=uv;
  radial=normalize(position);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

export const veilFragment = `
varying vec2 vUv;
varying vec3 radial;
uniform float phase;
uniform vec3 coldStar,warmStar;
uniform vec2 flux;
uniform sampler2D lattice;
void main() {
  float t=phase*.13;
  float a=vUv.x*6.283185;
  vec2 s=vec2(sin(a),cos(a));
  float y=vUv.y;
  float beam=texture2D(lattice, .23*s+t*.01).b;
  float knot=texture2D(lattice, .061*s+vec2(.058,t*.014)).g;
  float pulse=.3+.65*knot+.32*sin(a*7.+t);
  float exposed=max(dot(radial,coldStar),0.)*flux.x+max(dot(radial,warmStar),0.)*flux.y;
  float intensity= (.23+.67*beam*beam)*pulse*(1.-smoothstep(.1,.95,exposed)*.77);
  intensity*=smoothstep(.0,.09,y)*(1.-smoothstep(.04,.58+.40*beam,y));
  vec3 c=mix(vec3(.055,1.4,1.01),vec3(.27,.28,1.51),smoothstep(.03,.57,y));
  gl_FragColor=vec4(c,clamp(intensity,0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
