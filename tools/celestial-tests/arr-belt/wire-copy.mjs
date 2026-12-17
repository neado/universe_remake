// Prepare isolated copy of the production source; never edit the checkout.
// Run with cwd = repository root. A fresh scratch directory is mandatory.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const dst=path.resolve(process.argv[2]),src=process.cwd();
assert(!dst.startsWith(src+'/')&&dst!==src,'outside the checkout only');
fs.mkdirSync(dst);for(const f of ['src','assets','tools','index.html','explore.html','build-html.mjs','package.json','package-lock.json'])fs.cpSync(f,path.join(dst,f),{recursive:true});
fs.symlinkSync(path.resolve('node_modules'),path.join(dst,'node_modules'),'dir');
const p=path.join(dst,'src/explore/native-six-flight.js'),a=fs.readFileSync(p,'utf8');
const key='const targets = new Map([';assert.equal(a.split(key).length,2);
fs.writeFileSync(p,`import {createNativeEffect as ochreSection} from '../celestial-observers/arr-belt/native.mjs';\n`+a.replace(key,key+`\n  ['arr-belt', ['arrakis-dune', ochreSection, '角砾剖面对照', null]],`));
for(const f of ['build-html.mjs','tools/build-explore.mjs'])execFileSync(process.execPath,[f],{cwd:dst,stdio:'inherit'});
