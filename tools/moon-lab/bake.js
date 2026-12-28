import * as THREE from 'three';
import { makePhotorealMoonGlobe } from '../../src/scene/photoreal-solid-surface.js';

async function unpack(text, type) {
  const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) :
    Uint8Array.from(atob(text), ch=>ch.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new type(await new Response(stream).arrayBuffer());
}

// A small periodic 3D value lattice for B. The low frequency domains stay
// within the central tile. Higher octaves wrap continuously in object space.
// Match the original hash's single-precision operations at lattice points.
function makeLattice() {
  const size=128, cells=new Uint8Array(size**3);
  const f=Math.fround;
  const axis=factor=>Float32Array.from({length:size},(_,i)=>{
    const x=f((i-size/2)*f(factor));
    return x-Math.floor(x);
  });
  const X=axis(.1137), Y=axis(.1099), Z=axis(.0973), bias=f(31.71);
  let k=0;
  for(const z of Z) for(const y of Y) for(const x of X) {
    const dot=f(f(f(x*f(z+bias))+f(y*f(x+bias)))+f(z*f(y+bias)));
    const val=f(f(f(x+dot)+f(y+dot))*f(z+dot));
    cells[k++]=Math.round((val-Math.floor(val))*255);
  }
  return cells;
}

function deliver(data) {
  const lattice=makeLattice();
  self.postMessage({...data,lattice},[data.topo.buffer,data.detail.buffer,lattice.buffer]);
}

self.onmessage = async ({data}) => {
  try {
    if(data && typeof DecompressionStream !== 'undefined') {
      const [topo,detail] = await Promise.all([
        unpack(data.topo,data.half?Uint16Array:Float32Array),unpack(data.detail,Uint8Array)
      ]);
      if(topo.length!==data.width*data.height*4 || detail.length!==topo.length) throw Error('地形数据长度错误');
      deliver({...data,topo,detail});
      return;
    }
    const { mesh } = makePhotorealMoonGlobe(THREE, 1, { alignGalleryCamera: false });
    const uniforms = mesh.userData.photorealUniforms;
    const topoTexture = uniforms?.uTopoTex?.value;
    const detailTexture = uniforms?.uDetailTex?.value;
    const topo = topoTexture?.image?.data;
    const detail = detailTexture?.image?.data;
    if (!topo || !detail) throw new Error('Moon bake did not produce both texture buffers');

    deliver({
      topo, detail,
      width: topoTexture.image.width,
      height: topoTexture.image.height,
      vertex: mesh.material.vertexShader,
      fragment: mesh.material.fragmentShader,
      half: topoTexture.type === THREE.HalfFloatType,
    });
    mesh.geometry.dispose();
    mesh.material.dispose();
    topoTexture.dispose();
    detailTexture.dispose();
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
