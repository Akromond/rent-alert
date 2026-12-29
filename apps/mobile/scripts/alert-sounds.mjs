// Builds the spoken notification sounds in assets/sounds: the chime, a short pause, then
// "Rent Alert. A place for rent is near you." in the person's language.
//
// From a native speaker's recording (best):
//   pnpm sounds:alerts --recording tw=./recordings/tw.wav --recording ga=./recordings/ga.wav
// With a Khaya AI voice until recordings exist:
//   KHAYA_API_KEY=... pnpm sounds:alerts tw fat ga ee [en] [--speaker female|male_low|male_high]
//
// The sentence comes from notify.alertSound in each language file. If a language has no
// reviewed sentence yet, Khaya translates the English one and the script prints it so it can
// be checked and added. Rebuild the app afterwards: notification sounds are bundled.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SPEAKERS, SPEECH_CODE, speak, translate } from './lib/khaya.mjs';
import { concat, normalise, readWav, resample, silence, trimSilence, writeWav } from './lib/wav.mjs';

const RATE = 44_100;
const MAX_SECONDS = 8;
const here = dirname(fileURLToPath(import.meta.url));
const sounds = join(here, '..', 'assets', 'sounds');
const i18n = join(here, '..', 'src', 'i18n');

const args = process.argv.slice(2);
const flag = (name) => args.flatMap((a, i) => (args[i - 1] === name ? [a] : []));
const recordings = Object.fromEntries(flag('--recording').map((r) => r.split('=')));
const speaker = flag('--speaker')[0] ?? process.env.KHAYA_SPEAKER ?? 'female';
const asked = args.filter((a, i) => a in SPEECH_CODE && !args[i - 1]?.startsWith('--'));
const langs = [...new Set([...asked, ...Object.keys(recordings)])];
if (!langs.length || !SPEAKERS.includes(speaker) || Object.keys(recordings).some((l) => !(l in SPEECH_CODE))) {
  console.error('Usage: pnpm sounds:alerts [tw fat ga ee en] [--recording <lang>=<file.wav>] [--speaker female|male_low|male_high]');
  process.exit(1);
}

const chime = readWav(readFileSync(join(sounds, 'chime.wav')));
if (chime.rate !== RATE) throw new Error('chime.wav must be 44.1 kHz');
const en = (await import(pathToFileURL(join(i18n, 'en.ts')).href)).en;
const logPath = join(sounds, 'voices.json');
const log = existsSync(logPath) ? JSON.parse(readFileSync(logPath, 'utf8')) : {};

for (const lang of langs) {
  let source;
  let sentence;
  let wav;
  if (recordings[lang]) {
    source = 'recording';
    wav = readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), recordings[lang]));
  } else {
    const dict = lang === 'en' ? en : (await import(pathToFileURL(join(i18n, `${lang}.ts`)).href))[lang];
    sentence = dict?.notify?.alertSound;
    if (!sentence) {
      sentence = await translate(en.notify.alertSound, lang);
      console.log(`${lang}: no reviewed sentence yet, machine draft is "${sentence}". Add it as notify.alertSound after a native speaker checks it.`);
    }
    source = `khaya:${speaker}`;
    wav = await speak(sentence, lang, speaker);
  }
  const voice = readWav(wav);
  const clean = normalise(trimSilence(resample(voice.samples, voice.rate, RATE), RATE));
  const out = concat(chime.samples, silence(RATE, 0.1), clean);
  const seconds = out.length / RATE;
  const file = `alert_${lang}.wav`;
  writeFileSync(join(sounds, file), writeWav(out, RATE));
  log[lang] = { file, source, sentence: sentence ?? null, seconds: Number(seconds.toFixed(2)), built: new Date().toISOString().slice(0, 10) };
  console.log(`${file}: ${seconds.toFixed(1)} s from ${source}${seconds > MAX_SECONDS ? '. Too long: keep the sentence under 4 seconds.' : ''}`);
}
writeFileSync(logPath, `${JSON.stringify(log, null, 2)}\n`, 'utf8');
console.log('Rebuild the app (eas build) so the new sounds are bundled.');
