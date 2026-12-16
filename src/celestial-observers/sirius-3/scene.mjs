const vertex = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(2.*p-1.,0.,1.); }`;
const fragment = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 resolution;
uniform vec4 camera; // azimuth, latitude, distance, focal length
uniform vec3 composition; // cross-frame shift, vertical shift, cloud longitude
const vec3 light = vec3(-0.675,0.356,0.646);
const float PI = 3.14159265;
const float TAU = 6.28318530;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 x){vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 x){return .59*noise(x)+.27*noise(x*2.03+7.)+.14*noise(x*4.07-6.);}
float sphere(vec3 ro,vec3 rd,float r){float b=dot(ro,rd);
  float c=dot(ro,ro)-r*r, d=b*b-c; if(d<0.)return -1.;
  float near=-b-sqrt(d),far=-b+sqrt(d); return near>0.?near:(far>0.?far:-1.);}
float sat(float x){return clamp(x,0.,1.);}
vec3 starfield(vec3 d){
  float ang=atan(d.z,d.x), lat=asin(d.y);
  vec2 s=vec2(ang,lat), g=vec2(s.x*172.,s.y*173.);
  vec2 ip=floor(g);float n=h(ip);
  vec2 off=vec2(h(ip+13.),h(ip-36.))*.48+.26;
  float point=length(fract(g)-off);
  float halo=exp(-point*point*65.)*step(.964,n);
  float core=exp(-point*point*600.)*step(.79,n);
  float dust=exp(-8.*abs(lat+.21*sin(ang*2.+.2)))*fb(g*.032);
  return vec3(.012,.020,.043)+dust*vec3(.012,.022,.042)
    +halo*.12*vec3(.46,.62,.98)+core*pow(n,13.)*.57*mix(vec3(.51,.73,1.),vec3(1.,.91,.79),h(ip+8.));
}
vec3 cloudColor(vec3 n){
  float latitude=asin(n.y), lon=atan(n.z,n.x)+composition.z;
  vec2 p=vec2(cos(lon),sin(lon));
  float w=fb(p*4.+latitude*vec2(3.2,1.2)), eddy=fb(p*9.-latitude*vec2(2.8,12.));
  float flow=latitude*37.+.95*sin(3.*lon-7.*latitude)+1.14*w;
  float shear=latitude*96.+2.3*w+1.6*eddy;
  float bands=sin(flow)*.25+sin(flow*.41+2.)*.26+sin(shear)*.055+.47;
  float wisps=fb(vec2(p.x*4.+p.y*3.,latitude*190.+5.*eddy));
  float polar=smoothstep(.93,1.44,abs(latitude));
  vec3 deep=vec3(.055,.186,.341), pale=vec3(.62,.82,.91);
  vec3 c=mix(deep,pale,smoothstep(.21,.75,bands+.13*wisps));
  float oval=length(vec2(atan(sin(lon-.45),cos(lon-.45))*3.2,(latitude+.27)*8.));
  float vortex=exp(-4.9*oval*oval)*.45 + exp(-95.*pow(oval-.46,2.))*.15;
  c=mix(c,vec3(.68,.82,.89),vortex);
  return mix(c,vec3(.21,.35,.57)+.17*wisps,polar*.55);
}
vec4 ringAt(vec3 pos, vec3 rd){
  float r=length(pos.xz);
  float a=atan(pos.z,pos.x);
  float envelope=smoothstep(1.29,1.41,r)*(1.-smoothstep(2.37,2.47,r));
  float gap1=1.-.92*exp(-pow((r-1.83)/.029,2.));
  float gap2=1.-.8*exp(-pow((r-2.29)/.013,2.));
  float gap3=1.-.64*exp(-pow((r-1.49)/.018,2.));
  float pix=fwidth(r);
  float band=.47+.14*sin(r*83.)*(1.-smoothstep(.75,1.8,pix*83.))
    +.09*sin(r*169.)*(1.-smoothstep(.75,1.8,pix*169.))
    +.09*sin(r*401.)*(1.-smoothstep(.75,1.8,pix*401.))
    +.13*noise(vec2(r*42.,a*5.1));
  float density=envelope*gap1*gap2*gap3*(.75*band+.22);
  float tau=density*1.04/(max(abs(rd.y),.045)+.15);
  float shadow=sphere(pos+light*.01,light,1.);
  float phase=.24+.72*pow(sat(dot(rd,light)*.5+.5),2.3);
  vec3 hue=mix(vec3(.27,.43,.62),vec3(.84,.87,.86),sat(band+.22));
  float direct=(shadow<0.)?1.:.11;
  return vec4(hue*(.15+phase*direct)*(1.13+.48*band),1.-exp(-tau));
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*resolution)/resolution.y;
  float a=camera.x, b=camera.y;
  vec3 eye=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b))*camera.z;
  vec3 forward=normalize(-eye), side=normalize(cross(forward,vec3(0.,1.,0.)));
  vec3 up=normalize(cross(side,forward));
  vec3 rd=normalize(forward*camera.w+side*(uv.x+composition.x)+up*(uv.y+composition.y));
  vec3 c=starfield(rd);
  float t=sphere(eye,rd,1.);
  float rt=abs(rd.y)<1e-5?-1.:-eye.y/rd.y;
  vec4 ring=vec4(0.); if(rt>0.)ring=ringAt(eye+rd*rt,rd);
  if(t<0.){
    c=mix(c,ring.rgb,ring.a);
    float near=max(0.,-dot(eye,rd));
    vec3 p=eye+rd*near;
    float limb=length(p)-1.;
    if(limb>=0.)c+=vec3(.13,.37,.69)*exp(-limb*115.)*(.065+.56*sat(dot(normalize(p),light)));
  } else {
    vec3 p=eye+rd*t, n=normalize(p);
    float sun=sat(dot(n,light)), day=smoothstep(-.12,.18,dot(n,light));
    float limb=pow(1.-sat(dot(n,-rd)),2.7);
    c=cloudColor(n)*(.055+sun*.92)+vec3(.085,.23,.43)*limb*(.28+.85*day);
    if(abs(light.y)>.001){
      float block=-p.y/light.y;
      if(block>0.){
        float rr=length((p+light*block).xz);
        float wedge=smoothstep(1.29,1.42,rr)*(1.-smoothstep(2.33,2.46,rr));
        wedge*=1.-.7*exp(-pow((rr-1.83)/.026,2.));
        c*=1.-wedge*.45*day;
      }
    }
    if(rt>0.&&rt<t)c=mix(c,ring.rgb,ring.a);
  }
  float vignette=1.-.33*sat(dot(uv,uv)*.82);
  c=pow(max(c*vignette,0.),vec3(.83));
  color=vec4(clamp(c,0.,1.),1.);
}`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha:false, antialias:false, preserveDrawingBuffer:true });
  if (!gl) throw new Error('此设备未提供 WebGL 2');
  const compiled = [];
  let program, vao;
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      compiled.push(shader);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    }
    program=gl.createProgram();
    for(const shader of compiled) gl.attachShader(program,shader);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    vao=gl.createVertexArray();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
  } catch (error) {
    if (vao) gl.deleteVertexArray(vao);
    if (program) gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of compiled) gl.deleteShader(shader);
  }
  const loc = Object.fromEntries(['resolution','camera','composition'].map(x=>[x,gl.getUniformLocation(program,x)]));
  let dead=false;
  return {
    draw({yaw, pitch, distance, focal, dx=0, dy=0, phase=.26}) {
      if(dead||gl.isContextLost()) return false;
      const bounds=canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return false;
      const scale=Math.min(window.devicePixelRatio||1, 880/bounds.width, 470/bounds.height);
      const w=Math.max(1,Math.round(bounds.width*scale)), h=Math.max(1,Math.round(bounds.height*scale));
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.viewport(0,0,w,h);
      gl.uniform2f(loc.resolution,w,h);
      gl.uniform4f(loc.camera,yaw,pitch,distance,focal);
      gl.uniform3f(loc.composition,dx,dy,phase);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return gl.getError()===gl.NO_ERROR;
    },
    destroy(){
      if(dead) return;
      dead=true;
      gl.bindVertexArray(null);
      gl.useProgram(null);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
