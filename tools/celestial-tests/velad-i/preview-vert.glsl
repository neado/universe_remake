#version 300 es
precision highp float;
uniform vec2 resolution;
uniform vec4 pose;
uniform vec2 shift;
uniform vec3 illumination;
uniform float quality;
out float riHorizon;
out vec3 riLocal;
out vec3 riWorld;
out vec3 riNormal;
flat out int riSky;
%LAND%
void main(){
  int id=gl_VertexID-3;
  if(id<0) {
    vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    gl_Position=vec4(2.*p-1.,.99999,1.);
    riSky=1;
    riHorizon=1.;
    riLocal=riWorld=riNormal=vec3(0.,0.,1.);
    return;
  }
  riSky=0;
  int cols=%COLS%,rows=%ROWS%;
  float a=float((id%(cols+1))%cols)*6.28318530718/float(cols);
  float b=float(id/(cols+1))*3.14159265359/float(rows);
  vec3 p=normalize(vec3(-cos(a)*sin(b),cos(b),sin(a)*sin(b)));
  float u=cos(pose.x), t=sin(pose.x), v=cos(pose.y), z=sin(pose.y);
  mat3 rot=mat3(u,0.,-t,0.,1.,0.,t,0.,u)*mat3(1.,0.,0.,0.,v,z,0.,-z,v);
  riLocal=p;
  riHorizon=riClearance(p,rot*normalize(illumination),quality);
  riNormal=transpose(rot)*p;
  riWorld=riNormal*riRadius(p);
  float w=pose.z-riWorld.z;
  gl_Position=vec4(riWorld.xy/vec2(resolution.x/resolution.y,1.)/pose.w+shift*w,w-.1,w);
}
