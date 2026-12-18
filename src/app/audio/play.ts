// Pronunciation (spec §4.3): a checked clip served by tomaja first; browser speech only as the
// fallback, always given the kana reading. If neither exists the speaker button is hidden.
import { toHiragana } from '../../shared/content-types';

let clips: Record<string, string> = {};
let audioEl: HTMLAudioElement | null = null;
let lastClipUrl = '';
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
/** A clip the browser refused to autoplay; played on the next tap or key press if still wanted. */
let blocked: { reading: string; token: number } | null = null;
/** Voices that errored during synthesis in this session; skipped on subsequent plays. */
const failedVoices = new Set<string>();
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

function voiceKey(v: VoiceLike): string {
  return `${v.name}|${v.lang}`;
}

/** Ranks available Japanese voices, preferring natural speakers and avoiding novelty/Siri voices. */
export function rankJapaneseVoices<T extends VoiceLike>(voices: readonly T[]): T[] {
  const ja = voices.filter((v) => /^ja([-_]|$)/i.test(v.lang));
  if (!ja.length) return [];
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
  return [...ja].sort((a, b) => score(b) - score(a));
}

export function pickJapaneseVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  return rankJapaneseVoices(voices)[0] ?? null;
}

/**
 * Formats a reading for Web Speech synthesis.
 * Normalizes to NFC and appends a Japanese period to short isolated kana (≤ 3 chars) so
 * TTS phonemizers flush their buffer cleanly instead of silently dropping single voiced kana.
 */
export function speechText(reading: string): string {
  const s = reading.normalize('NFC').trim();
  if (!s) return '';
  if ([...s].length <= 3 && !/[。！？.!?]$/.test(s)) return `${s}。`;
  return s;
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
  const nfc = reading.normalize('NFC');
  return clips[nfc] ?? clips[toHiragana(nfc)];
}

const hasSpeech = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function candidateVoices(): SpeechSynthesisVoice[] {
  if (!hasSpeech()) return [];
  const ranked = rankJapaneseVoices(speechSynthesis.getVoices());
  if (!failedVoices.size) return ranked;
  const working = ranked.filter((v) => !failedVoices.has(voiceKey(v)));
  return working.length ? working : ranked;
}

function refreshVoice(): SpeechSynthesisVoice | null {
  const v = candidateVoices()[0] ?? null;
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

/**
 * True only when a checked clip exists. Listening questions need this rather than canPlay():
 * browser speech can fail without any error, which would leave a question nobody can answer.
 */
export function canListen(reading: string): boolean {
  return enabled && !!reading && !!clipFor(reading);
}

export function canPlay(reading: string): boolean {
  if (!enabled || !reading) return false;
  if (clipFor(reading)) return true;
  if (!jaVoice && hasSpeech()) jaVoice = candidateVoices()[0] ?? null;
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
      if (audioEl.readyState > 0) audioEl.currentTime = 0;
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
      if (res === 'failed' && lastClipUrl === url) lastClipUrl = '';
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
      if (lastClipUrl === url && el.readyState >= 1) {
        el.currentTime = 0;
      } else {
        el.src = url;
        lastClipUrl = url;
      }
      const p = el.play();
      if (p) {
        p.catch((e) => finish(e instanceof DOMException && e.name === 'NotAllowedError' ? 'blocked' : 'failed'));
      }
    } catch {
      finish('failed');
    }
  });
}

function speakWithVoice(spoken: string, voice: SpeechSynthesisVoice, token: number): Promise<'ok' | 'cancelled' | 'error'> {
  if (!hasSpeech() || token !== playToken) return Promise.resolve('cancelled');
  return new Promise((resolve) => {
    let done = false;
    let guard: ReturnType<typeof setTimeout> | null = null;
    let delayTimer: ReturnType<typeof setTimeout> | null = null;
    let u: SpeechSynthesisUtterance | null = null;
    const finish = (res: 'ok' | 'cancelled' | 'error') => {
      if (done) return;
      done = true;
      if (guard) clearTimeout(guard);
      if (delayTimer) clearTimeout(delayTimer);
      if (u && activeUtterance === u) activeUtterance = null;
      resolve(res);
    };
    const start = () => {
      if (done || token !== playToken) {
        finish('cancelled');
        return;
      }
      // Guard against browsers where SpeechSynthesisUtterance.onend occasionally fails to fire.
      const maxMs = Math.min(5500, Math.max(1500, spoken.length * 420));
      guard = setTimeout(() => finish(token === playToken ? 'ok' : 'cancelled'), maxMs);
      try {
        if (speechSynthesis.paused) speechSynthesis.resume();
        u = new SpeechSynthesisUtterance(spoken);
        u.voice = voice;
        u.lang = voice.lang || 'ja-JP';
        u.rate = 0.92;
        u.onend = () => finish(token === playToken ? 'ok' : 'cancelled');
        u.onerror = (e?: SpeechSynthesisErrorEvent) => {
          const code = e?.error;
          if (token !== playToken || code === 'canceled' || code === 'interrupted') {
            finish('cancelled');
          } else {
            finish('error');
          }
        };
        activeUtterance = u;
        speechSynthesis.speak(u);
      } catch {
        finish('error');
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

async function speakAsync(text: string, token: number): Promise<boolean> {
  if (!hasSpeech() || token !== playToken) return false;
  const spoken = speechText(text);
  if (!spoken) return false;
  const voices = candidateVoices();
  if (!voices.length && jaVoice) voices.push(jaVoice);
  if (!voices.length) return false;

  const maxTries = Math.min(2, voices.length);
  for (let i = 0; i < maxTries; i++) {
    const voice = voices[i];
    if (voice !== jaVoice) jaVoice = voice;
    const res = await speakWithVoice(spoken, voice, token);
    if (res === 'ok') return true;
    if (res === 'cancelled' || token !== playToken) return false;
    failedVoices.add(voiceKey(voice));
  }
  return false;
}

export function speak(text: string): boolean {
  if (!hasSpeech()) return false;
  const spoken = speechText(text);
  if (!spoken) return false;
  const voice = jaVoice ?? refreshVoice();
  if (!voice) return false;
  cancelSpeech();
  const u = new SpeechSynthesisUtterance(spoken);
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
  lastClipUrl = '';
  jaVoice = null;
  voicesTried = false;
  voicesPromise = null;
  resolvePendingVoices = null;
  voicesListenerBound = false;
  enabled = true;
  playToken = 0;
  activeUtterance = null;
  lastCancelAt = 0;
  blocked = null;
  failedVoices.clear();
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
    if (token !== playToken) return false;
    if (res === 'blocked') {
      blocked = { reading, token };
      return false;
    }
  }
  if (token !== playToken) return false;
  if (!voicesTried) await loadVoices();
  if (token !== playToken) return false;
  return speakAsync(reading, token);
}

/**
 * Browsers refuse to autoplay sound until the page has been tapped (e.g. after a reload in the
 * middle of a session). Call from a tap or key press: plays the refused clip, unless something
 * else has been played or stopped since.
 */
export function retryBlocked(): void {
  const b = blocked;
  blocked = null;
  if (b && b.token === playToken) void play(b.reading);
}

/** Fetches clips ahead so audio in a lesson is instant (the service worker then keeps them). */
export function prefetch(readings: string[]): void {
  for (const r of readings) {
    const url = clipFor(r);
    if (url) fetch(url).catch(() => {});
  }
}
