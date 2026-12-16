import {INNER,OUTER,OBLATE,MODES,depthAt} from './model.js';

const globeV=`
uniform vec3 sunDir; uniform float radius;
varying vec3 radial,surfN,relSun,relEye;
void main(){
 radial=position/radius;surfN=normal;
 vec3 X=normalize(modelMatrix[0].xyz),Y=normalize(modelMatrix[1].xyz),Z=normalize(modelMatrix[2].xyz);
 vec3 eye=cameraPosition-modelMatrix[3].xyz;
 relEye=vec3(dot(eye,X),dot(eye,Y),dot(eye,Z))/radius;
 relSun=vec3(dot(sunDir,X),dot(sunDir,Y),dot(sunDir,Z));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const globeF=`
uniform sampler2D ringDepth;
varying vec3 radial,surfN,relSun,relEye;
float hs(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+23.33);return fract((p.x+p.y)*p.z);}
float nz(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+1.),f.x),f.y),f.z);
}
float g(float x,float c,float w){float d=(x-c)/w;return exp(-d*d);}
float wrapped(float a){return atan(sin(a),cos(a));}
void main(){
 vec3 q=normalize(vec3(radial.x,radial.y/${OBLATE},radial.z));
 vec3 L=normalize(relSun),N=normalize(surfN),V=normalize(relEye-radial);
 float lat=asin(clamp(q.y,-1.,1.)),lon=atan(q.x,q.z);
 float wave=.020*sin(4.*lon+8.*lat)+.015*sin(8.*lon-13.*lat);
 float noiseA=nz(q*vec3(8.,25.,8.));
 float filaments=nz(q*vec3(28.,148.,28.)+vec3(0.,6.*noiseA,0.));
 float small=nz(q*vec3(59.,272.,59.));
 float b=lat+wave+.043*(noiseA-.5);
 float lightDeck=.65*g(b,-.10,.16)+.42*g(b,.29,.12)+.34*g(b,-.54,.12);
 float stormX=wrapped(lon-2.12)/.58, stormY=(lat-.105)/.104;
 float sx=stormX+.21*stormY+(.18*sin(stormY*4.3)+.17*(filaments-.5));
 float sy=stormY-.16*sin(stormX*2.)+.12*(noiseA-.5);
 float sr=length(vec2(sx,sy)),theta=atan(sy,sx);
 float arc=.68+.32*sin(theta+1.95*sr);
 float swirl=g(sr,.77,.27)*arc*(.63+.23*sin(12.*sr+theta*1.7)+.17*filaments);
 float lane=.12*cos(22.*b+3.*filaments)+.068*sin(55.*b)+.029*cos(133.*b+2.*small);
 float contrast=(filaments-.5)*.21+(small-.5)*.073;
 float density=clamp(.26+.54*lightDeck+lane+contrast+.24*swirl-.12*g(sr,0.,.53),0.,1.);
 vec3 cool=mix(vec3(.038,.034,.060),vec3(.325,.265,.356),density);
 vec3 warm=mix(vec3(.104,.068,.077),vec3(.48,.338,.305),density);
 float blush=.88*g(b,.045,.162)+.30*g(b,-.44,.073)+.36*swirl;
 vec3 deck=mix(cool,warm,clamp(blush,0.,.91));
 float mu=dot(N,L), daytime=max(0.,mu), limb=pow(1.-max(0.,dot(N,V)),3.0);
 float radialShadow=1.;
 if(radial.y*L.y<0. && abs(L.y)>.018){
  float r=(length(radial.xz-radial.y*L.xz/L.y)-${INNER})/${OUTER-INNER};
  if(r>0.&&r<1.)radialShadow=1.-.45*(1.-exp(-3.2*texture2D(ringDepth,vec2(r,.5)).r/max(.12,abs(L.y))));
 }
 deck*=.041+.118*smoothstep(-.13,.11,mu)+1.28*pow(daytime,.76)*radialShadow;
 deck+=vec3(.123,.110,.206)*limb*(.11+.58*sqrt(daytime));
 gl_FragColor=vec4(deck,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const ringV=`
varying vec2 R;varying vec3 P,C,N;
void main(){
 R=position.xy;P=(modelMatrix*vec4(position,1.)).xyz;
 C=modelMatrix[3].xyz;N=normalize(modelMatrix[2].xyz);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const ringF=`
uniform sampler2D ringDepth;uniform float radius,opticsMode;uniform vec3 sunDir;
varying vec2 R; varying vec3 P,C,N;
void main(){
 float r=(length(R)/radius-${INNER})/${OUTER-INNER};
 float footprint=max(fwidth(r),.00055);
 float tau=3.3*(.54*texture2D(ringDepth,vec2(r,.5)).r+.23*(texture2D(ringDepth,vec2(r-footprint*.71,.5)).r+texture2D(ringDepth,vec2(r+footprint*.71,.5)).r));
 if(tau<.0018)discard;
 vec3 L=normalize(sunDir),V=normalize(cameraPosition-P);
 float nv=dot(N,V),nl=dot(N,L),mu=max(.065,abs(nv));
 bool native=opticsMode<.5,reflection=native?nv*nl>=0.:opticsMode<1.5;
 float muSun=native?max(.065,abs(nl)):.50;
 float a=1./muSun,b=1./mu,d=abs(a-b);
 float ir=(1.-exp(-tau*(a+b)))*b/(a+b);
 float it=exp(-min(a,b)*tau)*(d<.003?tau:(1.-exp(-d*tau))/d)*b;
 float shadow=1.;
 float q=dot(P-C,L);
 if(native&&q<0.)shadow=mix(.105,1.,smoothstep(.96,1.055,length(P-C-q*L)/radius));
 float azimuth=atan(R.y,R.x);
 float ribbon=.93+.095*sin(9.*azimuth+12.*r)+.052*cos(15.*azimuth+21.*r);
 float micro=1.+(1.-smoothstep(.0011,.005,footprint))*(.074*cos(r*415.+sin(azimuth*8.)*.56)+.034*sin(r*693.));
 float I=(reflection?1.22*ir:1.76*it)*shadow*ribbon*micro;
 // A neutral attenuation floor obeys the same column for all optical comparisons.
 float alpha=clamp(1.-exp(-tau/mu),.012,.96);
 vec3 tint=mix(vec3(.60,.69,.81),vec3(.90,.73,.58),smoothstep(.19,.40,r)*(1.-.38*smoothstep(.57,.84,r)));
 vec3 rgb=tint*I/max(.012,alpha);
 if(opticsMode>2.5){
  vec3 label=mix(vec3(.09,.55,.67),vec3(.99,.79,.48),smoothstep(.08,2.4,tau));
  rgb=label*.70;alpha=clamp(sqrt(tau)*.87,.024,.98);
 }
 gl_FragColor=vec4(rgb,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function buildDepth(T){
 const size=1024, texels=new Uint8Array(size*4);
 for(let i=0;i<size;i++){
  const d=Math.round(Math.min(1,depthAt((i+.5)/size)/3.3)*255);
  texels.set([d,d,d,255],i*4);
 }
 const tex=new T.DataTexture(texels,size,1); tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex;
}
export function buildCarinaGas(T,w,star){
 const group=new T.Group(),center=new T.Vector3(...w.pos),L=star.clone().sub(center).normalize();
 group.position.copy(center);
 const ringDepth=buildDepth(T);
 const tilt=new T.Euler(...w.ringTilt),disposables=[ringDepth];
 const equator=new T.Group();equator.rotation.copy(tilt);equator.rotateX(Math.PI*.5);group.add(equator);
 const geometry=new T.SphereGeometry(w.radius,128,88);geometry.scale(1,OBLATE,1);
 const globeMat=new T.ShaderMaterial({vertexShader:globeV,fragmentShader:globeF,uniforms:{
  radius:{value:w.radius},sunDir:{value:L},ringDepth:{value:ringDepth}
 }});
 const body=new T.Mesh(geometry,globeMat);equator.add(body);
 const ringGeometry=new T.RingGeometry(INNER*w.radius,OUTER*w.radius,224);
 const ringMat=new T.ShaderMaterial({vertexShader:ringV,fragmentShader:ringF,transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{
  radius:{value:w.radius},sunDir:{value:L},ringDepth:{value:ringDepth},opticsMode:{value:0}
 }});
 const ring=new T.Mesh(ringGeometry,ringMat);ring.rotation.copy(tilt);group.add(ring);
 disposables.push(geometry,globeMat,ringGeometry,ringMat);
 let mode='native';
 function setMode(next){
  mode=Object.hasOwn(MODES,next)?next:'native';
  ringMat.uniforms.opticsMode.value=MODES[mode][0];
  return mode;
 }
 group.userData.planetBody=body;
 group.userData.sunDir=L;
 group.userData.carinaRing={setMode,mode:()=>mode,reset:()=>setMode('native')};
 return {group,ring,body,disposables,update(_,sun){if(sun)L.copy(sun);}};
}
