import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {resolve} from 'node:path';
const p=['native-six-flight.js','explore-scene.js','cinematic-dives.js'].map(x=>resolve(process.argv[2]||'.','src/explore',x));
const a=p.map(x=>readFileSync(x,'utf8'));assert.deepEqual(a.map(x=>createHash('sha256').update(x).digest('hex')),['64ea3159d3954179584d6fa6598702da03dbe1d7944d704337918b310738d457', 'f3b808899fbfd74d2af1aa9c6c037e663bb8662fd13b548529257f000bb28e4c', 'ae674cc24875f25d8540b4f83b0118c33a1e38b7f18fd0a74347a1709e3c2c91'],'unexpected shared inputs');
function one(s,k,v){assert.equal(s.split(k).length,2,k);return s.replace(k,v);}
let m="import {createNativeEffect as packIce} from '../celestial-observers/ori-ice/native.mjs';\n"+one(a[0],'const targets = new Map([', "const targets = new Map([\n  ['ori-ice',['ancient-gate',packIce,'浮冰张裂带',null]],");
// Pre-mount this target on arrival; G opens its controls, closing resets while still on the flyby.
m=one(m,'if (!open) return;\n    unhold();',"if (!open) {if(leaving && scope?.id==='ori-ice'){mounted?.dispose();mounted=null;}return;}\n    unhold();");
m=one(m,'mounted?.dispose();\n    mounted = null;',"if(!leaving && scope?.id==='ori-ice') mounted?.setMode(0);else {mounted?.dispose();mounted=null;}");
m=one(m,'const effect = config[1]','const effect = (id==="ori-ice" && mounted) || config[1]');
m=one(m,'if (scope) refresh();',"if(scope?.id==='ori-ice'){mounted=packIce({body:item.mesh,id,radius:item.spec.radius,systemId,route:'deep-approach:ori-ice'});}\n      if (scope) refresh();");
a[0]=m;a[1]="import {drawHeldPackFrame} from '../celestial-observers/ori-ice/hold.mjs';\n"+one(a[1],'|| drawHeldArcFrame(this)','|| drawHeldPackFrame(this) || drawHeldArcFrame(this)');
a[1]=one(a[1],"if (pose.heliosSpokes) this.camera.up.copy(pose.camUpWorld);","if (pose.packLead || pose.heliosSpokes) this.camera.up.copy(pose.camUpWorld);");
const k="  if (THREE && isHeliosSpokes(ctx.systemId,spec)) {";
a[2]="import {fractureTrack} from '../celestial-observers/ori-ice/trajectory.mjs';\n"+one(a[2],k,"  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return fractureTrack(THREE,m,spec.radius,u); }\n"+k);
for(let i=0;i<p.length;i++)writeFileSync(p[i],a[i]);