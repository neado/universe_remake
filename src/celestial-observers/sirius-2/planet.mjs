// Sirius II — volcanism and airborne dust are speculative, not telescope data.
// Use a seeded, periodic 3-D field: no longitude seam, polar pinch or downloads.
const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;
const prelude = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D field;
uniform vec2 uSize;
uniform vec4 uView;
uniform int uBand;
uniform vec2 uFrame;
out vec4 frag;

float N(vec3 p){return textureLod(field,p/64.,0.).x;}
vec3 V(vec3 p){return textureLod(field,p/64.,0.).xyz-.5;}
// Octahedral coordinates keep the same 3-D geology across the poles.
vec2 octa(vec3 v){
  vec2 uv=v.xy/dot(abs(v),vec3(1.));
  if(v.z<0.)uv=(1.-abs(uv.yx))*mix(vec2(-1.),vec2(1.),step(0.,uv));
  return uv*.5+.5;
}
vec3 sphere(vec2 u){
  vec2 xy=u*2.-1.;
  vec3 v=vec3(xy,1.-abs(xy.x)-abs(xy.y));
  v.xy-=sign(xy)*max(0.,-v.z);
  return normalize(v);
}
float ridge(float x){return 1.-abs(2.*x-1.);}
const mat3 spin=mat3(.80,.60,0.,-.36,.48,.80,.48,-.64,.60);
float fb(vec3 p) {
  float f=0.,k=.55;
  for(int j=0;j<6;j++){f+=k*N(p);p=spin*p*2.09+12.1;k*=.465;}
  return f;
}
vec3 planet(vec3 p) {
  vec2 c=cos(uView.xy),s=sin(uView.xy);
  p.yz=mat2(c.y,-s.y,s.y,c.y)*p.yz;
  p.xz=mat2(c.x,-s.x,s.x,c.x)*p.xz;
  return p;
}
float sq(float v){return v*v;}
float crater(vec3 n,vec3 c,float radius){
  float d=length(n-normalize(c))/radius;
  return .176*exp(-sq((d-.94)*9.))-.195*(1.-smoothstep(.55,.93,d))+.118*exp(-sq(d*6.));
}

`;
const atlas=prelude+`
struct Rock{float h;float floorMask;float lava;float hot;float sand;};
Rock rock(vec3 n){
  vec3 m=n+.16*V(n*4.2)+.063*V(n*10.3)+.018*V(n*34.)+.007*V(n*75.);
  float bed=fb(m*3.5+4.);
  float lint=fb(n*53.);
  float grains=N(n*380.);
  // Offset graben with bifurcating lava inlets and a broken curving rim.
  float arc=dot(m,vec3(.71,-.81,.09))-.12+.095*sin(m.y*7.+1.25);
  float f=abs(arc+.030*(lint-.5)+.016*(N(n*81.)-.5));
  float side=abs(arc-.27*sin(3.*m.x+.31)-.035+.024*(lint-.5));
  float abyss=min(f,side+.074);
  float valley=1.-smoothstep(.04,.14,abyss);
  float outcrop=ridge(fb(m*11.8)*1.6-.29);
  float fold=1.-abs(2.*fb(35.*m+V(m*24.)*.7)-1.);
  float stone=N(m*112.+8.);
  float talus=smoothstep(.13,.48,outcrop);
  float rise=smoothstep(.35,.64,bed);
  float band=bed*19.;
  float shelf=(floor(band)+smoothstep(.23,.78,fract(band)))/19.;
  float h=.73*shelf + .19*rise + .040*lint+.005*grains;
  h+=talus*(.042*fold+.016*stone);
  h+=(1.-outcrop)*(.067+rise*.085)+.14*exp(-sq((abyss-.115)*23.));
  h-=valley*.27;
  h+=.028*(1.-smoothstep(.1,.7,valley))*sin(12.*m.y+45.*fb(m*4.)+1.7*lint);
  h-=.063*exp(-f*49.);
  vec3 v=n+.008*V(n*19.)+.003*V(n*88.);
  h+=crater(v,vec3(-.49,.54,.74),.238)+crater(v,vec3(-.3,.61,.77),.065);
  h+=crater(v,vec3(-.58,-.32,.90),.114)+crater(v,vec3(.57,.22,.91),.093);
  h+=crater(v,vec3(.53,.62,.70),.18)+crater(v,vec3(.71,-.48,.68),.19);
  h+=crater(v,vec3(-.26,.94,-.14),.25)+crater(v,vec3(-.41,.88,-.32),.064);
  // Melt breaks into islands; hot rim & scattered subsidiary fissures.
  float molten=fb(n*7.5+7.)+.23*(lint-.44)+.11*(grains-.5);
  float channel=min(f,side*1.77+.006)+.0045*grains;
  float primary=(1.-smoothstep(.003,.016,channel))*smoothstep(.32,.68,molten);
  float cracks=abs(fb(m*10.)-.502);
  float feeder=(1.-smoothstep(.0,.035,cracks))*smoothstep(.36,.61,molten)*smoothstep(.23,.67,1.-abyss);
  float conduit=smoothstep(.33,.69,fb(n*3.+19.));
  float oasis=exp(-sq(distance(n,normalize(vec3(.14,.035,1.)))*4.4));
  float belt=clamp(.08+.7*conduit+oasis,0.,1.);
  float flow=max(primary,feeder*.47*valley)*belt;
  float halo=smoothstep(.24,.68,molten)*(exp(-channel*23.)+.26*exp(-cracks*13.)*smoothstep(.19,.8,1.-abyss));
  return Rock(h,valley,flow,halo*belt*(.2+.8*valley),bed+.17*(lint-.5)+.058*(stone-.5));
}

float dustDensity(vec3 p){
  vec3 c=normalize(vec3(-.345,-.074,.91));
  vec3 t=normalize(cross(vec3(0,1,0),c)),b=cross(c,t);
  vec2 q=vec2(dot(p,t),dot(p,b));
  q.y=1.27*q.y+.38*q.x;
  q+=.044*V(p*7.6).yz+.013*V(p*36.).xy+.0065*V(p*93.).xy;
  float r=length(q);
  float a=4.5*exp(-r*3.4)+.32*V(p*11.).x+.16*V(p*25.).y+.05*V(p*57.).z;
  q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
  vec3 w=vec3(q*vec2(5.5,14.),3.5);
  float f=fb(w+V(w*.7)*2.87+V(w*2.16)*.92+V(w*5.73)*.39);
  float rarefied=exp(-sq((r-.24)*4.14))*smoothstep(.25,.88,dot(c,p));
  float windShear=smoothstep(.33,.61,fb(6.*p+V(20.*p)*.35));
  float cloud=smoothstep(.35,.71,f+.11*(N(p*130.)-.5))*rarefied*(.39+.61*windShear);
  return cloud;
}

void main(){
  vec3 q=sphere(gl_FragCoord.xy/uSize);
  Rock k=rock(q);
  frag=vec4(k.h*.77, k.sand-.16*k.floorMask, sqrt(min(.99,k.lava+.175*k.hot)),dustDensity(q)*(1.-.67*smoothstep(.56,.76,k.h)));
}
`;

const fragment=prelude+`
uniform sampler2D atlas;
vec4 material(vec3 v){return textureLod(atlas,octa(v),0.);}
float height(vec3 v){return (material(v).x-.45)*.041;}
// Distance from the highest spherical shell to the first visible outcrop.
// The coarse interval is bracketed and refined for a clean foreground ridge.
float intersect(vec2 xy, float rr){
  float hi=sqrt(max(0.,1.024*1.024-rr));
  float lo=sqrt(max(0.,.979*.979-rr))-.04*smoothstep(.96,1.,rr);
  float dz=(hi-lo)/10.;
  float s=hi;
  bool hit=false;
  for(int i=0;i<10;i++){
    s-=dz;
    vec3 x=vec3(xy,s);
    if(length(x)-1.<height(planet(x))){hit=true; break;}
  }
  if(!hit)return -1.;
  for(int j=0;j<4;j++){
    dz*=.5;
    vec3 x=vec3(xy,s+dz);
    if(length(x)-1.<height(planet(x)))s+=dz;
  }
  return s;
}
float shadow(vec3 origin,vec3 sun){
  float vis=1.;
  float dist=.0025;
  for(int i=0;i<8;i++){
    vec3 x=origin+sun*dist;
    float gap=length(x)-1.-height(x);
    vis=min(vis,smoothstep(-.105,.024,(gap+.00034)/dist));
    dist*=1.72;
  }
  return vis;
}
vec3 sky(vec2 p,vec2 px){
  vec3 color=vec3(.014,.022,.043);
  vec3 s=vec3(p*3.,15.2);
  float wisp=fb(s*3.+4.*V(s)+1.6*V(s*3.4)+.5*V(s*8.))+.3*(N(s*248.)-.5);
  float d=exp(-sq((p.y-p.x*.53+.13+.24*V(s).x)*3.));
  color+=d*(vec3(.105,.171,.26)*sq(wisp)+.05*vec3(.50,.27,.41)*wisp);
  for(int i=0;i<3;i++){
    float z=float(i), cell=8.+z*z*13.;
    vec2 uv=px/cell;
    vec3 seed=vec3(floor(uv)+.5,z+.5);
    vec3 a=V(seed);
    float intensity=N(seed+7.);
    float r=length((fract(uv)-.5-.77*a.xy)*cell);
    float bright=smoothstep(.82,1.,intensity);
    float point=exp(-r*r/(.25+.45*z))+.32*bright*exp(-r*(1.83-.78*z));
    color+=mix(vec3(.45,.67,1.),vec3(1.,.80,.63),a.z+.5)*point*intensity*(.23+.34*z)*step(.74-.19*d,intensity);
  }
  return color;
}
vec3 heat(float v) {
  vec3 c=mix(vec3(.023,.041,.112),vec3(.33,.094,.41),smoothstep(.03,.47,v));
  c=mix(c,vec3(.93,.29,.176),smoothstep(.33,.74,v));
  return mix(c,vec3(1.,.97,.66),smoothstep(.63,1.,v));
}
void main(){
  float unit=min(uSize.x,uSize.y);
  vec2 screen=(gl_FragCoord.xy-uSize*.5)/unit;
  float radius=.38*uView.z;
  vec2 p=(screen-uFrame)/radius;
  float r=length(p);
  float dist=r<1.024?intersect(p,r*r):-1.;
  float z=max(dist,.0);
  vec3 n=normalize(vec3(p,max(.0001,z)));
  vec3 sun=normalize(vec3(-sin(uView.w),.44,cos(uView.w)));
  float mu=dot(sun,n);
  vec3 col=vec3(0.);

  if(dist<0.)col=sky(screen,gl_FragCoord.xy);
  else{
    vec3 source=planet(n);
    vec3 solar=planet(sun);
    vec4 m=material(source);
    float h=m.r/.77;
    vec3 east=normalize(cross(abs(source.y)<.95?vec3(0,1,0):vec3(1,0,0),source));
    vec3 north=cross(source,east);
    float d=.00152;
    float e=height(source+east*d)-height(source-east*d);
    float a=height(source+north*d)-height(source-north*d);
    vec3 geom=normalize(source-(east*e+north*a)*.5/d);
    float vis=mu>-.20?shadow(source*(1.+height(source)),solar):0.;
    float lambert=clamp(dot(geom,solar),0.,1.)*vis;
    float ambient=clamp(dot(source,geom),0.,1.);
    float fine=N(source*913.)-.5;
    vec3 rust=mix(vec3(.089,.102,.141),vec3(.673,.334,.205),smoothstep(.261,.57,m.g));
    rust=mix(rust,vec3(1.,.85,.665),smoothstep(.472,.691,m.g));
    float strata=1.-smoothstep(.06,.24,abs(fract(h*23.)-.49));
    rust*=1.-.064*strata+.123*fine;
    float rim=max(0.,1.-z);
    float trench=clamp(.46+h*.73, .31,1.);
    vec3 body=rust*(1.29*lambert+.03)*(.68+.32*ambient)*trench+vec3(.014,.019,.036);
    body+=vec3(.043,.083,.129)*smoothstep(.0,.44,mu)*ambient;
    body+=vec3(.083,.128,.182)*sq(rim)*(.26+.67*max(0.,mu));
    body+=vec3(.070,.112,.181)*ambient*(1.-smoothstep(-.53,.54,mu))*(.12+.62*h);
    float lava=m.b*m.b;
    vec2 fracture=octa(source);
    float aureole=0.;
    for(int i=0;i<6;i++){
      float a=float(i)*2.4+fine;
      float glow=textureLod(atlas,fracture+vec2(cos(a),sin(a))*(.00061+.001*float(i)),0.).b;
      aureole+=glow*glow;
    }
    body+=aureole*vec3(.172,.042,.012);
    body+=vec3(1.,.197,.021)*2.82*lava+vec3(1.,1.01,.55)*sq(lava);
    float flight=1.-smoothstep(.01,.64,z);
    float day=smoothstep(-.17,.32,mu);
    vec3 haze=vec3(.99,.48,.23)*day;
    vec3 wind=planet(normalize(vec3(p,sqrt(max(.0001,sq(1.029)-r*r)))));
    float smoke=material(wind).a;
    float cirrus=material(wind+.063*solar+.016*V(wind*12.)).a;
    smoke=clamp(.86*smoke+.3*cirrus,0.,1.);
    float hanging=material(wind+solar*.014).a;
    float umbra=material(source+solar*.036).a;
    body*=1.-.54*umbra*day;
    vec3 veil=mix(vec3(.42,.298,.255),vec3(1.33,1.,.69),clamp(.67+smoke-hanging,0.,1.));
    body=mix(body,veil,clamp(smoke*day*.92,0.,.91));
    body+=haze*flight*.28+vec3(.42,.132,.035)*exp(-sq(mu*5.))*smoothstep(-.21,.3,mu);
    body+=vec3(.58,.735,1.)*exp(-z*8.)*(.04+1.13*max(mu,0.));
    body+=vec3(.92,.575,.3)*exp(-z*6.)*max(mu,0.);
    if(uBand==1){
      float a=smoothstep(.18,.96,h);
      body=mix(vec3(.021,.047,.14),vec3(.027,.548,.56),smoothstep(0.,.46,a));
      body=mix(body,vec3(.955,.793,.51),smoothstep(.42,.73,a));
      body=mix(body,vec3(.78,.286,.23),smoothstep(.72,1.,a));
      float line=1.-smoothstep(.015,.1,abs(fract(h*12.)-.5));
      body*=clamp(.69+.48*dot(geom,solar)-.13*line,.35,1.25);
    }else if(uBand==2)body=heat(.56*max(mu,0.)+.44*lambert);
    col=body;
  }
  if(dist<0.){
    float h=max(0.,r-.998);
    float daylight=pow(max(dot(sun,normalize(vec3(p,.02))),0.),1.85);
    col+=vec3(.69,.81,1.)*exp(-h*115.)*(daylight*1.12+.019);
    col+=vec3(.57,.51,.44)*daylight*(.76*exp(-h*42.)+.28*exp(-h*9.));
  }
  // A low sun grazes the horizon in the backlit passes. It is an optical
  // effect, not an estimate of either stellar radius or orbital separation.
  if(uBand==0&&uView.w>1.68){
    vec2 anchor=normalize(sun.xy);
    float da=length((p-1.009*anchor)*radius);
    float flare=smoothstep(1.68,2.72,uView.w);
    col+=vec3(.72,.82,1.)*flare*(.30*exp(-da*10.)+1.36*exp(-da*73.));
    col+=vec3(1.,.84,.65)*flare*(.13*exp(-da*6.)+2.6*exp(-da*221.));
  }
  frag=vec4(col,1.);
}`;
export function createPlanetRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL 2 unavailable');
  function buildShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }
  function compile(source) {
    const program = gl.createProgram();
    let vs, fs;
    try {
      vs = buildShader(gl.VERTEX_SHADER, vertex);
      fs = buildShader(gl.FRAGMENT_SHADER, source);
      gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    } catch (err) {
      gl.deleteProgram(program);
      throw err;
    } finally {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }
    return program;
  }
  const bake = compile(atlas);
  const program = compile(fragment);
  const size = gl.getUniformLocation(program, 'uSize');
  const view = gl.getUniformLocation(program, 'uView');
  const band = gl.getUniformLocation(program, 'uBand');
  const vao = gl.createVertexArray();
  const frame = gl.getUniformLocation(program, 'uFrame');
  const texture = gl.createTexture();
  const pixels = new Uint8Array(64**3 * 4);
  let seed = 270319;
  for (let i = 0; i < pixels.length; ++i) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    pixels[i] = seed >>> 24;
  }
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64,64,64, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const map = gl.createTexture();
  const buffer = gl.createFramebuffer();
  gl.bindVertexArray(vao);
  gl.useProgram(bake);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, map);
  const dim = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, dim,dim, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(map);
    gl.deleteTexture(texture);
    gl.deleteFramebuffer(buffer);
    gl.deleteProgram(bake);
    gl.deleteProgram(program);
    gl.deleteVertexArray(vao);
    throw new Error('Sirius II: no render target for terrain');
  }
  gl.viewport(0,0,dim,dim);
  gl.uniform2f(gl.getUniformLocation(bake,'uSize'),dim,dim);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(buffer);
  gl.deleteProgram(bake);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,'atlas'),1);
  let alive = true;
  return {
    draw(state, moving = false, quiet = false) {
      if (!alive || gl.isContextLost()) return;
      const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
      if (!cssW || !cssH) return;
      const w = Math.min(1920, cssW), h = Math.min(1200, cssH);
      const ratio = Math.min(w/cssW, h/cssH) * (moving ? .54 : 1);
      const width = Math.max(1, Math.round(cssW * ratio)), height = Math.max(1, Math.round(cssH * ratio));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(size, width, height);
      const wide = cssW / cssH > 1.18;
      // Preserve the illuminated horizon when zooming a grazing pass.
      const follow = state.anchor ? state.zoom / state.anchor : 1;
      const x = (state.dx || 0) * follow;
      const y = (state.dy || 0) * follow;
      gl.uniform2f(frame, quiet ? x : wide ? .105*cssW/cssH + x : .68*x, y + (quiet ? 0 : wide ? .04 : .20));
      gl.uniform4f(view, state.yaw, state.pitch, state.zoom, state.phase);
      gl.uniform1i(band, state.band);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      if (!alive) return;
      alive = false;
      gl.deleteTexture(map);
      gl.deleteTexture(texture);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
