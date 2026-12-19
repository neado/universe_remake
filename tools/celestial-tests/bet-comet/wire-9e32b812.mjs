// Build-only, no shared-file push. Pin: 9e32b812964a3b8d38116d8afdf562ca7f028f4cf2fa535bd7a11ce650f96519
// Coordinator-owned files: use ONLY in a clean, isolated pinned replay checkout.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const edits=[
 ['native-six-flight.js','06e5dcb4647a053fec173c46b978119bb928f382bb1113eb1e971112f304ce55',"import {createNativeEffect as redStriae} from '../celestial-observers/bet-comet/native.mjs';", 'const targets = new Map([',"\n  ['bet-comet',['betelgeuse-supergiant',redStriae,'红冕彗星尘纹粒径分选',null,{defaultOnEntry:true}]],"],
 ['explore-scene.js','f67123a1507798bae386286da258c0aeb2d47434339f41f7069d93f2829ea112',"import {drawHeldStriae} from '../celestial-observers/bet-comet/hold.mjs';",'if (this._webglContextLost ||',' drawHeldStriae(this) ||'],
 ['cinematic-dives.js','5fd0466e1919aaedccad88ae0dd7d5e058edd8fa18e0e4f73c9b1783f06ff1f3',"import {cometFlight as redCometFlight} from '../celestial-observers/bet-comet/camera.mjs';","  if (ctx.systemId === 'ancient-gate' && spec?.id === 'ori-comet') return orionCometFlight(spec,uRaw,ctx);","\n  if(ctx.systemId==='betelgeuse-supergiant'&&spec?.id==='bet-comet')return redCometFlight(spec,uRaw,ctx);"]];
const writes=edits.map(([p,sha,imp,needle,add])=>{const f='src/explore/'+p,s=readFileSync(f,'utf8');if(createHash('sha256').update(s).digest('hex')!==sha||s.split(needle).length!==2)throw Error('Refuse to patch another baseline: '+p);return [f,imp+'\n'+s.replace(needle,needle+add)];});for(const [p,s] of writes)writeFileSync(p,s);
