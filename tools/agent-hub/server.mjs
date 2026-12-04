import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = resolve(import.meta.dirname, '../..');
const dataDir = resolve(process.env.AGENT_HUB_DATA_DIR || 'D:/SolarAtlasLogs/univee-agent-hub');
const dbPath = resolve(dataDir, 'agent-hub.sqlite');
const port = Number(process.env.AGENT_HUB_PORT || 43821);
const host = '127.0.0.1';
const leaseMs = Number(process.env.AGENT_HUB_LEASE_MS || 15 * 60_000);
const tokenPath = resolve(dataDir, 'token.txt');
await mkdir(dataDir, { recursive: true });
let token;
try { token = (await readFile(tokenPath, 'utf8')).trim(); }
catch { token = randomBytes(32).toString('hex'); await writeFile(tokenPath, `${token}\n`, { mode: 0o600, flag: 'wx' }); }

const db = new DatabaseSync(dbPath);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS tasks (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, payload TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('queued','claimed','running','review','done','failed','blocked','cancelled')),
 created_by TEXT NOT NULL, assigned_to TEXT, lease_until INTEGER,
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS events (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT, agent_id TEXT, kind TEXT NOT NULL,
 body TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS file_locks (
 path TEXT PRIMARY KEY, task_id TEXT NOT NULL, agent_id TEXT NOT NULL, lease_until INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS agents (
 id TEXT PRIMARY KEY, capabilities TEXT NOT NULL, last_seen INTEGER NOT NULL, status TEXT NOT NULL
);`);

const clients = new Set();
function json(res, code, value) { const body = JSON.stringify(value); res.writeHead(code, { 'content-type':'application/json; charset=utf-8', 'content-length':Buffer.byteLength(body), 'cache-control':'no-store' }); res.end(body); }
function broadcast(event) { const packet = `id: ${event.seq}\nevent: ${event.kind}\ndata: ${JSON.stringify(event)}\n\n`; for (const res of clients) res.write(packet); }
function emit(kind, taskId, agentId, body) {
  const now = Date.now();
  const result = db.prepare('INSERT INTO events(task_id,agent_id,kind,body,created_at) VALUES(?,?,?,?,?)').run(taskId, agentId, kind, JSON.stringify(body), now);
  const event = { seq:Number(result.lastInsertRowid), taskId, agentId, kind, body, createdAt:now }; broadcast(event); return event;
}
function auth(req) {
  const supplied = req.headers.authorization?.replace(/^Bearer\s+/i, '') || '';
  const a = Buffer.from(supplied), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a,b);
}
async function body(req) {
  let raw=''; for await (const chunk of req) { raw += chunk; if (raw.length > 1_000_000) throw Object.assign(new Error('request body exceeds 1 MB'),{status:413}); }
  try { return raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error('invalid JSON body'),{status:400}); }
}
function taskRow(row) { return row ? { ...row, payload:JSON.parse(row.payload) } : null; }
function requireFields(data, fields) { for (const key of fields) if (data[key] === undefined || data[key] === '') throw Object.assign(new Error(`missing field: ${key}`),{status:400}); }
function routePath(raw) {
  const decoded = decodeURIComponent(raw).replaceAll('/', '\\');
  if (decoded.split('\\').some(part => part === '..')) throw Object.assign(new Error('path traversal rejected'),{status:400});
  const abs = resolve(root, decoded);
  if (abs !== root && !abs.startsWith(root + sep)) throw Object.assign(new Error('path outside project root'),{status:400});
  return abs;
}
const server = createServer(async (req,res) => {
 try {
  const url = new URL(req.url, `http://${host}:${port}`); const path = url.pathname;
  if (req.method === 'GET' && path === '/health') return json(res,200,{status:'PASS',service:'univee-agent-hub',pid:process.pid,host,port,projectRoot:root});
  if (req.method === 'GET' && path === '/events') {
    if (!auth(req)) return json(res,401,{error:'unauthorized'});
    const after = Number(req.headers['last-event-id'] || url.searchParams.get('after') || 0);
    res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-cache','connection':'keep-alive','x-accel-buffering':'no'}); res.write(': connected\n\n');
    for (const row of db.prepare('SELECT * FROM events WHERE seq>? ORDER BY seq').iterate(after)) res.write(`id: ${row.seq}\nevent: ${row.kind}\ndata: ${JSON.stringify({seq:row.seq,taskId:row.task_id,agentId:row.agent_id,kind:row.kind,body:JSON.parse(row.body),createdAt:row.created_at})}\n\n`);
    clients.add(res); req.on('close',()=>clients.delete(res)); return;
  }
  if (!path.startsWith('/api/')) return json(res,404,{error:'not found'});
  if (!auth(req)) return json(res,401,{error:'unauthorized'});
  const data = ['POST','PUT','PATCH'].includes(req.method) ? await body(req) : {};
  const now=Date.now();
  if (req.method==='POST' && path==='/api/agents/heartbeat') {
    requireFields(data,['agentId']);
    db.prepare(`INSERT INTO agents(id,capabilities,last_seen,status) VALUES(?,?,?,'online') ON CONFLICT(id) DO UPDATE SET capabilities=excluded.capabilities,last_seen=excluded.last_seen,status='online'`).run(data.agentId,JSON.stringify(data.capabilities||[]),now);
    emit('agent.heartbeat',null,data.agentId,{capabilities:data.capabilities||[]}); return json(res,200,{status:'PASS',leaseMs});
  }
  if (req.method==='GET' && path==='/api/agents') return json(res,200,{agents:db.prepare('SELECT id,capabilities,last_seen AS lastSeen,status FROM agents ORDER BY last_seen DESC').all().map(a=>({...a,capabilities:JSON.parse(a.capabilities)}))});
  if (req.method==='GET' && path==='/api/events') {
    const after=Number(url.searchParams.get('after')||0); const limit=Math.min(500,Math.max(1,Number(url.searchParams.get('limit')||100)));
    const rows=db.prepare('SELECT * FROM events WHERE seq>? ORDER BY seq LIMIT ?').all(after,limit);
    return json(res,200,{events:rows.map(row=>({seq:row.seq,taskId:row.task_id,agentId:row.agent_id,kind:row.kind,body:JSON.parse(row.body),createdAt:row.created_at}))});
  }
  if (req.method==='POST' && path==='/api/messages') {
    requireFields(data,['from','message']);
    const event=emit('agent.message',data.taskId||null,data.from,{to:data.to||null,message:data.message});
    return json(res,201,{messageId:event.seq,...event});
  }
  if (req.method==='GET' && path==='/api/messages') {
    const after=Number(url.searchParams.get('after')||0); const recipient=url.searchParams.get('to');
    const rows=db.prepare("SELECT * FROM events WHERE kind='agent.message' AND seq>? ORDER BY seq LIMIT 500").all(after).filter(row=>!recipient||JSON.parse(row.body).to===null||JSON.parse(row.body).to===recipient);
    return json(res,200,{messages:rows.map(row=>({messageId:row.seq,taskId:row.task_id,from:row.agent_id,...JSON.parse(row.body),createdAt:row.created_at}))});
  }
  if (req.method==='POST' && path==='/api/tasks') {
    requireFields(data,['title','objective']);
    const id=`task-${now}-${randomBytes(3).toString('hex')}`;
    const payload={objective:data.objective,background:data.background||'',allowedFiles:data.allowedFiles||[],forbiddenFiles:data.forbiddenFiles||[],dependencies:data.dependencies||[],acceptance:data.acceptance||[],evidenceDir:data.evidenceDir||'',priority:data.priority||'normal'};
    db.prepare('INSERT INTO tasks(id,title,payload,status,created_by,created_at,updated_at) VALUES(?,?,?,\'queued\',?,?,?)').run(id,data.title,JSON.stringify(payload),data.createdBy||'coordinator',now,now);
    emit('task.created',id,data.createdBy||'coordinator',{title:data.title,payload}); return json(res,201,taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id)));
  }
  if (req.method==='GET' && path==='/api/tasks') {
    const rows=db.prepare(`SELECT * FROM tasks ${url.searchParams.get('status')?'WHERE status=?':''} ORDER BY created_at DESC`).all(...(url.searchParams.get('status')?[url.searchParams.get('status')]:[])); return json(res,200,{tasks:rows.map(taskRow)});
  }
  if (req.method==='POST' && path==='/api/tasks/claim') {
    requireFields(data,['agentId']);
    db.exec('BEGIN IMMEDIATE');
    try {
      const row=db.prepare(`SELECT candidate.* FROM tasks candidate WHERE candidate.status='queued'
        AND NOT EXISTS (
          SELECT 1 FROM json_each(candidate.payload,'$.dependencies') dependency
          LEFT JOIN tasks prerequisite ON prerequisite.id=dependency.value
          WHERE prerequisite.id IS NULL OR prerequisite.status!='done'
        )
        ORDER BY CASE json_extract(candidate.payload,'$.priority') WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, candidate.created_at LIMIT 1`).get();
      if (!row) { db.exec('COMMIT'); return json(res,200,{task:null}); }
      db.prepare("UPDATE tasks SET status='claimed',assigned_to=?,lease_until=?,updated_at=?,version=version+1 WHERE id=? AND status='queued'").run(data.agentId,now+leaseMs,now,row.id);
      db.exec('COMMIT'); const task=taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(row.id)); emit('task.claimed',row.id,data.agentId,{leaseUntil:now+leaseMs}); return json(res,200,{task});
    } catch(e) { db.exec('ROLLBACK'); throw e; }
  }
  const taskMatch=path.match(/^\/api\/tasks\/([^/]+)(?:\/(start|progress|complete|fail|block|cancel|heartbeat|review))?$/);
  if (taskMatch) {
    const [,id,action]=taskMatch; const row=db.prepare('SELECT * FROM tasks WHERE id=?').get(id); if(!row) return json(res,404,{error:'task not found'});
    if (!action && req.method==='GET') return json(res,200,taskRow(row));
    if (req.method==='POST' && action==='heartbeat') {
      requireFields(data,['agentId']); if(row.assigned_to!==data.agentId || !['claimed','running'].includes(row.status)) return json(res,409,{error:'task lease not owned'});
      db.prepare('UPDATE tasks SET lease_until=?,updated_at=? WHERE id=?').run(now+leaseMs,now,id); db.prepare('UPDATE file_locks SET lease_until=? WHERE task_id=? AND agent_id=?').run(now+leaseMs,id,data.agentId); db.prepare("UPDATE agents SET last_seen=?,status='online' WHERE id=?").run(now,data.agentId); return json(res,200,{status:'PASS',leaseUntil:now+leaseMs});
    }
    if (req.method==='POST' && action==='review') {
      requireFields(data,['decision','reviewer']); if(row.status!=='review') return json(res,409,{error:'task is not awaiting review'});
      if(!['approve','reject'].includes(data.decision)) return json(res,400,{error:'decision must be approve or reject'});
      const status=data.decision==='approve'?'done':'queued';
      db.prepare('UPDATE tasks SET status=?,assigned_to=?,updated_at=?,lease_until=NULL,version=version+1 WHERE id=?').run(status,data.decision==='reject'?null:row.assigned_to,now,id);
      emit(data.decision==='approve'?'task.approved':'task.rejected',id,data.reviewer,{comment:data.comment||''}); return json(res,200,taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id)));
    }
    if (req.method==='POST' && action==='start') {
      requireFields(data,['agentId']); if(row.assigned_to!==data.agentId || row.status!=='claimed') return json(res,409,{error:'task not claimed by agent'});
      db.prepare("UPDATE tasks SET status='running',updated_at=?,lease_until=? WHERE id=?").run(now,now+leaseMs,id); emit('task.started',id,data.agentId,{}); return json(res,200,taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id)));
    }
    if (req.method==='POST' && action==='progress') {
      requireFields(data,['agentId','message']); if(row.assigned_to!==data.agentId || !['claimed','running'].includes(row.status)) return json(res,409,{error:'task lease not owned'});
      db.prepare('UPDATE tasks SET lease_until=?,updated_at=? WHERE id=?').run(now+leaseMs,now,id); db.prepare('UPDATE file_locks SET lease_until=? WHERE task_id=? AND agent_id=?').run(now+leaseMs,id,data.agentId); emit('task.progress',id,data.agentId,{message:data.message,percent:data.percent??null,evidence:data.evidence||[]}); return json(res,200,{status:'PASS'});
    }
    const terminal={complete:['review','task.submitted'],fail:['failed','task.failed'],block:['blocked','task.blocked'],cancel:['cancelled','task.cancelled']}[action];
    if(req.method==='POST' && terminal) {
      requireFields(data,['agentId','summary']); if(row.assigned_to!==data.agentId && action!=='cancel') return json(res,409,{error:'task lease not owned'});
      const [status,event]=terminal; const payload=JSON.parse(row.payload); payload.result={summary:data.summary,evidence:data.evidence||[],checks:data.checks||[],sourceHashes:data.sourceHashes||{},exitCode:data.exitCode??null};
      db.prepare('UPDATE tasks SET status=?,payload=?,updated_at=?,lease_until=NULL WHERE id=?').run(status,JSON.stringify(payload),now,id); db.prepare('DELETE FROM file_locks WHERE task_id=?').run(id); emit(event,id,data.agentId,payload.result); return json(res,200,taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id)));
    }
  }
  const lockMatch=path.match(/^\/api\/locks(?:\/(release))?$/);
  if(lockMatch && req.method==='POST') {
    requireFields(data,['path','taskId','agentId']); const abs=routePath(data.path); const rel=abs.slice(root.length+1).replaceAll('\\','/');
    if(!lockMatch[1]) { const task=db.prepare('SELECT * FROM tasks WHERE id=?').get(data.taskId); if(!task||task.assigned_to!==data.agentId||!['claimed','running'].includes(task.status)) return json(res,409,{error:'active task lease required'});
      const allowed=JSON.parse(task.payload).allowedFiles||[]; if(!allowed.some(file=>routePath(file)===abs)) return json(res,403,{error:'path is not listed in task allowedFiles',path:rel});
      db.prepare('DELETE FROM file_locks WHERE lease_until<?').run(now); try { db.prepare('INSERT INTO file_locks(path,task_id,agent_id,lease_until) VALUES(?,?,?,?)').run(rel,data.taskId,data.agentId,Math.min(task.lease_until||now+leaseMs,now+leaseMs)); } catch { return json(res,409,{error:'path is locked',lock:db.prepare('SELECT * FROM file_locks WHERE path=?').get(rel)}); }
      emit('file.locked',data.taskId,data.agentId,{path:rel}); return json(res,201,{status:'PASS',path:rel});
    }
    const result=db.prepare('DELETE FROM file_locks WHERE path=? AND task_id=? AND agent_id=?').run(rel,data.taskId,data.agentId); if(result.changes) emit('file.released',data.taskId,data.agentId,{path:rel}); return json(res,200,{status:result.changes?'PASS':'NOOP'});
  }
  if(req.method==='GET'&&path==='/api/locks') return json(res,200,{locks:db.prepare('SELECT * FROM file_locks WHERE lease_until>?').all(now)});
  return json(res,404,{error:'unknown API route'});
 } catch(error) { return json(res,error.status||500,{error:error.message}); }
});

setInterval(()=>{
 const now=Date.now();
 const expired=db.prepare("SELECT * FROM tasks WHERE status IN ('claimed','running') AND lease_until<?").all(now);
 for(const task of expired) { db.prepare("UPDATE tasks SET status='queued',assigned_to=NULL,lease_until=NULL,updated_at=?,version=version+1 WHERE id=?").run(now,task.id); db.prepare('DELETE FROM file_locks WHERE task_id=?').run(task.id); emit('task.requeued',task.id,task.assigned_to,{reason:'lease expired'}); }
 db.prepare('DELETE FROM file_locks WHERE lease_until<?').run(now);
 db.prepare("UPDATE agents SET status='offline' WHERE last_seen<?").run(now-60_000);
},1000).unref();
server.listen(port,host,()=>process.stdout.write(JSON.stringify({status:'PASS',service:'univee-agent-hub',host,port,pid:process.pid,projectRoot:root,dbPath,tokenPath})+'\n'));
for (const sig of ['SIGINT','SIGTERM']) process.on(sig,()=>{ for(const res of clients) res.end(); db.close(); server.close(()=>process.exit(0)); });
