import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  _resetForTest,
  canListen,
  canPlay,
  loadVoices,
  onAudioChange,
  pickJapaneseVoice,
  play,
  retryBlocked,
  setClips,
  speechText,
  stop,
  type VoiceLike,
} from '../../src/app/audio/play';

describe('pickJapaneseVoice', () => {
  it('skips macOS novelty voices that sort ahead of Kyoko', () => {
    const macVoices: VoiceLike[] = [
      { name: 'Eddy (Japanese (Japan))', lang: 'ja-JP', localService: true },
      { name: 'Flo (Japanese (Japan))', lang: 'ja-JP', localService: true },
      { name: 'Grandma (Japanese (Japan))', lang: 'ja-JP', localService: true },
      { name: 'Kyoko', lang: 'ja-JP', localService: true },
      { name: 'Reed (Japanese (Japan))', lang: 'ja-JP', localService: true },
      { name: 'Samantha', lang: 'en-US', localService: true },
    ];
    expect(pickJapaneseVoice(macVoices)?.name).toBe('Kyoko');
  });

  it('prefers working voices over macOS Siri voices that fail silently in Chromium', () => {
    const voices: VoiceLike[] = [
      { name: 'Siri (Japanese (Japan))', lang: 'ja-JP', localService: true },
      { name: 'Kyoko', lang: 'ja-JP', localService: true },
    ];
    expect(pickJapaneseVoice(voices)?.name).toBe('Kyoko');
  });

  it('prefers enhanced/neural/natural voices when available', () => {
    const voices: VoiceLike[] = [
      { name: 'Kyoko', lang: 'ja-JP', localService: true },
      { name: 'Kyoko (Enhanced)', lang: 'ja-JP', localService: true },
      { name: 'Microsoft Haruka - Japanese', lang: 'ja-JP', localService: true },
    ];
    expect(pickJapaneseVoice(voices)?.name).toBe('Kyoko (Enhanced)');
  });

  it('picks Google 日本語 over generic fallback voices', () => {
    const voices: VoiceLike[] = [
      { name: 'Japanese Default', lang: 'ja-JP', localService: true },
      { name: 'Google 日本語', lang: 'ja-JP', localService: false },
    ];
    expect(pickJapaneseVoice(voices)?.name).toBe('Google 日本語');
  });

  it('returns null when no Japanese voices exist', () => {
    const voices: VoiceLike[] = [
      { name: 'Samantha', lang: 'en-US', localService: true },
      { name: 'Thomas', lang: 'fr-FR', localService: true },
    ];
    expect(pickJapaneseVoice(voices)).toBeNull();
  });
});

describe('speechText', () => {
  it('terminates short isolated kana with a Japanese period and normalizes NFD', () => {
    expect(speechText('ぎ')).toBe('ぎ。');
    expect(speechText('ご')).toBe('ご。');
    expect(speechText('ぎゃ')).toBe('ぎゃ。');
    expect(speechText('き\u3099')).toBe('ぎ。');
    expect(speechText('ぎ。')).toBe('ぎ。');
    expect(speechText('わたしはせんせいです')).toBe('わたしはせんせいです');
  });
});

class FakeUtterance {
  text: string;
  voice: VoiceLike | null = null;
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onerror: ((e?: { error?: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

function installFakeSpeech(initialVoices: VoiceLike[]) {
  let voices = initialVoices;
  const listeners = new Set<() => void>();
  const spoken: FakeUtterance[] = [];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    setVoices: (next: VoiceLike[]) => {
      voices = next;
      for (const fn of listeners) fn();
    },
    addEventListener: (_type: string, fn: () => void) => {
      listeners.add(fn);
    },
    cancel: vi.fn(() => {
      synth.speaking = false;
      synth.pending = false;
      const last = spoken[spoken.length - 1];
      last?.onerror?.({ error: 'canceled' });
    }),
    resume: vi.fn(() => {
      synth.paused = false;
    }),
    speak: vi.fn((u: FakeUtterance) => {
      spoken.push(u);
      synth.speaking = true;
    }),
    finishLast: () => {
      synth.speaking = false;
      const last = spoken[spoken.length - 1];
      last?.onend?.();
    },
    failLast: (error = 'synthesis-failed') => {
      synth.speaking = false;
      const last = spoken[spoken.length - 1];
      last?.onerror?.({ error });
    },
  };
  vi.stubGlobal('window', { speechSynthesis: synth });
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  return { synth, spoken };
}

function installFakeAudio(mode: 'ok' | 'fail' | 'blocked-once' = 'ok') {
  const events: string[] = [];
  let srcVal = '';
  const listeners = new Map<string, Set<() => void>>();
  class FakeAudio {
    readyState = 0;
    private _currentTime = 0;
    get src() {
      return srcVal;
    }
    set src(v: string) {
      srcVal = v;
      this.readyState = 0;
      events.push(`src:${v}`);
    }
    get currentTime() {
      return this._currentTime;
    }
    set currentTime(v: number) {
      if (this.readyState === 0) throw new Error('InvalidStateError');
      this._currentTime = v;
      events.push(`seek:${v}`);
    }
    addEventListener(type: string, fn: () => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(fn);
      listeners.set(type, set);
    }
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    }
    pause() {
      events.push('pause');
    }
    play() {
      events.push(`play:${srcVal}`);
      if (mode === 'blocked-once') {
        mode = 'ok';
        return Promise.reject(new DOMException('no gesture', 'NotAllowedError'));
      }
      queueMicrotask(() => {
        if (mode === 'ok') {
          this.readyState = 4;
          for (const fn of [...(listeners.get('ended') ?? [])]) fn();
        } else {
          for (const fn of [...(listeners.get('error') ?? [])]) fn();
        }
      });
      return Promise.resolve();
    }
  }
  vi.stubGlobal('Audio', FakeAudio);
  return { events };
}

describe('speech playback', () => {
  afterEach(() => {
    _resetForTest();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('never calls speechSynthesis.cancel() when idle (avoids macOS Chromium wedge bug)', async () => {
    const { synth, spoken } = installFakeSpeech([{ name: 'Kyoko', lang: 'ja-JP', localService: true }]);
    await loadVoices();

    // Stopping before anything played should not touch cancel().
    stop();
    expect(synth.cancel).not.toHaveBeenCalled();

    // Playing from idle should speak immediately with zero cancel() calls.
    const p1 = play('あ');
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(spoken[0].text).toBe('あ。');
    synth.finishLast();
    expect(await p1).toBe(true);

    // Stopping and playing again after normal completion should still not call cancel().
    stop();
    const p2 = play('い');
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledTimes(2);
    synth.finishLast();
    expect(await p2).toBe(true);
  });

  it('cancels once and waits briefly before speaking when interrupting an active utterance', async () => {
    vi.useFakeTimers();
    const { synth, spoken } = installFakeSpeech([{ name: 'Kyoko', lang: 'ja-JP', localService: true }]);
    await loadVoices();

    const p1 = play('あ');
    expect(synth.speak).toHaveBeenCalledTimes(1);

    // Interrupt mid-speech: cancel() runs once, and the new utterance waits for the cooldown.
    const p2 = play('い');
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(await p1).toBe(false);
    expect(synth.speak).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(80);
    expect(synth.speak).toHaveBeenCalledTimes(2);
    expect(spoken[1].text).toBe('い。');
    synth.finishLast();
    expect(await p2).toBe(true);
  });

  it('resolves loadVoices immediately on voiceschanged and notifies listeners', async () => {
    const { synth } = installFakeSpeech([]);
    const onChange = vi.fn();
    onAudioChange(onChange);

    const p = loadVoices();
    expect(canPlay('あ')).toBe(false);

    synth.setVoices([{ name: 'Kyoko', lang: 'ja-JP', localService: true }]);
    const v = await p;
    expect(v?.name).toBe('Kyoko');
    expect(canPlay('あ')).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('plays checked audio clips for voiced hiragana and katakana and replays without reloading', async () => {
    installFakeSpeech([]);
    const { events } = installFakeAudio('ok');
    setClips({ ぎ: '/audio/gi.m4a', ご: '/audio/go.m4a' });

    expect(canPlay('ぎ')).toBe(true);
    expect(canPlay('ギ')).toBe(true);
    expect(await play('ぎ')).toBe(true);
    expect(await play('ギ')).toBe(true);
    expect(await play('ゴ')).toBe(true);

    // Second play of /audio/gi.m4a seeks to 0 instead of reassigning src.
    expect(events.filter((e) => e === 'src:/audio/gi.m4a')).toHaveLength(1);
    expect(events).toContain('seek:0');
    expect(events).toContain('play:/audio/go.m4a');
  });

  it('offers listening questions only for readings with a clip, not for browser speech', async () => {
    installFakeSpeech([{ name: 'Kyoko', lang: 'ja-JP', localService: true }]);
    setClips({ ぎ: '/audio/gi.m4a' });
    await loadVoices();

    expect(canPlay('きゃ')).toBe(true);
    expect(canListen('きゃ')).toBe(false);
    expect(canListen('ギ')).toBe(true);
  });

  it('plays a clip refused by autoplay on the next gesture, unless it was stopped', async () => {
    installFakeSpeech([]);
    setClips({ ぎ: '/audio/gi.m4a' });
    const plays = (events: string[]) => events.filter((e) => e.startsWith('play:')).length;

    const first = installFakeAudio('blocked-once');
    expect(await play('ぎ')).toBe(false);
    retryBlocked();
    expect(plays(first.events)).toBe(2);
    retryBlocked();
    expect(plays(first.events)).toBe(2);

    _resetForTest();
    setClips({ ぎ: '/audio/gi.m4a' });
    const second = installFakeAudio('blocked-once');
    expect(await play('ぎ')).toBe(false);
    stop();
    retryBlocked();
    expect(plays(second.events)).toBe(1);
  });

  it('falls back to TTS when a clip fails and retries the next ranked voice on synthesis error', async () => {
    const { synth, spoken } = installFakeSpeech([
      { name: 'Kyoko (Enhanced)', lang: 'ja-JP', localService: true },
      { name: 'Google 日本語', lang: 'ja-JP', localService: false },
    ]);
    installFakeAudio('fail');
    setClips({ ぎ: '/audio/gi.m4a' });
    await loadVoices();

    const p = play('ぎ');
    // Let clip fail and enter first voice attempt.
    await vi.waitFor(() => expect(spoken.length).toBe(1));
    expect(spoken[0].voice?.name).toBe('Kyoko (Enhanced)');
    expect(spoken[0].text).toBe('ぎ。');

    synth.failLast('synthesis-failed');
    await vi.waitFor(() => expect(spoken.length).toBe(2));
    expect(spoken[1].voice?.name).toBe('Google 日本語');
    synth.finishLast();
    expect(await p).toBe(true);

    // Subsequent plays skip the failed voice immediately.
    const p2 = play('ご');
    expect(spoken.length).toBe(3);
    expect(spoken[2].voice?.name).toBe('Google 日本語');
    synth.finishLast();
    expect(await p2).toBe(true);
  });
});
