// Exports every app sentence to a spreadsheet for native-speaker review:
// key | English | Twi | Fante | Ga | Ewe | notes
// Run: pnpm i18n:export   (writes src/i18n/review/translations.csv, UTF-8 with BOM for Excel)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseCsv, writeCsv } from './lib/csv.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const i18n = join(here, '..', 'src', 'i18n');
const load = (name) => import(pathToFileURL(join(i18n, name)).href);
const { en } = await load('en.ts');
const langs = {
  tw: (await load('tw.ts')).tw,
  fat: (await load('fat.ts')).fat,
  ga: (await load('ga.ts')).ga,
  ee: (await load('ee.ts')).ee,
};

function flatten(node, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(node ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else flatten(v, key, out);
  }
  return out;
}

const english = flatten(en);
const flat = Object.fromEntries(Object.entries(langs).map(([k, d]) => [k, flatten(d)]));
const out = join(i18n, 'review', 'translations.csv');

// Reviewers write in the notes column; keep what they wrote when the sheet is exported again.
const kept = new Map();
if (existsSync(out)) {
  const [head, ...old] = parseCsv(readFileSync(out, 'utf8'));
  const n = head.indexOf('notes');
  if (n >= 0) for (const r of old) if (r[n]) kept.set(r[0], r[n]);
}

const rows = [['key', 'English', 'Twi', 'Fante', 'Ga', 'Ewe', 'notes']];
for (const [key, text] of Object.entries(english)) {
  rows.push([key, text, flat.tw[key], flat.fat[key], flat.ga[key], flat.ee[key], kept.get(key) ?? '']);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, writeCsv(rows), 'utf8');
const done = (k) => Object.keys(english).filter((key) => flat[k][key]).length;
console.log(`Wrote ${rows.length - 1} sentences to ${out}`);
for (const k of Object.keys(langs)) console.log(`  ${k}: ${done(k)} of ${rows.length - 1} translated`);
