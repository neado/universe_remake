import { edmundsWeatherGLSL } from './celestial-flight-styles.js';

// Game-time advection, metres in the landing site's tangent chart.
// Advection is in metres per second. Convert to kilometres after applying wind.
export const orbitalCloudGLSL = /* glsl */ `
uniform int weatherOctaves;
float flightStyleNoise(vec3 p) { return cloudCells(p*.2,0.).r; }
${edmundsWeatherGLSL}
vec2 cyclone(vec2 p,vec2 eye,float spin) {
  vec2 d=p-eye;
  float a=spin*exp(-dot(d,d)/185000.);
  return eye+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
}
float weatherNoise(vec2 p,float footprint) {
  float sum=0., amp=.49;
  // Keep the octave count dynamic. Inlining every octave of both decks
  // generates thousands of redundant instructions on D3D11.
  for(int i=0;i<weatherOctaves;i++) {
    if(footprint>=1.) break;
    float detail=1.-smoothstep(.25,1.,footprint);
    sum+=amp*(province(p)-.5)*detail;
    p=rot*p*2.17+vec2(4.21,3.73);
    amp*=.56;
    footprint*=2.17;
  }
  return sum;
}
// Approximate distance to the nearest polygon edge, in cell diameters.
// A physical cell spans 20–50 km. Only the mesoscale deck needs this pass.
float openCells(vec2 p) {
  vec2 ij=floor(p),f=fract(p);
  vec2 nearest=vec2(10.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) {
    vec2 id=vec2(float(i),float(j));
    vec2 delta=id+.18+.64*vec2(hash(ij+id),hash(ij+id+37.53))-f;
    float d=dot(delta,delta);
    nearest=vec2(min(nearest.x,d),min(nearest.y,max(nearest.x,d)));
  }
  return sqrt(nearest.y)-sqrt(nearest.x);
}
// The landing chart uses local tangent coordinates. Work on a tilted pole
// vector to keep the two twilight shells continuous across the longitude seam.
uniform float polarSite;
vec4 twilightIce(vec3 v,float B,float finish,bool summer) {
  float base=summer?80000.:15000.;
  float top=summer?85000.:25000.;
  vec2 limits=cloudInterval(B,base,top,finish);
  if(limits.y<=limits.x) return vec4(0.);
  float t=.5*(limits.x+limits.y);
  vec3 n=normalize(cloudPoint(v,t));
  vec2 p=mapPoint(n);
  float latitude=cos(polarSite)*sin(p.x/R)+sin(polarSite)*cos(p.x/R)*cos(p.y/R);
  // Reference solstice: north in summer, south in winter.
  float region=smoothstep(.78,.945,summer?latitude:-latitude);
  float elevation=dot(n,sun);
  float sunset=summer?smoothstep(-.195,-.136,elevation)*(1.-smoothstep(-.063,.006,elevation))
                     :smoothstep(-.111,-.069,elevation)*(1.-smoothstep(-.012,.085,elevation));
  float limb=.22+.78*pow(1.-abs(dot(n,v)),2.8);
  if(region*sunset<.001) return vec4(0.);
  // The footprint stretches rapidly along the ray at the shell tangent.
  // Filter that axis too, or kilometre-scale ripples turn into a fence.
  float km=max(.02,.001*pixel*t/max(.026,abs(dot(n,v))));
  float fade=1.-smoothstep(17.,72.,km);
  vec2 q=rot*p*.001+vec2(.026,-.012)*cloudElapsed;
  q.y+=49.*(province(q/156.)-.5)+12.*(province(q/76.)-.5);
  // Break long crests into overlapping wind-sheared patches. Vary the
  // footprint across and along the wind independently near the horizon.
  q+=vec2(31.,26.)*(province(q/vec2(70.,105.)+2.17)-.5);
  float banks=smoothstep(.26,.72,province(q/vec2(106.,94.)));
  float billow=weatherNoise(q/vec2(37.,65.),km/65.);
  banks*=smoothstep(-.21,.045,billow+.09);
  float ribbon=weatherNoise(q/vec2(94.,43.),km/39.);
  float curls=weatherNoise(q/vec2(76.,11.)+vec2(2.,ribbon),km/11.);
  float veil=weatherNoise(q/vec2(38.,3.2)+4.8*ribbon,km/3.2);
  float silk=smoothstep(-.085,.22,.49*ribbon+curls+.64*veil);
  float ice=smoothstep(-.20,.16,ribbon+.3*curls);
  float lens=smoothstep(.10,.76,province(q/vec2(54.,30.)+ribbon*.53));
  vec3 tint=summer ? mix(vec3(.17,.45,.87),vec3(.70,.934,1.),silk)
    : .77+.22*cos(vec3(.3,2.35,4.32)+7.4*ribbon+2.6*curls+4.2*lens);
  float density=summer ? ice*(.16+.75*silk) : ice*(.15+.84*lens);
  float cap=smoothstep(0.,summer?17000.:33000.,limits.y-limits.x);
  float a=region*sunset*limb*banks*density*fade*cap*(summer?.94:.84);
  return vec4(tint*a,a);
}
vec4 orbitalDeck(vec3 v,float B,float finish,float day,float dawn,bool upper) {
  float height=upper?9650.:1480.;
  vec2 interval=cloudInterval(B,height-680.,height+680.,finish);
  if(interval.y<=interval.x)return vec4(0.);
  float t=.5*(interval.x+interval.y);
  vec3 n=normalize(cloudPoint(v,t));
  float facing=abs(dot(n,v));
  float km=max(.02,pixel*t*.001/max(.16,sqrt(facing)));
  vec2 positionM=mapPoint(n)+(upper?iceWind():lowWind());
  vec2 weather=cloudWeather(positionM);
  vec2 stream=positionM*.001;
  float clock=cloudElapsed*.018;
  float spin=1.92+.36*sin(.021*clock);
  vec2 q=cyclone(stream,vec2(-260.,810.),spin);
  q=cyclone(q,vec2(270.,-16050.),-spin);
  // Large warm and dry sectors govern the cloud distribution on the
  // whole disc. The same coordinates feed the smaller advected cells.
  vec2 synoptic=q/1900.+vec2(.11,-.54);
  float moisture=province(synoptic)+.37*(province(rot*synoptic*2.1)-.5);
  float jet=sin(q.y*.00115+3.7*province(synoptic*.73)+q.x*.00029);
  float frontLine=1.-smoothstep(.045,.34,abs(jet+.48*(moisture-.5)));
  float latitude=sin(positionM.x/R);
  float trade=1.-smoothstep(.038,.138,abs(latitude+.047*sin(stream.y*.0032)));
  float cluster=smoothstep(.55,.81,province(stream/183.+.28*province(stream/71.)));
  float cores=trade*cluster;
  vec2 eye=stream-vec2(-260.,810.);
  float curlAngle=atan(eye.y,eye.x)+length(eye)*.0042+.25*clock*.01;
  float comma=exp(-abs(length(eye)-382.)*.0031)*
       smoothstep(.31,.915,cos(curlAngle))*(1.-smoothstep(580.,1280.,length(eye)));
  float forcing=.21*(weather.x-.5)+.19*(moisture-.56)+.109*frontLine+.21*comma+.215*cores;
  vec2 curl=vec2(province(q/574.),province(rot*q/452.+3.6))-.5;
  q+=curl*198.;
  q+=vec2(province(rot*q/105.+.7),province(q/94.)) * 38.;
  float front=weatherNoise(q/364.,km/364.);
  float eddies=weatherNoise(rot*mix(q,stream,.66)/69.+vec2(.007,-.004)*clock,km/69.);
  float puff=weatherNoise(stream/16.+curl*2.,km/16.);
  float tufts=(1.-smoothstep(.22,1.7,km))*weatherNoise(rot*stream/3.4+vec2(.011*clock,0.),km/3.4);
  float opacity;
  float thickness;
  if(upper){
    float silk=weatherNoise(vec2(q.x*.005,q.y*.029)+curl+vec2(0.,.009*clock),km*.046);
    vec2 angles=stream*(1000./R);
    vec3 sphere=vec3(sin(angles.x),cos(angles.x)*cos(angles.y),cos(angles.x)*sin(angles.y));
    float filaments=edmundsWeather(sphere,clock);
    thickness=silk*.41+front*.44+eddies*.14+forcing*.57+.19*(filaments-.32);
    float fan=trade*smoothstep(.49,.77,province((stream-vec2(65.,-26.))/183.));
    float streak=cloudNoise(rot*positionM/vec2(79200.,9800.)+curl,km*1000.,9800.);
    opacity=.56*smoothstep(.002,.26,thickness+.095*fan+.12*(streak-.5))*cloudMix.z;
  }else{
    // Broken banks in the dry sector, dense white heads on the wet side.
    thickness=front+.56*eddies+.39*puff+.20*tufts+forcing;
    float bank=bankCoverage(positionM,weather,km*1000.);
    thickness+=.15*(bank-.5);
    float edge=.085+.086*smoothstep(.45,8.,km);
    float subtropical=smoothstep(.1,.28,abs(latitude))*(1.-smoothstep(.46,.64,abs(latitude)));
    float deckMask=subtropical*smoothstep(.46,.72,moisture)*(1.-smoothstep(4.,15.,km));
    if(deckMask>.004) {
      float edgeGap=openCells((stream+curl*20.)/34.);
      float lace=1.-smoothstep(.036,.19+.024*km,edgeGap);
      thickness=mix(thickness,.27*lace-.078+.21*front+.15*eddies,deckMask);
    }
    // At close range resolve broken banks even in gaps in the large fronts.
    // Use projected distance to the shell, not a camera-height threshold.
    float rolls=(1.-smoothstep(.12,1.4,km))*bank;
    float broken=smoothstep(-.066,.18,puff+.6*tufts+.095*eddies);
    opacity=mix(.936*smoothstep(.046-edge,.092+edge,thickness),.72*broken,rolls*.68);
    opacity=(opacity+(1.-opacity)*.56*rolls*broken)*cloudMix.x;
  }

  float veil=exp(-.088/max(.046,facing));
  float light=smoothstep(-.12,.18,dot(n,sun));
  vec3 pearl=mix(vec3(.597,.696,.813),vec3(.99,.981,.965),smoothstep(-.105,.246,thickness+.36*puff+.61*tufts));
  vec2 lightStep=vec2(sun.x,-sun.z)*max(1.8,km*1.25);
  float shadow=province((stream+lightStep)/16.+curl*2.)-province(stream/16.+curl*2.);
  float slope=clamp(shadow*2.1,-.28,.62)*(1.-smoothstep(2.,10.,km));
  pearl=mix(pearl,vec3(1.,.997,.983),cores*.46);
  pearl*=1.-vec3(.39,.338,.25)*max(0.,slope);
  pearl+=vec3(.095,.081,.066)*max(0.,-slope);
  pearl=mix(pearl,vec3(1.,.62,.33),dawn*.75);
  vec3 tint=mix(vec3(.38,.63,.89),pearl,veil)*(.056+.96*light);
  tint*=1.-.09*smoothstep(.08,.34,thickness)*(.5-puff-tufts);
  // Slant paths cross more droplets. Only the last few degrees of the
  // tangent disappear into the limb, well beyond the visible cloud banks.
  opacity=1.-pow(max(.001,1.-opacity),mix(1.52,1.,facing));
  opacity*=smoothstep(.006,.119,facing)*smoothstep(0.,.17,day+.08);
  return vec4(tint*opacity,opacity);
}
`;
