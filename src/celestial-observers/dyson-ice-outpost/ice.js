// One orthographic pass. This paints fictional cloud tops, not a surface or a temperature map.
const fragment = `#version 300 es
precision highp float;
precision highp sampler3D;
out vec4 pixel;
uniform vec3 right, up, eye;
uniform vec2 frame, origin;
uniform float radius;
uniform sampler3D grain;
const vec3 sun = vec3(-0.824742, 0.361461, 0.434923);
const vec3 aqua = vec3(0.41,0.94,1.0);
const vec3 gold = vec3(1.0,0.79,0.53);


float sat(float a) { return clamp(a,0.,1.); }
float bell(float d) { return exp(-d*d); }
float noise(vec3 p) { return textureLod(grain,p/64.,0.).r; }
float fBm(vec3 p) {
  float a = .52, f = 0.;
  for (int i=0;i<6;++i) {
    f += a * noise(p);
    p = p.yzx*2.07 + vec3(7.17,15.01,3.1);
    a *= .51;
  }
  return f;
}
vec3 hash(vec2 p) {
  vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
}
vec3 stars(vec2 uv,float scale,float density) {
  vec2 tile=uv*scale;
  vec3 h=hash(floor(tile));
  if (h.z>density) return vec3(0.);
  vec2 d=fract(tile)-.17-.66*h.xy;
  float r=length(d)*25.;
  float power=pow(1.-h.z/density,7.);
  vec3 tint=mix(vec3(.52,.72,1.),vec3(1.,.84,.65),h.y);
  float spikes=exp(-abs(d.y)*480.-abs(d.x)*9.) + exp(-abs(d.y)*14.-abs(d.x)*480.);
  return tint*(bell(r/(.8+power))*(.32+power)+power*(.19*bell(r*.25)+.57*spikes));
}
vec3 sky(vec3 ray) {
  vec2 uv=gl_FragCoord.xy/frame.y+eye.xy*1.73;
  vec3 p=ray*3.7;
  float f=fBm(p+11.);
  float filament=fBm(p*4.+f*2.);
  float dust=sat((f-.34)*3.)*sat(2.4*filament-.65);
  vec3 c=vec3(.008,.018,.049)+dust*mix(vec3(.08,.22,.36),vec3(.27,.12,.25),sat(ray.y+.36));
  c+=stars(uv,41.,.19)+stars(uv*.93+10.,22.,.065);
  c+=stars(uv+6.3,82.,.28)*.45;
  return c;
}

// The same radial opacity function casts the rings' shadows onto the dayside.
float interval(float x,float lo,float hi,float w) {
  return smoothstep(lo-w,lo+w,x)*(1.-smoothstep(hi-w,hi+w,x));
}
float rings(float r) {
  if(r<1.15 || r>2.1) return 0.;
  float body = .17*interval(r,1.17,1.334,.02)
              +.41*interval(r,1.347,1.468,.004)
              +.72*interval(r,1.478,1.716,.004)
              +.38*interval(r,1.746,1.892,.006)
              +.21*interval(r,1.895,1.975,.009);
  body *= (1.-.79*interval(r,1.605,1.618,.002))*(1.-.81*interval(r,1.827,1.83,.002));
  float grains = .42*noise(vec3(8.,r*86.,2.)) + .30*noise(vec3(r*314.,1.,0.)) + .28*noise(vec3(2.,2.,r*669.));
  return sat(body*(.36+1.1*grains) + .47*bell((r-1.381)*440.) + .72*bell((r-1.713)*360.)
    +.75*bell((r-1.95)*540.)+.51*bell((r-2.034)*532.)+.32*bell((r-2.048)*703.));
}
vec3 belt(vec3 c,vec3 p) {
  float r=length(p);
  float day=smoothstep(.972,1.025,length(p-sun*min(dot(sun,p),0.)));
  float opacity=rings(r);
  float bright=1.-.34*abs(eye.y);
  float glint=pow(sat(dot(normalize(p),normalize(sun-eye))),6.);
  float dust=.085*bell((r-1.59)*3.6);
  vec3 tint=mix(vec3(.60,.91,1.),vec3(1.0,.73,.52),.7*bell((r-1.732)*11.)+.6*bell((r-1.35)*15.));
  float fleck=noise(p*370.)-.5;
  vec3 lit=tint*(1.11+glint*.72+fleck*.24)*bright;
  vec3 dark=vec3(.026,.058,.14)*(.61+opacity);
  c=mix(c,mix(dark,lit,day),sat((opacity+dust)*(.94+.34*bright)));
  return c+vec3(.32,.81,.98)*bell((r-1.494)*62.)*.13*day;
}

// Rotate the advected latitude field about a local storm axis.
vec3 vortex(vec3 p, vec3 a, float scale) {
  float angle=4.4*bell(length(p-a)*scale);
  float cs=cos(angle);
  return p*cs + cross(a,p)*sin(angle) + a*dot(a,p)*(1.-cs);
}
vec3 atmosphere(vec3 p,float z) {
  float mu=dot(p,sun);
  float day=smoothstep(-.19,.38,mu);
  vec3 v=vortex(p,normalize(vec3(-.46,.28,.83)),5.7);
  v=vortex(v,normalize(vec3(.54,-.32,-.77)),6.7);
  vec3 w=v*vec3(4.,18.,4.);
  float fold=fBm(v*4.7);
  float eddy=fBm(w+fold*2.9);
  float lat=v.y+.099*(fold-.5)+.053*(eddy-.5);
  float cloud=fBm(vec3(v.x*17.,lat*109.,v.z*17.)+eddy*5.);
  lat+=(cloud-.5)*.016;
  float weave=noise(vec3(lat*129.,1.,1.))+.34*noise(vec3(lat*423.,1.,1.));
  float bands=.46+.142*sin(lat*32.)+.131*cos(lat*59.+1.)+.37*(weave-.7)+.66*(cloud-.5);
  float ice=smoothstep(.66,.905,abs(lat)+.08*(eddy-.5));
  vec3 tint=mix(vec3(.067,.186,.43),vec3(.31,.785,.89),smoothstep(.12,.64,bands));
  tint=mix(tint,vec3(.84,.944,.983),smoothstep(.55,.91,bands));
  tint=mix(tint,vec3(.798,.906,1.)*(.95+(.5*(cloud-.5))),ice);
  float wisps=smoothstep(.56,.83,cloud+(.5-eddy)*.12);
  tint+=wisps*.29+(.5-weave)*.035;
  float eclipse=0.;
  if(p.y<0.) eclipse=rings(length(p-sun*(p.y/sun.y)));
  float direct=day*(.24+.95*sqrt(max(mu,0.)))*(1.-.78*eclipse);
  vec3 c=tint*(vec3(.035,.077,.17)+direct*mix(gold,vec3(1.),smoothstep(0.,.46,mu)));
  c+=vec3(.046,.14,.28)*day*(1.-z);
  float scattering=pow(1.-z,2.);
  c=mix(c,vec3(.35,.73,1.)*mix(.37,1.32,day),.62*scattering);
  c+=aqua*(.3+.78*day)*exp(-z*8.5);
  c+=gold*bell(mu*10.)*.18*day;
  return c;
}

// Draped emissions follow a tilted magnetic oval. This is a stylised shell,
// not a spectral inversion. Its projected edge rises above the main limb.
vec3 curtain(vec3 n) {
  vec3 axis=normalize(vec3(.13,1.,-.09));
  float m=abs(dot(n,axis));
  if(m<.54) return vec3(0.);
  vec3 meridian=normalize(n-axis*dot(n,axis)+.00001);
  float a=atan(meridian.x,meridian.z);
  float twist=.026*sin(a*7.)+.022*sin(a*3.+1.)+.043*(fBm(meridian*6.)-.5);
  float lat=m-.811-twist;
  float rays=noise(meridian*243.)*.53+noise(meridian*77.)*.37+noise(meridian*34.)*.42;
  vec3 c=vec3(.08,1.,.79)*(.67*bell(lat*181.)+.35*bell(lat*52.));
  c+=vec3(.13,.86,1.)*(.62*bell((lat-.021)*35.)+.54*bell((lat+.052)*134.));
  c+=vec3(.43,.25,1.)*.73*bell((lat-.061)*23.);
  c+=vec3(.13,.34,.74)*.32*bell(lat*8.);
  float ripple=.56+.46*noise(meridian*14.);
  return c*rays*ripple*(1.-smoothstep(-.4,.37,dot(n,sun))*.93);
}
void main() {
  vec2 q=(gl_FragCoord.xy-origin)/radius;
  vec3 point=right*q.x+up*q.y;
  vec3 ray=normalize(point*.27-eye);
  float d=length(q);
  float z=sqrt(max(0.,1.-d*d));
  vec3 c;
  if(d<=1.) {
    c=atmosphere(point+eye*z,z);
  } else {
    c=sky(ray);
    float rim=1.+dot(point/d,sun);
    c+=vec3(.20,.54,1.)*(.20*exp((1.-d)*11.)+.74*exp((1.-d)*105.))*(.3+rim*.64);
    c+=gold*exp((1.-d)*24.)*.084*rim*rim;
  }
  if(d<1.037) {
    vec3 shell=(point+eye*sqrt(1.037*1.037-d*d))/1.037;
    c+=curtain(shell)*(1.-smoothstep(1.008,1.037,d));
  }
  float t=-point.y/eye.y;
  if(d>1. || t>z) c=belt(c,point+eye*t);
  // Gentle shoulder to preserve the texture of sunlit ice.
  vec3 shoulder=max(c-.8,vec3(0.));
  c=min(c,vec3(.8))+.2*(1.-exp(-5.*shoulder));
  c+=.009*(hash(gl_FragCoord.xy).x-.5);
  pixel=vec4(max(c,vec3(0.)),1.);
}`;

// A deterministic, repeatable, trilinear value-noise table, not a downloaded sky map.
function makeVolume(gl) {
  const data = new Uint8Array(64**3);
  let seed = 991296;
  for(let i=0;i<data.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const volume=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D,volume);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,data);
  return volume;
}

export function createIce(canvas) {
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false});
  if(!gl) throw new Error('此观测需要 WebGL 2');
  const program=gl.createProgram();
  const release=()=>{
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  function shader(type,src) {
    const unit=gl.createShader(type);
    gl.shaderSource(unit,src);
    gl.compileShader(unit);
    if(!gl.getShaderParameter(unit,gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(unit));
    }
    gl.attachShader(program,unit);
    gl.deleteShader(unit);
  }
  try {
    shader(gl.VERTEX_SHADER,`#version 300 es
    void main(){
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`);
    shader(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (err) { release(); throw err; }
  gl.useProgram(program);
  const at=key=>gl.getUniformLocation(program,key);
  const locations=Object.fromEntries(['eye','right','up','origin','radius','frame'].map(k=>[k,at(k)]));
  const volume=makeVolume(gl);
  gl.uniform1i(at('grain'),0);
  return {
    render(cam) {
      const { width,height }=canvas;
      gl.viewport(0,0,width,height);
      for(const k of ['eye','right','up']) gl.uniform3fv(locations[k],cam[k]);
      gl.uniform2f(locations.origin,cam.cx,height-cam.cy);
      gl.uniform1f(locations.radius,cam.radius);
      gl.uniform2f(locations.frame,width,height);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose() { gl.deleteTexture(volume); release(); }
  };
}
