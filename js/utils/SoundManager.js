/**
 * SoundManager.js
 * Generates simple synthesised sound effects using the Web Audio API.
 * No external audio files needed.
 */
const SoundManager = {
  ctx: null,
  enabled: true,
  masterVolume: 0.45,

  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('[SoundManager] Web Audio API not available.');
      this.enabled = false;
    }
  },

  /** Resume AudioContext after user gesture (required by browsers) */
  unlock() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  /**
   * Play a tone burst.
   * @param {number}   freq      - Frequency in Hz
   * @param {number}   duration  - Duration in seconds
   * @param {string}   type      - Oscillator type ('sine','square','triangle','sawtooth')
   * @param {number}   vol       - Volume 0–1
   * @param {number}   attack    - Attack time in seconds
   * @param {number}   decay     - Decay time in seconds
   */
  _tone(freq, duration = 0.12, type = 'sine', vol = 0.5, attack = 0.005, decay = 0.08) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol * this.masterVolume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + attack + decay + duration);
    osc.start(now);
    osc.stop(now + attack + decay + duration + 0.02);
  },

  /** Slide frequency over time */
  _slide(freqStart, freqEnd, duration = 0.15, type = 'sine', vol = 0.4) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.linearRampToValueAtTime(freqEnd, now + duration);
    gain.gain.setValueAtTime(vol * this.masterVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.05);
    osc.start(now);
    osc.stop(now + duration + 0.08);
  },

  // ── Named SFX ─────────────────────────────────────────────────────────────

  playCardPlay() {
    this._slide(320, 440, 0.10, 'sine', 0.55);
    setTimeout(() => this._tone(600, 0.06, 'sine', 0.25), 80);
  },

  playCardDraw() {
    this._slide(200, 280, 0.12, 'triangle', 0.4);
  },

  playShuffle() {
    for (let i = 0; i < 5; i++) {
      setTimeout(() => this._tone(180 + Math.random() * 60, 0.05, 'triangle', 0.3), i * 50);
    }
  },

  playUno() {
    this._tone(660, 0.06, 'square', 0.5);
    setTimeout(() => this._tone(880, 0.10, 'square', 0.5), 80);
    setTimeout(() => this._tone(1100, 0.14, 'square', 0.45), 180);
  },

  playWin() {
    const melody = [523, 659, 784, 1047, 784, 1047, 1175, 1319];
    melody.forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.1, 'sine', 0.55, 0.01, 0.12), i * 110);
    });
  },

  playError() {
    this._tone(180, 0.15, 'sawtooth', 0.4);
    setTimeout(() => this._tone(140, 0.15, 'sawtooth', 0.35), 120);
  },

  playSkip() {
    this._slide(440, 220, 0.12, 'sine', 0.4);
  },

  playReverse() {
    this._slide(300, 500, 0.08, 'sine', 0.35);
    setTimeout(() => this._slide(500, 300, 0.08, 'sine', 0.35), 100);
  },

  playWild() {
    [261, 330, 392, 523].forEach((f, i) =>
      setTimeout(() => this._tone(f, 0.08, 'sine', 0.4), i * 60)
    );
  },

  playButtonClick() {
    this._tone(600, 0.05, 'sine', 0.3);
  },
};
