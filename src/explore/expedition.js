import { expeditions, expeditionLog } from './expedition-log.js';
import { passageProgress } from './sky-navigation.js';
import { recordFrame, rewindFilm, savePrint } from './expedition-print.js';
import blackHole from '../../assets/expeditions/bh-core.webp';
import pulsar from '../../assets/expeditions/vela-ns.webp';
import binary from '../../assets/expeditions/bin-stars.webp';
import rings from '../../assets/expeditions/imp-gas.webp';
import giant from '../../assets/expeditions/imp-icegiant.webp';
import sea from '../../assets/expeditions/kep-22b.webp';
import star from '../../assets/expeditions/bet-star.webp';
import dyson from '../../assets/expeditions/dys-ring.webp';
import comet from '../../assets/expeditions/car-comet.webp';

const plates = {
  'bh-core':blackHole, 'vela-ns':pulsar, 'bin-stars':binary,
  'imp-gas':rings, 'imp-icegiant':giant, 'kep-22b':sea,
  'bet-star':star, 'dys-ring':dyson, 'car-comet':comet,
};
const $ = id => document.getElementById(id);
const numbered = n => String(n+1).padStart(2,'0');
const put = (node, value) => { if (node.textContent !== value) node.textContent = value; };

export function bindExpedition({ scene, book, open, close, stopTour, launchPass, drift, audio }) {
  const log = expeditionLog(passageProgress);
  const panel = $('expedition'), nav = $('exp-series'), rail = $('exp-legs');
  const hero = panel.querySelector('img'), launch = $('exp-launch'), home = $('exp-home');
  const print = $('exp-print'), solo = $('exp-solo');
  const status = $('exp-status'), entry = $('btn-expedition');
  const entryLabel = entry.querySelector('span');
  const title = $('flight-title'), follow = $('sky-follow'), guide = $('sky-guide');
  let route, flight, pending, preview;
  const target = (r,i) => book.get(r.legs[i][0]);
  const atHelm = () => flight && flight.pass === scene.skyPass && !flight.pass.free;
  const onboard = () => atHelm() && route === flight.route && !flight.pass.done;

  for (const [i,r] of expeditions.entries()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.innerHTML = '<small></small><span></span>';
    put(btn.firstChild,numbered(i));
    put(btn.lastChild,r.title);
    btn.onclick = () => select(r);
    nav.append(btn);
  }

  function showPlate(i) {
    preview = i;
    const [id,description] = route.legs[i];
    const leg = book.get(id);
    hero.src = plates[id];
    const stage = log.read(route)?.step ?? 0;
    solo.hidden = stage === i;
    put(solo,stage === route.legs.length ? '单飞此站' : '单独飞往此站');
    for (const [n,btn] of [...rail.children].entries()) {
      btn.setAttribute('aria-pressed',String(n === i));
    }
    put($('exp-kicker'), '第 ' + numbered(i) + ' 站　 /　' + leg.spec.name);
    put($('exp-title'),leg.label);
    put($('exp-intro'),description);
  }

  function select(r, keepPreview = false) {
    route = r;
    const record = log.read(r), step = record?.step ?? 0;
    const complete = step === r.legs.length;
    const current = complete ? 0 : step;
    for (const [i,btn] of [...nav.children].entries()) {
      btn.setAttribute('aria-pressed',String(expeditions[i] === r));
      btn.classList.toggle('finished',log.read(expeditions[i])?.step === expeditions[i].legs.length);
    }
    if (!keepPreview) {
      rail.replaceChildren(...r.legs.map(([id],i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.innerHTML = '<img alt=""><span><small></small><strong></strong></span>';
        btn.querySelector('img').src = plates[id];
        put(btn.querySelector('strong'),book.get(id).label);
        btn.onclick = () => showPlate(i);
        return btn;
      }));
    }
    for (const [i,btn] of [...rail.children].entries()) {
      put(btn.querySelector('small'), numbered(i) + '　' + (i < step ? '已飞完' : i === step ? (record ? '继续' : '起点') : '预览'));
    }
    showPlate(keepPreview ? preview : complete ? step-1 : current);
    const upcoming = target(r,current);
    const action = onboard() ? '回到驾驶' : record ? '继续远航' : '启航';
    put(launch,complete ? '重飞全程' : action + '　·　' + upcoming.label + '　→');
    print.hidden = home.hidden = !complete;
    const seen = record?.seen === 3 ? 2 : record?.seen === 1 ? 1 : 0;
    put($('exp-count'),r.title + '　 /　' + (complete ? '全程完成' : '航点') + '　' + (3*step+seen) + ' / ' + 3*r.legs.length);
    put(status,!log.persistent ? '浏览器存储不可用，进度仅本次有效。'
      : complete ? '九个航点已集齐。重飞全程会更新这条航线的纪念照。'
      : seen ? '已记录到「' + upcoming.stops[seen-1] + '」　·　下一航点 ' + upcoming.stops[seen]
      : '每站 3 个航点　·　可手动驾驶或领航　·　自动保存进度');
  }
  function show(preferred) {
    select(expeditions.find(r => r.id === preferred) ?? flight?.route ?? log.recent ?? expeditions[0]);
  }

  function canDepart() {
    const st = scene.getStatus();
    if (st.shuttleActive || st.carrierAtBerth || st.homeportArrival || st.intraWarp || st.warpState !== 'idle') {
      put(status,st.shuttleActive ? '请先回收登陆艇。' : '请先返回星舰，结束当前航行。');
      return false;
    }
    stopTour();
    return true;
  }
  function depart(r,soloIndex) {
    if (!canDepart()) return;
    const record = log.read(r);
    const step = soloIndex ?? (record && record.step < r.legs.length ? record.step : 0);
    const seen = soloIndex == null && record?.step === step ? record.seen : 0;
    const { system, spec } = target(r,step);
    const ok = system.id === scene.currentSystemId ? launchPass(spec.id,seen)
      : scene.startWarp(system.id,spec.id,seen);
    if (!ok) {
      if (panel.hidden) open('routes');
      put(status,'跃迁暂不可用，请先离开泊位。');
      return;
    }
    // Bind to the actual incoming pass, not every visit to the same body.
    flight = null;
    pending = null;
    if (soloIndex == null) {
      pending = {route:r,step,id:spec.id};
      if (step === 0 && !seen) rewindFilm(r);
      log.depart(r,step);
    }
    close();
  }

  launch.onclick = () => {
    if (onboard()) {
      scene.setCameraMode('chase');
      close();
    } else depart(route);
  };
  solo.onclick = () => depart(route,preview);
  $('exp-drift').onclick = () => {
    if (!canDepart()) return;
    if (!drift(route.legs[preview][0])) put(status,'请先离开泊位，再启动跃迁。');
  };
  print.onclick = async () => {
    const r = route;
    print.disabled = true;
    try {
      const count = await savePrint(r,book);
      if (r === route) put(status,'已生成远航纪念照　·　留存实飞画面 ' + count + ' / 9');
    } catch {
      if (r === route) put(status,'纪念照生成失败，请重试。');
    } finally { print.disabled = false; }
  };
  home.onclick = () => {
    if (!canDepart()) return;
    if (scene.warpToHomeportInterior()) close();
    else put(status,'请先离开泊位。');
  };
  entry.onclick = () => {
    if (scene.skyPass && ['system','galaxy'].includes(scene.cameraMode)) scene.setCameraMode('chase');
    else open('routes');
  };
  function followRoute() {
    if (!atHelm() || !flight.pass.done) return false;
    if (flight.step + 1 === flight.route.legs.length) open('routes');
    else depart(flight.route);
    return true;
  }
  function sync(st,hiddenName) {
    const pass = st.skyPass;
    if (pending && !st.intraWarp && st.warpState === 'idle') {
      if (pass?.id === pending.id) flight = {...pending,pass:scene.skyPass};
      pending = null;
    }
    if (flight && !atHelm()) flight = null;
    const map = !!(pass || st.freeDrift) && ['system','galaxy'].includes(st.cameraMode);
    document.body.classList.toggle('pass-overview',map);
    const last = log.recent;
    const resume = last && log.read(last).step < last.legs.length;
    put(entryLabel,map ? '返回驾驶' : resume ? '继续远航' : '深空远航');
    const hideTitle = !pass || hiddenName;
    if (title.hidden !== hideTitle) title.hidden = hideTitle;
    // Standalone replay would silently detach a completed leg from the
    // expedition. Keep the next stop here and offer revisits in the chart.
    const hideReplay = Boolean(flight && pass?.done);
    if (guide.hidden !== hideReplay) guide.hidden = hideReplay;
    if (!pass) return false;
    if (flight && log.sample(flight.route,flight.step,pass)) {
      const frameIndex = 3*flight.step + (pass.seen === 1 ? 0 : pass.seen === 3 ? 1 : 2);
      recordFrame(flight.route,frameIndex,$('explore-canvas'));
      if (pass.done) {
        audio.tone(392,.85,'sine',.035,587);
        audio.tone(784,1.4,'sine',.02,880);
      }
      if (!panel.hidden && route === flight.route) select(route,true);
    }
    const name = flight ? flight.route.title + '　/　第 ' + numbered(flight.step) + ' 站'
      : book.get(pass.id)?.spec.name;
    put(title.firstChild,name || '天象穿行');
    put(title.lastChild,pass.title);
    if (!flight || !pass.done) return false;
    const next = flight.step + 1;
    follow.hidden = false;
    put(follow, next < flight.route.legs.length ? '下一站　' + target(flight.route,next).label + '　→'
      : '远航完成　·　查看航迹　→');
    return true;
  }
  return {show,sync,followRoute};
}
