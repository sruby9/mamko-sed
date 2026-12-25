/** Všechny zvuky se počítají přes Web Audio, žádné soubory. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private motorGain!: GainNode;
  private oscs: OscillatorNode[] = [];
  private filter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private lastClink = 0;

  constructor(private muted: boolean) {}

  /** Prohlížeč pustí zvuk až po doteku, proto se volá z obsluhy dotyku. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.build(this.ctx);
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  private build(c: AudioContext) {
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Motor: dvě rozladěné pily + šum vzduchu.
    this.motorGain = c.createGain();
    this.motorGain.gain.value = 0;
    this.motorGain.connect(this.master);
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 700;
    this.filter.connect(this.motorGain);
    for (const f of [118, 237]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = f < 200 ? 0.35 : 0.16;
      o.connect(g).connect(this.filter);
      o.start();
      this.oscs.push(o);
    }
    const n = c.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 0.6;
    const ng = c.createGain();
    ng.gain.value = 0.4;
    n.connect(bp).connect(ng).connect(this.motorGain);
    n.start();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  /** load 0–1 = kolik prachu zrovna letí dovnitř. */
  motor(on: boolean, load = 0, clogged = false, weak = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.motorGain.gain.setTargetAtTime(on ? (weak ? 0.05 : 0.15) : 0, t, on ? 0.06 : 0.12);
    const k = clogged ? 1.7 : weak ? 0.6 : 1 - load * 0.12;
    this.oscs[0].frequency.setTargetAtTime(118 * k, t, 0.08);
    this.oscs[1].frequency.setTargetAtTime(237 * k, t, 0.08);
    this.filter.frequency.setTargetAtTime(clogged ? 1300 : 700 + load * 500, t, 0.08);
  }

  private tone(f: number, dur: number, o: { type?: OscillatorType; vol?: number; to?: number; at?: number } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + (o.at ?? 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = o.type ?? 'triangle';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private burst(freq: number, dur: number, vol: number) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random(), dur);
  }

  /** Cinkání nečistot v trubce. */
  clink(strong = false) {
    const now = performance.now();
    if (!strong && now - this.lastClink < 55 + Math.random() * 60) return;
    this.lastClink = now;
    this.tone(1700 + Math.random() * 2300, strong ? 0.12 : 0.05, { vol: strong ? 0.16 : 0.05 });
  }
  /** Matýskovo „trrrž“: tvrdé t, kmitající r a dlouhé znělé ž. */
  trrrz() {
    if (!this.ctx || this.muted) return;
    const c = this.ctx;
    const t = c.currentTime + 0.02;
    const rEnd = t + 0.72;
    const end = t + 1.35;

    // t
    this.burst(4200, 0.05, 0.9);

    // hlas: dětsky vysoká pila přes dva formanty
    const voice = c.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(300, t);
    voice.frequency.linearRampToValueAtTime(375, t + 0.35);
    voice.frequency.linearRampToValueAtTime(290, end);
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.9, t + 0.05);
    out.gain.setValueAtTime(0.9, rEnd);
    out.gain.linearRampToValueAtTime(0.35, rEnd + 0.08);
    out.gain.setValueAtTime(0.35, end - 0.15);
    out.gain.linearRampToValueAtTime(0.0001, end);
    // r: jazyk kmitne asi 24× za vteřinu
    const roll = c.createGain();
    roll.gain.setValueAtTime(1, t);
    for (let x = t + 0.04; x < rEnd; x += 0.042) {
      roll.gain.setTargetAtTime(0.06, x, 0.004);
      roll.gain.setTargetAtTime(1, x + 0.017, 0.005);
    }
    for (const [f, q, g] of [[560, 4, 1], [1500, 6, 0.7], [2600, 8, 0.3]]) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const a = c.createGain();
      a.gain.value = g;
      voice.connect(bp).connect(a).connect(roll);
    }
    roll.connect(out).connect(this.master);
    voice.start(t);
    voice.stop(end);

    // ž: šum, který bzučí v rytmu hlasu
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const nf = c.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 3000;
    nf.Q.value = 1.4;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, rEnd - 0.06);
    ng.gain.linearRampToValueAtTime(0.75, rEnd + 0.08);
    ng.gain.setValueAtTime(0.75, end - 0.18);
    ng.gain.linearRampToValueAtTime(0.0001, end);
    const buzz = c.createGain();
    buzz.gain.value = 0.6;
    const depth = c.createGain();
    depth.gain.value = 0.4;
    voice.connect(depth).connect(buzz.gain);
    n.connect(nf).connect(buzz).connect(ng).connect(this.master);
    n.start(t);
    n.stop(end);
  }
  sock() {
    this.tone(500, 0.35, { type: 'square', vol: 0.1, to: 120 });
  }
  tap() {
    this.burst(900, 0.07, 0.5);
    this.tone(260, 0.07, { vol: 0.2 });
  }
  pop() {
    this.tone(280, 0.16, { vol: 0.35, to: 900 });
  }
  low() {
    this.tone(660, 0.09, { type: 'square', vol: 0.05 });
    this.tone(520, 0.12, { type: 'square', vol: 0.05, at: 0.13 });
  }
  empty() {
    this.tone(300, 0.6, { type: 'sawtooth', vol: 0.1, to: 60 });
  }
  charged() {
    this.tone(700, 0.09, { vol: 0.15 });
    this.tone(1050, 0.14, { vol: 0.15, at: 0.09 });
  }
  bark() {
    for (const at of [0, 0.17]) this.tone(420, 0.1, { type: 'sawtooth', vol: 0.13, to: 190, at });
  }
  step() {
    this.tone(95, 0.12, { type: 'sine', vol: 0.55, to: 48 });
  }
  boss() {
    [196, 185, 175, 131].forEach((f, i) => this.tone(f, 0.2, { type: 'square', vol: 0.09, at: i * 0.16 }));
  }
  bump() {
    this.tone(180, 0.18, { type: 'square', vol: 0.12, to: 320 });
  }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, { vol: 0.2, at: i * 0.1 }));
  }
  star(i: number) {
    this.tone([523, 587, 659, 784, 1047][i] ?? 523, 0.35, { vol: 0.22 });
  }
  sad() {
    [392, 370, 349, 262].forEach((f, i) => this.tone(f, 0.3, { vol: 0.16, at: i * 0.24 }));
  }
}
