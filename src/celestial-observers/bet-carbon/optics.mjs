// All distances are authored Explore units, normalized by this planet's radius.
// The illumination and fracture palettes below are art direction, not a spectrum.
const vertex = /* glsl */ `#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const image = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D field;
uniform vec2 res;
uniform vec4 camera; // principal point, focal length in screen heights, range in R
uniform vec3 star;   // Vector to the centre from the planet, in planet radii
uniform float starRadius;
uniform vec2 spin;
uniform int lens;
out vec4 color;

mat2 rot(float a){ float s=sin(a),c=cos(a);return mat2(c,s,-s,c); }
float sat(float x){return clamp(x,0.,1.);}
vec3 rnd(vec2 cell){return textureLod(field,(cell+.5)/512.,0.).rgb;}
float n(vec3 p){
  vec3 cell=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 a=cell.xy+vec2(73,151)*cell.z+f.xy+.5;
  vec2 u=textureLod(field,a/512.,0.).rg;
  return mix(u.x,u.y,f.z);
}
const mat3 basis=mat3(0.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fractal(vec3 p){
  float f=.5*n(p);
  p=basis*p*2.09;f+=.25*n(p);
  p=basis*p*2.11;f+=.125*n(p);
  p=basis*p*2.08;f+=.0625*n(p);
  p=basis*p*2.07;f+=.03125*n(p);
  return f+.015625*n(basis*p*2.);
}
float ridge(float a){return abs(2.*a-1.);}

vec3 sparks(vec2 p,float cell,float rate){
  vec3 h=rnd(floor(p/cell));
  vec2 d=(fract(p/cell)-.5-.8*(h.yz-.5))*cell;
  float r=length(d);
  float s=pow(h.y,6.);
  float b=exp(-r*r/(.55+s*1.8))+.15*s*exp(-r*.23);
  if(s>.72)b+=.24*exp(-r*.12)*(exp(-abs(d.x)*3.)+exp(-abs(d.y)*3.));
  return step(h.x,rate)*mix(vec3(.65,.79,1.),vec3(1.,.69,.43),h.z)*b*(.26+s);
}
// A low optical-depth lane cuts through a plume; attenuation precedes halo scatter.
vec3 sky(vec3 ray,vec3 sun,vec2 px){
  vec3 w=ray+vec3(.1,.3,4.);
  float cloud=fractal(w*4.2);
  float depth=fractal(w*16.+vec3(cloud*4.));
  float dust=smoothstep(.26,.72,depth);
  float river=exp(-9.*abs(ray.y-.23*ray.x-.14+cloud*.38));
  float skyBand=river*pow(max(0.,.6*cloud+depth-.45),2.);
  vec3 space=vec3(.004,.008,.019)+vec3(.126,.209,.33)*skyBand;
  space+=sparks(px,19.,.25)+sparks(px+30.,47.,.32)+sparks(px+70.,87.,.20);
  float t=dot(sun,ray);
  if(t<=0.)return space;
  vec3 q=(ray*t-sun)/starRadius;
  float x=length(q);
  float d=max(x-1.,0.);
  vec3 radial=q/max(.00001,x);
  float cell=fractal(radial*3.+vec3(3.,-5.,15.));
  float plume=fractal(q*4.+radial*3.+vec3(cell*2.));
  float lace=fractal(14.*radial+q*4.+vec3(5.*plume));
  float curl=ridge(fractal(q*40.+plume*14.+lace*2.));
  float flame=plume*.55+lace*.45;
  float arc=pow(sat(flame+.07+curl*.27),4.);
  vec3 glow=vec3(1.,.23,.042)*(
    exp(-1.6*d)*(.124+1.01*arc)*(.5+depth)+exp(-d*7.)*(.6+arc*1.8)+
    exp(-d*43.)*(2.4*arc+.51)+exp(-d*3.)*max(cell-.36,0.)*curl);
  vec3 corona=vec3(1.,.095,.025)*pow(sat(1.-abs(.64-flame)*7.),2.)*
    exp(-d*3.)*(.3+curl)*smoothstep(.4,.7,cell);
  vec3 c=space+glow+corona;
  float limb=x+.017*(.48-flame)+.003*(curl-.4);
  if(limb<1.005){
    float mu=sqrt(max(0.,1.-x*x));
    vec3 u=q-ray*mu;
    float large=fractal(u*3.+vec3(7.,5.,3.));
    float e=fractal(u*10.+vec3(large*3.));
    float b=fractal(u*37.+vec3(3.*e,1.2*large,6.*large));
    float g=fractal(u*139.+vec3(b*3.2));
    float granules=large*.49+e*.28+b*.17+g*.14;
    float heat=sat((granules-.20)*1.54)*(.65+.44*mu);
    vec3 ball=mix(vec3(.36,.012,.007),vec3(1.64,.191,.012),smoothstep(.16,.46,heat));
    ball+=vec3(.7,.60,.19)*smoothstep(.40,.69,heat);
    ball+=vec3(.75,.63,.54)*smoothstep(.61,.90,heat);
    ball*=.88+.3*g;
    c=mix(c,ball+.073*glow,1.-smoothstep(.996,1.005,limb));
  }
  float screen=smoothstep(.54,.79,depth)*smoothstep(.48,.65,cloud);
  return c*mix(vec3(1.),vec3(.19,.045,.025),screen);
}
// Triangular flake facets: linear interpolation within alternating half-cells.
// The second component tags the particular lamella that is catching the light.
vec2 plates(vec2 p){
  p.x+=.52*p.y;
  vec2 i=floor(p),f=fract(p);
  vec2 corner=vec2(step(1.,f.x+f.y));
  float a=rnd(i+corner).x,b=rnd(i+vec2(0,1)).x,c=rnd(i+vec2(1,0)).x;
  return vec2(a*abs(1.-f.x-f.y)+b*abs(f.y-corner.y)+c*abs(f.x-corner.x),a);
}
struct Slab {float z;float vein;float ice;float flake;float density;};
Slab sampleSlab(vec3 p){
  vec3 w=vec3(fractal(3.5*p+7.),fractal(3.1*p-3.),fractal(4.4*p+23.))-.5;
  vec3 q=p+.195*w;
  // Shear and bifurcation in local coordinates, not painted on the image plane.
  float warp=fractal(q*6.4+13.);
  float grit=fractal(q*39.);
  float grit2=fractal(q*92.+42.);
  float cleft=.76*q.x-.51*q.y+.18*q.z+.22*(warp-.5)+.043*(grit-.5);
  float drift=cleft+.158*sin(q.y*6.-.4)+.03*sin(q.y*18.);
  float fork=cleft-.132-.249*sin(q.y*3.1+2.0);
  float convergence=min(abs(drift),min(abs(fork)+.18*max(q.y+.07,0.),abs(cleft+.35)-.12*min(0.,q.y)));
  float seam=exp(-convergence*17.);
  float crystal=exp(-abs(fork-.025)*11.)+.59*exp(-abs(drift+.078)*8.);
  float vein=exp(-convergence*240.)*(.25+1.31*smoothstep(.26,.68,grit));
  float crack=abs(fractal(q*12.+4.)-.54);
  vein+=pow(seam,1.45)*exp(-crack*113.)*(.17+.98*grit2);
  float micro=fractal(q*235.);
  vec2 plane=vec2(q.x+q.z*.31,q.y-.33*q.z);
  vec2 plate=plates(rot(-.59)*plane*vec2(17.,39.)+w.xy*1.5);
  vec2 facets=plates(rot(.25)*plane*vec2(45.,107.)+.65*w.xy);
  float stone=fractal(q*8.+31.);
  float crest=1.-ridge(stone);
  float rib=1.-ridge(fractal(q*15.5+3.25*stone));
  float extrusion=pow(crest,4.)*.63+.51*pow(rib,4.);
  float grainF=grit*.35+grit2*.25+micro*.16;
  float lamina=abs(sin(dot(q,vec3(-54.,102.,9.))+52.*stone+12.*grit+micro));
  float shelf=smoothstep(.27,.67,plate.x);
  float basin=smoothstep(.49,.70,warp)*.72;
  float peaks=extrusion*(1.-basin)+.41*shelf+.38*stone;
  // Thin striations follow the local cleavage only in selected ledges.
  float band=dot(p,vec3(-.57,.85,.32))+.032*stone+.008*grit+.055*plate.x;
  float scratches=fractal(vec3(band*865.,p.x*81.,p.z*53.));
  float striae=smoothstep(.30,.69,grit2)*smoothstep(.24,.72,plate.x);
  float z=.56*peaks+(.105*scratches-.048)*striae+.67*grainF+.044*lamina*(1.-shelf)+.22*facets.x;
  z+=.34*exp(-abs(convergence-.039)*30.)-.41*seam;
  float ice=sat(crystal)*smoothstep(.18,.88,facets.y+.43*plate.y-.1);
  return Slab(z,vein,ice,shelf*.62+facets.x*.38,grit2*.29+peaks*.71+.54*(scratches-.5)*striae);
}
vec3 crust(vec3 N,vec3 V,vec3 L,float radiusPx){
  vec3 p=N;
  p.yz=rot(spin.y)*p.yz; p.xz=rot(spin.x)*p.xz;
  Slab s=sampleSlab(p);
  // Bump in the projected tangent plane, faded where relief goes subpixel.
  float mu=max(0.,dot(V,N));
  float k=min(33.,radiusPx*.013)*smoothstep(.02,.56,mu);
  // Take a finite height differential for each pixel. GPU 2x2 quad differences
  // of high-frequency heights otherwise make the facets look tiled at 1x.
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 t=vec3(sampleSlab(p+dx).z-s.z,sampleSlab(p+dy).z-s.z,0.);
  vec3 M=normalize(N-k*(t-N*dot(t,N)));
  vec3 H=normalize(L+V);
  float rim=1.-mu;
  float incidence=dot(L,N);
  float extended=smoothstep(-.19,.19,incidence);
  float lit=max(dot(M,L),0.);
  float direct=extended*(.084+.91*lit);
  float ao=.25+.75*smoothstep(.45,1.2,s.density);
  vec3 slate=vec3(.087,.111,.15)*(.38+.74*s.density+.65*s.flake)*ao;
  vec3 c=slate*(.054+.51*max(0.,dot(normalize(vec3(-.6,.9,.32)),M)));
  c+=slate*vec3(2.29,1.13,.63)*direct;
  float sparkle=pow(max(0.,dot(M,H)),37.);
  c+=vec3(1.,.59,.27)*extended*(.81*sparkle+.074*pow(lit,4.))*(.14+s.flake)*ao;
  float grazing=pow(rim,3.);
  c+=vec3(.20,.44,.77)*(.095*grazing+.26*pow(rim,10.));
  c+=vec3(1.,.46,.15)*extended*(1.33*grazing+1.03*pow(rim,17.));
  // A cool, oblique inspection lamp models non-emissive facet return.
  vec3 lamp=normalize(vec3(-.69,.62,.42));
  float lampIn=max(0.,dot(lamp,M));
  float spec=pow(max(dot(M,normalize(lamp+V)),0.),15.);
  float iridescence=pow(s.ice,1.14)*(.38*lampIn+2.7*spec)*(.24+s.flake)*ao;
  vec3 irid=mix(vec3(.058,.204,.92),vec3(.24,.77,1.),smoothstep(.2,.65,s.flake+mu*.17));
  vec3 veins=vec3(2.35,.62,.027)*s.vein+vec3(.64,.71,.37)*pow(sat(s.vein),3.3);
  c+=irid*iridescence+veins;
  if(lens==1)c=slate*(.09+.15*lampIn)+irid*iridescence*1.7+slate*direct;
  if(lens==2)c=vec3(.012,.009,.022)+slate*(.12+.14*lit)+veins*1.46;
  if(lens==3){
    float h=smoothstep(.73,1.16,s.z);
    c=mix(vec3(.022,.07,.129),vec3(.15,.56,.55),h);
    c=mix(c,vec3(.99,.81,.48),smoothstep(1.105,1.368,s.z));
    c*=.25+.98*lampIn;
    c+=.12*vec3(.62,.84,.93)*smoothstep(.81,.98,cos(24.*s.z));
  }
  return c;
}
void main(){
  vec2 uv=gl_FragCoord.xy/res;
  vec2 px=gl_FragCoord.xy/res.y;
  vec2 offset=px-camera.xy*vec2(res.x/res.y,1.);
  // Stereographic lens: circles stay circular even near the edge of a wide frame.
  vec2 d=offset/(2.*camera.z);
  vec3 ray=vec3(2.*d,dot(d,d)-1.)/(1.+dot(d,d));
  vec3 origin=vec3(0.,0.,camera.w);
  float b=dot(origin,ray);
  vec3 near=origin-ray*b;
  float h=1.-dot(near,near);
  vec3 rgb;
  float radiusPx=res.y*2.*camera.z/(camera.w+sqrt(camera.w*camera.w-1.));
  float limb=radiusPx-length(offset)*res.y;
  if(limb>=-.79){
    vec3 N=normalize(near-ray*sqrt(max(0.,h)));
    rgb=crust(N,-ray,normalize(star-N),radiusPx);
    if(limb<.79){
      vec3 back=sky(ray,star-origin,px*900.);
      rgb=mix(back*(lens>0?.23:1.),rgb,smoothstep(-.79,.79,limb));
    }
  }else{
    rgb=sky(ray,star-origin,px*900.);
    if(lens>0)rgb*=.23;
  }
  // Encode highlight headroom for the scatter pyramid.
  color=vec4(sqrt(max(rgb,vec3(0.))*.25),1.);
}`;

const scatter = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 res;
out vec4 color;
vec3 probe(vec2 uv,float l){vec3 c=textureLod(source,uv,l).rgb;return c*c*4.;}
vec3 spread(vec2 uv,float l){
  vec2 h=vec2(.59*exp2(l))/res;
  return .25*(probe(uv+h,l)+probe(uv-h,l)+probe(uv+vec2(h.x,-h.y),l)+probe(uv+vec2(-h.x,h.y),l));
}
void main(){
  vec2 uv=gl_FragCoord.xy/res;
  vec3 raw=probe(uv,0.);
  vec3 halo=.26*spread(uv,1.)+.39*spread(uv,3.)+.34*spread(uv,5.)+.30*spread(uv,7.);
  vec3 light=raw+.47*halo;
  light=light*(1.-.49*dot(uv-.5,uv-.5));
  vec3 film=light*(1.89*light+.36)/(light*(1.83*light+1.18)+.32);
  float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  color=vec4(pow(max(vec3(0.),film),vec3(.76))+.011*dust,1.);
}`;

function link(gl,fragment){
  const p=gl.createProgram();
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  return p;
}

function makeField(){
  // Green stores the next z slice of red: two trilinear samples, one read.
  const pixels=new Uint8Array(512*512*4);
  let x=12930753;
  for(let i=0;i<pixels.length;i++){
    x^=x<<13;x^=x>>>17;x^=x<<5;
    pixels[i]=x>>>24;
  }
  for(let i=0;i<512*512;++i){
    const col=(i+73)&511,row=((i>>9)+151)&511;
    pixels[i*4+1]=pixels[(row*512+col)*4];
  }
  return pixels;
}

export function createOptics(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
  if(!gl)throw new Error('WebGL 2 不可用');
  const first=link(gl,image),last=link(gl,scatter);
  const target=gl.createFramebuffer(),noise=gl.createTexture(),lighting=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,noise);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,makeField());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D,lighting);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  let w=0,h=0;
  const u=name=>gl.getUniformLocation(first,name);
  return {
    draw({width,height,center,focal,range,star,starRadius,spin,lens}){
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      if(width!==w || height!==h){
        w=canvas.width=width;
        h=canvas.height=height;
        gl.bindTexture(gl.TEXTURE_2D,lighting);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,lighting,0);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('照明缓冲不可用');
      }
      gl.viewport(0,0,w,h);
      gl.useProgram(first);
      gl.bindTexture(gl.TEXTURE_2D,noise);
      gl.uniform2f(u('res'),w,h);
      gl.uniform4f(u('camera'),center[0],1-center[1],focal,range);
      gl.uniform3fv(u('star'),star);
      gl.uniform1f(u('starRadius'),starRadius);
      gl.uniform2fv(u('spin'),spin);
      gl.uniform1i(u('lens'),lens);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,lighting);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(last);
      gl.uniform2f(gl.getUniformLocation(last,'res'),w,h);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(gl.getError()!==gl.NO_ERROR)throw new Error('成像失败');
    },
    close(){
      gl.deleteFramebuffer(target);gl.deleteTexture(lighting);gl.deleteTexture(noise);
      gl.deleteProgram(first);gl.deleteProgram(last);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
