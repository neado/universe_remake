import { moonMapGLSL } from './moon-flight-map.js';
import { landingReliefGLSL } from './landing-relief.js';

// Moon Kit at broad scales, synthetic impacts in a site-fixed tangent basis,
// then the actual landing mesh where its 4 m samples can be resolved.
// Caller supplies rock, pixel (radians), h (metres), sun (local direction),
// and shared R/sat/sq/hash/rot helpers.
export const moonGroundGLSL = /* glsl */ `
${moonMapGLSL}
${landingReliefGLSL}
uniform mat3 uMoonTrack, uMoonSite, uMoonWorld;
// Scale the physical footprint by each crater's own radius. A narrow rim
// becomes unresolved earlier than its bowl, especially on grazing rays.
float lgPitProfile(float d,float span,float rim){
  float crest=(1.-smoothstep(0.,.19,abs(d-.90)))*(1.-smoothstep(.055,.19,span));
  float bowl=1.-smoothstep(.38,.88,d);
  float fade=1.-smoothstep(.10,.36,span);
  return (rim*crest-bowl)*fade;
}
float lgPit(vec2 p,float pitch,float rim,float lod){
  vec2 id=floor(p),q=fract(p)-.5;
  vec2 off=vec2(hash(id+17.3),hash(id+61.7))-.5;
  float radius=.087+.177*hash(id+104.1);
  float d=length(q-off*.40)/radius;
  float alive=smoothstep(.34,.78,hash(id+211.7));
  return alive*lgPitProfile(d,lod/(pitch*radius),rim);
}
float lgImpact(vec2 p,float lod){
  float z=lgPit(p/98000.+.23,98000.,.24,lod)*3000.;
  z+=lgPit(rot*p/48600.+.72,48600.,.16,lod)*1140.;
  z+=lgPit(rot*p/18600.+vec2(.31,.67),18600.,.22,lod)*560.;
  z+=lgPit(rot*rot*p/7900.+.47,7900.,.20,lod)*285.;
  z+=lgPit(p/2450.+vec2(.47,.12),2450.,.18,lod)*92.;
  z+=lgPit(rot*p/310.+vec2(.16,.39),310.,.13,lod)*12.;
  return z;
}
float lgHeight(vec2 p,float lod){
  vec2 w=vec2(texture2D(rock,p/430000.).r,texture2D(rock,rot*p/270000.+.28).r)-.5;
  float a=texture2D(rock,p/175000.+w*.13).r-.5;
  float b=texture2D(rock,rot*p/34000.+w*.48+vec2(.19,.53)).r-.5;
  float c=texture2D(rock,p/4300.+w*1.4+vec2(a,b)*.7).r-.5;
  float fine=texture2D(rock,rot*p/440.+vec2(b,c)*1.1).r-.5;
  float sea=smoothstep(290.,2200.,length(p));
  float talus=lgPit(p/126.+vec2(.33,.43),126.,.18,lod)*6.8+lgPit(rot*p/58.+.19,58.,.15,lod)*3.1;
  return 7.5*a+36.*b*sea+10.*c*(1.-smoothstep(9.,42.,lod))+1.8*fine*(1.-smoothstep(1.2,7.,lod))
       +lgImpact(p,lod)*sea+talus*(1.-smoothstep(430.,2800.,length(p)))*(1.-smoothstep(1.4,6.,lod));
}
vec3 flightGround(vec3 n,vec3 v,float t,vec2 p){
  vec3 site=normalize(uMoonTrack*n);
  vec3 body=normalize(uMoonSite*site);
  float parallel=length(site.yz);
  float angle=parallel>.000001 ? atan(-site.z,site.y) : 0.;
  p=R*vec2(atan(site.x,parallel),angle);
  // A local procedural chart has an antimeridian and two poles. Retire its
  // details there, while the repeating Moon Kit field continues across it.
  float details=smoothstep(.025,.12,parallel)*(1.-smoothstep(3.04,3.14,abs(angle)));
  // Sample the larger of both projected axes. At the limb also account
  // for the analytic ray footprint, even when a neighbouring ray misses.
  float footprint=max(t*pixel/max(.12,dot(n,-v)),R*max(length(dFdx(site)),length(dFdy(site))));
  float lod=max(footprint,.35);
  vec3 gradient;
  float grey=moonBase(body,footprint/R,gradient);
  vec3 broad=transpose(uMoonSite)*gradient;
  float stepm=clamp(lod*.72,1.5,1900.);
  float hx=lgHeight(p+vec2(stepm,0.),lod)-lgHeight(p-vec2(stepm,0.),lod);
  float hy=lgHeight(p+vec2(0.,stepm),lod)-lgHeight(p-vec2(0.,stepm),lod);
  vec3 forward=vec3(0.,site.z,-site.y)/max(.000001,parallel);
  vec3 right=cross(forward,site);
  vec3 fine=(right*hx+forward*hy/max(.025,parallel))/(2.*stepm);
  vec3 normal=normalize(n-transpose(uMoonTrack)*(3.*broad+details*fine));
  float incidence=max(0.,dot(normal,sun));
  float horizon=smoothstep(-.035,.12,dot(n,sun));
  float shade=.17+.83*sqrt(incidence);
  // Low sun cuts crisp crater-wall shadows while retaining reflected lunar fill.
  float shadow=smoothstep(-.16,.045,dot(normal,sun));
  shade*=mix(.19,1.,shadow);
  vec2 shear=vec2(texture2D(rock,rot*p/927000.).r,texture2D(rock,p/731000.+.67).r)-.5;
  vec2 band=p+shear*183000.;
  vec2 rockField=vec2(texture2D(rock,band/91600.).r,texture2D(rock,rot*band/58000.+.23).r);
  float regolith=texture2D(rock,p/8700.+rockField*2.1).r;
  float grain=texture2D(rock,rot*p/287.+regolith*1.4+rockField).r;
  vec3 col=grey*vec3(.86,.85,.83);
  col*=1.+details*(.20*(regolith-.5)+.13*(grain-.5)+.22*(rockField.x-.5));
  if (uIceMode!=0) return iceObservation(col,col,uMoonWorld*n,uMoonWorld*normal,max(0.,dot(n,-v)));
  col*=mix(.27+.055*dot(normal,sun),shade,horizon);
  col+=vec3(.035,.033,.030)*(1.-shadow)*(.5+.5*horizon);
  // Sparse ejecta and block highlights follow the same non-repeating relief field.
  float block=smoothstep(.76,.96,grain)*smoothstep(3.,24.,lod);
  col+=vec3(.095,.090,.081)*block*incidence*details;
  return landingSoil(clamp(col,vec3(.035),vec3(.72)),p,footprint,sun);
}
`;
