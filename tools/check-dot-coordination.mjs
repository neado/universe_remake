import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {permitted,validateQueue} from './dot-coordination.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),'atlas-dispatch-v2-test-'));
const seed=join(tmp,'seed'),remote=join(tmp,'origin.git');
const cli=join(root,'tools','dot-coordination.mjs');
const path=(...p)=>join(seed,'coordination',...p);
const ledger='refs/heads/atlas/dot-claims-v2';
const targets=Array.from({length:216},(_,i)=>({id:'test-'+i,state:i===1?'blocked':'open',lane:'nearby',routes:['atlas-orbit:test-'+i]}));
const marker=JSON.parse(readFileSync(join(root,'coordination','READY.json'),'utf8'));
const run=(cwd,cmd,...args)=>spawnSync(cmd,args,{cwd,encoding:'utf8',maxBuffer:4e6});
function git(cwd,...args){const r=run(cwd,'git',...args);assert.equal(r.status,0,r.stderr);return r.stdout.trim();}
const invoke=(cwd,...args)=>run(cwd,process.execPath,cli,...args);
const asyncRun=(cwd,...args)=>new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[cli,...args],{cwd});
  let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);
  p.on('error',reject);p.on('close',status=>resolve({status,stdout:out,stderr:err}));
});
const ok=r=>{assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const no=r=>assert.notEqual(r.status,0,JSON.stringify(r));
const next=(dir,dot,slot)=>invoke(dir,'next','--worker',dot,'--slot',String(slot));
const claimArgs=(dot,slot,id)=>['claim','--worker',dot,'--slot',String(slot),'--id',id];
const guard=(dir,dot,slot,id)=>invoke(dir,'guard','--worker',dot,'--slot',String(slot),'--id',id);
function saveQueue(){writeFileSync(path('targets.json'),JSON.stringify({version:1,targets}));}
function commitDev(message){git(seed,'add','.');git(seed,'commit','-m',message);git(seed,'push','origin','HEAD');}
function clone(name){const dir=join(tmp,name);git(tmp,'clone','-b','atlas/development',remote,dir);return dir;}
function create(parent,tree,message){return git(seed,'commit-tree',tree,'-p',parent,'-m',JSON.stringify(message));}
const tip=()=>git(remote,'rev-parse',ledger);
try {
  assert(permitted('test-0','src/celestial-observers/test-0/index.js'));
  assert(!permitted('test-0','src/main.js'));
  assert(!permitted('test-0','docs/celestial/test-0/../wrong.md'));
  assert.throws(()=>validateQueue({version:1,targets:[]}));
  git(tmp,'init','--bare',remote);
  git(remote,'config','receive.denyNonFastForwards','true');
  mkdirSync(seed);git(seed,'init','-b','atlas/development');git(seed,'config','user.name','Fixture');git(seed,'config','user.email','test@example.invalid');
  git(seed,'remote','add','origin',remote);mkdirSync(join(seed,'coordination'));
  saveQueue();commitDev('queue without ready marker');
  no(next(seed,'dot-a',1));
  writeFileSync(path('READY.json'),JSON.stringify({...marker,signal:'ATLAS-DOT-READY v1'}));
  commitDev('old ready marker');
  no(next(seed,'dot-a',1));
  const oldBase=git(seed,'rev-parse','HEAD'),tree=git(seed,'rev-parse','HEAD^{tree}');
  const legacy=create(oldBase,tree,{kind:'atlas-dot-claim-v1',worker:'dot-legacy',id:'test-2',base:oldBase,nonce:'legacy'});
  git(seed,'push','origin',legacy+':refs/heads/atlas/dot-claim/test-2');
  const genesis=create(oldBase,tree,{kind:'atlas-dot-ledger-v2',base:oldBase});
  git(seed,'push','origin',genesis+':'+ledger);
  writeFileSync(path('READY.json'),JSON.stringify({...marker,ledgerGenesis:'0'.repeat(genesis.length)}));
  commitDev('v2 mismatched genesis');
  no(next(seed,'dot-a',1));
  writeFileSync(path('READY.json'),JSON.stringify({...marker,ledgerGenesis:genesis}));
  commitDev('v2 open with actual genesis');
  git(seed,'branch','main',oldBase);git(seed,'push','origin','main');
  const legacyDir=clone('legacy');
  const status=ok(invoke(legacyDir,'status'));
  assert.equal(status.signal,'ATLAS-DOT-READY v2');
  assert.equal(status.ledgerHead,genesis);
  assert.equal(status.branches.find(x=>x.name==='atlas/dot-claims-v2').type,'claim-ledger');
  assert.equal(status.branches.find(x=>x.name==='main').behind,2);
  assert.equal(status.claims.find(c=>c.id==='test-2').legacy,true);
  assert.equal(ok(next(legacyDir,'dot-legacy',1)).working[0].id,'test-2');
  assert.ok(ok(next(legacyDir,'dot-legacy',2)).available.length);
  no(invoke(legacyDir,...claimArgs('dot-legacy',1,'test-5')));
  git(legacyDir,'switch','-c','atlas/dot-work/test-2/dot-legacy',oldBase);
  assert.equal(ok(invoke(legacyDir,'guard','--worker','dot-legacy','--id','test-2')).lease,legacy);
  no(guard(legacyDir,'dot-legacy',2,'test-2'));
  no(invoke(seed,...claimArgs('dot-a',2,'test-1')));

  const targetPair=[clone('a'),clone('b')],sameTarget=await Promise.all(targetPair.map((d,i)=>
    asyncRun(d,...claimArgs(i?'dot-b':'dot-a',2,'test-0'))));
  assert.equal(sameTarget.filter(r=>r.status===0).length,1,JSON.stringify(sameTarget));
  const slotPair=[clone('c'),clone('d')],sameSlot=await Promise.all(slotPair.map((d,i)=>
    asyncRun(d,...claimArgs('dot-slot',4,'test-'+(i+3)))));
  assert.equal(sameSlot.filter(r=>r.status===0).length,1,JSON.stringify(sameSlot));
  const winner=ok(sameSlot.find(r=>r.status===0));
  assert.equal(ok(next(seed,'dot-slot',4)).working[0].id,winner.claimed);
  const loserId=winner.claimed==='test-3'?'test-4':'test-3';
  assert.ok(!ok(invoke(seed,'status')).claims.some(x=>x.id===loserId));
  assert.equal(git(remote,'for-each-ref','--format=%(refname)','refs/heads/atlas/dot-claim/'),'refs/heads/atlas/dot-claim/test-2');

  const simultaneous=Array.from({length:7},(_,i)=>clone('seven-'+i));
  const all=await Promise.all(simultaneous.map((d,i)=>asyncRun(d,...claimArgs('dot-seven',i+1,'test-'+(i+10)))));
  assert.equal(all.filter(r=>r.status===0).length,7,JSON.stringify(all));
  const jobs=all.map(ok);
  assert.equal(new Set(jobs.map(j=>j.workBranch)).size,7);
  no(invoke(seed,...claimArgs('dot-seven',8,'test-19')));
  for(let i=0;i<7;i++) {
    const j=jobs[i];
    assert.equal(j.slot,i+1);
    assert.equal(ok(next(seed,'dot-seven',i+1)).working[0].id,j.claimed);
    assert.match(j.workBranch,new RegExp('/slot-'+(i+1)+'$'));
  }
  const j=jobs[0],wt=join(tmp,'worktree');
  git(seed,'worktree','add','-b',j.workBranch,wt,j.base);
  const owned=join(wt,'src','celestial-observers',j.claimed);
  mkdirSync(owned,{recursive:true});writeFileSync(join(owned,'index.js'),'export {};\n');
  assert.equal(ok(guard(wt,j.worker,j.slot,j.claimed)).changed.length,1);
  no(guard(wt,j.worker,2,j.claimed));
  writeFileSync(join(wt,'wrong.js'),'not owned\n');
  no(guard(owned,j.worker,j.slot,j.claimed)); // subdirectory cannot bypass the root diff
  rmSync(join(wt,'wrong.js'));
  no(invoke(seed,...claimArgs(j.worker,j.slot,'test-20')));
  targets[10].state='local_verified';saveQueue();commitDev('coordinator marks slot-1 work locally verified');
  no(guard(wt,j.worker,j.slot,j.claimed));
  const fresh=ok(invoke(seed,...claimArgs(j.worker,j.slot,'test-20')));
  assert.equal(fresh.claimed,'test-20');
  assert.ok(ok(invoke(seed,'status')).claims.some(x=>x.id==='test-10'&&x.sha===j.sha));
  assert.ok(ok(invoke(seed,'status')).claims.some(x=>x.id==='test-2'&&x.sha===legacy));
  assert.equal(git(remote,'rev-list','--first-parent','--count',genesis+'..'+ledger),'10');
  assert.equal(git(remote,'rev-parse',ledger+'^{tree}'),tree);
  const latest=tip(),sibling=create(j.sha,tree,{kind:'atlas-dot-claim-v2',worker:'dot-sibling',slot:1,id:'test-30',base:j.base,nonce:'sibling'});
  no(run(seed,'git','push','origin',sibling+':'+ledger));
  assert.equal(tip(),latest);
  const damaged=create(latest,git(seed,'rev-parse','HEAD^{tree}'),{kind:'atlas-dot-claim-v2',worker:'dot-test',slot:1,id:'test-31',base:j.base,nonce:'different-tree'});
  git(seed,'push','origin',damaged+':'+ledger);
  no(invoke(seed,'status'));
  assert.equal(tip(),damaged);
  console.log('PASS: READYv2+genesis, v1 guard, same-target and same-slot races, seven parallel slots, separate worktree guard, slot rotation and immutable history, rejected sibling and corrupt ledger');
}finally{rmSync(tmp,{recursive:true,force:true});}
