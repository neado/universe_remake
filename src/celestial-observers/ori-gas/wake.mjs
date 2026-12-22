import {side,parcels} from './wake-coefficients.mjs';
import {displacement} from './model.mjs';
const rad=Math.PI/180;
// Longitudes & latitudes are body-relative, never camera or screen coordinates.
// Uneven counterrotating tips in one jet shear front, not an overlay tied to HUD.
export const tips=Object.freeze([
  Object.freeze({lon:-50,lat:3,eastRadius:7.4,northRadius:6.2,spin:.83,depth:.0032}),
  Object.freeze({lon:-36,lat:6,eastRadius:9.0,northRadius:7.6,spin:-.91,depth:.0039}),
]);
export const centreLon=(t,h)=>rad*(t.lon+displacement(t.lat,h));
let maps;
export function unpackParcel(packet){
  const buf=atob(packet),dst=new Uint8Array(side*side*4);let i=0,k=0;
  while(i<buf.length){
    const ctrl=buf.charCodeAt(i++),count=(ctrl&127)+1,end=k+4*count;
    if(end>dst.length)throw Error('Invalid wake packet');
    if(ctrl>=128){for(;k<end;k+=4){dst[k+2]=128;dst[k+3]=128;}}
    else{if(i+count*4>buf.length)throw Error('Incomplete wake packet');for(;k<end;k++)dst[k]=buf.charCodeAt(i++);}
  }
  if(k!==dst.length)throw Error('Short wake field');return dst;
}
export function wakeMaps(T){
  if(!maps)maps=parcels.map(p=>{
    const x=new T.DataTexture(unpackParcel(p),side,side,T.RGBAFormat);
    x.wrapS=x.wrapT=T.ClampToEdgeWrapping;x.generateMipmaps=true;x.minFilter=T.LinearMipmapLinearFilter;
    x.magFilter=T.LinearFilter;x.colorSpace=T.NoColorSpace;x.flipY=false;x.needsUpdate=true;
    return x;
  });
  return maps;
}
const f=x=>Number(x).toFixed(9);
function jetCall(t,index){
  const lat=t.lat*rad,rx=t.eastRadius*rad,ry=t.northRadius*rad;
  return `wakeSheet(wake${index},vec2((mod(lon-wakeLon.${index===0?'x':'y'}+PI,2.*PI)-PI)*${f(Math.cos(lat))},(n.y-${f(Math.sin(lat))})/${f(Math.cos(lat))}),vec2(${f(rx)},${f(ry)}),${f(t.spin)},${f(t.depth)},${f(Math.cos(lat))},look,n,L,east,north,col);`;
}
export const wakeUniformsGLSL='uniform sampler2D wake0,wake1;uniform vec2 wakeLon;';
export const wakeFunctionsGLSL=`
vec2 wakeRot(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(c*q.x-s*q.y,s*q.x+c*q.y);}
void wakeSheet(sampler2D field,vec2 xy,vec2 radius,float turn,float height,float c0,vec2 look,vec3 n,vec3 L,vec3 e,vec3 north,inout vec3 pigment){
 vec2 z=xy/radius;float s=dot(z,z);
 // Guard contains even the largest upper-layer sightline. All boundary texels
 // are neutral, including gutters; independent mip chains avoid cross-tip bleed.
 if(s>1.38)return;
 float age=epoch/36.;
 float a=-turn*age*pow(max(1.-s,0.),2.);
 vec2 q=wakeRot(z,a);
 vec4 lo=texture2D(field,clamp(q*.5+.5,0.,1.));
 // Higher cloud is sampled at its actual displaced sightline. Convert viewer
 // tangent direction to this area's equal-area chart before normalized radius.
 float scl=sqrt(max(1.-n.y*n.y,.0001));
 vec2 chartMetric=vec2(c0/scl,scl/c0);
 vec2 zu=(xy+look*chartMetric*height*1.48)/radius;float su=dot(zu,zu);
 vec2 qu=wakeRot(zu,-turn*age*pow(max(1.-su,0.),2.));
 float cirrus=texture2D(field,clamp(qu*.5+.5,0.,1.)).g;
 if(max(lo.r,cirrus)<.001)return;
 // Pull back the baked tangent gradient through the inverse area-preserving
 // twist (rotation alone would point the shaded edge the wrong way).
 vec2 gg=(lo.ba*255.-128.)*(14./127.);
 vec2 grad=wakeRot(gg,-a)+2.*z*(2.*turn*age*max(1.-s,0.))*dot(gg,vec2(-q.y,q.x));
 vec2 slope=height*grad*chartMetric/radius;slope/=sqrt(1.+dot(slope,slope)/.36);
 vec3 normal=normalize(n-e*slope.x-north*slope.y);
 float relief=clamp(dot(normal,L)-dot(n,L),-.42,.42);
 // Replace the obscured part of the lower deck by finite cloudy columns. A
 // separate, broken crest softly obscures the bank, not an emissive contour.
 float lower=1.-exp(-1.48*lo.r),upper=1.-exp(-1.10*cirrus);
 vec3 bank=mix(vec3(.060,.170,.222),vec3(.38,.48,.46),lo.r);
 bank*=1.+.94*relief;
 pigment=mix(pigment,bank,lower);
 vec3 ice=mix(vec3(.36,.51,.52),vec3(.68,.71,.61),cirrus);
 pigment=mix(pigment,ice*(1.+.46*relief),upper);
}`;
export const wakeShadeGLSL=`
 // No added work on the high-latitude main eyewall or outside this jet latitude.
 if(n.y>-.083&&n.y<.262){
  vec2 look=vec2(dot(E,east),dot(E,north))/(.42+.58*max(0.,dot(E,n)));
  ${jetCall(tips[0],0)}
  ${jetCall(tips[1],1)}
 }`;
