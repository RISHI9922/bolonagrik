/**
 * No spoken words in the system log. Checks the source the build will compile; the finished package
 * must still be inspected after a build.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const plugin = require('../../plugins/with-quiet-speech-logs.js');
const root = dirname(require.resolve('expo-speech-recognition/package.json'));
const sources = join(root, dirname(plugin.SOURCE));
const read = (name: string) => readFileSync(join(sources, name), 'utf8');
const patched = () =>
  readdirSync(sources).map((name) =>
    name === plugin.SOURCE.split('/').pop() ? plugin.silence(read(name)) : read(name),
  );

/** Variables in this library that hold spoken words or vocabulary hints. */
const SPOKEN =
  /\$\{?(results|resultsList|nonEmptyStrings|partialResultsList|strings|contextualStrings|transcript|options(\.contextualStrings|\.androidIntentOptions|(?![.\w])))/i;

describe('speech library logging', () => {
  it('is registered in the app configuration', () => {
    const app = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8'));
    assert.ok(app.expo.plugins.includes('./plugins/with-quiet-speech-logs'));
  });

  it('leaves no direct system log call that carries spoken words', () => {
    const calls = patched().flatMap((source: string) =>
      source.split('\n').filter((line) => /^\s*Log\.[vdiwe]\(/.test(line)),
    );
    assert.ok(calls.length > 0);
    assert.deepEqual(calls.filter((line: string) => SPOKEN.test(line)), []);
  });

  it('empties the one function that logged results', () => {
    const service = plugin.silence(read('ExpoSpeechService.kt'));
    assert.doesNotMatch(service, /Log\.d\("ExpoSpeechService", message\)/);
    assert.match(service, /private fun log\(message: String\) \{\s*\/\/ Removed by BoloNagrik/);
    assert.doesNotMatch(service, /^\s*(println|System\.out)/m);
  });

  it('can run twice, and refuses a library it does not recognise', () => {
    const once = plugin.silence(read('ExpoSpeechService.kt'));
    assert.equal(plugin.silence(once), once);
    assert.throws(() => plugin.silence('class Something'), /speech library changed/);
  });
});
