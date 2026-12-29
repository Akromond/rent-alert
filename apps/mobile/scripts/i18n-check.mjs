// Checks that every language advertised as available has complete UI copy.
// Run: pnpm i18n:check
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const i18n = join(here, '..', 'src', 'i18n');
const load = async (name) => import(pathToFileURL(join(i18n, name)).href);
const { en } = await load('en.ts');
const dictionaries = {
  en,
  tw: (await load('tw.ts')).tw,
  fat: (await load('fat.ts')).fat,
  ga: (await load('ga.ts')).ga,
  ee: (await load('ee.ts')).ee,
};
const { LANGUAGE_OPTIONS, AVAILABLE_LANG_CODES } = await load('language-config.ts');

function flatten(node, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(node ?? {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else flatten(value, path, out);
  }
  return out;
}

const english = flatten(en);
const failures = [];
for (const code of AVAILABLE_LANG_CODES) {
  const translated = flatten(dictionaries[code]);
  const missing = Object.keys(english).filter((key) => !(key in translated));
  const ratio = Object.keys(english).filter((key) => key in translated).length / Object.keys(english).length;
  console.log(`${code}: ${Math.round(ratio * 100)}% (${missing.length} missing)`);
  if (missing.length) failures.push(`${code} is missing ${missing.length} sentences: ${missing.slice(0, 10).join(', ')}`);
  if (code !== 'en' && translated['common.continue'] === english['common.continue']) {
    failures.push(`${code} does not change the Continue button`);
  }
}

for (const language of LANGUAGE_OPTIONS) {
  if (language.available && !AVAILABLE_LANG_CODES.includes(language.code)) {
    failures.push(`${language.code} is marked available but is not in AVAILABLE_LANG_CODES`);
  }
  if (!language.available && AVAILABLE_LANG_CODES.includes(language.code)) {
    failures.push(`${language.code} is not complete but is advertised as available`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('All available languages have complete UI copy.');
