/** Cygnus M1 is the fictional moon of cygnus-d; it is not Cygnus X-1 or Messier 1. */
export const CYGD_I=Object.freeze({
  id:'cygd-i', systemId:'cygnus-binary', parentId:'cygnus-d', name:'Cygnus M1',
  route:'atlas-orbit:cygd-i', classification:'fictional',
});
export const matchesCygnusM1=(d={})=>d?.id===CYGD_I.id&&d.systemId===CYGD_I.systemId&&
  d.parentId===CYGD_I.parentId&&d.route===CYGD_I.route&&d.isMoon===true&&!d.procedural;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;
const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=(a)=>{const l=Math.hypot(a[0],a[1],a[2]);return l>1e-9?[a[0]/l,a[1]/l,a[2]/l]:[0,0,1];};
export function hash3(x,y,z){
  let h=(Math.imul(x+23,374761393)+Math.imul(y-17,668265263)+Math.imul(z+91,1597334677))|0;
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(p,f){
  const x=p[0]*f,y=p[1]*f,z=p[2]*f,i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const u=ramp(0,1,x-i),v=ramp(0,1,y-j),w=ramp(0,1,z-k);
  const layer=a=>mix(mix(hash3(i,j,a),hash3(i+1,j,a),u),mix(hash3(i,j+1,a),hash3(i+1,j+1,a),u),v);
  return mix(layer(k),layer(k+1),w);
}

// A tilted, laterally offset wedge: the width, branching, displacement and
// direction of each fault vary independently; no stripe repeated around the globe.
const gauss=(x,a)=>Math.exp(-((x/a)**2));
export const FEATURE=Object.freeze(unit([.37,.23,.90]));
const E=unit(cross([0,1,0],FEATURE)), N=cross(FEATURE,E);
const U=unit(add(E,N,-.69)), V=unit(cross(FEATURE,U));
const landmark=(u,v)=>unit(add(add(FEATURE,U,u),V,v));
const relict=landmark(-.32,-.21);
const older=[
  {center:relict,width:.183},
  {center:landmark(.58,.57),width:.107},
  {center:landmark(.69,.50),width:.045},
  {center:landmark(-.8,.29),width:.071},
  {center:landmark(-.04,-.84),width:.071},
  {center:landmark(-.17,-.92),width:.038},
  {center:landmark(.57,-.38),width:.156},
  {center:landmark(.43,-.55),width:.037},
  {center:landmark(.1,.88),width:.21},
  {center:unit([-.6,.15,-.71]),width:.24},
];
for(let i=0;i<155;i++){
  const y=2*hash3(i,5,9)-1, a=hash3(i,7,12)*2*Math.PI, r=Math.sqrt(1-y*y);
  older.push({center:[Math.cos(a)*r,y,Math.sin(a)*r],width:.021+.112*hash3(i,19,3)**3});
}
// Only evaluate impacts close enough to reach this cell. Coordinates are in
// body space; seams and poles do not duplicate or mirror the belts.
const impacts=Array.from({length:4096},()=>[]);
for(const rock of older){
  const bound=rock.width*1.58;
  const lo=rock.center.map(v=>Math.max(0,Math.floor((v-bound+1)*8)));
  const hi=rock.center.map(v=>Math.min(15,Math.floor((v+bound+1)*8)));
  for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++)
    impacts[x+(y<<4)+(z<<8)].push(rock);
}
const bin=v=>clamp(Math.floor((v+1)*8),0,15);

/** Unit directions, relative relief and simulated reflectance; no real elevation data. */
export function sampleBrokenIce(direction) {
  const p=unit(direction);
  const a=noise(p,2.35)-.5, b=noise(p,6.4)-.5, c=noise(p,14.5)-.5;
  const d=noise(p,33.7)-.5, e=noise(p,71)-.5;
  const province=a+.44*b+.16*c+.085*d+.045*e;
  const escarpment=Math.abs(b+.37*c+.16*d+.067*e);
  const shelf=ramp(-.07,.09,province);
  const ridge=gauss(escarpment,.056)*(.52+.45*shelf+.3*d);
  let height=.011*a+.0053*shelf+.0031*ridge+.0032*b+.0025*c+.0018*d+.0013*e;
  let weather=0,relictRim=0;
  const group=impacts[bin(p[0])+(bin(p[1])<<4)+(bin(p[2])<<8)];
  for(const rock of group){
    const dist=2-2*dot(rock.center,p);
    if(dist>2.49*rock.width*rock.width)continue;
    const r=Math.sqrt(Math.max(0,dist))/rock.width*(1+.065*c+.078*d+.047*e);
    // Broken terrace inside a tight raised lip. Older basins have a central remnant.
    const bowl=1-ramp(.48,.91,r),rim=gauss(r-.981,.087);
    const terrace=gauss(r-.766,.059),apron=ramp(1.48,1,r)*ramp(.98,1.025,r);
    const core=gauss(r,.171)*ramp(.07,.17,rock.width);
    height+=rock.width*(-.078*bowl+.047*rim+.011*terrace+.016*apron+.044*core);
    weather+=.23*rim-.071*bowl+.10*terrace+.09*core+apron*(.058+.12*d+.064*e);
    if(rock.center===relict)relictRim=rim;
  }
  const forward=dot(FEATURE,p);
  let chip=0,hollow=0,scarp=0,crossFault=0,side=0,flank=0,basin=0,salt=0,distance=4;
  if(forward>.03){
    const k=Math.acos(clamp(forward,-1,1))/Math.max(.0001,Math.sqrt(Math.max(0,1-forward*forward)));
    const x=dot(U,p)*k, y=dot(V,p)*k;
    const fade=1-ramp(1.12,1.46,Math.hypot(x,y));
    const cut=x-.075+.34*y+.029*Math.sin(7*y+.7)+.029*c+.014*d+.007*e;
    side=ramp(-.012,.019,cut);
    const reach=fade*(1-ramp(.35,.89,Math.abs(y+.06)));
    crossFault=reach*gauss(cut,.018);
    const front=reach*gauss(cut+.031,.021);
    const offset=.175*side-.071;
    const curve=.058*Math.sin(4.8*x+.45)+.097*x*x-.043*x+.069*c+.025*d+.014*e;
    // Paired main escarpments fork, lose contact and rejoin. Secondary
    // channels open toward opposite poles rather than tracing the primary.
    const v=y-offset-curve;
    const width=.083+.024*Math.cos(7*x+1.3)+.033*b+.021*c;
    const u=v/width;
    distance=clamp(u,-4,4);
    const belt=fade*(1-.83*crossFault)*ramp(-1.38,-.81,x)*(1-ramp(.86,1.36,x));
    const tundra=1-ramp(.16,.42,Math.abs(v));
    const steppe=ramp(-1.1,-.28,u)*(1-ramp(.21,.85,u));
    const gap=gauss(u+.061,.37);
    const iceLip=gauss(u-.84-.27*d,.336);
    const south=gauss(u+1.04+.27*c,.294);
    const slab=.5+.5*ramp(-.14,.08,b+.42*d);
    const split=v-.153+.071*Math.sin(3.6*x)-.088*x*x+.012*d;
    const back=v+.18-.144*x-.052*Math.sin(3*x+.1)+.069*c;
    const fork=gauss(split,.017)*ramp(-1,-.31,x)*(1-ramp(.25,.87,x));
    const spur=gauss(back,.022)*(1-ramp(-.14,.73,x));
    const fissure=(fork+spur)*(.8+.55*d);
    const strand=gauss(back+.044,.019)+gauss(split-.032,.013);
    const faultLip=front*(.65+.4*e);
    basin=steppe*belt;
    hollow=belt*gap;
    scarp=clamp(belt*iceLip*(.95+.42*d)+.4*faultLip);
    flank=clamp(belt*south*(.78+.7*c));
    chip=clamp(belt*(.79*fissure+.32*strand+.36*gauss(u-.34,.16))+.31*crossFault);
    const breakUp=gauss(u+.58,.18)*ramp(-.21,.12,d)+gauss(u-1.48,.27)*slab;
    salt=belt*tundra*(.48+.25*slab+.39*d+.37*e);
    const removal=clamp(belt*(.82*steppe+.28*iceLip+.23*south)+.63*crossFault);
    weather*=1-removal;
    height=height*(1-.48*removal)+belt*(-.013*steppe-.005*gap+.011*iceLip*slab+
      .007*south+.004*strand-.006*fissure+.003*breakUp+.0038*d*tundra)
      +.004*faultLip-.006*crossFault;
  }
  const chalk=clamp(.38+.082*shelf+.147*province+.079*ridge+.094*d+.078*e+weather+
    .184*salt+.305*scarp+.24*flank-.116*basin-.05*hollow-.132*chip-.148*crossFault);
  const blue=clamp(.19+.54*basin+.25*salt+.26*chip-.32*scarp+.16*c);
  const ochre=ramp(-.23,-.49,province)*(1-salt);
  const albedo=[
    clamp(chalk*(1.03-.46*blue+.13*ochre)),clamp(chalk*(1.023+.022*blue-.088*ochre)),
    clamp(chalk*(1.05+.25*blue-.21*ochre)),
  ];
  return {height:height*.74,albedo,hollow,scarp,crossFault,side,relictRim,distance};
}

export function uvDirection(u,v){
  const a=2*Math.PI*u,t=Math.PI*(v-.5), c=Math.cos(t);
  return [-Math.cos(a)*c,Math.sin(t),Math.sin(a)*c];
}
export function surfaceNormal(p0,step=.0027){
  const p=unit(p0), t=unit(cross(Math.abs(p[1])>.999?[0,0,1]:[0,1,0],p)), b=cross(p,t);
  const slope=k=>(sampleBrokenIce(add(p,k,step)).height-sampleBrokenIce(add(p,k,-step)).height)/(2*step);
  return unit(add(add(p,t,-slope(t)),b,-slope(b)));
}

export const CYGNUS_LIGHTS=Object.freeze({
  warm:Object.freeze(unit([-.82,.58,.405])),
  cool:Object.freeze(unit([.82,-.29,-.262])),
});
export const LIGHT_MODES=Object.freeze({
  survey:Object.freeze([1.1,.46]),
  warm:Object.freeze([1,0]),
  cool:Object.freeze([0,1]),
});
const vertexShader=`
varying vec2 vIceUv;
varying vec3 vIceNormal;
varying vec3 vEye;
varying vec3 vTangent;
#ifndef ICE_COMPACT
varying vec3 vFaultCoord;
#endif
void main(){
  vIceUv=uv;
  vIceNormal=normal;
  float a=uv.x*6.28318530718;
  vTangent=vec3(sin(a),0.,cos(a));
  #ifndef ICE_COMPACT
  float z=clamp(dot(normal,vec3(.370037,.230023,.900090)),-.9999,.9999);
  vec2 q=vec2(dot(normal,vec3(.810931,-.552696,-.192138)),
              dot(normal,vec3(.453280,.801009,-.391051)))*acos(z)*inversesqrt(max(.0002,1.-z*z));
  vFaultCoord=vec3(q,z);
  #endif
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vec3 eye=isOrthographic ? vec3(0.,0.,1.) : -mv.xyz;
  vEye=eye*mat3(modelViewMatrix);
  gl_Position=projectionMatrix*mv;
}`;
const fragmentShader=`
uniform sampler2D iceAlbedo;
uniform sampler2D iceTangentNormals;
uniform sampler2D iceRubble;
uniform vec2 iceWeights;
uniform vec3 warmDirection;
uniform vec3 coolDirection;
varying vec2 vIceUv;
varying vec3 vIceNormal;
varying vec3 vEye;
varying vec3 vTangent;
#ifndef ICE_COMPACT
varying vec3 vFaultCoord;
#endif

#ifndef ICE_COMPACT
// All texture derivatives remain in coherent body space. Unlike longitude
// alone this retains detail near the poles without a radial pinching artifact.
vec4 rock(vec3 q,vec3 w){
  vec3 x=texture2D(iceRubble,q.yz).rgb-.5;
  vec3 y=texture2D(iceRubble,q.zx+.37).rgb-.5;
  vec3 z=texture2D(iceRubble,q.xy-.26).rgb-.5;
  return vec4(w.x*vec3(0.,x.xy)+w.y*vec3(y.y,0.,y.x)+w.z*vec3(z.xy,0.),
              dot(w,vec3(x.z,y.z,z.z)));
}

// A signed-distance field packed in the albedo alpha keeps icicle slivers
// legible up close. The same warped coordinate governs broken steps,
// recessed cracks and the weathered face between them, not an emissive overlay.
float edge(float d,float width){
  float a=max(fwidth(d)*.78,width*.99);
  return (1.-smoothstep(width-a,width+a,abs(d)))*min(1.,width/a);
}
void fault(in vec4 large,in vec4 small,float r,
           inout vec3 rockN,inout vec3 albedo){
  const vec3 axis=vec3(.810931,-.552696,-.192138);
  const vec3 side=vec3(.453280,.801009,-.391051);
  float z=vFaultCoord.z;
  vec2 q=vFaultCoord.xy;
  float mask=smoothstep(.24,.69,z);
  float strain=dot(large.xyz,vec3(.35,.26,-.45));
  float u=r+large.w*.54+small.w*.54+strain*.32;
  float cut=q.x-.075+.34*q.y+.029*sin(7.*q.y+.7)+.045*large.w+.024*small.w+.012*strain;
  float delam=smoothstep(.045,.15,abs(cut));
  float crack=edge(cut,.0085)*(1.-smoothstep(.34,.68,abs(q.y)));
  float fracture=edge(cut+.012,.0058)*clamp(.59+2.7*small.w,0.,1.)*(1.-smoothstep(.26,.65,abs(q.y)));
  float plate=abs(u)-.76-.11*sin(11.*q.x)-.23*large.w;
  float pocket=smoothstep(-.105,.062,large.w+.39*small.w+.055*sin(q.x*21.));
  float rim=edge(plate,.114)*(.28+.72*pocket);
  float flake=edge(plate+.213,.036)*pocket;
  float second=edge(plate-.39-.17*sin(q.x*9.+1.),.036)*(1.-pocket);
  float trough=edge(u-.15*sin(15.*q.x),.27);
  float seam=edge(plate+.156,.067)*(.74+.26*pocket)+.42*edge(plate-.152,.079);
  float band=smoothstep(.14,.25,abs(q.x))*(1.-smoothstep(.68,1.,abs(q.x)));
  float slip=u-1.81+.41*sin(q.x*7.+.29);
  float chip=edge(slip,.05)*band*(1.-pocket);
  float split=edge(slip+.106,.051)*band*(1.-pocket);
  float white=mask*(delam*(rim+.56*flake+.52*second+.63*chip)+.78*fracture);
  float shade=mask*clamp(delam*(.69*seam+.41*split+.66*trough)+.84*crack,0.,1.);
  float chute=mask*max(0.,1.-abs(plate)*2.1)*clamp(.44+large.w*2.6,.05,.84);
  float cleft=q.x*124.+3.1*small.w+sin(q.x*34.+u*1.1)+u*1.2;
  float ridges=cos(cleft)*max(.0,1.-fwidth(cleft)*.37);
  rockN+=chute*axis*ridges*.52;
  rockN+=mask*(axis*(.66*fracture-.47*crack)+
      side*sign(u)*delam*(.76*rim-.87*seam+.32*(chip-split)+.28*flake));
  albedo=mix(albedo,vec3(.57,.78,.85),min(1.,white*.82));
  albedo=mix(albedo,vec3(.009,.028,.052),shade*.72);
  albedo*=clamp(1.+chute*(.33*ridges+small.w*3.2),.45,1.52);
}
#endif
float illuminate(vec3 macroN,vec3 N,vec3 L,vec3 V,float shadow){
  float mu=max(0.,dot(N,L));
  float local=max(0.,dot(N,V));
  float daylight=smoothstep(-.065,.08,dot(macroN,L));
  float backscatter=mu/(.42+mu+local);
  return daylight*shadow*(.765*mu+.56*backscatter);
}
void main(){
  vec3 n=normalize(vIceNormal);
  vec3 t=normalize(vTangent);
  vec3 b=normalize(cross(n,t));
  vec4 slope=texture2D(iceTangentNormals,vIceUv);
  vec2 coeff=slope.rg*2.-1.;
  vec4 base=texture2D(iceAlbedo,vIceUv);
  vec3 macroN=t*coeff.x+b*coeff.y+n*sqrt(max(.018,1.-dot(coeff,coeff)));
  #ifndef ICE_COMPACT
  vec3 W=n*n;W*=W;W/=max(dot(W,vec3(1.)),.0001);
  vec4 large=rock(n*1.73,W);
  vec4 small=rock(n*6.87+vec3(.17,.31,.56),W);
  vec4 fine=large+.77*small;
  fault(large,small,base.a*8.-4.,macroN,base.rgb);
  vec3 N=normalize(macroN+fine.xyz*1.42);
  base.rgb*=clamp(1.+fine.w*2.8,.27,1.7);
  #else
  vec3 N=normalize(macroN);
  #endif
  vec3 V=normalize(vEye);
  float w=illuminate(n,N,warmDirection,V,slope.b)*iceWeights.x;
  float c=illuminate(n,N,coolDirection,V,slope.a)*iceWeights.y;
  vec3 light=w*vec3(1.48,1.22,1.02)+c*vec3(.56,1.09,1.62);
  vec3 indirect=vec3(.010,.021,.040);
  vec3 color=base.rgb*(indirect+light);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// A tile of worn relief, not a light or albedo decal. Sampled in three
// object-space planes at different scales, with hardware mip filtering.
function rubbleTile(){
  const size=256, count=size*size, field=new Float32Array(count), ash=new Float32Array(count);
  const index=(x,y)=>(x&255)+((y&255)<<8);
  const at=(x,y)=>field[index(x,y)];
  // Multiscale slopes: smoother plains between bands of angular debris.
  for(let cells=4;cells<=128;cells*=2){
    const mask=cells-1;
    const corner=(x,y)=>hash3(x&mask,y&mask,cells);
    for(let y=0;y<size;y++){
      const v=y*cells/size,j=Math.floor(v),fy=ramp(0,1,v-j);
      for(let x=0;x<size;x++){
        const u=x*cells/size,i=Math.floor(u),fx=ramp(0,1,u-i);
        const n=mix(mix(corner(i,j),corner(i+1,j),fx),mix(corner(i,j+1),corner(i+1,j+1),fx),fy)-.5;
        const k=index(x,y);
        field[k]+=(n+.67*(.25-Math.abs(n)))*Math.pow(8/cells,.78);
        ash[k]+=n*.082;
      }
    }
  }
  // Break up fissures along incomplete polygon edges, without a continuous net.
  const sites=Array.from({length:64},(_,i)=>[hash3(i,12,1),hash3(i,17,2)]);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=index(x,y),u=(x+field[k]*3)/32,v=(y+field[k]*1.7)/32;
    let a=9,b=9;
    for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++){
      const s=sites[(i&7)+8*(j&7)],r=(s[0]+i-u)**2+(s[1]+j-v)**2;
      if(r<a){b=a;a=r;}else if(r<b)b=r;
    }
    const d=Math.sqrt(b)-Math.sqrt(a), edge=gauss(d,.046)*ramp(-.021,.070,ash[k]);
    field[k]-=.18*edge;ash[k]-=.104*edge;
  }
  for(let i=0;i<68;i++){
    const cx=256*hash3(i,23,11),cy=256*hash3(i,33,2),rad=1.45+9*hash3(i,30,4)**4;
    const outer=1.31*rad;
    for(let y=Math.ceil(cy-outer);y<cy+outer;y++)for(let x=Math.ceil(cx-outer);x<cx+outer;x++){
      const k=index(x,y),r=Math.sqrt((x-cx)**2+(y-cy)**2)/rad;
      const pit=1-ramp(.34,.98,r),lip=gauss(r-1,.134);
      field[k]+=rad*(.031*lip-.067*pit);
      ash[k]+=.123*lip-.036*pit;
    }
  }
  const map=new Uint8Array(count*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const p=index(x,y);
    map[p*4]=Math.round(255*clamp(.5+.81*(at(x-1,y)-at(x+1,y))));
    map[p*4+1]=Math.round(255*clamp(.5+.81*(at(x,y-1)-at(x,y+1))));
    map[p*4+2]=Math.round(255*clamp(.5+ash[p]));
    map[p*4+3]=Math.round(255*clamp(.5+.18*field[p]));
  }
  return map;
}

const DEFAULT_WIDTH=512;
let template;
function bake(width){
  const height=width/2, length=width*height;
  const rgb=new Uint8Array(length*4), normals=new Uint8Array(length*4), fields=new Float32Array(length);
  for(let j=0;j<height;j++) for(let i=0;i<width;i++){
    const ix=j*width+i, s=sampleBrokenIce(uvDirection((i+.5)/width,(j+.5)/height));
    fields[ix]=s.height;
    rgb[ix*4+3]=Math.round(255*(.5+s.distance*.125));
    for(let k=0;k<3;k++)rgb[ix*4+k]=Math.round(255*s.albedo[k]);
  }
  const h=(y,x)=>fields[clamp(y,0,height-1)*width+((x%width+width)%width)];
  const step=2*Math.PI/width;
  // Short heightfield horizon search for two fixed object-space lamps.
  // Curvature takes terrain below the local horizon; this is a local
  // approximation, not a shadow map of the host scene.
  const shade=(l,i,j,p,t,b,cosLat)=>{
    const elev=dot(p,l);
    if(elev<=-.066)return 0;
    if(elev>.83)return 1;
    const du=dot(t,l)/cosLat,dv=dot(b,l),z=fields[j*width+i];
    let highest=-1;
    for(let n=1;n<=8;n+=n<3?1:2){
      const u=i+du*n,v=j+dv*n;
      if(v<0||v>=height-1)break;
      const x=Math.floor(u),y=Math.floor(v);
      const q=mix(mix(h(y,x),h(y,x+1),u-x),mix(h(y+1,x),h(y+1,x+1),u-x),v-y);
      const distance=n*step;
      highest=Math.max(highest,(q-z)/distance-.5*distance*(1-elev*elev));
    }
    return .081+.919*ramp(-.15,.05,elev-highest);
  };
  const longitude=Array.from({length:width},(_,i)=>[Math.sin(step*(i+.5)),0,Math.cos(step*(i+.5))]);
  for(let j=0;j<height;j++){
    const lat=step*(j+.5)-Math.PI/2;
    const co=Math.cos(lat),si=Math.sin(lat),cosLat=Math.max(.032,co);
    const uScale=1/(2*step*cosLat);
    const vScale=1/(j===0||j===height-1?step:2*step);
    for(let i=0;i<width;i++){
      const k=(j*width+i)*4;
      const t=longitude[i],p=[-t[2]*co,si,t[0]*co],b=cross(p,t);
      const slope=unit([uScale*(h(j,i-1)-h(j,i+1)),vScale*(h(j-1,i)-h(j+1,i)),1]);
      normals[k]=Math.round(127.5*(1+slope[0]));
      normals[k+1]=Math.round(127.5*(1+slope[1]));
      normals[k+2]=Math.round(255*shade(CYGNUS_LIGHTS.warm,i,j,p,t,b,cosLat));
      normals[k+3]=Math.round(255*shade(CYGNUS_LIGHTS.cool,i,j,p,t,b,cosLat));
    }
  }
  return {width,height,rgb,normals,fields,rubble:rubbleTile()};
}

// SphereGeometry retains the same bounds for gameplay: displacement is
// applied only to its render mesh, never to the catalog or collision radius.
function sculpt(geometry,data){
  const {fields,width,height}=data;
  const position=geometry.attributes?.position, uv=geometry.attributes?.uv;
  if(!position||!uv)return; // lifecycle probes may supply lightweight stand-ins
  const sample=(x,y)=>fields[clamp(y,0,height-1)*width+(x+width)%width];
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i)*width-.5,v=uv.getY(i)*height-.5;
    const x=Math.floor(u),y=Math.floor(v);
    const z=mix(mix(sample(x,y),sample(x+1,y),u-x),mix(sample(x,y+1),sample(x+1,y+1),u-x),v-y);
    const r=1+z*ramp(0,.03,Math.min(uv.getY(i),1-uv.getY(i)));
    position.setXYZ(i,r*position.getX(i),r*position.getY(i),r*position.getZ(i));
  }
  position.needsUpdate=true;
  geometry.computeBoundingSphere();
}

export function prewarmCygnusM1(){template??=bake(DEFAULT_WIDTH);}
export function createCygnusM1Globe(THREE,radius,width=DEFAULT_WIDTH,tier='full'){
  if(tier!=='compact'&&tier!=='full')throw new RangeError('Unexpected detail tier');
  const compact=tier==='compact';
  if(!Number.isFinite(radius)||radius<=0)throw new RangeError('Expected a positive moon radius');
  if(![64,128,256,512,1024].includes(width))throw new RangeError('Unexpected Cygnus M1 texture resolution');
  const useTemplate=width===DEFAULT_WIDTH;
  if(useTemplate)prewarmCygnusM1();
  const data=useTemplate?template:bake(width);
  const texture=(bytes,space,w=data.width,h=data.height)=>{
    const tex=new THREE.DataTexture(useTemplate?bytes.slice():bytes,w,h,THREE.RGBAFormat);
    tex.colorSpace=space; tex.wrapS=THREE.RepeatWrapping;tex.flipY=false;
    tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
  };
  const albedo=texture(data.rgb,THREE.SRGBColorSpace), normal=texture(data.normals,THREE.NoColorSpace);
  const rubble=compact?null:texture(data.rubble,THREE.NoColorSpace,256,256);
  if(rubble)rubble.wrapT=THREE.RepeatWrapping;
  const uniforms={
    iceRubble:{value:rubble},
    iceAlbedo:{value:albedo},iceTangentNormals:{value:normal},
    iceWeights:{value:new THREE.Vector2(...LIGHT_MODES.survey)},
    warmDirection:{value:new THREE.Vector3(...CYGNUS_LIGHTS.warm)},
    coolDirection:{value:new THREE.Vector3(...CYGNUS_LIGHTS.cool)},
  };
  const segments=Math.min(width,compact?96:144);
  const geometry=new THREE.SphereGeometry(radius,segments,segments/2);
  sculpt(geometry,data);
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines:compact?{ICE_COMPACT:1}:{}});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='cygd-i-broken-ice'; mesh.userData.cygnusM1=CYGD_I;
  let mode='survey', released=false, ownedDisposed=false;
  const selectLighting=next=>{
    if(released||typeof next!=='string'||!Object.hasOwn(LIGHT_MODES,next))return false;
    uniforms.iceWeights.value.set(...LIGHT_MODES[next]);mode=next;
    return true;
  };
  material.addEventListener('dispose',()=>{
    if(released)return;released=true;albedo.dispose();normal.dispose();rubble?.dispose();
  });
  const dispose=()=>{
    if(ownedDisposed)return;ownedDisposed=true;
    if(!released)material.dispose();
    geometry.dispose();
  };
  return {mesh,selectLighting,get mode(){return mode;},dispose};
}

/** Standalone observation lifecycle for a caller that owns the mount. A native stage can own the globe directly. */
export function createCygnusM1Observer(THREE,{radius,width,tier}={}){
  let active=null;
  return {
    enter(d){if(active||!matchesCygnusM1(d))return false;active=createCygnusM1Globe(THREE,radius,width,tier);return true;},
    observe(mode){return active?.selectLighting(mode)??false;},
    exit(){if(!active)return false;active.dispose();active=null;return true;},
    get mesh(){return active?.mesh??null;},
    get mode(){return active?.mode??null;},
  };
}

