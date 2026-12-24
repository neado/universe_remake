/** Rigil I is fictional. Procedures below are a bounded lunar-cratering analogy, not observations of this target. */
export const target = Object.freeze({
  id: 'acen-i', systemId: 'alpha-centauri', parentId: 'alpha-cen-ab', name: 'Rigil I',
  route: 'atlas-orbit:acen-i', classification: 'fictional',
});
export const BASIN = Object.freeze([0.43609, 0.2643, 0.86005]);
export const resolveRigilI = ({ id, systemId, parentId, route, procedural = false } = {}) =>
  !procedural && id === target.id && systemId === target.systemId && parentId === target.parentId && route === target.route ? target : null;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a,b,t) => a + (b-a)*t;
const ramp = (a,b,x) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const plus = (a,b,k=1) => [a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => { const l=Math.hypot(...a); return l>1e-10?a.map(x=>x/l):[0,0,1]; };
const B=unit(BASIN), E=unit(cross([0,1,0],B)), N=cross(B,E);
const U=unit(plus(E,N,.59)), V=unit(cross(B,U));
const gauss=(x,a)=>Math.exp(-((x/a)**2));
function hash(x,y,z) {
  let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647))|0;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(p,f) {
  const x=p[0]*f,y=p[1]*f,z=p[2]*f, i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const u=ramp(0,1,x-i),v=ramp(0,1,y-j),w=ramp(0,1,z-k);
  return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v),
    mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),u),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w);
}
// Seeded fossil craters, not a mapped latitude-longitude catalogue.
const fossils=Array.from({length:56},(_,i)=>{
  const y=2*hash(i,12,7)-1, a=2*Math.PI*hash(i,71,4), h=Math.sqrt(1-y*y);
  const axis=[Math.cos(a)*h,y,Math.sin(a)*h];
  const radius=.027+.123*(hash(i,24,91)**2.4);
  return {axis, radius, reach:1-2.25*radius*radius, freshness:.38+.58*hash(i,5,21)};
});
// A broken downrange secondary chain follows a ballistic fan; positions are
// artist-defined in the local log map (radians), not a measured crater count.
const secondaries=Object.freeze([
  [-.035,.285,.017],[-.049,.307,.011],[-.058,.331,.014],
  [-.084,.368,.023],[-.092,.401,.013],[-.14,.462,.014],
  [.194,.276,.030],[.230,.298,.017],[.276,.346,.024],
  [.308,.369,.010],[.326,.401,.013],[.355,.447,.024],
  [.087,-.264,.019],[.095,-.291,.013],[.099,-.327,.012],
]);
// Local rays fan out sideways, persist different distances, and are interrupted
// by rough patches; these are not an inversion for an impact angle.
const landslips=Object.freeze([[.182,-.121,.027],[-.19,.119,.035],[.082,.167,.029],[.211,.120,.036],[-.075,-.164,.019]]);
const rayArcs=Object.freeze([
  [.77,3.0,.105,.72], [.97,5.00,.088,.96], [1.11,4.27,.050,.94], [1.27,3.68,.061,.84],
  [1.46,4.28,.077,.88], [1.62,3.87,.072,.64], [1.84,3.15,.095,.48],
  [-.78,2.93,.100,.57], [-.98,3.73,.068,.85], [-1.15,3.33,.074,.72],
  [-1.32,3.10,.055,.64], [-1.49,2.96,.091,.63], [-1.74,2.40,.088,.43],
]);
export function sampleRigilTerrain(direction) {
  const p=unit(direction), t0=noise(p,4.7), t1=noise(p,15.3), t2=noise(p,37.5), t3=noise(p,111), grain=noise(p,227);
  const rubble=Math.max(0,grain-.51)**1.8;
  let h=.011*(t0-.5)+.0045*(t1-.5)+.0026*(t2-.5)+.00165*(t3-.5)+.0014*rubble;
  let older=0;
  for(const c of fossils) {
    const inner=dot(p,c.axis);
    if(inner<c.reach) continue;
    const r=Math.sqrt(Math.max(0,2-2*inner))/c.radius;
    const wall=gauss(r-.98,.120), floor=1-ramp(.37,1,r);
    h+=c.radius*c.freshness*(.068*wall-.105*floor);
    older+=c.freshness*(.044*wall-.036*floor);
  }
  const f=dot(p,B);
  let ejecta=0, floor=0, rim=0, terraces=0, fractures=0, scarps=0, collapse=0;
  if(f>.15) {
    const k=Math.acos(clamp(f,-1,1))/Math.max(.001,Math.sqrt(Math.max(0,1-f*f)));
    const u=k*dot(p,U), v=k*dot(p,V), r=Math.hypot(u/.270,v/.183);
    const angle=Math.atan2(v,u), er=r+.041*Math.sin(3*angle+.53)+.027*Math.sin(11*angle)+.031*(t2-.5);
    const steep=1+.18*ramp(.08,.51,r)*Math.cos(angle-.65), cut=.85+.15*Math.cos(4*angle+5*t2);
    const slump=(.66*gauss(Math.sin((angle+2.16)*.5),.15)+.56*gauss(Math.sin((angle-.72)*.5),.10))*ramp(.58,.86,r);
    const erosion=1-slump;
    for(const [x,y,pit] of landslips){
      const relative=Math.hypot(u-x,(v-y)*1.18)/pit;
      if(relative>1.62)continue;
      const scarp=gauss(relative-.98,.18), hollow=1-ramp(.33,1,relative);
      h+=.0033*scarp-.0076*hollow;
      collapse=Math.max(collapse,hollow);
    }
    if (r>1.22 && r<3.45) {
      for (const [x,y,rad] of secondaries) {
        const dx=(u-x)/rad, dy=(v-y)/rad;
        if(Math.abs(dx)>1.85||Math.abs(dy)>2.15)continue;
        const d=Math.hypot(dx+dy*.15,.86*dy);
        const lip=gauss(d-.97,.23), bowl=1-ramp(.19,1,d);
        h+=rad*(.053*lip-.143*bowl);
        older+=.071*lip-.082*bowl;
      }
    }
    floor=1-ramp(.32,.77,er);
    rim=gauss(er-1,.072)*erosion*(.68+.32*cut)*(1-.33*gauss(Math.sin(angle-.10),.25));
    const inner=er+.021*Math.sin(5*angle+1.71)*ramp(.07,.51,r);
    const outer=er+.015*Math.sin(7*angle-.9)*ramp(.07,.51,r);
    const bench1=(ramp(.60,.658,inner)-ramp(.690,.735,inner))*(.56+.44*gauss(Math.sin(angle+.34),.9));
    const bench2=ramp(.73,.78,er)-ramp(.828,.87,er);
    const bench3=(ramp(.85,.892,outer)-ramp(.936,.989,outer))*(.62+.38*gauss(Math.sin(angle-.5),.91));
    terraces=clamp(bench1*.61+bench2*.78+bench3*.89)*erosion*(.78+.22*t2);
    scarps=(gauss(inner-.648,.024)*.50+gauss(er-.773,.028)*.74+gauss(outer-.889,.029)*.73)*erosion;
    // Broken central uplift: a narrow ridge and two unequal spurs, set into
    // the darker floor. A warped talus boundary prevents a perfect bullseye.
    const peak=gauss(Math.hypot((u-.015)*.86,v+.027),.042);
    const crest=gauss((v+.017-.25*u+.009*(t2-.5)),.014)*gauss(u-.009,.062);
    const spur2=gauss(Math.hypot(u-.039,1.43*(v+.054)),.023);
    const spur=gauss(Math.hypot((u+.035)*1.1,v+.007),.031);
    h+=(-.035*floor+.021*rim+.0039*terraces+.0055*scarps+.012*peak+.011*crest+.007*spur+.008*spur2)*steep*(1-ramp(1.07,1.35,er));
    const fanA=gauss(angle-1.23,.46), fanB=gauss(angle+1.16,.36);
    const join=ramp(.96,1.29,er), apron=join*(1-ramp(1.4,2.9,r));
    const sweep=.032*Math.sin(r*2.2+4*t1)+.066*(t2-.5);
    let rays=0;
    for(const [ray,length,width,weight] of rayArcs) {
      if (join<=0 || r>=length) continue;
      const curl=sweep+.025*(r-1)*Math.sin(ray*3);
      const widthWithDistance=width/(1+.15*Math.max(0,r-1));
      const displacement=(angle-ray-curl)/widthWithDistance;
      if(Math.abs(displacement)>2.8)continue;
      const wedge=Math.exp(-displacement*displacement);
      const gap=.64+.36*ramp(.23,.67,noise([u*2+r*.065,v*2,ray],9.5));
      const envelope=join*(1-ramp(length*.64,length,r));
      rays=Math.max(rays,wedge*gap*envelope*weight);
    }
    ejecta=clamp(apron*(fanA*.36+fanB*.23)*(.66+.34*t2)+1.34*rays);
    const groove=(width,n)=>gauss(Math.sin(n*u+12*v+.71*t1),width);
    fractures=join*(1-ramp(1.56,2.75,r))*(fanA+fanB*.8)
      *(.72*groove(.23,42)+.28*groove(.21,71));
    h+=.0016*ejecta*(.42+.58*t3)-.0035*fractures;
  }
  // Regolith, sheet ejecta and dark crater floor are optically distinct. Small-
  // scale contrast rides on underlying material rather than surface emission.
  const regolith=clamp(.31+.21*(t0-.5)+.24*(t1-.5)+.16*(t2-.5)+.113*(t3-.5)+.069*(grain-.5)-.10*rubble+older);
  const strata=clamp(.68*terraces+.50*scarps+.42*rim);
  const dry=clamp(.39+.28*(t0-.5)+.24*(t1-.5));
  const base=[regolith+.072+.035*dry,regolith+.028-.029*dry,regolith+.018-.046*dry];
  const floorTone=[.116+.082*t2+.043*t3,.140+.071*t2+.050*t3,.176+.07*t2+.052*t3];
  const exposed=[.48+.20*t3+.034*grain,.39+.21*t3+.026*grain,.37+.17*t3+.018*grain];
  const ash=[.70+.22*t2,.68+.19*t2,.57+.24*t2];
  const albedo=base.map((c,i)=>clamp(mix(mix(mix(c,floorTone[i],.89*floor),exposed[i],.68*strata),ash[i],.96*ejecta)-.078*fractures-.064*collapse));
  const geo=albedo.map((c,i)=>clamp(mix(mix((i===0?.31:i===1?.34:.39)+.23*regolith,[.25,.49,.61][i],floor),
     [.94,.67,.37][i],clamp(.89*ejecta+.38*strata))));
  return {height:h,albedo,geo,ejecta,floor,rim,terraces,strata,fractures,collapse};
}

export function surfaceFrame(direction) {
  const p=unit(direction);
  const t=unit(cross(Math.abs(p[1])>.999?[0,0,1]:[0,1,0],p)), b=cross(p,t);
  return {p,t,b};
}
export function sampleRigilNormal(direction, step=.0025) {
  const {p,t,b}=surfaceFrame(direction);
  const slope=(axis)=>(sampleRigilTerrain(plus(p,axis,step)).height-sampleRigilTerrain(plus(p,axis,-step)).height)/(2*step);
  return unit(plus(plus(p,t,-slope(t)),b,-slope(b)));
}
export function uvDirection(u,v) {
  const a=2*Math.PI*u, lat=Math.PI*(v-.5);
  return [-Math.cos(a)*Math.cos(lat),Math.sin(lat),Math.sin(a)*Math.cos(lat)];
}
export const RIGIL_STATIONS = Object.freeze([
  { id:'atlas', name:'全貌', azimuth:27, elevation:14, center:[0,0], scale:.88, light:[-.45,.30,1] },
  { id:'ejecta', name:'两翼喷出物', azimuth:27, elevation:14, center:[0,0], scale:1.33, light:[-.23,.31,1] },
  { id:'terrace', name:'凹地与分阶坡壁', azimuth:31, elevation:18, center:[0,0], scale:2.20, light:[-.39,.34,.73] },
  { id:'raking-west', name:'掠射光 · 西侧', azimuth:27, elevation:14, center:[0,0], scale:1.43, light:[-.94,.31,.33] },
  { id:'raking-east', name:'掠射光 · 东侧', azimuth:27, elevation:14, center:[0,0], scale:1.43, light:[.80,-.10,-.14] },
  { id:'rim', name:'弧面与侧向轮廓', azimuth:82, elevation:9, center:[0,0], scale:1.28, light:[.22,.33,.88] },
  { id:'antipode', name:'背面老撞击坑', azimuth:211, elevation:-15, center:[0,0], scale:1.04, light:[-.78,.48,-.65] },
  { id:'crescent', name:'低照度弦月', azimuth:54, elevation:30, center:[0,0], scale:.90, light:[-.92,.10,.19] },
].map(s=>Object.freeze({...s,center:Object.freeze(s.center),light:Object.freeze(s.light)})));
export const rigilMath=Object.freeze({clamp,mix,dot,plus,cross,unit,hash});

// A single periodic, mipmapped relief tile supplies sub-texel rubble. Sample
// it triplanarly on the moon (not in screen space), so the floor texture
// tracks player turns and there is no longitude/pole seam. Blue is porosity.
function bakeRubble() {
  const n=512, tile=new Uint8Array(n*n*4), z=new Float32Array(n*n);
  const index=(i,j)=>((j+n)%n)*n+((i+n)%n);
  function rock(x,y,freq){
    const a=x*freq, b=y*freq, i=Math.floor(a), j=Math.floor(b);
    const k=(u,v)=>hash((u+freq)%freq,(v+freq)%freq,freq);
    return mix(mix(k(i,j),k(i+1,j),a-i),mix(k(i,j+1),k(i+1,j+1),a-i),b-j);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n;
    const fault=rock(u,v,18)+.32*rock(u,v,71)-.65;
    const coarse=rock(u,v,53), chips=rock(u,v,133);
    z[j*n+i]=.42*coarse+.26*chips+.17*rock(u,v,231)+.15*hash(i,j,11)
      -.22*gauss(fault,.047)+.11*gauss(Math.abs(fault)-.082,.031);
  }
  for(let k=0;k<380;k++){
    const x=Math.floor(hash(k,32,2)*n),y=Math.floor(hash(k,22,9)*n);
    const r=1.35+8*hash(k,33,4)**4, reach=Math.ceil(r*1.5);
    for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){
      const d=Math.sqrt(dx*dx+dy*dy)/r;
      z[index(x+dx,y+dy)]+=(.19*gauss(d-.97,.22)-.54*(1-ramp(.18,.99,d)))*Math.sqrt(.18*r);
    }
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=j*n+i;
    const dx=z[index(i-1,j)]-z[index(i+1,j)], dy=z[index(i,j-1)]-z[index(i,j+1)];
    tile[4*p]=Math.round(255*clamp(.5+.83*dx));
    tile[4*p+1]=Math.round(255*clamp(.5+.83*dy));
    tile[4*p+2]=Math.round(255*clamp(.5+.82*(z[p]-.5)));
    tile[4*p+3]=255;
  }
  return {tile,n};
}

function wireRubble(material,detail) {
  material.customProgramCacheKey=()=> 'rigil-layered-rock-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.rigilRubble={value:detail};
    shader.vertexShader='varying vec3 vRigilUnit;\n'+shader.vertexShader.replace(
      '#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vRigilUnit = normal;');
    shader.fragmentShader='varying vec3 vRigilUnit; uniform sampler2D rigilRubble;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 rp=normalize(vRigilUnit);
        vec3 rw=rp*rp; rw*=rw; rw/=dot(rw,vec3(1.0));
        vec3 rx=texture2D(rigilRubble,rp.yz*1.86+vec2(.1,.39)).rgb - .5;
        vec3 ry=texture2D(rigilRubble,rp.zx*1.78+vec2(.87,.47)).rgb - .5;
        vec3 rz=texture2D(rigilRubble,rp.xy*1.89+vec2(.52,.16)).rgb - .5;
        float grain=dot(vec3(rx.b,ry.b,rz.b),rw);
        diffuseColor.rgb *= clamp(1.0+1.33*grain,.47,1.48);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 slope=vec3(0.0,rx.rg)*rw.x+vec3(ry.g,0.0,ry.r)*rw.y+vec3(rz.rg,0.0)*rw.z;
          vec3 east=vec3(rp.z,0.,-rp.x)/max(.001,length(rp.xz));
          vec3 north=cross(rp,east);
          vec2 fine=vec2(dot(east,slope),dot(north,slope));
          normal=normalize(normal + tbn*vec3(1.33*normalScale*fine,0.0));
        #endif
      `);
  };
}

const DEFAULT_TEXTURE_WIDTH=1024;

// An actual relief mesh, rather than only a bump map on a smooth sphere.
// Precompute the radial offsets once per texture set. The UV wrap blends
// across the antimeridian; every duplicate pole gets exactly one height.
function buildRelief(height,w,h){
  const cols=Math.min(256,w), rows=cols/2, relief=new Int16Array((cols+1)*(rows+1));
  const cell=(x,y)=>height[clamp(y,0,h-1)*w+(x+w)%w];
  for(let j=0;j<=rows;j++){
    const y=j*h/rows-.5, iy=Math.floor(y);
    for(let i=0;i<=cols;i++){
      const x=(j===0||j===rows?0:i*w/cols)-.5, ix=Math.floor(x);
      const horizontal=k=>mix(cell(ix,k),cell(ix+1,k),x-ix);
      const local=mix(horizontal(iy),horizontal(iy+1),y-iy);
      relief[j*(cols+1)+i]=Math.round(1e5*clamp(local,-.047,.025));
    }
  }
  return {relief,cols,rows};
}

function reliefGeometry(THREE,radius,{relief,cols,rows}){
  const geometry=new THREE.SphereGeometry(radius,cols,rows);
  // SphereGeometry emits the north pole first; DataTexture uses south first.
  const position=geometry.getAttribute('position'), normal=geometry.getAttribute('normal');
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
    const p=y*(cols+1)+x;
    const r=radius*(1+relief[(rows-y)*(cols+1)+x]*1e-5);
    position.setXYZ(p,r*normal.getX(p),r*normal.getY(p),r*normal.getZ(p));
  }
  // Tangent normals already encode the full slope, so keep radial vertex
  // normals. Recomputing them from geometry would apply the same slope twice.
  position.needsUpdate=true;
  geometry.computeBoundingSphere();
  return geometry;
}
let defaultCraterBytes, cachedRubble;
function bakeRigilTextures(resolution) {
  const w=resolution,h=w/2, rgb=new Uint8Array(w*h*4), nm=new Uint8Array(rgb.length), geo=new Uint8Array(rgb.length), height=new Float32Array(w*h);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const ix=j*w+i, s=sampleRigilTerrain(uvDirection((i+.5)/w,(j+.5)/h));
    height[ix]=s.height;
    for(let n=0;n<3;n++){rgb[ix*4+n]=Math.round(s.albedo[n]*255);geo[ix*4+n]=Math.round(s.geo[n]*255);}
    rgb[ix*4+3]=geo[ix*4+3]=255;
  }
  const row=(r,c)=>height[clamp(r,0,h-1)*w+(w+c)%w];
  for(let j=0;j<h;j++) {
    const uDenominator=4*Math.PI*Math.max(.025,Math.sin(Math.PI*(j+.5)/h));
    const vDenominator=(j===0||j===h-1)?Math.PI:2*Math.PI;
    const latScale=Math.max(.125,Math.sin(Math.PI*(j+.5)/h));
    const stride=Math.round(1/latScale);
    for(let i=0;i<w;i++) {
      const p=(j*w+i)*4;
      const du=(row(j,i+1)-row(j,i-1))*w/uDenominator;
      const dv=(row(j+1,i)-row(j-1,i))*h/vDenominator;
      const n=unit([-du,-dv,1]);
      for(let k=0;k<3;k++) nm[p+k]=Math.round((.5+.5*n[k])*255);
      nm[p+3]=255;
      // A two-scale concavity term: only opposing walls occlude the sky,
      // not a uniform slope. No directional shadows baked into the map.
      const here=height[p/4];
      const horizon=k=>{
        const horiz=(row(j,i+k*stride)+row(j,i-k*stride)-2*here)/(stride*latScale);
        const vert=row(j+k,i)+row(j-k,i)-2*here;
        return Math.max(0,horiz+vert)*w/(4*Math.PI*k);
      };
      const shade=1-.27*ramp(.025,.51,horizon(2)+.66*horizon(7));
      for(let k=0;k<3;k++){
        rgb[p+k]=Math.round(rgb[p+k]*shade);
        geo[p+k]=Math.round(geo[p+k]*(.4+.6*shade));
      }
    }
  }
  return {rgb,nm,geo,w,h,...buildRelief(height,w,h)};
}

/** CPU-only, lazy and bounded: three 1024×512 RGBA templates + a 65 KiB relief grid + a 1 MiB detail tile. */
export function prewarmRigilOrbitTextures() {
  defaultCraterBytes??=bakeRigilTextures(DEFAULT_TEXTURE_WIDTH);
  cachedRubble??=bakeRubble();
}

/** Explicitly pass the project's Three import, so the pure sampler stays testable without Three. */
export function createRigilOrbitGlobe(THREE, radius, resolution = DEFAULT_TEXTURE_WIDTH) {
  if(!Number.isFinite(radius)||radius<=0) throw new RangeError('Rigil I globe requires a positive radius');
  if (!Number.isInteger(resolution)||resolution<64||resolution>1024||resolution%2) throw new RangeError('Invalid Rigil I texture width');
  const useTemplate=resolution===DEFAULT_TEXTURE_WIDTH;
  if(useTemplate)prewarmRigilOrbitTextures();
  const baked=useTemplate?defaultCraterBytes:bakeRigilTextures(resolution);
  const {rgb,nm,geo,w,h}=baked;
  const make=(buffer,space,width=w,rows=h)=>{
    // Never lend a template to a texture: mounted stages own mutable upload bytes independently.
    const tex=new THREE.DataTexture(useTemplate?buffer.slice():buffer,width,rows,THREE.RGBAFormat);
    tex.colorSpace=space; tex.wrapS=THREE.RepeatWrapping; tex.flipY=false;
    tex.anisotropy=4; tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps=true; tex.needsUpdate=true;
    return tex;
  };
  const map=make(rgb,THREE.SRGBColorSpace), normalMap=make(nm,THREE.NoColorSpace), surveyMap=make(geo,THREE.SRGBColorSpace);
  cachedRubble??=bakeRubble();
  const {tile,n}=cachedRubble;
  const detail=make(useTemplate?tile:tile.slice(),THREE.NoColorSpace,n,n);
  detail.wrapT=THREE.RepeatWrapping;
  detail.anisotropy=1;
  const mesh=new THREE.Mesh(reliefGeometry(THREE,radius,baked),
    new THREE.MeshStandardMaterial({map,normalMap,roughness:1,metalness:0,envMapIntensity:0}));
  wireRubble(mesh.material,detail);
  mesh.name='acen-i-rigil-impact-observer';
  mesh.userData.rigilIObservation=target;
  mesh.userData.setRigilGeology=mode=>{
    if(!['natural','survey'].includes(mode))return false;
    mesh.material.map=mode==='survey'?surveyMap:map;
    mesh.material.normalScale?.setScalar(mode==='survey'?.82:1.12);
    return true;
  };
  mesh.userData.setRigilGeology('natural');
  let disposed=false, texturesDisposed=false;
  const disposeTextures=()=>{
    if(texturesDisposed)return; texturesDisposed=true; map.dispose(); normalMap.dispose(); surveyMap.dispose(); detail.dispose();
  };
  // Grand-orbit normally owns disposal (and can defer material retire while linking).
  mesh.material.addEventListener('dispose',disposeTextures);
  const dispose=()=>{
    if(disposed)return; disposed=true; mesh.material.dispose(); mesh.geometry.dispose();
  };
  return {mesh,dispose,stations:RIGIL_STATIONS};
}
