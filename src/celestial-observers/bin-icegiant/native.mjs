import * as T from 'three';
import {vertex, globe, ring, veilVertex, veilFragment} from './native-shaders.mjs';

const idKey = 'bin-icegiant';
const mounted = new WeakSet();
const lights = [[1,1], [0,1], [1,0]];
const names = ['双星', '仅红星', '仅蓝星'];
const shells = new Set(['PlanetaryDynamicCloudShell','PlanetaryPolarAuroraShell']);

function seedTexture() {
  const bytes = new Uint8Array(256*256*4);
  let seed = 64157;
  for (let i=0; i<bytes.length; ++i) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    bytes[i] = seed & 255;
  }
  const atlas = new T.DataTexture(bytes,256,256,T.RGBAFormat);
  atlas.name = 'Cygnus weather · seeded lattice';
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping;
  atlas.magFilter = atlas.minFilter = T.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}

// Two folded curtains rise out of the polar cloud deck. Curves are
// parameterized in equatorial coordinates so the real globe occludes them.
function curtainGeometry(radius) {
  const xyz=[], uv=[], indices=[];
  const count=384, rows=6;
  for (const pole of [1,-1]) {
    const start=xyz.length/3;
    for (let i=0;i<=count;i++) {
      const u=i/count, az=Math.PI*2*u, a=az-2.80;
      const oval=1.056+.063*Math.sin(3*a)+.022*Math.sin(11*a)
        +.009*Math.sin(31*a)+.008*Math.sin(18*a+.19*pole);
      const localHeight=.123+.045*Math.cos(9*a)+.016*Math.sin(40*a);
      for (let j=0;j<=rows;j++) {
        const h=j/rows;
        const lat=pole*(oval+.025*h+.008*h*Math.cos(21*a));
        const r=radius*(1.0015+h*localHeight);
        const lon=az+.027*h*Math.sin(4*az);
        xyz.push(r*Math.sin(lon)*Math.cos(lat), r*Math.sin(lat), r*Math.cos(lon)*Math.cos(lat));
        uv.push(u,h);
        if (i<count && j<rows) {
          const k=start+i*(rows+1)+j;
          indices.push(k,k+1,k+rows+1,k+1,k+rows+2,k+rows+1);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Compare fictional binary illumination on the actual Explore planet and ring. */
export function createNativeEffect({body,id,radius,systemId,route}={}) {
  if (id!==idKey || systemId!=='cygnus-binary' || route!=='deep-approach:'+idKey ||
      !body?.isObject3D || !Number.isFinite(radius) || radius<=0 || mounted.has(body)) return null;
  const globeMesh=body.userData.planetBody, eq=globeMesh?.parent;
  const iceRing=body.children.find(x=>x.isMesh && x.geometry?.type==='RingGeometry');
  if (!globeMesh?.isMesh || eq?.parent!==body || !iceRing || !body.userData.sunDir?.isVector3 ||
      !body.userData.sunDir.lengthSq()) return null;
  const oldGlobe=globeMesh.material, oldRing=iceRing.material;
  const displaced=eq.children.filter(x=>shells.has(x.name)).map(x=>[x,x.visible]);
  const uniforms = {
    radius:{value:radius}, shadowDepth:{value:oldGlobe.uniforms?.uRingDepth?.value ?? .26},
    flux:{value:new T.Vector2(...lights[0])}, phase:{value:0},
    toEquator:{value:new T.Matrix3()}, lattice:{value:seedTexture()},
    coldStar:{value:new T.Vector3()}, warmStar:{value:new T.Vector3()},
  };
  const weatherMat=new T.ShaderMaterial({name:'Cygnus · twin vortices',uniforms,
    vertexShader:vertex,fragmentShader:globe});
  const iceMat=new T.ShaderMaterial({name:'Cygnus · crossing umbrae',uniforms,
    vertexShader:vertex,fragmentShader:ring,side:T.DoubleSide,transparent:true,depthWrite:false});
  const veilMat=new T.ShaderMaterial({name:'Cygnus · magnetic curtains',uniforms,
    vertexShader:veilVertex,fragmentShader:veilFragment,side:T.DoubleSide,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending});
  const veil=new T.Mesh(curtainGeometry(radius),veilMat);
  veil.name='CygnusPolarCurtains';
  veil.renderOrder=4;
  const axis=new T.Vector3();
  let closed=false, mode=0;
  function update(dt=0) {
    if (closed) return;
    if (Number.isFinite(dt) && dt>0) uniforms.phase.value+=dt;
    eq.updateWorldMatrix(true,false);
    const toEq=uniforms.toEquator.value.setFromMatrix4(eq.matrixWorld).invert();
    axis.copy(body.userData.sunDir).applyMatrix3(toEq).normalize();
    // Deliberately expanded source separation about the real primary
    // azimuth. These two elevations are a lighting study, not ephemerides.
    const az=Math.atan2(axis.x,axis.z);
    uniforms.coldStar.value.setFromSphericalCoords(1, Math.PI/2+.32, az+.62);
    uniforms.warmStar.value.setFromSphericalCoords(1, Math.PI/2-.34, az-.98);
  }
  function getReadout() {
    if (closed) return null;
    const {x:blue,y:red}=weatherMat.uniforms.flux.value;
    return {
      mode, label:'虚构 · 冰巨星环影 / '+names[mode]+' · 蓝 '+blue+' 红 '+red,
      blue, red, ringFlux:iceMat.uniforms.flux.value.toArray(),
      curtainTriangles:veil.geometry.index.count/3,
      shadowDepth:uniforms.shadowDepth.value,
    };
  }
  function setMode(index) {
    if (closed || !Number.isInteger(index) || !lights[index]) return null;
    mode=index;
    uniforms.flux.value.set(...lights[index]);
    return getReadout();
  }
  function dispose() {
    if (closed) return;
    closed=true;
    if (globeMesh.material===weatherMat) globeMesh.material=oldGlobe;
    if (iceRing.material===iceMat) iceRing.material=oldRing;
    for (const [obj,visible] of displaced) obj.visible=visible;
    veil.removeFromParent();
    for (const item of [weatherMat,iceMat,veilMat,veil.geometry,uniforms.lattice.value]) item.dispose();
    mounted.delete(body);
  }
  update();
  mounted.add(body);
  globeMesh.material=weatherMat;
  iceRing.material=iceMat;
  for (const [obj] of displaced) obj.visible=false;
  eq.add(veil);
  return {toggle:()=>setMode((mode+1)%lights.length),setMode,update,getReadout,dispose};
}
