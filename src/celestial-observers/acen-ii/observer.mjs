/**
 * Toliman II / acen-ii: procedural observation of a fictional Atlas moon.
 * No external assets. The name "Toliman" also belongs to real Alpha Cen B:
 * this satellite and its in-game gaseous parent are not detections.
 */
export const ACEN_II_ID = 'acen-ii';
export const ACEN_II_SYSTEM = 'alpha-centauri';
export const ACEN_II_PARENT = 'alpha-cen-ab';
export const ACEN_II_MODES = Object.freeze(['natural', 'relief', 'survey']);
const unit = v => {
  if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) throw new TypeError('Expected a finite direction');
  const d = Math.hypot(...v);
  if (d < 1e-10) throw new RangeError('Direction must be nonzero');
  return v.map(n => n / d);
};
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const plus = (a, b, scale = 1) => a.map((x, i) => x + b[i] * scale);
const axisV = (lat, lon) => {
  const r = Math.PI / 180, c = Math.cos(lat * r);
  return [c * Math.cos(lon * r), Math.sin(lat * r), c * Math.sin(lon * r)];
};
const regions = [
  ['shear', '错移双脊', 4, 61, 0.92, '对照一对冰脊穿过旧裂带时的错移。'],
  ['basin', '暗色凹地', -26, 108, 0.94, '找出撞击凹地的暗底、窄亮缘与外侧旧裂带。'],
  ['plains', '北侧冰原', 52, 245, 0.91, '比较较亮冰原与相邻的暗色裂带。'],
];
export const ACEN_II_REGIONS = Object.freeze(regions.map(([id,label,lat,lon,threshold,note]) =>
  Object.freeze({id,label,lat,lon,threshold,note,normal:Object.freeze(axisV(lat,lon))})));
export const ACEN_II_DISCLOSURE = 'Toliman II 与游戏中的母体是虚构设定。裂纹、色彩和高程均为程序推演；伪色不是望远镜测量。';

export function isTolimanIITarget(target) {
  if (!target || typeof target !== 'object') return false;
  const body = target.body ?? target;
  return (target.id ?? body.id) === ACEN_II_ID && body.id === ACEN_II_ID &&
    (target.systemId ?? body.systemId) === ACEN_II_SYSTEM &&
    (target.parentId ?? body.parentId) === ACEN_II_PARENT &&
    (target.isMoon ?? body.isMoon) === true &&
    [target.isMoon, body.isMoon].every(value => value == null || value === true) &&
    !target.isStar && !body.isStar &&
    !target.procedural && !body.procedural &&
    [target.systemId, body.systemId].every(id => id == null || id === ACEN_II_SYSTEM) &&
    [target.parentId, body.parentId].every(id => id == null || id === ACEN_II_PARENT);
}

/** A shell-owned session is created on entry and closed on exit; no global state. */
export function createTolimanIIObservation() {
  let mode = 'natural', closed = false;
  const records = new Map();
  const assertOpen = () => { if (closed) throw new Error('Toliman II observation has ended'); };
  const inspect = localNormal => {
    assertOpen();
    const n = unit(localNormal);
    return ACEN_II_REGIONS.find(r => dot(n,r.normal) >= r.threshold) ?? null;
  };
  return Object.freeze({
    setMode(next) {
      assertOpen();
      if (!ACEN_II_MODES.includes(next)) throw new RangeError('Unsupported Toliman II display mode');
      mode = next;
    },
    inspect,
    record(localNormal) {
      const region = inspect(localNormal);
      if (!region) return null;
      const key = region.id + ':' + mode;
      if (!records.has(key)) records.set(key, Object.freeze({ id: region.id, mode, evidence: 'fictional-model' }));
      return records.get(key);
    },
    snapshot() {
      return Object.freeze({ mode, closed, records: Object.freeze([...records.values()]),
        complete: records.has('shear:natural') && records.has('shear:relief') &&
          records.has('basin:natural') && records.has('plains:survey') });
    },
    close() { closed = true; },
  });
}

const glVec = v => 'vec3(' + v.map(x => x.toFixed(8)).join(', ') + ')';
// Object-normal coordinates bind geology to the body (not the observer or light).
// Colors are linear RGB. No atmosphere, emissions, life, or measured chemistry.
export const ACEN_II_SURFACE_GLSL = String.raw`
float iiHash(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x+p.y)*p.z);
}
float iiNoise(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(iiHash(i), iiHash(i+vec3(1,0,0)),f.x),
                 mix(iiHash(i+vec3(0,1,0)),iiHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(iiHash(i+vec3(0,0,1)),iiHash(i+vec3(1,0,1)),f.x),
                 mix(iiHash(i+vec3(0,1,1)),iiHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float iiGrain(vec3 n) {
  return .58*iiNoise(n*9.1)+.28*iiNoise(n*21.3+7.4)+.14*iiNoise(n*51.6+12.6);
}
vec2 iiRift(float d, float w) {
  float a=abs(d);
  float lane=1.-smoothstep(w*.26,w*.87,a);
  float banks=1.-smoothstep(w*.08,w*.45,abs(a-w*.88));
  return vec2(lane,banks);
}
vec2 iiBasin(vec3 n, vec3 center, float radius) {
  float a=length(n-center)/radius;
  // The outer rim ends at 1 + 1/5.8, and roughness displaces a by
  // at most 0.0425. Beyond 1.22 both terms must be exactly zero.
  if (a>1.22) return vec2(0.);
  a+=(iiNoise(n*49.7+34.)-.5)*.085;
  return vec2(1.-smoothstep(.68,1.,a), max(0.,1.-abs(a-1.)*5.8));
}
// height, dark-fracture fraction, frost index, narrow raised bank
vec4 iiTerrain(vec3 n, float grain, float footprint) {
  float p=dot(n,vec3(-.28,.42,.862));
  float shattered=iiNoise(n*44.1+18.7)-.5;
  float jitter=.028*sin(n.y*7.7+n.x*4.1) + .033*(grain-.5) + .012*shattered;
  float width=max(.009,1.22*footprint)*(1.+.52*(iiNoise(n*14.8+38.)-.5));
  float fault=dot(n,vec3(.52,.81,-.268))-.44+jitter*.65;
  // The second band is displaced across a transverse fault.
  float shear=.08*smoothstep(-.023,.029,fault);
  vec2 a=iiRift(dot(n,vec3(.73,.62,-.286))-.20+jitter,width*1.16);
  vec2 b=iiRift(dot(n,vec3(.33,.83,-.448))+.165+jitter*.63+shear,width*.83);
  vec2 c=iiRift(dot(n,vec3(.81,-.29,.509))-.42+.037*sin(n.x*11.+n.z*6.),width*.95);
  vec2 d=iiRift(p-.42+.063*sin(n.x*9.1+n.y*8.),width*.74);
  vec2 e=iiRift(dot(n,vec3(-.42,.57,.704))+.43+.008*sin(n.z*23.),width*.55);
  float breaks=.70+.30*smoothstep(.38,.65,grain);
  float splay=abs(dot(n,vec3(.73,.62,-.286))-.147+jitter-.019*sin(n.z*17.));
  float ribbons=(1.-smoothstep(width*.30,width*.78,splay))*smoothstep(.37,.63,iiNoise(n*9.3+20.));
  float lane=max(max(a.x,b.x)*breaks,max(c.x,max(d.x*.71,max(e.x*.56,ribbons*.46))));
  float bank=max(max(a.y,b.y),max(c.y,max(d.y*.66,e.y*.52)));
  vec2 ba=iiBasin(n,${glVec(ACEN_II_REGIONS[1].normal)},.177);
  vec2 bb=iiBasin(n,normalize(vec3(-.75,.30,-.59)),.105);
  float floorIce=max(ba.x,bb.x*.73);
  float rim=max(ba.y,bb.y*.76);
  float broad=iiNoise(n*4.7+19.5);
  float north=smoothstep(.16,.85,n.y+.17*(grain-.5));
  float frost=clamp(.25+.31*grain+.46*north-.50*lane-.32*floorIce+.21*broad,0.,1.);
  float height=.026*(broad-.5)+.019*(grain-.5)-.014*lane+.016*bank-.039*floorIce+.019*rim;
  return vec4(height,max(lane*.89,floorIce*.70),frost,max(bank,rim));
}

vec3 shadeTolimanII(vec3 n, vec3 s, vec3 ray, vec3 tangentX, vec3 tangentY, float footprint, int mode) {
  float grain=iiGrain(n);
  vec4 f=iiTerrain(n,grain,footprint);
  float e=clamp(footprint*.78,.0018,.019);
  vec3 sx=normalize(n+tangentX*e), sy=normalize(n+tangentY*e);
  float dx=(iiTerrain(sx,iiGrain(sx),footprint).x - f.x)/e;
  float dy=(iiTerrain(sy,iiGrain(sy),footprint).x - f.x)/e;
  vec3 bumpN=normalize(n-(tangentX*dx+tangentY*dy)*.34);
  float day=smoothstep(-.027,.034,dot(n,s));
  float lit=max(0.,dot(bumpN,s));
  vec3 dirty=mix(vec3(.071,.093,.115),vec3(.245,.155,.096),smoothstep(.40,.69,grain));
  vec3 ice=mix(vec3(.14,.23,.32),vec3(.66,.80,.86),f.z);
  float stains=smoothstep(.4,.67,iiNoise(n*7.2+4.3));
  ice*=mix(vec3(.81,.83,.82),vec3(1.12,1.11,1.07),stains);
  vec3 albedo=mix(ice,dirty,f.y*.91);
  albedo=mix(albedo,vec3(.74,.82,.82),f.w*.39);
  float small=iiNoise(n*190.+51.)-.5;
  albedo*=.94+.22*small*(1.-smoothstep(.003,.010,footprint));
  if (mode==1) {
    albedo=vec3(.50,.51,.51)*(1.-.23*f.y);
    lit=pow(lit,.70);
  } else if (mode==2) {
    albedo=mix(vec3(.115,.190,.204),vec3(.29,.84,.72),f.z);
    albedo=mix(albedo,vec3(.71,.32,.095),f.y);
    albedo=mix(albedo,vec3(.81,.87,.78),f.w*.45);
  }
  vec3 h=s+ray;
  float glint=mode==0 ? pow(max(0.,dot(bumpN,h)/max(.00001,length(h))),37.)*.073*f.z*day : 0.;
  return albedo*(.016 + day*(.045+1.13*lit))*vec3(1.,.978,.94) + glint;
}
`;

/**
 * Candidate adapter for the ordinary grand-orbit planet factory. The shared stage
 * supplies uLight in world space; leave rings/atmosphere absent and own only mesh.
 * The fixed macro structure uses 3D object-space fields without longitude seams.
 */
export function createTolimanIIGlobe(THREE, radius, { mode = 'natural' } = {}) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('radius');
  if (!ACEN_II_MODES.includes(mode)) throw new RangeError('mode');
  const material = new THREE.ShaderMaterial({
    uniforms:{ uLight:{value:new THREE.Vector3(-.52,.36,.78).normalize()}, uMode:{value:ACEN_II_MODES.indexOf(mode)} },
    vertexShader: `
      varying vec3 iiLocal, iiWorld, iiAxisX, iiAxisY, iiAxisZ;
      void main() {
        iiLocal = normal;
        mat3 m=mat3(modelMatrix);
        iiAxisX=normalize(m[0]); iiAxisY=normalize(m[1]); iiAxisZ=normalize(m[2]);
        vec4 w=modelMatrix*vec4(position,1.);
        iiWorld=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform vec3 uLight;
      uniform int uMode;
      varying vec3 iiLocal, iiWorld, iiAxisX, iiAxisY, iiAxisZ;
      ${ACEN_II_SURFACE_GLSL}
      void main() {
        vec3 n=normalize(iiLocal);
        vec3 t=normalize(cross(abs(n.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.),n)), b=cross(n,t);
        // Candidate adapter assumes the usual uniform-scale orbit sphere.
        vec3 light=normalize(uLight), view=normalize(cameraPosition-iiWorld);
        vec3 sl=vec3(dot(light,iiAxisX),dot(light,iiAxisY),dot(light,iiAxisZ));
        vec3 vl=vec3(dot(view,iiAxisX),dot(view,iiAxisY),dot(view,iiAxisZ));
        vec3 objectDx=dFdx(n), objectDy=dFdy(n);
        float pixel=min(.032,max(length(objectDx),length(objectDy)));
        vec3 color=shadeTolimanII(n,sl,vl,t,b,pixel,uMode);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius,64,48),material);
  mesh.name='acen-ii-faulted-ice-globe';
  mesh.userData.tolimanII=true;
  mesh.userData.setTolimanIIMode = next => {
    if (!ACEN_II_MODES.includes(next)) throw new RangeError('mode');
    material.uniforms.uMode.value=ACEN_II_MODES.indexOf(next);
  };
  return mesh;
}

function still(id, mode, lat, lon, range, light, shift=[0,0]) {
  const v=axisV(lat,lon);
  const lightDirection=Array.isArray(light) && light.length===2 ? axisV(...light) : unit(light);
  const aim=plus(plus(v,[0,1,0],shift[1]),[-v[2],0,v[0]],shift[0]);
  return Object.freeze({id,mode,position:Object.freeze(v.map(x=>x*range)),aim:Object.freeze(aim),light:Object.freeze(lightDirection)});
}
export const ACEN_II_COMPONENT_VIEWS=Object.freeze([
  still('01-arrival-globe','natural',22,48,3.28,[29,16],[.02,.02]),
  still('02-crossing-bands','natural',4,61,2.52,[16,9]),
  still('03-grazing-double-ridge','relief',1,58,1.88,[18,-15]),
  still('04-basin-ejecta','natural',-26,108,1.96,[-8,70]),
  still('05-basin-rim','relief',-22,106,2.25,[23,35]),
  still('06-northern-frost','survey',52,245,2.38,[64,166]),
  still('07-opposing-hemisphere','natural',11,227,3.35,[4,174]),
  still('08-limb-shadow','natural',-9,312,2.67,[15,226],[.08,.03]),
]);
