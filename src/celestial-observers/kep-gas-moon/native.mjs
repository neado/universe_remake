import * as THREE from 'three';

// Oceanica is fictional. Cassini's folded-curtain interpretation is an analogy,
// not a Kepler observation. World distances and spray rates are artistic.
const ID = 'kep-gas-moon', SYSTEM = 'kepler-oceanica';
const ROUTE = 'deep-approach:' + ID;
const live = new WeakMap();
const sprayCount = 16512;

// Same continuous fracture as the instrument model, now in the local -Y cap.
// Source positions, mantle displacement and the scattering mask share this path.
function seam(x) {
  return .052 * Math.sin(14*x + .24) + .016 * Math.sin(47*x)
    + .004 * Math.cos(80*x) + .27*x;
}

function iceShell() {
  const geo = new THREE.SphereGeometry(1, 160, 112);
  const pos = geo.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    const {x,y,z} = p;
    const d = Math.abs(z - seam(x));
    const flanks = Math.exp(-(((d-.026)/.014)**2));
    const furrow = Math.exp(-((d/.014)**2));
    const cap = THREE.MathUtils.smoothstep(-y,.69,.83);
    const relief = .002 * Math.sin(32*x+21*y+4*Math.sin(17*z))
      + .0017 * Math.cos(45*z+39*x+4*Math.cos(13*y));
    // A thin, depth-writing skin over the existing collision sphere. Even
    // the deepest fracture stays above it. No habitat, hit or HUD is hidden.
    p.multiplyScalar(1.011 + relief + cap*(.006*flanks - .004*furrow));
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const iceVertex = /* glsl */`
  varying vec3 site;
  varying mat3 vRotation;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main(){
    site = position;
    vRotation=mat3(modelMatrix)/length(modelMatrix[0].xyz);
    vNormalW = normalize(mat3(modelMatrix)*normal);
    vec4 world = modelMatrix*vec4(position,1.0);
    vViewW = cameraPosition - world.xyz;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;
const iceFragment = /* glsl */`
  varying vec3 site;
  varying mat3 vRotation;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  uniform vec3 uLight;
  uniform float uActive;

  float hash(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise3(vec3 p){
    vec3 q=floor(p), t=fract(p); t=t*t*(3.-2.*t);
    vec2 a=vec2(0.,1.);
    return mix(
      mix(mix(hash(q),hash(q+a.yxx),t.x),mix(hash(q+a.xyx),hash(q+a.yyx),t.x),t.y),
      mix(mix(hash(q+a.xxy),hash(q+a.yxy),t.x),mix(hash(q+a.xyy),hash(q+a.yyy),t.x),t.y),t.z);
  }
  // Paired crests around dark troughs; integrate narrow seams over a pixel.
  vec3 ridge(float v, float width){
    float aa=clamp(fwidth(v),.001,.5);
    float d=abs(fract(v+.5)-.5);
    return vec3(
      1.-smoothstep(.0,width+aa*.6,d),
      1.-smoothstep(.0,width*.68+aa*.5,abs(d-width*1.4)),
      1.-smoothstep(.0,width*3.+aa,d)
    )*min(1.,1.8*width/aa);
  }
  void main(){
    vec3 n=normalize(vNormalW), p=normalize(site);
    vec3 l=normalize(uLight), v=normalize(vViewW);
    // Fracture families die out across older plains and regain contrast
    // where fresh ice was exposed. World-continuous noise avoids UV poles.
    float bulk=noise3(p*3.8);
    float warp=noise3(p*11.6+2.*bulk);
    float blocks=noise3(42.*p+1.7*warp);
    float grit=noise3(159.*p+2.1*blocks);
    float dust=noise3(390.*p+grit);
    float shift=.134*bulk+.031*warp+.007*blocks+.0028*grit;
    float u=dot(p,vec3(1.6,1.3,-.9))+.49*p.y*p.x+shift*2.;
    float w=dot(p,vec3(-.5,1.24,3.2))+.76*p.y*p.y+shift*2.6+.45;
    float a=dot(p,vec3(3.8,-2.6,3.1))+shift*4.-.7*p.z*p.y;
    vec3 lines=ridge(u,.024)*smoothstep(.1,.64,bulk+.18*blocks)
      +.80*ridge(w,.029)*(.21+.79*warp)
      +.66*ridge(a,.022)*smoothstep(.26,.69,1.-bulk+.12*blocks)
      +.48*ridge(4.13*w+.33*u,.044)*smoothstep(.37,.77,warp)
      +.46*ridge(5.4*u+.6*p.x,.042)*smoothstep(.34,.76,blocks)
      +.36*ridge(2.7*a-.42*u,.038)*smoothstep(.32,.78,1.-warp);
    float trench=p.z-(.052*sin(14.*p.x+.24)+.016*sin(47.*p.x)+.004*cos(80.*p.x)+.27*p.x);
    float cap=smoothstep(.64,.85,-p.y);
    float aa=min(.04,fwidth(trench));
    float core=(1.-smoothstep(.0,.015+aa,abs(trench)))*cap;
    float apron=(1.-smoothstep(.0,.063+aa,abs(trench)))*cap;
    float ice=.16+.43*bulk+.18*warp+.24*blocks+.20*grit+.08*dust-.29*lines.x+.32*lines.y-.21*lines.z-.38*core-.19*apron;
    vec3 col=mix(vec3(.016,.080,.115),vec3(.61,.85,.99),smoothstep(.16,.9,ice));
    col=mix(col,vec3(.31,.195,.127),.49*smoothstep(.38,.9,lines.z)*smoothstep(.35,.7,warp));
    // Surface-gradient perturbation, in object space before the camera roll.
    float relief=.0048*blocks+.0015*grit+.0004*dust+.006*warp;
    vec3 dx=dFdx(site), dy=dFdy(site);
    vec3 a1=cross(dy,p), a2=cross(p,dx);
    float det=dot(dx,a1);
    vec3 slope=(dFdx(relief)*a1+dFdy(relief)*a2)*sign(det)/max(1.e-8,abs(det));
    n=normalize(n-.51*vRotation*slope);
    vec3 sunlit=vec3(1.18,1.04,.92);
    float direct=smoothstep(-.09,.22,dot(vRotation*p,l))*max(0.,dot(n,l)+.06);
    float edge=1.-max(0.,dot(v,n));
    vec3 fillDir=normalize(vec3(.78,.21,-.24));
    vec3 radiance=col*(sunlit*direct+vec3(.058,.152,.25)*(.17+.83*max(0.,dot(n,fillDir))));
    radiance+=vec3(.12,.38,.57)*pow(edge,3.)*(.31+direct);
    radiance+=sunlit*.28*pow(max(dot(n,normalize(l+v)),0.),28.)*direct;
    // Scattering of low-altitude ice grains above the source, not molten ice.
    float spray=uActive*(1.-smoothstep(.39,.47,abs(p.x)));
    radiance+=vec3(.15,.7,1.)*(.16*apron+1.35*core)*spray;
    gl_FragColor=vec4(radiance,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Each seed is tied to the rotating geodesic, not to a screen-space billboard.
// The narrow population follows arcs; fine grains diverge and drift at altitude.
function curtainGeometry() {
  let s=0x6b6170;
  const random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  const origin=new Float32Array(sprayCount*3);
  const motion=new Float32Array(sprayCount*4);
  const shape=new Float32Array(sprayCount*4);
  for(let i=0; i<sprayCount; i++){
    const x=(random()-.5)*.86, z=seam(x)+(random()-.5)*.006;
    const y=-Math.sqrt(1.012**2-x*x-z*z);
    const grain=i%9===0, phase=random();
    const height=grain ? .065+.27*random():.33+.76*random();
    const spread=grain ? .19:.009+.064*random();
    const angle=random()*Math.PI*2;
    origin.set([x,y,z],i*3);
    motion.set([spread*Math.sin(angle),height,spread*Math.cos(angle),phase],i*4);
    shape.set([grain?1:0,.14+.19*random(),.5+.8*random(),random()],i*4);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(origin,3));
  geo.setAttribute('aMotion',new THREE.BufferAttribute(motion,4));
  geo.setAttribute('aShape',new THREE.BufferAttribute(shape,4));
  // Shader displacement may extend behind the native limb.
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),2.5);
  return geo;
}

const plumeVertex = /* glsl */`
  attribute vec4 aMotion;
  attribute vec4 aShape;
  uniform float uClock;
  uniform float uViewport;
  uniform vec3 uLight;
  varying vec4 vScatter;
  void main(){
    float age=fract(aMotion.w+uClock*aShape.y);
    float h=mix(age*(1.32-.32*age),4.*age*(1.-age),aShape.x)*aMotion.y;
    vec3 p=position+h*normalize(position);
    p.xz+=age*aMotion.xz;
    p.x+=.152*age*age*aMotion.y+.021*sin(68.*position.x+4.*age)*age;
    vec4 viewP=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*viewP;
    float r=length(modelMatrix[0].xyz);
    float pixels=projectionMatrix[1][1]*uViewport*.5*r/max(.001,-viewP.z);
    float width=mix(.008+.052*age,.009,aShape.x)*aShape.z;
    gl_PointSize=clamp(width*pixels,1.15,96.);
    vec3 toEye=normalize(cameraPosition-(modelMatrix*vec4(p,1.)).xyz);
    float mu=dot(normalize(uLight),toEye);
    float gain=clamp(pow(1.36/(1.36+1.2*mu),1.5),.5,4.);
    float born=smoothstep(0.,.034,age);
    float life=mix(pow(1.-age,1.37),1.-smoothstep(.69,1.,age),aShape.x)*born;
    float brightness=mix(.126,.66,aShape.x)*life*(.77+.23*gain)*aShape.z;
    // Keep the distant moon from turning into a single overexposed point.
    brightness*=smoothstep(0.,42.,pixels);
    float tint=clamp(.36-.88*position.x+.2*aShape.w,.0,1.);
    vScatter=vec4(mix(vec3(.14,.59,1.1),vec3(.97,.89,.78),tint),brightness);
  }
`;
const plumeFragment = /* glsl */`
  varying vec4 vScatter;
  void main(){
    vec2 q=2.*gl_PointCoord-1.;
    float d=dot(q,q);
    if(d>1.)discard;
    gl_FragColor=vec4(vScatter.rgb,vScatter.a*(exp(-4.*d)-.0183156));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Only suppress the three stock ice fountains created by
// src/explore/celestial-phenomena.js. Never blanket-hide children or the planet.
function isStockVent(object,radius){
  if(!object.isGroup || object.children.length!==2 || object.position.y>-.9*radius
    || Math.abs(object.position.length()/radius-.985)>.00001) return false;
  const [tube,dust]=object.children;
  return tube.isMesh && tube.material?.uniforms?.uTime!=null && dust.isPoints
    && dust.geometry?.attributes?.position?.count===96 && dust.material?.isPointsMaterial;
}

export function createNativeEffect({body,id,radius,systemId,route}={}){
  if (systemId!==SYSTEM || id!==ID || route!==ROUTE || !Number.isFinite(radius) || radius<=0) return null;
  const anchor=body?.userData?.planetBody ?? body;
  if(!anchor?.isObject3D) return null;
  if(live.has(anchor)) return live.get(anchor);
  const light=anchor.material?.uniforms?.uLight ?? {value:new THREE.Vector3(-.885,-.02,.465)};
  const stage=new THREE.Group();
  stage.name='kep-gas-moon:fractured-cap';
  stage.scale.setScalar(radius);
  const shell=new THREE.Mesh(iceShell(),new THREE.ShaderMaterial({
    uniforms:{uLight:light,uActive:{value:0}},vertexShader:iceVertex,fragmentShader:iceFragment,
    extensions:{derivatives:true}
  }));
  shell.name='kep-gas-moon:ice-ridges';
  const plume=new THREE.Points(curtainGeometry(),new THREE.ShaderMaterial({
    uniforms:{uClock:{value:0},uViewport:{value:900},uLight:light},vertexShader:plumeVertex,
    fragmentShader:plumeFragment,transparent:true,depthTest:true,depthWrite:false,
    blending:THREE.AdditiveBlending
  }));
  plume.name='kep-gas-moon:folded-plume';
  const viewport=new THREE.Vector4();
  plume.onBeforeRender=renderer=>{
    plume.material.uniforms.uViewport.value=renderer.getCurrentViewport(viewport).w;
  };
  let iceDraws=0, plumeDraws=0;
  shell.onAfterRender=()=>{iceDraws++;};
  plume.onAfterRender=()=>{plumeDraws++;};
  // Only the Explore-generated stock plumes for this exact planet are hidden.
  // Direct object identity avoids mistaking a background or neighboring sprite for a vent.
  const stock = anchor.userData.stockIcePlumeAnchors;
  const exactStock = Array.isArray(stock) ? stock.filter(c=>c?.parent===anchor)
    : anchor.children.filter(c=>isStockVent(c,radius));
  const vents=exactStock.map(c=>[c,c.visible]);
  for(const [c] of vents)c.visible=false;
  stage.add(shell,plume);
  anchor.add(stage);
  let disposed=false;
  function setMode(index){
    if(disposed || (index!==0 && index!==1))return false;
    shell.material.uniforms.uActive.value=index;
    plume.visible=index===1;
    plume.material.uniforms.uClock.value=0;
    return true;
  }
  function toggle(){return setMode(plume.visible?0:1);}
  function update(dt){
    if(!disposed && plume.visible && Number.isFinite(dt) && dt>0)plume.material.uniforms.uClock.value+=dt;
  }
  function getReadout(){
    const visible=!disposed && stage.parent===anchor && stage.visible && anchor.visible;
    const active=visible && plume.visible;
    return {
      mode:active?1:0, label:active?'裂隙喷发':'冰壳静息', channel:'main-renderer',
      visible, particles:active?plume.geometry.attributes.position.count:0,
      sourceGain:visible?shell.material.uniforms.uActive.value:0, iceDraws, plumeDraws,
      stockVents: vents.length, stockVentsVisible: vents.filter(([anchor])=>anchor.visible).length,
      elapsed:active?plume.material.uniforms.uClock.value:0
    };
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    stage.removeFromParent();
    for(const [c,visible] of vents)c.visible=visible;
    for(const x of [shell,plume]){x.geometry.dispose();x.material.dispose();}
    live.delete(anchor);
  }
  const api={toggle,setMode,update,getReadout,dispose};
  setMode(0);
  live.set(anchor,api);
  return api;
}

// The generic ice rail uses absolute 16-unit offsets. At R=4.5 its sightline
// misses this moon for much of the dive. Follow the live, orbiting mesh; keep
// the south pole and the moon's centre in the viewport together. Values:
// phase, azimuth, southern elevation, range/R, polar aim/R, FOV, roll.
const rail = [
  [0,   -1.82, .16, 6.70, .28, 48, .09],
  [.10, -1.28, .08, 4.75, .35, 46, .19],
  [.20,  -.69, .43, 4.45, .56, 41, .29],
  [.32,  -.12, .04, 3.68, .70, 37, .18],
  [.46,  1.19, .13, 3.44, .84, 36,-.13],
  [.58,  1.64, .22, 3.93, .66, 39,-.28],
  [.70,  2.44,-.13, 4.40, .54, 42,-.25],
  [.82,  3.19,1.13, 2.65, .90, 43,-.07],
  [.94,  4.31, .27, 3.85, .71, 39, .23],
  [1,    4.69, .11, 6.80, .29, 45, .12]
];

export function sampleOceanicaPose(spec, uRaw, ctx={}){
  if(ctx.systemId!==SYSTEM || spec?.id!==ID || spec.parentId!=='kep-gas' ||
    spec.planetType!=='ice' || !Number.isFinite(spec.radius) || spec.radius<=0)return null;
  const u=THREE.MathUtils.clamp(Number(uRaw)||0,0,1);
  const index=Math.max(1,rail.findIndex(row=>row[0]>=u));
  const a=rail[index-1], b=rail[index];
  const t=THREE.MathUtils.smoothstep(u,a[0],b[0]);
  const [az,el,range,aim,fov,roll]=a.slice(1).map((v,i)=>THREE.MathUtils.lerp(v,b[i+1],t));
  const aspect=Number.isFinite(ctx.aspect) && ctx.aspect>0 ? ctx.aspect : 16/9;
  const r=spec.radius;
  const liveBody=ctx.wonders?.find(w=>w.id===ID)?.mesh?.position;
  const center=liveBody ? new THREE.Vector3().copy(liveBody) : new THREE.Vector3(...spec.pos);
  const lookWorld=center.clone().addScaledVector(new THREE.Vector3(0,-1,0),r*aim);
  const fwdWorld=new THREE.Vector3(-Math.sin(az)*Math.cos(el), Math.sin(el), -Math.cos(az)*Math.cos(el));
  const rangeWorld=r*range*Math.max(1,1.13/aspect);
  const camWorld=lookWorld.clone().addScaledVector(fwdWorld,-rangeWorld);
  const camUpWorld=new THREE.Vector3(0,1,0).addScaledVector(fwdWorld,-fwdWorld.y).normalize()
    .applyAxisAngle(fwdWorld,roll);
  const right=fwdWorld.clone().cross(camUpWorld);
  const offset=Math.min(rangeWorld*.43,10.5);
  const half=offset*Math.tan(fov*Math.PI/360);
  // Frame the actual ship on the lower left edge; never move the planet,
  // mask the HUD, or hide the ship just to obtain a clean comparison.
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,offset)
    .addScaledVector(camUpWorld,-half*.83).addScaledVector(right,-half*aspect*.84);
  return {
    mode:'body:'+ID,systemId:SYSTEM,name:'羽流冰火山卫星（虚构）',u,dur:16,
    camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,fov,bank:roll,thrustBoost:.18,oceanica:true
  };
}
