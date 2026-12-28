import { SITES } from '../light-chase.js';
import './light-chase.css';

const marks = {
  emblem: '<g stroke-width=".85">' + [0,120,240].map(angle =>
    `<path transform="rotate(${angle} 12 12)" d="M9 8 12 1l3 7-3-2Z M6 8Q5 4 9 3 M15 3q4 1 3 5"/>`
  ).join('') + '</g><circle cx="12" cy="12" r="4.5" stroke-width=".7"/><path d="m12 8 2.5 4-2.5 4-2.5-4Z" fill="var(--core-ice)" stroke="none"/>',
  sound: '<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/>',
  mute: '<path d="M3 10v4m4-6v8m5-6v4m5-6v8m4-6v4M3 3l18 18"/>',
  hide: '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="2"/>',
  atlas: '<ellipse cx="12" cy="12" rx="12" ry="4.4" transform="rotate(-36 12 12)"/><ellipse cx="12" cy="12" rx="4.4" ry="12" transform="rotate(-36 12 12)"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
  album: '<rect x="5" y="6" width="16" height="14" rx="2"/><path d="M2 16V5a2 2 0 0 1 2-2h13m-11 15 4-4 3 2 4-5 4 5"/><circle cx="10" cy="10.5" r="1"/>',
  ship: '<path d="M21 3 3 10l8 3 3 8Zm0 0L11 13M7 17l-4 4"/>',
  arrow: '<path d="M5 19 19 5M6 5h13v13"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  cross: '<path d="m6 6 12 12M18 6 6 18"/>',
  shutter: '<circle cx="12" cy="12" r="10"/>' + Array.from({length:6}, (_, i) =>
    '<path transform="rotate('+i*60+' 12 12)" d="M12 2 7.95 9.66"/>').join(''),
  focus: '<circle cx="12" cy="12" r="7.3"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="2"/>',
  drag: '<path d="M3 12h18m-4-4 4 4-4 4M7 8l-4 4 4 4M12 3v18m-3-15 3-3 3 3m-6 12 3 3 3-3"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  rings: '<circle cx="12" cy="12" r="7.2"/><path d="M5.5 12C-6 22 12 15 17 12S25 5 18 7M3 17l7-2"/>',
  eclipse: '<circle cx="12" cy="12" r="6.5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/><circle cx="16" cy="7" r="1.8" fill="currentColor"/>',
  beacon: '<g transform="rotate(28 12 12)"><path d="M12 1v22M9 5q-7 7 0 14m6-14q7 7 0 14"/><ellipse cx="12" cy="12" rx="10" ry="3.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></g>',
  lens: '<g transform="rotate(-12 12 12)"><path d="M1 12h22M2 10c6 0 4-5 10-5s4 5 10 5M2 14c6 0 4 5 10 5s4-5 10-5M9 10q3-5 6 0"/></g>',
  remnant: '<path d="M12 2l1.7 7.5L21 12l-7.3 1.9L12 22l-1.9-8L3 12l7.1-2.5L12 2Z"/><path d="M4 9a9 9 0 0 1 5-5m6 16a9 9 0 0 0 5-5M5 16l1.5 1.5m11-11L19 8"/>',
  play: '<path d="M7 4v16l13-8L7 4Z"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  restart: '<path d="M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6"/>',
};

export function icon(name) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${marks[name]}</svg>`;
}

export function createHud() {
  const root = document.createElement('section');
  root.id = 'light-chase';
  root.hidden = true;
  root.setAttribute('aria-label', '追光航线');
  root.tabIndex = -1;
  root.innerHTML = `
    <header>
      <div class="lc-brand">${icon('emblem')} ATLAS DRIFT</div>
      <div class="lc-tools">
        <button data-lc="sound" title="声音" aria-label="声音"></button>
        <button data-lc="hide" title="净景模式 (H)" aria-label="净景模式">${icon('hide')}</button>
        <button data-lc="album" title="航行相册">${icon('album')}<span>航行相册</span><b></b></button>
        <a class="lc-port" href="./explore/atlas-explore.html?system=imperial-core&amp;approach=homeport-ring" title="驾驶星舰抵达生态巨环，进入天穹俯冲">母港巨环</a>
        <a class="lc-depart" href="./explore/atlas-explore.html?roam=imp-gas" title="跃迁至奥林匹斯星环，自由驾驶或进入地表远征">深空探索</a>
        <a class="lc-gallery" href="./gallery/index.html" title="免进主引擎秒开浏览全部 3D 模型、专属天体、飞行剧照与星舰眼视光">万象展厅</a>
        <button data-lc="earth" title="从地球全景进入大气层，途中可接管飞船">地球飞行</button>
        <button data-lc="map">${icon('atlas')}<span></span></button>
      </div>
    </header>
    <div class="lc-mission">
      <div class="lc-index"><b></b><i></i><span></span></div>
      <h1></h1>
      <p><span>${icon('focus')}</span><span role="status"></span></p>
      <div class="lc-actions">
        <button data-lc="cruise" hidden></button>
        <button data-lc="guide" title="自动领航或停止 (G)"></button>
        <button data-lc="visit">进入近轨 ${icon('arrow')}</button>
      </div>
    </div>
    <div class="lc-camera">
      <button data-lc="snap" aria-label="拍摄明信片" title="拍摄明信片 (空格)">
        <svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="41" pathLength="100"/></svg>
        ${icon('shutter')}
      </button>
      <div>拍摄 <kbd>SPACE</kbd></div>
    </div>
    <footer>
      <div class="lc-hint">${icon('drag')} 拖动环绕 <i></i> 滚轮推进</div>
      <nav aria-label="追光航线的观测点">${SITES.map((s,i)=>`
        <button data-stop="${i}" aria-label="${s.name}" title="${s.name} (${i+1})">${icon(s.id)}<span>${['土星环','日全食','脉冲星','黑洞'][i]}</span><i></i></button>`).join('')}
        <button class="lc-extra" data-stop="${SITES.length}" aria-label="蟹状星云深潜" title="驾驶飞船穿行蟹状星云 (5)">${icon('remnant')}<span>星云深潜</span><i></i></button>
      </nav>
      <div class="lc-zoom">
        <button data-lc="out" title="后退 (S)" aria-label="后退">${icon('minus')}</button>
        <button data-lc="reset" title="回到初始视角 (R)" aria-label="回到初始视角"></button>
        <button data-lc="in" title="推进 (W)" aria-label="推进">${icon('plus')}</button>
      </div>
    </footer>
    <button data-lc="restore" hidden>显示界面</button>
    <dialog aria-labelledby="lc-heading">
      <div class="lc-dialog-head"><h2 id="lc-heading"></h2><button data-lc="close" title="关闭 (Esc)" aria-label="关闭">${icon('cross')}</button></div>
      <button data-lc="dive" hidden>${icon('remnant')}<span></span>${icon('arrow')}</button>
      <div class="lc-grid"></div>
      <button data-lc="codex">继续远征 · 奇观图鉴 ${icon('arrow')}</button>
      <div class="lc-review"><img alt=""><h3></h3><p></p></div>
      <div class="lc-dialog-actions">
        <button data-lc="albumBack">返回相册</button>
        <a download>保存原图</a>
        <button data-lc="next"></button>
      </div>
      <small>艺术模拟 · 空间尺度、色彩与时间经过调整</small>
    </dialog>`;
  document.body.append(root);
  return root;
}
