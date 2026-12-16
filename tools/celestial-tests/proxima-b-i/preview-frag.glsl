#version 300 es
precision highp float;
uniform vec2 resolution;
uniform vec3 illumination;
uniform vec4 pose;
uniform vec2 shift;
uniform float planetshine;
out vec4 pixel;
%SHADER%
vec3 sphereLocal(vec3 world) {
  float s=sin(pose.x),c=cos(pose.x),v=sin(pose.y),u=cos(pose.y);
  return mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,u,v,0.,-v,u)*world;
}
vec3 sky(vec3 p) {
  vec2 a=gl_FragCoord.xy;
  vec2 cell=floor(a/4.);
  float r=cmHash(vec3(cell,39.));
  vec2 delta=fract(a/4.)-vec2(.22+.56*cmHash(vec3(cell,9.)),.22+.56*cmHash(vec3(cell,19.)));
  float star=exp(-24.*dot(delta,delta))*smoothstep(.988,.999,r)*(.26+.5*cmHash(vec3(cell,51.)));
  float big=exp(-3.*dot(delta,delta))*smoothstep(.9983,.9999,r)*.07;
  float dust=pow(max(0.,cmNoise(p*15.+vec3(2,8,6))-.47),1.8)*.035;
  float band=(p.y+.24*p.x+.17)*8.;
  float strip=exp(-band*band)*.86+.14;
  float vignet=smoothstep(.15,1.43,length((a/resolution-.5)*2.));
  return vec3(.00051,.00086,.00155)*(1.-.46*vignet)
    + strip*dust*vec3(.84,.73,1.) + (star+big)*vec3(.84,.91,1.);
}
void main() {
  vec2 xy=gl_FragCoord.xy/resolution*2.-1.;
  vec2 view=(xy-shift)*vec2(resolution.x/resolution.y,1.)*pose.w;
  vec3 d=normalize(vec3(view,-1.));
  vec3 eye=vec3(0,0,pose.z);
  float b=dot(d,eye), c=dot(eye,eye)-1.;
  float disc=b*b-c;
  vec3 N=normalize(eye+d*(-b-sqrt(max(disc,0.))));
  // Derivatives are evaluated before selecting the sphere branch.
  vec3 lunar=cmShade(sphereLocal(N),N,normalize(illumination),normalize(eye-N),
    normalize(vec3(-.46,.43,.74)),planetshine);
  float edge=smoothstep(-fwidth(disc)*.5,fwidth(disc)*.5,disc);
  vec3 rgb=mix(sky(d),lunar,edge);
  pixel=vec4(pow(clamp(rgb,0.,1.),vec3(1./2.2)),1.);
}
