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
  ring: (k: number, delayMs: number) => blip(440 * 2 ** (k / 4), 0.09, 'square', 0.05, delayMs),
  hit: (big: boolean, delayMs = 0) => {
    blip(big ? 90 : 140, big ? 0.22 : 0.1, 'sawtooth', 0.07, delayMs);
    blip(big ? 60 : 100, big ? 0.25 : 0.1, 'square', 0.04, delayMs + 30);
  },
  crit: () => [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.08, 'square', 0.05, i * 55)),
  coin: () => [988, 1319].forEach((f, i) => blip(f, 0.07, 'square', 0.04, i * 60)),
  hurt: () => blip(110, 0.18, 'sawtooth', 0.07),
  spin: () => [0, 1, 2, 3, 4, 5].forEach((i) => blip(300 + i * 40, 0.03, 'triangle', 0.03, i * 45)),
  roll: () => [0, 1, 2].forEach((i) => blip(200 + i * 70, 0.04, 'triangle', 0.04, i * 70)),
  tear: () => [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => blip(1200 - i * 90, 0.03, 'sawtooth', 0.03, i * 30)),
  click: () => blip(660, 0.03, 'square', 0.03),
};
