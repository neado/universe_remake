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
  let h=(Math.imul(x+23,374761393)+Math.imul(y-17,668265263)+Math.imul(z+91,2147483647))|0;
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(p,f){
  const x=p[0]*f,y=p[1]*f,z=p[2]*f,i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const u=ramp(0,1,x-i),v=ramp(0,1,y-j),w=ramp(0,1,z-k);
  const layer=a=>mix(mix(hash3(i,j,a),hash3(i+1,j,a),u),mix(hash3(i,j+1,a),hash3(i+1,j+1,a),u),v);
  return mix(layer(k),layer(k+1),w);
}
const gauss=(x,a)=>Math.exp(-((x/a)**2));
export const FEATURE=Object.freeze(unit([.37,.23,.90]));
const E=unit(cross([0,1,0],FEATURE)), N=cross(FEATURE,E);
const U=unit(add(E,N,-.84)), V=unit(cross(FEATURE,U));
const older=Array.from({length:46},(_,i)=>{
  const y=2*hash3(i,5,9)-1, a=hash3(i,7,12)*2*Math.PI, r=Math.sqrt(1-y*y);
  return {center:[Math.cos(a)*r,y,Math.sin(a)*r],width:.024+.116*hash3(i,19,3)**2.15};
});
const relict=unit(add(add(FEATURE,U,-.21),V,-.12));
older.push({center:relict,width:.173});
const grooves=Object.freeze([
  {offset:-.137,width:.045,strength:.59,curve:.98,start:-.84,end:.74},
  {offset:-.031,width:.068,strength:1,curve:1,start:-.90,end:.88},
  {offset:.116,width:.037,strength:.76,curve:1.18,start:-.64,end:.79},
  {offset:.230,width:.027,strength:.45,curve:1.28,start:-.49,end:.59},
]);

/** Unit directions and relative construction heights, not topography or world kilometers. */
export function sampleBrokenIce(direction) {
  const p=unit(direction),n1=noise(p,5.2),n2=noise(p,18),n3=noise(p,50),n4=noise(p,116);
  let height=.007*(n1-.5)+.0027*(n2-.5)+.00088*(n3-.5);
  let weather=0,relictRim=0;
  for(const c of older){
    const a=dot(c.center,p);
    if(a<1-1.089*c.width*c.width)continue;
    const r=Math.sqrt(Math.max(0,2-2*a))/c.width;
    const bowl=1-ramp(.33,.99,r), wall=gauss(r-.96,.115);
    height+=c.width*(-.049*bowl+.036*wall);
    weather+=.034*wall-.053*bowl;
    if(c.center===relict)relictRim=wall;
  }
  const forward=dot(FEATURE,p);
  let chip=0, hollow=0, scarp=0, crossFault=0, side=0, polish=0;
  if(forward>.14){
    const k=Math.acos(clamp(forward,-1,1))/Math.max(.0001,Math.sqrt(Math.max(0,1-forward*forward)));
    const x=dot(U,p)*k,y=dot(V,p)*k;
    const cut=x-.13+.29*y+.038*Math.sin(4*y+1.1);
    side=ramp(-.028,.041,cut);
    const faultEnvelope=(1-ramp(.28,.52,Math.abs(y)))*(1-ramp(.63,.96,Math.abs(x)));
    crossFault=faultEnvelope*gauss(cut,.021);
    height-=.0055*crossFault;
    const kink=(.113*side+.028*side*y);
    for(const g of grooves) {
      const path=g.offset+g.curve*(.062*Math.sin(4.5*x+.45)+.087*x*x-.034*x)+kink+.014*(n2-.5);
      const d=(y-path)/g.width;
      const envelope=ramp(g.start-.12,g.start+.10,x)*(1-ramp(g.end-.16,g.end+.16,x))
        *(.68+.32*n2)*g.strength*(1-.65*crossFault);
      const channel=gauss(d,.54), lip=gauss(d-.73-.11*n2,.30), toe=gauss(d+.90,.42);
      hollow=Math.max(hollow,channel*envelope);
      scarp=Math.max(scarp,lip*envelope);
      chip=Math.max(chip,(toe+.46*gauss(d+.33,.20))*envelope);
      const lateral=(.30+.70*Math.cos(35*x+1.1*n1)**2)*gauss(d-.12,.77);
      polish=Math.max(polish,lateral*envelope);
      height+=envelope*(-.0125*channel+.0095*lip+.0038*toe);
    }
  }
  const base=clamp(.46+.24*(n1-.5)+.20*(n2-.5)+.073*(n3-.5)+.023*(n4-.5)+weather);
  const bright=clamp(base+.285*scarp+.196*chip+.074*polish-.21*hollow-.10*crossFault);
  const tint=clamp(.15+.15*(n1-.5)+.47*scarp+.23*hollow+.24*chip);
  const albedo=[
    clamp(bright+.026-.165*tint),clamp(bright+.035+.013*tint),clamp(bright+.060+.141*tint),
  ];
  return {height,albedo,hollow,scarp,crossFault,side,relictRim};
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
  warm:Object.freeze(unit([-.81,.38,.36])),
  cool:Object.freeze(unit([.89,.10,.48])),
});
export const LIGHT_MODES=Object.freeze({
  survey:Object.freeze([.70,.53]),
  warm:Object.freeze([1,0]),
  cool:Object.freeze([0,1]),
});
const vertexShader=`
varying vec2 vIceUv;
varying vec3 vIceNormal;
void main(){
  vIceUv=uv;
  vIceNormal=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const fragmentShader=`
uniform sampler2D iceAlbedo;
uniform sampler2D iceTangentNormals;
uniform vec2 iceWeights;
uniform vec3 warmDirection;
uniform vec3 coolDirection;
varying vec2 vIceUv;
varying vec3 vIceNormal;
void main(){
  float a=vIceUv.x*6.28318530718;
  vec3 n=normalize(vIceNormal);
  vec3 t=vec3(sin(a),0.0,cos(a));
  vec3 b=normalize(cross(n,t));
  vec3 coeff=texture2D(iceTangentNormals,vIceUv).rgb*2.0-1.0;
  vec3 iceN=normalize(t*coeff.x+b*coeff.y+n*coeff.z);
  float w=max(dot(iceN,warmDirection),0.0)*iceWeights.x;
  float c=max(dot(iceN,coolDirection),0.0)*iceWeights.y;
  vec3 color=texture2D(iceAlbedo,vIceUv).rgb*(vec3(.068,.079,.113)+w*vec3(1.22,.91,.67)+c*vec3(.59,.91,1.22));
  gl_FragColor=vec4(color,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const DEFAULT_WIDTH=512;
let template;
function bake(width){
  const height=width/2, length=width*height;
  const rgb=new Uint8Array(length*4), normals=new Uint8Array(length*4), fields=new Float32Array(length);
  for(let j=0;j<height;j++) for(let i=0;i<width;i++){
    const ix=j*width+i, s=sampleBrokenIce(uvDirection((i+.5)/width,(j+.5)/height));
    fields[ix]=s.height;
    for(let k=0;k<3;k++)rgb[ix*4+k]=Math.round(255*s.albedo[k]);
    rgb[ix*4+3]=255;
  }
  const h=(y,x)=>fields[clamp(y,0,height-1)*width+(x+width)%width];
  for(let j=0;j<height;j++){
    const uScale=width/(4*Math.PI*Math.max(.032,Math.sin(Math.PI*(j+.5)/height)));
    const vScale=height/(j===0||j===height-1?Math.PI:2*Math.PI);
    for(let i=0;i<width;i++){
      const p=(j*width+i)*4, n=unit([uScale*(h(j,i-1)-h(j,i+1)),vScale*(h(j-1,i)-h(j+1,i)),1]);
      for(let k=0;k<3;k++)normals[p+k]=Math.round(127.5*(1+n[k]));
      normals[p+3]=255;
    }
  }
  return {width,height,rgb,normals};
}
/** Hold only 1 MiB of default CPU templates; no scene/GPU allocation or cross-stage mutable uploads. */
export function prewarmCygnusM1(){template??=bake(DEFAULT_WIDTH);}
export function createCygnusM1Globe(THREE,radius,width=DEFAULT_WIDTH){
  if(!Number.isFinite(radius)||radius<=0)throw new RangeError('Expected a positive moon radius');
  if(![64,128,256,512,1024].includes(width))throw new RangeError('Unexpected Cygnus M1 texture resolution');
  const useTemplate=width===DEFAULT_WIDTH;
  if(useTemplate)prewarmCygnusM1();
  const data=useTemplate?template:bake(width);
  const texture=(bytes,space)=>{
    const tex=new THREE.DataTexture(useTemplate?bytes.slice():bytes,data.width,data.height,THREE.RGBAFormat);
    tex.colorSpace=space; tex.wrapS=THREE.RepeatWrapping;tex.flipY=false;
    tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
  };
  const albedo=texture(data.rgb,THREE.SRGBColorSpace), normal=texture(data.normals,THREE.NoColorSpace);
  const uniforms={
    iceAlbedo:{value:albedo},iceTangentNormals:{value:normal},
    iceWeights:{value:new THREE.Vector2(...LIGHT_MODES.survey)},
    warmDirection:{value:new THREE.Vector3(...CYGNUS_LIGHTS.warm)},
    coolDirection:{value:new THREE.Vector3(...CYGNUS_LIGHTS.cool)},
  };
  const geometry=new THREE.SphereGeometry(radius,96,48);
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='cygd-i-broken-ice'; mesh.userData.cygnusM1=CYGD_I;
  let mode='survey', released=false, ownedDisposed=false;
  const selectLighting=next=>{
    if(released||typeof next!=='string'||!Object.hasOwn(LIGHT_MODES,next))return false;
    uniforms.iceWeights.value.set(...LIGHT_MODES[next]);mode=next;
    return true;
  };
  material.addEventListener('dispose',()=>{
    if(released)return;released=true;albedo.dispose();normal.dispose();
  });
  const dispose=()=>{
    if(ownedDisposed)return;ownedDisposed=true;
    if(!released)material.dispose();
    geometry.dispose();
  };
  return {mesh,selectLighting,get mode(){return mode;},dispose};
}

/** Standalone observation lifecycle for a caller that owns the mount. A native stage can own the globe directly. */
export function createCygnusM1Observer(THREE,{radius,width}={}){
  let active=null;
  return {
    enter(d){if(active||!matchesCygnusM1(d))return false;active=createCygnusM1Globe(THREE,radius,width);return true;},
    observe(mode){return active?.selectLighting(mode)??false;},
    exit(){if(!active)return false;active.dispose();active=null;return true;},
    get mesh(){return active?.mesh??null;},
    get mode(){return active?.mode??null;},
  };
}
