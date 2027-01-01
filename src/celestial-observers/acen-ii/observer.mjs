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
  const scale = Math.max(...v.map(Math.abs));
  if (!scale || (scale < 1e-10 && Math.hypot(...v) < 1e-10)) throw new RangeError('Direction must be nonzero');
  const scaled = v.map(n => n / scale), d = Math.hypot(...scaled);
  return scaled.map(n => n / d);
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
    [target.route,body.route].every(r => r == null || r === 'atlas-orbit:acen-ii') &&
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
  const tasks = [['shear','natural','自然色双脊'],['shear','relief','斜照双脊'],
    ['basin','natural','自然色凹地'],['plains','survey','伪色冰原']];
  const remaining = () => tasks.filter(([id,m]) => !records.has(id+':'+m));
  return Object.freeze({
    guidance() {
      const todo = remaining();
      return todo.length ? '对照 '+(tasks.length-todo.length)+'/4 · 待测 '+todo[0][2] : '对照 4/4 · 双脊斜影、暗底与高反照冰原均已取样';
    },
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
        complete: remaining().length === 0 });
    },
    close() { closed = true; },
  });
}


// A catalog normal aimed at the eye is off the bottom of the flight display:
// for a parked moon asin(1.11 / 1.44) > 74° / 2. Instead use a visible ray
// through the live mesh. Leave the camera and all flight input with the player.
function sightline(THREE, mesh, camera, canvas, region) {
  if (!ACEN_II_REGIONS.includes(region)) throw new RangeError('Unknown Toliman II region');
  const rect = canvas.getBoundingClientRect();
  if (!(rect.width > 0 && rect.height > 0)) return null;
  camera.updateWorldMatrix(true, false);
  mesh.updateWorldMatrix(true, false);
  const caster = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const original = mesh.quaternion.clone();
  const site = new THREE.Vector3(...region.normal);
  const hitNormal = () => {
    const hit = caster.intersectObject(mesh, false)[0];
    return hit ? mesh.worldToLocal(hit.point.clone()).normalize() : null;
  };
  for (const [x,y] of [[.62,.74],[.65,.70],[.57,.81],[.50,.75],[.47,.68],[.55,.63],
                      [.36,.76],[.52,.51],[.42,.43],[.68,.46],[.62,.32],[.50,.28]]) {
    const cx = rect.left + x * rect.width, cy = rect.top + y * rect.height;
    if (canvas.ownerDocument.elementFromPoint(cx,cy) !== canvas) continue;
    caster.setFromCamera(point.set(x*2-1,1-y*2), camera);
    const normal = hitNormal();
    if (!normal) continue;
    // Transform into the mesh parent's frame; the orbit group may be scaled.
    mesh.quaternion.setFromUnitVectors(site, normal.applyQuaternion(original));
    mesh.updateWorldMatrix(true, false);
    // Verify a second time after displacement. A crest on the limb can occult
    // a formerly visible footprint; do not report success on a hidden patch.
    const check = hitNormal();
    if (check && check.dot(site) > .995) {
      return {x, y, note: '点取'+region.label+' · 月面左起 '+Math.round(100*x)+'%，上起 '+Math.round(100*y)+'%'};
    }
    mesh.quaternion.copy(original);
    mesh.updateWorldMatrix(true, false);
  }
  return null;
}

// The CPU mesh is the same terrain intersected by Three's native Raycaster.
// Keep radial normals as object-local geology coordinates. Fragment normals
// are separately reconstructed from the macro shape and the micro relief.
function sculptTolimanII(THREE,radius) {
  const geometry = new THREE.SphereGeometry(radius,224,128);
  const {position,normal} = geometry.attributes;
  const [u,v,w] = ACEN_II_REGIONS[1].normal;
  const smooth = t => t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
  const sq = x => x*x;
  for (let i=0; i<normal.count; ++i) {
    const x=normal.getX(i), y=normal.getY(i), z=normal.getZ(i);
    const warp = Math.sin(22*x-9*y+2*z) * Math.cos(14*z+12*y);
    const s = x*.73+y*.62-z*.286-.20+.028*Math.sin(7.7*y+4.1*x);
    const arch = Math.sin(x*7+y*2)*Math.cos(10*z-2*x);
    let h = .00165*arch + .00087*warp - .0015*Math.exp(-sq(s/.018));
    const d2 = sq(x-u)+sq(y-v)+sq(z-w);
    if (d2 < .0784) {
      const r = Math.sqrt(d2)/.177 + warp*.030;
      h += -.0104*(1-smooth((r-.52)/.46))
        + .0058*Math.exp(-sq((r-1.0)/.154)) + .005*Math.exp(-sq(r/.192));
    }
    const r = radius*(1+h);
    position.setXYZ(i,x*r,y*r,z*r);
  }
  geometry.computeBoundingSphere();
  return geometry;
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
  // At the limb a ridge can be narrower than a single fragment. Widen
  // the filter, not the crack itself, and conserve the crest's coverage.
  float px=clamp(fwidth(d),.0005,.024);
  float core=w*.48, edge=w*.36+.66*px, shoulder=w*.41+.78*px;
  float lane=(1.-smoothstep(core-edge,core+edge,a))*min(1.,w/edge);
  float banks=(1.-smoothstep(.0,shoulder,abs(a-w*.94)))*min(1.,w*.47/shoulder);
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
const vec3 II_BASIN = ${glVec(ACEN_II_REGIONS[1].normal)};
// Primary and conjugate faults separate into en echelon ice rafts. All
// coordinates are tied to the body, including the finest edge fragmentation.
vec4 iiTerrain(vec3 n, float grain, float footprint) {
  float cover=iiNoise(n*4.7+19.5);
  float joint=iiNoise(n*42.1+18.7)-.5;
  float flake=iiNoise(n*119.7+7.2)-.5;
  float wrinkle=iiNoise(n*293.1+24.4)-.5;
  float micro=1.-smoothstep(.0018,.007,footprint);
  float splinters=(flake*.0048+wrinkle*.0013)*micro;
  float jitter=.028*sin(n.y*7.7+n.x*4.1) + .033*(grain-.5) + .012*joint + splinters;
  float width=.0138*(1.+.63*(iiNoise(n*14.8+38.)-.5));
  float fault=dot(n,vec3(.52,.81,-.268))-.099+jitter*.65;
  float shear=.066*smoothstep(-.015,.034,fault);
  float seam=dot(n,vec3(.73,.62,-.286))-.20+jitter;
  float offset=dot(n,vec3(.33,.83,-.448))+.165+jitter*.63+shear;
  vec2 a=iiRift(seam,width*1.16);
  vec2 b=iiRift(offset,width*.83);
  vec2 c=iiRift(dot(n,vec3(.81,-.29,.509))-.42+.037*sin(n.x*11.+n.z*6.)+jitter*.52,width*.95);
  vec2 d=iiRift(dot(n,vec3(-.28,.42,.862))-.42+.063*sin(n.x*9.1+n.y*8.)+jitter*.55,width*.74);
  vec2 e=iiRift(dot(n,vec3(-.42,.57,.704))+.43+.008*sin(n.z*23.)-jitter*.63,width*.55);
  float breaks=.62+.38*smoothstep(.30,.60,grain+.14*joint);
  float splay=abs(seam+.053-.019*sin(n.z*17.));
  float ribbons=(1.-smoothstep(width*.30,width*.78,splay))*smoothstep(.37,.63,iiNoise(n*9.3+20.));
  float lane=max(max(a.x,b.x)*breaks,max(c.x,max(d.x*.71,max(e.x*.56,ribbons*.46))));
  float bank=max(max(a.y,b.y),max(c.y,max(d.y*.66,e.y*.52)))*(.82+.36*joint);
  // Subparallel, discontinuous cracks feather out from the main shear belt.
  float belt=1.-smoothstep(.017,.128,min(abs(seam),abs(offset)));
  float tiles=abs(fract(seam*61.+joint*.61+.19*flake)-.5);
  float faults=(1.-smoothstep(.02,.16,tiles))*belt*smoothstep(-.32,.28,joint)*micro;
  vec2 ba=iiBasin(n,II_BASIN,.177);
  vec2 bb=iiBasin(n,normalize(vec3(-.75,.30,-.59)),.105);
  float ring=length(n-II_BASIN)/.177;
  float peak=1.-smoothstep(.05,.275,ring+.11*joint);
  float bench=1.-smoothstep(.012,.095,abs(ring-.807+.047*flake));
  float floorIce=max(ba.x,bb.x*.73)*(1.-.7*peak);
  float rim=max(ba.y,bb.y*.76)+.4*bench+.67*peak;
  // Smooth domain-warped distance to convergent ice rafts. Long scars
  // fade somewhat under newer fine floes, rather than crossing every layer.
  float shard=iiNoise(n*28.+3.8*joint+8.6)-.5;
  float edgeNoise=iiNoise(n*83.1+vec3(1.6*shard,.3*joint,.4*flake))-.5;
  float fissure=1.-smoothstep(.009,.089+14.*footprint,abs(shard+.13*edgeNoise));
  float rubble=smoothstep(-.31,.27,grain-.52+joint*.28);
  float wake=smoothstep(.32,.73,cover)*(.33+.67*rubble);
  float raft=fissure*wake;
  float debris=(1.-smoothstep(.015,.102,abs(edgeNoise)))*rubble*micro;
  lane*=1.-.34*wake;
  float north=smoothstep(.16,.85,n.y+.17*(grain-.5));
  float frost=clamp(.135+.37*grain+.34*north-.43*lane-.32*floorIce+.21*cover+.18*joint-.13*raft+.20*shard+.07*edgeNoise,0.,1.);
  float block=iiNoise(vec3(n.x*128.+joint*2.,n.y*67.,n.z*32.)+7.);
  float rake=block-.5;
  float height=.022*(grain-.5)+.008*joint+.0027*flake+.00074*wrinkle*micro
              -.0011*raft-.00045*debris+.0038*shard+.00135*edgeNoise
              +.005*rake*(.24+.76*belt)-.0016*faults
              -.0045*lane+.0058*bank-.009*floorIce+.0054*rim;
  return vec4(height,clamp(max(lane*.89,floorIce*.70)+.22*faults+.10*belt+.21*raft+.08*debris,0.,1.),frost,clamp(max(bank,rim),0.,1.));
}

vec3 shadeTolimanII(vec3 n, vec3 s, vec3 ray, vec3 surface, float footprint, int mode) {
  float grain=iiGrain(n);
  vec4 f=iiTerrain(n,grain,footprint);
  // Invert the non-orthogonal screen-space Jacobian once rather than
  // re-evaluating the entire terrain field at two additional samples.
  vec3 ex=dFdx(n), ey=dFdy(n);
  vec3 tx=cross(ey,n), ty=cross(n,ex);
  float det=dot(ex,tx);
  vec3 slope=(dFdx(f.x)*tx+dFdy(f.x)*ty)*(sign(det)/max(abs(det),1e-12));
  float fade=1.-smoothstep(.006,.026,footprint);
  // Bound the steepest subpixel gradients; a 2×2 derivative quad cannot
  // justify an almost horizontal normal on an unresolved shadow edge.
  vec3 bumpN=normalize(surface-slope*.39*fade*inversesqrt(1.+.19*dot(slope,slope)));
  // The relief channel is a synthetic low-angle reconstruction, not a palette
  // switch. A second virtual light grazes the sky-plane from image left.
  if(mode==1) {
    vec3 grazing=s-ray*dot(s,ray);
    s=normalize(grazing+.37*ray);
  }
  float day=smoothstep(-.048,.076,dot(n,s));
  float lit=max(0.,(dot(bumpN,s)+.06)/1.06);
  float mottles=iiNoise(n*12.3+4.3);
  float ore=smoothstep(.40,.69,.63*grain+.37*mottles);
  vec3 dirty=mix(vec3(.043,.069,.092),vec3(.31,.133,.059),ore);
  vec3 ice=mix(vec3(.068,.154,.228),vec3(.75,.858,.898),f.z);
  ice*=mix(vec3(.71,.78,.80),vec3(1.17,1.13,1.09),smoothstep(.26,.76,mottles));
  vec3 albedo=mix(ice,dirty,f.y*.93);
  albedo=mix(albedo,vec3(.82,.87,.86),f.w*.53);
  float small=iiNoise(n*394.+51.)-.5;
  albedo*=.97+.25*small*(1.-smoothstep(.0015,.004,footprint));
  float cavity=1.-.32*f.y*(1.-.60*lit);
  if (mode==1) {
    albedo=vec3(.60,.63,.67)*(1.-.27*f.y);
    lit=pow(lit,.67);
  } else if (mode==2) {
    albedo=mix(vec3(.078,.112,.20),vec3(.29,.91,.74),smoothstep(.28,.88,f.z));
    albedo=mix(albedo,vec3(.96,.27,.046),f.y);
    albedo=mix(albedo,vec3(.93,.89,.74),f.w*.54);
  }
  vec3 h=s+ray;
  float glint=mode==0 ? pow(max(0.,dot(bumpN,h)/max(.00001,length(h))),39.)*.098*f.z*day : 0.;
  vec3 fill=vec3(.025,.040,.060)+day*vec3(.053,.065,.079);
  return albedo*cavity*(fill + day*1.04*lit*vec3(1.,.963,.895)) + glint;
}
`;

/**
 * Toliman II is the actual primary produced by createGrandOrbitStage. The stage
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
        // The orbit's uniform parent scale cancels when the face normal is
        // normalized. Use the actual displaced mesh for the large-scale slope.
        vec3 wn=normalize(cross(dFdx(iiWorld),dFdy(iiWorld)));
        vec3 surface=vec3(dot(wn,iiAxisX),dot(wn,iiAxisY),dot(wn,iiAxisZ));
        vec3 light=normalize(uLight), view=normalize(cameraPosition-iiWorld);
        vec3 sl=vec3(dot(light,iiAxisX),dot(light,iiAxisY),dot(light,iiAxisZ));
        vec3 vl=vec3(dot(view,iiAxisX),dot(view,iiAxisY),dot(view,iiAxisZ));
        vec3 objectDx=dFdx(n), objectDy=dFdy(n);
        float pixel=min(.032,max(length(objectDx),length(objectDy)));
        vec3 color=shadeTolimanII(n,sl,vl,surface,pixel,uMode);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(sculptTolimanII(THREE,radius),material);
  mesh.name='acen-ii-faulted-ice-globe';
  mesh.userData.tolimanII=true;
  mesh.userData.alignTolimanIISite = (camera,canvas,region) => sightline(THREE,mesh,camera,canvas,region);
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
