import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

/**
 * 解析命令行参数。
 * @param {string[]} argv
 * @returns {Record<string, string | boolean>}
 */
function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      opts[key] = true;
    } else {
      opts[key] = next;
      i += 1;
    }
  }
  return opts;
}

/**
 * 从 GitHub Issue 正文提取结构化任务字段；未提供结构化字段时降级为普通文本目标。
 * @param {string} body
 * @returns {{ objective: string, background: string, allowedFiles: string[], forbiddenFiles: string[], acceptance: string[], priority: 'high'|'normal'|'low' }}
 */
export function parseIssueBody(body = '') {
  const text = String(body || '').trim();
  const extractList = (label) => {
    const regex = new RegExp(`(?:^|\\n)\\s*(?:#+\\s*)?${label}\\s*[:：]\\s*([^\\n]+)`, 'i');
    const match = text.match(regex);
    if (!match) return [];
    return match[1]
      .split(/[,，]/)
      .map((s) => s.trim().replace(/^`|`$/g, ''))
      .filter(Boolean);
  };
  const extractScalar = (label) => {
    const regex = new RegExp(`(?:^|\\n)\\s*(?:#+\\s*)?${label}\\s*[:：]\\s*([^\\n]+)`, 'i');
    return text.match(regex)?.[1]?.trim() || '';
  };

  const objective = extractScalar('objective|目标') || text || '完成 GitHub Issue 指定任务';
  const background = extractScalar('background|背景');
  const priorityRaw = extractScalar('priority|优先级').toLowerCase();
  const priority = ['high', 'normal', 'low'].includes(priorityRaw) ? priorityRaw : 'normal';

  return {
    objective,
    background,
    allowedFiles: extractList('allowedFiles|允许修改'),
    forbiddenFiles: extractList('forbiddenFiles|禁止修改'),
    acceptance: extractList('acceptance|验收标准'),
    priority,
  };
}

/**
 * 创建 GitHub REST API 客户端。
 */
function createGitHubClient({ apiBase, repo, token }) {
  const base = apiBase.replace(/\/+$/, '');
  async function ghFetch(path, { method = 'GET', body } = {}) {
    const res = await fetch(`${base}/repos/${repo}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'univee-agent-hub-github-bridge',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      throw new Error(`GitHub API ${method} ${path} failed (${res.status}): ${data?.message || text}`);
    }
    return data;
  }

  return {
    listOpenIssues(label) {
      const q = label ? `&labels=${encodeURIComponent(label)}` : '';
      return ghFetch(`/issues?state=open&per_page=50${q}`);
    },
    listIssueComments(issueNumber) {
      return ghFetch(`/issues/${issueNumber}/comments?per_page=100`);
    },
    createIssueComment(issueNumber, body) {
      return ghFetch(`/issues/${issueNumber}/comments`, { method: 'POST', body: { body } });
    },
    closeIssue(issueNumber) {
      return ghFetch(`/issues/${issueNumber}`, { method: 'PATCH', body: { state: 'closed' } });
    },
  };
}

/**
 * 创建本地 Agent Hub HTTP 客户端。
 */
function createHubClient({ hubUrl, hubToken }) {
  const base = hubUrl.replace(/\/+$/, '');
  async function hubFetch(path, { method = 'GET', body } = {}) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${hubToken}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(`Agent Hub ${method} ${path} failed (${res.status}): ${data?.error || 'unknown error'}`);
    }
    return data;
  }

  return {
    heartbeat(agentId) {
      return hubFetch('/api/agents/heartbeat', {
        method: 'POST',
        body: { agentId, capabilities: ['github-sync', 'review'] },
      });
    },
    listTasks() {
      return hubFetch('/api/tasks');
    },
    getTask(taskId) {
      return hubFetch(`/api/tasks/${encodeURIComponent(taskId)}`);
    },
    createTask(payload) {
      return hubFetch('/api/tasks', { method: 'POST', body: payload });
    },
    reviewTask(taskId, { decision, comment, reviewer }) {
      return hubFetch(`/api/tasks/${encodeURIComponent(taskId)}/review`, {
        method: 'POST',
        body: { decision, comment, reviewer },
      });
    },
    sendMessage(payload) {
      return hubFetch('/api/messages', { method: 'POST', body: payload });
    },
  };
}

async function loadState(statePath) {
  try {
    return JSON.parse(await readFile(statePath, 'utf8'));
  } catch {
    return { issues: {} };
  }
}

async function saveState(statePath, state) {
  await mkdir(dirname(statePath), { recursive: true });
  await writeFile(statePath, JSON.stringify(state, null, 2));
}

/**
 * 执行一次完整的 GitHub <-> 本地 Agent Hub 双向同步。
 */
export async function syncOnce(config) {
  const gh = createGitHubClient({
    apiBase: config.githubApiUrl,
    repo: config.repo,
    token: config.githubToken,
  });
  const hub = createHubClient({
    hubUrl: config.hubUrl,
    hubToken: config.hubToken,
  });

  await hub.heartbeat(config.agentId);
  const state = await loadState(config.statePath);
  const summary = { created: [], reviewed: [], commented: [], closed: [], messages: [] };

  // 1) Inbound: 拉取带指定标签的 Open Issues，幂等写入本地 Hub
  const issues = await gh.listOpenIssues(config.label);
  const existingTasks = (await hub.listTasks()).tasks || [];

  for (const issue of issues) {
    if (issue.pull_request) continue; // 只同步 Issue，不把 PR 当任务
    const key = String(issue.number);
    if (!state.issues[key]) {
      const prefix = `[GH#${issue.number}] `;
      const matched = existingTasks.find((t) => t.title.startsWith(prefix));
      if (matched) {
        state.issues[key] = {
          taskId: matched.id,
          lastStatus: matched.status,
          lastCommentId: 0,
          notifiedReviewVersion: 0,
        };
      } else {
        const parsed = parseIssueBody(issue.body);
        const created = await hub.createTask({
          title: `${prefix}${issue.title}`,
          objective: parsed.objective,
          background: `${parsed.background ? `${parsed.background}\n` : ''}GitHub Issue: ${issue.html_url || `#${issue.number}`}`,
          allowedFiles: parsed.allowedFiles,
          forbiddenFiles: parsed.forbiddenFiles,
          acceptance: parsed.acceptance,
          priority: parsed.priority,
          createdBy: `github:${issue.user?.login || 'web'}`,
        });
        state.issues[key] = {
          taskId: created.id,
          lastStatus: created.status,
          lastCommentId: 0,
          notifiedReviewVersion: 0,
        };
        summary.created.push({ issueNumber: issue.number, taskId: created.id });
      }
    }
  }

  // 2) 双向同步：检查已映射任务的状态与 GitHub 评论指令
  for (const [key, entry] of Object.entries(state.issues)) {
    const issueNumber = Number(key);
    let task;
    try {
      task = await hub.getTask(entry.taskId);
    } catch {
      continue;
    }

    // 2a) 本地任务进入 review 时，向 GitHub Issue 发表结果摘要
    if (task.status === 'review' && entry.notifiedReviewVersion !== task.version) {
      const result = task.payload?.result || {};
      const checksLine = Array.isArray(result.checks) && result.checks.length
        ? `\n- 检查项：${result.checks.join(', ')}`
        : '';
      const commentBody = [
        `### 本地 Agent 已提交结果，等待审查（\`${task.id}\`）`,
        `- 执行摘要：${result.summary || '已完成'}${checksLine}`,
        '',
        '网页端可通过回复以下指令完成审批：',
        '- `/approve [备注]`：批准并标记完成',
        '- `/reject <原因>`：打回本地队列重新执行',
      ].join('\n');
      const posted = await gh.createIssueComment(issueNumber, commentBody);
      entry.notifiedReviewVersion = task.version;
      entry.lastCommentId = Math.max(entry.lastCommentId || 0, posted?.id || 0);
      summary.commented.push({ issueNumber, taskId: task.id, event: 'review' });
    }

    // 2b) 拉取 GitHub 新评论：识别 /approve、/reject 或普通消息转发
    const comments = await gh.listIssueComments(issueNumber);
    for (const c of comments) {
      if ((c.id || 0) <= (entry.lastCommentId || 0)) continue;
      entry.lastCommentId = c.id;
      const bodyText = String(c.body || '').trim();
      if (!bodyText || bodyText.startsWith('### 本地 Agent')) continue;

      const approveMatch = bodyText.match(/^\/approve(?:\s+([\s\S]+))?$/i);
      const rejectMatch = bodyText.match(/^\/reject(?:\s+([\s\S]+))?$/i);

      if (approveMatch && task.status === 'review') {
        task = await hub.reviewTask(task.id, {
          decision: 'approve',
          comment: approveMatch[1]?.trim() || 'Approved via GitHub comment',
          reviewer: `github:${c.user?.login || 'web'}`,
        });
        summary.reviewed.push({ issueNumber, taskId: task.id, decision: 'approve' });
      } else if (rejectMatch && task.status === 'review') {
        task = await hub.reviewTask(task.id, {
          decision: 'reject',
          comment: rejectMatch[1]?.trim() || 'Rejected via GitHub comment',
          reviewer: `github:${c.user?.login || 'web'}`,
        });
        summary.reviewed.push({ issueNumber, taskId: task.id, decision: 'reject' });
      } else {
        await hub.sendMessage({
          from: `github:${c.user?.login || 'web'}`,
          to: task.assigned_to || null,
          taskId: task.id,
          message: `[GH#${issueNumber}] ${bodyText}`,
        });
        summary.messages.push({ issueNumber, taskId: task.id, commentId: c.id });
      }
    }

    // 2c) 若任务已 done 且尚未关闭 Issue，则回写完成状态并关闭
    if (task.status === 'done' && entry.lastStatus !== 'done') {
      if (config.closeOnDone) {
        await gh.closeIssue(issueNumber);
        summary.closed.push({ issueNumber, taskId: task.id });
      }
    }
    entry.lastStatus = task.status;
  }

  await saveState(config.statePath, state);
  return summary;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(`Usage: node tools/agent-hub/github-bridge.mjs [options]

Options:
  --repo <owner/repo>     GitHub 仓库（或设置 GITHUB_REPO）
  --label <name>          同步的 Issue 标签（默认 agent-task）
  --interval <sec>        轮询间隔秒数（默认 30）
  --once                  仅执行一次同步后退出
  --no-close              任务 done 后不自动关闭 Issue
  --api-url <url>         GitHub API 地址（默认 https://api.github.com）
`);
    return;
  }

  const repo = String(opts.repo || process.env.GITHUB_REPO || '').trim();
  const githubToken = String(process.env.GITHUB_TOKEN || '').trim();
  if (!repo || !githubToken) {
    throw new Error('缺少 GITHUB_REPO（owner/repo）或 GITHUB_TOKEN 环境变量');
  }

  const dataDir = resolve(process.env.AGENT_HUB_DATA_DIR || 'D:/SolarAtlasLogs/univee-agent-hub');
  const tokenPath = resolve(dataDir, 'token.txt');
  const hubToken = process.env.AGENT_HUB_TOKEN || (await readFile(tokenPath, 'utf8')).trim();

  const config = {
    repo,
    githubToken,
    githubApiUrl: String(opts['api-url'] || process.env.GITHUB_API_URL || 'https://api.github.com'),
    label: String(opts.label || process.env.GITHUB_TASK_LABEL || 'agent-task'),
    hubUrl: process.env.AGENT_HUB_URL || 'http://127.0.0.1:43821',
    hubToken,
    agentId: process.env.GITHUB_BRIDGE_AGENT_ID || 'github-bridge',
    statePath: resolve(dataDir, 'github-sync-state.json'),
    closeOnDone: !opts['no-close'],
  };

  if (opts.once) {
    const result = await syncOnce(config);
    console.log(JSON.stringify({ status: 'PASS', ...result }));
    return;
  }

  const intervalMs = Math.max(5, Number(opts.interval || 30)) * 1000;
  let stopped = false;
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => { stopped = true; process.exit(0); });
  }
  while (!stopped) {
    try {
      const result = await syncOnce(config);
      console.log(JSON.stringify({ ts: new Date().toISOString(), status: 'PASS', ...result }));
    } catch (err) {
      console.error(JSON.stringify({ ts: new Date().toISOString(), status: 'ERROR', error: err.message }));
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

if (import.meta.url === `file:///${process.argv[1].replaceAll('\\', '/')}`) {
  main().catch((err) => {
    console.error(JSON.stringify({ status: 'FAIL', error: err.message }));
    process.exitCode = 1;
  });
}
