import {writeFile} from 'node:fs/promises';
import {buildCrust} from '../../../src/celestial-observers/kep-lava/terrain.mjs';
// Reproducible radial scalar field. 1/131072 R per step, little endian.
const geom=buildCrust(1,380,192,null),a=geom.attributes.altitude.array,b=Buffer.alloc(2*a.length);
for(let i=0;i<a.length;i++){const q=Math.round(a[i]*131072);if(q>32767||q< -32768)throw Error('bake range');b.writeInt16LE(q,i*2);}
const lines=b.toString('base64').match(/.{1,192}/g);
await writeFile(new URL('../../../src/celestial-observers/kep-lava/shore-height.mjs',import.meta.url),"// Generated radial height samples; regenerate with bake-shore.mjs.\nexport const heightQ=\n"+lines.map(s=>"'"+s+"'").join('+\n')+";\n");
