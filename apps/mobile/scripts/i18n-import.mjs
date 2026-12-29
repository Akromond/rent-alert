// Reads the reviewed spreadsheet back into the language files.
// Run: pnpm i18n:import   (reads src/i18n/review/translations.csv, rewrites tw/fat/ga/ee.ts)
// Keep {placeholders} exactly as they are in English. Empty cells fall back to English.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './lib/csv.mjs';

const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);
const here = dirname(fileURLToPath(import.meta.url));
const i18n = join(here, '..', 'src', 'i18n');
const csv = readFileSync(join(i18n, 'review', 'translations.csv'), 'utf8');

const [header, ...rows] = parseCsv(csv);
const columns = { tw: header.indexOf('Twi'), fat: header.indexOf('Fante'), ga: header.indexOf('Ga'), ee: header.indexOf('Ewe') };
const names = { tw: 'Asante Twi', fat: 'Fante (Mfantse)', ga: 'Ga', ee: 'Ewe (Eʋegbe)' };

for (const [lang, col] of Object.entries(columns)) {
  if (col < 0) continue;
  const tree = {};
  let count = 0;
  for (const r of rows) {
    const key = r[0];
    const value = (r[col] ?? '').trim();
    if (!key || !value) continue;
    if (LONG_DASH.test(value)) throw new Error(`${lang} ${key}: replace the long dash with a comma or full stop`);
    const english = r[1] ?? '';
    const want = (english.match(/\{\w+\}/g) ?? []).sort().join();
    const got = (value.match(/\{\w+\}/g) ?? []).sort().join();
    if (want !== got) throw new Error(`${lang} ${key}: placeholders must be ${want || 'none'} but are ${got || 'none'}`);
    const parts = key.split('.');
    const suffix = parts.at(-1);
    // Plural rows are exported as parent.one and parent.other. Rebuild the parent
    // object because the runtime looks up "parent" and selects the variant from it.
    const plural = suffix === 'one' || suffix === 'other';
    const targetParts = plural ? parts.slice(0, -1) : parts;
    let node = tree;
    for (const p of targetParts.slice(0, -1)) node = node[p] ??= {};
    const parent = targetParts.at(-1);
    if (plural) node[parent] = { ...(node[parent] ?? {}), [suffix]: value };
    else node[parent] = value;
    count++;
  }
  const body = `import type { PartialDictionary } from './types';

/**
 * ${names[lang]}. Generated from review/translations.csv by pnpm i18n:import.
 * DRAFT until a native speaker has checked every line (use the notes column). Missing lines show in English. */
export const ${lang}: PartialDictionary = ${JSON.stringify(tree, null, 2).replace(/"([a-zA-Z_][\w]*)":/g, '$1:')};
`;
  writeFileSync(join(i18n, `${lang}.ts`), body, 'utf8');
  console.log(`${lang}: ${count} sentences`);
}
