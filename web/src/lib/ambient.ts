/** Procedural ambient soundscapes (no audio files). */
export class Ambient {
  private ctx: AudioContext | null = null;
  private nodes: AudioScheduledSourceNode[] = [];
  private master: GainNode | null = null;

  play(mode: 'off' | 'rain' | 'bowl') {
    this.stop();
    if (mode === 'off') return;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx ??= new AC();
    const ctx = this.ctx!;
    if (ctx.state === 'suspended') ctx.resume();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.1, ctx.currentTime + 1.5);
    master.connect(ctx.destination);
    this.master = master;

    if (mode === 'rain') {
      const len = 2 * ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.02) * 0.18;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 700;
      src.connect(f).connect(master);
      src.start();
      this.nodes.push(src);
    } else {
      [196, 392, 588].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.value = 0.22 / (i + 1);
        lfo.frequency.value = 0.1 + i * 0.05;
        lg.gain.value = 0.05 / (i + 1);
        lfo.connect(lg).connect(g.gain);
        o.connect(g).connect(master);
        o.start();
        lfo.start();
        this.nodes.push(o, lfo);
      });
    }
  }

  stop() {
    const ctx = this.ctx;
    if (this.master && ctx) {
      const m = this.master;
      m.gain.cancelScheduledValues(ctx.currentTime);
      m.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      const nodes = this.nodes;
      setTimeout(() => {
        nodes.forEach((n) => {
          try {
            n.stop();
            n.disconnect();
          } catch {}
        });
        m.disconnect();
      }, 800);
    }
    this.nodes = [];
    this.master = null;
  }
}
