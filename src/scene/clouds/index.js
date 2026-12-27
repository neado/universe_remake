import { Vector4 } from 'three';
import { makeEarthCloudNoise, cellSamplerGLSL, lowCloudGLSL } from '../earth-cloud-model.js';
import { earthMiddleCloudGLSL } from '../earth-middle-clouds.js';
import { earthConvectiveCloudGLSL } from '../earth-convective-clouds.js';
import { orbitalCloudGLSL } from '../earth-orbital-clouds.js';
import { provinceGLSL, shellGLSL, lightingGLSL } from './sampling.js';
import { weatherGLSL } from './weather.js';
import { cirrusGLSL } from './cirrus.js';
import { compositeGLSL } from './composite.js';

// Channel order is part of the GLSL ABI. Each scene owns its GPU texture.
// The optional mix is a live control shared across a camera handoff.
export const cloudLayers = Object.freeze(['low', 'middle', 'cirrus', 'storm']);
export const flightCloudMix = new Vector4(1,1,1,1);

export function setCloudLayers(mix, changes) {
  const next=mix.clone();
  for (const [name,value] of Object.entries(changes)) {
    const index=cloudLayers.indexOf(name);
    if (index<0 || !Number.isFinite(value) || value<0 || value>1) {
      throw new RangeError('Invalid cloud layer or weight: '+name);
    }
    next.setComponent(index,value);
  }
  return mix.copy(next);
}

export function createCloudUniforms(mix=new Vector4(1,1,1,1)) {
  return {
    cloudMix:{value:mix}, cloudCells3D:{value:makeEarthCloudNoise()}, cloudAngle:{value:.0016},
    weatherOctaves:{value:6}, lightSamples:{value:2}, polarSite:{value:0},
  };
}

// The orbit build shares the synoptic field and needs no local volume march.
// Host shader provides the tangent chart, view, solar direction and clock.
export const cloudComponents = Object.freeze({
  province:provinceGLSL, shell:shellGLSL, cells:cellSamplerGLSL,
  weather:weatherGLSL, lighting:lightingGLSL, low:lowCloudGLSL,
  middle:earthMiddleCloudGLSL, cirrus:cirrusGLSL, storm:earthConvectiveCloudGLSL,
  orbit:orbitalCloudGLSL, composite:compositeGLSL,
});

export function cloudShader(pass='flight') {
  if (pass!=='orbit' && pass!=='flight') throw new RangeError('Unknown cloud pass: '+pass);
  const keys=['province','shell','cells','weather'];
  if (pass==='flight') keys.push('lighting',...cloudLayers);
  keys.push('orbit','composite');
  return 'uniform vec4 cloudMix;\nuniform float cloudAngle;\n'+keys.map(key=>cloudComponents[key]).join('\n');
}
