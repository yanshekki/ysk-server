#!/usr/bin/env node
/**
 * Ensure interpolation placeholders {{var}} across all locales use valid ASCII
 * identifier tokens (preventing machine-translated corruptions like {{小路}} or {{垃圾箱}}).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = join(root, 'packages/shared/locales');

function listLocales() {
  return readdirSync(localesDir)
    .filter((name) => {
      try {
        const p = join(localesDir, name);
        return statSync(p).isDirectory() && readdirSync(p).includes('translation.json');
      } catch {
        return false;
      }
    })
    .sort();
}

function walk(obj, prefix = '', out = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[p] = v;
    else walk(v, p, out);
  }
  return out;
}

const VALID_TOKEN = /^[a-zA-Z0-9_.]+$/;
const failures = [];
const locales = listLocales();

for (const code of locales) {
  const flat = walk(JSON.parse(readFileSync(join(localesDir, code, 'translation.json'), 'utf8')));
  for (const [key, val] of Object.entries(flat)) {
    for (const m of val.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) {
      const token = m[1];
      if (!VALID_TOKEN.test(token)) {
        failures.push(`${code} ${key}: invalid placeholder {{${token}}} in ${JSON.stringify(val)}`);
      }
    }
  }
}

console.log('i18n-check-placeholders');
console.log(`  locales: ${locales.length}`);
if (failures.length) {
  console.error('FAIL:\n' + failures.slice(0, 50).map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
console.log('OK: all interpolation placeholders are valid ASCII tokens');
