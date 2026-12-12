// Pronunciation (spec §4.3): a checked clip served by tomaja first; browser speech only as the
// fallback, always given the kana reading. If neither exists the speaker button is hidden.
import { toHiragana } from '../../shared/content-types';

let clips: Record<string, string> = {};
let audioEl: HTMLAudioElement | null = null;
let jaVoice: SpeechSynthesisVoice | null = null;
let voicesTried = false;
let voicesPromise: Promise<SpeechSynthesisVoice | null> | null = null;
let resolvePendingVoices: ((v: SpeechSynthesisVoice | null) => void) | null = null;
let voicesListenerBound = false;
let enabled = true;
/** Incremented on every play/stop so overlapping requests cancel cleanly. */
let playToken = 0;
/** Retained at module scope so Chrome does not GC an utterance mid-playback. */
let activeUtterance: SpeechSynthesisUtterance | null = null;
/** Last speechSynthesis.cancel() timestamp; macOS Chromium wedges if speak() follows synchronously. */
let lastCancelAt = 0;
const CANCEL_COOLDOWN_MS = 80;
const changeListeners = new Set<() => void>();

/** macOS/OS novelty voices that sort alphabetically before real Japanese voices (e.g. Eddy, Flo). */
const NOVELTY_VOICE =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|eddy|flo|good news|grandma|grandpa|jester|organ|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;

/** macOS Siri voices are listed by Chromium but fail silently because Apple restricts access. */
const SIRI_VOICE = /\bsiri\b/i;

const PREFERRED_VOICES: [RegExp, number][] = [
  [/\b(neural|natural|premium|enhanced)\b/i, 40],
  [/\b(kyoko|nanami)\b/i, 36],
  [/\b(o-ren|oren|hattori|otoya|sayaka|haruka|ayumi)\b/i, 32],
  [/google.*日本語|google.*japanese/i, 30],
  [/\b(ichiro|mizuki|takumi)\b/i, 24],
];

export type VoiceLike = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>;

/** Ranks available Japanese voices, preferring natural speakers and avoiding novelty/Siri voices. */
export function pickJapaneseVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  const ja = voices.filter((v) => /^ja([-_]|$)/i.test(v.lang));
  if (!ja.length) return null;
  const score = (v: T): number => {
    let s = 0;
    if (NOVELTY_VOICE.test(v.name)) s -= 120;
    if (SIRI_VOICE.test(v.name)) s -= 80;
    for (const [re, pts] of PREFERRED_VOICES) {
      if (re.test(v.name)) s += pts;
    }
    if (/^ja[-_]JP$/i.test(v.lang)) s += 5;
    if (v.localService && !/google|natural|neural/i.test(v.name)) s += 2;
    return s;
  };
  let best = ja[0];
  let bestScore = score(best);
  for (let i = 1; i < ja.length; i++) {
    const sc = score(ja[i]);
    if (sc > bestScore) {
      best = ja[i];
      bestScore = sc;
    }
  }
  return best;
}

function notifyChange(): void {
  for (const fn of changeListeners) fn();
}

/** Subscribe to availability changes (clips set or Japanese speech voice loaded). */
export function onAudioChange(fn: () => void): () => void {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}

export function setClips(map: Record<string, string>): void {
  clips = map;
  notifyChange();
}

export function setAudioEnabled(on: boolean): void {
  enabled = on;
  if (!on) stop();
}

function clipFor(reading: string): string | undefined {
  return clips[reading] ?? clips[toHiragana(reading)];
}

const hasSpeech = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function refreshVoice(): SpeechSynthesisVoice | null {
  if (!hasSpeech()) return null;
  const v = pickJapaneseVoice(speechSynthesis.getVoices());
  if (v && v !== jaVoice) {
    jaVoice = v;
    voicesTried = true;
    notifyChange();
  }
  return v;
}

/** Waits for voices (they load asynchronously in some browsers), with retries. */
export function loadVoices(): Promise<SpeechSynthesisVoice | null> {
  if (!hasSpeech()) return Promise.resolve(null);
  const immediate = refreshVoice();
  if (immediate) return Promise.resolve(immediate);
  if (voicesPromise) return voicesPromise;

  voicesPromise = new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;
    const finish = (v: SpeechSynthesisVoice | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (resolvePendingVoices === finish) resolvePendingVoices = null;
      voicesTried = true;
      voicesPromise = null;
      resolve(v);
    };
    resolvePendingVoices = finish;
    const find = () => {
      const v = refreshVoice();
      if (v || tries++ >= 10) {
        finish(v);
        return;
      }
      timer = setTimeout(find, 250);
    };
    if (!voicesListenerBound) {
      voicesListenerBound = true;
      speechSynthesis.addEventListener?.('voiceschanged', () => {
        const v = refreshVoice();
        if (v) resolvePendingVoices?.(v);
      });
    }
    find();
  });
  return voicesPromise;
}

export function canPlay(reading: string): boolean {
  if (!enabled || !reading) return false;
  if (clipFor(reading)) return true;
  if (!jaVoice && hasSpeech()) jaVoice = pickJapaneseVoice(speechSynthesis.getVoices());
  return !!jaVoice;
}

function cancelSpeech(): void {
  if (!hasSpeech()) return;
  // Never call speechSynthesis.cancel() when idle: on macOS Chromium it wedges AVSpeechSynthesizer.
  const busy = activeUtterance !== null || speechSynthesis.speaking || speechSynthesis.pending;
  activeUtterance = null;
  if (!busy) return;
  try {
    speechSynthesis.cancel();
    lastCancelAt = Date.now();
  } catch {
    // ignore
  }
}

/** Immediately stops any active pronunciation clip or speech utterance. */
export function stop(): void {
  playToken++;
  if (audioEl) {
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch {
      // ignore
    }
  }
  cancelSpeech();
}

function playClip(url: string, token: number): Promise<'ok' | 'blocked' | 'failed'> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (res: 'ok' | 'blocked' | 'failed') => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      el.removeEventListener('ended', onEnd);
      el.removeEventListener('error', onErr);
      el.removeEventListener('pause', onPause);
      resolve(res);
    };
    audioEl ??= new Audio();
    const el = audioEl;
    const onEnd = () => finish(token === playToken ? 'ok' : 'failed');
    const onErr = () => finish('failed');
    const onPause = () => {
      if (token !== playToken) finish('failed');
    };
    const guard = setTimeout(() => finish(token === playToken ? 'ok' : 'failed'), 8000);
    el.addEventListener('ended', onEnd);
    el.addEventListener('error', onErr);
    el.addEventListener('pause', onPause);
    try {
      el.pause();
      el.src = url;
      el.currentTime = 0;
      const p = el.play();
      if (p) {
        p.catch((e) => finish(e instanceof DOMException && e.name === 'NotAllowedError' ? 'blocked' : 'failed'));
      }
    } catch {
      finish('failed');
    }
  });
}

function speakAsync(text: string, token: number): Promise<boolean> {
  if (!hasSpeech() || token !== playToken) return Promise.resolve(false);
  const voice = jaVoice ?? refreshVoice();
  if (!voice) return Promise.resolve(false);
  return new Promise((resolve) => {
    let done = false;
    let guard: ReturnType<typeof setTimeout> | null = null;
    let delayTimer: ReturnType<typeof setTimeout> | null = null;
    let u: SpeechSynthesisUtterance | null = null;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      if (guard) clearTimeout(guard);
      if (delayTimer) clearTimeout(delayTimer);
      if (u && activeUtterance === u) activeUtterance = null;
      resolve(ok);
    };
    const start = () => {
      if (done || token !== playToken) {
        finish(false);
        return;
      }
      // Guard against browsers where SpeechSynthesisUtterance.onend occasionally fails to fire.
      const maxMs = Math.min(5500, Math.max(1500, text.length * 420));
      guard = setTimeout(() => finish(token === playToken), maxMs);
      try {
        if (speechSynthesis.paused) speechSynthesis.resume();
        u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang || 'ja-JP';
        u.rate = 0.92;
        u.onend = () => finish(token === playToken);
        u.onerror = () => finish(false);
        activeUtterance = u;
        speechSynthesis.speak(u);
      } catch {
        finish(false);
      }
    };
    // Allow macOS AVSpeechSynthesizer to settle after a real cancel() before speaking again.
    const cooldown = lastCancelAt ? CANCEL_COOLDOWN_MS - (Date.now() - lastCancelAt) : 0;
    if (cooldown > 0) {
      delayTimer = setTimeout(start, cooldown);
    } else {
      start();
    }
  });
}

export function speak(text: string): boolean {
  if (!hasSpeech()) return false;
  const voice = jaVoice ?? refreshVoice();
  if (!voice) return false;
  cancelSpeech();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang || 'ja-JP';
  u.rate = 0.92;
  u.onend = () => {
    if (activeUtterance === u) activeUtterance = null;
  };
  u.onerror = () => {
    if (activeUtterance === u) activeUtterance = null;
  };
  activeUtterance = u;
  const run = () => {
    if (activeUtterance !== u) return;
    if (speechSynthesis.paused) speechSynthesis.resume();
    speechSynthesis.speak(u);
  };
  const cooldown = lastCancelAt ? CANCEL_COOLDOWN_MS - (Date.now() - lastCancelAt) : 0;
  if (cooldown > 0) setTimeout(run, cooldown);
  else run();
  return true;
}

/** Reset internal playback state (for unit tests). */
export function _resetForTest(): void {
  clips = {};
  audioEl = null;
  jaVoice = null;
  voicesTried = false;
  voicesPromise = null;
  resolvePendingVoices = null;
  voicesListenerBound = false;
  enabled = true;
  playToken = 0;
  activeUtterance = null;
  lastCancelAt = 0;
  changeListeners.clear();
}

/**
 * Plays a reading and resolves once playback finishes (or is cancelled/skipped).
 * Returns true if audio played to completion, false if skipped, blocked, or interrupted.
 */
export async function play(reading: string): Promise<boolean> {
  if (!enabled || !reading) return false;
  stop();
  const token = playToken;
  const url = clipFor(reading);
  if (url) {
    const res = await playClip(url, token);
    if (res === 'ok') return true;
    if (res === 'blocked' || token !== playToken) return false;
  }
  if (token !== playToken) return false;
  if (!voicesTried) await loadVoices();
  if (token !== playToken) return false;
  return speakAsync(reading, token);
}

/** Fetches clips ahead so audio in a lesson is instant (the service worker then keeps them). */
export function prefetch(readings: string[]): void {
  for (const r of readings) {
    const url = clipFor(r);
    if (url) fetch(url).catch(() => {});
  }
}
