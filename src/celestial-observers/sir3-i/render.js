// Canis I · Broken Crown. Coordinates, relief, scale and lighting are fiction.
// Pose: latitude, longitude; placements use fractions of width/height, radius in frame heights.
// Lighting: direction to the star in camera space. Each stop is an independent orbital study.
export const views = Object.freeze([
  {id:'survey',short:'环升',title:'蓝环升起',description:'冰崖掠过视野下缘。沿着弯曲的脊线，寻找断环盆地缺失的一角。',
   pose:[-.97,.18],moon:[.31,2.22,1.68],planet:[.644,.342,.268,.29,.209],light:[-.88,.47,-.18],sun:[.15,.34]},
  {id:'basin',short:'盆地',title:'断环盆地',description:'中央峰环与外侧阶地之间，是被撞击压低的暗色坑底。',
   pose:[.09,.20],moon:[.576,.68,1.19],planet:null,light:[-.85,.47,.285]},
  {id:'limb',short:'弦月',title:'冰质弦月',description:'晨昏线上，越过阴影的孤峰比周围的坑底先迎来日出。',
   pose:[-.20,.91],moon:[.59,.471,.392],planet:null,light:[-.65,.34,-.72],sun:[.158,.34]},
  {id:'ringpass',short:'凌越',title:'掠过星环',description:'冰月的暗影轮廓遮住一段亮环。两者只是视线重叠。',
   pose:[-.21,.57],moon:[.415,.40,.176],planet:[.71,.43,.613,.47,.249],light:[-.74,.44,-.52]},
  {id:'relief',short:'等高',title:'冰面高差',description:'由深蓝谷底到琥珀峰顶，每条等高线代表相同的模型高差。',
   pose:[.24,.09],moon:[.53,.49,.438],planet:null,light:[-.73,.54,.48],map:true},
  {id:'scarps',short:'极隙',title:'极区裂隙',description:'沿平行的沟槽向北追踪，查看它们与旧坑壁相交的位置。',
   pose:[.717,-.66],moon:[.45,.902,1.39],planet:null,light:[.914,.39,.22]},
  {id:'shadow',short:'暗面',title:'夜面伴照',description:'母星的冷光勾出背光面的起伏。亮度为艺术增强，不是实测。',
   pose:[-.08,-1.38],moon:[.71,.66,.523],planet:[.245,.289,.17,-.41,.38],light:[-.36,.23,-.94],bounce:1},
  {id:'depart',short:'离轨',title:'远离冰月',description:'回望断环盆地。星环属于远方的天狼星 III，不属于这颗冰月。',
   pose:[.11,.33],moon:[.36,.443,.342],planet:[.796,.255,.118,-.43,.22],light:[-.72,.37,.52]},
].map(v=>Object.freeze(v)));

const TAU = Math.PI * 2;
const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function smooth(lo,hi,n) {
  const v=clamp((n-lo)/(hi-lo));
  return v*v*(3-2*v);
}

// Relief is made once, not re-rolled for each shot. Work in an equirectangular
// atlas with local longitude compensation so medium craters stay round.
function sculpt(w,h) {
  let seed = 166579;
  const random = () => ((seed = Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const rand = Float32Array.from({length: 65536},()=>random()-.5);
  function noise(x,y) {
    const u=Math.floor(x),v=Math.floor(y);
    let a=x-u,b=y-v;
    a=a*a*(3-2*a); b=b*b*(3-2*b);
    const i=(v&255)*256,j=((v+1)&255)*256,p=u&255,q=(u+1)&255;
    return (1-b)*((1-a)*rand[i+p]+a*rand[i+q])+b*((1-a)*rand[j+p]+a*rand[j+q]);
  }
  const z=new Float32Array(w*h), gray=new Float32Array(w*h);
  const perRad=w/TAU;
  for(let y=0;y<h;y++) {
    const polar=smooth(0,90,Math.min(y,h-1-y));
    for(let x=0;x<w;x++) {
      const i=y*w+x;
      const wx=noise(x/128,y/128), wy=noise(x/64+47,y/64);
      const u=x+22*wy, v=y+26*wx;
      const n=noise(u/32,v/32), m=noise(u/16,v/16);
      const g=noise((x+11*n)/8,(y+8*m)/8), d=noise(x/4,y/4), t=noise(x/2,y/2);
      z[i]=polar*(wx*7+wy*4+n*2.6+m*1.4+g*.73+d*.38+t*.165+(random()-.5)*.096);
      gray[i]=.63+polar*(wx*.21+wy*.17+n*.11+m*.07+g*.09+d*.06+t*.04+(random()-.5)*.085);
    }
  }
  function crater(lon,lat,r,strength,main=false) {
    const cx=(.5+lon/TAU)*w,cy=(.5+lat/Math.PI)*h, stretch=Math.max(.32,Math.cos(lat));
    const scale=r<8?1.36:1.61, bound=scale*r, base=random()*31;
    const deep=strength*Math.min(.237*r,19);
    const minY=Math.max(0,Math.floor(cy-bound)), maxY=Math.min(h-1,Math.ceil(cy+bound));
    const minX=Math.floor(cx-bound/stretch), maxX=Math.ceil(cx+bound/stretch);
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++) {
      const u=(x-cx)*stretch/r,v=(y-cy)/r;
      let q=Math.sqrt(u*u+v*v);
      if(q>scale)continue;
      const i=y*w+((x+w)%w);
      const fray=noise(x*.19+base,y*.19),rock=noise(x*.53,y*.53+base);
      const age=main?0:smooth(.04,.94,noise(.018*x,.018*y)+.52);
      const warp=noise(x*4/r+base,y*4/r)*(.095+.095*age)+fray*.041+rock*.013;
      q+=warp;
      const rim=smooth(.7,.961,q)*(1-smooth(.97,1.29,q));
      const bowl=1-smooth(.58,.955,q);
      const field=1-smooth(.55,1.5,q);
      const rough=clamp(.55+fray*.8+rock*.35);
      let elevation=.385*rim-.618*bowl;
      let fresh=.14*rim-.124*bowl+.09*fray+.06*rock;
      if(main) {
        const angle=Math.atan2(v,u);
        const edge=1-smooth(.09,.33,Math.abs(angle+.50+.085*Math.cos(22*q)));
        const flutes=noise(base+14*u/(q+.01),21*v/(q+.01));
        const fractured=clamp((.72+1.3*flutes)+.29*Math.sin(7*angle));
        const crown=smooth(.145,.296,q)*(1-smooth(.31,.421,q))*fractured;
        const terrace=smooth(.46,.62,q)*(1-smooth(.62,.711,q));
        const shelf=smooth(.656,.72,q)*(1-smooth(.75,.82,q));
        const spray=(1-smooth(1,1.6,q))*smooth(.85,1,q)*Math.max(0,noise(27*u/(q+.02),27*v/(q+.02)));
        elevation+=.48*crown+.205*terrace+.15*shelf+.19*rim*flutes+.11*rough*(rim+crown)-.53*edge*rim;
        fresh+=.15*crown+.11*terrace+.44*spray-.25*edge*rim;
      } else if(r>14) {
        elevation+=.39*(1-smooth(.02,.26,q))*rough;
      }
      const weather=1-age*.78;
      z[i]=z[i]*(1-.48*bowl*weather)+deep*elevation*(.84+.31*rough)*weather;
      gray[i]+=strength*field*fresh*weather;
    }
  }
  crater(.26,.19,perRad*.345,1.15,true);
  crater(.72,.54,perRad*.13,.93);
  crater(-.205,-.21,perRad*.15,.99);
  crater(.58,.025,perRad*.082,1);
  crater(-.92,.82,perRad*.19,1.11);
  const grades=[[47,77,24],[21,47,98],[9,21,350],[4,9,1960],[1.52,4,10400]];
  for(const [low,high,count] of grades) for(let i=0;i<count;i++) {
    const lon=(random()-.5)*TAU,lat=Math.asin(random()*2-1);
    if(Math.abs(lat)>1.33)continue;
    const inCrown=Math.hypot(lon-.26,lat-.19)<.46;
    if((inCrown&&high>21)||(inCrown&&random()<.64))continue;
    crater(lon,lat,low+random()*(high-low),.56+.57*random());
  }
  // Pale ejecta filaments and a depressed floor crossing the collapsed rim.
  // Material and elevation share radial erosion, not a texture pasted on top.
  for(let y=Math.floor(.39*h);y<h*.79;y++)for(let x=Math.floor(.391*w);x<w*.7;x++) {
    const u=(x/perRad-Math.PI-.26)*.982, v=y/perRad-Math.PI/2-.19;
    const r=Math.hypot(u,v), a=Math.atan2(v,u);
    if(r>.76||r<.006)continue;
    const i=y*w+x;
    const ridge=noise(x/14,y/14)*.27+noise(x/5,y/5)*.11;
    const rays=noise(54*u/r+ridge*2.4,54*v/r+ridge*3.1);
    const dust=smooth(.3,.37,r)*(1-smooth(.363,.697,r));
    const sweep=smooth(.249,.49,rays+.085*noise(15*u/r,15*v/r));
    const rail=.26*(1-Math.cos(2*a));
    const broken=(1-smooth(.017,.092,Math.abs(a+.53+ridge*.25)))*smooth(.166,.318,r)*(1-smooth(.357,.56,r));
    const flow=smooth(.072,.12,r)*(1-smooth(.233,.315,r));
    z[i]+=dust*.62*sweep-4.4*broken+flow*(2.75*ridge+.92*noise(x/34,y/34)-rail);
    gray[i]+=dust*.165*sweep-.071*broken+.038*flow*noise(x/27,y/27);
  }
  // Offset, sinuous half-grabens crossing the northern impact field.
  for(let y=Math.floor(h*.55);y<h*.92;y++)for(let x=w>>2;x<w*.59;x++) {
    const u=x/perRad-Math.PI,v=y/perRad-Math.PI/2;
    const base=v-.84-.41*(u+.55)-.066*Math.sin(u*8)-.02*Math.sin(u*25);
    const d=base+.016*noise(x*.05,y*.05)+.006*noise(x*.24,y*.24);
    const k=(1-smooth(.51,1.01,Math.abs(u+.61)))*smooth(.22,.51,v);
    const i=y*w+x;
    for(const offset of [-.116,-.063,-.034,.043,.051,.143]) {
      const dist=(d-offset*(1+.17*Math.cos(15*u+offset*3)))*perRad;
      const trench=1-smooth(.2,3.6,Math.abs(dist));
      const ridge=1-smooth(1,5.6,Math.abs(dist+4));
      z[i]+=k*(1.63*ridge-2.97*trench);
      gray[i]+=k*(.09*ridge-.21*trench);
    }
  }
  const texels=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++) {
    const factor=1/Math.max(.3,Math.cos((y/h-.5)*Math.PI));
    for(let x=0;x<w;x++) {
      const i=y*w+x, p=4*i;
      const dx=(z[y*w+(x+1)%w]-z[y*w+(x-1+w)%w])*.5*factor;
      const dy=(z[Math.min(w*h-1,i+w)]-z[Math.max(0,i-w)])*.5;
      const seam=smooth(0,17,Math.min(x,w-1-x));
      texels[p]=Math.round(255*clamp(.5+z[i]/48*seam));
      texels[p+1]=Math.round(255*clamp(.5+dx*.42*seam));
      texels[p+2]=Math.round(255*clamp(.5+dy*.42*seam));
      texels[p+3]=Math.round(255*clamp(.63+(gray[i]-.63)*seam,.18,.97));
    }
  }
  return texels;
}

const glHeader=`#version 300 es
precision highp float;
precision highp int;
uniform vec2 screen;
uniform vec3 light;
uniform vec3 moon;
uniform vec3 planet;
uniform vec2 ring;
uniform vec2 star;
uniform mat3 view;
uniform sampler2D land;
uniform float bounce;
uniform bool survey;
uniform bool preview;
const float TAU=6.28318530718;
const float radius=2304.0/TAU;
float sat(float x){return clamp(x,0.,1.);}
mat2 turn(float t) {float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
     mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float field(vec2 p) {
  float v=0.; float a=.5;
  for(int k=0;k<6;k++){
    v+=a*noise(p);p=mat2(1.792,-.97,.97,1.792)*p+vec2(71.4,22.6);a*=.505;
  }
  return v;
}
`;
const skyVertex=`void main() {
   vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
   gl_Position=vec4(p*2.-1.,0.,1.);
}`;

const skyFragment=`out vec4 frag;

vec3 stars(vec2 p,float size,float odds) {
  vec2 g=floor(p/size);float v=hash(g+31.);
  if(v<odds)return vec3(0.);
  vec2 shift=vec2(hash(g+17.),hash(g+9.));
  vec2 d=p-(g+.1+.8*shift)*size;float r=length(d);
  float brightness=pow((v-odds)/(1.-odds),5.);
  float core=exp(-r*r/(.32+.89*brightness));
  float spike=exp(-min(abs(d.x),abs(d.y))*3.7-r*.24);
  return mix(vec3(.55,.76,1.),vec3(1.,.81,.61),shift.x)*
    ((.24+brightness)*core+brightness*(.36*exp(-r*.65)+.19*spike));
}
vec3 space(vec2 p) {
  vec2 a=turn(-.59)*p;
  float f=field(a*vec2(2.,5.)+1.9);
  float dust=field(a*vec2(5.,9.)+f*3.);
  float fine=field(a*vec2(16.,36.)+dust*2.);
  float plume=exp(-3.9*abs(a.y-.19+.31*(f-.5)));
  float warm=smoothstep(.38,.76,dust);
  float wash=plume*(.35+1.75*f*f)*(.3+fine);
  vec3 c=vec3(.006,.011,.026)+mix(vec3(.043,.10,.17),vec3(.20,.102,.072),warm)*wash;
  vec2 pixels=p*1080.;
  c+=stars(pixels,16.,.6)*(.31+plume*.36)+stars(pixels+120.,61.,.70)*1.37;
  c+=stars(pixels*.95,7.,.47)*(.06+.3*plume*warm);
  return c;
}

// The planet and the annulus share one axis in observer space. Intersections
// are evaluated separately so front and back arcs are never painter-sorted.
float density(float r) {
  float a=smoothstep(1.23,1.36,r)*(1.-smoothstep(1.51,1.55,r))*.38;
  a+=smoothstep(1.53,1.59,r)*(1.-smoothstep(1.85,1.875,r));
  a+=smoothstep(1.91,1.916,r)*(1.-smoothstep(2.054,2.066,r))*.67;
  a+=smoothstep(2.077,2.083,r)*(1.-smoothstep(2.087,2.093,r))*.85;
  a+=smoothstep(2.17,2.195,r)*(1.-smoothstep(2.201,2.206,r))*.39;
  a+=smoothstep(2.266,2.273,r)*(1.-smoothstep(2.275,2.28,r))*.56;
  float grain=noise(vec2(r*112.,1.))*.73+noise(vec2(327.*r,1.))*.27;
  return a*(.52+.57*grain);
}
vec3 giant(vec3 bg,vec2 uv) {
  vec2 p=turn(-ring.x)*uv;
  vec3 L=vec3(turn(-ring.x)*light.xy,light.z);
  float s=ring.y,c=sqrt(1.-s*s);
  vec3 axis=vec3(0,c,s);
  float d=length(p);
  float edge=1./(screen.y*planet.z);
  vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
  float mu=dot(n,L);
  vec3 rgb=bg;
  vec3 atm=mix(vec3(.12,.38,.71),vec3(.68,.88,1.),sat(mu*1.3));
  rgb+=atm*(.2*exp(-max(0.,d-1.)*34.)+.66*exp(-max(0.,d-1.)*162.))*smoothstep(-.31,.65,mu);
  if(d<1.+edge) {
    float lat=dot(n,axis);
    float lon=atan(n.x,n.z*c-n.y*s);
    vec2 q=vec2(lon*.36,lat);
    // Jet shears advect fine cloud over broader storm belts.
    float low=field(q*vec2(6.,16.));
    vec2 curl=q+vec2(.067*sin(37.*lat)+low*.029,.041*(low-.5));
    float strands=field(curl*vec2(43.,106.));
    float jet=lat+.042*(low-.5)+.013*(strands-.5);
    float turbulence=field(vec2(lon*2.,jet*33.));
    float band=.5+.27*sin(16.*jet+.3)+.14*sin(41.*jet+.78)+.07*sin(98.*jet);
    float t=sat(.47*band+.69*turbulence+.38*(strands-.5)-.028);
    vec3 base=mix(vec3(.029,.096,.19),vec3(.091,.45,.598),smoothstep(.10,.56,t));
    base=mix(base,vec3(.873,.962,.99),smoothstep(.50,.89,t));
    base+=vec3(.22,.11,.015)*pow(1.-abs(lat),8.);
    float ndl=pow(max(0.,mu),.62);
    float denom=dot(axis,L);
    if(abs(denom)>.001) {
      float reach=-lat/denom;
      if(reach>0.) {
        vec3 plane=n+L*reach;
        float shadow=density(length(plane));
        ndl*=exp(-2.32*shadow);
      }
    }
    float limb=pow(1.-n.z,3.);
    vec3 body=base*(.032+ndl*1.28)+vec3(.009,.02,.046);
    body+=atm*(.054+.94*limb)*smoothstep(-.28,.62,mu);
    rgb=mix(rgb,body,1.-smoothstep(1.-edge,1.+edge,d));
  }
  float z=-p.y*c/s;
  vec3 pos=vec3(p,z);
  float r=length(pos);
  float dr=max(.0005,fwidth(r))*.82;
  if(r>1.21 && r<2.31 && (d>=1.||z>n.z)) {
    // Finite footprint over the fine edge filaments, not dashed single samples.
    float opt=0.;
    for(int i=0;i<6;i++)opt+=density(r+dr*((float(i)+.5)/6.-.5))/6.;
    float u=max(0.,-dot(pos,L));
    float attenuation=.066+.934*smoothstep(.98,1.036,length(pos+L*u));
    float scatter=.53+.4*(1.-L.z);
    vec3 tint=mix(vec3(.39,.58,.72),vec3(1.,.87,.65),smoothstep(1.2,1.92,r));
    float pattern=.77+.19*noise(vec2(75.*r,14.))+.16*noise(vec2(319.*r,93.));
    vec3 glow=tint*scatter*pattern*attenuation;
    rgb=mix(rgb,glow,1.-exp(-opt*(.9+.47/s)));
  }
  return rgb;
}
void main(){
  vec2 uv=gl_FragCoord.xy/screen;
  vec2 aspect=vec2(screen.x/screen.y,1.);
  vec2 p=(uv-.5)*aspect;
  vec3 color=space(p);
  if(planet.z>0.)color=giant(color,(uv-planet.xy)*aspect/planet.z);
  if(star.x>=0.) {
    vec2 r=(uv-star)*aspect;
    float d=length(r);
    vec2 e=turn(.48)*r;
    float crossGlow=exp(-min(abs(e.x),abs(e.y))*490.-d*17.);
    float spec=exp(-abs(r.y)*760.-abs(r.x)*6.);
    color+=vec3(1.,.675,.391)*(.12*exp(-6.5*d)+.33*exp(-18.*d)+.69*exp(-d*73.)+
          .37*spec+.62*crossGlow);
    color+=vec3(1.,.93,.781)*(3.6*exp(-d*148.)+.0064/max(.001,d)*exp(-d*2.1));
  }
  color*=max(.46,1.-.16*dot(p,p));
  frag=vec4(color+(hash(gl_FragCoord.xy)-.5)*.008,1.);
}`;

const moonVertex=`
out vec2 uv;
out vec3 surface;
out vec3 east;
out vec3 north;
void main() {
  int i=gl_VertexID;
  uv=vec2(float(i%1153)/1152.,float(i/1153)/576.);
  vec2 a=(uv-.5)*vec2(TAU,TAU*.5);
  vec3 N=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
  vec3 E=vec3(cos(a.x),0.,-sin(a.x));
  east=view*E; north=view*cross(N,E); surface=view*N;
  float offset=(textureLod(land,uv,0.).r-.5)*48./radius;
  vec3 pt=surface*(1.+offset);
  vec2 xy=moon.xy+pt.xy*moon.z*vec2(screen.y/screen.x,1.);
  gl_Position=vec4(xy*2.-1.,-pt.z*.92,1.);
}`;
const moonFragment=`
in vec2 uv;
in vec3 surface;
in vec3 east;
in vec3 north;
out vec4 frag;
float illuminated(float height,float ndl,vec2 slope) {
  if(preview)return smoothstep(-.1,.12,ndl);
  if(ndl < -.23)return 0.;
  if(ndl > .72)return 1.;
  float visibility=1.;
  float dist=1.8;
  // Compare each ridge to the incoming ray. Higher surface curvature
  // lets the ray clear distant terrain; this is a local horizon estimate.
  for(int k=0;k<9;k++) {
    vec2 q=uv+slope*(dist/vec2(2304,1152));
    float height2=(textureLod(land,q,float(k)*.25).r-.5)*48.;
    float gap=height+dist*ndl+.5*dist*dist/radius-height2;
    visibility=min(visibility,smoothstep(-.24-dist*.027,.08+dist*.022,gap));
    dist*=1.64;
  }
  return visibility;
}
void main(){
  vec4 tex=texture(land,uv);
  vec3 N=normalize(surface);
  vec2 slopes=(tex.gb-.5)/.42;
  vec2 cell=uv*vec2(2304.,1152.);
  float detail=noise(cell*2.1);
  float chips=abs(noise(cell*.996+noise(cell*.423)*1.57)-.5);
  float dust=noise(cell*.27);
  float small=1.-smoothstep(.46,2.2,length(fwidth(cell)));
  slopes+=small*(.118+.31*chips+.17*length(slopes))*(vec2(detail,noise(cell*1.8+9.))-.5);
  vec3 normal=normalize(N-east*slopes.x-north*slopes.y);
  float h=(tex.r-.5)*48.;
  float ndl=dot(N,light);
  vec2 march=vec2(dot(east,light)/max(.24,sin(uv.y*TAU*.5)),dot(north,light));
  float shadow=illuminated(h,ndl,march);
  float diffuse=max(0.,dot(normal,light));
  float direct=shadow*pow(diffuse,.66);
  float rough=length(slopes);
  float ambient=.046+.203*max(0.,normal.y+.21)+.103*max(0.,normal.x);
  float occlusion=.54+.46*smoothstep(-8.,3.,h);
  float reflection=pow(max(0.,dot(normal,normalize(vec3(-.67,.57,.52)))),1.6);
  float albedo=tex.a+.071*(dust-.5)+(.096*(detail-.5)+.113*(chips-.16))*small;
  vec3 mineral=mix(vec3(.47,.534,.611),vec3(.976,.931,.856),smoothstep(.31,.78,albedo));
  float contrast=smoothstep(.3,.9,albedo);
  vec3 blue=vec3(.29,.60,.917);
  vec3 indirect=blue*(ambient+reflection*(.084+.37*bounce))*occlusion;
  vec3 key=mix(vec3(1.07,.755,.49),vec3(1.,.983,.93),smoothstep(-.07,.46,ndl));
  vec3 color=mineral*albedo*(key*direct*1.59+indirect)+vec3(.002,.006,.013);
  float glaze=pow(max(0.,dot(normal,normalize(light+vec3(0,0,1)))),35.);
  color+=key*shadow*(.091+.18*contrast)*glaze;
  // Smooth shoulder: preserve texture in sunlit highlands.
  const float knee=.58;
  color=min(vec3(knee),color)+.42*(1.-exp(-max(vec3(0),color-knee)/.42));
  if(survey) {
    float mark=abs(fract(h*.5+.5)-.5);
    float aa=fwidth(h)*.5;
    float iso=(1.-smoothstep(.023,.05+aa,mark))*(1.-smoothstep(.16,.62,aa));
    vec3 chart=mix(vec3(.028,.13,.29),vec3(.27,.75,.81),smoothstep(-11.,.5,h));
    chart=mix(chart,vec3(.98,.59,.17),smoothstep(0.,6.2,h));
    color=chart*(.44+.69*max(0.,dot(normal,light)))*(1.-iso*.39);
  }
  frag=vec4(color+(hash(gl_FragCoord.xy)-.5)*.009,1.);
}`;
function program(gl,vertex,fragment) {
  const prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,glHeader+src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(prog,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  const slot={};
  const count=gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<count;i++){
    const name=gl.getActiveUniform(prog,i).name;
    slot[name]=gl.getUniformLocation(prog,name);
  }
  return {prog,slot};
}

function landMesh(gl,step) {
  const buffer=gl.createBuffer();
  const nx=1152/step,ny=576/step;
  const indices=new Uint32Array((2*(nx+1)+1)*ny);
  let i=0;
  for(let y=0;y<ny;y++) {
    for(let x=0;x<=nx;x++){
      const bottom=(y*1153+x)*step;
      indices[i++]=bottom+step*1153;
      indices[i++]=bottom;
    }
    indices[i++]=0xffffffff;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  return {buffer,count:indices.length};
}

const engines=new WeakMap();
export function releaseCanis(canvas) {
  const engine=engines.get(canvas);
  if(!engine)return;
  const {gl,mesh,texture,sky,rock}=engine;
  for(const level of mesh)gl.deleteBuffer(level.buffer);gl.deleteTexture(texture);
  gl.deleteProgram(sky.prog);gl.deleteProgram(rock.prog);
  engines.delete(canvas);
}
function startEngine(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('Canis I 需要 WebGL 2');
  const sky=program(gl,skyVertex,skyFragment),rock=program(gl,moonVertex,moonFragment);
  const mesh=[landMesh(gl,1),landMesh(gl,2),landMesh(gl,6)],texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2304,1152,0,gl.RGBA,gl.UNSIGNED_BYTE,sculpt(2304,1152));
  gl.generateMipmap(gl.TEXTURE_2D);
  const engine={gl,mesh,texture,sky,rock};
  engines.set(canvas,engine);
  return engine;
}
export function drawCanis(canvas,v,{yaw=0,pitch=0,zoom=1,preview=false,relief=false}={}) {
  const ratio=Math.min(preview?560/canvas.clientWidth:2,canvas.ownerDocument.defaultView.devicePixelRatio,2320/canvas.clientWidth,1600/canvas.clientHeight);
  const w=Math.floor(canvas.clientWidth*ratio),h=Math.floor(canvas.clientHeight*ratio);
  if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const {gl,mesh,sky,rock}=engines.get(canvas)??startEngine(canvas);
  gl.viewport(0,0,w,h);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const lat=clamp(v.pose[0]+pitch,-1.49,1.49),lon=v.pose[1]+yaw;
  const x=Math.cos(lon),z=Math.sin(lon),c=Math.cos(lat),s=Math.sin(lat);
  const portrait=w/h<.98;
  const [cx,cy,r]=v.moon;
  const comp=portrait?Math.min(1.1,1.47*w/h):1;
  const size=r*comp*(portrait&&v.id==='depart'?.862:1);
  const horizon=cy-r;
  const my=(portrait ? (r<.7?.39+.54*(cy-.48):horizon-.035+size) : cy);
  const mx=portrait?.5+.63*(cx-.5):cx;
  const lunarX=portrait&&v.id==='depart'?.435:mx;
  const lunarY=portrait&&v.id==='depart'?.46:my;
  const unit=1/Math.hypot(...v.light);
  gl.useProgram(sky.prog);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  const p=v.planet;
  if(p) {
    gl.uniform3f(sky.slot.planet,portrait?.5+.51*(p[0]-.5):p[0],1-p[1]+(portrait?(v.id==='depart'?.094:.047):0),p[2]*comp);
    gl.uniform2f(sky.slot.ring,p[3],p[4]);
  }else gl.uniform3f(sky.slot.planet,0,0,-1);
  gl.uniform2f(sky.slot.star,v.sun?.[0]??-1,1-(portrait&&v.id==='survey'?.187:(v.sun?.[1]??0)));
  gl.uniform2f(sky.slot.screen,w,h);
  gl.uniform3fv(sky.slot.light,v.light.map(t=>t*unit));
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.useProgram(rock.prog);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.uniformMatrix3fv(rock.slot.view,false,[x,-s*z,c*z,0,c,s,-z,-s*x,c*x]);
  gl.uniform2f(rock.slot.screen,w,h);
  gl.uniform3fv(rock.slot.light,v.light.map(t=>t*unit));
  gl.uniform3f(rock.slot.moon,.5+(lunarX-.5)*zoom,.5+(.5-lunarY)*zoom,size*zoom);
  gl.uniform1i(rock.slot.survey,relief);
  gl.uniform1i(rock.slot.preview,preview);
  gl.uniform1f(rock.slot.bounce,v.bounce??0);
  const level=mesh[preview?2:(size*h*zoom>900?0:1)];
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,level.buffer);
  gl.drawElements(gl.TRIANGLE_STRIP,level.count,gl.UNSIGNED_INT,0);
}
