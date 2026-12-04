import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const args=process.argv.slice(2); const command=args.shift();
const opts={}; for(let i=0;i<args.length;i++){ if(args[i].startsWith('--')) opts[args[i].slice(2)]=args[++i]??'true'; }
const base=process.env.AGENT_HUB_URL||'http://127.0.0.1:43821';
const agentId=process.env.AGENT_ID||`agent-${process.env.USERNAME||'local'}-${process.pid}`;
async function token(){ if(process.env.AGENT_HUB_TOKEN)return process.env.AGENT_HUB_TOKEN; return (await readFile(resolve(process.env.AGENT_HUB_DATA_DIR||'D:/SolarAtlasLogs/univee-agent-hub','token.txt'),'utf8')).trim(); }
async function api(path,body){ const res=await fetch(`${base}${path}`,{method:body?'POST':'GET',headers:{authorization:`Bearer ${await token()}`,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}); const data=await res.json(); if(!res.ok) throw new Error(`${res.status}: ${data.error}`); return data; }
function parse(v){try{return JSON.parse(v)}catch{throw new Error(`invalid JSON: ${v}`)}}
async function run(){
 if(command==='health'){const r=await fetch(`${base}/health`); console.log(JSON.stringify(await r.json(),null,2));return;}
 if(command==='create'){const payload=parse(opts.payload||'{}'); const task=await api('/api/tasks',{title:opts.title||payload.title,objective:opts.objective||payload.objective,background:opts.background||payload.background,allowedFiles:payload.allowedFiles,forbiddenFiles:payload.forbiddenFiles,dependencies:payload.dependencies,acceptance:payload.acceptance,evidenceDir:payload.evidenceDir,priority:payload.priority,createdBy:agentId}); console.log(JSON.stringify(task,null,2));return;}
 if(command==='list'){console.log(JSON.stringify(await api(`/api/tasks${opts.status?`?status=${encodeURIComponent(opts.status)}`:''}`),null,2));return;}
 if(command==='watch'){
   const capabilities=(opts.capabilities||'coding,review,visual').split(',');
   await api('/api/agents/heartbeat',{agentId,capabilities});
   const presence=setInterval(()=>api('/api/agents/heartbeat',{agentId,capabilities}).catch(error=>console.error(`heartbeat failed: ${error.message}`)),30_000);
   let lastId=''; console.log(`watching ${base}/events as ${agentId} (${capabilities.join(',')})`);
   while(true){
     const response=await fetch(`${base}/events`,{headers:{authorization:`Bearer ${await token()}`,...(lastId?{'last-event-id':lastId}:{})}});
     if(!response.ok)throw new Error(`SSE ${response.status}`);
     const reader=response.body.getReader(),decoder=new TextDecoder(); let buffer='';
     while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const frames=buffer.split('\n\n');buffer=frames.pop()||'';for(const frame of frames){const id=frame.split('\n').find(v=>v.startsWith('id: '));const line=frame.split('\n').find(v=>v.startsWith('data: '));if(id)lastId=id.slice(4);if(line)console.log(line.slice(6));}}
     await new Promise(resolve=>setTimeout(resolve,1000));
   }
 }
 if(command==='work'){
   const caps=(opts.capabilities||'general').split(','); await api('/api/agents/heartbeat',{agentId,capabilities:caps});
   const {task}=await api('/api/tasks/claim',{agentId}); if(!task){console.log(JSON.stringify({status:'IDLE'}));return;}
   await api(`/api/tasks/${task.id}/start`,{agentId}); console.log(JSON.stringify({status:'CLAIMED',task},null,2));
   const heartbeat=setInterval(()=>api(`/api/tasks/${task.id}/heartbeat`,{agentId}).catch(()=>{}),30_000); heartbeat.unref();
   if(opts.command){
     const {spawn}=await import('node:child_process'); const child=spawn(opts.command,{shell:true,cwd:process.cwd(),stdio:'inherit'});
     const exitCode=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??1));});clearInterval(heartbeat);
     await api(`/api/tasks/${task.id}/${exitCode===0?'complete':'fail'}`,{agentId,summary:exitCode===0?'Command completed; coordinator review required':'Command failed',exitCode,evidence:opts.evidence?[opts.evidence]:[]}); process.exitCode=exitCode; return;
   }
   console.log(`Task ${task.id} claimed. A task without heartbeats returns to the queue after the lease expires. Complete with: npm run agent -- complete --task ${task.id} --summary "..."`); return;
 }
 if(['start','progress','complete','fail','block','heartbeat','lock','unlock','review'].includes(command)){
   const taskId=opts.task; if(!taskId&&command!=='lock'&&command!=='unlock')throw new Error('--task is required');
   const body={agentId,...(opts.message?{message:opts.message}:{}),...(opts.summary?{summary:opts.summary}:{}),...(opts.percent?{percent:Number(opts.percent)}:{}),...(opts.evidence?{evidence:opts.evidence.split(',')}:{}),...(opts.path?{path:opts.path}:{}),...(opts.checks?{checks:parse(opts.checks)}:{})};
   if(command==='review'){body.reviewer=opts.reviewer||agentId;body.decision=opts.decision;body.comment=opts.comment||'';}
   const endpoint=command==='lock'?'/api/locks':command==='unlock'?'/api/locks/release':`/api/tasks/${taskId}/${command}`; console.log(JSON.stringify(await api(endpoint,command==='lock'||command==='unlock'?{...body,taskId}:body),null,2));return;
 }
 throw new Error('commands: health, create, list, watch, work, start, progress, complete, fail, block, heartbeat, lock, unlock');
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
