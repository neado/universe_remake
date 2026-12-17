import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync as read, writeFileSync as write, mkdirSync as mkdir, existsSync, readdirSync, lstatSync, realpathSync} from 'node:fs';
import {dirname,join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const base=dirname(fileURLToPath(import.meta.url)),products=join(base,'products');
const index=JSON.parse(read(join(products,'products.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
function safe(parent,rel){
 const p=resolve(parent,rel),r=relative(parent,p);
 assert(r&&!isAbsolute(r)&&!r.split(/[\\/]/).includes('..'),'File outside evidence directory');
 return p;
}
function artifact(entry){
 const full=safe(products,entry.file);
 assert.equal(realpathSync(full),full,'No artifact symlink');
 const b=read(full);
 assert.equal(b.length,entry.size,entry.file+' size');
 assert.equal(sha(b),entry.sha256,entry.file+' SHA-256');
 if(entry.git)assert.equal(sha(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])),entry.git,entry.file+' Git blob');
 return b;
}
const bytes={};
for(const [file,entry] of Object.entries(index.exports)){
 const b=entry.parts?Buffer.concat(entry.parts.map(artifact)):artifact(entry);
 assert.equal(b.length,entry.size,file+' size');
 assert.equal(sha(b),entry.sha256,file+' SHA-256');
 bytes[file]=b;
}
assert.equal(sha(Object.entries(index.exports).map(([file,r])=>file+' '+r.sha256+'\n').join('')),index.build,'Mismatching paired build');
const selected=process.argv.slice(2),list=selected.length?selected:readdirSync(join(base,'targets'),{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort();
for(const id of list){
 assert(/^[a-z0-9-]+$/.test(id),'Invalid target');
 const target=join(base,'targets',id);
 assert(lstatSync(target).isDirectory()&&realpathSync(target)===target,'invalid target directory');
 for(const sub of ['', 'technical-replay']){
  const out=sub?join(target,sub):target,manifest=join(out,'native-proof.json');
  if(sub&&!existsSync(manifest))continue;
  assert.equal(realpathSync(out),out,'Invalid proof folder');
  const proof=JSON.parse(read(manifest,'utf8'));
  assert.equal(proof.sourceCommit,index.sourceCommit);
  assert.equal(proof.build,index.build);
  for(const [file,b] of Object.entries(bytes)){
   assert.equal(proof.products[file].sha256,index.exports[file].sha256);
   const dest=safe(out,proof.products[file].file);
   if(existsSync(dest)){assert.equal(realpathSync(dest),dest);assert.equal(sha(read(dest)),sha(b),'Existing product differs; not overwriting');}
   else{mkdir(dirname(dest),{recursive:true});assert.equal(realpathSync(dirname(dest)),dirname(dest));write(dest,b,{flag:'wx'});}
  }
  execFileSync(process.execPath,[join(target,'tools','celestial-native-proof.mjs'),manifest],{stdio:'inherit'});
 }
}
