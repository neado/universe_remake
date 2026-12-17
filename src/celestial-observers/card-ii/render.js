import { geometry, depthTable, halfWidth } from './model.js';

// The depth lookup is shared with the detector. The shaded channel adds
// relief, reflected light and a display transfer, never used as photometry.
const vertex = `#version 300 es
void main(){
  vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(q*2.-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec2 size, centre;
uniform float radius, shift, opening, yaw, width;
uniform vec3 light, axis;
uniform sampler3D field;
uniform sampler2D depth;
uniform int mode;
out vec4 color;
float noise3(vec3 p) { return texture(field,p/64.).r; }
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1137,.0973));
  q+=dot(q,q.yzx+17.73);return fract((q.x+q.y)*q.z);
}
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
mat2 turn(float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);}
vec3 stars(vec2 p, float density){
  vec2 g=p*density, cell=floor(g);
  float key=hash(cell);
  vec2 uv=(fract(g)-.15-.7*vec2(hash(cell+440.),hash(cell-61.)))*size.y/density;
  float d=length(uv);
  float peak=pow(key,9.);
  float flux=bell(d/(.33+1.0*peak))+.10*bell(d/(1.1+2.4*peak));
  return mix(vec3(.47,.65,1),vec3(1,.8,.57),hash(cell+495.))*(.25+1.3*peak)*flux;
}
// A stylised parent and rings give orientation only; this is not a joint
// dynamical reconstruction of the moon and its parent.
vec3 sky(vec2 uv) {
  vec2 pos=(uv-.5)*vec2(size.x/size.y,1);
  vec3 p=vec3(pos*4.,3.12);
  float dust=noise3(p)+.54*noise3(p*2.7)+.28*noise3(p*6.2)+.15*noise3(p*15.);
  vec3 c=vec3(.017,.028,.054)+vec3(.033,.05,.085)*dust*dust*bell(2.*(pos.y-pos.x*.55-.22));
  c+=stars(pos+1.3,36.)+stars(pos-2.1,13.);
  vec2 parent=radius<.40 ? vec2(.215,.69) : vec2(.81+max(radius-.5,0.)*4.,.756);
  vec2 d=turn(.30)*((uv-parent)*size/min(size.x,size.y)/.15);
  float body=length(d*vec2(1.,1.08));
  float ring=length(d*vec2(1.,4.15));
  c+=vec3(.11,.08,.18)*bell(max(0.,body-1.)*2.1);
  if(body<1.){
    vec3 n=vec3(d.x,d.y*1.08,sqrt(max(0.,1.-body*body)));
    float h=n.y*.97+n.z*.24;
    float v=noise3(n*vec3(6.,12.,6.)+82.);
    float x=h+.025*sin(9.*n.x+v*3.)+.015*noise3(n*28.);
    float stripe=.44*sin(x*28.)+.23*sin(x*97.)+.14*cos(x*176.)+.10*v;
    vec3 gas=mix(vec3(.28,.19,.38),vec3(.91,.75,.82),.56+stripe*.57);
    float diffuse=max(0.,dot(n,normalize(vec3(-.84,.36,.32))));
    c=gas*(.12+.77*pow(diffuse,.67))*(1.-.43*bell((h+.17)/.072));
    c+=vec3(.16,.24,.41)*pow(1.-n.z,4.)*(.32+diffuse);
  }
  if(ring>1.24 && ring<2.28 && (body>=1. || d.y<0.)){
    float a=1.-smoothstep(1.83,1.86,ring)*.65;
    a*=1.-smoothstep(1.79,1.8,ring)*(1.-smoothstep(1.83,1.85,ring));
    a*=.66+.17*cos(51.*ring)+.095*sin(78.*ring);
    c=mix(c,vec3(.87,.73,.81),a*(.75-.28*smoothstep(.0,1.,d.x)));
  }
  return c;
}
float impact(vec3 p) {
  vec3 cell=floor(p);
  float x=noise3(cell+.5);
  vec3 delta=fract(p)-.5+vec3(.13,-.11,.08)*(x-.5);
  float r=length(delta)/(.17+.22*x);
  float rim=bell((r-.83)/.093);
  return (.29*rim-.58*(1.-smoothstep(.2,.85,r))+.14*bell(r*6.))*smoothstep(.16,.64,x);
}
vec3 rock(vec3 n, float T) {
  vec3 q=n;
  q.xz=turn(yaw)*q.xz;
  q.yz=turn(.29)*q.yz;
  q+=vec3(10.2,34.8,2.3);
  float plates=noise3(q*3.8);
  float fold=noise3(q*9.+plates*.77);
  float ridges=noise3(q*22.+fold*1.11);
  float flake=noise3(q*63.+ridges);
  float grain=noise3(q*158.+flake*.44);
  float sand=noise3(q*382.);
  float base=.44*plates+.31*fold+.15*ridges+.065*flake+.025*grain+.01*sand;
  float seam=fract(1.62*q.y+.52*q.x-.29*q.z+.17*(fold-.5)+.054*(ridges-.5)+.012*(flake-.5))-.5;
  float rift=bell(seam/.011)+.55*bell((seam+.044)/.007);
  float filaments=bell((.54-ridges+.113*(flake-.5))/.046);
  float slab=bell((.46-plates+.21*(fold-.5))/.039);
  float crater=impact(q*5.4)+.34*impact(q*16.8)+.117*impact(q*55.);
  float h=(base-.5)*.028-.0017*rift+.0012*slab-.0006*filaments+.011*crater;
  vec3 point=n*(1.+h);
  vec3 norm=normalize(cross(dFdx(point),dFdy(point)));
  float day=max(0.,dot(n,light));
  float slope=max(0.,dot(norm,light))*smoothstep(0.,.08,day);
  float tint=clamp((base-.25)*1.69+.27*crater-.16*filaments,0.,1.);
  vec3 paint=mix(vec3(.185,.255,.395),vec3(.795,.88,.988),tint);
  paint=mix(paint,vec3(.093,.226,.36),clamp(.82*rift+.28*slab,0.,.94));
  paint+=vec3(.21,.175,.139)*smoothstep(.52,.83,plates)*smoothstep(.28,.57,ridges);
  paint+=.06*bell((seam-.018)/.005)+.075*(sand-.5);
  float edge=pow(1.-n.z,3.);
  float glint=pow(max(0.,dot(norm,normalize(light+vec3(0,0,1)))),24.)*.14;
  vec3 ambient=vec3(.024,.043,.091)+vec3(.05,.071,.13)*max(0.,dot(n,vec3(.57,.74,.42)));
  vec3 direct=vec3(.985,.992,1.)*paint*(.37*day+.75*slope);
  vec3 c=ambient*(.39+paint*.83)+sqrt(max(T,0.))*(direct+glint*day);
  return c+edge*vec3(.05,.091,.18)*(.25+day);
}
vec3 thermal(float v){
  vec3 low=mix(vec3(.095,.077,.19),vec3(.084,.533,.61),smoothstep(.0,.48,v));
  return mix(low,vec3(1.,.792,.436),smoothstep(.43,1.,v));
}
void main() {
  vec2 uv=gl_FragCoord.xy/size;
  vec2 p=(uv-centre)*size/(min(size.x,size.y)*radius);
  float r=length(p);
  vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
  float strip=(dot(axis,n)-shift)/width;
  float N=float(textureSize(depth,0).x);
  float tau=texture(depth,vec2(((strip*.5+.5)*(N-1.)+.5)/N,.5)).r*2.;
  float T=exp(-tau/sin(opening));
  vec3 body=rock(n,T);
  if(mode==1) body=thermal(T)*(.44+.56*n.z)*(.85+.15*body.b);
  float px=1./(min(size.x,size.y)*radius);
  vec3 c=body;
  if(r>1.-px) c=mix(body,sky(uv),smoothstep(1.-px,1.+px,r));
  c+=vec3(.023,.044,.086)*bell((r-1.)*38.)*max(0.,dot(n,light));
  c+=(hash(gl_FragCoord.xy)-.5)/196.;
  color=vec4(c,1);
}`;

export function makeRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl) throw Error('需要 WebGL 2');
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      const message=gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);gl.deleteProgram(program);
      throw Error(message);
    }
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const message=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw Error(message);
  }
  gl.useProgram(program);
  const loc = key=>gl.getUniformLocation(program,key);
  let seed=0x42acd27;
  const noise=Uint8Array.from({length:64**3},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;
  });
  const textures=[];
  function bind(unit,type,name){
    const tex=gl.createTexture();textures.push(tex);
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(type,tex);
    gl.texParameteri(type,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(type,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.uniform1i(loc(name),unit);
  }
  bind(0,gl.TEXTURE_3D,'field');
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,noise);
  bind(1,gl.TEXTURE_2D,'depth');
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,depthTable.length,1,0,gl.RED,gl.UNSIGNED_BYTE,depthTable);
  return {
    render(scene){
      const {light,axis}=geometry(scene);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(loc('size'),canvas.width,canvas.height);
      gl.uniform2fv(loc('centre'),scene.centre);
      gl.uniform3fv(loc('axis'),axis);gl.uniform3fv(loc('light'),light);
      gl.uniform1i(loc('mode'),scene.mode);
      gl.uniform1f(loc('radius'),scene.radius);gl.uniform1f(loc('width'),halfWidth);
      gl.uniform1f(loc('shift'),scene.shift);gl.uniform1f(loc('opening'),scene.opening*Math.PI/180);
      gl.uniform1f(loc('yaw'),scene.yaw*Math.PI/180);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    destroy(){
      for(const tex of textures)gl.deleteTexture(tex);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
