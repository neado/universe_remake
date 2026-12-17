// Sirius III • All maps generated from fixed seeds at mount time.
// Distances in fictional equatorial radii. Empty space, globe, atmosphere
// and ring sheets share a single camera and a single light direction.
const triangle = `#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(2.*p - 1.,0.,1.);
}`;

const common = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D grain;
uniform vec2 resolution;
out vec4 color;
const float PI=3.141592654;
const float TAU=6.283185307;
float sat(float x){return clamp(x,0.,1.);}
mat2 rot(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
vec3 field(vec2 p){ return textureLod(grain, (p+.5)/256., 0.).rgb; }
// The second channel stores the next slice of a periodic 3-D noise lattice.
float n3(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 slices=field(i.xy+f.xy+vec2(37.,17.)*i.z).rg;
  return mix(slices.x,slices.y,f.z)-.5;
}
float clouds(vec3 p){
  return n3(p)+.55*n3(2.08*p+17.)+.32*n3(4.13*p-11.)+.19*n3(8.45*p)+.089*n3(16.7*p-2.);
}
`;

const weather = common + `
void eddy(inout vec2 ll, vec2 center, vec2 size, float spin, inout float ridges){
  vec2 d=ll-center;
  d.x=atan(sin(d.x),cos(d.x)); d/=size;
  float r=length(d);
  if(r>2.35) return;
  float twist=spin*exp(-1.3*r*r);
  vec2 v=rot(twist)*d;
  ll+=(v-d)*size;
  ridges+=.32*exp(-70.*(r-.77)*(r-.77))-.36*exp(-20.*r*r)
      +.12*exp(-3.*r*r)*sin(38.*r+v.x*4.);
}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution;
  vec2 ll=(uv-.5)*vec2(TAU,PI);
  float lat=ll.y, longitude=ll.x;
  vec3 sphere=vec3(cos(ll.x)*cos(lat),sin(lat),sin(ll.x)*cos(lat));
  ll.y+=.018*clouds(sphere*7.);
  ll.x+=.018*clouds(sphere*11.+99.);
  float vortex=0.;
  eddy(ll,vec2(1.86,.20),vec2(.278,.128),5.,vortex);
  eddy(ll,vec2(1.40,.46),vec2(.109,.06),-3.8,vortex);
  eddy(ll,vec2(2.47,-.54),vec2(.175,.08),4.4,vortex);
  eddy(ll,vec2(-.4,-.19),vec2(.235,.145),-4.7,vortex);
  eddy(ll,vec2(-2.23,.61),vec2(.206,.086),4.7,vortex);
  // Cascade spatially advected eddies into threadlike sheared streamers.
  vec3 p=vec3(cos(ll.x),sin(ll.x),ll.y);
  float shear=.105*sin(ll.y*16.)+.048*sin(ll.y*38.+.5)+.009*cos(ll.y*71.+.9);
  p.xy=rot(shear)*(p.xy*cos(ll.y));
  for(int i=0;i<5;i++){
    float f=7.*exp2(float(i));
    vec3 a=p*vec3(f,f,f*1.85);
    vec2 warp=vec2(n3(a),n3(a+44.));
    p.xy=rot(1.58*warp.x/f)*p.xy;
    p.z+=.66*warp.y/f;
  }
  float v=p.z+.012*n3(sphere*6.);
  float fibers=clouds(p*vec3(21.,21.,105.));
  float streaks=clouds(p*vec3(53.,53.,220.)+200.);
  float bands=.16*cos(14.*v-.5)+.10*sin(22.*v+1.4)+.085*cos(42.*v+.6)
              +.044*sin(107.*v)+.061*cos(66.*v-1.7);
  float heights=.42+bands+.26*fibers+.1*streaks+vortex;
  float polar=smoothstep(1.08,1.56,abs(lat));
  float jet=.085*clouds(sphere*43.)+.035*clouds(sphere*177.);
  heights=mix(heights,.23+.14*sin(48.*v)+jet,polar);
  float dark=smoothstep(.38,.82,heights);
  vec3 pigment=mix(vec3(.032,.125,.275),vec3(.115,.49,.70),smoothstep(.1,.56,heights));
  pigment=mix(pigment,vec3(.91,.97,.99),dark);
  pigment+=vec3(.13,.075,-.015)*smoothstep(.36,.58,fibers+.3*streaks);
  pigment+=vec3(.1,.17,.21)*(streaks+jet);
  color=vec4(pigment,sat(heights));
}`;

// Palette and optical depth use a non-periodic profile. Gaps in this map
// also open narrow shafts of light in the shadow falling on the globe.
function seeds(){
  let s=94727;
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
function noiseVolume(){
  const image=new Uint8Array(256*256*4), rand=seeds();
  for(let i=0;i<image.length;i+=4){
    image[i]=rand()*256; image[i+2]=rand()*256; image[i+3]=255;
  }
  for(let i=0;i<65536;i++){
    const x=(i+37)&255, y=((i>>8)+17)&255;
    image[4*i+1]=image[4*(x+256*y)];
  }
  return image;
}
function ringProfile(width){
  const map=new Uint8Array(width*4),rand=seeds();
  const radii=[
    // start, end, normal optical depth, warmth, edge width
    [1.12,1.36,.048,.18,.09],[1.27,1.465,.21,.33,.035],
    [1.486,1.585,.52,.62,.004],[1.59,1.738,1.15,.91,.017],
    [1.74,1.88,1.8,.58,.017],[1.79,1.908,.61,.84,.001],
    [1.929,1.999,.059,.27,.016],[2.016,2.327,.44,.81,.004],
    [2.332,2.357,.36,.43,.003],[2.37,2.432,.22,.55,.029],
    [2.461,2.477,.106,.2,.007],[2.48,2.67,.017,.1,.115]
  ];
  const gaps=[[1.33,.008,.83],[1.419,.013,.95],[1.522,.009,.95],[1.636,.01,.61],
    [1.683,.002,.98],[1.76,.004,.92],[1.87,.005,.98],[1.895,.001,.93],
    [2.123,.005,.77],[2.223,.017,.97],[2.26,.003,.96],[2.296,.002,.79],[2.397,.006,.9]];
  const thin=[[1.19,.0012,.09],[1.43,.001,.51],[1.48,.002,.22],[1.938,.001,.48],
    [1.994,.002,.39],[2.226,.001,.27],[2.365,.0017,.36],[2.47,.001,.44],[2.526,.002,.085],[2.546,.001,.07]];
  const rnd=Array.from({length:width},()=>rand()-.5);
  const spectrum=(i,f)=>rnd[Math.floor(i/f)]*.7+rnd[(Math.floor(i/f)+37)%width]*.3;
  for(let i=0;i<width;i++){
    const r=(i+.5)/width*3;
    const g=(u,w)=>Math.exp(-(((r-u)/w)**2));
    let tau=0, warm=0;
    for(const [lo,hi,t,h,w] of radii){
      const v=Math.max(0,Math.min(1,(r-lo)/w,(hi-r)/w));
      if(v>0){tau+=t*v;warm=h;}
    }
    const striae=spectrum(i,1)*.37+spectrum(i,3)*.45+spectrum(i,10)*.43+spectrum(i,26)*.37;
    const ripple=Math.sin(60*Math.log(Math.abs(r-1.91)+.016))*.083+.072*Math.cos(570*r);
    tau*=Math.max(.03,1+striae+ripple);
    for(const [u,w,d] of gaps)tau*=1-d*g(u,w);
    for(const [u,w,d] of thin)tau+=d*g(u,w);
    const brightness=.75+striae*.56+.1*Math.cos(73*r)+ripple*.43;
    map.set([Math.min(255,Math.sqrt(tau/4)*255),255*Math.min(1,Math.max(0,warm+striae*.37)),
      255*Math.max(0,Math.min(1,brightness)),255],i*4);
  }
  return map;
}

const observatory=common+`
uniform sampler2D weather;
uniform sampler2D profile;
uniform vec4 camera; // longitude, elevation, radius, focal length
uniform float ringShadowWeight; // instrument-only same-view comparison
uniform vec3 framing; // camera offsets (screen height units), roll
const vec3 star=vec3(-.896611,.274721,.347293);
const vec3 ice=vec3(.21,.48,.92);

vec3 starlight(vec2 coord,float scale,float cut,float size){
  vec2 cell=floor(coord*scale);
  vec3 seeds=field(cell);
  if(seeds.r<cut)return vec3(0);
  vec2 point=(fract(coord*scale)-.21-.58*seeds.gb)*(1100./scale);
  float r2=dot(point,point);
  float energy=smoothstep(cut,1.,seeds.x);
  vec3 tint=mix(vec3(.49,.71,1.),vec3(1.,.76,.51),seeds.b);
  float power=.9*exp(-r2/(size*size))+.064*exp(-r2/(23.*size*size));
  if(size>1.1)power+=.06*exp(-31.*abs(point.x*point.y))*exp(-sqrt(r2)*.09);
  return energy*tint*power;
}
vec3 sky(vec3 d){
  vec2 coord=vec2(atan(d.z,d.x),asin(d.y));
  vec3 col=vec3(.008,.013,.024);
  // Distant mottled stream. The central absorption lane is not the orbit.
  float axis=dot(d,normalize(vec3(.31,.75,-.61)));
  vec3 p=d*6.;
  float a=clouds(p*1.3), b=clouds(p*2.3+a);
  float t=axis+.063*a+.046*b;
  float mist=exp(-abs(t)*6.);
  if(mist>.015){
    float c=clouds(p*vec3(5.,6.,3.)+vec3(a,b,t)*4.);
    float filaments=clouds(p*31.+vec3(11.*t,c,a)*5.);
    float dust=(1.-.82*exp(-48.*abs(t+.033*c+.023*filaments)));
    float gas=pow(sat(.58+.74*c+.42*b+.26*filaments),2.)*dust;
    col+=vec3(.071,.093,.15)*mist;
    col+=mix(vec3(.16,.23,.34),vec3(.31,.165,.136),sat(.31+a+.57*b))*gas*mist;
    col+=starlight(coord,252.,.90,.45)*(.25+.72*gas)*mist;
  }
  col+=starlight(coord,106.,.884,.61)*.62;
  col+=starlight(coord,37.,.943,1.)*.83;
  col+=starlight(coord,14.,.957,1.61)*1.45;
  return col;
}
float depthAt(vec3 band){return 4.*band.x*band.x;}
vec3 sampleProfile(float r,float footprint) {
  float level=max(0.,log2(max(1.,footprint*4096./3.)));
  return textureLod(profile,vec2(r/3.,.5),min(level,7.)).rgb;
}
float transmittance(vec3 p){
  float t=-p.y/star.y;
  if(t<0.)return 1.;
  float radius=length(p.xz+star.xz*t);
  if(radius>2.72||radius<1.09)return 1.;
  float opacity=depthAt(sampleProfile(radius,.002+.003*t));
  return exp(-opacity/star.y);
}
float planetLight(vec3 p){
  float span=max(0.,-dot(star,p));
  float penumbra=.003+.019*span;
  return smoothstep(1.-penumbra,1.+penumbra,length(p+star*span));
}
vec3 globe(vec3 n,vec3 ray){
  float nl=dot(n,star),nv=sat(dot(n,-ray));
  vec2 point=vec2(atan(n.z,n.x)/TAU,asin(n.y)/PI)+.5;
  float lod=clamp(log2(3072./(resolution.y*camera.w)*camera.z/max(.05,nv)/TAU)-.35,0.,4.);
  vec4 gas=textureLod(weather,point,lod);
  float shadow=mix(1.,transmittance(n),ringShadowWeight);
  float lit=pow(sat((nl+.075)/1.075),.72);
  float limb=pow(1.-nv,1.83);
  vec3 reflected=gas.rgb*vec3(.67,.97,1.12)*(1.25-.17*limb);
  // Secondary light from the ring and gas layers in shade.
  float glow=exp(-6.*abs(n.y))*.57+.12;
  vec3 c=reflected*(.025+.072*glow+.03*sat(nl));
  c+=reflected*lit*(.1+.9*shadow);
  float terminator=exp(-abs(nl)*15.);
  c+=vec3(.12,.255,.34)*terminator*.19*shadow;
  float rim=smoothstep(-.23,.42,nl);
  c+=ice*limb*(.11+.59*rim)*(.24+.76*shadow);
  c+=vec3(.46,.83,1.)*pow(1.-nv,7.)*(.025+.8*rim)*(.2+.8*shadow);
  // Circumpolar emission is a fictional visualization, not a measurement.
  float lat=asin(abs(n.y));
  if(lat>.76 && nl<.4){
    float lon=atan(n.z,n.x);
    float thin=1.10+.091*sin(3.*lon+.72)+.064*clouds(n*11.)+.026*n3(n*44.);
    float ripple=sat(.46+.82*clouds(n*8.)+.19*n3(n*45.));
    float veil=(1.-smoothstep(-.39,.04,nl))*(.26+.87*ripple);
    c+=vec3(.042,.49,.39)*exp(-44.*abs(lat-thin))*veil;
    c+=vec3(.018,.15,.32)*exp(-16.*abs(lat-thin-.055))*veil;
  }
  return c;
}
vec4 annulus(vec3 p,vec3 ray,float footprint){
  float r=length(p.xz);
  vec3 band=sampleProfile(r,footprint);
  // Spiral ice wakes resolve only for a nearby observer; do not texture
  // distant edge-on bands at frequencies above the projected pixel width.
  float nearField=(1.-smoothstep(.06,.26,abs(camera.y)))*(1.-smoothstep(2.9,5.,camera.z));
  float wakes=n3(p*vec3(81.,0.,109.)+r*340.);
  float textureStrength=nearField*(1.-smoothstep(.006,.014,footprint));
  float tau=depthAt(band)*(1.+textureStrength*.9*wakes);
  band.g*=1.-.49*textureStrength;
  band.b+=textureStrength*(.29*wakes+.11*n3(p*381.));
  float mu=max(.012,abs(ray.y)),mu0=star.y;
  float alpha=1.-exp(-tau/mu);
  float spot=planetLight(p);
  bool lit=ray.y<0.;
  float glint=pow(sat(.5+.5*dot(ray,star)),9.);
  float forwardGlow=glint*(1.7+4.2*exp(-2.*tau));
  float scatter=mu0/(mu0+mu);
  float reflectance=lit?(.32+1.28*scatter):(.1+1.16*exp(-1.75*tau));
  vec3 hue=mix(vec3(.27,.55,.98),vec3(1.13,.76,.49),smoothstep(.12,.97,band.g));
  vec3 grains=mix(hue,vec3(1.,.94,.83),smoothstep(.75,1.,band.b)*.76);
  float albedo=band.b*(.68+.39*smoothstep(.11,.55,tau));
  vec3 flux=grains*albedo*reflectance;
  flux+=mix(vec3(.65,.82,1.),vec3(1.,.67,.35),band.g)*forwardGlow*(.27+.56*band.b);
  // Planetshine on the inner face where the primary is blocked.
  float shine=pow(sat(1.-(r-1.05)/1.62),2.);
  vec3 c=flux*(.018+.982*spot)+ice*band.b*(.065+.43*shine);
  float speckle=field(gl_FragCoord.xy).z-.5;
  c*=1.+speckle*(.05+.18*smoothstep(0.,.003,.004-footprint));
  c+=textureStrength*vec3(.38,.62,1.)*spot*smoothstep(.28,.43,wakes);
  return vec4(c,alpha);
}
void main(){
  float a=camera.x, b=camera.y;
  vec3 normal=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
  vec3 eye=camera.z*normal;
  vec3 side=vec3(sin(a),0.,-cos(a)), up=cross(normal,side);
  vec2 uv=(gl_FragCoord.xy-.5*resolution)/resolution.y;
  vec2 lens=rot(-framing.z)*(uv-framing.xy);
  vec3 ray=normalize(-normal*camera.w+side*lens.x+up*lens.y);
  float angularPixel=1./(camera.w*resolution.y);
  float midsag=-dot(eye,ray);
  vec3 closest=eye+ray*midsag;
  float limb=length(closest);
  float rayLength=midsag-sqrt(max(0.,1.-limb*limb));
  float surface=1.-smoothstep(1.-.64*angularPixel*midsag,1.+.64*angularPixel*midsag,limb);
  vec3 radiance=vec3(0.);
  if(surface<1.)radiance=sky(ray);
  if(surface>0.)radiance=mix(radiance,globe(normalize(eye+ray*rayLength),ray),surface);
  float air=max(0.,limb-1.);
  vec3 ng=closest/max(.0001,limb);
  float sunnyside=smoothstep(-.28,.5,dot(ng,star));
  float lightAtLimb=sunnyside*mix(transmittance(ng),.51,smoothstep(.002,.032,air));
  if(surface<1.){
    radiance+=ice*(.11+.95*lightAtLimb)*(exp(-74.*air)+.17*exp(-11.*air))*(1.-surface);
    radiance+=vec3(.73,1.,1.)*exp(-210.*air)*(.037+.85*lightAtLimb)*(1.-surface);
  }
  float s=length(ray-star);
  float lightVisibility=smoothstep(.996,1.012,length(eye+star*max(0.,-dot(star,eye))))*transmittance(eye);
  if(s<.58&&surface<1.){
    float source=1.-smoothstep(.003,.0044,s);
    radiance+=vec3(.94,.96,1.)*(source*5.+exp(-s*168.)*2.)*(1.-surface);
  }
  float t=-eye.y/(abs(ray.y)<1.e-6?1.e-6:ray.y);
  vec3 ringPoint=eye+t*ray;
  float ringRadius=length(ringPoint.xz);
  float footprint=fwidth(ringRadius);
  if(t>0. && (surface<1.||t<rayLength) && ringRadius>1.08 && ringRadius<2.7){
    vec4 dust=annulus(ringPoint,ray,footprint);
    radiance=mix(radiance,dust.rgb,dust.a*(t<rayLength?1.:1.-surface));
  }
  if(s<.55){
    float haze=exp(-126.*s)*2.1+.72*exp(-22.*s)+.19*exp(-6.4*s);
    vec2 starOffset=rot(framing.z)*vec2(dot(ray-star,side),dot(ray-star,up));
    float streak=exp(-abs(starOffset.y)*840.-abs(starOffset.x)*7.);
    radiance+=vec3(.54,.75,1.)*lightVisibility*(haze+streak*.64);
  }
  float vignette=1.-.31*sat(dot(uv,uv));
  radiance=max(radiance*vignette,vec3(0.));
  vec3 graded=radiance/(.84+.58*radiance);
  color=vec4(clamp(graded+.006*(field(gl_FragCoord.xy).z-.5),0.,1.),1.);
}`;


export function createRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl)throw new Error('此设备未提供 WebGL 2');
  const programs=[],textures=[],shaders=[];
  const vao=gl.createVertexArray();
  const fbo=gl.createFramebuffer();
  let dead=false;
  function shader(type,source){
    const target=gl.createShader(type); shaders.push(target);
    gl.shaderSource(target,source);
    gl.compileShader(target);
    if(!gl.getShaderParameter(target,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(target));
    return target;
  }
  function program(vertex,source){
    const p=gl.createProgram();programs.push(p);
    gl.attachShader(p,vertex);
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,source));
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    for(const [unit,name] of ['grain','weather','profile'].entries()){
      gl.uniform1i(gl.getUniformLocation(p,name),unit);
    }
    return p;
  }
  function texture(unit,w,h,data,wrapX,wrapY){
    const tex=gl.createTexture(); textures.push(tex);
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrapX?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrapY?gl.REPEAT:gl.CLAMP_TO_EDGE);
    return tex;
  }
  function finishTexture(){
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
  function destroy(){
    if(dead)return;
    dead=true;
    gl.bindVertexArray(null);gl.useProgram(null);
    gl.deleteVertexArray(vao);gl.deleteFramebuffer(fbo);
    for(const t of textures)gl.deleteTexture(t);
    for(const p of programs)gl.deleteProgram(p);
    for(const s of shaders)gl.deleteShader(s);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try{
    gl.bindVertexArray(vao);
    const vertex=shader(gl.VERTEX_SHADER,triangle);
    texture(0,256,256,noiseVolume(),true,true);
    const globe=texture(1,3072,1536,null,true,false);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,globe,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('云图缓冲区不可用');
    const first=program(vertex,weather);
    gl.viewport(0,0,3072,1536);
    gl.uniform2f(gl.getUniformLocation(first,'resolution'),3072,1536);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    finishTexture();
    texture(2,4096,1,ringProfile(4096),false,false);
    finishTexture();
    const particles=program(shader(gl.VERTEX_SHADER,particleVertex),particleFragment);
    const final=program(vertex,observatory);
    const loc=name=>gl.getUniformLocation(final,name);
    const resolution=loc('resolution'),camera=loc('camera'),framing=loc('framing'),ringShadow=loc('ringShadowWeight');
    return {
      draw({yaw,pitch,distance,focal,dx=0,dy=0,roll=0,applyRingShadow=true},preview=false){
        if(dead||gl.isContextLost())return false;
        const rect=canvas.getBoundingClientRect();
        if(!rect.width||!rect.height)return false;
        const scale=Math.min(window.devicePixelRatio||1,
          (preview?800:2400)/rect.width,(preview?540:1440)/rect.height);
        const w=Math.max(1,Math.round(rect.width*scale));
        const h=Math.max(1,Math.round(rect.height*scale));
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        gl.viewport(0,0,w,h);
        gl.uniform2f(resolution,w,h);
        gl.uniform4f(camera,yaw,pitch,distance,focal);
        gl.uniform3f(framing,dx,dy,roll);
        gl.uniform1f(ringShadow,applyRingShadow?1:0);
        gl.drawArrays(gl.TRIANGLES,0,3);
        if(distance<4.16 && Math.abs(pitch)<.29){
          gl.useProgram(particles);
          gl.uniform2f(gl.getUniformLocation(particles,'resolution'),w,h);
          gl.uniform4f(gl.getUniformLocation(particles,'camera'),yaw,pitch,distance,focal);
          gl.uniform3f(gl.getUniformLocation(particles,'framing'),dx,dy,roll);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
          gl.drawArrays(gl.POINTS,0,256*192);
          gl.disable(gl.BLEND);
          gl.useProgram(final);
        }
        return gl.getError()===gl.NO_ERROR;
      },destroy
    };
  }catch(e){destroy();throw e;}
}

// The near-plane field draws individual lit ice chips, not extra moons.
// Their thickness and apparent size are intentionally illustrative.
const particleVertex=`#version 300 es
precision highp float;
uniform highp sampler2D grain;
uniform vec2 resolution;
uniform vec4 camera;
uniform vec3 framing;
out vec4 tint;
out vec3 shard;
vec3 rand(vec2 p){return textureLod(grain,(p+.5)/256.,0.).rgb;}
void main(){
  float a=camera.x,b=camera.y;
  vec3 normal=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
  vec3 eye=camera.z*normal;
  vec3 side=vec3(sin(a),0.,-cos(a)),up=cross(normal,side);
  vec2 key=vec2(gl_VertexID%256,gl_VertexID/256);
  vec3 g=rand(key),h=rand(key+76.),k=rand(key-42.);
  float theta=6.283185*(g.x+h.z*.0039);
  float size=pow(k.r,7.);
  float r=g.g>.38?2.468+.027*(g.b-.5)+.004*sin(73.*theta):2.21+.19*h.x;
  float thickness=.0017+.063*pow(k.b,5.)+.008*size;
  vec3 p=vec3(cos(theta)*r,thickness*(h.g-.5)*2.,sin(theta)*r);
  vec3 dir=p-eye;
  float depth=-dot(dir,normal);
  vec2 projected=vec2(dot(side,dir),dot(up,dir))*camera.w/depth;
  vec2 cs=vec2(cos(framing.z),sin(framing.z));
  projected=mat2(cs,vec2(-cs.y,cs.x))*projected+framing.xy;
  gl_Position=vec4(2.*projected*vec2(resolution.y/resolution.x,1.),0.,1.);
  float near=1.-smoothstep(.53,1.62,depth);
  if(depth<=.08||depth>=1.62||p.y*eye.y<0.)gl_Position.x=2.;
  float bright=smoothstep(.78,1.,k.g);
  float zoom=clamp(camera.w*resolution.y/1070.,.35,2.);
  gl_PointSize=clamp((1.8+size*4.6+9.*size*bright)*zoom/max(.28,depth),1.,39.);
  vec3 sun=vec3(-.896611,.274721,.347293);
  float lit=smoothstep(.988,1.012,length(p+sun*max(0.,-dot(p,sun))));
  float level=near*(1.-smoothstep(.085,.29,abs(b)));
  tint=vec4(mix(vec3(.92,.65,.47),vec3(.62,.85,1.),g.g),
     level*(.245+.72*h.z)*(.1+.9*lit));
  shard=vec3(dot(sun,side),-dot(sun,up),bright);
}`;

const particleFragment=`#version 300 es
precision highp float;
in vec4 tint;
in vec3 shard;
out vec4 color;
void main(){
  vec2 s=2.*gl_PointCoord-1.;
  float radial=length(s);
  float j=clamp(dot(shard.xy,s)*2.+.35,0.,1.);
  float r=radial+.1*abs(s.y)+.08*sin(7.*s.x-4.*s.y);
  float edge=1.-smoothstep(.38,.59,r);
  float glint=exp(-4.*radial)*shard.z;
  vec3 rgb=tint.rgb*(.08+j*1.16+glint);
  color=vec4(rgb,tint.a*min(1.,edge+glint));
}`;
