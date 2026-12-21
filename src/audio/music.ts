/**
 * Original compositions, written as data and played by a small sequencer.
 *
 * Every token is an eighth note inside a bar of 8:  a number is a scale degree (0 = tonic, 7 = octave),
 * '-' holds the previous note, '.' is a rest. Bars are separated by '|'.
 */
export type Voice = 'marimba' | 'pluck' | 'bell' | 'pad' | 'strings' | 'bass' | 'flute' | 'horn' | 'choir';
export type Drum = 'kick' | 'tom' | 'hand' | 'shaker' | 'click' | 'clap' | 'wave';

export interface Part { voice: Voice; octave: number; gain: number; phrases: Record<string, string> }
export interface Track {
  id: string; name: string; bpm: number;
  /** MIDI note of the tonic. */
  root: number;
  scale: number[];
  /** Section order; every section has its own chords and phrases. */
  form: string[];
  /** Chord roots as scale degrees, one per bar. */
  chords: Record<string, number[]>;
  parts: Part[];
  /** Sixteenth-note patterns, one character each: x hit, o soft, . rest. */
  drums: Record<string, Partial<Record<Drum, string>>>;
  bass: string;
  bassVoice?: Voice;
  arp?: { voice: Voice; octave: number; gain: number; pattern: number[]; sections: string[] };
  pad?: { voice: Voice; octave: number; gain: number };
  swing?: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], PHRYGIAN_DOM = [0, 1, 4, 5, 7, 8, 10];

export const TRACKS: Record<string, Track> = {
  lobby: {
    id: 'lobby', name: 'Vịnh Bình Minh', bpm: 92, root: 62, scale: MAJOR, form: ['A', 'B', 'A', 'C'],
    chords: { A: [0, 4, 5, 3, 0, 4, 3, 4], B: [5, 3, 0, 4, 5, 3, 1, 4], C: [3, 4, 2, 5, 3, 1, 4, 0] },
    parts: [
      { voice: 'marimba', octave: 1, gain: 0.5, phrases: {
        A: '4 - 2 4 7 - 6 4|5 - 4 2 1 - - .|4 - 2 4 7 - 8 9|8 - 7 5 4 - - .|4 - 2 4 7 - 6 4|5 - 4 2 1 - 2 4|3 - 5 - 7 - 5 3|4 - - - . . 1 2',
        B: '9 - 7 5 7 - 5 -|5 - 3 5 7 - - .|7 - 4 2 4 - 7 -|8 - 6 4 6 - - .|9 - 7 5 7 - 9 -|10 - 9 7 5 - - .|3 - 5 8 7 - 5 -|4 - - - . . . .',
        C: '5 5 - 7 5 - 3 -|6 6 - 8 6 - 4 -|4 4 - 6 8 - 6 4|7 - - 5 - - . .|5 5 - 7 9 - 7 5|8 - 7 5 3 - 1 -|4 - 6 - 8 - 6 -|7 - - - - - . .' } },
      { voice: 'flute', octave: 1, gain: 0.22, phrases: {
        B: '. . . . 2 - - -|. . . . 0 - - -|. . . . 2 - - -|. . . . 1 - - -|. . . . 2 - - -|. . . . 3 - - -|. . 5 - - - 3 -|4 - - - - - - -',
        C: '3 - - - - - 2 1|1 - - - - - - -|2 - - - - - 4 -|5 - - - - - - -|3 - - - - - 5 -|5 - - - 3 - - -|4 - - - 6 - - -|7 - - - - - - -' } },
    ],
    drums: { A: { shaker: 'o.x.o.x.o.x.o.x.', kick: 'x.......x.......' }, B: { shaker: 'o.x.o.x.o.x.o.xo', kick: 'x.....x.x.......', click: '....x.......x...' }, C: { shaker: 'oox.oox.oox.oox.', kick: 'x.....x.x.....x.', clap: '....x.......x...' } },
    bass: '0 . . 0 4 . 2 .', pad: { voice: 'pad', octave: 0, gain: 0.16 },
    arp: { voice: 'pluck', octave: 1, gain: 0.14, pattern: [0, 2, 4, 2, 7, 4, 2, 4], sections: ['A', 'B', 'C'] }, swing: 0.08,
  },
  reef: {
    id: 'reef', name: 'Rạn Nắng', bpm: 112, root: 60, scale: LYDIAN, form: ['A', 'A2', 'B', 'A', 'C'],
    chords: { A: [0, 1, 0, 4, 0, 1, 5, 4], A2: [0, 1, 0, 4, 5, 1, 4, 0], B: [5, 2, 1, 4, 5, 2, 1, 4], C: [0, 4, 5, 1, 0, 4, 1, 4] },
    parts: [
      { voice: 'marimba', octave: 1, gain: 0.5, phrases: {
        A: '0 2 4 . 4 2 4 .|1 3 5 . 5 3 1 .|0 2 4 . 7 4 2 .|4 - 1 - . . . .|0 2 4 . 4 2 4 .|1 3 5 . 8 5 3 .|5 4 2 0 2 - 4 -|4 - - . . 1 2 1',
        A2: '7 - 4 2 4 - 2 0|8 - 5 3 5 - 3 1|7 - 4 2 4 - 7 9|8 - 6 4 1 - - .|9 - 7 5 7 - 5 2|8 - 5 3 1 - 3 -|4 4 . 6 . 6 8 .|7 - - - . . . .',
        B: '5 . 7 . 9 . 7 5|4 . 6 . 9 . 6 4|3 . 5 . 8 . 5 3|4 - 6 - 8 - - .|9 7 5 7 9 . 11 .|9 6 4 6 9 . 8 .|8 5 3 5 8 . 7 .|6 - 4 - 1 - - .',
        C: '4 . . 4 2 . 4 .|6 . . 6 4 . 6 .|7 . . 7 5 . 4 .|5 3 1 . 5 3 1 .|4 . . 4 7 . 9 .|8 . . 6 4 . 6 .|5 - 3 - 1 - 3 -|4 - - - 4 - 1 -' } },
      { voice: 'pluck', octave: 0, gain: 0.26, phrases: { B: '. 5 . 5 . 5 . 5|. 4 . 4 . 4 . 4|. 3 . 3 . 3 . 3|. 4 . 4 . 4 . 4|. 5 . 5 . 5 . 5|. 4 . 4 . 4 . 4|. 3 . 3 . 3 . 3|. 4 . 4 4 . 6 .' } },
    ],
    drums: { A: { hand: 'x..o..x.o..x..o.', shaker: 'o.x.o.x.o.x.o.x.' }, A2: { hand: 'x..o..x.o..x.oo.', shaker: 'o.xoo.xoo.xoo.xo', kick: 'x.......x.......' }, B: { kick: 'x...x...x...x...', shaker: 'o.x.o.x.o.x.o.x.', click: '....x..x....x...' }, C: { hand: 'x.o.x.o.x.o.xxo.', kick: 'x.....x...x.....', shaker: 'ooxoooxoooxoooxo' } },
    bass: '0 . 0 4 . 4 2 .', pad: { voice: 'pad', octave: 0, gain: 0.1 },
    arp: { voice: 'pluck', octave: 1, gain: 0.1, pattern: [0, 4, 7, 4], sections: ['A2', 'C'] }, swing: 0.06,
  },
  dunes: {
    id: 'dunes', name: 'Đường Cát Cháy', bpm: 104, root: 57, scale: PHRYGIAN_DOM, form: ['A', 'B', 'A', 'C'],
    chords: { A: [0, 0, 1, 0, 0, 3, 1, 0], B: [3, 3, 0, 0, 1, 1, 0, 0], C: [0, 6, 5, 1, 0, 6, 1, 0] },
    parts: [
      { voice: 'strings', octave: 1, gain: 0.3, phrases: {
        A: '0 - - 1 2 - 1 0|2 - - - . . . .|3 - 2 1 3 - 2 1|0 - - - . . . .|4 - - 5 4 - 3 2|3 - 5 - 4 - 3 -|1 2 3 2 1 - 0 1|0 - - - . . . .',
        B: '3 - 5 - 7 - 5 -|6 - 5 3 5 - - .|4 - 2 - 4 - 7 -|4 - - - 2 - - .|5 - 3 1 3 - 5 -|8 - 7 5 3 - 1 -|2 - 4 - 2 - 1 -|0 - - - - - . .',
        C: '7 - - 8 9 - 8 7|6 - - 8 6 - - .|5 - - 7 5 - 4 3|5 4 3 1 3 - 1 -|7 - 9 - 8 - 7 -|6 - 8 - 6 - 4 -|5 3 1 3 1 - 0 1|0 - - - - - - .' } },
      { voice: 'pluck', octave: 1, gain: 0.26, phrases: {
        A: '. . . . . . . .|. . 4 5 4 2 1 2|. . . . . . . .|. . 2 4 5 4 2 1|. . . . . . . .|. . . . . . . .|. . . . . . . .|0 . 2 . 4 5 4 2',
        B: '3 . 3 5 . 5 3 .|3 . 3 5 . 7 5 .|0 . 0 2 . 4 2 .|0 . 0 4 . 2 0 .|1 . 1 3 . 5 3 .|1 . 1 5 . 3 1 .|0 . 2 . 4 . 2 .|0 . 0 2 4 2 1 .' } },
    ],
    drums: { A: { hand: 'x..oo.x...x.o.o.', click: '..x...x...x...x.' }, B: { hand: 'x.oox.x.x.oox.oo', shaker: 'x.o.x.o.x.o.x.o.', tom: '........x.......' }, C: { hand: 'x.ooxoo.x.ooxoxo', shaker: 'xoo.xoo.xoo.xoo.', kick: 'x.......x..x....', clap: '....x.......x...' } },
    bass: '0 . . 0 . 0 4 .', pad: { voice: 'strings', octave: 0, gain: 0.07 },
  },
  frost: {
    id: 'frost', name: 'Chuông Băng', bpm: 88, root: 64, scale: DORIAN, form: ['A', 'B', 'A', 'C'],
    chords: { A: [0, 3, 0, 4, 0, 3, 6, 4], B: [5, 6, 0, 0, 5, 6, 3, 4], C: [0, 2, 3, 6, 0, 2, 4, 4] },
    parts: [
      { voice: 'bell', octave: 1, gain: 0.34, phrases: {
        A: '4 . 7 . 9 . 7 .|5 . 7 . 10 - - .|4 . 7 . 9 . 11 .|8 - - . . . 4 6|7 . 4 . 2 . 4 .|5 . 3 . 7 - - .|6 . 8 . 10 . 8 .|8 - - - . . . .',
        B: '9 - 7 - 5 - - .|10 - 8 - 6 - - .|7 - 9 - 11 - 9 -|7 - - - . . . .|9 - 7 - 5 - 7 -|10 - 8 - 6 - 8 -|7 - 5 - 3 - 5 -|4 - - - . . . .',
        C: '7 . . 9 . . 11 .|9 . . 6 . . 4 .|5 . . 7 . . 10 .|8 . . 6 . . 3 .|7 . . 9 . . 11 .|13 . . 11 . . 9 .|8 . 6 . 4 . 6 .|8 - - - - - . .' } },
      { voice: 'choir', octave: 0, gain: 0.16, phrases: { B: '7 - - - - - - -|8 - - - - - - -|9 - - - - - - -|7 - - - 4 - - -|7 - - - - - - -|8 - - - - - - -|10 - - - 9 - - -|8 - - - - - - -', C: '4 - - - - - - -|4 - - - - - - -|5 - - - - - - -|6 - - - - - - -|7 - - - - - - -|6 - - - - - - -|8 - - - - - - -|8 - - - - - - -' } },
    ],
    drums: { A: { click: 'x...o...x...o...', shaker: '..o...o...o...o.' }, B: { kick: 'x.........x.....', click: 'x...o...x...o.o.', shaker: 'o.o.o.o.o.o.o.o.' }, C: { kick: 'x.......x.......', tom: '......x.......x.', click: 'x.o.x.o.x.o.x.o.' } },
    bass: '0 - - - 4 - - .', pad: { voice: 'pad', octave: 0, gain: 0.2 },
    arp: { voice: 'bell', octave: 1, gain: 0.07, pattern: [0, 2, 4, 7, 4, 2], sections: ['A', 'B', 'C'] },
  },
  abyss: {
    id: 'abyss', name: 'Đáy Sáng', bpm: 96, root: 53, scale: MINOR, form: ['A', 'B', 'A2', 'C'],
    chords: { A: [0, 0, 5, 5, 3, 3, 4, 4], A2: [0, 2, 5, 6, 3, 5, 4, 4], B: [5, 6, 0, 0, 5, 6, 2, 4], C: [0, 6, 5, 4, 3, 2, 1, 4] },
    parts: [
      { voice: 'flute', octave: 2, gain: 0.3, phrases: {
        A: '4 - - - 2 - 4 -|7 - - - - - . .|5 - - - 4 - 2 -|4 - - - - - . .|3 - - - 5 - 7 -|5 - - - 3 - - .|4 - - 3 2 - 1 -|1 - - - - - . .',
        A2: '7 - - 8 9 - 7 -|6 - - 4 6 - - .|9 - - 7 5 - 7 -|8 - - 6 8 - - .|7 - 5 - 3 - 5 -|7 - 5 - 4 - 2 -|3 - 1 - 4 - 6 -|8 - - - - - . .',
        B: '9 - - - 7 - 9 -|10 - - - 8 - - .|11 - - 9 7 - 9 -|7 - - - - - . .|9 - - - 7 - 5 -|6 - - - 8 - 10 -|9 - - 6 4 - - .|4 - - - 6 - - .',
        C: '. . 7 - 9 - 11 -|10 - - - 8 - - .|. . 5 - 7 - 9 -|8 - - - 6 - - .|. . 3 - 5 - 7 -|6 - - - 4 - - .|5 - 3 - 1 - 3 -|4 - - - - - - .' } },
      { voice: 'bell', octave: 1, gain: 0.13, phrases: { A: '. . . 7 . . 4 .|. . 9 . . 7 . .|. . . 9 . . 7 .|. . 5 . . 9 . .|. . . 7 . . 5 .|. . 10 . . 7 . .|. . . 8 . . 6 .|. . 4 . . 8 . .', C: '7 . 4 . 7 . 4 .|6 . 3 . 6 . 3 .|5 . 2 . 5 . 2 .|4 . 1 . 4 . 1 .|5 . 3 . 5 . 3 .|4 . 2 . 4 . 2 .|3 . 1 . 3 . 1 .|4 . 6 . 8 . 6 .' } },
    ],
    drums: { A: { kick: 'x.....x.........', tom: '..........o...o.' }, A2: { kick: 'x.....x...x.....', tom: '....o.......o.o.', shaker: '..o...o...o...o.' }, B: { kick: 'x...x...x...x...', shaker: 'o.x.o.x.o.x.o.x.', tom: '..............xx' }, C: { kick: 'x..x..x.x..x..x.', click: '....x.......x...', shaker: 'o.o.o.o.o.o.o.o.' } },
    bass: '0 0 . 0 0 . 0 .', pad: { voice: 'pad', octave: 0, gain: 0.2 },
    arp: { voice: 'pluck', octave: 1, gain: 0.08, pattern: [0, 4, 2, 4, 7, 4], sections: ['B', 'A2', 'C'] },
  },
  boss: {
    id: 'boss', name: 'Mai Khổng Lồ', bpm: 132, root: 55, scale: MINOR, form: ['A', 'B', 'A', 'C'],
    chords: { A: [0, 0, 5, 6, 0, 0, 3, 4], B: [3, 3, 0, 0, 5, 5, 4, 4], C: [0, 6, 5, 4, 0, 6, 1, 4] },
    parts: [
      { voice: 'horn', octave: 1, gain: 0.32, phrases: {
        A: '0 - - 0 4 - 3 2|4 - - - . . . .|5 - - 4 2 - 4 -|6 - 4 - 1 - - .|0 - - 0 4 - 5 6|7 - - - . . . .|5 - 3 - 5 - 7 -|6 - 4 - 1 - 4 -',
        B: '7 - 5 - 3 - 5 -|7 - 8 7 5 - - .|7 - 4 - 2 - 4 -|7 - 9 7 4 - - .|9 - 7 - 5 - 7 -|9 - 10 9 7 - - .|8 - 6 - 4 - 6 -|8 - - 6 4 - 1 -',
        C: '7 - - 7 9 - 7 -|6 - - 6 8 - 6 -|5 - - 5 7 - 5 -|4 - 6 - 8 - - .|7 - - 7 9 - 11 -|10 - - 8 6 - - .|5 - 3 1 3 - 5 -|4 - 6 - 8 - 11 -' } },
      { voice: 'strings', octave: 1, gain: 0.16, phrases: {
        A: '0 0 2 0 0 4 2 0|0 0 2 0 0 4 2 0|5 5 7 5 5 9 7 5|6 6 8 6 6 8 6 4|0 0 2 0 0 4 2 0|0 0 2 0 0 4 2 0|3 3 5 3 3 7 5 3|4 4 6 4 4 8 6 4',
        B: '3 5 7 5 3 5 7 5|3 5 7 5 3 5 7 5|0 2 4 2 0 2 4 2|0 2 4 2 0 2 4 2|5 7 9 7 5 7 9 7|5 7 9 7 5 7 9 7|4 6 8 6 4 6 8 6|4 6 8 6 4 6 8 6',
        C: '0 4 7 4 0 4 7 4|6 3 1 3 6 3 1 3|5 2 0 2 5 2 0 2|4 1 6 1 4 1 6 1|0 4 7 4 0 4 7 4|6 3 1 3 6 3 1 3|1 3 5 3 1 3 5 3|4 6 8 6 4 6 8 6' } },
    ],
    drums: { A: { kick: 'x...x...x...x.x.', tom: '..x...x...x.....', clap: '....x.......x...' }, B: { kick: 'x..x..x.x..x..x.', tom: '....x.......x.xx', shaker: 'x.x.x.x.x.x.x.x.' }, C: { kick: 'x.x.x.x.x.x.x.x.', clap: '....x.......x...', tom: 'x.....x.....x.xx', shaker: 'xoxoxoxoxoxoxoxo' } },
    bass: '0 0 0 0 0 0 4 4', pad: { voice: 'pad', octave: 0, gain: 0.12 },
  },
};

export const barSeconds = (t: Track): number => (60 / t.bpm) * 4;
export const trackSeconds = (t: Track): number => t.form.length * 8 * barSeconds(t);

export interface Note { t: number; dur: number; kind: 'note'; voice: Voice; midi: number; gain: number }
export interface Hit { t: number; kind: 'drum'; drum: Drum; gain: number }

/** Flattens one bar of a track into timed notes. Bars count from the start of the loop. */
export function barEvents(t: Track, bar: number, pass: number): (Note | Hit)[] {
  const out: (Note | Hit)[] = [], len = barSeconds(t), step = len / 8;
  const section = t.form[Math.floor(bar / 8) % t.form.length]!, inner = bar % 8;
  const chord = t.chords[section]![inner]!;
  const midi = (degree: number, octave: number) => t.root + 12 * (octave - 1) + 12 * Math.floor(degree / 7) + t.scale[((degree % 7) + 7) % 7]!;
  const at = (i: number) => i * step + (i % 2 ? step * (t.swing ?? 0) : 0);
  const line = (text: string, voice: Voice, octave: number, gain: number, offset = 0) => {
    const tokens = text.trim().split(/\s+/);
    tokens.forEach((tok, i) => {
      if (tok === '.' || tok === '-') return;
      let n = 1;
      while (tokens[i + n] === '-') n++;
      out.push({ kind: 'note', t: at(i), dur: n * step, voice, midi: midi(Number(tok) + offset, octave), gain: gain * (i % 4 === 0 ? 1 : 0.86) });
    });
  };
  for (const p of t.parts) {
    const bars = p.phrases[section]?.split('|');
    if (bars) line(bars[inner % bars.length]!, p.voice, p.octave, p.gain);
  }
  line(t.bass, t.bassVoice ?? 'bass', -1, 0.5, chord);
  if (t.pad) for (const d of [0, 2, 4]) out.push({ kind: 'note', t: 0, dur: len * 1.02, voice: t.pad.voice, midi: midi(chord + d, t.pad.octave), gain: t.pad.gain });
  if (t.arp && t.arp.sections.includes(section)) {
    const a = t.arp, n = 8;
    // The second time through, the figure starts one step later, so the loop never sounds pasted.
    for (let i = 0; i < n; i++) out.push({ kind: 'note', t: at(i), dur: step, voice: a.voice, midi: midi(chord + a.pattern[(i + pass + inner) % a.pattern.length]!, a.octave), gain: a.gain });
  }
  for (const [drum, pat] of Object.entries(t.drums[section] ?? {}) as [Drum, string][]) {
    const fill = inner === 7 && drum !== 'shaker';
    for (let i = 0; i < 16; i++) {
      const c = pat[i];
      if (c === 'x' || c === 'o') out.push({ kind: 'drum', t: (i * len) / 16, drum, gain: c === 'x' ? 1 : 0.45 });
      else if (fill && i >= 12 && i % 2 === pass % 2) out.push({ kind: 'drum', t: (i * len) / 16, drum, gain: 0.5 });
    }
  }
  return out;
}
