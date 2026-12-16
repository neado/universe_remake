import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const baseRef = 'refs/remotes/origin/atlas/development';
const queuePath = 'coordination/targets.json';
const prefix = 'atlas/dot-claim/';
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
  const r=spawnSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,GIT_TERMINAL_PROMPT:'0'},input:options.input});
  if(r.error)throw r.error;
  if(r.status!==0)throw Error('git '+args[0]+': '+(r.stderr||r.stdout||'失败').trim());
  return r.stdout;
}
function idOk(v,label) {if(!tokenRE.test(v??''))throw Error('需要合法'+label);return v;}
function load() {
  if(git(['rev-parse','--is-shallow-repository']).trim()==='true') throw Error('浅克隆不能审计分支；请先完成 git fetch --unshallow origin');
  git(['fetch','--prune','origin','+refs/heads/*:refs/remotes/origin/*']);
  const base=git(['rev-parse','--verify',baseRef]).trim();
  const start=JSON.parse(git(['show',base+':coordination/READY.json']));
  if(start.signal!=='ATLAS-DOT-READY v1'||start.state!=='OPEN'||start.branch!=='atlas/development'||start.scope!=='fixed-natural-v1') {
    throw Error('远端开发分支没有有效开工信号；只读，不能领单');
  }
  const tasks=validateQueue(JSON.parse(git(['show',base+':'+queuePath])));
  const refs=git(['for-each-ref','--format=%(refname)%09%(objectname)%09%(symref)','refs/remotes/origin/'])
    .trimEnd().split('\n').filter(Boolean).map(l=>l.split('\t')).filter(([, , sym])=>!sym);
  const claims=Object.create(null);
  for(const [ref,sha] of refs) {
    const p='refs/remotes/origin/'+prefix;if(!ref.startsWith(p))continue;
    const id=ref.slice(p.length);claims[id]={id,sha,invalid:true};
    try {
      const msg=JSON.parse(git(['show','-s','--format=%B',sha]));
      const parent=git(['rev-parse',sha+'^']).trim();
      if(msg.kind==='atlas-dot-claim-v1' && msg.id===id && tokenRE.test(msg.worker??'') &&
          commitRE.test(msg.base??'') && parent===msg.base && typeof msg.nonce==='string') {
        claims[id]={...msg,sha,invalid:false};
      }
    } catch {}
  }
  return {base,tasks,refs,claims};
}
function options(args) {
  const out={};const wanted=new Set(['--worker','--id','--lane']);
  while(args.length){const k=args.shift();if(!wanted.has(k)||out[k]||!args.length)throw Error('未知选项: '+k);out[k]=args.shift();}
  return out;
}
function available(tasks,claims,lane) {
  return tasks.filter(t=>t.state==='open'&&!claims[t.id]&&(!lane||t.lane===lane));
}
function run() {
  const [cmd='status',...args]=process.argv.slice(2),o=options(args);
  if(!['status','next','claim','guard'].includes(cmd))throw Error('用法：status | next | claim | guard');
  const {base,tasks,refs,claims}=load();
  if(cmd==='status') {
    const branches=refs.map(([ref,head])=>{
      const [ahead,behind]=git(['rev-list','--left-right','--count',head+'...'+base]).trim().split(/\s+/).map(Number);
      const name=ref.slice('refs/remotes/origin/'.length);
      const type=name.startsWith(prefix)?'claim':name==='main'||name==='atlas/development'?'base':'work';
      return {name,head,type,ahead,behind,contained:ahead===0};
    });
    const states={};for(const t of tasks)states[t.state]=(states[t.state]??0)+1;
    return {signal:"ATLAS-DOT-READY v1",base,states,available:available(tasks,claims).length,claims:Object.values(claims),branches};
  }
  const worker=idOk(o['--worker'],'工作者 ID');
  const mine=tasks.filter(t=>t.state==='open'&&claims[t.id]?.worker===worker);
  if(cmd==='next')return {base,working:mine,available:mine.length?[]:available(tasks,claims,o['--lane']).slice(0,8),
    hold:tasks.filter(t=>t.state==='active_external'||t.state==='blocked').map(t=>({id:t.id,state:t.state,note:t.note}))};
  const id=idOk(o['--id'],'天体 ID'),task=tasks.find(t=>t.id===id);
  if(!task||task.state!=='open')throw Error(id+' 不可领取或写入：'+(task?.state??'未知'));
  if(cmd==='claim') {
    if(mine.length||claims[id])throw Error('已有进行目标或该目标有领单锁；重新检查，不覆盖');
    const lease={kind:'atlas-dot-claim-v1',id,worker,base,nonce:randomUUID(),at:new Date().toISOString()};
    const sha=git(['-c','user.name=ATLAS Dot Coordination','-c','user.email=atlas-dot@users.noreply.github.com','commit-tree',
      base+'^{tree}','-p',base,'-F','-'],{input:JSON.stringify(lease)+'\n'}).trim();
    const ref='refs/heads/'+prefix+id;
    git(['push','--force-with-lease='+ref+':','origin',sha+':'+ref]);
    return {claimed:id,sha,base,worker,workBranch:'atlas/dot-work/'+id+'/'+worker,task};
  }
  const c=claims[id];
  if(c?.worker!==worker||c.invalid)throw Error('没有本人有效的远端领单锁');
  const branch=git(['branch','--show-current']).trim();
  if(branch!=='atlas/dot-work/'+id+'/'+worker)throw Error('请在该任务的独立工作分支检查');
  git(['merge-base','--is-ancestor',c.base,'HEAD']);
  const changed=[...new Set([
    ...git(['diff','--name-only','--no-renames','-z',c.base,'--']).split('\0'),
    ...git(['ls-files','--others','--exclude-standard','-z']).split('\0'),
  ].filter(Boolean))].sort();
  const forbidden=changed.filter(p=>!permitted(id,p));
  if(forbidden.length) throw Error('越界文件（不要提交或推送）: '+JSON.stringify(forbidden));
  return {ok:true,worker,id,base:c.base,lease:c.sha,changed};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(run(),null,2));}
  catch(e){console.error(e.message);process.exitCode=1;}
}
