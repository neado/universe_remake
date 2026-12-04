/**
 * Reusable DOM-pooled tactical compass strip with distance readouts and
 * off-axis edge arrows (avoids innerHTML rebuilds on every tick).
 */
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const MAX_PIPS = 16;

function formatDistance(meters, isOrbit) {
  if (isOrbit) return `${Math.round(meters)}u`;
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters)}m`;
}

export class TacticalCompass {
  constructor(stripEl, degEl, trackEl) {
    this.strip = stripEl;
    this.degEl = degEl;
    this.track = trackEl;
    this.leftArrow = null;
    this.rightArrow = null;
    this.pool = [];
    if (this.track) this.#initPool();
  }

  #initPool() {
    this.track.textContent = '';
    this.leftArrow = document.createElement('span');
    this.leftArrow.className = 'compass-edge compass-edge-left';
    this.leftArrow.textContent = '◀';
    this.leftArrow.hidden = true;

    this.rightArrow = document.createElement('span');
    this.rightArrow.className = 'compass-edge compass-edge-right';
    this.rightArrow.textContent = '▶';
    this.rightArrow.hidden = true;

    this.track.append(this.leftArrow, this.rightArrow);

    for (let i = 0; i < MAX_PIPS; i += 1) {
      const el = document.createElement('span');
      el.className = 'compass-pip';
      el.hidden = true;
      const sym = document.createElement('b');
      const dist = document.createElement('small');
      el.append(sym, dist);
      this.track.appendChild(el);
      this.pool.push({ el, sym, dist });
    }
  }

  update({ active, yaw = 0, playerX = 0, playerZ = 0, items = [], isOrbit = false }) {
    if (!this.strip || !this.degEl || !this.track) return;
    this.strip.hidden = !active;
    if (!active) return;

    let deg = Math.round(((-yaw * 180 / Math.PI) % 360 + 360) % 360);
    if (deg === 360) deg = 0;
    const card = DIRS[Math.round(deg / 45) % 8];
    this.degEl.textContent = `${String(deg).padStart(3, '0')}° ${card}`;

    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const halfFov = Math.PI * 0.52;

    let used = 0;
    let offLeft = false;
    let offRight = false;
    let offLeftHostile = false;
    let offRightHostile = false;

    for (const item of items) {
      const dx = item.x - playerX;
      const dz = item.z - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5) continue;

      const relFwd = (dx * fwdX + dz * fwdZ) / dist;
      const relRight = (dx * rightX + dz * rightZ) / dist;
      const angle = Math.atan2(relRight, relFwd);
      const isHostile = item.type === 'sentinel';

      if (Math.abs(angle) > halfFov) {
        if (angle < 0) { offLeft = true; if (isHostile) offLeftHostile = true; }
        else { offRight = true; if (isHostile) offRightHostile = true; }
        continue;
      }

      if (used >= this.pool.length) continue;
      const slot = this.pool[used++];
      const pct = 50 + (angle / halfFov) * 44;
      const cls = isHostile
        ? 'pip-enemy'
        : item.type === 'terminal'
          ? 'pip-terminal'
          : item.type === 'ship'
            ? 'pip-ship'
            : 'pip-crystal';
      const symText = isHostile ? '!' : item.type === 'terminal' ? 'T' : item.type === 'ship' ? 'S' : '◆';

      slot.el.hidden = false;
      slot.el.className = `compass-pip ${cls}`;
      slot.el.style.left = `${pct.toFixed(1)}%`;
      slot.sym.textContent = symText;
      const showDist = isHostile || item.type === 'terminal' || item.type === 'ship';
      slot.dist.textContent = showDist ? formatDistance(dist, isOrbit) : '';
      slot.dist.hidden = !showDist;
    }

    for (let i = used; i < this.pool.length; i += 1) {
      this.pool[i].el.hidden = true;
    }

    if (this.leftArrow) {
      this.leftArrow.hidden = !offLeft;
      this.leftArrow.classList.toggle('hostile', offLeftHostile);
    }
    if (this.rightArrow) {
      this.rightArrow.hidden = !offRight;
      this.rightArrow.classList.toggle('hostile', offRightHostile);
    }
  }
}
