// Measures negation, "it works" statements, several problems and spoken details, per language.
//   node scripts/eval-understanding-v2.mjs <set.tsv> [--errors] [--root <app source folder>]
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [file, ...flags] = process.argv.slice(2);
const at = flags.indexOf('--root');
const root = resolve(at >= 0 ? flags[at + 1] : new URL('..', import.meta.url).pathname);
const load = (name) => import(pathToFileURL(join(root, 'shared', name)));
const { understandComplaint } = await load('understanding.ts');
const detailsOf = existsSync(join(root, 'shared', 'details.ts')) ? (await load('details.ts')).spokenDetails : null;
const showErrors = flags.includes('--errors');
if (showErrors && /heldout/.test(file)) throw new Error('Held-out errors are not for reading.');

const rows = readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((line) => {
  const [id, group, expected, not, details, text] = line.split('\t');
  if (!text) throw new Error(`bad line: ${line}`);
  return { id, lang: id.slice(0, 2), group, expected: expected.split('+'), not: not === '-' ? [] : not.split(','),
    details: details === '-' ? [] : details.split(';').map((d) => d.split('=')), text };
});

const same = (text) => text.toLowerCase();
const cell = (k, n) => (n ? `${Math.round((100 * k) / n)}% (${k}/${n})` : '-');
const totals = {};
for (const row of rows) {
  const got = understandComplaint(row.text);
  const offered = [got.category, ...got.alternatives];
  const t = (totals[row.lang] ??= { fine: [0, 0], absent: [0, 0], control: [0, 0], multi: [0, 0], category: [0, 0], found: [0, 0], extra: [0, 0] });
  const add = (key, ok) => { t[key][0] += ok ? 1 : 0; t[key][1] += 1; };
  let ok = true;
  if (row.group === 'fine') ok = got.category === 'other' && !row.not.some((c) => offered.includes(c));
  else if (row.group === 'absent') ok = got.category === row.expected[0] && !row.not.includes(got.category);
  else if (row.group === 'multi') ok = row.expected.every((c) => offered.includes(c));
  else ok = got.category === row.expected[0];
  add(row.group === 'details' ? 'category' : row.group, ok);
  let missed = [];
  if (detailsOf) {
    const found = detailsOf(row.text);
    for (const [kind, words] of row.details) {
      const hit = found.some((d) => d.kind === kind && same(d.text).includes(same(words)));
      add('found', hit);
      if (!hit) missed.push(`${kind}=${words}`);
    }
    // Only the "details" sentences list every detail they contain.
    for (const d of row.group === 'details' ? found : []) {
      const wanted = row.details.some(([kind, words]) => d.kind === kind && (same(d.text).includes(same(words)) || same(words).includes(same(d.text))));
      // "extra" counts the wrong additions.
      t.extra[0] += wanted ? 0 : 1; t.extra[1] += 1;
      if (showErrors && !wanted) console.log(row.id, 'extra', `${d.kind}=${d.text}`, '|', row.text);
    }
    if (showErrors && found.some((d) => !row.text.includes(d.text))) console.log(row.id, 'NOT A QUOTE', found);
    if (showErrors && missed.length) console.log(row.id, 'missed', missed.join(' '), 'found', found.map((d) => `${d.kind}=${d.text}`).join(' | '));
  }
  if (showErrors && !ok) console.log(`${row.id}\t${row.group}\twanted ${row.expected}\tgot ${got.category} [${got.alternatives}] ${got.categoryMatches}\t${row.text}`);
}
console.log('| Language | "It works" not reported | Absent problem | Ordinary complaint | All problems offered | Category with details | Details found | Details wrongly added |');
console.log(`|${' --- |'.repeat(8)}`);
for (const [lang, t] of Object.entries(totals)) {
  console.log(`| ${lang} | ${['fine', 'absent', 'control', 'multi', 'category'].map((k) => cell(...t[k])).join(' | ')} | ${detailsOf ? cell(...t.found) : 'not extracted'} | ${detailsOf ? `${t.extra[0]} of ${t.extra[1]}` : '-'} |`);
}
