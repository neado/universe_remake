const MAX_BRACKETS = 10;
const MAX_WEAKPOINTS = 6;
const MAX_POPS = 12;
const MAX_THREATS = 6;

export class CombatHUD {
  constructor(rootEl) {
    this.root = rootEl;
    this.overlayLayer = document.getElementById('combat-overlay-layer');
    this.threatArcsEl = document.getElementById('threat-arcs');
    this.crosshairEl = document.getElementById('combat-crosshair');
    this.crosshairFeedEl = document.getElementById('combat-crosshair-feed');
    this.toastEl = document.getElementById('combat-toast');
    this.overloadEl = document.getElementById('combat-overload-alert');

    this.bracketPool = [];
    this.wpPool = [];
    this.popPool = [];
    this.threatPool = [];
    this.toastTimer = 0;
    this.feedTimer = 0;
    this.crosshairTimer = 0;

    this.#initPools();
  }

  #initPools() {
    if (this.overlayLayer) {
      this.overlayLayer.textContent = '';
      for (let i = 0; i < MAX_BRACKETS; i += 1) {
        const el = document.createElement('div');
        el.className = 'c-bracket';
        el.hidden = true;
        const box = document.createElement('div');
        box.className = 'c-bracket-box';
        const meta = document.createElement('div');
        meta.className = 'c-bracket-meta';
        const title = document.createElement('span');
        const bars = document.createElement('div');
        bars.className = 'c-bars';
        const sBar = document.createElement('div');
        sBar.className = 'c-bar shield';
        const sFill = document.createElement('i');
        sBar.appendChild(sFill);
        const hBar = document.createElement('div');
        hBar.className = 'c-bar hull';
        const hFill = document.createElement('i');
        hBar.appendChild(hFill);
        bars.append(sBar, hBar);
        const tele = document.createElement('span');
        tele.className = 'c-tele';
        const lock = document.createElement('span');
        lock.className = 'c-lock-badge';
        meta.append(title, bars, tele, lock);
        el.append(box, meta);
        this.overlayLayer.appendChild(el);
        this.bracketPool.push({ el, box, title, sBar, sFill, hFill, tele, lock });
      }
      for (let i = 0; i < MAX_WEAKPOINTS; i += 1) {
        const wp = document.createElement('div');
        wp.className = 'c-weakpoint';
        wp.hidden = true;
        this.overlayLayer.appendChild(wp);
        this.wpPool.push(wp);
      }
      for (let i = 0; i < MAX_POPS; i += 1) {
        const pop = document.createElement('span');
        pop.className = 'c-dmg-pop';
        pop.hidden = true;
        this.overlayLayer.appendChild(pop);
        this.popPool.push(pop);
      }
    }

    if (this.threatArcsEl) {
      this.threatArcsEl.textContent = '';
      for (let i = 0; i < MAX_THREATS; i += 1) {
        const arc = document.createElement('div');
        arc.className = 'threat-arc';
        arc.hidden = true;
        this.threatArcsEl.appendChild(arc);
        this.threatPool.push(arc);
      }
    }
  }

  toast(message, kind = 'info') {
    if (!this.toastEl) return;
    this.toastEl.textContent = message;
    this.toastEl.dataset.kind = kind;
    this.toastEl.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { this.toastEl.hidden = true; }, 2200);
  }

  feed(text, kind = '') {
    if (!this.crosshairFeedEl) return;
    this.crosshairFeedEl.textContent = text;
    this.crosshairFeedEl.className = `crosshair-feed ${kind}`;
    this.crosshairFeedEl.hidden = false;
    window.clearTimeout(this.feedTimer);
    this.feedTimer = window.setTimeout(() => { this.crosshairFeedEl.hidden = true; }, 750);
  }

  pulseCrosshair(kind = 'hit') {
    if (!this.crosshairEl) return;
    this.crosshairEl.classList.remove('hit', 'kill');
    void this.crosshairEl.offsetWidth;
    this.crosshairEl.classList.add(kind);
    window.clearTimeout(this.crosshairTimer);
    this.crosshairTimer = window.setTimeout(() => this.crosshairEl.classList.remove('hit', 'kill'), 220);
  }

  flashDamage() {
    if (!this.root) return;
    this.root.classList.remove('hit-flash');
    void this.root.offsetWidth;
    this.root.classList.add('hit-flash');
    window.setTimeout(() => this.root.classList.remove('hit-flash'), 300);
  }

  update(snapshot, overlays, { cameraMode = 'third', paused = false, helpOpen = false, sound = false, inspectorSlot = null } = {}) {
    if (!snapshot) return;
    const isOrbit = snapshot.theater === 'orbit';
    this.root.classList.toggle('theater-surface', !isOrbit);
    this.root.classList.toggle('theater-orbit', isOrbit);
    this.root.classList.toggle('inspector-active', Boolean(inspectorSlot));
    const drawer = document.getElementById('hangar-drawer');
    const inspBar = document.getElementById('inspector-bar');
    if (drawer) drawer.hidden = !inspectorSlot;
    if (inspBar) inspBar.hidden = !inspectorSlot;

    // Topbar state
    document.querySelectorAll('[data-theater]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.theater === snapshot.theater));
    });
    const waveEl = document.getElementById('combat-wave');
    const killsEl = document.getElementById('combat-kills');
    const dodgesEl = document.getElementById('combat-dodges');
    const scoreEl = document.getElementById('combat-score');
    if (waveEl) waveEl.textContent = `第 ${snapshot.wave} 波`;
    if (killsEl) killsEl.textContent = `击破 ${snapshot.kills}`;
    if (dodgesEl) dodgesEl.textContent = `闪避 ${snapshot.dodges}`;
    if (scoreEl) scoreEl.textContent = `${snapshot.score} PTS`;

    const camBtn = document.querySelector('[data-combat-action="camera"]');
    if (camBtn) camBtn.textContent = `视角 · ${cameraMode === 'first' ? (isOrbit ? '座舱' : '一人称') : '三人称'}`;
    const soundBtn = document.querySelector('[data-combat-action="sound"]');
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', String(sound));
      soundBtn.textContent = sound ? '声音 · 开' : '声音 · 关';
    }

    const waveBanner = document.getElementById('wave-banner');
    if (waveBanner) waveBanner.hidden = !snapshot.waveCleared;

    // Survival bars
    const p = snapshot.player;
    const setBar = (barId, valId, val, max) => {
      const bar = document.getElementById(barId);
      const txt = document.getElementById(valId);
      const pct = Math.max(0, Math.min(100, (val / Math.max(1, max)) * 100));
      if (bar) bar.style.width = `${pct.toFixed(1)}%`;
      if (txt) txt.textContent = String(Math.round(val));
    };
    setBar('shield-bar', 'shield-value', p.shield, p.maxShield);
    setBar('hull-bar', 'hull-value', p.hull, p.maxHull);
    const auxLabel = document.getElementById('aux-label');
    if (isOrbit) {
      if (auxLabel) auxLabel.textContent = 'SPD 航速';
      setBar('aux-bar', 'aux-value', Math.max(0, p.flightSpeed), 210);
    } else {
      if (auxLabel) auxLabel.textContent = 'O2 维生';
      setBar('aux-bar', 'aux-value', p.oxygen, p.maxOxygen);
    }

    // Cartridge rack vs Orbit radiator rack
    const cartRack = document.getElementById('cartridge-rack');
    const radRack = document.getElementById('radiator-rack');
    if (cartRack) cartRack.hidden = isOrbit;
    if (radRack) radRack.hidden = !isOrbit;

    if (!isOrbit) {
      document.querySelectorAll('#cartridge-slots .cartridge-pip').forEach((pip, idx) => {
        pip.classList.toggle('active', idx < p.airCartridges);
      });
    } else {
      const heat = Math.round(snapshot.weapon?.heat ?? 0);
      const heatBar = document.getElementById('heat-bar');
      const heatVal = document.getElementById('heat-value');
      const heatState = document.getElementById('heat-state');
      if (heatBar) heatBar.style.width = `${Math.max(0, Math.min(100, heat))}%`;
      if (heatVal) heatVal.textContent = `${heat}%`;
      if (heatState) {
        const over = Boolean(snapshot.weapon?.overheated);
        const purging = (snapshot.weapon?.purgeLockTimer ?? 0) > 0;
        heatState.classList.toggle('overheated', over);
        heatState.textContent = over
          ? `过热停机 (${snapshot.weapon.overheatTimer.toFixed(1)}s)`
          : purging
            ? '散热片排热中…'
            : heat >= 75
              ? '高温警戒 · 按 R 排热'
              : '热控正常';
      }
    }

    // Ability visibility and cooldown timers
    document.querySelectorAll('[data-theater-only]').forEach((el) => {
      el.hidden = el.dataset.theaterOnly !== snapshot.theater;
    });
    const cdMap = {
      scanner: p.scannerCooldown,
      cartridge: p.cartridgeCooldown,
      dash: p.dashCooldown,
      emp: p.empCooldown,
      turret: p.turretCooldown,
      cas: p.casCooldown,
      lock: snapshot.weapon?.sensorCooldown ?? 0,
      purge: snapshot.weapon?.purgeCooldown ?? 0,
      roll: p.rollCooldown,
      'next-wave': 0,
    };
    document.querySelectorAll('[data-ability]').forEach((btn) => {
      const key = btn.dataset.ability;
      const cd = cdMap[key] ?? 0;
      btn.classList.toggle('on-cd', cd > 0.05);
      const cdEl = btn.querySelector('.cd');
      if (cdEl) cdEl.textContent = cd > 0.05 ? `${cd.toFixed(1)}s` : 'READY';
    });

    // Weapon Loadout card
    const wName = document.getElementById('weapon-name');
    const wAmmo = document.getElementById('weapon-ammo');
    const wSub = document.getElementById('weapon-sub');
    const wBar = document.getElementById('weapon-bar');
    if (wName) wName.textContent = snapshot.weapon?.name ?? '';
    if (!isOrbit) {
      const mag = snapshot.weapon?.mag ?? 0;
      const magSize = snapshot.weapon?.magSize ?? 24;
      const res = snapshot.weapon?.reserve ?? 0;
      const reloading = (snapshot.weapon?.reloading ?? 0) > 0;
      if (wAmmo) wAmmo.textContent = reloading ? `${mag} / ${res} · 装填` : `${mag} / ${res}`;
      if (wSub) wSub.textContent = snapshot.weapon?.id === 'arc-sidearm' ? '1.75× 对盾特攻 · 快切' : '均衡输出 · 高弱点倍率';
      if (wBar) wBar.style.width = `${Math.round((mag / Math.max(1, magSize)) * 100)}%`;
    } else {
      const heat = Math.round(snapshot.weapon?.heat ?? 0);
      if (wAmmo) wAmmo.textContent = snapshot.weapon?.overheated ? 'OVERHEAT' : `HEAT ${heat}%`;
      if (wSub) wSub.textContent = snapshot.weapon?.id === 'ion-lance' ? '高单发穿甲 · 高热量' : '双联连射 · 稳态巡航';
      if (wBar) wBar.style.width = `${Math.max(0, 100 - heat)}%`;
    }

    // Crosshair states
    if (this.crosshairEl) {
      this.crosshairEl.classList.toggle('aiming', Boolean(snapshot.weapon?.aiming) || Boolean(snapshot.weapon?.sensorHolding));
      this.crosshairEl.classList.toggle('anchored', Boolean(p.anchored));
    }

    // Overload alert & modals
    if (this.overloadEl) {
      this.overloadEl.hidden = !(p.rebootTimer > 0);
      if (p.rebootTimer > 0) this.overloadEl.textContent = `护盾/装甲过载 · 紧急生命维持重启 (${p.rebootTimer.toFixed(1)}s)`;
    }
    const helpOverlay = document.getElementById('combat-help-overlay');
    const settingsOverlay = document.getElementById('combat-settings-overlay');
    if (helpOverlay) helpOverlay.hidden = !helpOpen;
    if (settingsOverlay) settingsOverlay.hidden = !paused || helpOpen;

    // Screen-space projected brackets, weakpoints, pops & threats
    if (overlays) {
      let bi = 0;
      for (const b of overlays.brackets ?? []) {
        if (bi >= this.bracketPool.length) break;
        const slot = this.bracketPool[bi++];
        slot.el.hidden = false;
        slot.el.className = `c-bracket${b.isBoss ? ' boss' : ''}${b.stunned ? ' stunned' : ''}${b.locked ? ' locked' : ''}`;
        slot.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        slot.box.style.width = `${b.size}px`;
        slot.box.style.height = `${b.size}px`;
        slot.title.textContent = `${b.label} · ${Math.round(b.dist)}m`;
        slot.sBar.hidden = !b.hasShield;
        slot.sFill.style.width = `${b.shieldPct}%`;
        slot.hFill.style.width = `${b.hullPct}%`;
        slot.tele.hidden = b.telegraphProgress <= 0;
        slot.tele.textContent = b.telegraphProgress > 0 ? `攻击蓄力 ${Math.round(b.telegraphProgress * 100)}%` : '';
        slot.lock.hidden = !b.locked && b.lockProgress <= 0;
        slot.lock.textContent = b.locked ? 'LOCKED' : b.lockProgress > 0 ? `LOCK ${Math.round(b.lockProgress * 100)}%` : '';
      }
      for (let i = bi; i < this.bracketPool.length; i += 1) this.bracketPool[i].el.hidden = true;

      let wi = 0;
      for (const wp of overlays.weakpoints ?? []) {
        if (wi >= this.wpPool.length) break;
        const el = this.wpPool[wi++];
        el.hidden = false;
        el.style.transform = `translate3d(${wp.x.toFixed(1)}px, ${wp.y.toFixed(1)}px, 0) rotate(45deg)`;
      }
      for (let i = wi; i < this.wpPool.length; i += 1) this.wpPool[i].hidden = true;

      let pi = 0;
      for (const pop of overlays.pops ?? []) {
        if (pi >= this.popPool.length) break;
        const el = this.popPool[pi++];
        el.hidden = false;
        el.className = `c-dmg-pop${pop.crit ? ' crit' : ''}${pop.dodge ? ' dodge' : ''}`;
        el.style.opacity = String(Math.max(0, 1 - pop.progress * pop.progress).toFixed(2));
        el.style.transform = `translate3d(${pop.x.toFixed(1)}px, ${(pop.y - pop.progress * 36).toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.textContent = pop.text;
      }
      for (let i = pi; i < this.popPool.length; i += 1) this.popPool[i].hidden = true;

      let ti = 0;
      for (const t of overlays.threats ?? []) {
        if (ti >= this.threatPool.length) break;
        const arc = this.threatPool[ti++];
        arc.hidden = false;
        arc.style.opacity = t.urgency.toFixed(2);
        arc.style.transform = `rotate(${t.angleDeg.toFixed(1)}deg)`;
      }
      for (let i = ti; i < this.threatPool.length; i += 1) this.threatPool[i].hidden = true;
    }
  }

  renderHangar(report, activeSlot = 'eva') {
    if (!report) return;
    for (const slot of ['eva', 'ex27', 'fps']) {
      const info = report[slot];
      const card = document.querySelector(`[data-slot-card="${slot}"]`);
      const pill = document.querySelector(`[data-slot-status="${slot}"]`);
      const statsEl = document.querySelector(`[data-slot-stats="${slot}"]`);
      const clipSelect = document.querySelector(`[data-clip-slot="${slot}"]`);
      if (card) card.classList.toggle('active', slot === activeSlot);
      if (pill) {
        pill.classList.toggle('loaded', Boolean(info?.loaded));
        pill.textContent = info?.loaded ? '真实 GLB' : '全息占位';
      }
      if (statsEl) {
        if (info?.loaded && info.stats) {
          const s = info.stats;
          statsEl.textContent = `${info.name} · ${s.meshCount} 网格 · ${s.vertexCount} 顶点 · ${s.boneCount} 骨骼 · ${s.clipCount} 动画`;
        } else {
          const defaults = {
            eva: '默认路径：assets/combat/eva-explorer.glb',
            ex27: '默认路径：assets/combat/ex27-orion.glb',
            fps: '默认路径：assets/combat/fps-viewmodel.glb',
          };
          statsEl.textContent = defaults[slot];
        }
      }
      if (clipSelect) {
        const clips = info?.stats?.clipNames ?? [];
        clipSelect.hidden = clips.length === 0;
        if (clips.length > 0) {
          const existing = Array.from(clipSelect.options).map((o) => o.value);
          if (existing.length !== clips.length + 1) {
            clipSelect.textContent = '';
            const autoOpt = document.createElement('option');
            autoOpt.value = '';
            autoOpt.textContent = `自动状态机 (${clips.length} 动画)`;
            clipSelect.appendChild(autoOpt);
            for (const c of clips) {
              const opt = document.createElement('option');
              opt.value = c;
              opt.textContent = c;
              clipSelect.appendChild(opt);
            }
          }
        }
      }
    }
  }

  /**
   * 刷新同源往返导航链接、波次战利品标签与暂停面板中的远征总账 v2 同步摘要。
   */
  renderLedgerSummary(summary, navLinks = null) {
    if (navLinks) {
      const mainHref = navLinks.atlasRelative || navLinks.atlasHref || '../index.html';
      const exploreHref = navLinks.exploreRelative || navLinks.exploreHref || '../explore/atlas-explore.html';
      for (const id of ['combat-back-main', 'combat-modal-back-main']) {
        const el = document.getElementById(id);
        if (el) el.setAttribute('href', mainHref);
      }
      for (const id of ['combat-goto-explore', 'combat-modal-goto-explore']) {
        const el = document.getElementById(id);
        if (el) el.setAttribute('href', exploreHref);
      }
    }
    if (!summary) return;

    const statusEl = document.getElementById('ledger-sync-status');
    if (statusEl) {
      statusEl.classList.toggle('is-warning', Boolean(summary.needsRetrySave || !summary.storageReady));
      if (summary.needsRetrySave) {
        statusEl.textContent = '写盘受限 · 仅内存保留';
      } else if (!summary.storageReady) {
        statusEl.textContent = '内存会话模式';
      } else if (summary.sessionEncounters > 0) {
        statusEl.textContent = `已同步 v2 (${summary.sessionEncounters} 次结算)`;
      } else {
        statusEl.textContent = '本地 v2 账本就绪';
      }
    }

    const encEl = document.getElementById('ledger-encounters-text');
    if (encEl) {
      encEl.textContent = `累计遭遇 ${summary.totalEncounters} · 胜场 ${summary.victories} · 撤离 ${summary.retreats} · 战损 ${summary.failed}`;
    }

    const rewardEl = document.getElementById('ledger-session-reward');
    if (rewardEl) {
      if (summary.sessionRewardText) {
        rewardEl.classList.add('has-reward');
        rewardEl.textContent = `本场已入账货舱：${summary.sessionRewardText}`;
      } else {
        rewardEl.classList.remove('has-reward');
        rewardEl.textContent = summary.pendingKills > 0
          ? `当前待结算击破 ${summary.pendingKills} · 清波或点击“结算撤离”入账货舱`
          : '本场尚无已入账战利品 · 清波后自动写入统一货舱';
      }
    }

    const waveRewardEl = document.getElementById('wave-banner-reward');
    if (waveRewardEl) {
      const last = summary.lastSettlement;
      if (last && last.outcome === 'victory' && last.rewardText) {
        waveRewardEl.hidden = false;
        waveRewardEl.textContent = `已入账远征货舱：${last.rewardText}`;
      } else {
        waveRewardEl.hidden = true;
      }
    }

    const retryBtn = document.getElementById('combat-retry-save-btn');
    if (retryBtn) retryBtn.hidden = !summary.needsRetrySave;

    const retreatBtn = document.getElementById('combat-settle-retreat-btn');
    if (retreatBtn) {
      retreatBtn.disabled = summary.pendingKills <= 0;
      retreatBtn.textContent = summary.pendingKills > 0
        ? `结算撤离 (${summary.pendingKills} 击破)`
        : '结算撤离';
    }
  }
}
