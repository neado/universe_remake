// Isolated A/B art review only. This control mounts NO meshes, materials or
// post effects, and leaves the inherited planet, ring, aurora and sky alone.
// Only the player fly-by camera, paused sampling and control shell are shared.
import fs from 'node:fs';import path from 'node:path';
const p=path.resolve(process.argv[2]||'.','src/celestial-observers/vela-icegiant/native.mjs');
const s=fs.readFileSync(p,'utf8'),a=s.indexOf('export function hold('),b=s.indexOf('function texture(');if(a<0||b<a)throw Error('missing hold');fs.writeFileSync(p,"import {id,systemId,route} from './geometry.mjs';\n"+s.slice(a,b)+`
export const active=()=>false;
export function createNativeEffect(ctx){if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route)return null;const getReadout=()=>({mode:0,physicalLayer:false,label:'原版主景 · 只冻结机位用于对照'});return {getReadout,resetDefault:getReadout,toggle:getReadout,dispose(){},update(){}};}
`);
