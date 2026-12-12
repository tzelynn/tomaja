import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  _resetForTest,
  canPlay,
  loadVoices,
  onAudioChange,
  pickJapaneseVoice,
  play,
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

class FakeUtterance {
  text: string;
  voice: VoiceLike | null = null;
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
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
      last?.onerror?.();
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
  };
  vi.stubGlobal('window', { speechSynthesis: synth });
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  return { synth, spoken };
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
    expect(spoken[0].text).toBe('あ');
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
    expect(spoken[1].text).toBe('い');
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
});
