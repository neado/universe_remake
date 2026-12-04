import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseIssueBody, syncOnce } from './github-bridge.mjs';

const outputDir = resolve(process.env.AGENT_HUB_VERIFY_DIR || 'D:/SolarAtlasLogs/univee-agent-hub/verification');
await mkdir(outputDir, { recursive: true });

const hubPort = 44200 + Math.floor(Math.random() * 500);
const ghPort = hubPort + 1;
const dataDir = resolve(outputDir, `gh-bridge-${Date.now()}`);
const tokenPath = resolve(dataDir, 'token.txt');

// 本地 Mock GitHub REST API 服务，完整模拟 Issues + Comments + Patch Close
const ghIssues = new Map([
  [101, {
    number: 101,
    title: '优化银河视角过渡参数',
    body: '目标: 检查并优化过渡曲线\n允许修改: docs/AGENT_HUB.md\n禁止修改: src/main.js\n验收标准: 输出复核结论\n优先级: high',
    state: 'open',
    labels: [{ name: 'agent-task' }],
    user: { login: 'web-gemini' },
    html_url: 'https://github.com/example/univee-remake2/issues/101',
  }],
]);
const ghComments = new Map([[101, []]]);
let nextCommentId = 1000;

const mockGh = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${ghPort}`);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  const body = raw ? JSON.parse(raw) : {};
  const send = (code, val) => {
    const txt = JSON.stringify(val);
    res.writeHead(code, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(txt) });
    res.end(txt);
  };

  if (req.headers.authorization !== 'Bearer test-gh-token') {
    return send(401, { message: 'Bad credentials' });
  }
  if (req.method === 'GET' && url.pathname === '/repos/example/univee-remake2/issues') {
    const label = url.searchParams.get('labels');
    const list = [...ghIssues.values()].filter((i) => i.state === 'open' && (!label || i.labels.some((l) => l.name === label)));
    return send(200, list);
  }
  const commentMatch = url.pathname.match(/^\/repos\/example\/univee-remake2\/issues\/(\d+)\/comments$/);
  if (commentMatch) {
    const num = Number(commentMatch[1]);
    if (req.method === 'GET') return send(200, ghComments.get(num) || []);
    if (req.method === 'POST') {
      const comment = { id: ++nextCommentId, body: body.body, user: { login: 'bridge-bot' } };
      ghComments.get(num).push(comment);
      return send(201, comment);
    }
  }
  const issueMatch = url.pathname.match(/^\/repos\/example\/univee-remake2\/issues\/(\d+)$/);
  if (issueMatch && req.method === 'PATCH') {
    const issue = ghIssues.get(Number(issueMatch[1]));
    if (!issue) return send(404, { message: 'Not Found' });
    Object.assign(issue, body);
    return send(200, issue);
  }
  return send(404, { message: `Unhandled ${req.method} ${url.pathname}` });
});

await new Promise((r) => mockGh.listen(ghPort, '127.0.0.1', r));

const hubProc = spawn(process.execPath, [resolve(import.meta.dirname, 'server.mjs')], {
  env: { ...process.env, AGENT_HUB_PORT: String(hubPort), AGENT_HUB_DATA_DIR: dataDir },
  stdio: ['ignore', 'pipe', 'pipe'],
});

const checks = [];
const check = (name, ok, detail = {}) => checks.push({ name, status: ok ? 'PASS' : 'FAIL', ...detail });

try {
  // 1. 单元测试：Issue 正文结构化解析
  const parsed = parseIssueBody(ghIssues.get(101).body);
  check('parseIssueBody extracts structured fields',
    parsed.objective === '检查并优化过渡曲线'
    && parsed.allowedFiles[0] === 'docs/AGENT_HUB.md'
    && parsed.forbiddenFiles[0] === 'src/main.js'
    && parsed.priority === 'high',
  );

  // 等待本地 Hub 启动
  let healthy = false;
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${hubPort}/health`);
      if (r.ok) { healthy = true; break; }
    } catch {}
    await delay(100);
  }
  check('local agent-hub started', healthy);
  const hubToken = (await readFile(tokenPath, 'utf8')).trim();

  const config = {
    repo: 'example/univee-remake2',
    githubToken: 'test-gh-token',
    githubApiUrl: `http://127.0.0.1:${ghPort}`,
    label: 'agent-task',
    hubUrl: `http://127.0.0.1:${hubPort}`,
    hubToken,
    agentId: 'github-bridge-verifier',
    statePath: resolve(dataDir, 'github-sync-state.json'),
    closeOnDone: true,
  };

  const hubReq = async (path, body) => {
    const r = await fetch(`http://127.0.0.1:${hubPort}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${hubToken}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return r.json();
  };

  // 2. Inbound 同步 + 幂等验证
  const sync1 = await syncOnce(config);
  const sync2 = await syncOnce(config);
  check('inbound GitHub issue creates local task once (idempotent)',
    sync1.created.length === 1 && sync2.created.length === 0,
    { taskId: sync1.created[0]?.taskId },
  );

  const taskId = sync1.created[0].taskId;

  // 3. 本地 Agent 领取、执行、提交 review -> 同步评论到 GitHub
  await hubReq('/api/tasks/claim', { agentId: 'codex' });
  await hubReq(`/api/tasks/${taskId}/start`, { agentId: 'codex' });
  await hubReq(`/api/tasks/${taskId}/complete`, {
    agentId: 'codex',
    summary: '已完成银河过渡参数检查',
    checks: ['check:targeted PASS'],
  });
  const sync3 = await syncOnce(config);
  const commentsAfterReview = ghComments.get(101);
  check('review state posts summary comment to GitHub',
    sync3.commented.length === 1 && commentsAfterReview.some((c) => c.body.includes('已完成银河过渡参数检查')),
  );

  // 4. 网页端通过 GitHub Issue 评论 /reject 打回 -> 本地回队列
  commentsAfterReview.push({ id: ++nextCommentId, body: '/reject 请补充对比数据', user: { login: 'web-gemini' } });
  const sync4 = await syncOnce(config);
  const taskAfterReject = await hubReq(`/api/tasks/${taskId}`);
  check('GitHub /reject comment requeues local task',
    sync4.reviewed.some((r) => r.decision === 'reject') && taskAfterReject.status === 'queued',
  );

  // 5. 本地重新完成并提交 -> 网页端评论 /approve -> 本地 done 且关闭 GitHub Issue
  await hubReq('/api/tasks/claim', { agentId: 'antigravity' });
  await hubReq(`/api/tasks/${taskId}/start`, { agentId: 'antigravity' });
  await hubReq(`/api/tasks/${taskId}/complete`, {
    agentId: 'antigravity',
    summary: '已补充对比数据并复核通过',
    checks: ['check:quick PASS'],
  });
  await syncOnce(config);
  commentsAfterReview.push({ id: ++nextCommentId, body: '/approve LGTM', user: { login: 'web-gemini' } });
  const sync5 = await syncOnce(config);
  const finalTask = await hubReq(`/api/tasks/${taskId}`);
  check('GitHub /approve approves task and closes issue',
    sync5.reviewed.some((r) => r.decision === 'approve')
    && finalTask.status === 'done'
    && ghIssues.get(101).state === 'closed',
  );
} catch (error) {
  check('verify-github-bridge runner', false, { error: error.stack });
} finally {
  mockGh.close();
  hubProc.kill('SIGTERM');
}

const report = {
  status: checks.every((c) => c.status === 'PASS') ? 'PASS' : 'FAIL',
  checks,
};
await writeFile(resolve(outputDir, 'github-bridge-verification.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.status === 'PASS' ? 0 : 1;
