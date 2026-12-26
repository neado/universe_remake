import { edmundsWeatherGLSL } from './celestial-flight-styles.js';

// Game-time advection, metres in the landing site's tangent chart.
// Circulation and shear are accelerated so a front moves visibly in a short flight.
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
vec4 orbitalDeck(vec3 v,float B,float finish,float day,float dawn,bool upper) {
  float height=upper?9900.:3600.;
  vec2 interval=cloudInterval(B,height-680.,height+680.,finish);
  if(interval.y<=interval.x)return vec4(0.);
  float t=.5*(interval.x+interval.y);
  vec3 n=normalize(cloudPoint(v,t));
  float km=max(.02,pixel*t*.001);
  vec2 p=mapPoint(n)*.001;
  float clock=cloudElapsed;
  vec2 wind=upper?vec2(2.7,-.6):vec2(1.12,.24);
  vec2 stream=p-wind*clock;
  float spin=1.92+.36*sin(.021*clock);
  vec2 q=cyclone(stream,vec2(-260.,810.),spin);
  q=cyclone(q,vec2(270.,-16050.),-spin);
  // Large warm and dry sectors govern the cloud distribution on the
  // whole disc. The same coordinates feed the smaller advected cells.
  vec2 synoptic=q/1900.+vec2(.11,-.54);
  float moisture=province(synoptic)+.37*(province(rot*synoptic*2.1)-.5);
  float jet=sin(q.y*.00115+3.7*province(synoptic*.73)+q.x*.00029);
  float frontLine=1.-smoothstep(.045,.34,abs(jet+.48*(moisture-.5)));
  float forcing=.23*(moisture-.56)+.112*frontLine;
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
    vec2 angles=p*(1000./R);
    vec3 sphere=vec3(sin(angles.x),cos(angles.x)*cos(angles.y),cos(angles.x)*sin(angles.y));
    float filaments=edmundsWeather(sphere,clock);
    thickness=silk*.41+front*.44+eddies*.14+forcing*.57+.19*(filaments-.32);
    opacity=.59*smoothstep(.015,.22,thickness);
  }else{
    // Broken banks in the dry sector, dense white heads on the wet side.
    thickness=front+.56*eddies+.39*puff+.20*tufts+forcing;
    float edge=.055+.055*smoothstep(1.,12.,km);
    opacity=.998*smoothstep(.046-edge,.092+edge,thickness);
  }
  float facing=max(.0,-dot(n,v));
  float veil=exp(-.088/max(.046,facing));
  float light=smoothstep(-.12,.18,dot(n,sun));
  vec3 pearl=mix(vec3(.675,.775,.886),vec3(1.,.999,.996),smoothstep(-.105,.186,thickness+.29*puff+.48*tufts));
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
