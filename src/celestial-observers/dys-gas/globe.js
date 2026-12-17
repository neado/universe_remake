import {INNER,OUTER,POLAR,MARK,MODES,density} from './model.js';

// Equatorial frame: +Z north, +X radial through the spoke, units of one
// equatorial radius. Both meshes consume this same optical-depth strip.
const vertexShader=`
uniform float uHeliosRadius;
varying vec3 P,eye;
void main(){
 P=position/uHeliosRadius;
 vec3 v=cameraPosition-modelMatrix[3].xyz;
 eye=vec3(dot(v,modelMatrix[0].xyz),dot(v,modelMatrix[1].xyz),dot(v,modelMatrix[2].xyz))/uHeliosRadius;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const shared=`
varying vec3 P,eye;
uniform sampler2D uRingTau;
uniform vec3 uPrimary;
uniform float uSpokePhase;
const float polar=${POLAR};
vec3 sun(){
 if(uSpokePhase<0.)return uPrimary;
 float e=radians(18.),h=radians(7.);
 float a=radians(-77.)+acos(clamp((cos(radians(uSpokePhase))-sin(e)*sin(h))/(cos(e)*cos(h)),-1.,1.));
 return vec3(cos(a)*cos(h),sin(a)*cos(h),sin(h));
}
float optical(float r){
 float x=(r-${INNER})/(${OUTER-INNER});
 return texture2D(uRingTau,vec2(x,.5)).r*2.1;
}
float bell(float x,float w){x/=w;return exp(-x*x);}
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11569,.13787));q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`;
const ringFragment=shared+`
uniform float uSpokeDust;
// A single patch with a ragged centre, a sheared edge and two much
// narrower filaments. All rotate with the physical ring plane, not screen UV.
float cloud(vec2 p,float r){
 vec2 q=vec2(r-${MARK},p.y);
 float f=n(q*vec2(26.,115.))-.5,h=n(q*vec2(72.,280.))-.5;
 float y=q.y-.085*q.x-.52*q.x*q.x+.015*f+.004*h;
 float w=.031+.014*f+.014*sin(35.*q.x+.9);
 float core=bell(q.x,.136)*bell(y,w);
 float tail=.49*bell(q.x+.032,.127)*bell(y+.066-.143*q.x,.014);
 float fan=.42*bell(q.x-.069,.073)*bell(y-.071+.089*q.x,.026);
 float curl=.34*bell(q.x+.128,.064)*bell(y+.13+.181*q.x,.015);
 float clumps=.38*bell(q.x-.048,.054)*bell(y+.115,.044);
 float soot=(core+tail+fan+curl+clumps)*(1.+.55*f+.36*h+.21*sin(279.*y+.8*f));
 return min(1.,soot)*smoothstep(1.48,1.6,r)*(1.-smoothstep(1.894,1.95,r))*step(0.,p.x);
}
void main(){
 vec3 L=sun(),V=normalize(eye-P);
 float r=length(P.xy),tau=optical(r);
 if(tau<.003)discard;
 vec3 U=normalize(vec3(L.xy,L.z/polar));
 float t=max(0.,-dot(P,U));
 float lit=smoothstep(.979,1.016,length(P+t*U));
 float mu=max(.021,abs(V.z)),inc=max(.011,abs(L.z));
 float alpha=1.-exp(-tau/mu);
 float opacity=(1.-exp(-tau*(1./mu+1./inc)))/max(.016,alpha);
 float striae=1.+.15*cos(r*94.+3.8*cos(r*20.))+.052*sin(r*308.)+
   (1.-smoothstep(.001,.006,fwidth(r)))*(.085*cos(r*642.+1.1*sin(73.*r))+.044*sin(1118.*r));
 float grain=.79+.27*n(vec2(481.*r,44.*P.y))+.15*n(P.xy*246.);
 float strands=.61*bell(r-1.572,.0024)+.32*bell(r-1.692,.0026)+.41*bell(r-1.727,.0018)
   +.46*bell(r-1.811,.0025)+.48*bell(r-1.883,.004)+.28*bell(r-1.895,.0017)+.34*bell(r-2.091,.009);
 grain*=1.-(1.-smoothstep(.002,.011,fwidth(r)))*strands;
 vec3 dye=mix(vec3(.35,.298,.343),vec3(.87,.583,.326),smoothstep(1.47,1.74,r));
 dye=mix(dye,vec3(.6,.586,.516),smoothstep(1.91,2.16,r));
 dye=mix(dye,vec3(.22,.32,.415),smoothstep(2.33,2.47,r));
 vec3 rgb=dye*striae*grain*(.94+.24*tau)*opacity*(.05+1.45*inc/(mu+inc));
 if(L.z*V.z<0.)rgb*=.17+.8*exp(-tau/inc);
 // Approximate transfer through a diffuse veil. Line-of-sight extinction
 // is strongest for a grazing view. The source term grows toward forward
 // scatter (-L dot V); angular weights are illustrative, not radiometry.
 float ca=dot(L,V),tauD=.36*uSpokeDust*cloud(P.xy,r);
 float veil=1.-exp(-tauD/mu);
 float source=.086+.93*(1.-smoothstep(-.22,.175,ca))+1.65*pow(max(0.,-ca),5.);
 vec3 glow=vec3(.332,.483,.637)*source;
 rgb=mix(rgb,glow,veil)*(.025+.975*lit);
 gl_FragColor=vec4(rgb,min(.995,alpha));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const globeFragment=shared+`
uniform float uJetDrift;
vec2 twist(vec2 x,vec2 c,vec2 scale,float a){
 vec2 d=(x-c)/scale;
 float w=a*exp(-dot(d,d));
 return c+scale*(mat2(cos(w),sin(w),-sin(w),cos(w))*d);
}
// Smooth 3D noise via two decorrelated lattice slices: avoid collapsing
// a sphere into a plane at the centre meridian of the survey.
float filament(vec3 v){
 float z=floor(v.z),f=fract(v.z);f=f*f*(3.-2.*f);
 vec2 plane=v.xy+vec2(32.37,76.34)*z;
 return mix(n(plane),n(plane+vec2(32.37,76.34)),f)-.5;
}
vec3 weather(vec3 q){
 // Periodic longitude input avoids a meridian seam. Vortices advect
 // all octaves of the jet texture together rather than painting ovals.
 float l=atan(q.y,q.x)+uJetDrift,b=asin(clamp(q.z,-1.,1.));
 vec2 p=vec2(mod(l+3.14159265,6.28318531)-3.14159265,b);
 vec3 slow=vec3(cos(l)*cos(b),sin(l)*cos(b),sin(b));
 float shear=filament(slow*vec3(21.,21.,45.));
 float plume=filament(slow*vec3(33.,33.,79.)+shear*2.5);
 float eddy=filament(slow*vec3(80.,80.,176.)+plume*1.7);
 float small=filament(slow*vec3(144.,144.,309.)+eddy*1.8);
 p+=vec2(.003*shear+.002*eddy,.002*plume+.001*small);
 p=twist(p,vec2(-.36,.325),vec2(.39,.127),-4.9);
 p=twist(p,vec2(-.94,.256),vec2(.167,.073),2.6);
 p=twist(p,vec2(-1.52,-.193),vec2(.39,.12),3.7);
 p=twist(p,vec2(-1.2,.551),vec2(.32,.137),3.1);
 p=twist(p,vec2(.54,-.41),vec2(.31,.096),-4.);
 vec2 uv=vec2(sin(p.x),cos(p.x))*cos(p.y);
 float a=n(uv*7.+p.y*19.)-.5,c=n(uv*19.+p.y*54.+2.9*a)-.5;
 float d=n(uv*42.+p.y*168.+2.8*c)-.5,f=n(uv*123.+p.y*392.+2.4*d)-.5;
 float y=p.y+.005*plume+.004*eddy+.038*a+.027*c+.009*d+.004*f+.012*cos(p.x*8.-17.*p.y);
 float stripe=.46+.21*sin(39.*y+.88*cos(y*19.))+.11*sin(78.*y+1.6*sin(y*13.))
   +.066*cos(167.*y+2.9*d)+.034*cos(358.*y+f)+.21*a+.34*c+.18*d+.12*f;
 float umber=.89*bell(y-.157,.11)+.76*bell(y+.203,.069)+.67*bell(y-.48,.087)+.7*bell(y+.57,.09);
 vec3 base=mix(vec3(.87,.67,.444),vec3(.274,.11,.068),clamp(umber+.33*c+.26*d,0.,1.));
 vec3 chalk=vec3(.92,.847,.721);
 vec3 gas=mix(base, chalk,.56*bell(y-.313,.063)+.46*bell(y+.065,.052));
 gas=mix(gas,vec3(.093,.157,.184),.84*smoothstep(.57,1.12,abs(y)));
 float relief=clamp(.13*shear+.19*plume+.155*eddy+.075*small,-.25,.26);
 return gas*(.34+.98*clamp(stripe,0.,1.)+relief);
}
void main(){
 vec3 L=sun(),V=normalize(eye-P),N=normalize(vec3(P.xy,P.z/(polar*polar)));
 float side=dot(N,L),limb=pow(clamp(1.-dot(N,V),0.,1.),3.7);
 float safe=max(.003,abs(L.z));
 float ringR=length(P.xy-P.z*L.xy/(L.z<0.?-safe:safe));
 float shadow=step(.003,abs(L.z))*step(.0,-P.z*L.z)*(1.-exp(-optical(ringR)/safe));
 float day=pow(max(0.,side),.67);
 vec3 albedo=weather(normalize(vec3(P.xy,P.z/polar)));
 vec3 lit=albedo*(.007+.067*smoothstep(-.14,.14,side)+1.23*day*(1.-.92*shadow));
 lit+=vec3(.175,.22,.285)*limb*(.037+.49*day);
 gl_FragColor=vec4(lit,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function buildHeliosSpokes(T,spec,star){
 const group=new T.Group(),rig=new T.Group(),r=spec.radius;
 group.position.fromArray(spec.pos);
 rig.rotation.set(...spec.ringTilt);group.add(rig);
 const samples=2048,data=new Uint8Array(samples*4);
 for(let i=0;i<samples;i++){
  const val=Math.round(255*Math.min(1,density(INNER+(OUTER-INNER)*(i+.5)/samples)/2.1));
  data.set([val,val,val,255],i*4);
 }
 const strip=new T.DataTexture(data,samples,1);
 strip.generateMipmaps=true;strip.magFilter=T.LinearFilter;strip.minFilter=T.LinearMipmapLinearFilter;strip.needsUpdate=true;
 const local=rig.quaternion.clone().invert();
 const sharedUniforms={uHeliosRadius:{value:r},uRingTau:{value:strip},uPrimary:{value:star.clone().sub(group.position).normalize().applyQuaternion(local)},uSpokePhase:{value:-1}};
 const dust={value:1},time={value:0};
 const sphere=new T.SphereGeometry(r,152,112);sphere.rotateX(Math.PI/2);sphere.scale(1,1,POLAR);
 const body=new T.Mesh(sphere,new T.ShaderMaterial({vertexShader,fragmentShader:globeFragment,uniforms:{...sharedUniforms,uJetDrift:time}}));
 const ring=new T.Mesh(new T.RingGeometry(r*INNER,r*OUTER,352),new T.ShaderMaterial({vertexShader,fragmentShader:ringFragment,uniforms:{...sharedUniforms,uSpokeDust:dust},transparent:true,depthWrite:false,side:T.DoubleSide}));
 ring.material.forceSinglePass=true;
 rig.add(body,ring);group.userData.planetBody=body;
 const api={
  mode:null,
  get dust(){return dust.value===1;},
  setMode(key){
   if(!Object.hasOwn(MODES,key))return false;
   this.mode=key;sharedUniforms.uSpokePhase.value=MODES[key][0];time.value=0;return true;
  },
  setDust(present){dust.value=Number(Boolean(present));},
  reset(){this.mode=null;sharedUniforms.uSpokePhase.value=-1;dust.value=1;}
 };
 group.userData.heliosSpokes=api;
 return {group,ring,body,disposables:[strip,ring.geometry,ring.material,body.geometry,body.material],
  update(elapsed,sun){
   if(sun)sharedUniforms.uPrimary.value.copy(sun).applyQuaternion(local);
   if(!api.mode)time.value=elapsed*.008;
  }};
}
