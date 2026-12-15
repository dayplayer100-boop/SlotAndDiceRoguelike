/** Tiny WebAudio chiptune blips — no audio files needed. */
let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('reelrogue.muted') === '1';

/** Shared AudioContext (sound effects + music). */
export function audioCtx(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    return ctx;
  } catch {
    return null;
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem('reelrogue.muted', m ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function blip(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = 0.05, delayMs = 0) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    /* audio unavailable */
  }
}

export const sfx = {
  /** Walze rastet ein. */
  tick: (k = 0) => {
    blip(180 + k * 30, 0.06, 'square', 0.06);
    blip(90, 0.05, 'triangle', 0.05, 10);
  },
  /** Wertungsschritt – steigt mit k. */
  step: (k: number, delayMs = 0) => blip(330 * 2 ** (Math.min(k, 20) / 12), 0.07, 'square', 0.045, delayMs),
  ring: (k: number, delayMs = 0) => {
    blip(660 * 2 ** (Math.min(k, 12) / 7), 0.1, 'triangle', 0.06, delayMs);
    blip(1320 * 2 ** (Math.min(k, 12) / 7), 0.05, 'square', 0.02, delayMs + 30);
  },
  total: (big: boolean) => {
    [523, 659, 784].forEach((f, i) => blip(f, 0.09, 'square', 0.05, i * 60));
    if (big) blip(1047, 0.25, 'square', 0.05, 200);
  },
  combo: () => [392, 523, 659].forEach((f, i) => blip(f, 0.07, 'triangle', 0.06, i * 40)),
  jackpot: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => blip(f, 0.1, 'square', 0.05, i * 80)),
  clear: () => [392, 523, 659, 784, 1047].forEach((f, i) => blip(f, 0.12, 'triangle', 0.07, i * 90)),
  fail: () => [392, 330, 262, 196].forEach((f, i) => blip(f, 0.2, 'sawtooth', 0.05, i * 150)),
  coin: () => [988, 1319].forEach((f, i) => blip(f, 0.07, 'square', 0.04, i * 60)),
  buy: () => [660, 880, 1320].forEach((f, i) => blip(f, 0.06, 'square', 0.04, i * 50)),
  spin: () => [0, 1, 2, 3, 4, 5].forEach((i) => blip(200 + i * 50, 0.04, 'triangle', 0.035, i * 35)),
  click: () => blip(660, 0.03, 'square', 0.03),
};
