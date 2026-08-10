// Tiny WebAudio chime for level-up. Created lazily on first call so
// browsers (esp. iOS Safari) only initialize after a user gesture.
let ctx: AudioContext | null = null;

const ensureCtx = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

const playNote = (c: AudioContext, freq: number, start: number, dur = 0.8, gain = 0.25) => {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  osc.connect(g).connect(c.destination);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.start(start);
  osc.stop(start + dur + 0.05);
};

// Three rising notes — a small "skål" fanfare.
export const playLevelUp = () => {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime + 0.02;
  // C5 E5 G5 (a major triad arpeggio) plus a soft high bell.
  playNote(c, 523.25, now, 0.55, 0.3);
  playNote(c, 659.25, now + 0.14, 0.55, 0.3);
  playNote(c, 783.99, now + 0.28, 0.9, 0.32);
  playNote(c, 1046.5, now + 0.42, 1.4, 0.22);
};

// Warm up (some browsers want this triggered from a user gesture).
export const warmAudio = () => {
  ensureCtx();
};
