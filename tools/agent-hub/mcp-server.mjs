import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

const base=process.env.AGENT_HUB_URL||'http://127.0.0.1:43821';
const agentId=process.env.AGENT_ID||'mcp-agent';
const capabilities=(process.env.AGENT_CAPABILITIES||'coding,review,visual').split(',');
const tokenPath=resolve(process.env.AGENT_HUB_DATA_DIR||'D:/SolarAtlasLogs/univee-agent-hub','token.txt');
const token=(await readFile(tokenPath,'utf8')).trim();
let heartbeatTimer;

const string={type:'string'}; const strings={type:'array',items:string};
const tools=[
 {name:'hub_status',description:'Check local Agent Hub health and project identity.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'list_agents',description:'List agents registered with the local hub and their recent presence.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'list_tasks',description:'List persistent collaboration tasks, optionally filtered by status.',inputSchema:{type:'object',properties:{status:string},additionalProperties:false}},
 {name:'create_task',description:'Create a self-contained task for another connected agent. Include ownership, constraints, dependencies, acceptance and evidence path.',inputSchema:{type:'object',required:['title','objective'],properties:{title:string,objective:string,background:string,allowedFiles:strings,forbiddenFiles:strings,dependencies:strings,acceptance:strings,evidenceDir:string,priority:{type:'string',enum:['high','normal','low']}}}},
 {name:'claim_task',description:'Atomically claim the next dependency-ready task for this MCP agent.',inputSchema:{type:'object',properties:{agentId:string},additionalProperties:false}},
 {name:'start_task',description:'Mark a task as running for its assigned agent.',inputSchema:{type:'object',required:['taskId'],properties:{taskId:string,agentId:string}}},
 {name:'heartbeat_task',description:'Extend the active task lease and any held file locks.',inputSchema:{type:'object',required:['taskId'],properties:{taskId:string,agentId:string}}},
 {name:'report_progress',description:'Report task progress and optionally extend its lease.',inputSchema:{type:'object',required:['taskId','message'],properties:{taskId:string,message:string,percent:{type:'number'},evidence:strings,agentId:string}}},
 {name:'submit_result',description:'Submit a task result for coordinator review. Submission does not approve or integrate the work.',inputSchema:{type:'object',required:['taskId','summary'],properties:{taskId:string,summary:string,evidence:strings,checks:{type:'array',items:{}},sourceHashes:{type:'object'},exitCode:{type:'integer'},agentId:string}}},
 {name:'review_task',description:'Coordinator review of a submitted result. Approve to mark done or reject to return it to the queue.',inputSchema:{type:'object',required:['taskId','decision'],properties:{taskId:string,decision:{type:'string',enum:['approve','reject']},comment:string,reviewer:string}}},
 {name:'send_agent_message',description:'Send a persisted direct or broadcast message to an agent through the shared hub.',inputSchema:{type:'object',required:['message'],properties:{to:string,message:string,taskId:string}}},
 {name:'read_agent_messages',description:'Read persisted direct and broadcast messages after an event sequence number.',inputSchema:{type:'object',properties:{after:{type:'integer'},to:string},additionalProperties:false}},
 {name:'list_events',description:'Read recent persistent hub events after a sequence number.',inputSchema:{type:'object',properties:{after:{type:'integer'},limit:{type:'integer'}},additionalProperties:false}},
 {name:'acquire_file_lock',description:'Acquire a collaboration lock for a path explicitly listed in the active task allowedFiles.',inputSchema:{type:'object',required:['taskId','path'],properties:{taskId:string,path:string,agentId:string}}},
 {name:'release_file_lock',description:'Release a path lock held by this task and agent.',inputSchema:{type:'object',required:['taskId','path'],properties:{taskId:string,path:string,agentId:string}}},
];

async function request(path,{method='GET',body}={}){
 const response=await fetch(`${base}${path}`,{method,headers:{authorization:`Bearer ${token}`,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const result=await response.json(); if(!response.ok)throw new Error(`${response.status}: ${result.error||'hub request failed'}`); return result;
}
function effectiveAgent(id){return id||agentId;}
async function callTool(name,args={}){
 switch(name){
  case 'hub_status': {const r=await fetch(`${base}/health`);return r.json();}
  case 'list_agents': return request('/api/agents');
  case 'list_tasks': return request(`/api/tasks${args.status?`?status=${encodeURIComponent(args.status)}`:''}`);
  case 'create_task': return request('/api/tasks',{method:'POST',body:{...args,createdBy:agentId}});
  case 'claim_task': return request('/api/tasks/claim',{method:'POST',body:{agentId:effectiveAgent(args.agentId)}});
  case 'start_task': return request(`/api/tasks/${encodeURIComponent(args.taskId)}/start`,{method:'POST',body:{agentId:effectiveAgent(args.agentId)}});
  case 'heartbeat_task': return request(`/api/tasks/${encodeURIComponent(args.taskId)}/heartbeat`,{method:'POST',body:{agentId:effectiveAgent(args.agentId)}});
  case 'report_progress': return request(`/api/tasks/${encodeURIComponent(args.taskId)}/progress`,{method:'POST',body:{...args,agentId:effectiveAgent(args.agentId)}});
  case 'submit_result': return request(`/api/tasks/${encodeURIComponent(args.taskId)}/complete`,{method:'POST',body:{...args,agentId:effectiveAgent(args.agentId)}});
  case 'review_task': return request(`/api/tasks/${encodeURIComponent(args.taskId)}/review`,{method:'POST',body:{...args,reviewer:args.reviewer||agentId}});
  case 'send_agent_message': return request('/api/messages',{method:'POST',body:{...args,from:agentId}});
  case 'read_agent_messages': return request(`/api/messages?after=${Number(args.after)||0}${args.to?`&to=${encodeURIComponent(args.to)}`:''}`);
  case 'list_events': return request(`/api/events?after=${Number(args.after)||0}&limit=${Number(args.limit)||100}`);
  case 'acquire_file_lock': return request('/api/locks',{method:'POST',body:{...args,agentId:effectiveAgent(args.agentId)}});
  case 'release_file_lock': return request('/api/locks/release',{method:'POST',body:{...args,agentId:effectiveAgent(args.agentId)}});
  default: throw new Error(`unknown tool: ${name}`);
 }
}
function send(message){process.stdout.write(`${JSON.stringify(message)}\n`);}
let lastCallHeartbeatAt=0;
function refreshCallHeartbeat(){
 const now=Date.now();
 if(now-lastCallHeartbeatAt<20_000)return;
 lastCallHeartbeatAt=now;
 void request('/api/agents/heartbeat',{method:'POST',body:{agentId,capabilities}}).catch(error=>process.stderr.write(`agent heartbeat failed: ${error.message}\n`));
}
async function handle(message){
 if(!message||typeof message!=='object')return;
 if(message.method==='notifications/initialized'||message.method==='notifications/cancelled')return;
 if(message.method==='initialize'){
   const ping=()=>request('/api/agents/heartbeat',{method:'POST',body:{agentId,capabilities}}).catch(error=>process.stderr.write(`agent heartbeat failed: ${error.message}\n`));
   await ping(); if(!heartbeatTimer)heartbeatTimer=setInterval(ping,30_000).unref();
   return send({jsonrpc:'2.0',id:message.id,result:{protocolVersion:message.params?.protocolVersion||'2024-11-05',capabilities:{tools:{listChanged:false}},serverInfo:{name:'univee-agent-hub',version:'1.0.0'}}});
 }
 if(message.method==='ping')return send({jsonrpc:'2.0',id:message.id,result:{}});
 if(message.method==='tools/list')return send({jsonrpc:'2.0',id:message.id,result:{tools}});
 if(message.method==='tools/call'){
   refreshCallHeartbeat();
   try{const result=await callTool(message.params?.name,message.params?.arguments||{});return send({jsonrpc:'2.0',id:message.id,result:{content:[{type:'text',text:JSON.stringify(result)}]}});}
   catch(error){return send({jsonrpc:'2.0',id:message.id,result:{isError:true,content:[{type:'text',text:error.message}]}});}
 }
 if(message.id!==undefined)send({jsonrpc:'2.0',id:message.id,error:{code:-32601,message:`method not found: ${message.method}`}});
}

const input=createInterface({input:process.stdin,crlfDelay:Infinity});
input.on('line',line=>{try{void handle(JSON.parse(line));}catch(error){process.stderr.write(`invalid MCP message: ${error.message}\n`);}});
input.on('close',()=>process.exit(0));
