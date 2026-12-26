import {axes,MODES} from './model.js';

// Four independent, smooth noise channels, one deterministic texture.
// The upper and lower decks have different tangent frames and streamlines.
function noise(T) {
  const n=256,p=new Uint8Array(n*n*4);
  let s=0x5b9c29d4;
  for(let i=0;i<p.length;i++){
    s^=s<<13;s^=s>>>17;s^=s<<5;p[i]=s>>>24;
  }
  const tex=new T.DataTexture(p,n,n,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  return tex;
}
const vertexShader=`
varying vec3 field,eye;
void main(){
  field=position;
  vec3 v=cameraPosition-modelMatrix[3].xyz;
  eye=vec3(dot(modelMatrix[0].xyz,v),dot(modelMatrix[1].xyz,v),dot(modelMatrix[2].xyz,v));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
varying vec3 field,eye;
uniform sampler2D vorticity;
uniform float uNightWindow, uFrontTau;
float gauss(float x,float a){return exp(-(x*x)/(a*a));}
vec4 eddy(vec2 q){
  vec2 m=fract(q);m=m*m*(3.-2.*m);
  return texture2D(vorticity,(floor(q)+m+.5)/256.)-.5;
}
vec2 fold(vec2 p,vec2 c,vec2 r,float amplitude){
  vec2 d=(p-c)/r;
  float a=amplitude*exp(-dot(d,d));
  float ca=cos(a),sa=sin(a);
  return c+r*(mat2(ca,sa,-sa,ca)*d);
}
vec2 shear(vec2 q){
  q+=.0023*eddy(q*vec2(157.,183.)+1.1).zw;
  q+=.0052*eddy(q*vec2(64.,95.)+5.3).yx;
  q+=.0135*eddy(q*vec2(22.,33.)+11.3).xz;
  q+=.024*eddy(q*vec2(8.,15.)+6.7).xy;
  return q;
}
vec3 upper(vec3 p,float mu){
  vec2 q=shear(p.xy*(1.+.34*(1.-p.z)));
  vec2 w=fold(q,vec2(.38,.34),vec2(.58,.32),-2.84);
  w=fold(w,vec2(-.48,-.49),vec2(.33,.22),2.95);
  w=fold(w,vec2(.11,-.22),vec2(.16,.13),-1.85);
  w+=.060*eddy(w*vec2(4.,7.)+1.68).yz;
  w+=.026*eddy(w*vec2(11.,20.)+8.77).xw;
  w+=.009*eddy(w*vec2(45.,67.)-4.19).zx;
  // A bent equatorial shear sheet with an offset cream crest; fine cirrus
  // crosses it obliquely and has neither its streamlines nor its vortices.
  vec2 z=vec2(w.x,w.y-.32*w.x+.18*w.x*w.x+.057*sin(w.x*3.5+.9));
  vec4 l=eddy(z*vec2(2.3,6.8)+1.1);
  vec4 m=eddy(z*vec2(5.,18.)+l.xy*1.5);
  vec4 n=eddy(z*vec2(10.,56.)+m.zw*.72);
  vec4 a=eddy(z*vec2(26.,147.)+.66*n.xy);
  vec4 b=eddy(z*vec2(62.,382.)+.61*a.xz);
  vec4 c=eddy(z*vec2(120.,795.)+.43*b.zw);
  float wisps=.38*m.y+.34*n.z+.32*a.w+.23*b.y+.16*c.w;
  float bow=z.y+.06*l.w+.03*m.z+.014*n.y;
  float crest=gauss(bow-.064,.075)*gauss(z.x-.045,1.12);
  float trough=gauss(bow+.15,.132)*gauss(z.x+.14,.84);
  float polar=gauss(z.y-.57,.107)*gauss(z.x+.59,.75);
  vec2 veil=q+vec2(.15*q.y,.38*q.x*q.y+.052*cos(4.4*q.x+2.*q.y));
  vec4 h=eddy(veil*vec2(6.,35.)+9.);
  vec4 j=eddy(veil*vec2(14.,98.)+1.26*h.xy);
  vec4 k=eddy(veil*vec2(38.,252.)+.9*j.yw);
  vec4 t=eddy(veil*vec2(92.,545.)+.6*k.xz);
  float fleck=.36*h.z+.31*j.x+.24*k.w+.16*t.y;
  float density=.49+.22*l.x+.18*l.z+.15*m.x+.39*wisps+.25*fleck;
  density+=.22*crest-.28*trough+.15*polar+.07*gauss(q.y+.73,.17);
  vec3 cloud=mix(vec3(.062,.034,.044),vec3(.44,.25,.105),smoothstep(-.04,.48,density));
  cloud=mix(cloud,vec3(.90,.72,.44),smoothstep(.34,.78,density));
  cloud=mix(cloud,vec3(.98,.90,.72),.36*smoothstep(.08,.30,fleck+.12*wisps));
  cloud*=.88+.24*smoothstep(-.25,.35,wisps+fleck*.5);
  float light=smoothstep(-.18,.15,p.z)*pow(clamp((p.z+.18)/1.18,.001,1.),.50);
  float haze=pow(1.-mu,2.5);
  cloud=mix(cloud,vec3(.96,.82,.56),.38*haze);
  cloud*=light*(.48+.52*sqrt(mu))*1.24;
  cloud+=vec3(.92,.64,.34)*smoothstep(-.14,.22,p.z)*pow(1.-mu,3.5)*.32;
  cloud+=vec3(.18,.44,.84)*smoothstep(.15,-.25,p.z)*pow(1.-mu,3.2)*.24;
  return cloud+vec3(.008,.012,.020)*(1.-light);
}
vec3 lower(vec3 p,float mu){
  // Tangent frame at azimuth ~127 degrees. A curved, asymmetric bank spans
  // only part of the night hemisphere. Its rear tapers into torn wisps.
  vec3 east=vec3(-.6,0.,-.8),axis=vec3(.8,0.,-.6);
  float facing=dot(axis,p);
  vec2 q=vec2(dot(east,p),p.y)*(1.+.38*(1.-facing));
  vec2 w=shear(q);
  w=fold(w,vec2(.36,-.29),vec2(.29,.23),2.68);
  w=fold(w,vec2(.04,.42),vec2(.21,.16),-2.42);
  w=fold(w,vec2(-.41,.11),vec2(.19,.145),-3.2);
  vec2 d=w;
  d+=.10*eddy(d*vec2(4.,6.)+17.3).xy;
  d+=.038*eddy(d*vec2(11.,17.)-2.37).zw;
  d+=.018*eddy(d*vec2(22.,46.)-1.2).wx;
  vec2 v=vec2(d.x,d.y+.16*d.x+.30*d.x*d.y-.067*sin(5.3*d.x+3.3*d.y));
  vec4 a=eddy(v*vec2(3.1,6.5)+7.1);
  vec4 b=eddy(v*vec2(7.,17.)+1.43*a.zw);
  vec4 c=eddy(v*vec2(21.,51.)+.85*b.xy);
  vec4 e=eddy(v*vec2(46.,118.)+.74*c.xz);
  vec4 f=eddy(v*vec2(122.,313.)+.53*e.wy);
  vec4 g=eddy(v*vec2(290.,667.)+.47*f.xy);
  float textureSum=.49*a.z+.42*b.y+.28*c.x+.23*e.z+.14*f.w+.10*g.y;
  float window=gauss(v.y-.06,.20)*gauss(v.x+.09,.78);
  // A less deformed sheet of broken scud crosses the broad folds. Keep
  // high-frequency contrast localized rather than adding screen grain.
  vec2 sheet=vec2(q.x+.17*q.y,q.y+.061*sin(7.1*q.x+3.2*q.y)+.27*q.x*q.y);
  vec4 tufts=eddy(sheet*vec2(24.,66.)+2.78);
  vec4 streak=eddy(sheet*vec2(64.,178.)+1.21*tufts.xy);
  vec4 scud=eddy(sheet*vec2(131.,401.)+.81*streak.wy);
  float fray=.46*tufts.x+.48*streak.y+.33*scud.z;
  float threads=smoothstep(.04,.41,abs(fray))*(.70+.40*b.z+.33*c.w);
  float thermalTau=clamp(.96+.73*textureSum+.20*a.x+.17*b.w-.30*window+.144*fray-.088*threads,.17,1.94);
  float x=w.x+.115-.36*w.y-.64*w.y*w.y+.072*sin(6.7*w.y+.12);
  x+=.045*b.x+.011*c.y+.004*f.z+.019*fray;
  float span=.22+.045*sin(8.*w.y+.4)+.10*a.y+.086*b.x+.025*e.x;
  float front=smoothstep(-.026,.015,x)*(1.-smoothstep(.018,span+.13,x));
  float core=gauss(x-.028,.041);
  front=front*(.68+.26*textureSum+.25*core-.14*threads)+.18*gauss(x-.27,.073)*(.59+c.z);
  front*=smoothstep(-.74,-.32,w.y)*(1.-smoothstep(.34,.68,w.y))*smoothstep(.52,.90,facing);
  front=clamp(front,0.,1.);
  // Slant-path absorption of a fixed deep source. The extra term is
  // additive in optical depth, NOT a multiplier on final RGB/scene color.
  float radiance=exp(-(thermalTau+uFrontTau*front)/max(.32,mu));
  vec3 signal=mix(vec3(.002,.003,.008),vec3(.056,.026,.052),smoothstep(.006,.20,radiance));
  signal=mix(signal,vec3(.35,.097,.047),smoothstep(.12,.47,radiance));
  signal=mix(signal,vec3(.83,.52,.20),smoothstep(.34,.73,radiance));
  signal=mix(signal,vec3(.90,.81,.57),smoothstep(.60,.88,radiance));
  return signal;
}
void main(){
  vec3 p=normalize(field);
  float mu=clamp(dot(p,normalize(eye-field)),0.,1.);
  vec3 col=upper(p,mu);
  if(uNightWindow>.5&&p.z<-.04)col+=lower(p,mu)*smoothstep(.04,.27,-p.z);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function buildBinaryFront(T,spec,star){
  const flow=noise(T),group=new T.Group(),basis=new T.Matrix4();
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{vorticity:{value:flow},uNightWindow:{value:0},uFrontTau:{value:0}}});
  const body=new T.Mesh(new T.SphereGeometry(spec.radius,148,90),material);
  body.name='bin-toxic:layered-night-front';
  group.position.set(...spec.pos);group.add(body);
  group.userData.planetBody=body;
  let mode='eye';
  group.userData.binaryFront={
    get mode(){return mode;},
    setMode(key){
      if(!Object.hasOwn(MODES,key))return false;
      mode=key;
      material.uniforms.uNightWindow.value=MODES[key][1];
      material.uniforms.uFrontTau.value=MODES[key][2];
      return true;
    },
  };
  function update(_time,sun){
    const {east,north,z}=axes(T,sun);
    body.quaternion.setFromRotationMatrix(basis.makeBasis(east,north,z));
  }
  update(0,star.clone().sub(group.position));
  return {group,update,disposables:[flow]};
}

