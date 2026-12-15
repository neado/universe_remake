/**
 * WebGL GPU 偏好持久化、硬件渲染器识别与跨设备切卡面板工具。
 * 所有提示与控制界面均在浏览器沙箱能力范围内运行，不虚构越权能力。
 */

export const GPU_PREFERENCE_STORAGE_KEY = 'atlas_gpu_power_preference';

export const GPU_POWER_OPTIONS = [
  {
    id: 'high-performance',
    label: '独显优先',
    desc: '请求独立显卡 / 高性能 GPU（推荐）',
  },
  {
    id: 'default',
    label: '系统默认',
    desc: '交由浏览器与操作系统自动调度',
  },
  {
    id: 'low-power',
    label: '核显节能',
    desc: '优先使用集成显卡，降低笔记本功耗',
  },
];

const VALID_PREFS = new Set(GPU_POWER_OPTIONS.map((item) => item.id));

/**
 * 读取本地持久化的 WebGL powerPreference 偏好。
 */
export function getStoredGpuPowerPreference() {
  try {
    const saved = window.localStorage?.getItem(GPU_PREFERENCE_STORAGE_KEY);
    if (saved && VALID_PREFS.has(saved)) return saved;
  } catch {}
  return 'high-performance';
}

/**
 * 写入 WebGL powerPreference 偏好。
 */
export function setStoredGpuPowerPreference(pref) {
  const next = VALID_PREFS.has(pref) ? pref : 'high-performance';
  try {
    window.localStorage?.setItem(GPU_PREFERENCE_STORAGE_KEY, next);
  } catch {}
  return next;
}

/**
 * 获取档位中文标签。
 */
export function getGpuPowerLabel(pref = getStoredGpuPowerPreference()) {
  const found = GPU_POWER_OPTIONS.find((item) => item.id === pref);
  return found ? found.label : '独显优先';
}

/**
 * 识别 GL_RENDERER 属于独显、核显还是软件渲染。
 */
export function classifyGpuRenderer(rendererName = '') {
  const text = String(rendererName || '').toLowerCase();
  if (!text) return 'unknown';
  if (/swiftshader|llvmpipe|softpipe|software|microsoft basic render/.test(text)) {
    return 'software';
  }
  if (/nvidia|geforce|rtx|gtx|quadro|tesla|radeon\s+rx|radeon\s+pro|intel\(r\)\s+arc|apple\s+m\d/.test(text)) {
    return 'discrete';
  }
  if (/intel|uhd\s+graphics|hd\s+graphics|iris|vega|radeon\(tm\)\s+graphics|amd\s+radeon\s+graphics|adreno|mali/.test(text)) {
    return 'integrated';
  }
  return 'unknown';
}

/**
 * 提取适合顶栏按钮显示的简短 GPU 名称。
 */
export function formatShortGpuName(rendererName = '') {
  const raw = String(rendererName || '').trim();
  if (!raw) return '未知 GPU';
  if (/swiftshader/i.test(raw)) return 'SwiftShader';
  const nvidiaMatch = raw.match(/(?:GeForce\s+)?(RTX\s+\d+\w*|GTX\s+\d+\w*|MX\d+\w*|Quadro\s+\w+)/i);
  if (nvidiaMatch) return nvidiaMatch[1].replace(/\s+/g, ' ');
  const radeonMatch = raw.match(/(Radeon\s+RX\s+\d+\w*|Radeon\s+\w+)/i);
  if (radeonMatch) return radeonMatch[1].replace(/\s+/g, ' ');
  const intelArcMatch = raw.match(/Arc\s+[A-Z]\d+\w*/i);
  if (intelArcMatch) return `Intel ${intelArcMatch[0]}`;
  const intelUhdMatch = raw.match(/(UHD\s+Graphics\s*\d*|Iris\s+Xe|Iris\s+Plus|HD\s+Graphics\s*\d*)/i);
  if (intelUhdMatch) return intelUhdMatch[1].replace(/\s+/g, ' ');
  const appleMatch = raw.match(/Apple\s+M\d+\s*(?:Pro|Max|Ultra)?/i);
  if (appleMatch) return appleMatch[0].trim();

  const angleInner = raw.match(/^ANGLE\s*\([^,]+,\s*([^,(]+)/i);
  const candidate = (angleInner ? angleInner[1] : raw).trim();
  return candidate.length > 20 ? `${candidate.slice(0, 18)}…` : candidate;
}

/**
 * 从 Three.js WebGLRenderer 或原生 WebGLContext 读取当前硬件渲染器信息。
 */
export function detectWebglGpuInfo(rendererOrGl) {
  let gl = null;
  if (rendererOrGl) {
    gl = typeof rendererOrGl.getContext === 'function' ? rendererOrGl.getContext() : rendererOrGl;
  }
  let rendererName = '';
  let vendorName = '';
  try {
    if (gl && typeof gl.getParameter === 'function') {
      const dbg = gl.getExtension?.('WEBGL_debug_renderer_info');
      rendererName = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      vendorName = dbg
        ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '')
        : String(gl.getParameter(gl.VENDOR) || '');
    }
  } catch {}

  const kind = classifyGpuRenderer(rendererName);
  return {
    rendererName: rendererName || '未检测到 WebGL 渲染器',
    vendorName: vendorName || '未知厂商',
    shortName: formatShortGpuName(rendererName),
    kind,
  };
}

/**
 * 生成跨设备通用的 Windows 10/11 切独显 PowerShell 单行命令：
 * GpuPreference=2; 数值在所有 Windows 10/11 设备上相同，脚本会自动扫描系统已注册浏览器及常见安装路径。
 */
export function buildWindowsGpuSwitchCommand() {
  return [
    "$p='HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences';",
    'if(!(Test-Path $p)){New-Item -Path $p -Force|Out-Null};',
    '$r=@("HKLM:\\SOFTWARE\\Clients\\StartMenuInternet\\*\\shell\\open\\command","HKLM:\\SOFTWARE\\WOW6432Node\\Clients\\StartMenuInternet\\*\\shell\\open\\command","HKCU:\\SOFTWARE\\Clients\\StartMenuInternet\\*\\shell\\open\\command");',
    '$c=@("$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe","${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe","$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe","${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe","$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe","$env:ProgramFiles\\Mozilla Firefox\\firefox.exe","$env:ProgramFiles\\BraveSoftware\\Brave-Browser\\Application\\brave.exe");',
    'foreach($k in $r){Get-ItemProperty $k -EA 0|ForEach-Object{if($_."(default)"-match\'"([^"]+\\.exe)"\' -or $_."(default)"-match\'([^\\s"]+\\.exe)\'){$c+=$Matches[1]}}};',
    '$c=$c|Where-Object{$_-and(Test-Path $_)}|Sort-Object -Unique;',
    'foreach($e in $c){Set-ItemProperty -Path $p -Name $e -Value "GpuPreference=2;" -Type String;Write-Host "已设为独显(2): $e"};',
    'Write-Host "请彻底退出浏览器（含托盘后台进程）后重新打开生效。"',
  ].join(' ');
}

const STYLE_ID = 'atlas-gpu-modal-style';

function ensureGpuModalStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .atlas-gpu-overlay {
      position: fixed;
      inset: 0;
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(2, 6, 14, 0.72);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .atlas-gpu-overlay[hidden] { display: none; }
    .atlas-gpu-dialog {
      width: min(520px, 100%);
      max-height: min(88vh, 720px);
      overflow-y: auto;
      padding: 18px 20px;
      border-radius: 16px;
      background: rgba(9, 14, 26, 0.94);
      border: 1px solid rgba(245, 212, 145, 0.42);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 240, 204, 0.12);
      color: #f7f2e8;
      font: 13px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }
    .atlas-gpu-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }
    .atlas-gpu-eyebrow {
      display: block;
      font-size: 10px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #f5d491;
      margin-bottom: 2px;
    }
    .atlas-gpu-title {
      margin: 0;
      font-size: 17px;
      font-weight: 700;
      color: #fffaf0;
    }
    .atlas-gpu-close {
      cursor: pointer;
      padding: 5px 11px;
      border-radius: 8px;
      border: 1px solid rgba(245, 212, 145, 0.28);
      background: rgba(18, 26, 44, 0.8);
      color: #f7f2e8;
      font: 600 12px/1.2 inherit;
    }
    .atlas-gpu-close:hover { border-color: rgba(245, 212, 145, 0.62); }
    .atlas-gpu-status {
      padding: 12px 13px;
      border-radius: 12px;
      background: rgba(14, 21, 38, 0.78);
      border: 1px solid rgba(103, 200, 245, 0.24);
      margin-bottom: 14px;
    }
    .atlas-gpu-status-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }
    .atlas-gpu-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
    }
    .atlas-gpu-badge--discrete {
      background: rgba(34, 197, 94, 0.18);
      border: 1px solid rgba(74, 222, 128, 0.5);
      color: #86efac;
    }
    .atlas-gpu-badge--integrated {
      background: rgba(245, 158, 11, 0.18);
      border: 1px solid rgba(251, 191, 36, 0.52);
      color: #fde68a;
    }
    .atlas-gpu-badge--software,
    .atlas-gpu-badge--unknown {
      background: rgba(103, 200, 245, 0.16);
      border: 1px solid rgba(103, 200, 245, 0.45);
      color: #bae6fd;
    }
    .atlas-gpu-renderer {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      word-break: break-all;
      color: #d6e4f5;
      margin: 0;
    }
    .atlas-gpu-section-title {
      margin: 0 0 8px;
      font-size: 12px;
      font-weight: 700;
      color: #f5d491;
    }
    .atlas-gpu-options {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 10px;
    }
    @media (max-width: 520px) {
      .atlas-gpu-options { grid-template-columns: 1fr; }
    }
    .atlas-gpu-opt {
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 9px 10px;
      border-radius: 10px;
      text-align: left;
      border: 1px solid rgba(245, 212, 145, 0.22);
      background: rgba(15, 22, 38, 0.72);
      color: #f7f2e8;
      font: inherit;
    }
    .atlas-gpu-opt strong { font-size: 13px; }
    .atlas-gpu-opt small { font-size: 11px; color: #b6b0a4; line-height: 1.35; }
    .atlas-gpu-opt[aria-pressed="true"] {
      border-color: rgba(245, 212, 145, 0.78);
      background: linear-gradient(135deg, rgba(245, 212, 145, 0.22), rgba(103, 200, 245, 0.16));
      box-shadow: 0 0 14px rgba(245, 212, 145, 0.18);
    }
    .atlas-gpu-reload-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 11px;
      border-radius: 10px;
      background: rgba(103, 200, 245, 0.12);
      border: 1px solid rgba(103, 200, 245, 0.36);
      margin-bottom: 14px;
      font-size: 12px;
    }
    .atlas-gpu-reload-row[hidden] { display: none; }
    .atlas-gpu-btn-primary {
      cursor: pointer;
      white-space: nowrap;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid rgba(245, 212, 145, 0.68);
      background: linear-gradient(135deg, rgba(245, 212, 145, 0.3), rgba(103, 200, 245, 0.22));
      color: #fffbf0;
      font: 600 12px/1.2 inherit;
    }
    .atlas-gpu-guide {
      padding: 12px 13px;
      border-radius: 12px;
      background: rgba(12, 18, 30, 0.72);
      border: 1px solid rgba(245, 212, 145, 0.2);
    }
    .atlas-gpu-guide p {
      margin: 0 0 8px;
      font-size: 12px;
      color: #d0cabd;
    }
    .atlas-gpu-code {
      width: 100%;
      box-sizing: border-box;
      resize: none;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid rgba(245, 212, 145, 0.22);
      background: rgba(3, 6, 12, 0.85);
      color: #bae6fd;
      font: 11px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      margin-bottom: 8px;
    }
    .atlas-gpu-guide-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .atlas-gpu-note {
      font-size: 11px;
      color: #9da8ba;
    }
  `;
  document.head.appendChild(style);
}

const KIND_LABELS = {
  discrete: '独立显卡 / 高性能 GPU',
  integrated: '集成核显（建议切独显）',
  software: '软件渲染（未启用硬件加速）',
  unknown: '已识别显卡',
};

/**
 * 为指定按钮绑定“切换显卡”状态同步与跨设备切卡弹窗。
 */
export function attachGpuSwitchControl({
  button,
  getRenderer,
  labelPrefix = '显卡',
  onOpenChange = null,
} = {}) {
  if (typeof document === 'undefined') return { refreshLabel() {}, open() {}, close() {} };
  ensureGpuModalStyles();

  let overlay = null;
  let initialPref = getStoredGpuPowerPreference();
  let selectedPref = initialPref;

  function refreshLabel() {
    const renderer = typeof getRenderer === 'function' ? getRenderer() : null;
    const info = detectWebglGpuInfo(renderer);
    const prefLabel = getGpuPowerLabel(getStoredGpuPowerPreference());
    if (button) {
      button.textContent = `${labelPrefix}·${info.shortName}`;
      button.title = `当前显卡：${info.rendererName} | WebGL 偏好：${prefLabel}（点击切换）`;
    }
    return info;
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    onOpenChange?.(false);
  }

  function ensureOverlay() {
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.className = 'atlas-gpu-overlay';
    overlay.hidden = true;
    overlay.id = 'atlas-gpu-overlay';

    const dialog = document.createElement('section');
    dialog.className = 'atlas-gpu-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'atlas-gpu-title');

    const head = document.createElement('div');
    head.className = 'atlas-gpu-head';
    const titleBox = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.className = 'atlas-gpu-eyebrow';
    eyebrow.textContent = 'WEBGL GPU & DEVICE ROUTING';
    const title = document.createElement('h2');
    title.className = 'atlas-gpu-title';
    title.id = 'atlas-gpu-title';
    title.textContent = '渲染显卡切换与跨设备指引';
    titleBox.append(eyebrow, title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'atlas-gpu-close';
    closeBtn.textContent = '关闭';
    closeBtn.addEventListener('click', close);
    head.append(titleBox, closeBtn);

    const statusBox = document.createElement('div');
    statusBox.className = 'atlas-gpu-status';
    const statusTop = document.createElement('div');
    statusTop.className = 'atlas-gpu-status-top';
    const statusLabel = document.createElement('strong');
    statusLabel.textContent = '当前实际使用的显卡 (GL_RENDERER)';
    const badge = document.createElement('span');
    badge.className = 'atlas-gpu-badge';
    statusTop.append(statusLabel, badge);
    const rendererText = document.createElement('p');
    rendererText.className = 'atlas-gpu-renderer';
    statusBox.append(statusTop, rendererText);

    const optTitle = document.createElement('p');
    optTitle.className = 'atlas-gpu-section-title';
    optTitle.textContent = '1. 网页 WebGL 显卡偏好（powerPreference）';
    const optHint = document.createElement('p');
    optHint.className = 'atlas-gpu-note';
    optHint.style.margin = '0 0 8px';
    optHint.textContent = '注：macOS 等系统可直接响应此选项；在 Windows Chrome/Edge 中 GPU 进程由系统按程序锁定，若当前仍为核显，仅切此处无法换卡，需用下方第 2 步后彻底重启浏览器。';

    const optGrid = document.createElement('div');
    optGrid.className = 'atlas-gpu-options';

    const reloadRow = document.createElement('div');
    reloadRow.className = 'atlas-gpu-reload-row';
    reloadRow.hidden = true;
    const reloadHint = document.createElement('span');
    reloadHint.textContent = '已保存新偏好，刷新页面后重建 WebGL 上下文生效。';
    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'atlas-gpu-btn-primary';
    reloadBtn.textContent = '立即刷新生效';
    reloadBtn.addEventListener('click', () => window.location.reload());
    reloadRow.append(reloadHint, reloadBtn);

    const optButtons = GPU_POWER_OPTIONS.map((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'atlas-gpu-opt';
      btn.dataset.gpuPref = opt.id;
      const strong = document.createElement('strong');
      strong.textContent = opt.label;
      const small = document.createElement('small');
      small.textContent = opt.desc;
      btn.append(strong, small);
      btn.addEventListener('click', () => {
        selectedPref = setStoredGpuPowerPreference(opt.id);
        syncModalState();
        refreshLabel();
      });
      optGrid.appendChild(btn);
      return btn;
    });

    const guideBox = document.createElement('div');
    guideBox.className = 'atlas-gpu-guide';
    const guideTitle = document.createElement('p');
    guideTitle.className = 'atlas-gpu-section-title';
    guideTitle.textContent = '2. Windows 全浏览器一键锁定独显（彻底换卡必做）';
    const guideDesc = document.createElement('p');
    guideDesc.textContent = '所有 Windows 10/11 设备上的独显注册表值均为 GpuPreference=2;，但不同浏览器有各自独立路径。下方命令会自动扫描本机已安装的 Chrome / Edge / Firefox 及其他已注册浏览器并全部锁定为独显，运行后请完全退出浏览器（含右下角托盘后台进程）再重开：';
    const cmdArea = document.createElement('textarea');
    cmdArea.className = 'atlas-gpu-code';
    cmdArea.rows = 3;
    cmdArea.readOnly = true;
    cmdArea.value = buildWindowsGpuSwitchCommand();

    const guideActions = document.createElement('div');
    guideActions.className = 'atlas-gpu-guide-actions';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'atlas-gpu-btn-primary';
    copyBtn.textContent = '复制 Windows 切独显命令';
    copyBtn.addEventListener('click', async () => {
      const cmd = cmdArea.value;
      try {
        await navigator.clipboard?.writeText(cmd);
        copyBtn.textContent = '已复制！在 PowerShell 运行后重启浏览器';
      } catch {
        cmdArea.focus();
        cmdArea.select();
        copyBtn.textContent = '已全选，请按 Ctrl+C 复制';
      }
      window.setTimeout(() => {
        copyBtn.textContent = '复制 Windows 切独显命令';
      }, 2800);
    });
    const platformNote = document.createElement('span');
    platformNote.className = 'atlas-gpu-note';
    platformNote.textContent = 'macOS 由上方“独显优先”自动触发；Linux 可用 DRI_PRIME=1 启动浏览器。';
    guideActions.append(copyBtn, platformNote);
    guideBox.append(guideTitle, guideDesc, cmdArea, guideActions);

    dialog.append(head, statusBox, optTitle, optHint, optGrid, reloadRow, guideBox);
    overlay.appendChild(dialog);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && !overlay.hidden) {
        e.stopPropagation();
        close();
      }
    });

    document.body.appendChild(overlay);

    function syncModalState() {
      const info = detectWebglGpuInfo(typeof getRenderer === 'function' ? getRenderer() : null);
      badge.className = `atlas-gpu-badge atlas-gpu-badge--${info.kind}`;
      badge.textContent = KIND_LABELS[info.kind] || KIND_LABELS.unknown;
      rendererText.textContent = info.rendererName;
      optButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.gpuPref === selectedPref));
      });
      reloadRow.hidden = selectedPref === initialPref;
    }

    overlay._syncModalState = syncModalState;
    return overlay;
  }

  function open() {
    const el = ensureOverlay();
    selectedPref = getStoredGpuPowerPreference();
    el._syncModalState();
    el.hidden = false;
    onOpenChange?.(true);
  }

  button?.addEventListener('click', () => {
    if (overlay && !overlay.hidden) close();
    else open();
  });

  refreshLabel();

  return { refreshLabel, open, close };
}
