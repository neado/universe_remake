/**
 * Small offline expedition sound cues built from Web Audio oscillators.
 * Call setEnabled(true) directly from a user gesture (for example, a button
 * click) so browser autoplay policies allow AudioContext creation/resume.
 * No audio files, network requests, or looping sources are used.
 */
const CUES = Object.freeze({
  ui: Object.freeze({ start: 520, end: 660, duration: 0.065, level: 0.016, type: 'sine' }),
  scan: Object.freeze({ start: 420, end: 760, duration: 0.14, level: 0.022, type: 'sine', harm: 1.5 }),
  interact: Object.freeze({ start: 360, end: 300, duration: 0.07, level: 0.016, type: 'sine' }),
  collect: Object.freeze({ start: 650, end: 920, duration: 0.105, level: 0.022, type: 'sine', harm: 1.25 }),
  hit: Object.freeze({ start: 230, end: 155, duration: 0.085, level: 0.028, type: 'triangle' }),
  destroy: Object.freeze({ start: 185, end: 58, duration: 0.22, level: 0.036, type: 'sawtooth', noise: 0.028, cutoff: 420 }),
  laser: Object.freeze({ start: 960, end: 240, duration: 0.11, level: 0.022, type: 'sawtooth', harm: 0.5 }),
  orbital_strike: Object.freeze({ start: 420, end: 52, duration: 0.42, level: 0.042, type: 'sawtooth', noise: 0.036, cutoff: 320 }),
  jetpack: Object.freeze({ start: 140, end: 110, duration: 0.09, level: 0.010, type: 'triangle', noise: 0.014, cutoff: 580 }),
  warp_charging: Object.freeze({ start: 128, end: 520, duration: 1.15, level: 0.047, attack: 0.38, type: 'triangle' }),
  warp_streaking: Object.freeze({ start: 256, end: 760, duration: 0.95, level: 0.033, attack: 0.27, type: 'sine' }),
  warp_bass: Object.freeze({ start: 84, end: 46, duration: 0.94, level: 0.042, attack: 0.36, type: 'triangle' }),
  warp_exit: Object.freeze({ start: 320, end: 92, duration: 0.72, level: 0.045, type: 'sine' }),
  // 系内高推力冲刺专用引擎推进/滑翔制动音效（柔和推力上升与沉稳回落，无虫洞撕裂低音）
  warp_intra_thrust: Object.freeze({ start: 96, end: 268, duration: 1.32, level: 0.028, attack: 0.24, type: 'triangle', harm: 1.5, noise: 0.012, cutoff: 460 }),
  warp_intra_brake: Object.freeze({ start: 224, end: 88, duration: 0.92, level: 0.024, attack: 0.08, type: 'sine', noise: 0.008, cutoff: 340 }),
  warp: Object.freeze({ start: 220, end: 780, duration: 0.30, level: 0.024, type: 'sine', harm: 1.5 }),
});
const MAX_ACTIVE_CUES = 10;

export class ExpeditionAudio {
  #context = null;
  #enabled = false;
  #disposed = false;
  #enableGeneration = 0;
  #nodes = new Set();

  stopWarp() {
    for (const { oscillator, kind } of this.#nodes) {
      if (kind?.startsWith('warp_')) oscillator.stop();
    }
  }
  #ambient = null;
  #noiseBuffer = null;
  #volume = 0.85;

  setVolume(level) {
    this.#volume = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0.85;
    if (this.#ambient?.master && this.#context) {
      try { this.#ambient.master.gain.setValueAtTime(0.009 * this.#volume, this.#context.currentTime); } catch { /* Ignore */ }
    }
  }

  #ensureNoiseBuffer(context) {
    if (this.#noiseBuffer && this.#noiseBuffer.sampleRate === context.sampleRate) return this.#noiseBuffer;
    const len = Math.floor(context.sampleRate * 0.5);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.#noiseBuffer = buffer;
    return buffer;
  }

  #startAmbient() {
    if (this.#ambient || !this.#context || this.#context.state !== 'running') return;
    try {
      const ctx = this.#context;
      if (typeof ctx.createBiquadFilter !== 'function') return;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      const master = ctx.createGain();
      master.gain.value = 0.009 * this.#volume;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.value = 55;
      o2.frequency.value = 82.41;
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);
      o1.start();
      o2.start();
      this.#ambient = { o1, o2, filter, master };
    } catch { /* Ambient pad is optional. */ }
  }

  #stopAmbient() {
    if (!this.#ambient) return;
    const { o1, o2, filter, master } = this.#ambient;
    this.#ambient = null;
    try { o1.stop(); o2.stop(); } catch { /* Ignore */ }
    try { o1.disconnect(); o2.disconnect(); filter.disconnect(); master.disconnect(); } catch { /* Ignore */ }
  }

  #silenceActiveCues() {
    this.#stopAmbient();
    for (const { oscillator, gain } of this.#nodes) {
      try { oscillator.stop(); } catch { /* It may already have ended. */ }
      try { oscillator.disconnect(); } catch { /* Ignore teardown errors. */ }
      try { gain.disconnect(); } catch { /* Ignore teardown errors. */ }
    }
    this.#nodes.clear();
  }

  /**
   * Enables cues and creates/resumes AudioContext only in this gesture-facing
   * method. Returns false when Web Audio is unavailable, resume cannot be
   * requested, or this instance has already been disposed. A later asynchronous
   * resume rejection disables cues; callers can retry from a fresh user gesture.
   * @param {boolean} enabled
   * @returns {boolean} Whether the requested audio state is available/applied.
   */
  setEnabled(enabled) {
    if (this.#disposed) return false;
    if (!enabled) {
      this.#enableGeneration += 1;
      this.#enabled = false;
      this.#silenceActiveCues();
      if (!this.#context) return false;
      try {
        const result = this.#context.suspend?.();
        result?.catch?.(() => {});
        return true;
      } catch {
        return false;
      }
    }

    try {
      const AudioContextType = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (typeof AudioContextType !== 'function') { this.#enabled = false; return false; }
      const generation = ++this.#enableGeneration;
      if (!this.#context) this.#context = new AudioContextType();
      if (!this.#context || typeof this.#context.createOscillator !== 'function'
        || typeof this.#context.createGain !== 'function') return false;
      this.#enabled = true;
      if (this.#context.state !== 'running') {
        if (typeof this.#context.resume !== 'function') {
          this.#enabled = false;
          return false;
        }
        const resumeResult = this.#context.resume();
        if (resumeResult && typeof resumeResult.then === 'function') {
          Promise.resolve(resumeResult).then(() => {
            if (generation !== this.#enableGeneration) return;
            if (this.#context?.state !== 'running') this.#enabled = false;
            else this.#startAmbient();
          }).catch(() => {
            if (generation === this.#enableGeneration) this.#enabled = false;
          });
        }
      } else {
        this.#startAmbient();
      }
      return true;
    } catch {
      this.#enabled = false;
      return false;
    }
  }

  /**
   * Plays a quiet, short, non-looping cue; it never creates or resumes audio.
   * @param {'ui'|'scan'|'interact'|'collect'|'hit'|'destroy'} [kind='ui']
   */
  play(kind = 'ui') {
    if (!this.#enabled || this.#disposed || !this.#context || this.#context.state !== 'running') return;
    const cue = Object.hasOwn(CUES, kind) ? CUES[kind] : null;
    if (!cue || this.#nodes.size >= MAX_ACTIVE_CUES) return;

    let oscillator;
    let gain;
    let nodes;
    try {
      const context = this.#context;
      const now = context.currentTime;
      oscillator = context.createOscillator();
      gain = context.createGain();
      if (!oscillator.frequency?.setValueAtTime || !oscillator.frequency?.linearRampToValueAtTime
        || !gain.gain?.setValueAtTime || !gain.gain?.exponentialRampToValueAtTime) {
        oscillator.disconnect?.();
        gain.disconnect?.();
        return;
      }

      oscillator.type = cue.type;
      oscillator.frequency.setValueAtTime(cue.start, now);
      oscillator.frequency.linearRampToValueAtTime(cue.end, now + cue.duration);
      const peak = Math.max(0.0002, cue.level * this.#volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + (cue.attack ?? 0.009));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + cue.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);

      nodes = { oscillator, gain, kind };
      this.#nodes.add(nodes);
      oscillator.onended = () => {
        this.#nodes.delete(nodes);
        try { oscillator.disconnect(); } catch { /* Already disconnected. */ }
        try { gain.disconnect(); } catch { /* Already disconnected. */ }
      };
      oscillator.start(now);
      oscillator.stop(now + cue.duration + 0.015);

      if (cue.harm && typeof context.createOscillator === 'function') {
        const sub = context.createOscillator();
        const subGain = context.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(cue.start * cue.harm, now);
        sub.frequency.linearRampToValueAtTime(cue.end * cue.harm, now + cue.duration);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, cue.level * 0.45 * this.#volume), now + 0.01);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + cue.duration);
        sub.connect(subGain);
        subGain.connect(context.destination);
        sub.start(now);
        sub.stop(now + cue.duration + 0.015);
      }

      if (cue.noise && typeof context.createBufferSource === 'function' && typeof context.createBiquadFilter === 'function') {
        const src = context.createBufferSource();
        src.buffer = this.#ensureNoiseBuffer(context);
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cue.cutoff ?? 480, now);
        const nGain = context.createGain();
        nGain.gain.setValueAtTime(0.0001, now);
        nGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, cue.noise * this.#volume), now + 0.012);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + cue.duration);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(context.destination);
        src.start(now);
        src.stop(now + cue.duration + 0.015);
      }
    } catch {
      if (nodes) this.#nodes.delete(nodes);
      if (oscillator) { try { oscillator.stop(); } catch { /* It may not have started. */ } }
      if (oscillator) { try { oscillator.disconnect?.(); } catch { /* Ignore teardown errors. */ } }
      if (gain) { try { gain.disconnect?.(); } catch { /* Ignore teardown errors. */ } }
    }
  }

  // Filtered transients share the short noise buffer and the normal audio
  // unlock, volume, concurrent-voice cap and disposal lifecycle.
  motion(kind, surface, intensity) {
    const ctx = this.#context;
    if (!this.#enabled || this.#disposed || ctx?.state !== 'running' || !ctx.createBufferSource ||
        !ctx.createBiquadFilter || !this.#volume || this.#nodes.size >= MAX_ACTIVE_CUES) return;
    const tone = { grass:1150, glass:2550, metal:3420 }[surface] ?? 1200;
    const [hz,duration,level] = ({
      step:[tone,.084,.049], push:[tone*.7,.14,.068], land:[tone*.43,.21,.15],
      carve:[2150,.24,.042], wind:[610,.32,.063], jet:[970,.28,.067],
      catch:[tone*1.2,.135,.064], brake:[1800,.22,.068],
    })[kind] ?? [];
    if (!hz || !(intensity > 0)) return;
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=this.#ensureNoiseBuffer(ctx);
    const t=ctx.currentTime;
    filter.type='bandpass';
    filter.frequency.setValueAtTime(hz,t);
    filter.frequency.linearRampToValueAtTime(hz*.45,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,level*this.#volume*intensity),t+duration*.18);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    const voice={oscillator:source,gain,kind};
    this.#nodes.add(voice);
    source.onended=()=>{
      this.#nodes.delete(voice);
      source.disconnect(); filter.disconnect(); gain.disconnect();
    };
    source.start(t,Math.random()*.15);
    source.stop(t+duration);
  }

  /** Silences and releases all audio nodes and the AudioContext. */
  dispose() {
    if (this.#disposed) return;
    this.#enabled = false;
    this.#disposed = true;
    this.#enableGeneration += 1;
    this.#silenceActiveCues();
    const context = this.#context;
    this.#context = null;
    try {
      const result = context?.close?.();
      result?.catch?.(() => {});
    } catch { /* Disposing remains safe when browser audio is shutting down. */ }
  }
}
