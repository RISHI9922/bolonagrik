/**
 * The speech library writes every recognised word, and any vocabulary hints, to the Android system
 * log. This empties its one logging function while the native project is generated, before the
 * library is compiled. The build stops if the library no longer has the expected code.
 */
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const SOURCE = 'android/src/main/java/expo/modules/speechrecognition/ExpoSpeechService.kt';
const LOGGING =
  /private fun log\(message: String\) \{\s*Log\.d\("ExpoSpeechService", message\)\s*\}/;
const QUIET = 'private fun log(message: String) {\n        // Removed by BoloNagrik: messages carry spoken words.\n    }';

function silence(source) {
  if (source.includes(QUIET)) return source;
  if (!LOGGING.test(source)) {
    throw new Error(
      'with-quiet-speech-logs: the speech library changed. Check its logging before building.',
    );
  }
  return source.replace(LOGGING, QUIET);
}

function withQuietSpeechLogs(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const root = path.dirname(
        require.resolve('expo-speech-recognition/package.json', {
          paths: [mod.modRequest.projectRoot],
        }),
      );
      const file = path.join(root, SOURCE);
      fs.writeFileSync(file, silence(fs.readFileSync(file, 'utf8')));
      return mod;
    },
  ]);
}

module.exports = withQuietSpeechLogs;
module.exports.silence = silence;
module.exports.SOURCE = SOURCE;
