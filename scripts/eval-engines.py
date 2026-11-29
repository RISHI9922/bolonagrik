"""Exact sentence match and error rates for every engine measured so far, per language, on held-out
computer-voice clips. Reads the saved results of 28 and 29 November; runs no engine, writes nothing.

    python3 -I scripts/eval-engines.py
"""
import os
import sys

sys.dont_write_bytecode = True
ROOT = os.path.expanduser('~/Projects/bolonagrik-speech-lab/offline-2026-11-29')
source = open(f'{ROOT}/scripts/score_offline.py', encoding='utf-8').read()
# The engine and recording definitions, up to the part that writes report files.
head = source[:source.index('SECTIONS = []')]
sys.argv = ['score_offline', ROOT]
exec(head)

print('| Language | Condition | Engine | Clips | WER % | CER % | Exact sentences | Exact, script ignored |')
print('|' + ' --- |' * 8)
for lang, group in (('en', 'Indian English'), ('hi', 'Hindi'), ('bn', 'Bengali')):
    for title, conditions in (('clean', ['clean']), ('noise 10 dB', ['street10', 'voices10'])):
        wanted = [k for c in conditions for k in ids(group=group, condition=c)]
        for name in list(ENGINES)[:2] + [n for n in ENGINES if n.startswith(('B sherpa', 'Whisper', 'Omni'))]:
            have = [(i, ENGINES[name](i)) for i in wanted]
            have = [(i, r) for i, r in have if r is not None]
            if not have:
                continue
            m = measure(ENGINES[name], wanted)
            def exact(adjust):
                hits = 0
                for i, r in have:
                    text = same_script(r['text'], lang) if adjust else r['text']
                    reference = prompts[manifest[i]['prompt']]['text']
                    hits += canonical(text) == canonical(same_script(reference, lang) if adjust else reference)
                return f'{hits}/{len(have)} ({100 * hits / len(have):.0f}%)'
            print(f"| {lang} | {title} | {name} | {m['clips']}/{m['asked']} | {m['wer']} | {m['cer']} | {exact(False)} | {exact(True) if lang != 'en' else '-'} |")
