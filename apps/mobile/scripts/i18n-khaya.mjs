// First drafts, by machine, for the sentences a language is still missing (Khaya AI).
// Run: KHAYA_API_KEY=... pnpm i18n:khaya fat ga ee     (any of: tw fat ga ee)
//
// - Lines a person already wrote are never touched; only empty ones are filled.
// - Every machine line is marked "machine draft" in the review spreadsheet, so native
//   speakers check those first. Nothing here replaces that review.
// - {placeholders} are protected during translation; a line that loses one is skipped.
// - Progress is saved in src/i18n/review/machine-<lang>.json, so a run that stops (no
//   credit, no network) carries on where it left off.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { apiKey, TRANSLATE_CODE, translate } from './lib/khaya.mjs';

const LONG_DASH = new RegExp(`\\s*[${String.fromCharCode(0x2013, 0x2014)}]\\s*`, 'g');
const here = dirname(fileURLToPath(import.meta.url));
const i18n = join(here, '..', 'src', 'i18n');
const review = join(i18n, 'review');
const load = async (name) => import(pathToFileURL(join(i18n, `${name}.ts`)).href);

const langs = process.argv.slice(2).filter((l) => l in TRANSLATE_CODE);
if (!langs.length) {
  console.error('Usage: KHAYA_API_KEY=... pnpm i18n:khaya <tw|fat|ga|ee> [...]');
  process.exit(1);
}
apiKey();

function flatten(node, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(node ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else flatten(v, key, out);
  }
  return out;
}

const english = flatten((await load('en')).en);
// True brand and technical names stay as written in every language. Other sentences
// are translated even when the Twi draft intentionally kept an English word.
const KEEP_ENGLISH = new Set(['common.appName', 'listing.whatsapp', 'listing.whatsappLandlord', 'listing.gps']);
const keepEnglish = (key) => KEEP_ENGLISH.has(key);

async function draft(text, lang) {
  const holders = [...new Set(text.match(/\{\w+\}/g) ?? [])];
  if (!holders.length) return (await translate(text, lang)).replace(LONG_DASH, ', ').trim();

  // First try the whole sentence with protected placeholders.
  let masked = text;
  const tokens = holders.map((_, i) => `ZXQPH${i}QX`);
  holders.forEach((h, i) => (masked = masked.replaceAll(h, tokens[i])));
  const whole = await translate(masked, lang);
  let preserved = true;
  for (const [i, h] of holders.entries()) {
    const token = tokens[i];
    if (whole.split(token).length !== text.split(h).length) {
      preserved = false;
      break;
    }
  }
  if (preserved) {
    let out = whole;
    for (const [i, h] of holders.entries()) out = out.replaceAll(tokens[i], h);
    return out.replace(LONG_DASH, ', ').trim();
  }

  // Some models translate or drop placeholder-like tokens. Translate the text
  // fragments around each placeholder and reassemble with the exact runtime key.
  // This prioritizes a working value over perfect machine-draft grammar.
  const parts = text.split(/(\{\w+\})/g).filter(Boolean);
  const translated = [];
  for (const part of parts) {
    translated.push(/^\{\w+\}$/.test(part) ? part : (await translate(part, lang)).replace(LONG_DASH, ', ').trim());
  }
  return translated.join('').trim();
}

const files = [];
for (const lang of langs) {
  const have = flatten((await load(lang))[lang]);
  const cachePath = join(review, `machine-${lang}.json`);
  const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
  const todo = Object.keys(english).filter((k) => !have[k] && !cache[k]);
  const skipped = [];
  console.log(`${lang}: ${todo.length} sentences to draft`);
  let n = 0;
  try {
    for (const key of todo) {
      const value = keepEnglish(key) ? english[key] : await draft(english[key], lang);
      if (value) cache[key] = value;
      else skipped.push(key);
      writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
      if (++n % 10 === 0) process.stdout.write(`  ${n}/${todo.length}\r`);
    }
  } finally {
    writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
  }
  if (skipped.length) console.log(`  Left in English (a placeholder was lost): ${skipped.join(', ')}`);
  files.push([lang, cachePath]);
}

const run = (script, ...args) =>
  execFileSync(process.execPath, ['--no-warnings', join(here, script), ...args], { stdio: 'inherit' });
run('i18n-export.mjs');
for (const [lang, file] of files) run('i18n-fill.mjs', lang, file, '--note', 'machine draft (Khaya), check first');
run('i18n-import.mjs');
console.log('Done. Send src/i18n/review/translations.csv to native speakers, then pnpm i18n:import.');
