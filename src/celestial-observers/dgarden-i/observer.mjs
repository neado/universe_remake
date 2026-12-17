import { getAureliaDField } from './terrain.mjs';
export { prewarmAureliaD } from './terrain.mjs';
/**
 * Aurelia-D, a fictional moon of the fictional Dyson Garden planet.
 * Deterministic model terrain, not measured altimetry or spectroscopy.
 */
export const DG_ID='dgarden-i';
export const DG_SYSTEM='dyson-horizon';
export const DG_PARENT='dyson-garden';
export const DG_MODES=Object.freeze(['natural','relief','ejecta']);
export const DG_DISCLOSURE='Aurelia-D 为游戏虚构卫星；地貌和伪色为模型，不是实测数据。';
export function direction(lat,lon) {
  const r=Math.PI/180, c=Math.cos(lat*r);
  return [c*Math.cos(lon*r), Math.sin(lat*r), c*Math.sin(lon*r)];
}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=v=>{
  if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw new TypeError('Expected a finite three-vector');
  const largest = Math.max(...v.map(Math.abs));
  if (!largest) throw new RangeError('Zero direction');
  const scaled = v.map(x=>x/largest), d=Math.hypot(...scaled);
  return scaled.map(x=>x/d);
};
export const DG_SITES=Object.freeze([
  ['bright-crown','白冠峰',15,62,.953,'观察暗坑底、分段坑缘与中央反弹峰。'],
  ['south-terrace','南侧重叠台地',-23,94,.954,'用斜照区分相交坑缘，判断相对先后，不反推出绝对年龄。'],
  ['rayed-blanket','扇状喷出毯',28,101,.96,'辨认新亮辐纹如何跨越旧暗地，不把亮色当成物质鉴定。'],
].map(([id,label,lat,lon,minDot,note])=>Object.freeze({id,label,lat,lon,minDot,note,normal:Object.freeze(direction(lat,lon))})));

export function isAureliaDTarget(target) {
  if(!target||typeof target!=='object')return false;
  const body=target.body??target;
  const e=(a,b,id)=>(a??b)===id&&(a==null||a===id)&&(b==null||b===id);
  return e(target.id,body.id,DG_ID)&&body.id===DG_ID&&e(target.systemId,body.systemId,DG_SYSTEM)&&
    e(target.parentId,body.parentId,DG_PARENT)&&e(target.isMoon,body.isMoon,true)&&
    !target.isStar&&!body.isStar&&!target.procedural&&!body.procedural;
}

export function createAureliaDObservation() {
  let mode='natural',closed=false;
  const records=new Map();
  const check=()=>{if(closed)throw new Error('Aurelia-D session closed');};
  function inspect(localNormal) {
    check();
    const n=unit(localNormal);
    let score=-Infinity, selected=null;
    for(const site of DG_SITES) {
      const d=dot(n,site.normal);
      if(d>=site.minDot&&d>score){score=d;selected=site;}
    }
    return selected;
  }
  return Object.freeze({
    inspect,
    setMode(next) {
      check();
      if(!DG_MODES.includes(next))throw new RangeError('Unsupported mode');
      mode=next;
    },
    record(localNormal) {
      const site=inspect(localNormal);
      if(!site)return null;
      const key=site.id+':'+mode;
      if(!records.has(key))records.set(key,Object.freeze({id:site.id,mode,evidence:'fictional-model'}));
      return records.get(key);
    },
    snapshot() {
      const complete=records.has('bright-crown:natural')&&records.has('bright-crown:relief')&&
        records.has('south-terrace:relief')&&records.has('rayed-blanket:ejecta');
      return Object.freeze({mode,closed,complete,records:Object.freeze([...records.values()])});
    },
    close(){closed=true;},
  });
}

// World-space lighting, body-space terrain. Explicit LOD avoids a derivative
// seam in longitude. Geometric displacements use the same field as shadows.
const dgAtlas = `
uniform highp sampler2D uTerrain;
const float dgTau=6.28318530718;
vec2 dgUv(vec3 n) {
  return vec2(atan(n.z,abs(n.x)+abs(n.z)<1e-7?1e-7:n.x)/dgTau,
              .5+asin(clamp(n.y,-1.,1.))*2./dgTau);
}
float dgUnpack(vec4 m) {
  return m.r;
}
float dgZ(vec3 n,float lod) {return dgUnpack(textureLod(uTerrain,dgUv(n),lod));}
`;

export const DG_SURFACE_GLSL=dgAtlas+`
float dgHorizon(vec3 n,vec3 s,float h,float sun,float lod,float step0){
  if(sun>.68)return 1.;
  if(sun<-.35)return 0.;
  // Elevation of the terrain over the ray, accounting for globe curvature.
  // The cone broadens at distance to keep small ridges from blinking.
  float dist=step0, obscured=-.3;
  vec3 P=n*(1.+h);
  for(int i=0;i<12;i++){
    vec3 samplePos=P+dist*s;
    float norm=length(samplePos);
    float z=dgZ(samplePos/norm,max(lod,log2(1.+dist*23.)-.68));
    float occluder=(1.+z-norm)/dist;
    obscured=max(obscured,occluder);
    if(obscured>.043) break;
    dist*=1.46;
  }
  return mix(1.-smoothstep(-.039,.061,obscured),1.,smoothstep(.50,.68,sun));
}
float dgDetail(vec3 p) {
  // Object-locked sub-texel dither. Suppressed for the full globe.
  vec3 i=floor(p*1727.);
  i=fract(i*vec3(.1057,.1131,.1201));
  i+=dot(i,i.yzx+23.22);
  return fract((i.x+i.y)*i.z)-.5;
}
vec3 shadeAureliaD(vec3 n,vec3 s,vec3 eye,vec3 tx,vec3 ty,float foot,int mode) {
  float sun=dot(n,s), mu=max(.01,dot(n,eye));
  float pitch=dgTau/2048.;
  float lod=clamp(log2(max(foot/pitch,1.))-.37,0.,4.);
  float step0=max(.71*pitch,.47*foot);
  vec4 terrain=textureLod(uTerrain,dgUv(n),lod);
  float h=dgUnpack(terrain);
  float xp=dgZ(normalize(n+tx*step0),lod);
  float xm=dgZ(normalize(n-tx*step0),lod);
  float yp=dgZ(normalize(n+ty*step0),lod);
  float ym=dgZ(normalize(n-ty*step0),lod);
  vec3 slope=(tx*(xp-xm)+ty*(yp-ym))/(2.*step0*(1.+h));
  vec3 bn=normalize(n-slope*.91);
  float albedo=terrain.b, rays=terrain.a;
  // Near the wall, recover sub-texel regolith from a rotated, higher
  // frequency sample of the same field. This is shading, not geometry.
  float nearRock=1.-smoothstep(.0009,.0027,foot);
  if(nearRock>0.){
    vec2 uv=dgUv(vec3(n.y,n.z,n.x));
    vec4 fine=textureLod(uTerrain,vec2(uv.x*4.,.50+.36*sin(uv.y*31.4)),0.);
    vec4 pore=textureLod(uTerrain,vec2(uv.x*8.,.50+.37*sin(uv.y*42.1+7.17)),0.);
    float angle=(1.-smoothstep(.93,.999,abs(n.x)))*nearRock*(.125+.23*min(1.,length(slope)));
    bn=normalize(bn+angle*(tx*fine.g+ty*pore.g));
  }
  float local=max(0.,dot(bn,s));
  float shadow=dgHorizon(n,s,h,sun,lod,step0*1.64);
  float facing=max(.1,dot(bn,eye));
  float direct=local*shadow;
  // Porous, airless regolith: low diffuse at grazing incidence, a modest
  // backscatter response and a cool indirect floor, never atmospheric bloom.
  float scatter=.64+.48/(.36+facing+local);
  float contrast=1.+.21*pow(clamp(dot(eye,s),0.,1.),10.);
  float cavity=clamp((xp+xm+yp+ym-4.*h)/step0,-1.,1.);
  float ao=clamp(.9-.57*cavity,.36,1.06);
  float roughness=length(slope);
  float grain=dgDetail(n)*(1.-smoothstep(.0005,.0019,foot));
  vec3 stone=mix(vec3(.019,.033,.053),vec3(.438,.315,.224),smoothstep(.03,.75,albedo));
  stone=mix(stone,vec3(.84,.763,.656),clamp(.75*rays+.13*smoothstep(.17,.62,roughness),0.,1.));
  if(mode==1)stone=mix(vec3(.20,.23,.27),vec3(.72,.68,.58),.52*albedo+.19*rays);
  if(mode==2){
    stone=mix(vec3(.023,.076,.144),vec3(.09,.30,.32),smoothstep(.15,.65,albedo));
    stone=mix(stone,vec3(.80,.168,.043),smoothstep(.09,.43,rays));
    stone=mix(stone,vec3(1.,.81,.30),smoothstep(.35,.82,rays));
  }
  float indirect=.013+.059*max(0.,sun);
  vec3 irradiance=vec3(1.15,1.04,.885)*(direct*scatter*contrast*1.27)
                 +indirect*vec3(.51,.78,1.27)*ao;
  vec3 radiance=stone*irradiance*(1.+.165*grain+.071*terrain.g)*mix(.42+.58*ao,1.,.48*mu);
  return radiance/(1.+.55*radiance);
}
`;

export const DG_GRID=Object.freeze([288,144]);
export function createAureliaDGlobe(THREE, radius, { mode = 'natural' } = {}) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('radius');
  if (!DG_MODES.includes(mode)) throw new RangeError('mode');
  const levels=getAureliaDField(), base=levels[0];
  const map=new THREE.DataTexture(base.data,base.width,base.height,THREE.RGBAFormat,THREE.HalfFloatType);
  map.mipmaps=levels.map(m=>({...m}));
  map.wrapS=THREE.RepeatWrapping;
  map.wrapT=THREE.ClampToEdgeWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=false;
  map.needsUpdate=true;
  const material = new THREE.ShaderMaterial({
    uniforms:{ uLight:{value:new THREE.Vector3(-.52,.36,.78).normalize()}, uIlluminant:{value:new THREE.Vector3(1,1,1)}, uMode:{value:DG_MODES.indexOf(mode)}, uTerrain:{value:map} },
    vertexShader: `
      varying vec3 dgLocal, dgWorld, dgAxisX, dgAxisY, dgAxisZ;
      ${dgAtlas}
      void main() {
        dgLocal = normal;
        mat3 m=mat3(modelMatrix);
        dgAxisX=normalize(m[0]); dgAxisY=normalize(m[1]); dgAxisZ=normalize(m[2]);
        float z=dgZ(normalize(normal),1.15);
        vec4 w=modelMatrix*vec4(position*(1.+z),1.);
        dgWorld=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform vec3 uLight;
      uniform vec3 uIlluminant;
      uniform int uMode;
      varying vec3 dgLocal, dgWorld, dgAxisX, dgAxisY, dgAxisZ;
      ${DG_SURFACE_GLSL}
      void main() {
        vec3 n=normalize(dgLocal);
        vec3 t=normalize(cross(abs(n.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.),n)), b=cross(n,t);
        vec3 light=normalize(uLight), view=normalize(cameraPosition-dgWorld);
        vec3 sl=vec3(dot(light,dgAxisX),dot(light,dgAxisY),dot(light,dgAxisZ));
        vec3 vl=vec3(dot(view,dgAxisX),dot(view,dgAxisY),dot(view,dgAxisZ));
        float pixel=min(.032,max(length(dFdx(n)),length(dFdy(n))));
        vec3 color=shadeAureliaD(n,sl,vl,t,b,pixel,uMode);
        gl_FragColor=vec4(uMode==2 ? color : color*uIlluminant,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geometry=new THREE.SphereGeometry(radius,...DG_GRID);
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),radius*1.09);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='dgarden-i-ejecta-globe';
  mesh.userData.aureliaD=true;
  const release=()=>{material.removeEventListener('dispose',release);map.dispose();};
  material.addEventListener('dispose',release);
  mesh.userData.setAureliaDMode=next=>{
    if(!DG_MODES.includes(next))throw new RangeError('mode');
    material.uniforms.uMode.value=DG_MODES.indexOf(next);
  };
  return mesh;
}

function still(id,mode,lat,lon,range,sLat,sLon,shift=[0,0]) {
  const n=direction(lat,lon), tangent=[-n[2],0,n[0]];
  const aim=n.map((v,i)=>v+shift[0]*tangent[i]+(i===1?shift[1]:0));
  return Object.freeze({id,mode,position:Object.freeze(n.map(v=>v*range)),aim:Object.freeze(aim),light:Object.freeze(direction(sLat,sLon))});
}
export const DG_VIEWS=Object.freeze([
  still('01-dawn-arrival','natural',13,55,3.44,21,17,[.03,0]),
  still('02-white-crown','natural',15,62,2.03,39,51),
  still('03-crown-raking-light','relief',14,61,1.72,18,-3,[-.08,.04]),
  still('04-overlapping-terraces','relief',-25,94,1.88,-22,161,[.10,0]),
  still('05-ejecta-provenance','ejecta',26,98,2.42,27,77),
  still('06-weathered-farside','natural',11,237,3.18,24,264),
  still('07-polar-limb','natural',64,140,2.89,14,67,[.06,.03]),
  still('08-dust-to-rays','ejecta',-7,10,3.12,17,25,[0,.02]),
  still('09-copper-crescent','natural',10,82,2.77,36,7,[-.08,.067]),
  still('10-orbital-pass','natural',44,82,1.78,-20,122,[-.18,-.26]),
  still('11-cradle','natural',16,38,1.84,12,135,[.29,.15]),
  still('12-dust-veil','natural',8,78,2.91,22,-36,[-.15,.16]),
]);
