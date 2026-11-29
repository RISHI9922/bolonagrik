// Measures the complaint rules on a labelled set, per language.
//   node scripts/eval-understanding.mjs <set.tsv> [--errors] [--module <path to understanding.ts>]
// --errors prints each miss. Never use it on the held-out set.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [file, ...flags] = process.argv.slice(2);
const at = flags.indexOf('--module');
const modulePath = at >= 0 ? flags[at + 1] : new URL('../shared/understanding.ts', import.meta.url).pathname;
const { understandComplaint } = await import(pathToFileURL(resolve(modulePath)));
const showErrors = flags.includes('--errors');
if (showErrors && /heldout/.test(file)) throw new Error('Held-out errors are not for reading.');

export const rows = readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#'))
  .map((line) => {
    const [id, expected, severity, not, text] = line.split('\t');
    if (!text) throw new Error(`bad line: ${line}`);
    return { id, lang: id.slice(0, 2), expected: expected.split('+'), severity, not: not === '-' ? [] : not.split(','), text };
  });

/** 95% Wilson interval for a proportion, in percent. */
function interval(k, n) {
  if (!n) return '-';
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const mid = p + (z * z) / (2 * n), half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return `${Math.round((100 * (mid - half)) / d)}–${Math.round((100 * (mid + half)) / d)}`;
}
const cell = (k, n) => (n ? `${((100 * k) / n).toFixed(0)}% (${k}/${n}) [${interval(k, n)}]` : '-');

const totals = {};
for (const row of rows) {
  const got = understandComplaint(row.text);
  // Categories the person is shown as the answer, or offered as a choice when it is unclear.
  const offered = [got.category, ...got.alternatives];
  const single = row.expected.length === 1;
  const category = single
    ? got.category === row.expected[0]
    : row.expected.every((c) => offered.includes(c));
  const falseReport = row.not.some((c) => got.category === c || (got.ambiguous && offered.includes(c)));
  const severity = got.severity === row.severity;
  const t = (totals[row.lang] ??= { category: [0, 0], multi: [0, 0], severity: [0, 0], high: [0, 0], traps: [0, 0] });
  const add = (key, ok) => { t[key][0] += ok ? 1 : 0; t[key][1] += 1; };
  add(single ? 'category' : 'multi', category);
  add('severity', severity);
  if (row.severity === 'high') add('high', severity);
  if (row.not.length) add('traps', !falseReport);
  if (showErrors && (!category || !severity || falseReport)) {
    console.log(`${row.id}\twanted ${row.expected.join('+')}/${row.severity}\tgot ${got.category}${got.ambiguous ? `(${got.alternatives})` : ''}/${got.severity} [${got.categoryMatches}]\t${row.text}`);
  }
}
console.log(`| Language | Category, one problem | Both problems offered | Severity | High severity found | Negated or "fine" not reported |`);
console.log(`|${' --- |'.repeat(6)}`);
for (const [lang, t] of Object.entries(totals)) {
  console.log(`| ${lang} | ${['category', 'multi', 'severity', 'high', 'traps'].map((k) => cell(...t[k])).join(' | ')} |`);
}
