import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const readySignal = 'ATLAS-DOT-READY v2';
const baseRef = 'refs/remotes/origin/atlas/development';
const queuePath = 'coordination/targets.json';
const prefix = 'atlas/dot-claim/';
const ledgerName = 'atlas/dot-claims-v2';
const ledgerRef = 'refs/heads/'+ledgerName;
const ledgerTracking = 'refs/remotes/origin/'+ledgerName;
const maxClaims = 216;
let cwd;
const tokenRE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const commitRE = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const stateSet = new Set(['open', 'local_verified', 'integrated', 'active_external', 'blocked']);
export function validateQueue(x) {
  if (x?.version !== 1 || !Array.isArray(x.targets) || x.targets.length !== 216) throw Error('队列格式不正确');
  const ids = new Set();
  for (const t of x.targets) {
    if (!tokenRE.test(t?.id ?? '') || ids.has(t.id) || !stateSet.has(t.state) ||
        !Array.isArray(t.routes) || !t.routes.length || new Set(t.routes).size !== t.routes.length ||
        t.routes.some(r => !/^[a-z0-9-]+:[a-z0-9-]+$/.test(r))) throw Error('无效目标或入口: '+t?.id);
    ids.add(t.id);
  }
  return x.targets;
}
export function permitted(id, path) {
  return tokenRE.test(id) && typeof path === 'string' &&
    !path.includes('\\') && !path.split('/').some(p => p === '..' || p === '.' || p === '') &&
    ['src/celestial-observers/','tools/celestial-tests/','docs/celestial/'].some(p => path.startsWith(p+id+'/'));
}
function git(args, options={}) {
  const r=spawnSync('git',args,{cwd,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,GIT_TERMINAL_PROMPT:'0'},input:options.input});
  if(r.error)throw r.error;
  if(r.status!==0)throw Error('git '+args[0]+': '+(r.stderr||r.stdout||'失败').trim());
  return r.stdout;
}
function idOk(v,label) {if(!tokenRE.test(v??''))throw Error('需要合法'+label);return v;}
function slotOk(v) {
  if(v===undefined)return 1;
  if(!/^[1-7]$/.test(v))throw Error('--slot 必须是 1–7 的整数');
  return Number(v);
}
const slotKey=(worker,slot)=>worker+'/'+slot;
const workBranch=c=>'atlas/dot-work/'+c.id+'/'+c.worker+(c.legacy?'':'/slot-'+c.slot);
function load() {
  if(git(['rev-parse','--is-shallow-repository']).trim()==='true') throw Error('浅克隆不能审计分支；请先完成 git fetch --unshallow origin');
  git(['fetch','--prune','origin','+refs/heads/*:refs/remotes/origin/*']);
  const base=git(['rev-parse','--verify',baseRef]).trim();
  const start=JSON.parse(git(['show',base+':coordination/READY.json']));
  if(start.signal!==readySignal||start.state!=='OPEN'||start.branch!=='atlas/development'||start.scope!=='fixed-natural-v1'||
      start.ledgerBranch!==ledgerName||!commitRE.test(start.ledgerGenesis??'')) {
    throw Error('远端开发分支没有有效 v2 开工信号；只读，不能领单');
  }
  const tasks=validateQueue(JSON.parse(git(['show',base+':'+queuePath])));
  const refs=git(['for-each-ref','--format=%(refname)%09%(objectname)%09%(symref)','refs/remotes/origin/'])
    .trimEnd().split('\n').filter(Boolean).map(l=>l.split('\t')).filter(([, , sym])=>!sym);
  const claims=Object.create(null),slots=Object.create(null);
  const tasksById=new Map(tasks.map(t=>[t.id,t]));
  for(const [ref,sha] of refs) {
    const p='refs/remotes/origin/'+prefix;if(!ref.startsWith(p))continue;
    const id=ref.slice(p.length);claims[id]={id,sha,invalid:true};
    try {
      const [parents,tree,...lines]=git(['show','-s','--format=%P%n%T%n%B',sha]).split('\n');
      const msg=JSON.parse(lines.join('\n')),legacy=msg.kind==='atlas-dot-claim-v1';
      if(legacy && msg.id===id && tokenRE.test(msg.worker??'') &&
          commitRE.test(msg.base??'') && parents===msg.base && typeof msg.nonce==='string' &&
          tree===git(['rev-parse','--verify',msg.base+'^{tree}']).trim()) {
        const claim={...msg,sha,legacy,slot:legacy?1:msg.slot,invalid:false};
        claims[id]=claim;
      }
    } catch {}
  }
  const [ledgerHead, ledgerTree, records]=readLedger(refs,base,start.ledgerGenesis,tasksById,claims);
  for(const c of records) {
    claims[c.id]=c;
    const key=slotKey(c.worker,c.slot);
    slots[key]={key,worker:c.worker,slot:c.slot,sha:c.sha,id:c.id,state:tasksById.get(c.id).state,invalid:false};
  }
  for(const c of records)c.slotCurrent=slots[slotKey(c.worker,c.slot)].sha===c.sha;
  for(const c of Object.values(claims)) {
    if(!c.legacy||tasksById.get(c.id)?.state!=='open')continue;
    const key=slotKey(c.worker,c.slot);
    if(!slots[key])slots[key]={key,worker:c.worker,slot:c.slot,sha:c.sha,id:c.id,state:'open',legacy:true,invalid:false};
  }
  return {base,tasks,tasksById,refs,claims,slots,ledgerHead,ledgerTree};
}
function readLedger(refs,base,pinnedGenesis,tasksById,legacyClaims) {
  const tip=refs.find(([r])=>r===ledgerTracking)?.[1];
  if(!tip)throw Error('远端 '+ledgerName+' 尚未初始化；只读，不能领单');
  const fields=git(['log','--first-parent','-n',String(maxClaims+1),
    '--format=%H%x00%P%x00%T%x00%B%x00',tip,'--']).split('\0');
  const history=[],ids=new Set();
  const tree=fields[2];
  for(let i=0;i+3<fields.length;i+=4) {
    const sha=fields[i].trim(),parent=fields[i+1],entryTree=fields[i+2];
    let m;
    try { m=JSON.parse(fields[i+3]); } catch { throw Error('领单账本没有有效 JSON 记录：'+sha); }
    if(!commitRE.test(sha)||!commitRE.test(parent)||entryTree!==tree)
      throw Error('领单账本提交与初始树不一致：'+sha);
    if(m?.kind==='atlas-dot-ledger-v2') {
      if(sha!==pinnedGenesis || m.base!==parent || git(['rev-parse','--verify',parent+'^{tree}']).trim()!==tree)
        throw Error('领单账本初始记录不正确');
      git(['merge-base','--is-ancestor',parent,base]);
      return [tip,tree,history.reverse()];
    }
    if(m?.kind!=='atlas-dot-claim-v2'||!tokenRE.test(m.id??'')||!tasksById.has(m.id)||
        ids.has(m.id)||Object.hasOwn(legacyClaims,m.id)||!tokenRE.test(m.worker??'')||
        !Number.isInteger(m.slot)||m.slot<1||m.slot>7||!commitRE.test(m.base??'')||
        typeof m.nonce!=='string'||m.nonce.length===0)throw Error('无效或重复的账本领单：'+sha);
    git(['merge-base','--is-ancestor',m.base,base]);
    ids.add(m.id);
    history.push({...m,sha,legacy:false,invalid:false});
  }
  throw Error('领单账本缺少初始记录，或超过固定队列容量');
}

function options(args) {
  const out={};const wanted=new Set(['--worker','--id','--slot','--lane']);
  while(args.length){const k=args.shift();if(!wanted.has(k)||Object.hasOwn(out,k)||!args.length)throw Error('未知选项: '+k);out[k]=args.shift();}
  return out;
}
function available(tasks,claims,lane) {
  return tasks.filter(t=>t.state==='open'&&!claims[t.id]&&(!lane||t.lane===lane));
}
function availabilityFor(worker,slot,{tasks,claims,slots}) {
  const priorSlot=slots[slotKey(worker,slot)];
  // An open v1 lease occupies slot 1; reopened/orphaned old reservations
  // block that slot until integration resolves the conflicting state.
  const mine=tasks.filter(t=>{
    const c=claims[t.id];
    return t.state==='open'&&c?.worker===worker&&c.slot===slot;
  });
  const slotBlocked=Boolean(priorSlot?.invalid||mine.length>1||
    mine.some(t=>!claims[t.id].legacy&&!claims[t.id].slotCurrent));
  return {priorSlot,mine,slotBlocked};
}
function claim(worker,slot,id,loaded) {
  for(let attempt=0;attempt<16;attempt++){
    const {base,claims,ledgerHead,ledgerTree,tasksById}=loaded;
    const task=tasksById.get(id),{priorSlot,mine,slotBlocked}=availabilityFor(worker,slot,loaded);
    if(!task||task.state!=='open')throw Error(id+' 不可领取：'+(task?.state??'未知'));
    if(slotBlocked||mine.length||priorSlot?.state==='open'||claims[id]) {
      throw Error('槽位已用或不一致，或该目标有领单锁；重新检查，不覆盖');
    }
    const lease={kind:'atlas-dot-claim-v2',id,worker,slot,base,nonce:randomUUID(),at:new Date().toISOString()};
    const sha=git(['-c','user.name=ATLAS Dot Coordination','-c','user.email=atlas-dot@users.noreply.github.com','commit-tree',
      ledgerTree,'-p',ledgerHead,'-F','-'],{input:JSON.stringify(lease)+'\n'}).trim();
    const result={claimed:id,sha,base,worker,slot,ledgerRef,workBranch:workBranch(lease),task};
    let pushError;
    try{
      // One non-forced, fast-forward-only push. A sibling commit is rejected,
      // so for the server only one validated reservation can win any race.
      git(['push','origin',sha+':'+ledgerRef]);
    }catch(err) {
      pushError=err;
    }
    const now=load(),same=now.claims[id]?.sha===sha;
    if(same&&now.claims[id].slotCurrent&&now.tasksById.get(id)?.state==='open'&&
        !availabilityFor(worker,slot,now).slotBlocked)return result;
    if(same||!pushError)throw Error('领单已提交但未核实为当前开放锁；只读并重新运行 status');
    if(now.ledgerHead===ledgerHead)throw pushError;
    loaded=now; // contender changed the ledger; re-validate both target and slot.
  }
  throw Error('领单账本持续有并发写入；请稍后重新运行 next');
}
function run() {
  const [cmd='status',...args]=process.argv.slice(2),o=options(args);
  if(!['status','next','claim','guard'].includes(cmd))throw Error('用法：status | next --worker <Dot> [--slot 1–7] | claim/guard --worker <Dot> [--slot 1–7] --id <天体>');
  const worker=cmd==='status'?null:idOk(o['--worker'],'工作者 ID'),slot=slotOk(o['--slot']);
  cwd=git(['rev-parse','--show-toplevel']).trim();
  const loaded=load();
  const {base,tasks,tasksById,refs,claims,slots,ledgerHead}=loaded;
  if(cmd==='status') {
    const branches=refs.map(([ref,head])=>{
      const [ahead,behind]=git(['rev-list','--left-right','--count',head+'...'+base]).trim().split(/\s+/).map(Number);
      const name=ref.slice('refs/remotes/origin/'.length);
      const type=name.startsWith(prefix)?'claim':name===ledgerName?'claim-ledger':name==='main'||name==='atlas/development'?'base':'work';
      return {name,head,type,ahead,behind,contained:ahead===0};
    });
    const states={};for(const t of tasks)states[t.state]=(states[t.state]??0)+1;
    return {signal:readySignal,base,ledgerHead,states,available:available(tasks,claims).length,claims:Object.values(claims),slots:Object.values(slots),branches};
  }
  const {priorSlot,mine,slotBlocked}=availabilityFor(worker,slot,loaded);
  if(cmd==='next')return {base,worker,slot,working:mine,slotBlocked,
    available:slotBlocked||mine.length||priorSlot?.state==='open'?[]:available(tasks,claims,o['--lane']).slice(0,8),
    hold:tasks.filter(t=>t.state==='active_external'||t.state==='blocked').map(t=>({id:t.id,state:t.state,note:t.note}))};
  const id=idOk(o['--id'],'天体 ID'),task=tasksById.get(id);
  if(!task||task.state!=='open')throw Error(id+' 不可领取或写入：'+(task?.state??'未知'));
  if(cmd==='claim')return claim(worker,slot,id,loaded);
  const c=claims[id];
  if(slotBlocked||!c||c.invalid||c.worker!==worker||c.slot!==slot||!c.legacy&&!c.slotCurrent)
    throw Error('没有本 Dot 在该槽位的有效远端领单锁');
  const branch=git(['branch','--show-current']).trim();
  if(branch!==workBranch(c))throw Error('请在该任务的独立工作分支检查：'+workBranch(c));
  git(['merge-base','--is-ancestor',c.base,'HEAD']);
  const changed=[...new Set([
    ...git(['diff','--name-only','--no-renames','-z',c.base,'--']).split('\0'),
    ...git(['ls-files','--others','--exclude-standard','-z']).split('\0'),
  ].filter(Boolean))].sort();
  const forbidden=changed.filter(p=>!permitted(id,p));
  if(forbidden.length) throw Error('越界文件（不要提交或推送）: '+JSON.stringify(forbidden));
  return {ok:true,worker,slot,id,base:c.base,lease:c.sha,changed};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(run(),null,2));}
  catch(e){console.error(e.message);process.exitCode=1;}
}
