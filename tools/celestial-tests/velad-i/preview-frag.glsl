#version 300 es
precision highp float;
precision highp int;
uniform vec2 resolution;
uniform vec3 illumination;
uniform vec4 pose;
uniform vec2 shift;
uniform int band;
uniform float quality;
out vec4 pixel;
%SHADER%
in float riHorizon;
in vec3 riLocal;
in vec3 riWorld;
in vec3 riNormal;
flat in int riSky;
vec3 sky(vec3 p){
  vec2 pt=gl_FragCoord.xy;
  vec2 art=pt*(520./resolution.y);
  vec2 cell=floor(art/4.);
  float r=riHash(vec3(cell,19.));
  vec2 delta=fract(art/4.)-vec2(.17+.66*riHash(vec3(cell,2.3)),.17+.66*riHash(vec3(cell,12.2)));
  float profile=dot(delta,delta);
  float speck=exp(-33.*profile)*smoothstep(.984,.9992,r)*(.28+.52*riHash(vec3(cell,17.)));
  float glow=exp(-2.6*profile)*smoothstep(.998,.9999,r)*.055;
  float cloudy=riFbm(p*13.1+vec3(3.,2.,9.));
  float b=(p.y-.51*p.x+.25+.17*(cloudy-.51))*4.8;
  float dust=pow(max(0.,cloudy-.38),1.91)*exp(-b*b)*.066;
  float vignet=smoothstep(.32,1.34,length(pt/resolution*2.-1.));
  return mix(vec3(.00043,.00062,.0012),vec3(.00029,.00039,.00067),vignet)
    + dust*mix(vec3(.53,.66,1.),vec3(1.,.34,.14),smoothstep(.38,.69,cloudy))
    +(speck+glow)*vec3(.85,.91,1.);
}
void main(){
  vec2 xy=gl_FragCoord.xy/resolution*2.-1.;
  vec2 view=(xy-shift)*vec2(resolution.x/resolution.y,1.)*pose.w;
  vec3 d=normalize(vec3(view,-1.));
  vec3 rgb;
  if(riSky==1) rgb=sky(d);
  else rgb=riShade(normalize(riLocal),normalize(riNormal),normalize(illumination),
                   normalize(vec3(0.,0.,pose.z)-riWorld),band,quality,riHorizon);
  pixel=vec4(pow(clamp(rgb,0.,1.),vec3(1./2.2)),1.);
}
