import type { Settings } from '../meta/profile';
import type { ComboId } from '../data/combos';
import type { UnitId } from '../data/types';
import { TRACKS, barEvents, barSeconds, trackSeconds, type Drum, type Track, type Voice } from './music';

type Ctx = BaseAudioContext;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Everything that makes sound is built here, for the live context and for offline rendering alike. */
class Synth {
  private readonly noise: AudioBuffer;
  constructor(readonly ctx: Ctx) {
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let s = 22222;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  }

  env(out: AudioNode, at: number, peak: number, attack: number, hold: number, release: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.setValueAtTime(peak, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    g.connect(out);
    return g;
  }
  osc(out: AudioNode, type: OscillatorType, f0: number, f1: number, at: number, dur: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(12, f1), at + dur);
    o.connect(out); o.start(at); o.stop(at + dur + 0.03);
    return o;
  }
  hiss(out: AudioNode, type: BiquadFilterType, f0: number, f1: number, q: number, at: number, dur: number): void {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + dur);
    s.connect(f).connect(out); s.start(at, (at * 7.3) % 0.9); s.stop(at + dur + 0.02);
  }
  low(out: AudioNode, f0: number, f1: number, at: number, dur: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), at + dur);
    f.connect(out);
    return f;
  }

  note(out: AudioNode, voice: Voice, midi: number, at: number, dur: number, gain: number): void {
    const f = hz(midi);
    switch (voice) {
      case 'marimba': {
        this.osc(this.env(out, at, gain, 0.003, 0, 0.5), 'sine', f, f, at, 0.52);
        this.osc(this.env(out, at, gain * 0.22, 0.002, 0, 0.12), 'sine', f * 4, f * 4, at, 0.14);
        return;
      }
      case 'pluck': this.osc(this.low(this.env(out, at, gain, 0.004, 0, 0.36), f * 7, f * 1.4, at, 0.2), 'triangle', f, f, at, 0.4); return;
      case 'bell':
        this.osc(this.env(out, at, gain, 0.002, 0, 1.5), 'sine', f, f, at, 1.5);
        this.osc(this.env(out, at, gain * 0.35, 0.002, 0, 0.7), 'sine', f * 2.76, f * 2.76, at, 0.7);
        this.osc(this.env(out, at, gain * 0.14, 0.002, 0, 0.25), 'sine', f * 5.4, f * 5.4, at, 0.25);
        return;
      case 'bass': this.osc(this.low(this.env(out, at, gain, 0.008, Math.max(0, dur * 0.5), 0.16), 620, 240, at, dur + 0.16), 'triangle', f, f, at, dur * 0.5 + 0.2); return;
      case 'pad': {
        const g = this.env(out, at, gain * 0.5, Math.min(0.5, dur * 0.3), dur * 0.45, dur * 0.4), l = this.low(g, 500, 900, at, dur);
        this.osc(l, 'sawtooth', f, f, at, dur * 1.15, -6); this.osc(l, 'sawtooth', f, f, at, dur * 1.15, 7);
        return;
      }
      case 'strings': {
        const g = this.env(out, at, gain * 0.6, 0.05, Math.max(0.02, dur * 0.7), 0.18), l = this.low(g, 900, 1500, at, dur);
        this.osc(l, 'sawtooth', f, f, at, dur + 0.2, -4); this.osc(l, 'sawtooth', f, f, at, dur + 0.2, 5);
        return;
      }
      case 'horn': {
        const g = this.env(out, at, gain * 0.7, 0.04, Math.max(0.02, dur * 0.75), 0.16);
        this.osc(this.low(g, 500, 1700, at, 0.12, 1.2), 'sawtooth', f, f, at, dur + 0.2);
        this.osc(this.env(out, at, gain * 0.4, 0.03, dur * 0.7, 0.14), 'triangle', f, f, at, dur + 0.16);
        return;
      }
      case 'flute': {
        const g = this.env(out, at, gain, 0.07, Math.max(0.02, dur * 0.75), 0.22), o = this.osc(g, 'sine', f, f, at, dur + 0.28);
        const lfo = this.ctx.createOscillator(), d = this.ctx.createGain();
        lfo.frequency.value = 5; d.gain.setValueAtTime(0, at); d.gain.linearRampToValueAtTime(f * 0.008, at + 0.35);
        lfo.connect(d).connect(o.frequency); lfo.start(at); lfo.stop(at + dur + 0.3);
        this.osc(this.env(out, at, gain * 0.16, 0.05, dur * 0.6, 0.2), 'triangle', f * 2, f * 2, at, dur + 0.2);
        this.hiss(this.env(out, at, gain * 0.1, 0.03, 0, 0.12), 'bandpass', f * 2, f * 2, 3, at, 0.16);
        return;
      }
      case 'choir': {
        const g = this.env(out, at, gain, dur * 0.25, dur * 0.4, dur * 0.35);
        for (const [m, v] of [[1, 1], [2, 0.3], [3, 0.16]] as const) { const h = this.ctx.createGain(); h.gain.value = v; h.connect(g); this.osc(h, 'sine', f * m, f * m, at, dur, m * 3); }
      }
    }
  }

  drum(out: AudioNode, d: Drum, at: number, v: number): void {
    switch (d) {
      case 'kick': this.osc(this.env(out, at, 0.62 * v, 0.002, 0.01, 0.2), 'sine', 135, 44, at, 0.2); return;
      case 'tom': this.osc(this.env(out, at, 0.42 * v, 0.002, 0.01, 0.26), 'sine', 190, 88, at, 0.26); return;
      case 'hand': this.osc(this.env(out, at, 0.34 * v, 0.002, 0, 0.14), 'sine', 330, 190, at, 0.14); this.hiss(this.env(out, at, 0.1 * v, 0.001, 0, 0.04), 'bandpass', 1800, 900, 1, at, 0.05); return;
      case 'shaker': this.hiss(this.env(out, at, 0.055 * v, 0.008, 0, 0.05), 'highpass', 6000, 6000, 0.5, at, 0.07); return;
      case 'click': this.osc(this.env(out, at, 0.13 * v, 0.001, 0, 0.05), 'triangle', 1500, 1100, at, 0.05); return;
      case 'clap': this.hiss(this.env(out, at, 0.2 * v, 0.002, 0.01, 0.11), 'bandpass', 1500, 1100, 1.1, at, 0.14); return;
      case 'wave': this.hiss(this.env(out, at, 0.2 * v, 0.6, 0.1, 1.4), 'lowpass', 500, 900, 0.5, at, 2.1);
    }
  }
}

export type Cue =
  | 'ui_hover' | 'ui_click' | 'ui_back' | 'ui_error' | 'place' | 'select' | 'upgrade' | 'molt_start' | 'molt_finish' | 'sell' | 'coin' | 'wave_start' | 'wave_clear'
  | 'leak' | 'horn' | 'boss_warning' | 'boss_phase' | 'boss_death' | 'victory' | 'defeat' | 'summon_charge' | 'summon_reveal_common' | 'summon_reveal_rare' | 'summon_reveal_mythic'
  | 'atk_brawler' | 'atk_guard' | 'atk_artillery' | 'atk_hexer' | 'atk_frost' | 'atk_sand' | 'atk_storm' | 'atk_eclipse'
  | 'atk_spitter' | 'atk_miner' | 'atk_drummer' | 'atk_netter' | 'atk_jeweler' | 'atk_boomer' | 'atk_lava' | 'atk_hunter' | 'atk_coral' | 'atk_bubble' | 'atk_urchin'
  | 'atk_mirror' | 'atk_brood' | 'atk_whirl' | 'atk_prism' | 'atk_hourglass' | 'atk_ronin' | 'atk_beacon' | 'atk_leviathan' | 'atk_abyss'
  | 'foe_ink' | 'foe_cling' | 'foe_ember' | 'foe_leap' | 'foe_raise' | 'foe_shed' | 'foe_steal'
  | 'land_vent' | 'land_warn' | 'land_gate' | 'land_tide' | 'land_wind' | 'land_root' | 'land_bolt' | 'land_rock'
  | 'cast_time' | 'cast_devour' | 'cast_hole' | 'cast_flash'
  | `combo_${ComboId}` | 'hit_pop' | 'hit_mine' | 'hit_net' | 'hit_lava'
  | 'hit_shell' | 'hit_acid' | 'hit_ice' | 'hit_eclipse' | 'foe_death' | 'split' | 'shield_up' | 'star';

type Bus = 'ui' | 'combat';
interface CueDef { bus: Bus; gap: number; gain: number; play: (s: Synth, out: AudioNode, at: number, p: number) => void }
const chime = (notes: number[], step: number, voice: Voice, g: number) => (s: Synth, o: AudioNode, at: number) => notes.forEach((n, i) => s.note(o, voice, n, at + i * step, step * 1.6, g));

/** `p` is a small pitch factor, so repeated hits do not sound stamped. */
export const CUES: Record<Cue, CueDef> = {
  ui_hover: { bus: 'ui', gap: 0.05, gain: 0.35, play: (s, o, t) => s.osc(s.env(o, t, 0.12, 0.002, 0, 0.04), 'triangle', 880, 940, t, 0.04) },
  ui_click: { bus: 'ui', gap: 0.04, gain: 0.8, play: (s, o, t) => { s.osc(s.env(o, t, 0.3, 0.002, 0, 0.07), 'triangle', 520, 760, t, 0.07); s.hiss(s.env(o, t, 0.1, 0.001, 0, 0.02), 'bandpass', 2600, 2000, 1, t, 0.03); } },
  ui_back: { bus: 'ui', gap: 0.04, gain: 0.8, play: (s, o, t) => s.osc(s.env(o, t, 0.28, 0.002, 0, 0.09), 'triangle', 620, 380, t, 0.09) },
  ui_error: { bus: 'ui', gap: 0.12, gain: 0.7, play: (s, o, t) => { for (const d of [0, 0.09]) s.osc(s.low(s.env(o, t + d, 0.3, 0.004, 0.02, 0.06), 900, 600, t + d, 0.08), 'square', 185, 160, t + d, 0.08); } },
  place: { bus: 'ui', gap: 0.05, gain: 0.95, play: (s, o, t) => { s.osc(s.env(o, t, 0.5, 0.002, 0.01, 0.14), 'sine', 210, 85, t, 0.15); s.hiss(s.env(o, t, 0.28, 0.002, 0, 0.12), 'lowpass', 1600, 350, 0.7, t, 0.13); s.note(o, 'marimba', 67, t + 0.05, 0.2, 0.25); } },
  select: { bus: 'ui', gap: 0.05, gain: 0.7, play: (s, o, t) => s.note(o, 'marimba', 74, t, 0.2, 0.32) },
  upgrade: { bus: 'ui', gap: 0.08, gain: 0.9, play: chime([67, 71, 74, 79], 0.055, 'marimba', 0.34) },
  molt_start: { bus: 'ui', gap: 0.1, gain: 0.95, play: (s, o, t) => { for (let i = 0; i < 5; i++) s.hiss(s.env(o, t + i * 0.035, 0.34, 0.001, 0, 0.03), 'bandpass', 2400 - i * 260, 900, 2.4, t + i * 0.035, 0.04); s.osc(s.env(o, t, 0.3, 0.002, 0, 0.2), 'triangle', 160, 70, t, 0.2); } },
  molt_finish: { bus: 'ui', gap: 0.1, gain: 0.9, play: chime([62, 69, 74, 78, 81], 0.06, 'bell', 0.17) },
  sell: { bus: 'ui', gap: 0.08, gain: 0.85, play: (s, o, t) => { s.hiss(s.env(o, t, 0.2, 0.01, 0, 0.14), 'bandpass', 900, 2600, 1, t, 0.15); s.note(o, 'bell', 83, t + 0.08, 0.2, 0.12); s.note(o, 'bell', 88, t + 0.14, 0.2, 0.12); } },
  coin: { bus: 'ui', gap: 0.06, gain: 0.7, play: (s, o, t) => { s.note(o, 'bell', 88, t, 0.2, 0.13); s.note(o, 'bell', 93, t + 0.06, 0.3, 0.13); } },
  wave_start: { bus: 'ui', gap: 0.4, gain: 0.85, play: (s, o, t) => { s.note(o, 'horn', 55, t, 0.22, 0.4); s.note(o, 'horn', 62, t + 0.2, 0.42, 0.42); s.drum(o, 'tom', t, 1); s.drum(o, 'tom', t + 0.2, 1); } },
  wave_clear: { bus: 'ui', gap: 0.4, gain: 0.8, play: chime([72, 76, 79], 0.09, 'marimba', 0.34) },
  leak: { bus: 'ui', gap: 0.18, gain: 1, play: (s, o, t) => { s.osc(s.env(o, t, 0.55, 0.003, 0.03, 0.3), 'sine', 150, 48, t, 0.32); s.osc(s.low(s.env(o, t, 0.2, 0.004, 0.05, 0.16), 1100, 300, t, 0.2), 'square', 233, 196, t, 0.2); } },
  horn: { bus: 'ui', gap: 0.5, gain: 1, play: (s, o, t) => { s.note(o, 'horn', 50, t, 0.42, 0.55); s.note(o, 'horn', 57, t + 0.02, 0.4, 0.34); s.hiss(s.env(o, t + 0.12, 0.5, 0.06, 0.05, 0.7), 'lowpass', 2600, 280, 0.6, t + 0.12, 0.8); } },
  boss_warning: { bus: 'ui', gap: 0.4, gain: 0.95, play: (s, o, t) => { for (const d of [0, 0.22, 0.44]) { s.osc(s.low(s.env(o, t + d, 0.3, 0.006, 0.07, 0.07), 1400, 900, t + d, 0.14), 'sawtooth', 311, 294, t + d, 0.14); s.drum(o, 'kick', t + d, 0.9); } } },
  boss_phase: { bus: 'ui', gap: 0.3, gain: 1, play: (s, o, t) => { s.osc(s.env(o, t, 0.6, 0.004, 0.04, 0.5), 'sine', 120, 36, t, 0.55); s.hiss(s.env(o, t, 0.4, 0.004, 0.02, 0.4), 'lowpass', 1700, 160, 0.8, t, 0.45); s.note(o, 'strings', 43, t, 0.5, 0.4); } },
  boss_death: { bus: 'ui', gap: 1, gain: 1, play: (s, o, t) => { for (let i = 0; i < 7; i++) s.hiss(s.env(o, t + i * 0.09, 0.4 - i * 0.04, 0.002, 0, 0.1), 'bandpass', 1500 - i * 170, 350, 1.2, t + i * 0.09, 0.12); s.osc(s.env(o, t, 0.6, 0.004, 0.1, 0.8), 'sine', 170, 30, t, 0.9); chime([62, 66, 69, 74], 0.11, 'horn', 0.24)(s, o, t + 0.6); } },
  victory: { bus: 'ui', gap: 2, gain: 0.9, play: (s, o, t) => {
    ([[62, 0], [66, 0.16], [69, 0.32], [74, 0.48], [73, 0.96], [74, 1.12], [78, 1.28], [81, 1.6]] as const).forEach(([n, d]) => s.note(o, 'horn', n, t + d, 0.3, 0.3));
    ([[50, 0], [57, 0.48], [55, 0.96], [57, 1.28], [62, 1.6]] as const).forEach(([n, d]) => s.note(o, 'bass', n - 12, t + d, 0.45, 0.6));
    for (const n of [62, 66, 69, 74, 78]) s.note(o, 'bell', n + 12, t + 1.6 + (n - 62) * 0.02, 1.5, 0.11);
    for (const d of [0, 0.48, 0.96, 1.28, 1.6]) s.drum(o, 'kick', t + d, 1);
    for (const n of [62, 69, 74]) s.note(o, 'pad', n, t + 1.6, 2, 0.3);
  } },
  defeat: { bus: 'ui', gap: 2, gain: 0.85, play: (s, o, t) => {
    ([[69, 0], [65, 0.42], [64, 0.84], [62, 1.26]] as const).forEach(([n, d]) => s.note(o, 'flute', n, t + d, 0.5, 0.36));
    ([[50, 0], [46, 0.84], [45, 1.68], [38, 2.1]] as const).forEach(([n, d]) => s.note(o, 'bass', n, t + d, 0.8, 0.5));
    for (const n of [50, 57, 62, 65]) s.note(o, 'pad', n, t + 1.26, 2.2, 0.24);
  } },
  summon_charge: { bus: 'ui', gap: 0.4, gain: 0.85, play: (s, o, t) => { s.osc(s.low(s.env(o, t, 0.3, 0.5, 0.1, 0.2), 400, 2600, t, 0.8), 'sawtooth', 98, 392, t, 0.8); s.hiss(s.env(o, t, 0.22, 0.5, 0.1, 0.15), 'bandpass', 500, 3600, 1.2, t, 0.8); } },
  summon_reveal_common: { bus: 'ui', gap: 0.1, gain: 0.85, play: chime([67, 72, 76], 0.07, 'marimba', 0.36) },
  summon_reveal_rare: { bus: 'ui', gap: 0.1, gain: 0.9, play: chime([69, 73, 76, 81, 85], 0.07, 'bell', 0.2) },
  summon_reveal_mythic: { bus: 'ui', gap: 0.4, gain: 1, play: (s, o, t) => { chime([62, 69, 74, 78, 81, 86], 0.09, 'bell', 0.2)(s, o, t); for (const n of [50, 57, 62, 66]) s.note(o, 'choir', n, t, 2.2, 0.2); s.osc(s.env(o, t, 0.5, 0.01, 0.1, 0.9), 'sine', 73, 36, t, 1); } },
  star: { bus: 'ui', gap: 0.1, gain: 0.85, play: (s, o, t, p) => { s.note(o, 'bell', 81 + Math.round(p), t, 0.4, 0.2); s.note(o, 'bell', 88 + Math.round(p), t + 0.05, 0.4, 0.14); } },

  atk_brawler: { bus: 'combat', gap: 0.03, gain: 0.5, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.4, 0.001, 0, 0.035), 'bandpass', 2300 * p, 1300, 2, t, 0.05); s.osc(s.env(o, t, 0.3, 0.001, 0, 0.06), 'triangle', 420 * p, 190, t, 0.06); } },
  atk_guard: { bus: 'combat', gap: 0.03, gain: 0.5, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.5, 0.002, 0, 0.13), 'sine', 190 * p, 95, t, 0.13); s.hiss(s.env(o, t, 0.2, 0.004, 0, 0.1), 'lowpass', 1200, 400, 0.8, t, 0.11); } },
  atk_artillery: { bus: 'combat', gap: 0.04, gain: 0.6, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.6, 0.002, 0.01, 0.16), 'sine', 165 * p, 52, t, 0.18); s.hiss(s.env(o, t, 0.28, 0.001, 0, 0.1), 'lowpass', 1500, 300, 0.7, t, 0.12); } },
  atk_hexer: { bus: 'combat', gap: 0.04, gain: 0.45, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.4, 0.006, 0, 0.1), 'sine', 240 * p, 560, t, 0.1); s.osc(s.env(o, t + 0.07, 0.26, 0.004, 0, 0.07), 'sine', 520 * p, 300, t + 0.07, 0.07); } },
  atk_frost: { bus: 'combat', gap: 0.04, gain: 0.42, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.22, 0.001, 0, 0.22), 'sine', 1660 * p, 1640 * p, t, 0.22); s.osc(s.env(o, t, 0.12, 0.001, 0, 0.12), 'sine', 2790 * p, 2790 * p, t, 0.12); s.hiss(s.env(o, t, 0.1, 0.001, 0, 0.05), 'highpass', 5000, 5000, 0.7, t, 0.06); } },
  atk_sand: { bus: 'combat', gap: 0.03, gain: 0.42, play: (s, o, t, p) => s.hiss(s.env(o, t, 0.5, 0.001, 0, 0.06), 'bandpass', 5200 * p, 1500, 1.6, t, 0.07) },
  atk_storm: { bus: 'combat', gap: 0.05, gain: 0.5, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.5, 0.001, 0.01, 0.1), 'highpass', 2400 * p, 900, 1.4, t, 0.12); s.osc(s.low(s.env(o, t, 0.2, 0.001, 0, 0.09), 4200, 900, t, 0.1), 'sawtooth', 1250 * p, 160, t, 0.09); } },
  atk_eclipse: { bus: 'combat', gap: 0.05, gain: 0.6, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.5, 0.02, 0.02, 0.28), 'sine', 92 * p, 58, t, 0.32); s.note(o, 'bell', 79, t + 0.02, 0.3, 0.09); } },
  atk_spitter: { bus: 'combat', gap: 0.05, gain: 0.3, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.34, 0.004, 0, 0.07), 'bandpass', 1500 * p, 3200, 1.4, t, 0.08); s.osc(s.env(o, t, 0.14, 0.002, 0, 0.05), 'sine', 720 * p, 1100, t, 0.05); } },
  atk_miner: { bus: 'combat', gap: 0.08, gain: 0.45, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.4, 0.002, 0, 0.09), 'sine', 170 * p, 80, t, 0.1); s.osc(s.env(o, t + 0.09, 0.16, 0.001, 0, 0.04), 'square', 1250 * p, 1250 * p, t + 0.09, 0.04); } },
  atk_drummer: { bus: 'combat', gap: 0.12, gain: 0.42, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.55, 0.002, 0.01, 0.17), 'sine', 175 * p, 78, t, 0.18); s.hiss(s.env(o, t, 0.12, 0.001, 0, 0.04), 'bandpass', 900, 500, 1, t, 0.05); } },
  atk_netter: { bus: 'combat', gap: 0.06, gain: 0.45, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.4, 0.03, 0.02, 0.12), 'bandpass', 600 * p, 2100, 1.1, t, 0.18); } },
  atk_jeweler: { bus: 'combat', gap: 0.1, gain: 0.4, play: (s, o, t) => { s.note(o, 'bell', 88, t, 0.2, 0.12); s.note(o, 'bell', 95, t + 0.05, 0.2, 0.1); } },
  atk_boomer: { bus: 'combat', gap: 0.05, gain: 0.42, play: (s, o, t, p) => { for (const d of [0, 0.075, 0.15]) s.hiss(s.env(o, t + d, 0.26, 0.012, 0, 0.05), 'bandpass', 900 * p, 1700, 2.2, t + d, 0.07); } },
  atk_lava: { bus: 'combat', gap: 0.06, gain: 0.5, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.5, 0.01, 0.02, 0.2), 'sine', 110 * p, 60, t, 0.24); s.hiss(s.env(o, t, 0.3, 0.02, 0.02, 0.16), 'lowpass', 900, 260, 1.4, t, 0.22); } },
  atk_hunter: { bus: 'combat', gap: 0.05, gain: 0.46, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.34, 0.001, 0, 0.1), 'triangle', 330 * p, 150, t, 0.1); s.hiss(s.env(o, t + 0.02, 0.3, 0.002, 0, 0.08), 'highpass', 2600, 1800, 0.8, t + 0.02, 0.09); } },
  atk_coral: { bus: 'combat', gap: 0.06, gain: 0.36, play: (s, o, t, p) => { s.note(o, 'marimba', 76 + Math.round((p - 1) * 40), t, 0.2, 0.26); s.hiss(s.env(o, t, 0.1, 0.002, 0, 0.05), 'highpass', 3400, 3000, 0.7, t, 0.06); } },
  atk_bubble: { bus: 'combat', gap: 0.08, gain: 0.44, play: (s, o, t, p) => { for (const [d, f] of [[0, 260], [0.08, 340], [0.15, 450]] as const) s.osc(s.env(o, t + d, 0.28, 0.01, 0, 0.07), 'sine', f * p, f * 1.7 * p, t + d, 0.08); } },
  atk_urchin: { bus: 'combat', gap: 0.05, gain: 0.42, play: (s, o, t, p) => { for (const d of [0, 0.02, 0.045]) s.hiss(s.env(o, t + d, 0.3, 0.001, 0, 0.04), 'bandpass', 3400 * p, 1500, 3, t + d, 0.05); } },
  atk_mirror: { bus: 'combat', gap: 0.06, gain: 0.36, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.22, 0.001, 0, 0.12), 'sine', 1180 * p, 1180 * p, t, 0.13); s.hiss(s.env(o, t, 0.2, 0.001, 0, 0.04), 'bandpass', 2600, 1600, 2, t, 0.05); } },
  atk_brood: { bus: 'combat', gap: 0.15, gain: 0.42, play: (s, o, t, p) => { for (const [d, f] of [[0, 380], [0.07, 470], [0.14, 570]] as const) s.osc(s.env(o, t + d, 0.24, 0.004, 0, 0.05), 'triangle', f * p, f * 0.8 * p, t + d, 0.06); } },
  atk_whirl: { bus: 'combat', gap: 0.1, gain: 0.5, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.42, 0.12, 0.1, 0.4), 'bandpass', 420 * p, 1500, 1.6, t, 0.62); s.osc(s.env(o, t, 0.3, 0.06, 0.1, 0.35), 'sine', 130 * p, 70, t, 0.5); } },
  atk_prism: { bus: 'combat', gap: 0.35, gain: 0.2, play: (s, o, t, p) => { s.osc(s.low(s.env(o, t, 0.26, 0.05, 0.12, 0.22), 2600, 1500, t, 0.3), 'sawtooth', 440 * p, 452 * p, t, 0.4); s.osc(s.env(o, t, 0.12, 0.05, 0.12, 0.2), 'sine', 1320 * p, 1330 * p, t, 0.38); } },
  atk_hourglass: { bus: 'combat', gap: 0.08, gain: 0.34, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.34, 0.003, 0.01, 0.09), 'highpass', 4200 * p, 2600, 0.8, t, 0.11); s.osc(s.env(o, t, 0.16, 0.001, 0, 0.05), 'triangle', 900 * p, 700, t, 0.05); } },
  atk_ronin: { bus: 'combat', gap: 0.05, gain: 0.5, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.5, 0.008, 0.01, 0.12), 'bandpass', 1400 * p, 5200, 1.8, t, 0.15); s.osc(s.env(o, t + 0.03, 0.14, 0.001, 0, 0.2), 'sine', 2100 * p, 2060 * p, t + 0.03, 0.2); } },
  atk_beacon: { bus: 'combat', gap: 0.5, gain: 0.26, play: (s, o, t) => { s.note(o, 'bell', 83, t, 0.4, 0.14); s.osc(s.env(o, t, 0.1, 0.06, 0.1, 0.3), 'sine', 494, 494, t, 0.46); } },
  atk_leviathan: { bus: 'combat', gap: 0.3, gain: 0.62, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.5, 0.25, 0.25, 0.7), 'lowpass', 500 * p, 1500, 0.9, t, 1.2); s.osc(s.env(o, t, 0.5, 0.05, 0.15, 0.5), 'sine', 82 * p, 48, t, 0.7); } },
  atk_abyss: { bus: 'combat', gap: 0.08, gain: 0.5, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.46, 0.03, 0.02, 0.2), 'sine', 70 * p, 150, t, 0.24); s.osc(s.low(s.env(o, t, 0.16, 0.02, 0, 0.16), 900, 300, t, 0.2), 'sawtooth', 98 * p, 74, t, 0.2); } },
  foe_ink: { bus: 'combat', gap: 0.12, gain: 0.46, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.5, 0.004, 0.01, 0.14), 'lowpass', 1500 * p, 300, 1.2, t, 0.18); s.osc(s.env(o, t, 0.34, 0.004, 0, 0.12), 'sine', 300 * p, 90, t, 0.14); } },
  foe_cling: { bus: 'combat', gap: 0.12, gain: 0.42, play: (s, o, t, p) => { for (const [d, f] of [[0, 520], [0.05, 390], [0.1, 300]] as const) s.osc(s.env(o, t + d, 0.24, 0.003, 0, 0.05), 'square', f * p, f * 0.8, t + d, 0.05); s.hiss(s.env(o, t + 0.12, 0.3, 0.002, 0, 0.08), 'bandpass', 1800 * p, 700, 2, t + 0.12, 0.1); } },
  foe_ember: { bus: 'combat', gap: 0.12, gain: 0.5, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.5, 0.003, 0.01, 0.2), 'sine', 130 * p, 48, t, 0.24); s.hiss(s.env(o, t, 0.36, 0.004, 0.02, 0.24), 'lowpass', 1100 * p, 260, 0.9, t, 0.3); } },
  foe_leap: { bus: 'combat', gap: 0.1, gain: 0.3, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.26, 0.004, 0, 0.13), 'sine', 240 * p, 620, t, 0.14); } },
  foe_raise: { bus: 'combat', gap: 0.2, gain: 0.44, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.26, 0.08, 0.06, 0.24), 'triangle', 130 * p, 262, t, 0.4); s.osc(s.env(o, t + 0.05, 0.14, 0.08, 0.05, 0.24), 'triangle', 154 * p, 311, t + 0.05, 0.4); } },
  foe_shed: { bus: 'combat', gap: 0.2, gain: 0.6, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.5, 0.001, 0.01, 0.16), 'bandpass', 900 * p, 260, 0.8, t, 0.2); s.osc(s.env(o, t, 0.5, 0.002, 0.01, 0.2), 'sine', 96 * p, 44, t, 0.24); s.hiss(s.env(o, t + 0.13, 0.26, 0.001, 0, 0.08), 'bandpass', 1500 * p, 600, 1.2, t + 0.13, 0.1); } },
  foe_steal: { bus: 'ui', gap: 0.2, gain: 0.5, play: (s, o, t) => { for (const [d, n] of [[0, 88], [0.07, 83], [0.14, 76]] as const) s.note(o, 'bell', n, t + d, 0.32, 0.12); s.hiss(s.env(o, t + 0.05, 0.2, 0.02, 0, 0.14), 'bandpass', 2600, 900, 1.4, t + 0.05, 0.18); } },
  land_warn: { bus: 'combat', gap: 0.5, gain: 0.4, play: (s, o, t) => { for (let i = 0; i < 3; i++) s.osc(s.env(o, t + i * 0.16, 0.3, 0.02, 0.03, 0.1), 'sine', 70 + i * 16, 110 + i * 22, t + i * 0.16, 0.14); s.hiss(s.env(o, t, 0.16, 0.2, 0.1, 0.3), 'lowpass', 300, 900, 0.8, t, 0.55); } },
  land_vent: { bus: 'combat', gap: 0.2, gain: 0.66, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.6, 0.003, 0.03, 0.36), 'sine', 110 * p, 34, t, 0.42); s.hiss(s.env(o, t, 0.5, 0.004, 0.08, 0.5), 'lowpass', 2600, 260, 0.8, t, 0.6); s.hiss(s.env(o, t + 0.1, 0.2, 0.01, 0.1, 0.4), 'highpass', 2200, 3800, 0.7, t + 0.1, 0.5); } },
  land_gate: { bus: 'combat', gap: 0.12, gain: 0.32, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.24, 0.02, 0.01, 0.16), 'sine', 340 * p, 760, t, 0.18); s.osc(s.env(o, t + 0.09, 0.2, 0.01, 0.01, 0.18), 'triangle', 820 * p, 410, t + 0.09, 0.2); } },
  land_tide: { bus: 'ui', gap: 1, gain: 0.6, play: (s, o, t) => { s.hiss(s.env(o, t, 0.5, 0.7, 0.3, 1), 'lowpass', 420, 1300, 0.7, t, 2); s.hiss(s.env(o, t + 0.5, 0.2, 0.4, 0.1, 0.8), 'highpass', 2600, 1500, 0.7, t + 0.5, 1.3); } },
  land_wind: { bus: 'ui', gap: 0.6, gain: 0.5, play: (s, o, t) => { s.hiss(s.env(o, t, 0.5, 0.35, 0.1, 0.7), 'bandpass', 500, 1500, 2.4, t, 1.1); s.hiss(s.env(o, t + 0.3, 0.3, 0.3, 0.1, 0.6), 'bandpass', 1300, 620, 3, t + 0.3, 1); } },
  land_root: { bus: 'combat', gap: 0.3, gain: 0.6, play: (s, o, t) => { for (let i = 0; i < 4; i++) s.hiss(s.env(o, t + i * 0.07, 0.4, 0.002, 0, 0.09), 'bandpass', 500 + i * 160, 240, 2, t + i * 0.07, 0.1); s.osc(s.env(o, t, 0.5, 0.01, 0.06, 0.3), 'sine', 84, 52, t, 0.4); } },
  land_bolt: { bus: 'ui', gap: 0.2, gain: 0.8, play: (s, o, t) => { s.hiss(s.env(o, t, 0.7, 0.001, 0.02, 0.18), 'highpass', 3000, 700, 1, t, 0.2); s.osc(s.env(o, t, 0.6, 0.002, 0.05, 0.7), 'sine', 96, 30, t, 0.75); s.hiss(s.env(o, t + 0.05, 0.35, 0.02, 0.1, 0.8), 'lowpass', 900, 140, 0.8, t + 0.05, 0.9); } },
  land_rock: { bus: 'ui', gap: 0.2, gain: 0.8, play: (s, o, t) => { s.osc(s.env(o, t, 0.7, 0.002, 0.03, 0.4), 'sine', 88, 30, t, 0.45); s.hiss(s.env(o, t, 0.5, 0.002, 0.03, 0.3), 'bandpass', 700, 200, 0.8, t, 0.34); for (let i = 0; i < 3; i++) s.hiss(s.env(o, t + 0.16 + i * 0.09, 0.22, 0.001, 0, 0.07), 'bandpass', 1200 - i * 200, 500, 1.4, t + 0.16 + i * 0.09, 0.08); } },
  cast_time: { bus: 'combat', gap: 0.3, gain: 0.44, play: (s, o, t) => { for (let i = 0; i < 6; i++) s.osc(s.env(o, t + i * 0.055, 0.2, 0.001, 0, 0.04), 'square', 1500 - (i % 2) * 340, 1400 - (i % 2) * 340, t + i * 0.055, 0.03); s.note(o, 'bell', 76, t + 0.3, 0.5, 0.18); } },
  cast_devour: { bus: 'combat', gap: 0.2, gain: 0.62, play: (s, o, t) => { s.osc(s.env(o, t, 0.5, 0.12, 0.02, 0.1), 'sine', 220, 52, t, 0.24); s.hiss(s.env(o, t + 0.2, 0.4, 0.002, 0, 0.1), 'lowpass', 1400, 300, 1.2, t + 0.2, 0.12); } },
  cast_hole: { bus: 'combat', gap: 0.4, gain: 0.6, play: (s, o, t) => { s.osc(s.env(o, t, 0.5, 0.3, 0.3, 0.9), 'sine', 46, 72, t, 1.5); s.hiss(s.env(o, t, 0.24, 0.4, 0.2, 0.7), 'bandpass', 240, 900, 2, t, 1.3); } },
  cast_flash: { bus: 'combat', gap: 0.4, gain: 0.5, play: (s, o, t) => { s.note(o, 'bell', 84, t, 0.6, 0.24); s.note(o, 'bell', 91, t + 0.03, 0.6, 0.18); s.hiss(s.env(o, t, 0.16, 0.002, 0.02, 0.3), 'highpass', 5200, 3000, 0.7, t, 0.34); } },
  hit_pop: { bus: 'combat', gap: 0.05, gain: 0.5, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.5, 0.001, 0, 0.06), 'sine', 420 * p, 1250, t, 0.06); s.hiss(s.env(o, t + 0.03, 0.2, 0.001, 0, 0.05), 'highpass', 3000, 2500, 0.8, t + 0.03, 0.06); } },
  hit_mine: { bus: 'combat', gap: 0.05, gain: 0.62, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.6, 0.001, 0.01, 0.26), 'sine', 145 * p, 34, t, 0.28); s.hiss(s.env(o, t, 0.44, 0.001, 0.01, 0.2), 'lowpass', 2100, 220, 0.8, t, 0.24); s.hiss(s.env(o, t + 0.1, 0.12, 0.004, 0, 0.16), 'bandpass', 2600, 900, 1.5, t + 0.1, 0.18); } },
  hit_net: { bus: 'combat', gap: 0.08, gain: 0.4, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.34, 0.004, 0, 0.1), 'bandpass', 700 * p, 380, 1.2, t, 0.12); s.osc(s.env(o, t, 0.2, 0.002, 0, 0.08), 'triangle', 210, 120, t, 0.08); } },
  hit_lava: { bus: 'combat', gap: 0.08, gain: 0.44, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.4, 0.004, 0.04, 0.24), 'bandpass', 1300 * p, 340, 0.9, t, 0.3); s.osc(s.env(o, t, 0.3, 0.004, 0, 0.16), 'sine', 130, 55, t, 0.18); } },
  // Combos sit on the interface bus: they are rare, short, and meant to be noticed.
  combo_shock: { bus: 'ui', gap: 0.15, gain: 0.5, play: (s, o, t) => { s.hiss(s.env(o, t, 0.4, 0.001, 0.02, 0.16), 'highpass', 2100, 700, 1.4, t, 0.2); s.osc(s.low(s.env(o, t, 0.22, 0.001, 0.01, 0.14), 5200, 900, t, 0.16), 'sawtooth', 1560, 130, t, 0.15); s.note(o, 'bell', 91, t + 0.03, 0.2, 0.1); } },
  combo_deepfreeze: { bus: 'ui', gap: 0.15, gain: 0.5, play: chime([86, 93, 98], 0.04, 'bell', 0.14) },
  combo_shatter: { bus: 'ui', gap: 0.15, gain: 0.6, play: (s, o, t) => { for (const [m, d] of [[2400, 0], [3100, 0.02], [1900, 0.05], [3700, 0.075]] as const) s.osc(s.env(o, t + d, 0.2, 0.001, 0, 0.12), 'triangle', m, m * 0.93, t + d, 0.12); s.hiss(s.env(o, t, 0.4, 0.001, 0, 0.12), 'highpass', 3000, 1800, 0.9, t, 0.14); s.osc(s.env(o, t, 0.4, 0.001, 0, 0.12), 'sine', 160, 60, t, 0.13); } },
  combo_steam: { bus: 'ui', gap: 0.2, gain: 0.5, play: (s, o, t) => s.hiss(s.env(o, t, 0.5, 0.02, 0.08, 0.4), 'highpass', 1800, 4200, 0.6, t, 0.5) },
  combo_gas: { bus: 'ui', gap: 0.15, gain: 0.55, play: (s, o, t) => { s.osc(s.env(o, t, 0.5, 0.002, 0.02, 0.22), 'sine', 190, 42, t, 0.24); s.hiss(s.env(o, t, 0.36, 0.002, 0, 0.2), 'bandpass', 1100, 300, 0.8, t, 0.22); s.osc(s.env(o, t + 0.05, 0.2, 0.004, 0, 0.1), 'sine', 420, 700, t + 0.05, 0.1); } },
  combo_spread: { bus: 'ui', gap: 0.2, gain: 0.45, play: (s, o, t) => { for (const [d, f] of [[0, 330], [0.07, 440], [0.14, 590]] as const) s.osc(s.env(o, t + d, 0.26, 0.004, 0, 0.09), 'sine', f, f * 0.6, t + d, 0.1); } },
  combo_snare: { bus: 'ui', gap: 0.15, gain: 0.55, play: (s, o, t) => { s.osc(s.env(o, t, 0.4, 0.001, 0, 0.05), 'square', 980, 420, t, 0.05); s.osc(s.env(o, t + 0.05, 0.5, 0.001, 0.01, 0.2), 'sine', 150, 40, t + 0.05, 0.22); } },
  combo_weak: { bus: 'ui', gap: 0.15, gain: 0.45, play: (s, o, t) => { s.note(o, 'bell', 79, t, 0.2, 0.14); s.hiss(s.env(o, t, 0.24, 0.001, 0, 0.06), 'bandpass', 3600, 1500, 2, t, 0.07); } },
  hit_shell: { bus: 'combat', gap: 0.05, gain: 0.55, play: (s, o, t, p) => { s.osc(s.env(o, t, 0.5, 0.002, 0, 0.2), 'sine', 120 * p, 38, t, 0.2); s.hiss(s.env(o, t, 0.36, 0.002, 0, 0.18), 'lowpass', 1300, 200, 0.7, t, 0.2); } },
  hit_acid: { bus: 'combat', gap: 0.07, gain: 0.36, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.3, 0.003, 0, 0.18), 'bandpass', 900 * p, 2400, 2.5, t, 0.2); s.osc(s.env(o, t, 0.22, 0.004, 0, 0.08), 'sine', 380, 190, t, 0.08); } },
  hit_ice: { bus: 'combat', gap: 0.06, gain: 0.34, play: (s, o, t, p) => { for (const [m, d] of [[2100, 0], [2640, 0.02], [3300, 0.045]] as const) s.osc(s.env(o, t + d, 0.14, 0.001, 0, 0.09), 'triangle', m * p, m * p * 0.97, t + d, 0.09); } },
  hit_eclipse: { bus: 'combat', gap: 0.08, gain: 0.55, play: (s, o, t) => { s.osc(s.env(o, t, 0.55, 0.004, 0.02, 0.3), 'sine', 78, 34, t, 0.34); s.note(o, 'bell', 74, t, 0.4, 0.08); } },
  foe_death: { bus: 'combat', gap: 0.05, gain: 0.34, play: (s, o, t, p) => { s.hiss(s.env(o, t, 0.4, 0.001, 0, 0.05), 'bandpass', 1500 * p, 600, 1.8, t, 0.06); s.osc(s.env(o, t, 0.3, 0.002, 0, 0.1), 'triangle', 300 * p, 90, t, 0.1); } },
  split: { bus: 'combat', gap: 0.08, gain: 0.5, play: (s, o, t) => { for (const d of [0, 0.06]) s.hiss(s.env(o, t + d, 0.4, 0.001, 0, 0.05), 'bandpass', 1900, 700, 2, t + d, 0.06); } },
  shield_up: { bus: 'combat', gap: 0.2, gain: 0.4, play: (s, o, t) => { s.note(o, 'bell', 64, t, 0.3, 0.16); s.note(o, 'bell', 71, t + 0.05, 0.3, 0.12); } },
};
export const CUE_IDS = Object.keys(CUES) as Cue[];
export const attackCue = (unit: UnitId): Cue => `atk_${unit.replace('crab_', '')}` as Cue;

export const comboCue = (id: ComboId): Cue => `combo_${id}`;
/** Regions borrow a track until they have their own. */
const STAND_IN: Record<string, string> = { mangrove: 'reef', wreck: 'abyss', volcano: 'dunes', storm: 'frost' };
const SPLASHES: Record<string, Cue> = { hexer: 'hit_acid', frost: 'hit_ice', eclipse: 'hit_eclipse', miner: 'hit_mine', netter: 'hit_net', lava: 'hit_lava', bubble: 'hit_pop' };
export const splashCue = (form: string): Cue => SPLASHES[form.slice(5).split('_')[0]!] ?? 'hit_shell';

interface Mix { master: GainNode; music: GainNode; duck: GainNode; sfx: GainNode; ambience: GainNode }
function buildMix(ctx: Ctx, out: AudioNode): Mix {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 14; limiter.attack.value = 0.003; limiter.release.value = 0.16;
  const g = (to: AudioNode) => { const n = ctx.createGain(); n.connect(to); return n; };
  limiter.connect(out);
  const master = g(limiter), duck = g(master);
  return { master, duck, music: g(duck), sfx: g(master), ambience: g(master) };
}

const LOOKAHEAD = 0.6;

/** The sequencer schedules bars ahead of time on the audio clock, so game speed never changes the tempo. */
class Sequencer {
  private timer = 0;
  private bar = 0;
  private next = 0;
  private bus: GainNode | null = null;
  track: Track | null = null;
  constructor(private readonly synth: Synth, private readonly out: GainNode) {}

  play(id: string | null): void {
    if ((this.track?.id ?? null) === id) return;
    this.stop(0.8);
    const t = id ? TRACKS[id] : undefined;
    if (!t) return;
    const ctx = this.synth.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8);
    g.connect(this.out);
    this.bus = g; this.track = t; this.bar = 0; this.next = ctx.currentTime + 0.12;
    this.pump();
    this.timer = window.setInterval(() => this.pump(), 150);
  }
  private pump(): void {
    const t = this.track, ctx = this.synth.ctx;
    if (!t || !this.bus) return;
    // After a suspended tab, carry on from now instead of replaying everything that was missed.
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.1;
    while (this.next < ctx.currentTime + LOOKAHEAD) {
      const total = t.form.length * 8;
      schedule(this.synth, this.bus, t, this.bar % total, Math.floor(this.bar / total), this.next);
      this.bar++; this.next += barSeconds(t);
    }
  }
  stop(fade: number): void {
    window.clearInterval(this.timer);
    const g = this.bus, ctx = this.synth.ctx;
    if (g) {
      g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
      window.setTimeout(() => g.disconnect(), (fade + LOOKAHEAD) * 1000 + 3000);
    }
    this.bus = null; this.track = null;
  }
}
function schedule(s: Synth, out: AudioNode, t: Track, bar: number, pass: number, at: number): void {
  for (const e of barEvents(t, bar, pass)) if (e.kind === 'note') s.note(out, e.voice, e.midi, at + e.t, e.dur, e.gain); else s.drum(out, e.drum, at + e.t, e.gain);
}

export class GameAudio {
  private ctx: AudioContext | null = null;
  private synth: Synth | null = null;
  private mix: Mix | null = null;
  private seq: Sequencer | null = null;
  private readonly last = new Map<Cue, number[]>();
  private voices: number[] = [];
  private wanted: string | null = null;
  private ambient: { stop: () => void } | null = null;
  private ambientId: string | null = null;
  private hidden = false;
  /** Counts cues that really reached the graph; read by tests. */
  played = 0;

  constructor(private readonly settings: () => Settings) {}
  get state(): string { return this.ctx?.state ?? 'none'; }
  get musicId(): string | null { return this.seq?.track?.id ?? null; }

  /** Browsers only allow sound after a tap or key press. Safe to call on every one of them. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
        this.synth = new Synth(this.ctx);
        this.mix = buildMix(this.ctx, this.ctx.destination);
        this.seq = new Sequencer(this.synth, this.mix.music);
        this.refresh();
        this.seq.play(this.wanted);
        const a = this.ambientId; this.ambientId = null; this.ambience(a);
      }
      if (this.ctx.state === 'suspended' && !this.hidden) void this.ctx.resume();
    } catch { this.ctx = null; }
  }

  refresh(): void {
    const s = this.settings(), m = this.mix, t = this.ctx?.currentTime ?? 0;
    if (!m) return;
    const set = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, t, 0.03);
    set(m.master, s.muted ? 0 : s.master); set(m.music, s.music * 0.75); set(m.sfx, s.sfx); set(m.ambience, s.ambience * 0.6);
  }

  /** A hidden tab is silent, and nothing queues up while it is. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend(); else void this.ctx.resume();
  }

  music(id: string | null): void { id = id && !TRACKS[id] ? STAND_IN[id] ?? 'reef' : id; this.wanted = id; this.seq?.play(id); }

  /** Biome bed: filtered surf or wind that breathes slowly. */
  ambience(id: string | null): void {
    if (id === this.ambientId) return;
    this.ambientId = id;
    this.ambient?.stop(); this.ambient = null;
    if (!id || !this.ctx || !this.mix) return;
    const c = this.ctx, src = c.createBufferSource(), buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6 * Math.min(1, i / 2000, (d.length - i) / 2000); }
    src.buffer = buf; src.loop = true;
    const cfg = { reef: [700, 0.5, 0.11], dunes: [380, 0.34, 0.07], frost: [1300, 0.3, 0.09], abyss: [210, 0.7, 0.05], mangrove: [520, 0.42, 0.08], wreck: [300, 0.6, 0.06], volcano: [160, 0.75, 0.09], storm: [1500, 0.55, 0.13], lobby: [800, 0.5, 0.1] }[id] ?? [700, 0.4, 0.1];
    const f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    f.type = 'lowpass'; f.frequency.value = cfg[0]!; g.gain.value = cfg[1]! * 0.6; lfo.frequency.value = cfg[2]!; lg.gain.value = cfg[1]! * 0.35;
    lfo.connect(lg).connect(g.gain); src.connect(f).connect(g).connect(this.mix.ambience); src.start(); lfo.start();
    this.ambient = { stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.4); src.stop(c.currentTime + 2); lfo.stop(c.currentTime + 2); } };
  }

  /** `x` pans across the 1000-unit field. Combat cues yield when too many sound at once. */
  cue(id: Cue, x = 500, pitch?: number): void {
    const c = this.ctx, d = CUES[id];
    if (!c || !this.synth || !this.mix || c.state !== 'running' || this.settings().muted) return;
    const now = c.currentTime, recent = (this.last.get(id) ?? []).filter((t) => now - t < 0.1);
    if (recent.length && now - recent[recent.length - 1]! < d.gap) return;
    if (d.bus === 'combat') {
      this.voices = this.voices.filter((t) => t > now);
      if (recent.length >= 3 || this.voices.length >= 16) return;
      this.voices.push(now + 0.2);
    }
    recent.push(now); this.last.set(id, recent);
    const g = c.createGain();
    g.gain.value = d.gain * (d.bus === 'combat' ? 0.75 : 1);
    if (d.bus === 'combat' && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, (x - 500) / 700)); g.connect(p).connect(this.mix.sfx); } else g.connect(this.mix.sfx);
    d.play(this.synth, g, now + 0.005, pitch ?? (d.bus === 'combat' ? 0.97 + Math.random() * 0.06 : 1));
    this.played++;
    if (id.startsWith('boss_') || id === 'horn') {
      const k = this.mix.duck.gain;
      k.cancelScheduledValues(now); k.setTargetAtTime(0.7, now, 0.03); k.setTargetAtTime(1, now + 0.4, 0.2);
    }
  }

  /** Renders a track or a cue faster than real time. Used by the gallery and by the audio tests. */
  static async render(what: { track: string } | { cue: Cue }, seconds?: number): Promise<AudioBuffer> {
    const t = 'track' in what ? TRACKS[what.track]! : null;
    const len = seconds ?? (t ? trackSeconds(t) : 4);
    const ctx = new OfflineAudioContext(2, Math.ceil(len * 44100), 44100), synth = new Synth(ctx), mix = buildMix(ctx, ctx.destination);
    mix.master.gain.value = 0.8; mix.music.gain.value = 0.5;
    if (t) for (let bar = 0; bar * barSeconds(t) < len; bar++) schedule(synth, mix.music, t, bar % (t.form.length * 8), Math.floor(bar / (t.form.length * 8)), bar * barSeconds(t));
    else CUES[(what as { cue: Cue }).cue].play(synth, mix.sfx, 0.01, 1);
    return ctx.startRendering();
  }
}

/** 16-bit PCM WAV, so composed tracks can be exported from the gallery as ordinary files. */
export function toWav(b: AudioBuffer): Blob {
  const n = b.length, ch = b.numberOfChannels, v = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const text = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => b.getChannelData(c));
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) v.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, data[c]![i]!)) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
