/**
 * Prozedurale Musik (WebAudio, keine Audiodateien). Weicher Synthwave/Lo-Fi-Klang: gefilterte Leads,
 * Flächen, Sub-Bass, sanfte Drums, Hall + Echo. 4 eigene Tracks mit Teilen A/B/C und Variationen pro Durchlauf.
 */
import { audioCtx } from './sfx';

export type TrackId = 'menu' | 'battle' | 'boss' | 'lounge';

type BassStyle = 'pulse' | 'drive' | 'walk' | 'gallop';
type ArpStyle = 'up' | 'updown' | 'stab' | 'eighths';

interface Section {
  chords: string[]; // ein Akkord pro Takt
  lead: string[]; // pro Takt 8 Achtel-Tokens: Note, '-' halten, '.' Pause
}
interface Part {
  s: string;
  lead?: boolean;
  drums?: 'full' | 'light' | 'none';
  arp?: boolean;
  bass?: boolean;
}
interface Track {
  title: string;
  bpm: number;
  bass: BassStyle;
  arp: ArpStyle;
  echo: boolean;
  swing: number;
  kick: string;
  snare: string;
  hat: string;
  sections: Record<string, Section>;
  arrangement: Part[];
}

export const TRACKS: Record<TrackId, Track> = {
  menu: {
    title: 'Leuchtreklame',
    bpm: 100,
    bass: 'pulse',
    arp: 'up',
    echo: true,
    swing: 0,
    kick: 'x.........x.....',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    sections: {
      A: {
        chords: ['FM7', 'Em7', 'Dm7', 'CM7'],
        lead: ['A5 - C6 - E6 - - D6', 'B5 - - G5 - - E5 -', 'F5 - A5 - C6 - B5 A5', 'G5 - - - E5 - - .'],
      },
      A2: {
        chords: ['FM7', 'Em7', 'Dm7', 'CM7'],
        lead: ['A5 - C6 - E6 - - D6', 'B5 - - G5 - - E5 -', 'F5 - A5 - D6 - C6 B5', 'C6 - - - - - . .'],
      },
      B: {
        chords: ['Am7', 'FM7', 'Dm7', 'G'],
        lead: ['E5 . E5 G5 - A5 - -', 'C6 - - A5 - - G5 -', 'F5 . F5 A5 - C6 - B5', 'B5 - - - D6 - - .'],
      },
      C: {
        chords: ['FM7', 'Em7', 'FM7', 'G'],
        lead: ['. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .'],
      },
    },
    arrangement: [
      { s: 'C', drums: 'none' },
      { s: 'C', drums: 'light' },
      { s: 'A' },
      { s: 'A2' },
      { s: 'B' },
      { s: 'A2' },
      { s: 'C', drums: 'light' },
      { s: 'B' },
      { s: 'A2', lead: false },
    ],
  },
  battle: {
    title: 'Glückssträhne',
    bpm: 116,
    bass: 'drive',
    arp: 'stab',
    echo: true,
    swing: 0.08,
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...xx',
    sections: {
      A: {
        chords: ['Am7', 'D7', 'FM7', 'E7'],
        lead: ['C6 - A5 - E5 . G5 A5', 'F#5 - - A5 - - D5 -', 'E5 - F5 - A5 - C6 -', 'B5 - - G#5 - - . .'],
      },
      A2: {
        chords: ['Am7', 'D7', 'FM7', 'E7'],
        lead: ['C6 - A5 - E5 . G5 A5', 'F#5 - - A5 - - D5 -', 'E5 - F5 - A5 - C6 -', 'E6 - D6 - B5 - G#5 -'],
      },
      B: {
        chords: ['Dm7', 'G7', 'CM7', 'FM7'],
        lead: ['F5 . F5 A5 - C6 - -', 'B5 - - - G5 - F5 -', 'E5 . E5 G5 - B5 - -', 'A5 - - - - - . .'],
      },
      C: {
        chords: ['Dm7', 'Am7', 'FM7', 'E7'],
        lead: ['. . . . . . . .', '. . . . . . . .', 'A4 - C5 - E5 - A5 -', 'G#5 - - - E5 - - .'],
      },
    },
    arrangement: [
      { s: 'C', lead: false, drums: 'light' },
      { s: 'A' },
      { s: 'A2' },
      { s: 'B' },
      { s: 'C', drums: 'light' },
      { s: 'A2' },
      { s: 'B' },
      { s: 'B', lead: false },
    ],
  },
  boss: {
    title: 'Hohe Einsätze',
    bpm: 124,
    bass: 'gallop',
    arp: 'updown',
    echo: true,
    swing: 0,
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.xx',
    sections: {
      A: {
        chords: ['Cm', 'Ab', 'Eb', 'Bb'],
        lead: ['G5 - - G5 Ab5 - G5 -', 'Eb5 - - - C5 - Eb5 -', 'G5 - Bb5 - G5 - Eb5 -', 'F5 - - - D5 - - .'],
      },
      B: {
        chords: ['Ab', 'Bb', 'Gm', 'Cm'],
        lead: ['C6 - - Bb5 Ab5 - G5 -', 'F5 - G5 - Bb5 - - .', 'D6 - - C6 Bb5 - G5 -', 'C6 - - - - - . .'],
      },
      C: {
        chords: ['Fm', 'Cm', 'Ab', 'G'],
        lead: ['. . . . . . . .', '. . . . . . . .', 'Ab4 - C5 - Eb5 - Ab5 -', 'G5 - - - B4 - D5 -'],
      },
    },
    arrangement: [
      { s: 'C', lead: false, drums: 'light' },
      { s: 'A' },
      { s: 'B' },
      { s: 'A' },
      { s: 'C' },
      { s: 'B' },
      { s: 'A', lead: false },
    ],
  },
  lounge: {
    title: 'Feierabend',
    bpm: 84,
    bass: 'walk',
    arp: 'eighths',
    echo: true,
    swing: 0.22,
    kick: 'x.........x.....',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    sections: {
      A: {
        chords: ['EbM7', 'Cm7', 'Fm7', 'Bb7'],
        lead: ['G5 - - Bb5 - G5 F5 -', 'Eb5 - - - C5 - Eb5 G5', 'Ab5 - - G5 F5 - Eb5 -', 'D5 - - - F5 - - .'],
      },
      B: {
        chords: ['AbM7', 'Gm7', 'Fm7', 'Bb7'],
        lead: ['C6 - - Bb5 Ab5 - G5 -', 'Bb5 - - - G5 - D5 -', 'Eb5 - F5 - G5 - Ab5 -', 'Bb5 - - - - - . .'],
      },
      C: {
        chords: ['Cm7', 'Fm7', 'AbM7', 'Bb7'],
        lead: ['. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .'],
      },
    },
    arrangement: [
      { s: 'C', drums: 'light' },
      { s: 'A' },
      { s: 'B' },
      { s: 'A' },
      { s: 'C' },
      { s: 'B' },
      { s: 'A', lead: false },
    ],
  },
};

// ------------------------------------------------------------------ Theorie

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'C#5' → MIDI */
export function noteToMidi(n: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error(`Note? ${n}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const QUAL: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11] };

/** 'Am7' → Grundton-Pitchclass + Intervalle */
export function chordTones(ch: string): { root: number; iv: number[] } {
  const m = /^([A-G])([#b]?)(.*)$/.exec(ch);
  if (!m || !(m[3] in QUAL)) throw new Error(`Akkord? ${ch}`);
  return { root: (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, iv: QUAL[m[3]] };
}

/** Lead-Takt → Noten {step, len (16tel), midi} */
export function parseBar(bar: string): { step: number; len: number; midi: number }[] {
  const t = bar.trim().split(/\s+/);
  if (t.length !== 8) throw new Error(`Takt braucht 8 Achtel: ${bar}`);
  const out: { step: number; len: number; midi: number }[] = [];
  t.forEach((tok, i) => {
    if (tok === '-' || tok === '.') return;
    let len = 1;
    while (t[i + len] === '-') len++;
    out.push({ step: i * 2, len: len * 2, midi: noteToMidi(tok) });
  });
  return out;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// ------------------------------------------------------------------ Synth

let master: GainNode | null = null;
let echoIn: GainNode | null = null;
let echoDelay: DelayNode | null = null;
let verbIn: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

function setup(c: AudioContext) {
  if (master) return;
  master = c.createGain();
  master.gain.value = 0;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 9000;
  master.connect(tone).connect(comp).connect(c.destination);
  // Hall: künstliche Impulsantwort
  const len = Math.floor(c.sampleRate * 2.2);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  const verb = c.createConvolver();
  verb.buffer = ir;
  verbIn = c.createGain();
  verbIn.gain.value = 0.35;
  verbIn.connect(verb).connect(master);
  // Echo
  echoIn = c.createGain();
  echoIn.gain.value = 0.22;
  echoDelay = c.createDelay(1.5);
  echoDelay.delayTime.value = 0.45;
  const fb = c.createGain();
  fb.gain.value = 0.3;
  const damp = c.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2200;
  echoIn.connect(echoDelay);
  echoDelay.connect(damp).connect(fb).connect(echoDelay);
  damp.connect(master);
  noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

interface Voice {
  waves: OscillatorType[];
  detune: number; // Cent zwischen den Oszillatoren
  cut: number; // Filter-Grundfrequenz (Hz)
  env: number; // Filterhub (× cut)
  q: number;
  atk: number;
  rel: number;
  verb: number;
}
const LEAD: Voice = { waves: ['sawtooth', 'triangle'], detune: 9, cut: 900, env: 2.6, q: 3, atk: 0.02, rel: 0.18, verb: 0.5 };
const PAD: Voice = { waves: ['sawtooth', 'sawtooth'], detune: 14, cut: 700, env: 0.6, q: 0.7, atk: 0.35, rel: 0.6, verb: 0.9 };
const PLUCK: Voice = { waves: ['square'], detune: 0, cut: 1400, env: 2, q: 4, atk: 0.003, rel: 0.12, verb: 0.6 };
const BASS: Voice = { waves: ['sine', 'triangle'], detune: 0, cut: 420, env: 0.8, q: 1, atk: 0.008, rel: 0.08, verb: 0 };

function note(c: AudioContext, t: number, f: number, dur: number, vol: number, v: Voice, echo = false, vib = false) {
  const flt = c.createBiquadFilter();
  flt.type = 'lowpass';
  flt.Q.value = v.q;
  flt.frequency.setValueAtTime(v.cut, t);
  flt.frequency.linearRampToValueAtTime(v.cut * (1 + v.env), t + Math.min(0.06, dur * 0.3) + v.atk);
  flt.frequency.exponentialRampToValueAtTime(v.cut, t + Math.max(0.1, dur));
  const g = c.createGain();
  const end = t + dur + v.rel;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + v.atk);
  g.gain.setValueAtTime(vol * 0.85, t + Math.max(v.atk + 0.01, dur));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  flt.connect(g).connect(master!);
  if (v.verb && verbIn) {
    const s = c.createGain();
    s.gain.value = v.verb;
    g.connect(s).connect(verbIn);
  }
  if (echo && echoIn) g.connect(echoIn);
  v.waves.forEach((w, i) => {
    const o = c.createOscillator();
    o.type = w;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = (i - (v.waves.length - 1) / 2) * v.detune;
    if (vib && dur > 0.35) {
      const lfo = c.createOscillator();
      const lg = c.createGain();
      lfo.frequency.value = 5;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(f * 0.008, t + dur * 0.7);
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(end + 0.05);
    }
    o.connect(flt);
    o.start(t);
    o.stop(end + 0.05);
  });
}

function noise(c: AudioContext, t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number, verb = 0) {
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master!);
  if (verb && verbIn) {
    const sg = c.createGain();
    sg.gain.value = verb;
    g.connect(sg).connect(verbIn);
  }
  s.start(t);
  s.stop(t + dur + 0.02);
}

function kick(c: AudioContext, t: number, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.14);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.3);
}

function snare(c: AudioContext, t: number, vol: number) {
  noise(c, t, 0.16, vol, 'bandpass', 1500, 0.6);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  g.gain.setValueAtTime(vol * 0.6, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.12);
}

// ------------------------------------------------------------------ Sequencer

let current: TrackId | null = null;
let enabled = readPref('reelrogue.music', '1') === '1';
let volume = Number(readPref('reelrogue.musicVol', '0.5'));
let timer: ReturnType<typeof setInterval> | null = null;
let pos = { part: 0, bar: 0, step: 0, loop: 0, next: 0 };

function readPref(k: string, d: string) {
  try {
    return localStorage.getItem(k) ?? d;
  } catch {
    return d;
  }
}
function writePref(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
}

export const isMusicOn = () => enabled;
export const musicVolume = () => volume;
export const currentTrack = () => (current ? TRACKS[current].title : null);

export function setMusicOn(on: boolean) {
  enabled = on;
  writePref('reelrogue.music', on ? '1' : '0');
  if (!on) stopMusic();
  else if (wanted) playMusic(wanted);
}

export function setMusicVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  writePref('reelrogue.musicVol', String(volume));
  const c = audioCtx();
  if (c && master && current) master.gain.setTargetAtTime(volume * 0.9, c.currentTime, 0.05);
}

let wanted: TrackId | null = null;

function scheduleStep(c: AudioContext, tr: Track, t: number) {
  const part = tr.arrangement[pos.part];
  const sec = tr.sections[part.s];
  const chord = chordTones(sec.chords[pos.bar]);
  const st = pos.step;
  const stepDur = 60 / tr.bpm / 4;
  const alt = pos.loop % 2 === 1;
  const drums = part.drums ?? 'full';
  // ---- Fläche: ein Akkord pro Takt
  if (st === 0) {
    const bar = stepDur * 16;
    chord.iv.forEach((iv) => note(c, t, hz(57 + ((chord.root + iv + 3) % 12)), bar * 0.92, 0.02, PAD));
  }
  // ---- Lead (+ Oktav-Echo in jedem 2. Durchlauf)
  if (part.lead !== false) {
    for (const n of parseBar(sec.lead[pos.bar])) {
      if (n.step !== st) continue;
      const dur = n.len * stepDur * 0.9;
      note(c, t, hz(n.midi), dur, 0.07, LEAD, tr.echo, true);
      if (alt) note(c, t, hz(n.midi - 12), dur, 0.025, PLUCK);
    }
  }
  // ---- Bass
  if (part.bass !== false) {
    const r = 36 + chord.root;
    const fifth = r + 7;
    const b = tr.bass;
    if (b === 'pulse' && [0, 6, 10].includes(st)) note(c, t, hz(r), stepDur * (st === 0 ? 5 : 3), 0.2, BASS);
    if (b === 'drive' && st % 2 === 0 && st % 4 !== 0) note(c, t, hz(st === 14 ? r + 12 : r), stepDur * 1.6, 0.18, BASS);
    if (b === 'drive' && st % 4 === 0) note(c, t, hz(r), stepDur * 0.9, 0.12, BASS);
    if (b === 'gallop' && st % 2 === 0) note(c, t, hz(st >= 12 && pos.bar === 3 ? fifth : r), stepDur * 1.5, st % 4 === 2 ? 0.19 : 0.13, BASS);
    if (b === 'walk' && st % 4 === 0) {
      const seq = [r, r + chord.iv[1], fifth, r + (chord.iv[3] ?? 12)];
      note(c, t, hz(seq[st / 4]), stepDur * 3.4, 0.2, BASS);
    }
  }
  // ---- Arpeggio / Akzente
  if (part.arp !== false) {
    const notes = chord.iv.map((iv) => 60 + chord.root + iv);
    const seq = tr.arp === 'updown' || (alt && tr.arp === 'up') ? [...notes, ...notes.slice(1, -1).reverse()] : notes;
    if ((tr.arp === 'up' || tr.arp === 'updown') && st % 2 === 0)
      note(c, t, hz(seq[(st / 2) % seq.length] + 12), stepDur * 1.2, 0.022, PLUCK, tr.echo);
    if (tr.arp === 'stab' && (st === 3 || st === 10)) notes.forEach((m) => note(c, t, hz(m), stepDur * 1.2, 0.016, PLUCK, true));
    if (tr.arp === 'eighths' && st % 4 === 2) note(c, t, hz(notes[(Math.floor(st / 4) + pos.bar) % notes.length] + 12), stepDur * 1.5, 0.022, PLUCK, true);
  }
  // ---- Drums (+ Fill im letzten Takt jedes Teils)
  if (drums !== 'none') {
    const fill = pos.bar === 3 && st >= 13 && drums === 'full' && pos.part % 2 === 1;
    if (tr.kick[st] === 'x' && (drums === 'full' || st === 0)) kick(c, t, 0.42);
    if ((tr.snare[st] === 'x' && drums === 'full') || fill) snare(c, t, fill ? 0.08 : 0.12);
    if (tr.hat[st] === 'x') noise(c, t, st % 4 === 2 ? 0.06 : 0.03, drums === 'full' ? 0.035 : 0.02, 'highpass', 8500);
  }
}

function advance(tr: Track) {
  pos.step++;
  if (pos.step < 16) return;
  pos.step = 0;
  pos.bar++;
  if (pos.bar < tr.sections[tr.arrangement[pos.part].s].chords.length) return;
  pos.bar = 0;
  pos.part++;
  if (pos.part < tr.arrangement.length) return;
  pos.part = 0;
  pos.loop++;
}

function tick() {
  const c = audioCtx();
  if (!c || !current) return;
  const tr = TRACKS[current];
  const stepDur = 60 / tr.bpm / 4;
  while (pos.next < c.currentTime + 0.15) {
    const swing = pos.step % 2 === 1 ? tr.swing * stepDur : 0;
    if (pos.next >= c.currentTime - 0.05) scheduleStep(c, tr, pos.next + swing);
    pos.next += stepDur;
    advance(tr);
  }
}

/** Track starten (wechselt mit kurzem Ausblenden). Muss nach einer Nutzer-Geste aufgerufen werden (Autoplay-Regeln). */
export function playMusic(id: TrackId) {
  wanted = id;
  if (!enabled) return;
  const c = audioCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  setup(c);
  if (current === id && timer) return;
  const startNew = () => {
    current = id;
    pos = { part: 0, bar: 0, step: 0, loop: 0, next: c.currentTime + 0.08 };
    echoDelay!.delayTime.setValueAtTime((60 / TRACKS[id].bpm) * 0.75, c.currentTime);
    master!.gain.cancelScheduledValues(c.currentTime);
    master!.gain.setValueAtTime(0, c.currentTime);
    master!.gain.linearRampToValueAtTime(volume * 0.9, c.currentTime + 0.8);
    timer ??= setInterval(tick, 25);
  };
  if (current && timer) {
    master!.gain.setTargetAtTime(0, c.currentTime, 0.12);
    current = null;
    setTimeout(startNew, 450);
  } else startNew();
}

export function stopMusic() {
  const c = audioCtx();
  if (c && master) master.gain.setTargetAtTime(0, c.currentTime, 0.1);
  current = null;
  if (timer) clearInterval(timer);
  timer = null;
}

/** App im Hintergrund → Audio pausieren. */
export function setAppVisible(visible: boolean) {
  const c = audioCtx();
  if (!c) return;
  if (visible) void c.resume();
  else void c.suspend();
}
