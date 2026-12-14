/**
 * Prozedurale Chiptune-Musik (WebAudio, keine Audiodateien). 4 eigene Tracks mit Teilen A/B/C,
 * Arrangement über ~2–3 Minuten und Variationen pro Durchlauf (Echo-Stimme, Arpeggio-Muster, Drum-Fills).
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
    title: 'Neonwalzen',
    bpm: 112,
    bass: 'pulse',
    arp: 'up',
    echo: true,
    swing: 0,
    kick: 'x.....x...x.....',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    sections: {
      A: {
        chords: ['Am', 'F', 'C', 'G'],
        lead: ['E5 - - A5 G5 - E5 D5', 'C5 - - - A4 - C5 D5', 'E5 - G5 - E5 D5 C5 -', 'D5 - - B4 - - . .'],
      },
      A2: {
        chords: ['Am', 'F', 'C', 'G'],
        lead: ['E5 - - A5 G5 - E5 D5', 'C5 - - - A4 - C5 D5', 'E5 - G5 - A5 - C6 -', 'B5 - G5 - D5 - E5 -'],
      },
      B: {
        chords: ['F', 'G', 'Em', 'Am'],
        lead: ['A5 - - G5 F5 - E5 -', 'D5 - E5 F5 G5 - - .', 'B5 - - A5 G5 - E5 -', 'A5 - - - . . E5 G5'],
      },
      C: {
        chords: ['Dm', 'Am', 'Dm', 'E'],
        lead: ['. . . . . . . .', '. . . . . . . .', 'F5 - E5 - D5 - C5 -', 'B4 - - - G#4 - B4 -'],
      },
    },
    arrangement: [
      { s: 'C', drums: 'none', lead: false },
      { s: 'C', drums: 'light' },
      { s: 'A' },
      { s: 'A2' },
      { s: 'B' },
      { s: 'A2' },
      { s: 'C', drums: 'light' },
      { s: 'B' },
      { s: 'A' },
      { s: 'B', lead: false },
    ],
  },
  battle: {
    title: 'Dolchhagel',
    bpm: 138,
    bass: 'drive',
    arp: 'stab',
    echo: false,
    swing: 0,
    kick: 'x...x...x...x...',
    snare: '....x.......x..x',
    hat: 'x.x.x.x.x.x.x.x.',
    sections: {
      A: {
        chords: ['Em', 'C', 'G', 'D'],
        lead: ['E5 . E5 G5 . B5 A5 G5', 'E5 - . . G5 - E5 D5', 'D5 . D5 G5 . B5 A5 G5', 'F#5 - - E5 D5 - . .'],
      },
      A2: {
        chords: ['Em', 'C', 'G', 'D'],
        lead: ['E5 . E5 G5 . B5 A5 G5', 'E5 - . . G5 - E5 D5', 'D5 . D5 G5 . B5 A5 G5', 'F#5 - A5 - B5 - D6 -'],
      },
      B: {
        chords: ['Am', 'C', 'Em', 'D'],
        lead: ['C6 - B5 A5 - G5 E5 -', 'G5 - - - E5 - G5 A5', 'B5 - - A5 G5 - F#5 E5', 'F#5 - - - D5 - F#5 -'],
      },
      C: {
        chords: ['C', 'D', 'Em', 'Em'],
        lead: ['G4 - C5 - E5 - G5 -', 'F#5 - - - D5 - A4 -', 'B4 - E5 - G5 - B5 -', 'B5 - - - - - . .'],
      },
    },
    arrangement: [
      { s: 'A', lead: false, drums: 'light' },
      { s: 'A' },
      { s: 'A2' },
      { s: 'B' },
      { s: 'C', drums: 'light' },
      { s: 'A2' },
      { s: 'B' },
      { s: 'C' },
      { s: 'A', lead: false },
    ],
  },
  boss: {
    title: 'Die Bank gewinnt immer',
    bpm: 150,
    bass: 'gallop',
    arp: 'updown',
    echo: false,
    swing: 0,
    kick: 'x..x..x.x..x..x.',
    snare: '....x.......x.xx',
    hat: 'xxx.xxx.xxx.xxx.',
    sections: {
      A: {
        chords: ['Dm', 'Bb', 'Gm', 'A'],
        lead: ['D5 - A4 - D5 E5 F5 -', 'F5 - E5 D5 - - . .', 'G5 - D5 - G5 A5 Bb5 -', 'A5 - C#6 - A5 - E5 -'],
      },
      B: {
        chords: ['Dm', 'C', 'Bb', 'A'],
        lead: ['A5 - - G5 F5 - E5 D5', 'E5 - - - C5 - E5 G5', 'F5 - - E5 D5 - Bb4 -', 'C#5 - E5 - A5 - - -'],
      },
      C: {
        chords: ['Gm', 'Dm', 'Eb', 'A'],
        lead: ['G4 - Bb4 - D5 - G5 -', 'F5 - - - D5 - A4 -', 'Eb5 - G5 - Bb5 - G5 -', 'A5 - - - - . A4 .'],
      },
    },
    arrangement: [
      { s: 'A', lead: false, drums: 'light' },
      { s: 'A' },
      { s: 'B' },
      { s: 'A' },
      { s: 'C' },
      { s: 'C', lead: false },
      { s: 'B' },
      { s: 'A' },
    ],
  },
  lounge: {
    title: 'Hinterzimmer',
    bpm: 96,
    bass: 'walk',
    arp: 'eighths',
    echo: true,
    swing: 0.18,
    kick: 'x.......x.......',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    sections: {
      A: {
        chords: ['FM7', 'Dm7', 'Gm7', 'C7'],
        lead: ['A5 - - C6 - A5 G5 -', 'F5 - - - D5 - F5 A5', 'Bb5 - - A5 G5 - F5 -', 'E5 - - - G5 - - .'],
      },
      B: {
        chords: ['BbM7', 'Am7', 'Gm7', 'C7'],
        lead: ['D6 - - C6 Bb5 - A5 -', 'C6 - - - A5 - E5 -', 'F5 - G5 - A5 - Bb5 -', 'C6 - - - - - . .'],
      },
      C: {
        chords: ['Dm7', 'Am7', 'BbM7', 'C7'],
        lead: ['F5 - - - . . . .', 'E5 - - - . . . .', 'D5 - - - F5 - - -', 'G5 - - - E5 - C5 -'],
      },
    },
    arrangement: [
      { s: 'C', lead: false, drums: 'light' },
      { s: 'A' },
      { s: 'B' },
      { s: 'A' },
      { s: 'C' },
      { s: 'B', lead: false },
      { s: 'B' },
      { s: 'A' },
      { s: 'C', drums: 'light' },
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
let pulse25: PeriodicWave | null = null;
let pulse12: PeriodicWave | null = null;
let noiseBuf: AudioBuffer | null = null;

function pulseWave(c: AudioContext, duty: number) {
  const n = 32;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return c.createPeriodicWave(re, im);
}

function setup(c: AudioContext) {
  if (master) return;
  master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);
  echoIn = c.createGain();
  echoIn.gain.value = 0.28;
  const d = c.createDelay(1);
  d.delayTime.value = 0.32;
  const fb = c.createGain();
  fb.gain.value = 0.32;
  echoIn.connect(d);
  d.connect(fb).connect(d);
  d.connect(master);
  pulse25 = pulseWave(c, 0.25);
  pulse12 = pulseWave(c, 0.125);
  noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function tone(c: AudioContext, t: number, f: number, dur: number, vol: number, wave: PeriodicWave | OscillatorType, echo = false, vib = false) {
  const o = c.createOscillator();
  const g = c.createGain();
  if (typeof wave === 'string') o.type = wave as OscillatorType;
  else o.setPeriodicWave(wave);
  o.frequency.setValueAtTime(f, t);
  if (vib && dur > 0.3) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 5.5;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(f * 0.012, t + dur * 0.6);
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.setValueAtTime(vol * 0.8, t + Math.max(0.01, dur - 0.04));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  if (echo && echoIn) g.connect(echoIn);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(c: AudioContext, t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number) {
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master!);
  s.start(t);
  s.stop(t + dur + 0.02);
}

function kick(c: AudioContext, t: number, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.18);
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
  // ---- Lead (+ Echo-Stimme in jedem 2. Durchlauf)
  if (part.lead !== false) {
    for (const n of parseBar(sec.lead[pos.bar])) {
      if (n.step !== st) continue;
      const dur = n.len * stepDur * 0.95;
      tone(c, t, hz(n.midi), dur, 0.11, pulse25!, tr.echo, true);
      if (alt) tone(c, t + stepDur * 3, hz(n.midi - 12), dur * 0.8, 0.045, pulse12!);
    }
  }
  // ---- Bass
  if (part.bass !== false) {
    const r = 36 + chord.root; // C2-Oktave
    const fifth = r + 7;
    const b = tr.bass;
    if (b === 'pulse' && [0, 6, 8, 14].includes(st)) tone(c, t, hz(st === 14 ? r + 12 : r), stepDur * 1.8, 0.16, 'triangle');
    if (b === 'drive' && st % 2 === 0) tone(c, t, hz(st % 8 === 6 ? r + 12 : r), stepDur * 1.7, 0.16, 'triangle');
    if (b === 'gallop' && [0, 3, 4, 7, 8, 11, 12, 15].includes(st)) tone(c, t, hz(st >= 12 && pos.bar === 3 ? fifth : r), stepDur * 0.9, 0.17, 'triangle');
    if (b === 'walk' && st % 4 === 0) {
      const seq = [r, r + chord.iv[1], fifth, r + (chord.iv[3] ?? 12)];
      tone(c, t, hz(seq[st / 4]), stepDur * 3.6, 0.16, 'triangle');
    }
  }
  // ---- Arpeggio
  if (part.arp !== false) {
    const notes = chord.iv.map((iv) => 60 + chord.root + iv);
    const seq = tr.arp === 'updown' || (alt && tr.arp === 'up') ? [...notes, ...notes.slice(1, -1).reverse()] : notes;
    if (tr.arp === 'up' || tr.arp === 'updown') tone(c, t, hz(seq[st % seq.length] + (st >= 8 && alt ? 12 : 0)), stepDur * 0.9, 0.028, pulse12!);
    if (tr.arp === 'stab' && (st === 2 || st === 6 || st === 10 || st === 14)) notes.forEach((m) => tone(c, t, hz(m), stepDur * 0.8, 0.022, pulse12!));
    if (tr.arp === 'eighths' && st % 2 === 0) tone(c, t, hz(notes[(st / 2) % notes.length] + 12), stepDur * 1.6, 0.025, pulse12!, tr.echo);
  }
  // ---- Drums (+ Fill im letzten Takt jedes Teils)
  if (drums !== 'none') {
    const fill = pos.bar === 3 && st >= 12 && drums === 'full';
    if (tr.kick[st] === 'x' && (drums === 'full' || st % 8 === 0)) kick(c, t, 0.5);
    if ((tr.snare[st] === 'x' && drums === 'full') || fill) noise(c, t, 0.12, fill ? 0.16 : 0.2, 'bandpass', 1800);
    if (tr.hat[st] === 'x') noise(c, t, 0.035, drums === 'full' ? 0.07 : 0.04, 'highpass', 7000);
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
