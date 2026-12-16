// Only shown after the actual fixed Solar System giant has become the
// primary near-orbit mesh. These are observation prompts, not extra bands.
const guides = Object.freeze({
  saturn: Object.freeze({
    name: '土星', model: '环面与云顶示意',
    detail: '用第一视角与追尾对照环面，沿径向找深色间隙，再找行星投在环上的阴影。环的半径和层次参考卡西尼；亮度和云纹是示意，不是实测光学厚度。',
    source: 'https://science.nasa.gov/photojournal/a-full-sweep-of-saturns-rings/',
    credit: 'NASA / 卡西尼环面观测',
  }),
  uranus: Object.freeze({
    name: '天王星', model: '极区雾霾与暗环示意',
    detail: '用第一视角找淡青云带，再换角度看灰暗细环。北极较亮的是大气雾霾，不是固体冰帽。形态参考哈勃和韦布观测，朝向与季节为示意。',
    source: 'https://science.nasa.gov/missions/webb/nasas-webb-scores-another-ringed-world-with-new-image-of-uranus/',
    credit: 'NASA / 韦布天王星观测',
  }),
  neptune: Object.freeze({
    name: '海王星', model: '可见光云层示意',
    detail: '沿云带寻找比邻近云层更暗的风暴和周围亮云。可见光比天王星略蓝，不是旧增艳照片中的深钴蓝。暗斑和亮云参考旅行者与哈勃，不是当前气象。',
    source: 'https://doi.org/10.1093/mnras/stad3761',
    credit: 'MNRAS / 冰巨星颜色研究',
  }),
});

const mounted = new WeakMap();

export function giantObservationId(primary, target, systemId) {
  const body = target?.body ?? target;
  const id = body?.id;
  if (!id || !Object.hasOwn(guides, id) || primary?.name !== 'grand-orbit-primary:' + id
      || (target.id != null && target.id !== id)
      || target.isMoon || target.isStar || target.procedural
      || body.isMoon || body.isStar || body.procedural
      || (target.systemId != null && target.systemId !== 'sol')
      || (body.systemId != null && body.systemId !== 'sol')
      || (systemId != null && systemId !== 'sol')) return null;
  const realKind = id === 'saturn' ? 'gas-giant' : 'ice-giant';
  return body.kind === realKind ? id : null;
}

export function syncGiantObservation(app, primary, target, systemId) {
  const id = giantObservationId(primary, target, systemId);
  const previous = mounted.get(app);
  if (id && previous?.primary === primary) return;
  if (previous) {
    previous.panel.remove();
    mounted.delete(app);
  }
  if (!id) return;
  const guide = guides[id];
  const doc = app.ownerDocument;
  const panel = doc.createElement('details');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.giantObservation = id;
  const heading = doc.createElement('summary');
  heading.textContent = guide.name + ' · ' + guide.model;
  heading.setAttribute('aria-label', heading.textContent + ' · 展开观测线索');
  const note = doc.createElement('p');
  note.textContent = guide.detail + ' 巨行星无可登陆地表。';
  const source = doc.createElement('a');
  source.href = guide.source;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = guide.credit + ' ↗';
  panel.append(heading, note, source);
  app.append(panel);
  mounted.set(app, { panel, primary });
}
