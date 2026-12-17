export const quad = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1);
  gl_Position=vec4(p,0,1);
}`;

const shared = `precision highp float;
uniform vec2 resolution, origin;
uniform vec3 eye, right, up;
uniform float span;
`;
export const world = `#version 300 es
`+shared+`
uniform sampler2D ice, randomField;
uniform vec3 parentDisc, sun;
out vec4 result;
float sat(float f){return clamp(f,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 p) {
  vec3 s=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  s+=dot(s,s.yzx+33.33);
  return fract((s.x+s.y)*s.z);
}
float noise(vec2 p) {
  vec2 s=fract(p);
  return textureLod(randomField,(floor(p)+s*s*(3.-2.*s)+.5)/256.,0.).r;
}
float fbm(vec2 p){
  float v=0., s=.53;
  for(int j=0;j<6;j++){
    v+=s*noise(p);
    p=mat2(1.62,1.21,-1.21,1.62)*p+33.;
    s*=.5;
  }
  return v;
}
vec3 stars(vec2 p, float scale) {
  vec2 q=p*scale;
  vec2 id=floor(q);
  float seed=hash(id+19.);
  if(seed<.80) return vec3(0.);
  vec2 c=fract(q)-.2-.6*vec2(hash(id),hash(id+11.));
  float t=length(c)*resolution.y/scale;
  float m=pow(seed,31.);
  vec3 col=mix(vec3(.66,.83,1.),vec3(1,.78,.59),hash(id-38.));
  return col*(.08+.87*m)*(exp(-sq(t/(.55+1.2*m)))+.22*m*exp(-.58*t));
}
vec3 space(vec2 uv) {
  vec2 coord=uv+vec2(eye.x,eye.y)*.18;
  vec2 p=vec2(coord.x*.78,coord.y-.53*coord.x);
  float dusty=fbm(3.7*p+vec2(fbm(3.*p),0.));
  float w=exp(-sq((p.y+.025+.35*(dusty-.5))*3.5));
  vec3 c=vec3(.004,.011,.027)+vec3(.033,.042,.060)*dusty;
  c+=vec3(.18,.25,.36)*w*pow(dusty,2.7);
  c+=(stars(coord,27.)+.55*stars(coord+17.,57.)+.37*stars(coord+31.,103.))*(.54+.66*w);
  return c;
}
float ringAlpha(float r){
  float base=.52+.28*noise(vec2(34.*r,7.))+.09*sin(123.*r)+.07*sin(r*213.);
  float bands=smoothstep(1.26,1.42,r)*(1.-smoothstep(2.26,2.29,r));
  bands*=.77+.19*cos(15.*r);
  bands*=1.-.95*smoothstep(1.85,1.864,r)*(1.-smoothstep(1.936,1.94,r));
  bands*=1.-.82*smoothstep(2.112,2.123,r)*(1.-smoothstep(2.131,2.138,r));
  return sat(bands*base*1.73);
}
vec3 helios(vec3 sky, vec2 uv) {
  vec2 p=(uv-parentDisc.xy)/parentDisc.z;
  if(length(p)>2.45) return sky;
  p=mat2(.94,-.341,.341,.94)*p;
  float r=length(p);
  const vec3 axis=vec3(0,.976,.218);
  const vec3 light=vec3(-.865,.282,-.413);
  vec3 haze=vec3(.96,.53,.19)*pow(max(.0,.4+.78*dot(vec2(-.85,.3),p/max(.001,r))),2.);
  sky+=haze*(.55*exp(-abs(1.-r)*56.)+.08*exp(-abs(1.-r)*6.));
  vec3 ring=vec3(p,-axis.y*p.y/axis.z);
  vec3 c=sky;
  float z=-4.;
  if(r<1.){
    z=sqrt(1.-r*r);
    vec3 normal=vec3(p,z);
    float t=dot(normal,axis);
    float l=atan(p.x,z);
    vec2 cloud=vec2(l*4.,t*19.);
    float wave=fbm(cloud*.93);
    float b=t+.017*(wave-.5)+.009*(fbm(cloud*3.)-.5);
    float profile=.42+.15*sin(52.*b)+.14*cos(24.*b)+.36*(noise(vec2(b*80.,9.))-.5);
    profile+=.11*noise(vec2(b*300.,1.))+.19*fbm(cloud*vec2(4.,8.)+wave*2.);
    float projected=-t/dot(axis,light);
    if(projected>0.) profile-=.55*ringAlpha(length(normal+light*projected));
    vec3 albedo=mix(vec3(.41,.19,.107),vec3(1.19,.912,.58),sat(profile));
    float nl=dot(normal,light);
    c=albedo*(.095+1.06*pow(max(.0,nl+.12),.77))+.04*vec3(.32,.21,.19);
    c+=vec3(1.,.63,.4)*pow(1.-z,3.)*sat(.45+nl);
    c=mix(sky,c,smoothstep(0.,.007,1.-r));
  }
  if(ring.z>z){
    float ir=length(ring);
    float shadow=dot(ring,light)<0. ? smoothstep(.98,1.04,length(cross(ring,light))) : 1.;
    vec3 dust=mix(vec3(.32,.148,.065),vec3(.99,.832,.65),(.52+.28*cos(ir*19.)+.11*sin(113.*ir)));
    c=mix(c,dust*(.12+.84*shadow),ringAlpha(ir));
  }
  return c;
}
// Smoothly blend tangent charts. The whole source fracture uses the XZ chart.
vec4 probe(vec3 p){
  vec3 a=abs(p);
  vec2 w=smoothstep(vec2(-.065),vec2(.065),vec2(a.x-max(a.z,a.y),a.z-max(a.x,a.y)));
  vec4 f=textureLod(ice,p.xz*.5+.5,0.);
  if(w.x>0.) f=mix(f,textureLod(ice,p.zy*.5+.5,0.),w.x);
  if(w.y>0.) f=mix(f,textureLod(ice,p.xy*.5+.5,0.),w.y);
  return f;
}
float radius(vec3 n) { return .989+(probe(n).r-.5)*.019; }
vec3 shade(vec3 n,float height,float mu) {
  vec4 sampleIce=probe(n);
  float grey=sampleIce.a;
  vec2 t=sampleIce.gb-.5;
  vec3 slope=vec3(t.x,0.,t.y);
  vec3 a=abs(n);
  slope=mix(slope,vec3(0,t.y,t.x),smoothstep(-.065,.065,a.x-max(a.z,a.y)));
  slope=mix(slope,vec3(t.x,t.y,0),smoothstep(-.065,.065,a.z-max(a.y,a.x)));
  slope-=n*dot(slope,n);
  vec3 normal=normalize(n-1.81*slope);
  vec3 l=right*sun.x+up*sun.y+eye*sun.z;
  float nl=dot(l,n);
  float direct=max(0.,dot(l,normal))*smoothstep(-.13,.055,nl);
  float shade=1.;
  float ambient=0.;
  vec3 pos=n*height, fill=normalize(.64*right+.88*up+.23*eye);
  for(int j=0;j<7;j++){
    float d=.0017*exp2(float(j)*.92);
    vec3 p=pos+l*d;
    float diff=(length(p)-radius(normalize(p))+.00027)/d;
    shade=min(shade,sat(.5+diff*2.7));
    vec3 q=pos+fill*d;
    ambient+=sat(.5+(length(q)-radius(normalize(q))+.00021)/d);
  }
  // Deep ice in fissures, pale frost on illuminated ridges.
  float rough=fbm(vec2(n.x+n.y*.67,n.z+n.y*.42)*174.);
  vec3 base=mix(vec3(.053,.19,.23),vec3(.82,.94,1.02),smoothstep(.16,.74,grey+.12*(rough-.5)));
  vec3 hue=mix(vec3(.29,.72,1.06),vec3(.57,.88,.95),sat(nl+.2));
  float diffuse=.15+.75*max(0.,dot(fill,normal));
  float light=.28+.72*(ambient/7.);
  float glint=pow(max(.0,dot(normal,normalize(eye+l))),34.);
  float fresnel=pow(1.-sat(mu),4.);
  vec3 c=base*vec3(1.26,1.07,.86)*(direct*shade+glint*.4*shade*smoothstep(-.04,.06,nl));
  c+=base*hue*(diffuse*.47+.08)*light;
  c+=vec3(.15,.54,.7)*fresnel*(.08+.4*max(.0,nl));
  c+=vec3(.66,.82,1.)*glint*.28*light;
  float ridge=pow(sat(dot(normal,normalize(eye+fill))),24.);
  c+=vec3(.18,.63,.85)*ridge*light*(.09+.31*rough);
  return c*(.68+.58*rough);
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*resolution)/resolution.y;
  vec2 p=uv*span-origin;
  float rr=dot(p,p);
  gl_FragDepth=1.;
  vec3 col=vec3(0.);
  if(rr<1.){
    vec3 plane=right*p.x+up*p.y;
    float start=sqrt(1.-rr), stop=sqrt(max(.959-rr,0.));
    float z=start;
    bool hit=false;
    for(int j=0;j<27;j++){
      vec3 q=plane+eye*z;
      if(length(q)<radius(normalize(q))) {hit=true;break;}
      z-=(start-stop)/26.;
    }
    if(hit){
      float delta=(start-stop)/26.;
      for(int j=0;j<4;j++){
        delta*=.5;
        vec3 q=plane+eye*(z+delta);
        if(length(q)<radius(normalize(q))) z+=delta;
      }
      vec3 q=plane+eye*z;
      col=shade(normalize(q),length(q),z);
      gl_FragDepth=.5-z*.22;
    }else col=helios(space(uv),uv*span);
  }else col=helios(space(uv),uv*span);
  float vignette=1.-.18*dot(uv,uv);
  result=vec4(col*vignette+(hash(gl_FragCoord.xy)-.5)*.008,1.);
}`;

export const spray = `#version 300 es
`+shared+`
layout(location=0) in vec4 start;
layout(location=1) in vec4 wind;
layout(location=2) in vec4 detail;
uniform float gain, tick;
out vec3 light;
void main(){
  float age=fract(start.w+tick*detail.w);
  float h=age*(1.35-.35*age);
  vec3 p=start.xyz+wind.xyz*h;
  p.x+=.108*age*age*wind.y;
  p.x+=.02*age*wind.y*(sin(start.x*105.+age*4.)+sin(start.x*54.+age*3.));
  vec2 at=vec2(dot(right,p),dot(up,p));
  vec2 clip=(at+origin)/(.5*span)*vec2(resolution.y/resolution.x,1.);
  gl_Position=vec4(clip,-dot(eye,p)*.44,1.);
  float magnify=clamp(resolution.y/(900.*span),.25,3.6);
  gl_PointSize=clamp(detail.x*magnify*(1.+wind.w*age),1.,138.);
  float density=pow(1.-age,1.78)*smoothstep(.0,.037,age);
  vec3 shade=mix(vec3(.26,.65,.96),vec3(1.,.865,.685),clamp(.38-start.x*1.7+detail.z*.34,.0,1.));
  light=shade*gain*detail.y*density*.93;
}
`;
export const scatter = `#version 300 es
precision highp float;
in vec3 light;
out vec4 result;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q);
  if(d>1.) discard;
  result=vec4(light*max(0.,exp(-5.*d)-.006738),0.);
}`;
