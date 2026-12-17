import * as T from 'three';
export const id='ori-icegiant',systemId='ancient-gate',route='deep-approach:'+id;
export const latitudes=Object.freeze([35,-15]), rates=Object.freeze([1.25,-.85]);
export function jetPhases(hours){
  if(!Number.isFinite(hours))throw TypeError('finite epoch required');
  return rates.map(v=>v*hours*Math.PI/180);
}
const vertexShader=`
varying vec3 localP,worldN,worldP;
void main(){
  localP=normalize(position);worldN=normalize(mat3(modelMatrix)*normal);
  vec4 p=modelMatrix*vec4(position,1.);worldP=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragmentShader=`
uniform vec2 shifts,jetLatitude;
uniform vec3 star,localStar;
varying vec3 localP,worldN,worldP;
float sq(float x){return x*x;}
// Integer angular frequencies make every cloud layer continuous at longitude ±π.
float billows(float a,float b){
 return .5*sin(11.*a+5.*sin(3.*a-18.*b)+9.*b)+.27*sin(23.*a+55.*b+2.3*cos(5.*a+14.*b))+
 .15*cos(41.*a-71.*b+1.9*sin(12.*a-21.*b))+.08*sin(87.*a+142.*b+1.3*cos(17.*a-73.*b));
}
vec3 train(float lon,float lat,float mid,float phase,float harmonic,float seed){
 float a=lon-phase, spine=mid+.041*sin(3.*a+seed)+.017*cos(7.*a+seed*.8);
 float y=lat-spine,q=harmonic*a+seed+.34*sin(3.*a-seed);
 float x=atan(sin(q),cos(q))/harmonic;
 float eddy=exp(-sq(x/.20)-sq(y/.070)),angle=1.8*eddy,cs=cos(angle),sn=sin(angle);
 vec2 curl=vec2(x*cs-y*sn,x*sn+y*cs);
 float grain=billows(a,lat),core=exp(-sq(curl.x/.103)-sq((curl.y-.013*grain)/.034));
 float edge=exp(-sq((sqrt(sq(x/.123)+sq(y/.048))-1.)/.24));
 float wake=exp(-sq((y-.030*sin(q-.6)-.007*grain)/.016))*(.62+.38*cos(q-.75));
 float tow=exp(-sq((y+.063+.020*sin(2.*q))/.012))*(.50+.50*cos(q+.8));
 return vec3(core,edge,.91*wake+.53*tow);
}
void main(){
 vec3 p=normalize(localP),n=normalize(worldN),v=normalize(cameraPosition-worldP);
 float lon=atan(p.z,p.x),lat=asin(clamp(p.y,-1.,1.)),g=billows(lon,lat);
 float y=lat+.029*g+.022*sin(3.*lon+15.*lat);
 float bands=.5+.5*cos(18.*y+1.12*sin(8.*y));
 float threads=.5+.5*cos(87.*y+.7*g+sin(13.*lon+23.*lat));
 vec3 ink=mix(vec3(.009,.024,.105),vec3(.028,.138,.258),bands)+vec3(.01,.032,.055)*threads*bands;
 ink=mix(ink,vec3(.055,.152,.246),.63*smoothstep(.86,1.48,abs(lat)));
 vec3 a=train(lon,lat,jetLatitude.x,shifts.x,6.,.81), b=train(lon,lat,jetLatitude.y,shifts.y,5.,2.24);
 ink=mix(ink,vec3(.32,.63,.73),clamp(.37*a.y+.82*a.z,0.,.94));
 ink=mix(ink,vec3(.84,.86,.67),clamp(.94*a.x,0.,1.));
 ink=mix(ink,vec3(.21,.40,.71),clamp(.59*b.y+.86*b.z,0.,.95));
 ink=mix(ink,vec3(.58,.79,.86),clamp(b.x,0.,1.));
 float ndl=dot(n,star),mu=max(0.,dot(n,v)),light=.078+.92*pow(max(ndl,0.),.64);
 // Ray-plane intersection in native ring-equatorial frame / unit sphere.
 float s=abs(localStar.y)>.0001?-p.y/localStar.y:-1., r=length((p+s*localStar).xz);
 float ring=(s>0.?1.:0.)*smoothstep(1.32,1.38,r)*(1.-smoothstep(2.32,2.42,r));
 light*=1.-ring*(.18+.13*sq(cos(90.*r)));
 vec3 col=ink*light+vec3(.014,.064,.100)*pow(1.-mu,2.55)*smoothstep(-.38,.58,ndl);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const owners=new WeakSet();
export function createNativeEffect(ctx={}){
 const {body,radius}=ctx;
 if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route||!Number.isFinite(radius)||radius<=0||!body?.isObject3D||owners.has(body))return null;
 const mesh=body.userData.planetBody,source=body.userData.sunDir;
 if(!mesh?.isMesh||!mesh.material||!source?.isVector3||source.lengthSq()<1e-10)return null;
 const uniforms={shifts:{value:new T.Vector2(...jetPhases(0))},jetLatitude:{value:new T.Vector2(...latitudes.map(v=>v*Math.PI/180))},
 star:{value:new T.Vector3()},localStar:{value:new T.Vector3()}};
 const orig=mesh.material,q=new T.Quaternion();
 const mat=new T.ShaderMaterial({name:'OrionGate: tracked cloud trains',vertexShader,fragmentShader,uniforms});
 let mode=0,closed=false;
 function update(){if(closed)return;uniforms.star.value.copy(source).normalize();mesh.getWorldQuaternion(q);
   uniforms.localStar.value.copy(uniforms.star.value).applyQuaternion(q.invert());}
 function getReadout(){if(closed)return null;
   const [n,s]=uniforms.shifts.value.toArray().map(v=>+(v*180/Math.PI).toFixed(3)),shear=+(n-s).toFixed(3);
   return {mode,hours:mode*16,northEastDeg:n,southEastDeg:s,shearDeg:shear,
     label:'虚构云迹 · '+(mode?'+16 h':'基准 0 h')+'　北纬35° '+(n>0?'+':'')+n+'° / 南纬15° '+s+'°　相对漂移 '+shear+'°'};}
 function setMode(m){if(closed||(m!==0&&m!==1))return null;mode=m;uniforms.shifts.value.set(...jetPhases(m*16));return getReadout();}
 function dispose(){if(closed)return;closed=true;if(mesh.material===mat)mesh.material=orig;mat.dispose();owners.delete(body);}
 mesh.material=mat;owners.add(body);update();return {update,dispose,setMode,toggle:()=>setMode(1-mode),getReadout};
}
