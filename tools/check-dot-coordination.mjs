import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {permitted,validateQueue} from './dot-coordination.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),'atlas-dispatch-test-'));
const seed=join(tmp,'seed'),remote=join(tmp,'origin.git');
const cli=join(root,'tools','dot-coordination.mjs');
const run=(cwd,cmd,...args)=>spawnSync(cmd,args,{cwd,encoding:'utf8',maxBuffer:4e6});
function git(cwd,...args){let r=run(cwd,'git',...args);assert.equal(r.status,0,r.stderr);return r.stdout;}
const invoke=(cwd,...a)=>run(cwd,process.execPath,cli,...a);
const asyncRun=(cwd,...a)=>new Promise(resolve=>{
 const p=spawn(process.execPath,[cli,...a],{cwd});
 let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);
 p.on('close',status=>resolve({status,stdout:out,stderr:err}));
});
try{
 assert(permitted('test-0','src/celestial-observers/test-0/index.js'));
 assert(!permitted('test-0','src/main.js'));
 assert(!permitted('test-0','docs/celestial/test-0/../wrong.md'));
 assert.throws(()=>validateQueue({version:1,targets:[]}));
 git(tmp,'init','--bare',remote);
 mkdirSync(seed);git(seed,'init','-b','atlas/development');git(seed,'config','user.name','Fixture');git(seed,'config','user.email','test@example.invalid');
 git(seed,'remote','add','origin',remote);mkdirSync(join(seed,'coordination'));
 const targets=Array.from({length:216},(_,i)=>({id:'test-'+i,state:i===1?'blocked':'open',lane:'nearby',routes:['atlas-orbit:test-'+i]}));
 writeFileSync(join(seed,'coordination','targets.json'),JSON.stringify({version:1,targets}));
 git(seed,'add','.');git(seed,'commit','-m','queue without ready marker');git(seed,'push','origin','HEAD');
 assert.notEqual(invoke(seed,'next','--worker','dot-a').status,0,'unmerged marker must not permit claiming');
 copyFileSync(join(root,'coordination','READY.json'),join(seed,'coordination','READY.json'));
 git(seed,'add','.');git(seed,'commit','-m','merged ready marker');git(seed,'push','origin','HEAD');
 git(seed,'branch','main','HEAD~1');git(seed,'push','origin','main');
 const side=['alpha','beta'].map(x=>join(tmp,x));for(const d of side)git(tmp,'clone','-b','atlas/development',remote,d);
 const audit=invoke(side[0],'status');assert.equal(audit.status,0,audit.stderr);
 const summary=JSON.parse(audit.stdout);
 assert.equal(summary.signal,'ATLAS-DOT-READY v1');assert.equal(summary.branches.find(x=>x.name==='main').behind,1);
 assert.notEqual(invoke(side[0],'claim','--worker','dot-a','--id','test-1').status,0);
 const results=await Promise.all(side.map((d,i)=>asyncRun(d,'claim','--worker',i?'dot-b':'dot-a','--id','test-0')));
 assert.equal(results.filter(x=>x.status===0).length,1,JSON.stringify(results));
 const winner=results.findIndex(x=>x.status===0),winnerDir=side[winner];
 const c=JSON.parse(results[winner].stdout);git(winnerDir,'switch','-c',c.workBranch,c.base);
 mkdirSync(join(winnerDir,'src','celestial-observers','test-0'),{recursive:true});
 writeFileSync(join(winnerDir,'src','celestial-observers','test-0','index.js'),'export {};\n');
 let check=invoke(winnerDir,'guard','--worker',c.worker,'--id','test-0');
 assert.equal(check.status,0,check.stderr);
 writeFileSync(join(winnerDir,'blocked.js'),'// not owned\n');
 assert.notEqual(invoke(winnerDir,'guard','--worker',c.worker,'--id','test-0').status,0);
 assert.notEqual(invoke(winnerDir,'claim','--worker',c.worker,'--id','test-2').status,0);
 assert.equal(invoke(side[1-winner],'next','--worker',winner?'dot-a':'dot-b').status,0);
 console.log('PASS: merged READY gate, all refs, blocked task, concurrent exactly-one claim, same-worker lock, allowed/out-of-scope diff');
}finally{rmSync(tmp,{recursive:true,force:true});}
