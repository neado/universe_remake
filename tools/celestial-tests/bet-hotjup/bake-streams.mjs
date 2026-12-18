// Offline bake of the editable analytic geometry; NOT an image or a flight-scene replacement.
import {geometry} from '../../../src/celestial-observers/bet-hotjup/native.mjs';
import fs from 'node:fs';
const g=geometry(1),p=g.attributes.position,l=g.attributes.longPosition,c=g.attributes.dye,f=g.attributes.fades,v=new Int16Array(p.count*12);
for(let i=0;i<p.count;i++){
 const q=[p.getX(i)/6,p.getY(i)/6,p.getZ(i)/6,l.getX(i)/6,l.getY(i)/6,l.getZ(i)/6,c.getX(i),c.getY(i),c.getZ(i),c.getW(i),f.getX(i),f.getY(i)];
 for(let j=0;j<12;j++){if(Math.abs(q[j])>1.0000001)throw Error('packing overflow');v[12*i+j]=Math.round(q[j]*32767);}
}
const b64=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength).toString('base64');
const src='// Generated using tools/celestial-tests/bet-hotjup/bake-streams.mjs; every value is a native mesh attribute, not a picture.\nexport const vertices="'+b64(v)+'";\nexport const indices="'+b64(g.index.array)+'";\n';
fs.writeFileSync(new URL('../../../src/celestial-observers/bet-hotjup/packed-wind.mjs',import.meta.url),src);
