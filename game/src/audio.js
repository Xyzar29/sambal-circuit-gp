// All sound is synthesised live with WebAudio: engine, an original island
// groove (bass + marimba-ish arp + shaker), and race effects. No audio files.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; this.step = 0; this.nextNote = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    this.nextNote = this.ctx.currentTime + 0.1;
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
  engine(speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 55 + Math.abs(speedRatio) * 165 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + Math.abs(speedRatio) * 1400, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 : 0.018, t, 0.1);
  }
  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol = 0.12, freq = 1200, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  pickup() { this.tone(880, 0.09, 'triangle', 0.14); this.tone(1320, 0.14, 'triangle', 0.14, null, 0.07); }
  rouletteDone() { [660, 880, 1100].forEach((f, i) => this.tone(f, 0.1, 'square', 0.07, null, i * 0.06)); }
  boost() { this.noise(0.45, 0.16, 900); this.tone(220, 0.45, 'sawtooth', 0.08, 880); }
  driftBoost(tier) { this.tone(520 + tier * 220, 0.3, 'sawtooth', 0.1, 1040 + tier * 300); this.noise(0.3, 0.1, 1600); }
  hit() { this.noise(0.25, 0.22, 420); this.tone(160, 0.3, 'square', 0.14, 60); }
  shieldPop() { this.tone(980, 0.18, 'sine', 0.16, 320); this.noise(0.15, 0.08, 2400); }
  throwItem() { this.noise(0.18, 0.1, 700); }
  squall() { this.noise(1.1, 0.14, 500); this.tone(392, 0.8, 'triangle', 0.08, 262); }
  count(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.18, 'square', 0.12); }
  lap() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.13, null, i * 0.09)); }
  finish(win) {
    const notes = win ? [523, 659, 784, 1046, 784, 1046] : [392, 370, 349, 330];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.15, null, i * 0.16));
  }
  bump() { this.noise(0.08, 0.08, 300); }
  // Original 8-bar groove in C major pentatonic, scheduled a step at a time.
  music(racing) {
    if (!this.ctx || this.muted) return;
    const spb = racing ? 0.21 : 0.26; // seconds per 16th-ish step
    while (this.nextNote < this.ctx.currentTime + 0.18) {
      const when = Math.max(0, this.nextNote - this.ctx.currentTime);
      const s = this.step % 64, bar = Math.floor(s / 16);
      const roots = [130.81, 174.61, 196.0, 146.83];       // C F G D
      const root = roots[bar];
      if (s % 8 === 0) this.tone(root, 0.32, 'triangle', 0.20, null, when);
      if (s % 8 === 4) this.tone(root * 1.5, 0.22, 'triangle', 0.12, null, when);
      const arp = [2, 2.5, 3, 4, 3, 2.5, 2, 1.5];
      if (s % 2 === 0) this.tone(root * arp[(s / 2) % 8], 0.16, 'sine', 0.075, null, when);
      if (s % 4 === 2) this.noise(0.04, 0.035, 6000, when);          // shaker
      if (s % 16 === 8) this.noise(0.09, 0.06, 1800, when);          // clap-ish
      this.step++; this.nextNote += spb;
    }
  }
}
