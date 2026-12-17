import { basis, angles } from './model.mjs';
import { makeTerrain } from './terrain.mjs';

const vertex=`#version 300 es
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 light;
uniform vec3 frame;
uniform int mode;
uniform mat3 orient;
uniform sampler2D terrain;
out vec4 paint;
const float pi=3.14159265359;
float rand(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 a=floor(p),d=fract(p); d=d*d*(3.-2.*d);
  return mix(mix(rand(a),rand(a+vec2(1,0)),d.x),mix(rand(a+vec2(0,1)),rand(a+1.),d.x),d.y);
}
float veil(vec2 p) {
  float f=0.,w=.52;
  for(int i=0;i<6;i++){
    f+=w*noise(p); p=mat2(1.7,1.09,-1.09,1.7)*p+12.7; w*=.5;
  }
  return f;
}
vec2 samplePos(vec3 n){
  return vec2(.5+atan(n.x,n.z)/(2.*pi),.5+asin(clamp(n.y,-1.,1.))/pi);
}
vec3 dust(vec2 q){
  vec2 cell=floor(q),u=fract(q)-.5;
  float s=rand(cell);
  u+=(vec2(rand(cell+.6),rand(cell+1.3))-.5)*.72;
  float k=dot(u,u);
  float b=exp(-k*110.)*.05+exp(-k*1700.)*.91;
  return mix(vec3(.55,.75,1),vec3(1.,.73,.53),rand(cell+.35))*b*smoothstep(.82,.996,s);
}
vec3 space(vec2 p){
  float m=veil(p*2.2);
  float glow=exp(-pow(abs((p.y+p.x*.43-.16)*1.75),2.));
  vec3 sky=vec3(.018,.031,.055)+vec3(.10,.16,.23)*m*m*glow;
  sky+=dust(p*21.)*.82+dust(p*43.+.18)*.56;
  // Carina c, a deliberately non-metric backdrop, not another selectable target.
  vec2 h=(p-vec2(-.91,.33))/.405;
  float r=length(h);
  if(r<1.) {
    vec3 n=vec3(h,sqrt(max(0.,1.-r*r)));
    vec2 u=vec2(n.x+.4*n.y,n.y-.4*n.x);
    float value=veil(u*3.+.55*veil(u*7.));
    float lines=veil(vec2(u.x*3.,u.y*16.)+value*3.);
    vec3 rgb=mix(vec3(.43,.15,.095),vec3(1.,.63,.37),smoothstep(.25,.79,lines*.6+value*.6));
    float sun=dot(n,normalize(vec3(.96,-.13,.35)));
    sky=vec3(.048,.032,.044)+rgb*pow(max(sun,0.),.6)*.83;
    sky+=vec3(.72,.37,.23)*pow(1.-n.z,3.)*(.16+.58*max(sun,0.));
  } else sky+=vec3(.54,.21,.1)*exp(-21.*(r-1.))*(.15+.46*max(0.,h.x/r));
  return sky;
}
vec3 relief(float h){
  vec3 cold=mix(vec3(.047,.13,.25),vec3(.06,.51,.60),smoothstep(-.031,-.008,h));
  vec3 base=mix(cold,vec3(.6,.78,.73),smoothstep(-.009,.002,h));
  vec3 warm=mix(base,vec3(1.,.66,.27),smoothstep(.001,.009,h));
  return mix(warm,vec3(.84,.28,.17),smoothstep(.009,.018,h));
}
void main(){
  float scale=min(size.x,size.y)*.5;
  vec2 p=(gl_FragCoord.xy-.5*size)/scale;
  vec2 q=(p-frame.xy)/frame.z;
  float rr=dot(q,q);
  if(rr>=1.){ paint=vec4(space(p),1.);return; }
  vec3 eye=vec3(q,sqrt(1.-rr));
  vec3 n=orient*eye, l=orient*light;
  vec4 data=textureLod(terrain,samplePos(n),0.);
  vec3 east=normalize(vec3(n.z,0.,-n.x)+vec3(.000001,0.,0.));
  vec3 north=cross(n,east);
  vec2 slope=(data.ba*255.-128.)/95.;
  vec3 normal=normalize(n-1.28*(east*slope.x+north*slope.y));
  float altitude=data.r*.10-.05;
  float cosSun=dot(l,n), incidence=dot(l,normal);
  // Ray samples are measured in reference-body radii, not kilometres.
  // For a rising ray the spherical center recedes; never assume a flat world.
  float sunlight=smoothstep(-.012,.015,incidence);
  if(cosSun<.55 && sunlight>.001) {
    float distance=.0036;
    for(int i=0;i<15;i++){
      vec3 pt=n*(1.+altitude)+distance*l;
      float radial=length(pt);
      float obstruction=textureLod(terrain,samplePos(pt/radial),0.).r*.10+.95;
      sunlight=min(sunlight,smoothstep(-.0004,.0002,radial-obstruction));
      if(sunlight<.001||radial>1.05)break;
      distance*=1.37;
    }
  }
  float direct=sunlight*pow(max(incidence,0.),.56);
  float occ=.79+.21*smoothstep(-.027,.004,altitude);
  float rho=.47+data.g*.91;
  vec3 scatter=vec3(.078,.098,.146)*(.24+.76*max(.0,cosSun+.72));
  vec3 fill=vec3(.25,.092,.047)*pow(max(0.,dot(normal,orient*normalize(vec3(-1.,.28,.02)))),1.8);
  vec3 rock=mix(vec3(.75,.62,.52),vec3(.99,.96,.92),smoothstep(.22,.94,data.g));
  vec3 color=rho*occ*(rock*vec3(.96,.98,1.03)*direct+scatter+fill);
  color=color/(1.+.30*color);
  if(mode==1){
    color=relief(altitude)*(.62+.41*pow(max(.0,dot(normal,l)),.63));
    float contour=abs(fract(altitude*220.+.5)-.5);
    color*=.82+.18*smoothstep(.0,.065,contour);
  }
  if(mode==2){
    vec3 shadow=vec3(.025,.067,.11)+vec3(.14,.23,.32)*(altitude+.046)*6.;
    color=mix(shadow,vec3(1.,.47,.12)*(.54+.43*direct),sunlight);
    color*=rho;
  }
  float limb=pow(1.-eye.z,4.)*(.11+.36*max(0.,cosSun));
  color+=limb*vec3(.35,.64,.91);
  color+=(rand(gl_FragCoord.xy)-.5)*(.012+.037*direct);
  paint=vec4(color,1.);
}`;

let textureData;
export function camera(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if (!gl) throw Error('此设备不支持 WebGL 2，无法打开 Keel I 观测。');
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  textureData??=makeTerrain();
  const {pixels,width,height}=textureData;
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const uniform=name=>gl.getUniformLocation(program,name);
  const loc=Object.fromEntries(['light','frame','size','orient','mode'].map(name=>[name,uniform(name)]));
  return {
    render(view) {
      const rect=canvas.getBoundingClientRect();
      const px=Math.min(devicePixelRatio || 1,1.6,1600/Math.max(1,rect.width),1100/Math.max(1,rect.height));
      const w=Math.max(1,Math.round(rect.width*px)),h=Math.max(1,Math.round(rect.height*px));
      if (canvas.width!==w ||canvas.height!==h) { canvas.width=w;canvas.height=h; }
      gl.viewport(0,0,w,h);
      gl.uniform2f(loc.size,w,h);
      gl.uniform3fv(loc.light,angles(view));
      gl.uniform3f(loc.frame,view.dx,view.dy,view.zoom);
      gl.uniformMatrix3fv(loc.orient,false,basis(view.lon,view.lat));
      gl.uniform1i(loc.mode,view.mode);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose(){ gl.deleteTexture(tex);gl.deleteProgram(program); }
  };
}
