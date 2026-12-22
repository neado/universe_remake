import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Static packaging guard. Never executes the complete build or substitutes synthetic frames.
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Explore embeds exactly one inert Vela payload; ordinary asset bootstrap and Atlas do not own it',()=>{
 const b=read('../../build-explore.mjs'),atlas=read('../../../build-html.mjs');
 const a=b.indexOf('const inlineAssets ='),z=b.indexOf('const kepIceWorker =');
 const bs=b.indexOf('const bootstrapInlineAssets ='),be=b.indexOf('html = html',bs);
 assert(a>=0&&z>a&&bs>z&&be>bs);
 assert.doesNotMatch(b.slice(a,z),/bakeVelaFront|velaFrontTag/);
 assert.doesNotMatch(b.slice(bs,be),/bakeVelaFront|velaFrontTag|atlas-vela-front|decodeFrontPayload/);
 const sentinel='<script type="application/octet-stream" id="${velaFrontTag}">${bakeVelaFront()}</script>';
 assert.equal(b.split(sentinel).length,2);assert.equal(b.split('bakeVelaFront()').length,2);
 assert.doesNotMatch(atlas,/bakeVelaFront|atlas-vela-front|velaFrontTag/);
 const runtime=read('../../../src/celestial-observers/vela-toxic/native.mjs');
 const i=runtime.indexOf('if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route');
 const j=runtime.indexOf('if(!sphere?.isMesh'),k=runtime.indexOf('const packed=readFrontPayload(');
 assert(i>=0&&j>i&&k>j);assert.equal(runtime.split('readFrontPayload(').length,2);
});
