/**
 * P0 全项目三端辅助按钮逐项自动化审计脚本（纯 Node 只读扫描，零 GPU 依赖）
 * 覆盖：index.html（主图谱）、explore.html（独立探索版）、combat.html（独立玩法版）
 * 核查内容：
 *  1. 每个 <button> 的 id / data-* / 文本与 JS 绑定覆盖率（查出死按钮）；
 *  2. 缺少 type="button" 或纯符号按钮缺少 aria-label 的可访问性缺口；
 *  3. 输出 JSON 与可读 Markdown 报告至 D:\SolarAtlasLogs\button-audit-20261214\。
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const OUT_DIR = 'D:\\SolarAtlasLogs\\button-audit-20261214';
mkdirSync(OUT_DIR, { recursive: true });

function walkJs(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkJs(full, acc);
    else if (/\.(m?js)$/.test(name) && !name.endsWith('.probe.mjs')) acc.push(full);
  }
  return acc;
}

function extractButtons(htmlPath) {
  const html = readFileSync(resolve(ROOT, htmlPath), 'utf8');
  const lines = html.split(/\r?\n/);
  const buttons = [];
  const regex = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
  let match;
  while ((match = regex.exec(html))) {
    const attrsRaw = match[1];
    const innerRaw = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const before = html.slice(0, match.index);
    const line = before.split(/\r?\n/).length;

    const getAttr = (attr) => {
      const m = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrsRaw);
      return m ? (m[1] ?? m[2] ?? '') : null;
    };
    const dataAttrs = {};
    const dataRe = /\b(data-[a-z0-9-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    let dm;
    while ((dm = dataRe.exec(attrsRaw))) {
      dataAttrs[dm[1]] = dm[2] ?? dm[3] ?? '';
    }
    buttons.push({
      htmlPath,
      line,
      id: getAttr('id'),
      type: getAttr('type'),
      ariaLabel: getAttr('aria-label'),
      title: getAttr('title'),
      className: getAttr('class'),
      dataAttrs,
      text: innerRaw,
    });
  }
  return { buttons, totalLines: lines.length };
}

function auditTarget({ name, htmlPath, jsRoots }) {
  const { buttons } = extractButtons(htmlPath);
  const jsFiles = [];
  for (const r of jsRoots) {
    const abs = resolve(ROOT, r);
    const st = statSync(abs);
    if (st.isDirectory()) walkJs(abs, jsFiles);
    else jsFiles.push(abs);
  }
  const corpus = jsFiles.map((f) => ({ file: f.replace(ROOT + '\\', ''), content: readFileSync(f, 'utf8') }));
  const fullText = corpus.map((c) => c.content).join('\n');

  const items = buttons.map((btn) => {
    const evidence = [];
    if (btn.type === 'reset' || btn.type === 'submit') {
      evidence.push(`native-form:${btn.type}`);
    }
    if (btn.id) {
      if (fullText.includes(`'${btn.id}'`) || fullText.includes(`"${btn.id}"`) || fullText.includes(`#${btn.id}`)) {
        evidence.push(`id:${btn.id}`);
      } else if (btn.id.startsWith('session-')) {
        const suffix = btn.id.slice('session-'.length);
        if (fullText.includes(`'session-'`) && (fullText.includes(`'${suffix}'`) || fullText.includes(`"${suffix}"`))) {
          evidence.push(`dynamic-id:session-${suffix}`);
        }
      }
    }
    for (const [dk, dv] of Object.entries(btn.dataAttrs)) {
      const camel = dk.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const hasAttrHook = fullText.includes(dk) || fullText.includes(`dataset.${camel}`);
      const hasDelegatedAttr = fullText.includes(`[${dk}]`) || fullText.includes(`dataset.${camel}`);
      const hasValHook = dv && (fullText.includes(`'${dv}'`) || fullText.includes(`"${dv}"`) || fullText.includes(`case '${dv}'`));
      if (hasAttrHook && (hasValHook || hasDelegatedAttr || !dv)) {
        evidence.push(`${dk}=${dv}`);
      }
    }
    if (evidence.length === 0 && btn.className) {
      for (const cls of btn.className.split(/\s+/).filter(Boolean)) {
        if (fullText.includes(`.${cls}`)) evidence.push(`class:.${cls}`);
      }
    }
    const issues = [];
    if (evidence.length === 0) issues.push('NO_JS_BINDING_FOUND');
    if (!btn.type) issues.push('MISSING_TYPE_BUTTON');
    const isIconOnly = !btn.text || /^[^\p{L}\p{N}]+$/u.test(btn.text);
    if (isIconOnly && !btn.ariaLabel && !btn.title) {
      issues.push('ICON_OR_EMPTY_WITHOUT_ARIA_LABEL');
    }
    return {
      ...btn,
      bound: evidence.length > 0,
      evidence,
      issues,
    };
  });

  const unbound = items.filter((i) => !i.bound);
  const missingType = items.filter((i) => i.issues.includes('MISSING_TYPE_BUTTON'));
  const missingAria = items.filter((i) => i.issues.includes('ICON_OR_EMPTY_WITHOUT_ARIA_LABEL'));
  return {
    name,
    htmlPath,
    totalButtons: items.length,
    boundCount: items.length - unbound.length,
    unboundCount: unbound.length,
    missingTypeCount: missingType.length,
    missingAriaCount: missingAria.length,
    unbound,
    missingType: missingType.map((x) => ({ line: x.line, id: x.id, text: x.text })),
    missingAria: missingAria.map((x) => ({ line: x.line, id: x.id, text: x.text })),
    items,
  };
}

const targets = [
  { name: '主图谱 (index.html)', htmlPath: 'index.html', jsRoots: ['src/main.js', 'src/ui', 'src/utils'] },
  { name: '独立探索版 (explore.html)', htmlPath: 'explore.html', jsRoots: ['src/explore'] },
  { name: '独立战斗版 (combat.html)', htmlPath: 'combat.html', jsRoots: ['src/combat'] },
];

const results = targets.map(auditTarget);
const summary = {
  auditedAt: new Date().toISOString(),
  totalButtons: results.reduce((s, r) => s + r.totalButtons, 0),
  totalBound: results.reduce((s, r) => s + r.boundCount, 0),
  totalUnbound: results.reduce((s, r) => s + r.unboundCount, 0),
  totalMissingType: results.reduce((s, r) => s + r.missingTypeCount, 0),
  totalMissingAria: results.reduce((s, r) => s + r.missingAriaCount, 0),
  targets: results.map(({ items, ...rest }) => rest),
};

writeFileSync(join(OUT_DIR, 'report.json'), JSON.stringify({ summary, results }, null, 2), 'utf8');

const md = [
  '# ATLAS DRIFT 全项目三端辅助按钮自动化审计报告',
  '',
  `- 审计时间：${summary.auditedAt}`,
  `- 总按钮数：**${summary.totalButtons}** · 已绑定：**${summary.totalBound}** · 疑似未绑定：**${summary.totalUnbound}** · 缺 \`type="button"\`：**${summary.totalMissingType}** · 短文本/图标缺 \`aria-label\`：**${summary.totalMissingAria}**`,
  '',
  '| 入口 | 按钮总数 | 已绑定 | 疑似未绑定 | 缺 `type` | 缺 `aria-label` |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...results.map((r) => `| ${r.name} | ${r.totalButtons} | ${r.boundCount} | ${r.unboundCount} | ${r.missingTypeCount} | ${r.missingAriaCount} |`),
  '',
];

for (const r of results) {
  md.push(`## ${r.name}`);
  if (r.unbound.length) {
    md.push('### 疑似未绑定按钮');
    for (const b of r.unbound) {
      md.push(`- \`${r.htmlPath}:${b.line}\` id=\`${b.id || '-'}\` data=\`${JSON.stringify(b.dataAttrs)}\` text=\`${b.text}\``);
    }
  } else {
    md.push('- 全部静态 `<button>` 均命中 JS 事件或委托绑定。');
  }
  if (r.missingType.length) {
    md.push(`- 缺少 \`type="button"\`（${r.missingType.length} 处）：` + r.missingType.slice(0, 12).map((x) => `L${x.line}(${x.id || x.text})`).join('、'));
  }
  if (r.missingAria.length) {
    md.push(`- 短文本/图标缺 \`aria-label\`（${r.missingAria.length} 处）：` + r.missingAria.slice(0, 12).map((x) => `L${x.line}(${x.id || x.text})`).join('、'));
  }
  md.push('');
}

writeFileSync(join(OUT_DIR, 'BUTTON_AUDIT_REPORT.md'), md.join('\n'), 'utf8');
console.log(JSON.stringify(summary, null, 2));
