// Run by hand, never in the build. Fills missing clips with human recordings from Lingua Libre
// (Wikimedia Commons, Category:Lingua Libre pronunciation-jpn), converts them to small AAC files and
// adds them to content/audio/manifest.json with checked: false. Listen (npm run audio:review) and
// mark the good ones; only checked clips ship.
//
//   npm run audio:fetch                 # all missing readings
//   npm run audio:fetch -- --limit 10   # try a few first
//   npm run audio:fetch -- --one-voice  # only the main speaker, so every clip sounds alike
//
// Licences: each file is CC BY 4.0, CC BY-SA 4.0 or CC0; the manifest records speaker, licence and
// file page for every clip, and CREDITS.md / the in-app credits name Lingua Libre and the speakers.
// Needs macOS afconvert (built in) or ffmpeg.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { toHiragana } from '../src/shared/content-types';
import { allReadings, CONTENT, loadSource, type AudioEntry } from './content-lib';

const API = 'https://commons.wikimedia.org/w/api.php';
const CATEGORY = 'Category:Lingua Libre pronunciation-jpn';
/** One speaker covers every single kana and most beginner words: preferred for a consistent voice. */
const MAIN_SPEAKER = 'Fukujinzuke';
const OK_LICENCES = /^(CC BY 4\.0|CC BY-SA 4\.0|CC0|Public domain)$/i;
const HEADERS = { 'user-agent': 'tomaja-audio-fetch/1.0 (open-source kana learning app; by hand, throttled)' };

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const LIMIT = Number(arg('limit') ?? Infinity);
const ONE_VOICE = process.argv.includes('--one-voice');

interface Recording {
  word: string;
  speaker: string;
  url: string;
  page: string;
  licence: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetches and reads a response, retrying rate limits (429), server errors and dropped connections
 * (Commons resets long runs): waits as asked, else backs off harder each time.
 */
async function get<T>(url: string, read: (r: Response) => Promise<T>, tries = 8): Promise<T | null> {
  for (let i = 0; ; i++) {
    let wait = 5000 * 2 ** i;
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.status !== 429 && res.status < 500) return res.ok ? await read(res) : null;
      wait = Number(res.headers.get('retry-after')) * 1000 || wait;
      if (i >= tries) throw new Error(`${res.status} for ${url}`);
    } catch (e) {
      if (i >= tries) throw e;
    }
    process.stdout.write(` (retrying in ${Math.round(Math.min(wait, 120_000) / 1000)} s)`);
    await sleep(Math.min(wait, 120_000));
  }
}

/** Every Japanese Lingua Libre recording: "File:LL-Q5287 (jpn)-<speaker>-<word>.wav". */
async function listRecordings(): Promise<Recording[]> {
  const out: Recording[] = [];
  let cont: Record<string, string> = {};
  do {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'categorymembers',
      gcmtitle: CATEGORY,
      gcmtype: 'file',
      gcmlimit: '500',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiextmetadatafilter: 'LicenseShortName',
      format: 'json',
      ...cont,
    });
    const data = (await get(`${API}?${params}`, (r) => r.json())) as null | {
      continue?: Record<string, string>;
      query?: { pages: Record<string, { title: string; imageinfo?: { url: string; descriptionurl: string; extmetadata?: { LicenseShortName?: { value: string } } }[] }> };
    };
    if (!data) throw new Error('Commons API request failed');
    for (const p of Object.values(data.query?.pages ?? {})) {
      const m = /^File:LL-Q\d+ \(jpn\)-(.+?)-(.+)\.(wav|ogg|flac|mp3)$/.exec(p.title);
      const info = p.imageinfo?.[0];
      if (!m || !info) continue;
      out.push({ speaker: m[1], word: m[2].normalize('NFC'), url: info.url, page: info.descriptionurl, licence: info.extmetadata?.LicenseShortName?.value ?? '' });
    }
    cont = data.continue ?? {};
    process.stdout.write(`\rListed ${out.length} recordings…`);
    await sleep(500);
  } while (Object.keys(cont).length);
  console.log();
  return out;
}

function converter(): (src: string, dst: string) => void {
  const has = (cmd: string, args: string[]) => {
    try {
      execFileSync(cmd, args, { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  if (has('ffmpeg', ['-version']))
    return (src, dst) =>
      execFileSync('ffmpeg', [
        '-y', '-loglevel', 'error', '-i', src,
        // Trim silence at both ends, normalise loudness so every speaker plays at the same volume.
        '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5',
        '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '48k', dst,
      ]);
  if (has('afconvert', ['-h']) || existsSync('/usr/bin/afconvert'))
    return (src, dst) => execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-c', '1', '-b', '48000', src, dst]);
  throw new Error('Needs ffmpeg (brew install ffmpeg) or macOS afconvert.');
}

function fileName(reading: string): string {
  return `${[...reading].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.m4a`;
}

async function main() {
  const convert = converter();
  const s = loadSource();
  const manifest: Record<string, AudioEntry> = { ...s.audio };
  const dir = join(CONTENT, 'audio');
  mkdirSync(dir, { recursive: true });

  const recordings = (await listRecordings()).filter((r) => OK_LICENCES.test(r.licence));
  // Best recording per word: the main speaker first, so the garden has one consistent voice.
  const best = new Map<string, Recording>();
  for (const r of recordings) {
    if (ONE_VOICE && r.speaker !== MAIN_SPEAKER) continue;
    const cur = best.get(r.word);
    if (!cur || (r.speaker === MAIN_SPEAKER && cur.speaker !== MAIN_SPEAKER)) best.set(r.word, r);
  }

  const todo = allReadings(s).filter((r) => !manifest[r]);
  const found: [string, Recording][] = [];
  const missing: string[] = [];
  for (const reading of todo) {
    // Katakana sounds the same as hiragana: a single ア can use the あ recording.
    const rec = best.get(reading) ?? ([...reading].length <= 2 ? best.get(toHiragana(reading)) : undefined);
    if (rec) found.push([reading, rec]);
    else missing.push(reading);
  }
  console.log(`${todo.length} reading(s) without a clip: ${found.length} found on Lingua Libre, ${missing.length} not.`);

  const save = () => {
    const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b, 'ja')));
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(sorted, null, 2) + '\n');
  };
  const tmp = join(dir, '.tmp-download');
  let n = 0;
  for (const [reading, rec] of found.slice(0, LIMIT)) {
    const body = await get(rec.url, async (r) => Buffer.from(await r.arrayBuffer()));
    if (!body) {
      console.warn(`\nskipped ${reading}`);
      continue;
    }
    writeFileSync(tmp, body);
    const file = fileName(reading);
    convert(tmp, join(dir, file));
    manifest[reading] = { file, source: `lingualibre:${rec.speaker} (${rec.licence}) ${rec.page}`, checked: false };
    save(); // after every clip, so an interrupted run resumes where it stopped
    process.stdout.write(`\rDownloaded ${++n}/${Math.min(found.length, LIMIT)}`);
    await sleep(1500);
  }
  if (existsSync(tmp)) rmSync(tmp);
  save();
  console.log(`\nDone. Still missing (VOICEVOX or browser speech): ${missing.join(' ') || 'none'}`);
  console.log('Next: npm run audio:review, listen, then mark the good clips as checked.');
}

await main();
