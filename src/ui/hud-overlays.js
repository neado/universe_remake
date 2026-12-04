/**
 * Pooled 2D screen-space overlay renderer for:
 * 1. Celestial labels (04 Local Group, 05 Milky Way, 06 Solar Neighborhood, 07/08 Star Systems)
 * 2. Tactical enemy lock brackets with corner frames & live HP bar (surface & orbit)
 * 3. Cosmological / planetary scale bar
 */
const MAX_LABELS = 14;
const MAX_BRACKETS = 8;
const MAX_DMG_POPS = 10;

const SCALE_RULERS = Object.freeze([
  { label: '10 Gly', sub: '可观测宇宙网' },
  { label: '100 Mly', sub: '巨引源流场示意' },
  { label: '500 Mly', sub: '拉尼亚凯亚范围示意' },
  { label: '100 Mly', sub: '本超星系团示意' },
  { label: '10 Mly', sub: '本星系群示意' },
  { label: '15 kly', sub: '银河系银盘示意' },
  { label: '5 ly', sub: '太阳邻域' },
  { label: '1 AU', sub: '示意轨道 · 非实测比例' },
  { label: '1 AU', sub: '太阳系示意 · 非实测比例' },
]);

export class HudOverlayRenderer {
  constructor(layerEl, scaleBarEl) {
    this.layer = layerEl;
    this.scaleBar = scaleBarEl;
    this.labelPool = [];
    this.bracketPool = [];
    this.dmgPool = [];
    if (this.layer) this.#initPools();
  }

  #initPools() {
    this.layer.textContent = '';
    for (let i = 0; i < MAX_LABELS; i += 1) {
      const el = document.createElement('div');
      el.className = 'celestial-tag';
      el.hidden = true;
      const dot = document.createElement('i');
      const text = document.createElement('span');
      const sub = document.createElement('small');
      el.append(dot, text, sub);
      this.layer.appendChild(el);
      this.labelPool.push({ el, text, sub });
    }
    for (let i = 0; i < MAX_BRACKETS; i += 1) {
      const el = document.createElement('div');
      el.className = 'target-bracket';
      el.hidden = true;
      const frame = document.createElement('div');
      frame.className = 'bracket-frame';
      const meta = document.createElement('div');
      meta.className = 'bracket-meta';
      const name = document.createElement('span');
      const bar = document.createElement('div');
      bar.className = 'bracket-hp';
      const fill = document.createElement('i');
      bar.appendChild(fill);
      meta.append(name, bar);
      el.append(frame, meta);
      this.layer.appendChild(el);
      this.bracketPool.push({ el, frame, name, fill });
    }
    for (let i = 0; i < MAX_DMG_POPS; i += 1) {
      const el = document.createElement('span');
      el.className = 'dmg-pop';
      el.hidden = true;
      this.layer.appendChild(el);
      this.dmgPool.push(el);
    }
  }

  updateScaleRuler({ view, scaleId }) {
    if (!this.scaleBar) return;
    const show = view === 'galaxy' || view === 'solar';
    this.scaleBar.hidden = !show;
    if (!show) return;
    const idx = view === 'solar' ? (scaleId === 7 ? 7 : 8) : scaleId;
    const entry = SCALE_RULERS[idx] ?? SCALE_RULERS[5];
    const valEl = this.scaleBar.querySelector('strong');
    const subEl = this.scaleBar.querySelector('small');
    if (valEl) valEl.textContent = entry.label;
    if (subEl) subEl.textContent = entry.sub;
  }

  updateLabels(items = []) {
    let used = 0;
    for (const item of items) {
      if (used >= this.labelPool.length) break;
      const slot = this.labelPool[used++];
      slot.el.hidden = false;
      slot.el.className = `celestial-tag${item.selected ? ' selected' : ''}${item.kind ? ` tag-${item.kind}` : ''}`;
      slot.el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0)`;
      slot.text.textContent = item.label;
      slot.sub.textContent = item.sub ?? '';
      slot.sub.hidden = !item.sub;
    }
    for (let i = used; i < this.labelPool.length; i += 1) {
      this.labelPool[i].el.hidden = true;
    }
  }

  updateTargetBrackets(targets = []) {
    let used = 0;
    for (const t of targets) {
      if (used >= this.bracketPool.length) break;
      const slot = this.bracketPool[used++];
      slot.el.hidden = false;
      slot.el.className = `target-bracket${t.heavy ? ' heavy' : ''}`;
      slot.el.style.transform = `translate3d(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px, 0)`;
      const size = Math.max(30, Math.min(76, t.size ?? 44));
      slot.frame.style.width = `${size}px`;
      slot.frame.style.height = `${size}px`;
      slot.name.textContent = `${t.label} · ${Math.round(t.dist)}m`;
      slot.fill.style.width = `${Math.max(0, Math.min(100, t.hpPct))}%`;
    }
    for (let i = used; i < this.bracketPool.length; i += 1) {
      this.bracketPool[i].el.hidden = true;
    }
  }

  updateDamagePops(pops = []) {
    let used = 0;
    for (const p of pops) {
      if (used >= this.dmgPool.length) break;
      const el = this.dmgPool[used++];
      el.hidden = false;
      el.className = `dmg-pop${p.crit ? ' crit' : ''}`;
      const lift = p.progress * 34;
      const alpha = Math.max(0, 1 - p.progress * p.progress);
      el.style.opacity = alpha.toFixed(2);
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${(p.y - lift).toFixed(1)}px, 0)`;
      el.textContent = p.text;
    }
    for (let i = used; i < this.dmgPool.length; i += 1) {
      this.dmgPool[i].hidden = true;
    }
  }
}
