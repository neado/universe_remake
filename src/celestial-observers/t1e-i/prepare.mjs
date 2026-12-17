import {makeRelief} from './relief.mjs';
import {createSky} from './sky.mjs';

// Offload the only large CPU pass. These are generated data, never a remote
// texture download. Geometry and shaders stay on the owner's GL context.
self.onmessage=({data:{width,height}})=>{
  const terrain=makeRelief();
  const {h,dust,east,north}=terrain;
  const sky=typeof OffscreenCanvas==='function'?createSky(width,height).transferToImageBitmap():null;
  const transfer=[h.buffer,dust.buffer,east.buffer,north.buffer];
  if(sky) transfer.push(sky);
  self.postMessage({terrain,sky},transfer);
};
