/** Guards on the design system, the language registry and translations. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { LANGUAGES } from '../../shared/complaint.ts';
import {
  AVAILABLE_LANGUAGES,
  LANGUAGE_REGISTRY,
  PLANNED_LANGUAGES,
} from '../../shared/languages.ts';
import { STRINGS } from '../../src/i18n/strings.ts';

const root = resolve(import.meta.dirname, '../..');
const sources = (folder: string) =>
  readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => ({ file: `${folder}/${file}`, text: readFileSync(join(root, folder, file), 'utf8') }));

const SCREENS = [...sources('src/app'), ...sources('src/components')];

describe('design system', () => {
  it('takes every margin, padding and gap from the spacing scale', () => {
    const raw = /\b(margin|padding|gap|rowGap|columnGap)[A-Za-z]*:\s*-?\d/;
    const offences = SCREENS.flatMap(({ file, text }) =>
      text
        .split('\n')
        .map((line, index) => ({ line, place: `${file}:${index + 1}` }))
        // The web-only audio element is not styled through React Native.
        .filter(({ line }) => raw.test(line) && !file.includes('AudioPlayer'))
        .map(({ place }) => place),
    );
    assert.deepEqual(offences, []);
  });

  it('takes every colour from the tokens', () => {
    const offences = SCREENS.filter(({ text }) => /#[0-9a-fA-F]{6}\b|rgba?\(/.test(text)).map(
      ({ file }) => file,
    );
    assert.deepEqual(offences, []);
  });

  it('uses only black, white and neutral greys', () => {
    const tokens = readFileSync(join(root, 'src/theme/tokens.ts'), 'utf8');
    const hex = [...tokens.matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => m[1]!);
    const rgba = [...tokens.matchAll(/rgba\((\d+), (\d+), (\d+),/g)].map((m) => m.slice(1, 4));
    assert.ok(hex.length > 5 && rgba.length > 0);
    const tinted = [
      ...hex.filter((h) => !(h.slice(0, 2) === h.slice(2, 4) && h.slice(2, 4) === h.slice(4, 6))),
      ...rgba.filter(([r, g, b]) => !(r === g && g === b)),
    ];
    assert.deepEqual(tinted, []);
  });

  it('never opens the microphone from a screen effect', () => {
    const record = readFileSync(join(root, 'src/app/record.tsx'), 'utf8');
    for (const effect of record.match(/useEffect\(\(\) => \{[\s\S]*?\n  \}, \[/g) ?? []) {
      assert.doesNotMatch(effect, /\bstart\(/);
    }
  });
});

describe('language registry', () => {
  it('lists English and all 22 scheduled languages once each', () => {
    const codes = LANGUAGE_REGISTRY.map((item) => item.code);
    assert.equal(codes.length, 23);
    assert.equal(new Set(codes).size, 23);
    assert.equal(new Set(LANGUAGE_REGISTRY.map((item) => item.nativeName)).size, 23);
  });

  it('offers only languages the app has text for', () => {
    assert.deepEqual(
      AVAILABLE_LANGUAGES.map((item) => item.code),
      [...LANGUAGES],
    );
    assert.deepEqual(Object.keys(STRINGS), [...LANGUAGES]);
    assert.equal(PLANNED_LANGUAGES.length, 20);
  });

  it('marks right-to-left scripts', () => {
    const rtl = LANGUAGE_REGISTRY.filter((item) => item.direction === 'rtl').map((i) => i.code);
    assert.deepEqual(rtl.sort(), ['ks', 'sd', 'ur']);
  });
});

describe('translations', () => {
  const keys = Object.keys(STRINGS.en) as (keyof typeof STRINGS.en)[];
  const scripts = { hi: /[ऀ-ॿ]/, bn: /[ঀ-৿]/ } as const;
  const placeholders = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();

  for (const language of ['hi', 'bn'] as const) {
    it(`translates every string into ${language} in its own script`, () => {
      const missing = keys.filter(
        (key) => key !== 'gps' && !scripts[language].test(STRINGS[language][key]),
      );
      assert.deepEqual(missing, []);
    });

    it(`keeps the placeholders in ${language}`, () => {
      for (const key of keys) {
        assert.deepEqual(placeholders(STRINGS[language][key]), placeholders(STRINGS.en[key]), key);
      }
    });
  }

  it('uses every string somewhere in the app', () => {
    const code = [...sources('src'), ...sources('shared')]
      .filter(({ file }) => !file.endsWith('strings.ts'))
      .map(({ text }) => text)
      .join('\n');
    // Category and severity names are looked up by value; the tagline by property.
    const indirect = new Set(
      'roads garbage streetlights water drainage other low medium high tagline'.split(' '),
    );
    const unused = keys.filter((key) => !indirect.has(key) && !code.includes(`'${key}'`));
    assert.deepEqual(unused, []);
  });
});
