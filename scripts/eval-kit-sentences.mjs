// The rules on the phone test kit's reference sentences (written before the rules were changed).
//   node scripts/eval-kit-sentences.mjs <sentences.json> <understanding.ts> [more modules...]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [file, ...modules] = process.argv.slice(2);
const { sentences } = JSON.parse(readFileSync(file, 'utf8'));
console.log('| Rules | Language | Category right | Severity right |\n| --- | --- | --- | --- |');
for (const path of modules) {
  const { understandComplaint } = await import(pathToFileURL(resolve(path)));
  for (const lang of ['en', 'hi', 'bn']) {
    const mine = sentences.filter((s) => s.lang === lang);
    const got = mine.map((s) => understandComplaint(s.text));
    const category = mine.filter((s, i) => s.category.includes(got[i].category)).length;
    const severity = mine.filter((s, i) => s.severity.includes(got[i].severity)).length;
    console.log(`| ${path.includes('speech-dev') ? 'changed' : 'released 1.2.1'} | ${lang} | ${category}/${mine.length} | ${severity}/${mine.length} |`);
  }
}
