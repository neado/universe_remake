/**
 * Aurelia-D, a fictional moon of the fictional Dyson Garden planet.
 * A seam-free analytic crater field; no textures, altimetry or spectral claim.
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
  const d=Math.hypot(...v);
  if(d<1e-8)throw new RangeError('Zero direction');
  return v.map(x=>x/d);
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
const vecGL=v=>'vec3('+v.map(x=>x.toFixed(8)).join(',')+')';

export const DG_SURFACE_GLSL=`
#define DG_CROWN ${vecGL(DG_SITES[0].normal)}
#define DG_TERRACE ${vecGL(DG_SITES[1].normal)}
#define DG_OLD vec3(-.4290,.2755,-.8605)
float dgHash(vec3 p) {
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float dgNoise(vec3 p) {
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(dgHash(i),dgHash(i+vec3(1,0,0)),f.x),
                 mix(dgHash(i+vec3(0,1,0)),dgHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(dgHash(i+vec3(0,0,1)),dgHash(i+vec3(1,0,1)),f.x),
                 mix(dgHash(i+vec3(0,1,1)),dgHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float dgCrater(vec3 n, vec3 c, float r, float depth, float peak) {
  float t=length(n-c)/r;
  if(t>=1.41)return 0.;
  t+=(sin(n.x*58.3+n.z*29.7)*sin(n.y*61.8+n.x*15.5))*.049;
  float floorDepth=-depth*(1.-smoothstep(.66,1.03,t));
  float terrace=.21*depth*smoothstep(.55,.62,t)*(1.-smoothstep(.73,.83,t));
  float rim=.48*depth*(1.-smoothstep(.025,.30,abs(t-.99)));
  float uplift=peak*depth*pow(max(0.,1.-t/.34),1.42);
  return floorDepth+terrace+rim+uplift;
}
// Height only. No ray tracing or extra material lookups in the two slope taps.
float dgHeight(vec3 n) {
  float micro=(dgNoise(n*31.+15.)-.5)*.006;
  float mountain=(dgNoise(n*10.1+5.)-.5)*.014;
  float crater=dgCrater(n,DG_CROWN,.215,.038,1.18)
    +dgCrater(n,DG_TERRACE,.217,.030,.21)
    +dgCrater(n,normalize(vec3(.494,-.255,.831)),.126,.029,.17)
    +dgCrater(n,normalize(DG_OLD),.262,.047,.58)
    +dgCrater(n,normalize(vec3(-.36,.75,.56)),.119,.024,.07)
    +dgCrater(n,normalize(vec3(-.74,-.50,.46)),.135,.030,.34)
    +dgCrater(n,normalize(vec3(.64,.64,.43)),.097,.023,.09)
    +dgCrater(n,normalize(vec3(.796,-.567,-.21)),.172,.026,.14);
  return micro+mountain+crater;
}
// Filament angles are anchored to the primary impact rather than view space.
float dgRays(vec3 n) {
  vec3 c=DG_CROWN;
  float d=distance(n,c);
  if(d>.94)return 0.;
  vec3 t=normalize(cross(vec3(0.,1.,0.),c)), b=cross(c,t);
  float x=dot(n,t), y=dot(n,b);
  float a=atan(y,x+1e-7);
  float fibers=sin(a*11.+sin(a*3.1)+d*2.)*.52+sin(a*23.-d*1.5)*.31+sin(a*41.+d*4.)*.17;
  float ray=smoothstep(.41,.81,fibers);
  float envelope=smoothstep(.12,.22,d)*(1.-smoothstep(.32,.94,d));
  float dust=dgNoise(n*38.4+6.);
  float fringe=(1.-smoothstep(.012,.10,abs(d-.220)))*.34;
  return clamp(ray*envelope*(.62+.72*dust)+fringe,0.,1.);
}
vec3 shadeAureliaD(vec3 n,vec3 s,vec3 eye,vec3 tx,vec3 ty,float foot,int mode) {
  float h=dgHeight(n), e=clamp(foot*.80,.003,.019);
  float hx=dgHeight(normalize(n+tx*e)), hy=dgHeight(normalize(n+ty*e));
  vec3 bn=normalize(n-.52*(tx*(hx-h)+ty*(hy-h))/e);
  float sun=dot(n,s), day=smoothstep(-.020,.019,sun);
  float lit=max(0.,dot(bn,s))*day;
  float large=dgNoise(n*5.+7.);
  float grit=dgNoise(n*45.+56.);
  float field=dgNoise(n*14.+22.);
  float fine=dgNoise(n*137.+79.)*(1.-smoothstep(.01,.025,foot));
  float rays=dgRays(n);
  // Navy-old powder pools, ochre substrate, freshly excavated ivory.
  float old=smoothstep(-.35,.6,n.x*.43-n.y*.55-n.z*.25+(large-.5)*1.2);
  vec3 loose=mix(vec3(.105,.124,.15),vec3(.35,.26,.17),field);
  vec3 pale=mix(vec3(.31,.28,.25),vec3(.62,.56,.43),large);
  float fresher=clamp((1.-old)*.66+rays*.87+.2*max(0.,h)*10.,0.,1.);
  vec3 surf=mix(loose,pale,fresher);
  surf*=.91+.20*grit+.13*(fine-.5);
  surf*=1.-.38*smoothstep(.002,.04,-h);
  if(mode==1) {
    surf=vec3(.50,.50,.50)*(1.-.17*smoothstep(.011,.050,-h));
    lit=pow(lit,.72);
  } else if(mode==2) {
    surf=mix(vec3(.115,.195,.28),vec3(.37,.29,.21),1.-old);
    surf=mix(surf,vec3(.86,.68,.23),rays*.93);
    surf=mix(surf,vec3(.59,.24,.08),smoothstep(.002,.046,-h)*.57);
  }
  float backscatter=.06*pow(max(0.,dot(s,eye)),5.)*day;
  return surf*(.019+backscatter+lit*1.18)*vec3(1.02,.982,.913);
}
`;

export function createAureliaDGlobe(THREE, radius, { mode = 'natural' } = {}) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('radius');
  if (!DG_MODES.includes(mode)) throw new RangeError('mode');
  const material = new THREE.ShaderMaterial({
    uniforms:{ uLight:{value:new THREE.Vector3(-.52,.36,.78).normalize()}, uMode:{value:DG_MODES.indexOf(mode)} },
    vertexShader: `
      varying vec3 dgLocal, dgWorld, dgAxisX, dgAxisY, dgAxisZ;
      void main() {
        dgLocal = normal;
        mat3 m=mat3(modelMatrix);
        dgAxisX=normalize(m[0]); dgAxisY=normalize(m[1]); dgAxisZ=normalize(m[2]);
        vec4 w=modelMatrix*vec4(position,1.);
        dgWorld=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform vec3 uLight;
      uniform int uMode;
      varying vec3 dgLocal, dgWorld, dgAxisX, dgAxisY, dgAxisZ;
      ${DG_SURFACE_GLSL}
      void main() {
        vec3 n=normalize(dgLocal);
        vec3 t=normalize(cross(abs(n.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.),n)), b=cross(n,t);
        // Candidate adapter assumes the usual uniform-scale orbit sphere.
        vec3 light=normalize(uLight), view=normalize(cameraPosition-dgWorld);
        vec3 sl=vec3(dot(light,dgAxisX),dot(light,dgAxisY),dot(light,dgAxisZ));
        vec3 vl=vec3(dot(view,dgAxisX),dot(view,dgAxisY),dot(view,dgAxisZ));
        vec3 objectDx=dFdx(n), objectDy=dFdy(n);
        float pixel=min(.032,max(length(objectDx),length(objectDy)));
        vec3 color=shadeAureliaD(n,sl,vl,t,b,pixel,uMode);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius,64,48),material);
  mesh.name='dgarden-i-ejecta-globe';
  mesh.userData.aureliaD=true;
  mesh.userData.setAureliaDMode = next => {
    if (!DG_MODES.includes(next)) throw new RangeError('mode');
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
]);
