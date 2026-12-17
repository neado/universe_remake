// Arrakis Rift / 炽沙熔岩内星. A real, depth-tested skin in Explore's
// planet frame, not the separate survey canvas. Distances are game units.
import {
  DataTexture, Float32BufferAttribute, LinearFilter, Mesh, RepeatWrapping,
  RGBAFormat, ShaderMaterial, SphereGeometry, UnsignedByteType, Vector3,
} from 'three';

const id = 'arr-lava';
const slots = new WeakMap();
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => x * x * (3 - 2 * x);
const smooth = (a, b, x) => ease(clamp((x-a)/(b-a)));

// Reuse the candidate survey's deterministic, paired z-slice construction.
// Source is scalar noise, not a picture, baked map or rendered background.
function makeField() {
  const data = new Uint8Array(256 * 256 * 4);
  let seed = 7638;
  for (let i=0; i<data.length; i+=4) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    data[i] = seed & 255;
    data[i+3] = 255;
  }
  const at = (x,y) => (((y & 255) << 8) + (x & 255)) * 4;
  for (let y=0; y<256; y++) for (let x=0; x<256; x++)
    data[at(x,y)+1] = data[at(x+37,y+17)];
  const map = new DataTexture(data, 256, 256, RGBAFormat, UnsignedByteType);
  map.minFilter = map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.needsUpdate = true;
  function n(x,y,z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const a = ease(x-i), b = ease(y-j), c = ease(z-k);
    const u = i+k*37, v = j+k*17;
    const m = at(u,v), o = at(u+1,v), p = at(u,v+1), q = at(u+1,v+1);
    const near = (data[m]*(1-a)+data[o]*a)*(1-b)+(data[p]*(1-a)+data[q]*a)*b;
    const far = (data[m+1]*(1-a)+data[o+1]*a)*(1-b)+(data[p+1]*(1-a)+data[q+1]*a)*b;
    return (near*(1-c)+far*c)/127.5-1;
  }
  return {n, map};
}

// Warped graben and subsidiary faults. Temperatures below are model inputs,
// not a measurement. The same field drives silhouette, light and the two modes.
function buildRelief(radius, n) {
  const width = 224, height = 144;
  const geometry = new SphereGeometry(radius, width, height);
  const position = geometry.getAttribute('position');
  const field = new Float32BufferAttribute(new Float32Array(position.count*4), 4);
  const up = new Vector3();
  let peakK = 0, hotArea = 0, area = 0;
  const warp = (x,y,z) => .64*n(x,y,z)+.31*n(-1.58*y-1.17*z,
    1.61*x+.72*y-.96*z,1.19*x-.97*y+1.28*z)+.15*n(4.1*z,4.1*x+17,4.1*y);
  for (let i=0; i<position.count; ++i) {
    up.fromBufferAttribute(position,i).normalize();
    const x=up.x*3.24, y=up.y*3.24, z=up.z*3.24;
    const a=x+.55*warp(x,y,z), b=y+.57*warp(x+75,y,z), c=z+.53*warp(x,y,z+15);
    const folds=warp(a*2.7,b*2.7,c*2.7);
    const grain=n(a*11,b*11,c*11);
    const graben=b+.29*Math.sin(2.1*a)+.20*Math.sin(2.95*c)+.14*folds;
    const fault=warp(a*.91+38,b*.91,c*.91)+folds*.13;
    const tear=Math.min(Math.abs(graben)-.155-.095*folds,Math.abs(fault)-.038-.026*folds);
    const channel=tear+.034*grain;
    const cliff=smooth(-.016,.092,channel);
    const ridges=1-Math.abs(warp(a*4.4,b*4.4,c*4.4));
    const raft=smooth(.14,.68,n(7*a,12*b,7*c)+grain*.24);
    const heightRatio=.004+.007*cliff+.005*cliff*ridges*ridges+
      .004*cliff*folds+.002*raft+.0012*grain;
    const highK=610+185*ridges+135*folds+110*grain;
    const bathK=2350-910*raft+90*grain+60*folds;
    const temp=Math.round(highK+(bathK-highK)*(1-smooth(-.085,.082,channel)));
    // Area-weight the grid, not the duplicated poles / longitude seam.
    const weight=i%(width+1)===width ? 0 : Math.hypot(up.x,up.z);
    area+=weight;
    if (temp>=1750) hotArea+=weight;
    peakK=Math.max(peakK,temp);
    position.setXYZ(i,up.x*radius*(1+heightRatio),up.y*radius*(1+heightRatio),up.z*radius*(1+heightRatio));
    field.setXYZW(i,temp,channel,ridges,folds);
  }
  geometry.setAttribute('arrField',field);
  geometry.computeVertexNormals();
  // Average the split seam and poles; otherwise specular light reveals the UV wrap.
  const normals=geometry.attributes.normal;
  const avg=new Vector3(), sample=new Vector3();
  for (let row=0; row<=height; ++row) {
    const start=row*(width+1), stride=row===0||row===height ? 1 : width;
    avg.set(0,0,0);
    for (let j=0; j<=width; j+=stride) avg.add(sample.fromBufferAttribute(normals,start+j));
    avg.normalize();
    for (let j=0; j<=width; j+=stride) normals.setXYZ(start+j,avg.x,avg.y,avg.z);
  }
  geometry.computeBoundingSphere();
  return {geometry, peakK, hotFraction: Number((hotArea/area).toFixed(5))};
}

const vertexShader = `
attribute vec4 arrField;
varying vec4 crust;
varying vec3 axis, viewDir, face;
void main(){
  axis=normalize(position);
  crust=arrField;
  face=mat3(modelMatrix)*normal;
  vec4 world=modelMatrix*vec4(position,1.);
  viewDir=cameraPosition-world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const fragmentShader = `
varying vec4 crust;
varying vec3 axis, viewDir, face;
uniform mat4 modelMatrix;
uniform vec3 uLight;
uniform sampler2D uNoise;
uniform float uTime, uGain;
uniform int uMode;
float n(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 pair=texture2D(uNoise,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.).rg;
  return 2.*mix(pair.x,pair.y,f.z)-1.;
}
float planck2(float kelvin){
  return (exp(7193.884/2500.)-1.)/(exp(7193.884/kelvin)-1.);
}
void main(){
  vec3 p=normalize(axis), N=normalize(face), V=normalize(viewDir), L=normalize(uLight);
  vec3 q=p*34.;
  float fold=n(q+crust.w*1.4);
  // Suppress subpixel islands as the player pulls away.
  float footprint=max(length(dFdx(q)),length(dFdy(q)));
  float raft=n(vec3(q.x*.91,q.y*2.18,q.z*1.25)+fold*.86);
  float shelf=n(vec3(q.x*.48,q.y*1.25,q.z*.56)+fold*.37);
  float blocks=n(q*4.31+raft*.57)*(1.-smoothstep(.14,.57,footprint));
  float grit=n(q*10.2+blocks*.27)*(1.-smoothstep(.05,.25,footprint));
  float veins=n(q*1.76+fold*1.2+blocks*.35);
  float shore=crust.y+.035*fold+.031*blocks+.014*grit;
  float channel=1.-smoothstep(-.038,.068,shore);
  float seam=(1.-smoothstep(.008,.082,abs(veins)))*smoothstep(-.21,.48,fold) * (1.-smoothstep(.08,.38,footprint));
  float skin=raft*.66+shelf*.42+blocks*.27+grit*.11;
  float island=smoothstep(.052,.265,skin);
  float filament=1.-smoothstep(.007,.086,abs(skin-.16));
  float bank=exp(-abs(shore+.005)*32.);
  float glow=channel*(1.-.87*island);
  float flicker=sin(uTime*.93+5.*fold+9.*raft)*.026;
  float temp=clamp(crust.x+glow*(152.+160.*blocks+600.*flicker)
    +135.*bank+635.*seam-830.*island*channel+184.*filament*channel+58.*grit,460.,2500.);
  float t=temp/2500.;
  float edge=pow(1.-max(0.,dot(N,V)),4.);
  // Screen derivatives of the displaced sphere's in-surface relief.
  vec3 dx=dFdx(p), dy=dFdy(p);
  vec3 S=cross(dy,p), T=cross(p,dx);
  float h=.00165*fold+.0008*blocks+.00034*grit+.00075*island-.0025*channel;
  float det=dot(dx,S);
  vec3 g=(S*dFdx(h)+T*dFdy(h))*sign(det)/max(1e-8,abs(det));
  N=normalize(N-mat3(modelMatrix)*(g*min(1.,.65/max(.001,length(g)))));
  float day=max(dot(N,L),0.);
  float warm=clamp(.62*bank+.53*glow+.30*seam,0.,1.);
  float broken=clamp(.57*crust.z+.28*fold+.18*blocks+.13*grit,.05,1.);
  vec3 pigment=mix(vec3(.025,.035,.055),vec3(.27,.219,.17),broken*broken);
  vec3 col=pigment*(vec3(.115,.18,.32)+vec3(1.,.77,.58)*day);
  col+=vec3(1.,.58,.31)*pow(max(0.,dot(reflect(-L,N),V)),34.)*day*(.025+.10*glow);
  col+=vec3(.188,.021,.002)*warm*(.65+.35*broken);
  col+=vec3(2.11*pow(t,5.8),.685*pow(t,8.6),.151*pow(t,14.));
  col+=edge*(.07+.32*day)*vec3(1.,.28,.08);
  if(uMode==1){
    // Relative spectral radiance in the same native footprint. Cool crust
    // and newly exposed melt separate strongly at 2 microns.
    float ir=pow(planck2(temp),.47);
    col=mix(vec3(.004,.009,.032),vec3(.028,.24,.44),smoothstep(0.,.43,ir));
    col=mix(col,vec3(.33,.85,.98),smoothstep(.41,.68,ir));
    col=mix(col,vec3(1.58,.43,.06),smoothstep(.66,.84,ir));
    col=mix(col,vec3(2.1,1.46,.59),smoothstep(.84,1.,ir));
    col*=.81+.16*broken+.11*day;
  }
  gl_FragColor=vec4(col*uGain,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createNativeEffect({body,id:target,radius,systemId,route}={}) {
  if (target!==id || systemId!=='arrakis-dune' || route!=='deep-approach:arr-lava' ||
      !body?.isObject3D || !(Number.isFinite(radius) && radius>0)) return null;
  const anchor=body.userData.planetBody ?? body;
  if (!anchor?.isObject3D || (anchor!==body && anchor.parent!==body)) return null;
  if (slots.has(anchor)) return slots.get(anchor);
  const {n,map}=makeField();
  const {geometry,peakK,hotFraction}=buildRelief(radius,n);
  // The base world's atmosphere updater continuously refreshes uLight.
  const light=anchor.material?.uniforms?.uLight;
  const uniforms={
    uLight: light?.value?.isVector3 ? light : {value:new Vector3(620,8,-420).normalize()},
    uNoise:{value:map}, uTime:{value:0}, uGain:{value:1}, uMode:{value:0},
  };
  const material=new ShaderMaterial({uniforms,vertexShader,fragmentShader});
  material.name='arr-lava · fissure radiometry';
  const skin=new Mesh(geometry,material);
  skin.name='arr-lava:thermal-relief';
  let draws=0, drawnMode=null, disposed=false;
  skin.onAfterRender=(_renderer,_scene,_camera,_geometry,drawMaterial)=>{
    if (!disposed && drawMaterial===material) {
      ++draws;
      drawnMode=drawMaterial.uniforms.uMode.value;
    }
  };
  anchor.add(skin);
  function setMode(index) {
    if (disposed || (index!==0 && index!==1)) return false;
    uniforms.uMode.value=index;
    uniforms.uGain.value=index===0 ? 1 : 1.32;
    return true;
  }
  function getReadout() {
    const mode=skin.material.uniforms.uMode.value;
    let visible=!disposed && skin.parent===anchor;
    for (let node=skin; node && visible; node=node.parent) visible=node.visible;
    return {
      id, mode, label:mode===0 ? '炽沙 · 凝壳与熔池' : '炽沙 · 2 μm 热对照',
      channel:'main-renderer', visible, draws, drawnMode,
      vertexCount:skin.geometry.attributes.position.count,
      heatGain:skin.material.uniforms.uGain.value,
      peakK, hotFraction,
    };
  }
  const api={
    setMode, getReadout,
    toggle(){return setMode(1-uniforms.uMode.value);},
    update(dt){
      if (!disposed && Number.isFinite(dt) && dt>0) uniforms.uTime.value+=Math.min(.1,dt);
    },
    dispose(){
      if (disposed) return;
      disposed=true;
      slots.delete(anchor);
      skin.removeFromParent();
      geometry.dispose();
      map.dispose();
      material.dispose();
    },
  };
  slots.set(anchor,api);
  return api;
}
