import * as THREE from 'three';
import { SOLAR_BODIES } from '../world-data.js';
import { runMercuryAssetWorker } from './mercury-pds-worker.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

const mercury = SOLAR_BODIES.find(body => body.id === 'mercury');

// Ordinary Sol selection and warp preserve the catalogue object. A pad launch
// instead returns the exact visualBody of the active, nonprocedural landing.
export function usesMercuryRelief(target, state = {}) {
  const body = target?.body ?? target;
  if (body?.id !== 'mercury' || (target.id != null && target.id !== body.id)
      || body.isMoon || target.isMoon || target.isStar || body.isStar
      || (target.isMoon == null && state.selectedMoon)
      || target.parentId != null || body.parentId != null
      || body.procedural || target.procedural || state.procedural || state.scaleId === 7
      || state.systemSpec?.procedural || state.systemSpec?.isSol === false
      || [body.systemId, target.systemId, state.systemSpec?.id, state.selectedSystemId]
        .some(id => id != null && id !== 'sol')) return false;
  const planets = state.systemSpec?.planets;
  if (planets != null && (!Array.isArray(planets) || planets.find(p => p?.id === 'mercury') !== mercury)) return false;
  if (body === mercury) return true;
  const source = state.surfaceTarget;
  return target === body && source?.visualBody === body && source.id === 'mercury'
    && source.procedural === false && !source.isMoon && !source.isStar && source.parentId == null
    && (source.systemId == null || source.systemId === 'sol')
    && !state.systemSpec && !state.currentPlanetSpec && state.selectedPlanet === 'mercury'
    && body.kind === mercury.kind && body.material === mercury.material;
}

// MDIS feature centres and nominal diameters. Orient the *map*, not the
// stage/camera, so Caloris is visible immediately. No ephemeris is implied.
export const CALORIS = Object.freeze({ latitude:31.5, east:162.7, diameterKm:1550 });
export const CUNNINGHAM = Object.freeze({ latitude:30.27, east:157.2, diameterKm:38 });
export const ATGET = Object.freeze({ latitude:25.59, east:166.7, diameterKm:100 });
export function mercuryLandmark({latitude, east, diameterKm}) {
  const lat = THREE.MathUtils.degToRad(latitude);
  const lon = THREE.MathUtils.degToRad(298 - east);
  return new THREE.Vector4(Math.cos(lon)*Math.cos(lat), Math.sin(lat), Math.sin(lon)*Math.cos(lat),
    2*Math.sin(diameterKm/(4*mercury.realRadiusKm)));
}
// Keep the V1 sky orientation; east is 298 degrees at the local +X.
export function mercuryMapUv({latitude, east}) {
  return new THREE.Vector2(THREE.MathUtils.euclideanModulo((east+180)/360,1), latitude/180+.5);
}


const feature = place => 'vec4(' + mercuryLandmark(place).toArray().map(n=>n.toFixed(9)).join(',') + ')';
const CALORIS_BOUNDS=Object.freeze([117,210,-6,69]);

const WORLD_SIZE=Object.freeze([1024,512]), CALORIS_SIZE=Object.freeze([1024,768]);
let observed, active, failure, deadline, consumers=0;

async function mercuryAssetInputs() {
  // Keep exact split-built paths under the bundler's control, including
  // a release hosted inside a subdirectory or an inline single-HTML build.
  const [w,c]=await Promise.all([import('./mercury-pds-data.js'),import('./mercury-pds-caloris.js')]);
  if (w.MERCURY_REGION.length!==4 || w.MERCURY_REGION.some((v,i)=>v!==CALORIS_BOUNDS[i]) ||
      w.MERCURY_TEXTURE_WIDTH!==WORLD_SIZE[0] || w.MERCURY_TEXTURE_HEIGHT!==WORLD_SIZE[1] ||
      w.MERCURY_REGION_WIDTH!==CALORIS_SIZE[0] || w.MERCURY_REGION_HEIGHT!==CALORIS_SIZE[1]) {
    throw new Error('Mercury atlas dimensions do not match the material');
  }
  const block=([width,height],encoded,delta)=>({width,height,encoded,delta});
  return [
    block(WORLD_SIZE,w.MERCURY_HEIGHT_RGBA,w.MERCURY_TEXTURE_DELTA),
    block(CALORIS_SIZE,c.MERCURY_REGION_RGBA,true),
  ];
}

function shareTextureSource(buffer,[width,height]) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength!==width*height*4) {
    throw new Error('Invalid Mercury worker result');
  }
  const source=new THREE.Source({data:new Uint8Array(buffer),width,height});
  source.needsUpdate=true;
  return source;
}

function ensureMercuryTerrain() {
  if (observed) return Promise.resolve(observed);
  if (failure) return Promise.reject(failure);
  if (!active) {
    const job=runMercuryAssetWorker(mercuryAssetInputs);
    active=job;
    job.terrain=job.promise.then(({world,caloris})=>{
      if (active!==job) throw new DOMException('Obsolete Mercury job','AbortError');
      observed=[shareTextureSource(world,WORLD_SIZE),shareTextureSource(caloris,CALORIS_SIZE)];
      return observed;
    }).catch(error=>{
      // A hostile CSP, missing Worker, or failed asset has a safe
      // page-lifetime fallback. It never tries a synchronous decode.
      if (active===job && error.name!=='AbortError') failure=error;
      throw error;
    }).finally(()=>{ if (active===job) active=null; });
  }
  return active.terrain;
}

function retainMercuryTerrain() {
  clearTimeout(deadline);
  consumers++;
  const promise=ensureMercuryTerrain();
  let ended=false;
  const release=()=>{
    if (ended) return;
    ended=true;
    if (--consumers || !active) return;
    const pending=active;
    // A preview→flight or immediate re-entry can transfer ownership.
    deadline=setTimeout(()=>{
      if (consumers || active!==pending) return;
      active=null;
      pending.abort();
    },160);
  };
  return {promise,release};
}

export function prepareMercuryTerrain() {
  const {promise,release}=retainMercuryTerrain();
  return promise.then(()=>undefined).finally(release);
}

function stageTexture(source,index) {
  const raster=new THREE.DataTexture();
  raster.wrapS=index===0?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;
  raster.wrapT=THREE.ClampToEdgeWrapping;
  raster.minFilter=THREE.LinearMipmapLinearFilter;
  raster.magFilter=THREE.LinearFilter;
  raster.generateMipmaps=true;
  raster.colorSpace=THREE.NoColorSpace;
  raster.name=index===0?'mercury-global-mdis-dem':'mercury-caloris-regional-mdis-dem';
  // Trigger texture wrapper upload without modifying the shared, already
  // decoded source version. A preview and a flight can share GPU storage.
  raster.needsUpdate=true;
  raster.source=source;
  return raster;
}

function attachMercuryTerrain(globe) {
  const ticket=retainMercuryTerrain();
  const {uniforms}=globe.material;
  let alive=true, pending=null;
  const stop=()=>{
    if (!alive) return;
    alive=false;
    ticket.release();
    pending?.forEach(tex=>tex.dispose());
    pending=null;
    globe.onBeforeRender=()=>{};
    uniforms.uMercuryTerrain.value=null;
    uniforms.uMercuryCaloris.value=null;
  };
  // -1 waits for both uploads (also reset on disposal), 0 keeps the legacy
  // surface for this instance, and 1 switches both samplers together.
  const dispose=()=>{ stop(); uniforms.uPdsReady.value=-1; };
  const fallback=()=>{
    if (!alive) return;
    stop();
    uniforms.uPdsReady.value=0;
  };
  // The gallery can give up on one slow instance without poisoning the shared
  // decoder or switching this frame to measured relief after announcing fallback.
  globe.userData.mercuryTerrain={
    get state() {
      if (uniforms.uPdsReady.value===0) return 'fallback';
      if (!alive) return 'disposed';
      return uniforms.uPdsReady.value===1 && uniforms.uMercuryTerrain.value?.isDataTexture &&
        uniforms.uMercuryCaloris.value?.isDataTexture ? 'measured' : 'pending';
    },
    get needsRender() { return !!pending && uniforms.uPdsReady.value<0; },
    useFallback() { if (this.state==='pending') fallback(); },
  };
  globe.geometry.addEventListener('dispose',dispose);
  globe.material.addEventListener('dispose',dispose);
  void ticket.promise.then(sources=>{
    ticket.release();
    if (!alive) return;
    pending=[];
    sources.forEach((source,index)=>pending.push(stageTexture(source,index)));
    let step=0, lastFrame=-1;
    globe.onBeforeRender=renderer=>{
      if (!alive) return;
      const frame=renderer.info?.render?.frame;
      if (frame!=null && frame===lastFrame) return;
      lastFrame=frame;
      if (step<pending.length) {
        // At most one GPU upload/mip chain per frame on a cold renderer.
        // The V1 branch continues to draw until both planes are ready.
        try { renderer.initTexture(pending[step++]); }
        catch { fallback(); }
        return;
      }
      uniforms.uMercuryTerrain.value=pending[0];
      uniforms.uMercuryCaloris.value=pending[1];
      uniforms.uPdsReady.value=1;
      globe.onBeforeRender=()=>{};
    };
  }).catch(fallback);
}

export function makeMercuryGlobe(radius, reliefNormalGLSL) {
  const globe=new THREE.Mesh(new THREE.SphereGeometry(radius,96,64),new THREE.ShaderMaterial({
    uniforms:{
      uLight:{ value:new THREE.Vector3(1,0,0) },
      uDetailLevel:{ value:1 },
      uMercuryTerrain:{ value:null },
      uMercuryCaloris:{ value:null },
      uPdsReady:{ value:-1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 localDir,localSun,eye;
      uniform vec3 uLight;
      void main() {
        localDir=normalize(position);
        mat3 frame=mat3(modelMatrix);
        localSun=normalize(uLight*frame);
        vec4 world=modelMatrix*vec4(position,1.);
        eye=(cameraPosition-world.xyz)*frame;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMercuryTerrain,uMercuryCaloris;
      uniform float uDetailLevel,uPdsReady;
      varying vec3 localDir,localSun,eye;
      ${sphereNoiseGLSL}
      ${reliefNormalGLSL}
      const vec4 basin = ${feature(CALORIS)};
      const vec4 young = ${feature(CUNNINGHAM)};
      const vec4 dark = ${feature(ATGET)};

      // Intersect irregularly spaced impact spheres with the unit globe.
      // Every rim fades out before the nearest cell face. No UV/pole seams.
      // Analytic local gradients preserve narrow crater walls without the
      // checkerboard a pair of screen derivatives would produce near the limb.
      float slope(float a, float b, float d) {
        float t = clamp((d-a)/(b-a), 0., 1.);
        return 6.*t*(1.-t)/(b-a);
      }
      vec4 scars(vec3 p, float freq, float pixel) {
        vec3 u = p*freq;
        vec3 k = floor(u);
        float seed = worldHash(k);
        float r = mix(.125,.372,seed);
        vec3 jitter = vec3(worldHash(k + 12.3),worldHash(k + 6.7),worldHash(k - 5.8)) - .5;
        vec3 delta = fract(u) - .5 - jitter*(.99 - 2.*r);
        float d = length(delta)/r;
        float age = worldHash(k+21.9);
        float reflectance = worldHash(k+2.14);
        float width = min(.27, .10+.11*age+.42*pixel*freq/r);
        float wall = 1.-smoothstep(0., width, abs(d-.71));
        float floorMask = 1.-smoothstep(.39,.735,d);
        float rise = 1.-smoothstep(.84,1.,d);
        float profile = -.31*sign(d-.71)*slope(0.,width,abs(d-.71))
          + (1.-.48*age)*slope(.39,.735,d) - .40*slope(0.,.21,d);
        float dust = wall*(.2-.18*age) + (reflectance-.32)*.75*rise - .20*floorMask;
        float fade = (1.-smoothstep(.22,.82,pixel*freq/r)) * (1.-.6*age);
        return vec4(.095*profile*delta/max(.0001,length(delta)),dust)*fade;
      }

      vec3 legacySurface() {
        vec3 p = normalize(localDir);
        float px = length(fwidth(p));
        float rolling = field3(p*6.2 + 2.1) - .5;
        float broken = field3(p*21. + rolling*1.24) - .5;
        float rough = field3(p*72. + 1.7*broken) - .5;
        float grit = (field3(p*212. + rough*1.2)-.5)*(1.-smoothstep(.0016,.006,px));
        float low = .72*rolling + .45*broken + .16*rough;
        float fleck = (field3(p*474.+1.7*grit)-.5)*(1.-smoothstep(.0006,.0037,px));
        float detail = smoothstep(.22,.8,uDetailLevel);

        // Lighter flooded plains overprinted by fewer recent craters.
        // The outer massifs are discontinuous rather than concentric decals.
        float d = length(p - basin.xyz) / basin.w + .12*broken + .046*rough + .017*grit;
        float plains = 1.-smoothstep(.82,1.03,d);
        float ridge = 1.-smoothstep(.005,.074,abs(d-.995));
        float apron = 1.-smoothstep(.01,.22,abs(d-1.05));
        float hills = ridge*(.38+.6*rough+.35*broken) + apron*(.12+rough+.31*grit);
        vec3 q = p + vec3(rough,grit,broken)*.0022;
        vec4 scars0 = scars(q,5.7,px) + scars(q.zxy + 1.42,12.3,px).yzxw;
        vec4 scars1 = scars(q + 2.72,23.2,px) + scars(q.yzx - 1.68,42.7,px).zxyw;
        if (uDetailLevel > .25) {
          scars1 += detail * (scars(p - .6,77.8,px) + scars(p.zxy + .4,137.5,px).yzxw);
        }
        vec4 craters = scars0*(1.-.87*plains) + scars1*(1.-.48*plains);
        float h = (.0044*low + .00145*rough + .00061*grit*detail + .00029*fleck*detail)*(1.-.52*plains)
            + .0026*hills - .00095*plains;
        float value = (.124+.125*low+.054*rough+.044*grit*detail+.032*fleck*detail)*(1.-.12*apron)
            + .058*plains + .064*hills + .138*craters.w;

        // Atget excavated dark material from beneath the volcanic fill.
        float ad = length(p-dark.xyz)/dark.w;
        float blanket = 1.-smoothstep(.9,2.45,ad+rough+.6*grit);
        float inner = 1.-smoothstep(.7,.98,ad);
        float crest = 1.-smoothstep(.0,.17,abs(ad-1.));
        h += .00052*crest - .00119*inner - .00038*blanket;
        value *= 1.-.29*blanket-.33*inner+.28*crest;

        // A single fresh crater with ragged, tapering bright ejecta. Sample
        // the local bearing vector (not atan) to avoid a discontinuous ray.
        vec3 impact = p - young.xyz;
        float dist = length(impact);
        float x = dist/young.w;
        vec3 radial = impact / max(dist, .0001) + vec3(rough,grit,fleck)*.084;
        float spray = field3(radial*7. + 1.8*impact) + .49*field3(radial*21. + 5.*impact);
        float tail = (1.-smoothstep(.8,16.,x)) * (1.-smoothstep(.001,.012,px));
        float rays = smoothstep(.72,1.2,spray + .34*rough+.32*grit) * tail*(.72+grit+.47*fleck);
        float rim = 1.-smoothstep(.0,.32,abs(x-.96));
        float bowl = 1.-smoothstep(.42,.93,x);
        float peak = 1.-smoothstep(.0,.30,x);
        float fall = 1.-smoothstep(.9,3.8,x);
        float focus = 1.-smoothstep(.002,.012,px);
        value += .176*rays + focus*(.18*rim + .083*fall - .137*bowl + .105*peak);
        h += focus*(.00011*rim-.00045*bowl+.00023*peak);

        vec3 relief = reliefNormal(p,h,.89);
        relief = normalize(relief - craters.xyz + p*dot(p,craters.xyz));
        vec3 L = normalize(localSun);
        float mu = max(0.,dot(relief,L));
        float facing = max(.09,dot(relief,normalize(eye)));
        float light = (.71*mu + .68*mu/(mu+facing)) * smoothstep(-.008,.034,dot(p,L));
        vec3 rock = vec3(1.,.951,.903) * max(value,.022);
        return rock*(light+.001);
      }
      vec2 surfaceUv(vec3 p) {
        return vec2(.5+298./360.-atan(p.z,p.x)/6.28318530718,
          .5+asin(clamp(p.y,-1.,1.))/3.14159265359);
      }
      vec2 wrapDiff(vec2 d) {
        return vec2(d.x-floor(d.x+.5),d.y);
      }
      const vec4 region=vec4(${CALORIS_BOUNDS.map(n=>n.toFixed(1)).join(',')});
      vec2 localTile(vec2 uv) {
        // Our regional footprint crosses the equirectangular date line.
        float east=mod((uv.x-.5)*360.,360.);
        return vec2((east-region.x)/(region.y-region.x),
                    ((uv.y-.5)*180.-region.z)/(region.w-region.z));
      }
      float tileMix(vec2 uv) {
        vec2 edge=min(uv,1.-uv);
        return smoothstep(.012,.135,min(edge.x,edge.y));
      }
      vec4 terrainAt(vec2 uv,vec2 dx,vec2 dy,float useRegion) {
        vec4 c=textureGrad(uMercuryTerrain,uv,dx,dy);
        vec2 tile=localTile(uv);
        float blend=tileMix(tile)*useRegion;
        if (blend>.0005) {
          vec2 gradient=vec2(360./(region.y-region.x),180./(region.w-region.z));
          c=mix(c,textureGrad(uMercuryCaloris,tile,dx*gradient,dy*gradient),blend);
        }
        return c;
      }
      vec3 observedSurface() {
        vec3 p=normalize(localDir), L=normalize(localSun), V=normalize(eye);
        float sunUp=dot(p,L);
        vec2 uv=surfaceUv(p);
        // Unwrap the angular seam before taking the trilinear footprint.
        vec2 dx=wrapDiff(dFdx(uv)),dy=wrapDiff(dFdy(uv));
        float px=length(fwidth(p));
        float nearDetail=1.-smoothstep(.003,.011,px);
        float useRegion=(1.-smoothstep(.0017,.0046,px))*(.56+.44*smoothstep(.1,.8,uDetailLevel));
        vec4 ground=terrainAt(uv,dx,dy,useRegion);
        float geometryDetail=mix(.91,1.,smoothstep(.10,.68,uDetailLevel))*nearDetail;
        float horizontal=length(p.xz);
        vec3 East=vec3(p.z,0.,-p.x)/max(horizontal,.0001);
        vec3 North=cross(p,East);
        vec2 gradient=(ground.rg*255.-128.)*(.19/127.);
        // The wall normals come from measured altitude, not image brightness.
        // They respond to the light direction, not to the camera.
        float gain=(.48+3.7*geometryDetail)*smoothstep(.025,.15,horizontal);
        vec3 N=normalize(p-gain*(gradient.x*East+gradient.y*North));

        float shadow=1.;
        // One short height sample in the sunward direction, only for near
        // grazing rays. Both fades precede the branch; no terrain ray march.
        float contact=geometryDetail*smoothstep(.025,.065,sunUp)
          *(1.-smoothstep(.145,.255,sunUp))*smoothstep(.3,.8,uDetailLevel);
        if (contact>.008) {
          vec3 towardsSun=(L-p*sunUp)/max(.01,length(L-p*sunUp));
          float d=.00475;
          vec3 probe=normalize(p+towardsSun*d);
          float remote=terrainAt(surfaceUv(probe),dx,dy,useRegion).a;
          float rise=(remote-ground.a)*10000.;
          float beamHeight=2439400.*d*(sunUp/max(.15,sqrt(max(0.,1.-sunUp*sunUp)))+d*.5);
          shadow=1.-.71*contact*smoothstep(beamHeight-95.,beamHeight+180.,rise);
        }
        float lightSide=smoothstep(-.017,.016,sunUp);
        float mu=max(0.,dot(N,L));
        float facing=max(.075,dot(N,V));
        float diffuse=(.61*mu+.76*mu/(mu+facing))*lightSide;
        float value=.042+.231*ground.b;
        vec3 rock=vec3(1.,.958,.907)*value;
        return rock*(shadow*diffuse+.00085);
      }
      void main() {
        vec3 rgb;
        if (uPdsReady<1.) rgb=legacySurface();
        else rgb=observedSurface();
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  globe.userData.mercuryRelief=true;
  attachMercuryTerrain(globe);
  return globe;
}
