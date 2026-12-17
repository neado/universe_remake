import { camera } from './model.mjs';

const vertex = `#version 300 es
void main() {
  vec2 point=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.0*point-1.0,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform vec2 frame, position, angles;
uniform vec3 light;
uniform int mode;
uniform sampler2D ground;
out vec4 color;
const float PI=3.14159265359;
mat2 turn(float a) {float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p) {
  float v=0., k=.5;
  for(int i=0;i<5;i++){v+=k*noise(p);p=mat2(1.57,1.39,-1.39,1.57)*p+42.;k*=.5;}
  return v;
}
float dots(vec2 p,float density) {
  vec2 k=floor(p),id=vec2(hash(k),hash(k+4.32));
  float r=length(fract(p)-mix(vec2(.16),vec2(.84),id));
  float b=hash(k+114.1);
  return step(density,b)*(exp(-r*r*640.)+.13*exp(-r*r*52.))*b;
}
vec3 sky(vec2 p) {
  vec2 q=turn(-.4)*p;
  float clouds=fbm(4.5*q+2.);
  float halo=exp(-abs(q.y+.16*clouds-.22)*5.)*pow(clouds,2.);
  vec3 base=vec3(.012,.021,.045)+vec3(.13,.14,.22)*halo;
  return base+vec3(.7,.82,1.)*(dots(p*51.,.77)+.60*dots(p*112.,.91))
    +vec3(1.,.78,.56)*dots(p*23.,.94);
}
// Carina d is a background illustration on an independent, compressed scale.
vec3 giant(vec2 p,vec3 background) {
  float a=frame.x/frame.y;
  float scale=min(1.,a*1.27);
  vec2 q=turn(-.23)*((p-vec2(.045*scale,.172))/(.169*scale));
  float d=length(q),narrow=.255,z=sqrt(max(0.,1.-d*d));
  vec3 N=vec3(q,z),S=light;
  S.xy=turn(-.23)*S.xy;
  vec3 b=background+vec3(.29,.26,.49)*exp(-8.*abs(1.-d))*(.16+max(0.,dot(N,S))*.54);
  if(d<1.){
    float lat=dot(N,vec3(0.,sqrt(1.-narrow*narrow),narrow));
    float storms=fbm(q*vec2(6.,48.) + .61*fbm(q*5.));
    float l=lat+.015*sin(12.*q.x+lat*4.)+.052*(storms-.5);
    float band=.60*noise(vec2(22.*l,0.))+.27*noise(vec2(117.*l,2.))+.13*noise(vec2(256.*l,0.));
    vec3 cloud=mix(vec3(.23,.22,.41),vec3(1.,.81,.85),band)*(.86+.32*storms);
    cloud+=vec3(.095,.10,.12)*sin(l*17.);
    float ringShade=smoothstep(.12,.15,lat)*(1.-smoothstep(.17,.19,lat));
    b=cloud*(.066+.99*sqrt(max(0.,dot(N,S))))*(1.-ringShade*.41);
    b+=vec3(.47,.46,.90)*pow(1.-z,3.)*(.26+max(dot(S,N),0.));
  }
  vec2 ring=q*vec2(1.,1./narrow);
  float r=length(ring);
  if(r>1.24&&r<2.41&&(q.y<0.||d>=1.)) {
    vec3 point=vec3(q,-ring.y*sqrt(1.-narrow*narrow));
    float t=max(0.,dot(-point,S));
    float shade=smoothstep(.972,1.054,length(point+S*t));
    float blur=smoothstep(.004,.029,fwidth(r));
    float bands=.51*noise(vec2(r*83.,0.))+.26*noise(vec2(r*197.,4.));
    float alpha=.18+mix(bands,.395,blur);
    alpha*=smoothstep(1.24,1.62,r)*(1.-smoothstep(2.23,2.41,r));
    alpha*=1.-.96*smoothstep(1.85,1.877,r)*(1.-smoothstep(1.934,1.95,r));
    alpha*=1.-.85*smoothstep(2.14,2.16,r)*(1.-smoothstep(2.175,2.18,r));
    b=mix(b,mix(vec3(.64,.67,.89),vec3(1.,.9,.74),smoothstep(1.46,2.2,r))*(.13+.87*shade),alpha);
  }
  return b;
}
vec3 local(vec3 n) {
  n.yz=turn(-angles.y)*n.yz;
  n.zx=turn(angles.x)*n.zx;
  return n;
}
vec3 moon(vec3 n) {
  vec3 u=local(n), s=local(light);
  vec2 mapUV=vec2(atan(u.x,u.z)/(2.*PI),asin(clamp(u.y,-1.,1.))/PI)+.5;
  float lod=clamp(log2(326./(frame.y*position.x*max(n.z,.15))),0.,3.);
  vec2 tex=textureLod(ground,mapUV,lod).rg;
  vec3 e=normalize(vec3(u.z,0.,-u.x)), north=cross(u,e);
  float cosLat=max(.10,length(u.xz));
  vec2 stepUV=1./vec2(textureSize(ground,0));
  vec2 du=vec2(stepUV.x,0.),dv=vec2(0.,stepUV.y);
  float dx=textureLod(ground,mapUV+du,lod).r-textureLod(ground,mapUV-du,lod).r;
  float dy=textureLod(ground,mapUV+dv,lod).r-textureLod(ground,mapUV-dv,lod).r;
  vec2 grain=vec2(noise(mapUV*2800.),noise(mapUV*5500.+7.))-.5;
  vec3 normal=normalize(u-5.6*(dx/cosLat*e+dy*north)-.15*(grain.x*e+grain.y*north));
  float localSun=dot(normal,s), daylight=dot(u,s);
  // Short-range height-field visibility along a tangent ray. At the limb
  // this omits curvature and sub-texel ridges; it isn't an eclipse solver.
  vec2 beam=vec2(dot(s,e),dot(s,north));
  vec2 delta=stepUV*beam*vec2(1./cosLat,1.);
  float visibility=1.;
  for(int i=1;i<=10;i++){
    float t=float(i); t*=.65+.22*t;
    float h=textureLod(ground,mapUV+t*delta,lod).r;
    visibility=min(visibility,smoothstep(-.015,.015,tex.r+.007+.089*t*daylight-h));
  }
  vec3 rock=mix(vec3(.14,.16,.23),vec3(.95,.94,.96),tex.g);
  rock+=vec3(.068,.047,.012)*grain.y;
  if(mode==1) return rock*(.83+.17*n.z);
  if(mode==2) {
    float h=tex.r;
    vec3 ramp=mix(vec3(.027,.074,.16),vec3(.16,.67,.71),smoothstep(.26,.54,h));
    ramp=mix(ramp,vec3(1.,.79,.45),smoothstep(.54,.718,h));
    float isoline=1.-smoothstep(.008,.078,abs(fract(h*13.)-.5));
    return ramp*(.67+.25*max(0.,localSun)+.08*n.z)+isoline*.19;
  }
  float flux=smoothstep(-.02,.014,daylight)*max(0.,localSun)*mix(.035,1.,visibility);
  vec3 direct=vec3(.94,.986,1.115)*pow(flux,.54);
  vec3 fill=vec3(.053,.065,.102)*(.6+.4*n.z)+vec3(.045,.043,.083)*max(0.,n.y);
  return rock*(direct+fill);
}
void main() {
  vec2 p=(gl_FragCoord.xy-.5*frame)/frame.y;
  vec2 q=(p-vec2(0.,position.y))/position.x;
  float d=dot(q,q);
  vec3 col;
  if(d<1.) col=moon(vec3(q,sqrt(1.-d)));
  else {
    col=sky(p);
    if(position.y < -1.) col=giant(p,col);
  }
  color=vec4(col,1.);
}`;

export function createRenderer(canvas,atlas) {
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,powerPreference:'low-power'});
  if (!gl) throw new Error('需要 WebGL 2 才能显示地形');
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,atlas.width,atlas.height,0,gl.RG,gl.UNSIGNED_BYTE,atlas.data);
  gl.generateMipmap(gl.TEXTURE_2D);
  const loc=name=>gl.getUniformLocation(program,name);
  return {
    draw(scene) {
      const {clientWidth:w,clientHeight:h}=canvas;
      if(!w || !h) return;
      const scale=Math.min(window.devicePixelRatio,1800/Math.max(w,h));
      const x=Math.round(w*scale), y=Math.round(h*scale);
      if(canvas.width!==x || canvas.height!==y){canvas.width=x; canvas.height=y;}
      const lens=camera(scene,x/y);
      gl.viewport(0,0,x,y);
      gl.uniform2f(loc('frame'),x,y);
      gl.uniform2f(loc('position'),lens.radius,lens.centerY);
      gl.uniform2f(loc('angles'),scene.yaw,scene.lat);
      gl.uniform3fv(loc('light'),lens.L);
      gl.uniform1i(loc('mode'),scene.mode);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return lens;
    },
    destroy() {
      gl.deleteTexture(texture); gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
