// On-demand WebGL2, orthographic projection. The giant and its rings are a
// background layer; angular sizes and positions are composed for each view.
import { mapWidth, mapHeight, makeSurface } from './surface.js';

const skyVertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2,gl_VertexID & 2);
  gl_Position = vec4(2.*p-1.,.999,1.);
}`;
const skyFragment = `#version 300 es
precision highp float;
uniform vec2 screen;
uniform vec4 host;
uniform float bank;
out vec4 color;
float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float dust(vec2 p){
  return .52*noise(p)+.26*noise(p*2.1+21.)+.14*noise(p*4.3+31.)+.08*noise(p*8.7);
}
float stars(vec2 p,float span,float chance){
  vec2 i=floor(p/span);
  float r=hash(i);
  if (r<chance) return 0.;
  vec2 d=mod(p,span)-span*(.27+.46*vec2(hash(i+17.),hash(i+91.)));
  float q=dot(d,d);
  return pow((r-chance)/(1.-chance),3.)*(.88*exp(-q*1.8)+.15*exp(-q*.19)+.04*exp(-q*.043))*(1.-smoothstep(.026,.068,q/(span*span)));
}
void main() {
  vec2 p=gl_FragCoord.xy, uv=p/screen;
  vec2 sky=p/screen.y;
  float cloud=dust(sky*vec2(3.6,9.)+vec2(4.5,10.));
  float haze=exp(-pow(abs(sky.y-.52+.28*sky.x+.34*(cloud-.5)),2.)*23.);
  vec3 col=mix(vec3(.017,.026,.058),vec3(.071,.068,.141),uv.x);
  col+=vec3(.27,.157,.31)*haze*cloud*cloud;
  col+=vec3(.04,.082,.13)*cloud*cloud;
  float specks=stars(p,11.,.775)*.58+stars(p+707.,35.,.85);
  col+=mix(vec3(.73,.82,1.),vec3(1.,.85,.58),hash(floor(p/11.)))*specks;
  vec2 d=(p-host.xy)/host.z;
  float c=cos(bank), s=sin(bank);
  d=mat2(c,-s,s,c)*d;
  float open=host.w;
  float radius=length(vec2(d.x,d.y*1.06));
  float ring=length(vec2(d.x,d.y/open));
  vec3 light=normalize(vec3(-.66,.75,.27));
  if(radius<1.){
    vec3 n=vec3(d.x,d.y*1.06,sqrt(max(0.,1.-radius*radius)));
    float latitude=n.y*sqrt(1.-open*open)-n.z*open;
    float l=atan(n.x,n.z);
    float twist=.022*(dust(vec2(l*4.,latitude*23.))-.5)+.003*noise(vec2(l*23.,latitude*60.));
    float v=latitude+twist;
    float stripes=.75*noise(vec2(1.,v*32.))+.25*noise(vec2(l*.7,v*109.));
    float cap=.5+.5*cos(v*16.5+.21*sin(v*39.));
    vec3 gas=mix(vec3(.29,.24,.53),vec3(.87,.8,.99),.56*cap+.44*stripes);
    gas+=vec3(.19,.13,.074)*smoothstep(.48,.93,stripes);
    float lambert=max(0.,dot(n,light));
    float eclipse=smoothstep(.035,.055,abs(latitude+.06));
    col=gas*(.13+.76*pow(lambert,.7))*(.62+.38*eclipse);
    col+=vec3(.15,.21,.38)*pow(1.-n.z,3.)*(.23+lambert);
  }
  if(ring>1.18 && ring<2.28 && (radius>=1. || d.y<0.)){
    float structure=.4*noise(vec2(ring*53.,12.))+.26*noise(vec2(ring*268.,21.))+.18*noise(vec2(ring*605.,4.));
    float gaps=smoothstep(.025,.039,abs(ring-1.79))*smoothstep(.004,.009,abs(ring-2.04));
    float opacity=smoothstep(1.18,1.41,ring)*(1.-smoothstep(2.13,2.28,ring))*gaps*(.28+structure);
    float shade=.24+.76*smoothstep(-.94,.34,-d.x*.58+d.y+.68);
    vec3 ice=mix(vec3(.55,.5,.83),vec3(.98,.84,.74),smoothstep(1.4,1.94,ring));
    col=mix(col,ice*shade,opacity);
  }
  col+=vec3(.23,.24,.41)*exp(-abs(radius-1.)*57.)*max(0.,-d.x*.5+d.y*.65);
  col+=(hash(p)-.5)*.013;
  color=vec4(col,1.);
}`;

const moonCommon=`
precision highp float;
uniform vec3 angles;
uniform sampler2D field;
const float pi=3.14159265359;
vec3 rotateBody(vec3 v){
  vec3 c=cos(angles),s=sin(angles);
  v.xz=mat2(c.x,s.x,-s.x,c.x)*v.xz;
  v.yz=mat2(c.y,s.y,-s.y,c.y)*v.yz;
  v.xy=mat2(c.z,s.z,-s.z,c.z)*v.xy;
  return v;
}
vec3 sphere(vec2 uv){
  float lon=(uv.x-.5)*2.*pi;
  float lat=(uv.y-.5)*pi;
  return vec3(sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat));
}`;
const moonVertex=`#version 300 es
`+moonCommon+`
uniform vec2 screen;
uniform vec3 framing;
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID%385,gl_VertexID/385)/vec2(384,192);
  vec3 n=sphere(uv);
  float raw=textureLod(field,uv,0.).r;
  float h=.042*(raw-.5)+.099*exp(-abs(n.y)*22.);
  vec3 pos=rotateBody(n*vec3(1.105,.9,1.)*(1.+h));
  gl_Position=vec4((framing.xy+pos.xy*framing.z)*2./screen-1.,-pos.z*.69,1.);
}`;

const moonFragment=`#version 300 es
`+moonCommon+`
in vec2 uv;
out vec4 color;
uniform vec3 lamp;
uniform float relief;
void main(){
  vec3 n=sphere(uv);
  float lon=(uv.x-.5)*2.*pi;
  vec3 east=vec3(cos(lon),0.,-sin(lon));
  vec3 north=normalize(cross(n,east));
  // Isotropic LOD from the projected surface, not the UV singularity at
  // the pole. Keep tangent-space height differences at a constant arc length.
  float lod=clamp(log2(244.46*max(length(dFdx(n)),length(dFdy(n)))),0.,3.);
  vec3 mat=textureLod(field,uv,lod).rgb;
  vec2 du=vec2(1./(1536.*max(.012,length(n.xz))),0.);
  vec2 dv=vec2(0.,1./768.);
  vec2 grad=vec2(textureLod(field,uv+du,lod).r-textureLod(field,uv-du,lod).r,
                 textureLod(field,uv+dv,lod).r-textureLod(field,uv-dv,lod).r);
  float lip=exp(-abs(n.y)*22.);
  float slope=1.85*sign(n.y)*lip;
  vec3 a=normalize(n/vec3(1.105,.9,1.));
  vec3 normal=normalize(rotateBody(a-grad.x*east*4.1+north*(slope-grad.y*4.1)));
  vec3 base=rotateBody(a);
  float light=max(0.,dot(normal,lamp))*smoothstep(-.21,.05,dot(base,lamp));
  float bounce=max(0.,dot(normal,normalize(vec3(.8,.26,.46))));
  vec3 stone=mix(vec3(.32,.265,.41),vec3(.964,.886,1.),mat.g);
  stone=mix(stone,vec3(.986,.86,.69),min(1.,mat.b*1.33));
  float depth=clamp(mat.r*.76+.24*lip,0.,1.);
  vec3 ramp=mix(vec3(.08,.19,.33),vec3(.29,.8,.78),smoothstep(.13,.59,depth));
  ramp=mix(ramp,vec3(1.,.66,.29),smoothstep(.57,.78,depth));
  vec3 col=stone*(vec3(.118,.116,.208)+vec3(.09,.091,.176)*bounce+vec3(1.15,1.12,1.14)*pow(light,.72));
  col=mix(col,ramp*(.58+.53*light),relief);
  col+=vec3(.088,.092,.156)*pow(1.-clamp(base.z,0.,1.),3.);
  color=vec4(col,1.);
}`;

export function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  if (!gl) throw Error('Argos I requires WebGL 2');
  const programs=[];
  function program(vertex,fragment) {
    const p=gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    programs.push(p);
    return p;
  }
  const sky=program(skyVertex,skyFragment), rock=program(moonVertex,moonFragment);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,mapWidth,mapHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,makeSurface());
  gl.generateMipmap(gl.TEXTURE_2D);
  const indices = new Uint32Array(384*192*6);
  for(let j=0;j<192;j++) for(let i=0;i<384;i++){
    const p=j*385+i;
    indices.set([p,p+1,p+385,p+385,p+1,p+386],(j*384+i)*6);
  }
  const cells=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,cells);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const rad = n=>n*Math.PI/180;
  function draw(view) {
    const {width:w,height:h}=canvas;
    const narrow=w/h<.92;
    const scale = narrow? Math.min(w*.91,h*.58) : Math.min(w*.82,h);
    const [x,y,r]=narrow ? view.small : view.moon;
    const [u,v,s,opening,bank] = narrow && view.index===7 ? [.92,.245,.163,.43,-27] : view.host;
    gl.viewport(0,0,w,h);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(sky);
    gl.uniform2f(gl.getUniformLocation(sky,'screen'),w,h);
    gl.uniform4f(gl.getUniformLocation(sky,'host'),w*u,h*(1-v),scale*s,opening);
    gl.uniform1f(gl.getUniformLocation(sky,'bank'),rad(bank));
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.useProgram(rock);
    gl.uniform2f(gl.getUniformLocation(rock,'screen'),w,h);
    gl.uniform3f(gl.getUniformLocation(rock,'framing'),w*x,h*(1-y),scale*r*view.zoom);
    gl.uniform3f(gl.getUniformLocation(rock,'angles'),rad(view.lon),rad(view.lat),rad(view.roll));
    const phase=rad(view.phase);
    gl.uniform3f(gl.getUniformLocation(rock,'lamp'),-.81*Math.sin(phase),.58643*Math.sin(phase),Math.cos(phase));
    gl.uniform1f(gl.getUniformLocation(rock,'relief'),view.relief?1:0);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Argos I render failed');
  }
  return {draw,dispose(){
    gl.deleteTexture(tex);gl.deleteBuffer(cells);
    programs.forEach(p=>gl.deleteProgram(p));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }};
}
