// Run by hand, never in the build (plan §7.3). Finds readings with no clip, generates them with a
// locally running VOICEVOX engine, converts to MP3 with ffmpeg, and adds them to the manifest with
// checked: false. A person then listens (tsx scripts/review-audio.ts) and marks each one checked.
//
//   1. Start VOICEVOX (app or engine; default http://localhost:50021).
//   2. tsx scripts/generate-audio.ts [--speaker 2] [--limit 46] [--only-kana]
//   3. tsx scripts/review-audio.ts   → open the page it writes, listen, then set "checked": true.
//
// Licence: check the chosen VOICEVOX character's terms allow redistributing the clips from a
// public site, and add the required credit (e.g. "VOICEVOX:<character>") to the credits page.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allReadings, CONTENT, loadSource, type AudioEntry } from './content-lib';

const ENGINE = process.env.VOICEVOX_URL ?? 'http://localhost:50021';
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const SPEAKER = Number(arg('speaker') ?? 2);
const LIMIT = Number(arg('limit') ?? Infinity);
const ONLY_KANA = process.argv.includes('--only-kana');

function fileName(reading: string): string {
  return `${[...reading].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.mp3`;
}

/**
 * Pitch accents for readings the engine gets wrong when it only sees kana (it guesses word
 * boundaries), in VOICEVOX's AquesTalk-style notation: ' after the accented mora, / between phrases,
 * _ before a devoiced mora. An accent on a phrase's last mora means flat.
 */
const ACCENTS = JSON.parse(readFileSync(join(CONTENT, 'audio', 'accents.json'), 'utf8')) as Record<string, string>;

/**
 * Very short readings are hard to make out when they start abruptly: these keep a little silence
 * around them (no trimming), and some are also slowed or have their sound lengthened. Chosen by
 * comparing variants with speech recognition.
 */
const LENGTHEN: Record<string, { vowel: number; consonantScale?: number }> = {
  ぎゃ: { vowel: 0.3 },
  ぎゅ: { vowel: 0.3 },
  りゃ: { vowel: 0.3 },
  ぎょ: { vowel: 0.3, consonantScale: 1.5 },
  しゅ: { vowel: 0.3, consonantScale: 1.5 },
  にょ: { vowel: 0.3, consonantScale: 1.5 },
  // The Lingua Libre ず barely had its z; the bare VOICEVOX one cut the vowel off after 0.2 s.
  ず: { vowel: 0.3 },
};
const PADDED_SPEED: Record<string, number> = { きます: 0.9, りょこう: 0.8 };
const isPadded = (text: string) => /^.[ゃゅょャュョ]$/.test(text) || text in PADDED_SPEED || text in LENGTHEN;

type Query = { accent_phrases: { moras: { vowel_length: number; consonant_length: number | null }[] }[] } & Record<string, unknown>;

async function synth(text: string): Promise<Buffer> {
  const q = await fetch(`${ENGINE}/audio_query?speaker=${SPEAKER}&text=${encodeURIComponent(text)}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query failed for ${text}: ${q.status}`);
  const query = (await q.json()) as Query;
  if (ACCENTS[text]) {
    const p = await fetch(`${ENGINE}/accent_phrases?speaker=${SPEAKER}&is_kana=true&text=${encodeURIComponent(ACCENTS[text])}`, { method: 'POST' });
    if (!p.ok) throw new Error(`accent_phrases failed for ${text}: ${p.status}`);
    query.accent_phrases = (await p.json()) as Query['accent_phrases'];
  }
  // Slightly slower, short silences: clearer for learners and smaller files.
  Object.assign(query, { speedScale: 0.9, prePhonemeLength: 0.05, postPhonemeLength: 0.1, outputStereo: false });
  if (isPadded(text)) {
    Object.assign(query, { speedScale: PADDED_SPEED[text] ?? (LENGTHEN[text] ? 1 : 0.9), prePhonemeLength: 0.25, postPhonemeLength: 0.2 });
  }
  if (LENGTHEN[text]) {
    const mora = query.accent_phrases[0].moras[0];
    mora.vowel_length = LENGTHEN[text].vowel;
    mora.consonant_length = (mora.consonant_length ?? 0) * (LENGTHEN[text].consonantScale ?? 1);
  }
  const s = await fetch(`${ENGINE}/synthesis?speaker=${SPEAKER}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(query),
  });
  if (!s.ok) throw new Error(`synthesis failed for ${text}: ${s.status}`);
  return Buffer.from(await s.arrayBuffer());
}

async function main() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  } catch {
    throw new Error('ffmpeg is required (brew install ffmpeg).');
  }
  const s = loadSource();
  const manifest: Record<string, AudioEntry> = { ...s.audio };
  const dir = join(CONTENT, 'audio');
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, '.tmp.wav');
  let todo = allReadings(s).filter((r) => !manifest[r]);
  if (ONLY_KANA) todo = todo.filter((r) => [...r].length <= 2);
  todo = todo.slice(0, LIMIT);
  console.log(`${todo.length} reading(s) to generate with VOICEVOX speaker ${SPEAKER}.`);
  for (const reading of todo) {
    writeFileSync(tmp, await synth(reading));
    const file = fileName(reading);
    // Mono, ~48 kbps, silence trimmed at both ends (unless padded on purpose), loudness normalised.
    const trim = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,';
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', tmp,
      '-af', `${isPadded(reading) ? '' : trim}loudnorm=I=-16:TP=-1.5`,
      '-ac', '1', '-ar', '24000', '-b:a', '48k', join(dir, file),
    ]);
    manifest[reading] = { file, source: `voicevox:${SPEAKER}`, checked: false };
    process.stdout.write('.');
  }
  if (existsSync(tmp)) rmSync(tmp);
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b, 'ja')));
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(sorted, null, 2) + '\n');
  console.log(`\nDone. Listen to each new clip (tsx scripts/review-audio.ts) and set "checked": true.`);
}

await main();
