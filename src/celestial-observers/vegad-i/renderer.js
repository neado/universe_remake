// A single demand-rendered WebGL2 pass. No engine hooks or RAF loop.
const vertex = `#version 300 es
void main() {
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D terrain;
uniform vec2 res, pole;
uniform vec3 lens, giant, light;
uniform float shift;
out vec4 frag;
const float PI=3.14159265359;
float hash(vec2 a) {
  vec3 p=fract(vec3(a.xyx)*vec3(.1071,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
  vec2 f=fract(p); f=f*f*(3.-2.*f);
  vec2 a=floor(p);
  return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
vec2 rot(vec2 p,float a){ return mat2(cos(a),sin(a),-sin(a),cos(a))*p; }
vec3 stars(vec2 p, float scale) {
  vec2 cell=floor(p/scale);
  float seed=hash(cell+12.4);
  vec2 f=(fract(p/scale)-.15-.7*vec2(hash(cell),hash(cell+9.33)))*scale;
  float d=dot(f,f);
  float lum=pow(seed,6.);
  float spec=exp(-d/(.28+lum*.95))+.055*exp(-d/16.);
  if(seed>.998)spec+=.29*(exp(-dot(f*f,vec2(.018,1.8)))+exp(-dot(f*f,vec2(1.8,.018))));
  return mix(vec3(.55,.8,1.),vec3(1.,.88,.69),hash(cell+18.1))*lum*spec;
}
vec3 sky(vec2 pixel){
  vec2 p=pixel/res.y; p.x+=shift;
  float clouds=noise(p*4.)*.52+noise(p*15.)*.24+noise(p*50.)*.16+noise(p*152.)*.08;
  float d=(p.y-.61+.26*sin(p.x*2.25)+clouds*.14);
  vec3 c=vec3(.012,.023,.052)+vec3(.053,.118,.17)*clouds*clouds*(.6+1.32*exp(-d*d*28.));
  vec2 f=p*res.y;
  c+=stars(f,23.) + .42*stars(f.yx+100.,12.);
  return c;
}
vec3 ringed(vec2 p,vec3 skyColor){
  vec2 q=rot(p,.32);
  float r=length(q);
  vec3 c=skyColor +vec3(.115,.086,.063)*exp(-2.25*r*r);
  vec2 uv=vec2(q.x,q.y/.23);
  float dr=length(uv);
  vec3 sun=vec3(rot(light.xy,.32),light.z);
  if(r<1.) {
    vec3 n=vec3(q,sqrt(1.-r*r));
    float y=n.y*.974+n.z*.23;
    float lat=y+.017*noise(n.xy*8.)+.009*noise(n.xy*28.);
    float belt=.40*noise(vec2(lat*15.,.2))+.26*noise(vec2(lat*44.,.6))+.16*noise(vec2(lat*105.,.4));
    vec3 cloud=mix(vec3(.41,.30,.22),vec3(1.26,1.105,.83),belt+.22);
    float lambert=max(0.,dot(n,sun));
    c=cloud*(.075+.88*pow(lambert,.63)) + vec3(.07,.13,.21)*(1.-n.z)*.38;
    c+=vec3(.85,.74,.55)*pow(1.-n.z,4.)*max(.09,dot(n,sun));
  }
  if(dr>1.245 && dr<2.39 && (r>1.||q.y<0.)) {
    float a = .48+.24*sin(dr*162.)+.20*noise(vec2(dr*47.,.5))+.12*sin(dr*506.);
    a*=.27+.73*smoothstep(1.3,1.61,dr);
    a*=1.-.86*smoothstep(2.0,2.025,dr)*(1.-smoothstep(2.09,2.10,dr));
    a*=1.-smoothstep(2.28,2.39,dr);
    vec3 l=vec3(q.x,q.y,-uv.y*.973);
    float inShadow=step(0.,-dot(l,sun))*(1.-smoothstep(.91,1.,length(cross(l,sun))));
    c=mix(c,vec3(1.,.87,.69)*(.32+.58*abs(sun.z))*(1.-.87*inShadow),a);
  }
  return c;
}
float elevation(vec2 uv) {
  return dot(textureLod(terrain,uv,0.).rg,vec2(256.,1.))*(48./257.);
}
vec3 moon(vec3 view,vec2 pixel){
  // Convert camera normal to body-fixed longitude/latitude; latitude increases upward.
  vec2 yz=rot(view.yz,-pole.y);
  float lng=atan(view.x,yz.y), lat=asin(clamp(yz.x,-1.,1.));
  vec2 uv=vec2(.5)+vec2((lng+pole.x)*.5,lat)/PI;
  vec2 dx=vec2(1./2048.,0.), dy=vec2(0.,1./1024.);
  float h=elevation(uv);
  float east=(elevation(uv+dx)-elevation(uv-dx))*.5/max(.32,cos(lat));
  float north=(elevation(uv+dy)-elevation(uv-dy))*.5;
  vec3 right=vec3(cos(lng),rot(vec2(0.,-sin(lng)),pole.y));
  vec3 up=cross(view,right);
  vec3 n=normalize(view-(east*right+north*up)*1.17);
  vec2 albedo=textureLod(terrain,uv,0.).ba;
  vec3 tint=mix(vec3(.52,.52,.565),vec3(1.,.929,.813),smoothstep(.16,.88,albedo.y));
  float grit=hash(floor(pixel))-.5;
  float micro=noise(uv*vec2(7919.,3929.))-.5;
  n=normalize(n+.095*micro*right-.045*grit*up);
  tint*=(.55+.86*albedo.x+.083*grit+.092*micro);
  float s=dot(view,light);
  float diff=max(0.,dot(n,light));
  // Test a sparse, local height horizon for cast shadows. The far side is never self-lit.
  float shadow=1.;
  if (s>-.02 && s<.85){
    vec2 dir=vec2(dot(right,light),dot(up,light));
    vec2 duv=(dx*dir.x/max(.32,cos(lat))+dy*dir.y);
    float ray=1.45;
    for(int k=0;k<11;k++){
      float excess=elevation(uv+duv*ray)-h-ray*s-.0015*ray*ray;
      shadow=min(shadow,1.-smoothstep(.04,.19+.008*ray,excess));
      ray*=1.47;
    }
  }
  float lambert=pow(diff,.72)*smoothstep(-.025,.045,s)*shadow;
  float scatter=.68+.23/(.3+view.z+diff);
  vec3 dark=vec3(.07,.10,.15)*(.54+.40*abs(n.y)+.38*(1.-view.z));
  return tint*(dark+lambert*scatter)+vec3(.035,.04,.046)*pow(1.-view.z,4.);
}
void main() {
  vec2 pixel=gl_FragCoord.xy;
  vec2 v=(pixel-lens.xy)/lens.z;
  float d=length(v);
  vec3 color=vec3(0.);
  if (d>1.-1.5/lens.z) {
    color=sky(pixel);
    vec2 gp=(pixel-giant.xy)/giant.z;
    if(dot(gp,gp)<7.)color=ringed(gp,color);
  }
  if (d<1.) {
    vec3 n=vec3(v,sqrt(max(0.,1.-d*d)));
    color=mix(color,moon(n,pixel),smoothstep(0.,1.3,(1.-d)*lens.z));
  }
  frag=vec4(color,1.);
}`;

export function makeRenderer(canvas, map) {
  const gl = canvas.getContext('webgl2',{ alpha:false, antialias:false, depth:false, stencil:false });
  if (!gl) throw new Error('此观测需要 WebGL 2。请启用硬件加速或返回轨道。');
  const program = gl.createProgram();
  for(const [type, code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,map.width,map.height,0,gl.RGBA,gl.UNSIGNED_BYTE,map.pixels);
  const uniforms=Object.fromEntries(['res','lens','giant','light','pole','shift'].map(k=>[k,gl.getUniformLocation(program,k)]));
  return {
    render({ lon, lat, zoom, phase, roll }) {
      const dec=Math.PI/180, angle=phase*dec;
      const rect=canvas.getBoundingClientRect();
      const ratio=Math.min(devicePixelRatio,1.5,1920/Math.max(rect.width,rect.height));
      const w=Math.max(1,Math.round(rect.width*ratio)), h=Math.max(1,Math.round(rect.height*ratio));
      if(canvas.width!==w || canvas.height!==h){ canvas.width=w; canvas.height=h; }
      const portrait = rect.width<760 || w/h<1.08;
      const r=Math.min(w*(portrait?.36:.29),h*(portrait?.214:.34));
      gl.viewport(0,0,w,h);
      gl.uniform2f(uniforms.res,w,h);
      gl.uniform2f(uniforms.pole,lon*dec,lat*dec);
      gl.uniform1f(uniforms.shift,(lon+lat*.2)*.002);
      gl.uniform3f(uniforms.lens,w*(portrait?.56:.64),h*(portrait?.555:.55),r*zoom);
      gl.uniform3f(uniforms.giant,w*(portrait?.18:.25),h*(portrait?.766:.756),r*.25);
      gl.uniform3f(uniforms.light,-Math.sin(angle)*Math.cos(roll),Math.sin(angle)*Math.sin(roll),Math.cos(angle));
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
