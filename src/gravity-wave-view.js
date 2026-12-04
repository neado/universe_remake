// An illustrative gravitational-wave display. It is not a detector measurement.
const SOURCES = [
  { name: '双黑洞并合', label: 'BLACK HOLE BINARY', mass: '36 + 29 M☉', range: '35–220 Hz', color: '#f4bd76', secondary: '#8ab4f8', speed: 0.78, ratio: 0.82 },
  { name: '双中子星并合', label: 'NEUTRON STAR BINARY', mass: '1.4 + 1.4 M☉', range: '80–1,000 Hz', color: '#78e4d8', secondary: '#a7f3d0', speed: 1.32, ratio: 1.0 },
  { name: '黑洞 / 中子星', label: 'MIXED BINARY', mass: '8 + 1.5 M☉', range: '55–520 Hz', color: '#c4b0ff', secondary: '#78e4d8', speed: 1.04, ratio: 0.48 },
];

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class GravityWaveView {
  constructor(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') throw new TypeError('GravityWaveView requires a canvas');
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D is unavailable');
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.source = 0;
    this.enabled = false;
    this.phase = 0;
    this.disposed = false;
    this.reduceMotion = typeof globalThis.matchMedia === 'function'
      && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  resize(width, height, dpr = 1) {
    if (this.disposed) return;
    this.width = Math.max(1, Number.isFinite(width) ? width : 1);
    this.height = Math.max(1, Number.isFinite(height) ? height : 1);
    this.dpr = clamp(Number.isFinite(dpr) ? dpr : 1, 1, 3);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    if (this.canvas.style) {
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.enabled) this.draw();
  }

  setSource(index) {
    if (this.disposed) return;
    const next = Number.isFinite(index) ? Math.trunc(index) : 0;
    this.source = ((next % SOURCES.length) + SOURCES.length) % SOURCES.length;
    this.phase = 0;
    if (this.enabled) this.draw();
  }

  setEnabled(enabled) {
    if (this.disposed) return;
    this.enabled = Boolean(enabled);
    this.ctx.clearRect(0, 0, this.width, this.height);
    if (this.enabled) this.draw();
  }

  update(dt) {
    if (!this.enabled || this.disposed) return;
    if (!this.reduceMotion) this.phase += clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1) * SOURCES[this.source].speed;
    this.draw();
  }

  draw() {
    const ctx = this.ctx, w = this.width, h = this.height;
    const compact = w < 600;
    const source = SOURCES[this.source];
    const panelW = Math.min(compact ? w - 24 : 362, compact ? 370 : w * 0.36);
    const panelH = compact ? 158 : 194;
    const left = compact ? 12 : w - panelW - 20;
    const top = compact ? Math.max(110, h * 0.15) : 88;
    ctx.clearRect(0, 0, w, h);

    // 1. 中心四极矩引力波时空涟漪 + 双致密星旋进动画
    const cx = w * 0.5, cy = h * (compact ? 0.46 : 0.48);
    const scale = Math.max(26, Math.min(w, h) * 0.25);

    ctx.save();
    // 中心柔和引力势阱晕圈
    const well = ctx.createRadialGradient(cx, cy, 2, cx, cy, scale * 1.45);
    well.addColorStop(0, `${source.color}28`);
    well.addColorStop(0.45, `${source.color}0c`);
    well.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // 8 层带 + / × 四极矩相位形变的时空涟漪
    for (let ring = 0; ring < 8; ring++) {
      const t = (ring / 8 + this.phase * 0.11) % 1;
      const baseR = scale * (0.14 + t * 1.75);
      const quad = 0.085 * Math.sin(this.phase * 2.8 - ring * 0.9);
      ctx.strokeStyle = ring % 2 === 0 ? source.color : source.secondary;
      ctx.lineWidth = 1.25 - t * 0.65;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.30;
      ctx.beginPath();
      ctx.ellipse(cx, cy, baseR * (1 + quad), baseR * 0.48 * (1 - quad), -0.14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 双星旋进尾迹与致密天体核心
    const orbitAngle = this.phase * 2.4;
    const sep = scale * 0.15;
    const tilt = 0.48;
    const rot = -0.14;
    const cosR = Math.cos(rot), sinR = Math.sin(rot);
    const projectOrbit = (ang, r) => {
      const lx = Math.cos(ang) * r;
      const ly = Math.sin(ang) * r * tilt;
      return [cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR];
    };

    // 螺旋尾迹
    for (let body = 0; body < 2; body++) {
      const rBody = body === 0 ? sep * 0.78 : sep * (1.22 / Math.max(0.45, source.ratio));
      const baseAng = orbitAngle + body * Math.PI;
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const a = baseAng - s * 0.11;
        const [px, py] = projectOrbit(a, rBody);
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = body === 0 ? source.color : source.secondary;
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = 0.45;
      ctx.stroke();

      const [bx, by] = projectOrbit(baseAng, rBody);
      const radius = body === 0 ? 5.5 : 4.2 * Math.max(0.65, source.ratio);
      const glowGrad = ctx.createRadialGradient(bx, by, 0, bx, by, radius * 3.4);
      glowGrad.addColorStop(0, '#ffffff');
      glowGrad.addColorStop(0.28, body === 0 ? source.color : source.secondary);
      glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(bx, by, radius * 3.4, 0, Math.PI * 2);
      ctx.fill();

      // 黑洞内核暗斑
      if (this.source === 0 || (this.source === 2 && body === 0)) {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#04090e';
        ctx.beginPath();
        ctx.arc(bx, by, radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. 右上角圆角玻璃拟态波形卡片
    ctx.save();
    roundRectPath(ctx, left, top, panelW, panelH, 10);
    ctx.fillStyle = 'rgba(5, 16, 22, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 212, 206, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 左侧色条
    ctx.save();
    roundRectPath(ctx, left, top, panelW, panelH, 10);
    ctx.clip();
    ctx.fillStyle = source.color;
    ctx.fillRect(left, top, 3, panelH);
    ctx.restore();

    const pad = 14;
    ctx.textBaseline = 'top';
    ctx.fillStyle = source.color;
    ctx.font = '600 10px "Cascadia Code", Consolas, sans-serif';
    ctx.fillText('GRAVITATIONAL WAVE  /  引力波教学示意', left + pad, top + 11, panelW - 2 * pad);
    ctx.fillStyle = '#eef7f6';
    ctx.font = '600 15px "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText(source.name, left + pad, top + 29, panelW - 2 * pad);
    ctx.fillStyle = '#a8c2c0';
    ctx.font = '10px "Cascadia Code", Consolas, sans-serif';
    ctx.fillText(`${source.label} · ${source.mass}`, left + pad, top + 51, panelW - 2 * pad);
    ctx.fillText(`频段 ${source.range}   |   h+ / h× 极化啁啾波形`, left + pad, top + 66, panelW - 2 * pad);

    const x0 = left + pad, x1 = left + panelW - pad;
    const y0 = top + (compact ? 118 : 134);
    const amp = compact ? 22 : 30;

    // 示波器细网格
    ctx.strokeStyle = 'rgba(140, 206, 202, 0.12)';
    ctx.lineWidth = 1;
    for (let g = -1; g <= 1; g++) {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + g * amp * 0.72);
      ctx.lineTo(x1, y0 + g * amp * 0.72);
      ctx.stroke();
    }

    // 啁啾波形（含包络淡填充 + 实时扫描光点）
    for (let polarization = 0; polarization < 2; polarization++) {
      ctx.beginPath();
      ctx.strokeStyle = polarization ? source.secondary : source.color;
      ctx.globalAlpha = polarization ? 0.56 : 0.96;
      ctx.lineWidth = polarization ? 1.15 : 1.75;
      for (let i = 0; i <= 140; i++) {
        const t = i / 140;
        const envelope = 0.09 + 0.91 * Math.pow(t, 2.05) * Math.exp(-Math.pow(Math.max(0, t - 0.88) * 10, 2));
        const angle = 2 * Math.PI * (3.2 * t + (3.2 + source.speed * 2.1) * t * t) - this.phase * 3.1 + polarization * Math.PI / 2;
        const x = x0 + (x1 - x0) * t;
        const y = y0 - Math.sin(angle) * amp * envelope;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (polarization === 0) {
        // 扫描脉冲光点
        const scanT = (this.phase * 0.22) % 1;
        const env = 0.09 + 0.91 * Math.pow(scanT, 2.05) * Math.exp(-Math.pow(Math.max(0, scanT - 0.88) * 10, 2));
        const ang = 2 * Math.PI * (3.2 * scanT + (3.2 + source.speed * 2.1) * scanT * scanT) - this.phase * 3.1;
        const sx = x0 + (x1 - x0) * scanT;
        const sy = y0 - Math.sin(ang) * amp * env;
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  dispose() {
    if (this.disposed) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.enabled = false;
    this.disposed = true;
  }
}
