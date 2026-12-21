import { LOOK } from '../data/visuals';
import type { BattleEvent } from '../sim/battle';

interface Tone { f0: number; f1: number; dur: number; type: OscillatorType; gain: number; delay?: number }

/** Small synthesised sound set. No files; silent until the first user gesture. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly last = new Map<string, number>();

  constructor(private readonly volume: () => number) {}

  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.out = this.ctx.createGain();
        this.out.connect(this.ctx.destination);
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.4, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.refresh();
  }
  refresh(): void { if (this.out) this.out.gain.value = this.volume() * 0.5; }

  /** Limits each sound to one per `gap` seconds so crowds do not turn into noise. */
  private allow(key: string, gap: number): boolean {
    if (!this.ctx || this.volume() === 0) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(key) ?? -1) < gap) return false;
    this.last.set(key, now);
    return true;
  }
  private tone(t: Tone): void {
    const c = this.ctx!, at = c.currentTime + (t.delay ?? 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = t.type; o.frequency.setValueAtTime(t.f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, t.f1), at + t.dur);
    g.gain.setValueAtTime(t.gain, at); g.gain.exponentialRampToValueAtTime(0.0008, at + t.dur);
    o.connect(g).connect(this.out!); o.start(at); o.stop(at + t.dur + 0.02);
  }
  private hiss(dur: number, freq: number, gain: number, delay = 0): void {
    const c = this.ctx!, at = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    s.connect(f).connect(g).connect(this.out!); s.start(at); s.stop(at + dur);
  }

  ui(kind: 'tap' | 'deny' | 'reveal' | 'reward'): void {
    if (!this.allow(`ui_${kind}`, 0.04)) return;
    if (kind === 'tap') this.tone({ f0: 520, f1: 700, dur: 0.07, type: 'triangle', gain: 0.25 });
    if (kind === 'deny') this.tone({ f0: 190, f1: 130, dur: 0.12, type: 'square', gain: 0.1 });
    const notes = kind === 'reveal' ? [392, 494, 587, 784] : kind === 'reward' ? [523, 659, 784] : [];
    notes.forEach((f, i) => this.tone({ f0: f, f1: f, dur: 0.22, type: 'triangle', gain: 0.22, delay: i * 0.08 }));
  }

  battle(e: BattleEvent): void {
    if (!this.ctx) return;
    switch (e.type) {
      case 'spawn': if (e.side === 'ally' && this.allow('spawn', 0.05)) { this.tone({ f0: 220, f1: 440, dur: 0.12, type: 'triangle', gain: 0.3 }); this.hiss(0.08, 900, 0.12); } return;
      case 'shot': if (this.allow('shot', 0.07)) {
        const s = LOOK[e.def].shot;
        if (s === 'shell') { this.tone({ f0: 170, f1: 55, dur: 0.16, type: 'sine', gain: 0.4 }); this.hiss(0.1, 500, 0.2); }
        else if (s === 'bolt') this.tone({ f0: 1500, f1: 240, dur: 0.1, type: 'sawtooth', gain: 0.08 });
        else this.tone({ f0: 700, f1: 320, dur: 0.1, type: 'triangle', gain: 0.13 });
      } return;
      case 'hit': if (e.melee && this.allow('hit', 0.06)) { this.hiss(0.06, 1500, 0.22); this.tone({ f0: 240, f1: 90, dur: 0.07, type: 'square', gain: 0.07 }); } return;
      case 'block': if (this.allow('block', 0.08)) { this.tone({ f0: 1250, f1: 980, dur: 0.16, type: 'triangle', gain: 0.22 }); this.tone({ f0: 1870, f1: 1500, dur: 0.1, type: 'sine', gain: 0.1 }); } return;
      case 'chain': if (this.allow('chain', 0.1)) this.hiss(0.12, 3800, 0.2); return;
      case 'death': if (this.allow('death', 0.09)) this.tone({ f0: 260, f1: 60, dur: 0.2, type: 'sawtooth', gain: 0.09 }); return;
      case 'base_hit': if (this.allow('base', 0.12)) { this.tone({ f0: 110, f1: 45, dur: 0.2, type: 'sine', gain: 0.4 }); this.hiss(0.12, 350, 0.2); } return;
      case 'telegraph': if (this.allow('tele', 0.3)) [0, 0.2, 0.4].forEach((d) => this.tone({ f0: 420, f1: 400, dur: 0.11, type: 'square', gain: 0.1, delay: d })); return;
      case 'boss': this.tone({ f0: 90, f1: 60, dur: 0.8, type: 'sawtooth', gain: 0.22 }); this.tone({ f0: 135, f1: 80, dur: 0.8, type: 'sawtooth', gain: 0.14 }); return;
      case 'ulti_ready': case 'ulti_trial': this.tone({ f0: 660, f1: 990, dur: 0.3, type: 'sine', gain: 0.2 }); return;
      case 'ulti_cast': this.tone({ f0: 70, f1: 420, dur: 0.75, type: 'sawtooth', gain: 0.13 }); this.hiss(0.38, 700, 0.15); return;
      case 'ulti_blast': this.tone({ f0: 130, f1: 30, dur: 0.55, type: 'sine', gain: 0.65 }); this.hiss(0.35, 420, 0.45); return;
      case 'grant': case 'wallet_up': this.ui('reward'); return;
      case 'end': if (e.outcome === 'win') [523, 659, 784, 1047].forEach((f, i) => this.tone({ f0: f, f1: f, dur: 0.3, type: 'triangle', gain: 0.25, delay: i * 0.12 }));
        else if (e.outcome === 'lose') [330, 262, 196].forEach((f, i) => this.tone({ f0: f, f1: f * 0.97, dur: 0.35, type: 'triangle', gain: 0.22, delay: i * 0.16 })); return;
      default: return;
    }
  }
}
