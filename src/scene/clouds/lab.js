import { cloudLayers, flightCloudMix, setCloudLayers } from './index.js';
import { FLIGHT_SCENES } from '../../data/flight-scenes.js';

const names = { low:'层积云', middle:'中层云', cirrus:'卷云', storm:'积雨云' };
const routes = ['entry','orbital','stratosphere','cirrus','overcloud','clouds6km','clouds','valley'];

// The inspector changes the actual flight uniforms, without restarting
// the weather clock or rebuilding materials when a control moves.
export function installCloudLab(redraw, launch, startId, getDome) {
  document.getElementById('cloud-lab')?.remove();
  const panel = document.createElement('details');
  panel.id = 'cloud-lab';
  panel.open = true;
  panel.innerHTML = `
    <style>
      #cloud-lab{position:fixed;z-index:100;left:max(12px,env(safe-area-inset-left));top:max(72px,env(safe-area-inset-top));width:min(302px,calc(100vw - 24px));max-height:calc(100dvh - 102px);overflow:auto;overscroll-behavior:contain;box-sizing:border-box;
        font:14px/1.5 system-ui,sans-serif;color:#f1fbff;background:#081c2ce8;border:1px solid #a2dbfa48;border-radius:18px;padding:0 14px;box-shadow:0 10px 32px #03101f26;pointer-events:auto}
      #cloud-lab summary{cursor:pointer;line-height:46px;font-weight:650;font-size:16px}
      #cloud-lab small{float:right;font-size:11px;letter-spacing:2px;color:#96e4de}
      #cloud-lab section{display:grid;grid-template-columns:48px 1fr 40px 48px;align-items:center;gap:7px;min-height:46px}
      #cloud-lab output{font-size:12px;text-align:right;font-variant-numeric:tabular-nums}
      #cloud-lab input{width:100%;min-width:0;height:38px;accent-color:#76e7dc;cursor:pointer;margin:0}
      #cloud-lab :is(button,select){appearance:auto;border:1px solid #b1dafa44;background:#173446;color:inherit;border-radius:10px;cursor:pointer;font:inherit;height:38px;padding:0 6px}
      #cloud-lab button[aria-pressed=true]{background:#9af2e2;color:#06202d}
      #cloud-lab select{width:100%;margin:0 0 8px}
      #cloud-lab footer{display:flex;position:static;gap:8px;margin-top:8px}
      #cloud-lab footer button{flex:1}
      #cloud-lab p{font-size:12px;color:#b6ccd8;margin:10px 0 14px}
    </style>
    <summary>云层组件库 <small aria-live="polite">地球模拟</small></summary>
    <select aria-label="切换飞行起点"><option value="">选择观测视角</option>
      ${routes.map(id=>`<option value="${id}">${FLIGHT_SCENES.find(scene=>scene.id===id).label}</option>`).join('')}
    </select>
    ${cloudLayers.map(id=>`<section>
      <label for="mix-${id}">${names[id]}</label>
      <input id="mix-${id}" type="range" min="0" max="100" step="1">
      <output for="mix-${id}"></output>
      <button type="button" aria-label="单看${names[id]}">单看</button>
    </section>`).join('')}
    <footer><button type="button">无云</button><button type="button">全部恢复</button><button type="button">退出</button></footer>
    <p>轨道显示低云与卷云。下降到 88 km 以下，局部云体逐渐显现。积雨云只在风暴区形成。</p>`;
  const select = panel.querySelector('select');
  if (routes.includes(startId)) select.value = startId;
  select.onchange = () => {
    if (!select.value) return;
    const target=FLIGHT_SCENES.find(scene=>scene.id===select.value);
    select.blur();
    launch(target);
    if (new URLSearchParams(location.search).get('cloudLab')==='1') {
      history.replaceState(history.state,'','#fly='+target.id);
    }
  };
  const rows = [...panel.querySelectorAll('section')];
  function apply(weights) {
    setCloudLayers(flightCloudMix, weights);
    const values = flightCloudMix.toArray();
    rows.forEach((row,i) => {
      const n = Math.round(values[i]*100);
      row.querySelector('input').value = n;
      row.querySelector('output').value = n+'%';
      row.querySelector('button').setAttribute('aria-pressed',
        String(values.every((value,j)=>value===(i===j ? 1 : 0))));
    });
    redraw();
  }
  const all = n => Object.fromEntries(cloudLayers.map(key=>[key,n]));
  rows.forEach((row,i) => {
    const key = cloudLayers[i];
    row.querySelector('input').oninput = e => apply({[key]:e.target.valueAsNumber/100});
    row.querySelector('button').onclick = () => apply({...all(0),[key]:1});
  });
  const [off,restore,close] = panel.querySelectorAll('footer button');
  off.onclick = () => apply(all(0));
  restore.onclick = () => apply(all(1));
  close.onclick = () => {
    apply(all(1));
    panel.remove();
    const url=new URL(location.href);
    if(url.searchParams.has('cloudLab')) {
      url.searchParams.delete('cloudLab');
      history.replaceState(history.state,'',url);
    }
  };
  for (const event of ['pointerdown','wheel','keydown']) panel.addEventListener(event,e=>e.stopPropagation());
  document.body.append(panel);
  const status=panel.querySelector('small');
  const timer=setInterval(()=>{
    if(!panel.isConnected) return clearInterval(timer);
    const dome=getDome();
    const next=!dome?.material.uniforms.cloudMix ? '地球模拟' :
      dome.material.uniforms.h.value>=88000 ? '轨道云图' :
      dome.userData.fullReady ? '体积云模拟' : '近云载入中';
    if(status.textContent!==next)status.textContent=next;
  },500);
  apply({});
}
