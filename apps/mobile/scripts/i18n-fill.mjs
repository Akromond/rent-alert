// Puts draft translations into the review spreadsheet, then you run pnpm i18n:import.
// Run: pnpm i18n:fill <tw|fat|ga|ee> <drafts.json> [--override] [--note "machine draft"]
//   drafts.json is { "section.key": "translated sentence", ... }
//   Without --override only empty cells are filled, so reviewed lines are never lost.
//   --note writes into the notes column so reviewers know which lines to check first.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, writeCsv } from './lib/csv.mjs';

const COLUMN = { tw: 'Twi', fat: 'Fante', ga: 'Ga', ee: 'Ewe' };
const args = process.argv.slice(2);
const [lang, file] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--note');
const override = args.includes('--override');
const note = args.includes('--note') ? args[args.indexOf('--note') + 1] : '';
if (!COLUMN[lang] || !file) {
  console.error('Usage: pnpm i18n:fill <tw|fat|ga|ee> <drafts.json> [--override] [--note "text"]');
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const csvPath = join(here, '..', 'src', 'i18n', 'review', 'translations.csv');
const drafts = JSON.parse(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), file), 'utf8'));
const [header, ...rows] = parseCsv(readFileSync(csvPath, 'utf8'));
const col = header.indexOf(COLUMN[lang]);
const notes = header.indexOf('notes');
const known = new Set(rows.map((r) => r[0]));

let filled = 0;
for (const r of rows) {
  const value = drafts[r[0]];
  if (typeof value !== 'string' || !value.trim()) continue;
  if (r[col] && !override) continue;
  r[col] = value.trim();
  if (note && notes >= 0) r[notes] = r[notes] ? `${r[notes]}; ${lang}: ${note}` : `${lang}: ${note}`;
  filled++;
}
const unknown = Object.keys(drafts).filter((k) => !known.has(k));
writeFileSync(csvPath, writeCsv([header, ...rows]), 'utf8');
console.log(`${COLUMN[lang]}: filled ${filled} cells.${unknown.length ? ` Skipped unknown keys: ${unknown.join(', ')}` : ''}`);
console.log('Next: pnpm i18n:import');
