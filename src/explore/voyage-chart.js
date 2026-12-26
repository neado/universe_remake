import { skyFamily, skyLabel } from './sky-pass.js';
import { passageProgress } from './sky-navigation.js';
import { distantEchoes, signature, playEcho } from './echo-routes.js';
import { routeBook, matchesCourse } from './route-book.js';
import { bindExpedition } from './expedition.js';
import { discoveryForDisplay } from '../expedition-ledger.js';

// The same three physical waypoints drive both the clue and its flight log.
const clues = {
  ring: '一束光被切成了数千道细线',
  polar: '高纬的暗面泛着冷光',
  terraces: '反射波沿弧形台阶依次返回',
  'wedge-terrain': '一道裂痕在远端突然收窄',
  ice: '逆光中，白色微粒正向上漂升',
  'rift-lake': '两片热源之间隔着一线冷暗带',
  lava: '暗面上有一列不规则的热脉冲',
  desert: '一道赤色阴影正在吞没地平线',
  ocean: '晨昏线旁有一片会移动的绿光',
  cloud: '闪光沿着巨大的弧线旋转',
  debris: '放射状亮纹汇向同一片阴影',
  star: '一座炽热的拱桥悬在光球边缘',
  comet: '同一个源头拖出两条不同方向的尾迹',
  pulse: '一道窄束电波反复扫过舰艏',
  lens: '同一颗背景星同时出现在两侧',
  pair: '两道光源之间有物质持续流过',
  dyson: '恒星被一组等间距的暗影遮住',
};

const shortName = name => name.split('·')[0].trim();
const $ = id => document.getElementById(id);
const put = (node, value) => { if (node.textContent !== value) node.textContent = value; };
const distance = km => km >= 10000 ? (km / 10000).toFixed(1) + ' 万 km' : km.toLocaleString() + ' km';
const steps = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);

export function bindVoyageChart({ scene, systems, launchPass, prepare, stopTour, audio }) {
  const drawer = $('starmap-drawer'), list = $('starmap-list'), toggle = $('btn-starmap');
  const tabs = [...drawer.querySelectorAll('[data-chart]')];
  const detail = $('map-detail'), go = $('plot-course'), signal = $('btn-signal');
  const speed = $('drift-speed'), course = $('drift-course');
  const instruments = $('btn-instruments');
  const trace = $('echo-trace');
  const book = routeBook(systems, passageProgress);
  const query = $('chart-query'), clear = $('chart-clear'), empty = $('chart-empty');
  const route = $('chart-route'), pin = $('route-pin'), fly = $('plot-pass');
  const stops = $('route-stops');
  const footer = drawer.querySelector('.map-course');
  let shelf = 'near';
  const banner = $('warp-banner'), title = $('warp-title'), subtitle = $('warp-sub');
  const waveform = banner.querySelector('path');
  let previousPhase = 'idle', previousLeg = '', completedPass = null;
  const follow = $('sky-follow');
  const expedition = bindExpedition({scene,book,open,stopTour,launchPass,drift,audio,
    close: () => {
      // A named expedition can replace an unidentified signal mid-flight.
      currentSignal = null;
      close();
    },
  });
  follow.onclick = () => { if (!expedition.followRoute()) open('signal'); };
  $('exp-back').onclick = () => render('near');
  let selected, selectedRow, chart, lastSystem, currentSignal, lastMask;
  const passages = () => scene.wonderMeshes.map(w => w.spec).filter(skyFamily);
  function setInstruments(full) {
    document.body.classList.toggle('voyage', !full);
    instruments.setAttribute('aria-pressed', String(full));
    put(instruments, full ? '切回简洁驾驶' : '展开全部操控');
    $('btn-grid').title = '切换网格显示 · Shift M';
  }
  try { setInstruments(localStorage.getItem('atlas.fullHelm') === '1'); } catch { setInstruments(false); }
  instruments.onclick = () => {
    const full = document.body.classList.contains('voyage');
    setInstruments(full);
    try { localStorage.setItem('atlas.fullHelm', full ? '1' : '0'); } catch {}
  };
  $('btn-grid').onclick = () => scene.cycleSpacetimeGridMode();

  function destinations(mode) {
    if (mode === 'far') {
      return [...systems.filter(s => s.id !== scene.currentSystemId).map(s => ({
        id:s.id, name:shortName(s.name), note:s.spectral, range:s.distanceLy, color:s.starColor, keywords:s.name,
        detail:s.summary, action:'星际跃迁',
      })), {id:'homeport-interior', name:'母港 · 巨环内侧', note:'帝国核心', range:'环内信标', keywords:'环世界 天穹俯冲 生态环',
        detail:'直接抵达生态巨环内壁上空，沿光廊飞向主星港。', action:'跃迁入环'}];
    }
    if (mode === 'signal') {
      const far = distantEchoes(systems,scene.currentSystemId,passageProgress);
      const sources = [...far,...passages().map(spec => ({spec}))];
      return sources.map(({spec,systemId}, i) => {
        const mask = passageProgress(spec.id);
        const code = systemId ? '深空回波 · ' + String(systems.findIndex(s => s.id === systemId)+1).padStart(2,'0')
          + String.fromCharCode(65 + systems.find(s => s.id === systemId).wonders.indexOf(spec))
          : '回波 ' + String(i + 1 - far.length).padStart(2, '0');
        return {
          id:spec.id, systemId, mask, name:mask ? spec.name : code,
          note:mask ? skyLabel(spec) : clues[skyFamily(spec)],
          range:systemId ? '系外' : mask ? steps(mask) + ' / 3' : '系内',
          detail:mask ? spec.name + ' · ' + skyLabel(spec) + '　已记录 ' + steps(mask) + ' 个航点'
            : systemId ? '信号来自另一片星域。跃迁后沿光标向前飞行，穿过第一个航点辨认来源。'
            : '跃迁至信号外围，亲自飞过首个光标，辨认信号来源。也可开启领航。',
          action:systemId ? '跨星系追踪' : mask === 7 ? '重访航线' : '追踪信号',
        };
      }).sort((a,b) => Number(a.mask === 7) - Number(b.mask === 7));
    }
    return scene.getIntraWarpTargets().map(t => {
      const spec = scene.wonderMeshes.find(w => w.spec.id === t.id)?.spec;
      return {
        id:t.id, name:t.name, note:t.kind, color:spec?.color, range:distance(t.distKm),
        detail:spec?.desc || '抵达巨环外侧，可从高空发起天穹俯冲。', action:'系内跃迁',
      };
    });
  }

  function select(item, row) {
    selectedRow?.setAttribute('aria-pressed','false');
    selectedRow = row;
    selected = item;
    row.setAttribute('aria-pressed','true');
    put(detail,item.detail);
    const entry = chart === 'signal' && !item.mask ? null : book.get(item.id);
    route.hidden = !entry;
    stops.hidden = chart!=='signal' || !entry;
    const manual = entry && chart !== 'signal';
    fly.hidden = !manual;
    if (entry) {
      const mask = passageProgress(item.id);
      put($('route-name'), entry.spec.name);
      put($('route-progress'), chart==='signal' ? entry.label + '　·　' + steps(mask) + ' / 3 航点' : entry.label);
      put(fly,'按航线穿行');
      stops.replaceChildren(...entry.stops.map((name, i) => {
        const stop = document.createElement('li');
        stop.textContent = name;
        if (mask & (1 << i)) {
          stop.className = 'visited';
          stop.setAttribute('aria-label',name + ' · 已到访');
        }
        return stop;
      }));
      pin.setAttribute('aria-pressed', String(book.has(item.id)));
      put(pin, book.has(item.id) ? '★ 已收藏' : '☆ 收藏');
    }
    if (chart === 'signal') {
      item.signature ??= signature(item.id);
      trace.querySelector('path').setAttribute('d',item.signature.path);
    }
    put(go,(manual ? '自由探索' : item.action) + '　→');
  }

  function render(mode, keepId) {
    chart = mode;
    const touring = mode === 'routes';
    drawer.classList.toggle('show-expedition',touring);
    $('expedition').hidden = $('exp-back').hidden = !touring;
    put($('map-title'), touring ? '深空远航' : '航行星图');
    if (touring) {
      expedition.show(keepId);
      ($('exp-print').hidden ? $('exp-launch') : $('exp-print')).focus({preventScroll:true});
      return;
    }
    if (mode !== 'search') { shelf = mode; query.value = ''; }
    clear.hidden = !query.value;
    tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.chart === mode)));
    const summary = mode === 'log' || mode === 'search'
      ? book.read(scene.currentSystemId, query.value.trim()) : null;
    const items = summary ? summary.rows : destinations(mode);
    if (mode === 'log') {
      // One destination per place, regardless of how the pilot discovered it.
      const seen = new Set();
      for (const saved of [...scene.archiveStore.ledger.state.discoveries].reverse()) {
        const note=discoveryForDisplay(saved);
        const id=note.context?.driftBody, entry=book.get(id);
        if (!entry || seen.has(id) || note.context.driftSystem!==entry.system.id) continue;
        seen.add(id);
        const existing=items.find(i=>i.id===id);
        if (existing) { existing.note=note.kind+' · '+note.name; existing.detail='远征记录 · '+note.name; continue; }
        items.push({id,name:entry.spec.name,note:note.kind+' · '+note.name,route:true,mask:0,
          systemId:entry.system.id===scene.currentSystemId?null:entry.system.id,
          range:entry.sector,detail:'远征记录 · '+note.name,action:'重访'});
      }
    }
    if (mode === 'search') {
      // Keep an ordinary jump for stations, the giant ring and system overviews.
      for (const range of ['near','far']) {
        for (const item of destinations(range)) {
          if (book.get(item.id)) continue;
          if (matchesCourse(query.value, [item.name,item.note,item.id,item.keywords].join(' '))) {
            items.push({...item, localJump:range === 'near'});
          }
        }
      }
    }
    selected = selectedRow = null;
    list.replaceChildren();
    trace.style.display = mode === 'signal' && items.length ? '' : 'none';
    go.disabled = !items.length;
    empty.hidden = !!items.length;
    footer.hidden = !items.length;
    const here = shortName(scene.getStatus().systemName);
    put($('map-caption'), mode === 'search' ? systems.length + ' 个星系　·　找到 ' + items.length + ' 个目的地'
      : mode === 'log' ? '远征足迹　·　' + items.length + ' 处　/　收藏 ' + summary.saved
      : mode === 'signal' ? '系外 ' + items.filter(i => i.systemId).length + '　/　系内 ' + items.filter(i => !i.systemId && !i.mask).length + ' 道未辨认回波 · 模拟'
      : mode === 'far' ? '从' + here + '出发　/　星际航线' : here + '　/　' + items.length + ' 个跃迁目标');
    if (!items.length) {
      put(empty,mode === 'search' ? '没有匹配的目的地。试试「引力弧光」「星环」或「彗星」。'
        : mode === 'log' ? '收藏一条天象航线，或飞过第一个航点，就能在这里找到它。'
        : '当前星域没有可用航线，试试星际跃迁。');
      return;
    }
    for (const item of items) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'course-row';
      row.innerHTML = '<i aria-hidden="true"></i><span><strong></strong><small></small></span><em></em>';
      if (mode === 'far') row.dataset.sysId = item.id;
      if (mode === 'signal' && !item.mask) row.classList.add('is-echo');
      if (item.systemId) row.classList.add('is-distant');
      if (item.route) {
        row.classList.add('charted');
        row.classList.toggle('pinned', !!item.pinned);
      }
      if (item.route && item.mask) {
        const marks = document.createElement('span');
        marks.className = 'route-marks';
        marks.setAttribute('aria-label', steps(item.mask) + ' / 3 航点');
        for (const bit of [1,2,4]) {
          const dot = document.createElement('b');
          dot.classList.toggle('visited', !!(bit & item.mask));
          marks.append(dot);
        }
        row.querySelector('em').append(marks);
      }
      if (Number.isInteger(item.color)) row.style.setProperty('--orb','#'+item.color.toString(16).padStart(6,'0'));
      put(row.querySelector('strong'),item.name);
      put(row.querySelector('small'),item.note);
      row.querySelector('em').prepend(item.range);
      row.setAttribute('aria-pressed','false');
      row.onclick = () => {
        select(item,row);
        if (item.signature) playEcho(audio,item.signature);
      };
      list.append(row);
      if (!selected || item.id === (keepId ?? (mode === 'near' && scene.lockedWonderId))) select(item,row);
    }
    list.scrollTop = 0;
    selectedRow?.scrollIntoView({block:'nearest'});
  }

  pin.onclick = () => {
    if (!selected || route.hidden) return;
    const saved = book.toggle(selected.id);
    if (chart === 'log' || chart === 'search') {
      render(chart,selected.id);
      if (route.hidden || footer.hidden) tabs.find(t => t.dataset.chart === shelf)?.focus();
    } else select(selected,selectedRow);
    if (!saved) put($('map-caption'),'浏览器无法保存收藏，本次航行内有效。');
  };
  query.oninput = () => render(query.value.trim() ? 'search' : shelf);
  clear.onclick = () => { render(shelf); query.focus(); };
  query.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Escape' && query.value) {
      e.preventDefault();
      render(shelf);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      selectedRow?.focus();
    }
  };

  function close() {
    drawer.close();
    drawer.hidden = true;
    toggle.setAttribute('aria-expanded','false');
  }
  function open(mode, preferred) {
    const st = scene.getStatus();
    if (st.openingActive || st.homeportArrival || st.activeDiveActive || st.ringRailTour?.active ||
        st.intraWarp || st.warpState !== 'idle' || st.cameraMode === 'scenic' ||
        document.body.classList.contains('hud-hidden')) return;
    prepare();
    drawer.hidden = false;
    drawer.showModal();
    toggle.setAttribute('aria-expanded','true');
    const restore = !mode && chart && chart !== 'routes' && chart !== 'signal' && st.cameraMode !== 'galaxy';
    render(mode || (restore ? chart : st.cameraMode === 'galaxy' ? 'far' : 'near'), restore ? selected?.id : preferred);
  }
  tabs.forEach(t => { t.onclick = () => render(t.dataset.chart); });
  toggle.onclick = () => open();
  signal.onclick = () => open('signal');
  $('btn-close-map').onclick = close;
  drawer.oncancel = e => { e.preventDefault(); close(); };
  drawer.addEventListener('click', e => {
    if (e.target === drawer && !drawer.matches(':hover')) close();
  });
  function drift(id) {
    const entry=book.get(id);
    const st=scene.getStatus();
    if (!entry || st.shuttleActive || st.homeportArrival || st.intraWarp || st.warpState!=='idle') return false;
    stopTour();
    const ok=entry.system.id===scene.currentSystemId
      ? scene.warpToWonder(id,{free:true})
      : scene.startWarp(entry.system.id,id,0,{free:true});
    if (!ok) return false;
    currentSignal=chart=null;
    if (drawer.open) close();
    return true;
  }
  function depart(asPass) {
    if (!selected) return;
    const { id, mask } = selected;
    if (!asPass && chart!=='signal' && book.get(id)) {
      if (!drift(id)) put(detail,'请先离港或结束当前航行。');
      return;
    }
    const st = scene.getStatus();
    if (st.shuttleActive || st.homeportArrival || st.intraWarp || st.warpState !== 'idle') {
      put(detail, st.shuttleActive ? '先回收登陆艇，再启动跃迁。' : '请等当前航行结束。');
      return;
    }
    stopTour();
    const ok = selected.systemId ? scene.startWarp(selected.systemId,id)
      : asPass || selected.route || chart === 'signal' ? launchPass(id)
      : chart === 'near' || selected.localJump ? scene.warpToWonder(id)
      : id === 'homeport-interior' ? scene.warpToHomeportInterior() : scene.startWarp(id);
    if (!ok) {
      put(detail,'暂时无法抵达，请返回星舰重新选择目标。');
      return;
    }
    currentSignal = chart === 'signal' && !mask ? selected : null;
    chart = null;
    if (currentSignal) waveform.setAttribute('d',currentSignal.signature.path);
    close();
  }
  go.onclick = () => depart(false);
  fly.onclick = () => depart(true);

  function transit(st) {
    const local = st.intraWarp;
    const phase = local ? 'local' : st.warpState;
    const p = local?.progress ?? st.warpProgress;
    const leg = local ? p < .23 ? '锁定航向' : p < .77 ? '系内跃迁' : '减速接近'
      : phase === 'aligning' ? '同步航向' : phase === 'charging' ? '引擎充能'
      : phase === 'streaking' ? p < .52 ? '星际跃迁' : '接近出口'
      : phase === 'exit' ? '脱离曲速' : '';
    if (phase !== previousPhase) {
      previousPhase = phase;
      if (phase === 'charging') audio.warp();
      if (phase === 'local') audio.intraWarp();
      if (phase === 'exit') audio.tone(124,1.65,'sine',.09,34);
    }
    if (leg !== previousLeg) {
      previousLeg = leg;
      if (leg === '减速接近') audio.tone(320,.72,'sine',.05,92);
      if (currentSignal && (leg === '接近出口' || leg === '减速接近')) playEcho(audio,currentSignal.signature);
    }
    // Give the lensing ripple and the final view the entire frame.
    const hidden = !leg || phase === 'exit' || Boolean(local && p > .94);
    if (banner.hidden !== hidden) banner.hidden = hidden;
    if (banner.hidden) return;
    const progress = local ? p : phase === 'aligning' ? 0 : phase === 'charging' ? .22*p : .22+.78*p;
    banner.style.setProperty('--advance',progress);
    banner.classList.toggle('listening',Boolean(currentSignal));
    put(title,leg);
    const dest = currentSignal?.name || local?.targetName ||
      shortName(systems.find(s => s.id === scene.warpTargetId)?.name ?? '母港巨环');
    put(subtitle,dest);
  }

  function sync(st) {
    const pass = st.skyPass;
    const hasNext = expedition.sync(st, Boolean(currentSignal && !pass?.mask));
    // Offer a new bearing without leaving the player's current view.
    if (hasNext) {
      completedPass = scene.skyPass;
    } else if (pass?.done && completedPass !== scene.skyPass) {
      completedPass = scene.skyPass;
      const next = distantEchoes(systems,st.systemId,passageProgress)[0];
      follow.hidden = !next;
      if (next) {
        put(follow,'新回波　' + clues[next.kind] + '　→');
        playEcho(audio,signature(next.spec.id));
      }
    } else if (!pass?.done && completedPass) {
      completedPass = null;
      follow.hidden = true;
    }
    if (lastSystem !== st.systemId || lastMask !== pass?.mask) {
      if (lastSystem && lastSystem !== st.systemId) {
        if (drawer.open) close();
        chart = null;
      }
      lastSystem = st.systemId;
      lastMask = pass?.mask;
      const routes = passages();
      signal.hidden = routes.length === 0 && systems.length < 2;
      const unknown = systems.some(s => s.wonders.some(w => skyFamily(w) && !passageProgress(w.id)));
      put(signal.querySelector('span'), unknown ? '未知信号' : '天象航线');
    }
    if (currentSignal && st.warpState === 'idle' && st.intraWarp?.targetId !== currentSignal.id) {
      if (pass?.id !== currentSignal.id) currentSignal = null;
      else if (pass.mask) {
        playEcho(audio,currentSignal.signature,true);
        currentSignal = null;
      }
    }
    if (currentSignal && pass?.id === currentSignal.id) {
      const range = pass.distance / (scene.skyPass.radius * 10);
      if (range < .7 && !currentSignal.near) {
        currentSignal.near = true;
        audio.tone(currentSignal.signature.tone,.55,'sine',.025);
      }
    }
    const concealed = Boolean(currentSignal);
    transit(st);
    document.body.classList.toggle('unidentified',concealed);
    document.body.classList.toggle('in-passage',Boolean(pass));
    document.body.classList.toggle('in-transit',Boolean(st.intraWarp));
    document.body.classList.toggle('distant-signal',Boolean(currentSignal?.systemId));
    const name = pass && scene.skyPass?.item.spec.name;
    put(speed, Math.round(10 * st.speed).toLocaleString() + ' km/s');
    put(course, concealed ? currentSignal.name : pass ? name + ' · ' + pass.title
      : st.freeDrift ? st.freeDrift.name
      : st.flightTelemetry?.autopilotActive ? '飞近 · ' + st.flightTelemetry.autopilotTargetName
      : st.cameraMode === 'system' ? '恒星系全景' : st.cameraMode === 'galaxy' ? '银河系总览'
      : st.dockedAtPort ? '已对接' : book.get(scene.lockedWonderId)?.spec.name || '自由飞行');
    return concealed;
  }
  return { open, close, sync, drift };
}
