// Tactile Web Audio UI sound effects: warm marimba/celesta chimes with zero external assets.
// Gracefully no-ops in SSR, headless browsers, or when disabled.

let enabled = true;
let ctx: AudioContext | null = null;

export function setSfxEnabled(on: boolean): void {
  enabled = on;
}

export function isSfxEnabled(): boolean {
  return enabled;
}

function getContext(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  filterFreq?: number;
}

function playTone(c: AudioContext, opts: ToneOpts): void {
  const t0 = c.currentTime + (opts.delay ?? 0);
  const tEnd = t0 + opts.duration;

  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(opts.freq, t0);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, tEnd);
  }

  // Soft 6ms attack avoids speaker clicks; exponential tail sounds acoustic and warm.
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(opts.gain, t0 + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  if (opts.filterFreq) {
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, t0);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }
  env.connect(c.destination);

  osc.start(t0);
  osc.stop(tEnd + 0.015);
}

/** Layered bell/marimba note: warm triangle body + quiet octave sine sparkle. */
function bellNote(c: AudioContext, freq: number, delay: number, duration: number, gain: number): void {
  playTone(c, { freq, delay, duration, gain, type: 'triangle', filterFreq: 3800 });
  playTone(c, { freq: freq * 2, delay, duration: duration * 0.65, gain: gain * 0.22, type: 'sine', filterFreq: 5200 });
}

/** Subtle wooden tap for buttons and navigation actions. */
export function playTap(): void {
  const c = getContext();
  if (!c) return;
  playTone(c, { freq: 520, endFreq: 280, duration: 0.036, gain: 0.055, type: 'sine' });
}

/** Light upward wooden pop when placing a tile. */
export function playTilePlace(): void {
  const c = getContext();
  if (!c) return;
  playTone(c, { freq: 440, endFreq: 610, duration: 0.055, gain: 0.085, type: 'triangle', filterFreq: 2400 });
}

/** Soft downward pop when returning a tile to the pool. */
export function playTileRemove(): void {
  const c = getContext();
  if (!c) return;
  playTone(c, { freq: 430, endFreq: 300, duration: 0.055, gain: 0.07, type: 'sine', filterFreq: 1800 });
}

/** Bright, warm two-note chime on a correct answer; subtly lifts in pitch on streaks. */
export function playCorrect(streak = 0): void {
  const c = getContext();
  if (!c) return;
  // Gentle upward pitch lift on streaks >= 3 (capped at +4 semitones so it stays musical).
  const liftSemis = streak >= 3 ? Math.min(streak - 2, 4) : 0;
  const mult = Math.pow(2, liftSemis / 12);
  const f1 = 659.25 * mult; // E5
  const f2 = 880.0 * mult; // A5
  bellNote(c, f1, 0, 0.16, 0.13);
  bellNote(c, f2, 0.085, 0.28, 0.14);
  if (streak >= 3) {
    // Extra light sparkle shimmer on hot streaks.
    playTone(c, { freq: f2 * 1.5, delay: 0.165, duration: 0.22, gain: 0.055, type: 'sine' });
  }
}

/** Warm, gentle descending two-note marimba tone on an incorrect answer (never harsh). */
export function playWrong(): void {
  const c = getContext();
  if (!c) return;
  playTone(c, { freq: 311.13, endFreq: 298, delay: 0, duration: 0.14, gain: 0.11, type: 'triangle', filterFreq: 850 });
  playTone(c, { freq: 246.94, endFreq: 232, delay: 0.115, duration: 0.22, gain: 0.11, type: 'triangle', filterFreq: 750 });
}

/** Soft neutral nudge for a second attempt on typed answers. */
export function playRetry(): void {
  const c = getContext();
  if (!c) return;
  playTone(c, { freq: 370, delay: 0, duration: 0.08, gain: 0.07, type: 'sine', filterFreq: 1400 });
  playTone(c, { freq: 330, delay: 0.08, duration: 0.12, gain: 0.07, type: 'sine', filterFreq: 1400 });
}

/** Cheerful rising garden arpeggio when completing a Planting or Watering session. */
export function playComplete(): void {
  const c = getContext();
  if (!c) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
  notes.forEach((f, i) => {
    bellNote(c, f, i * 0.09, i === notes.length - 1 ? 0.58 : 0.22, i === notes.length - 1 ? 0.14 : 0.11);
  });
  // Soft warm chord bloom under the top C6.
  playTone(c, { freq: 659.25, delay: 0.27, duration: 0.5, gain: 0.055, type: 'sine' });
  playTone(c, { freq: 783.99, delay: 0.27, duration: 0.5, gain: 0.055, type: 'sine' });
}
