"""Does cleaning the audio help? Fixed settings, chosen before running, on the 82 computer-voice clips
with street or voice noise at 10 dB. Research engine only (Shruti on Cactus, network blocked); it
says nothing about the phone's recogniser. Writes only into the working folder given.

    <research venv python> scripts/eval-preprocessing.py <empty working folder>
"""
import glob, json, os, random, subprocess, sys, wave

import numpy as np

sys.dont_write_bytecode = True
LAB = os.path.expanduser('~/Projects/bolonagrik-speech-lab')
RESEARCH = f'{LAB}/offline-2026-11-29'
WORK = os.path.abspath(sys.argv[1])
sys.path.insert(0, f'{LAB}/harness')
import score_lab  # noqa: E402


def high_pass(x, rate):
    spectrum = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / rate)
    spectrum *= np.clip((f - 60) / 40, 0, 1)  # off below 60 Hz, full above 100 Hz
    return np.fft.irfft(spectrum, len(x))


def level(x, rate):
    peak = np.abs(x).max()
    return x if peak == 0 else x * (10 ** (-3 / 20) / peak)  # peak at -3 dBFS


def subtract(x, rate, size=512, hop=128, floor=0.1):
    window = np.hanning(size)
    padded = np.concatenate([np.zeros(size), x, np.zeros(size)])
    frames = np.stack([padded[i:i + size] * window for i in range(0, len(padded) - size, hop)])
    spectrum = np.fft.rfft(frames, axis=1)
    magnitude = np.abs(spectrum)
    noise = np.percentile(magnitude, 15, axis=0)
    spectrum *= np.maximum(1 - noise / np.maximum(magnitude, 1e-9), floor)
    out, norm = np.zeros_like(padded), np.zeros_like(padded)
    for n, frame in enumerate(np.fft.irfft(spectrum, size, axis=1)):
        out[n * hop:n * hop + size] += frame * window
        norm[n * hop:n * hop + size] += window ** 2
    return (out / np.maximum(norm, 1e-6))[size:size + len(x)]


VARIANTS = {'none': None, 'highpass': high_pass, 'level': level, 'noise-suppression': subtract}
os.makedirs(f'{WORK}/results/asr', exist_ok=True)
os.makedirs(f'{WORK}/results/tmp', exist_ok=True)
for name in ('models', 'engine', 'scripts'):
    if not os.path.exists(f'{WORK}/{name}'):
        os.symlink(f'{RESEARCH}/{name}', f'{WORK}/{name}')
for variant, process in VARIANTS.items():
    folder = f'{WORK}/audio-{variant}'
    os.makedirs(folder, exist_ok=True)
    for meta in sorted(glob.glob(f'{LAB}/asr-set/noise/*.json')):
        stem = os.path.basename(meta)[:-5]
        with wave.open(meta[:-5] + '.wav') as w:
            rate, channels = w.getframerate(), w.getnchannels()
            x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64)[::channels] / 32768
        if process:
            x = process(x, rate)
        with wave.open(f'{folder}/{stem}.wav', 'wb') as out:
            out.setnchannels(1); out.setsampwidth(2); out.setframerate(rate)
            out.writeframes((np.clip(x, -1, 1 - 1 / 32768) * 32768).astype(np.int16).tobytes())
        with open(f'{folder}/{stem}.json', 'w') as handle:
            handle.write(open(meta).read())
    for model, languages in (('hi', 'en,hi'), ('bn', 'bn')):
        subprocess.run([sys.executable, f'{RESEARCH}/scripts/run_cactus.py', WORK, f'{variant}-{model}', model, 'forced', folder, languages],
                       check=True, env={**os.environ, 'PYTHONDONTWRITEBYTECODE': '1'})

prompts, _ = score_lab.load()
manifest = {m['clip'][:-4]: m for m in json.load(open(f'{LAB}/audio/manifest.json', encoding='utf-8'))}
scores = {}
for variant in VARIANTS:
    for model in ('hi', 'bn'):
        for line in open(f'{WORK}/results/asr/{variant}-{model}.jsonl', encoding='utf-8'):
            r = json.loads(line)
            m = manifest[r['id']]
            if score_lab.invalid(m):
                continue
            scores.setdefault((variant, m['lang']), {})[r['id']] = {**score_lab.scored(prompts[m['prompt']], r['text']), 'prompt': m['prompt'], 'failed': r['failed']}


def rate(rows):
    return 100 * sum(r['sub'] + r['del'] + r['ins'] for r in rows) / sum(r['words'] for r in rows)


def interval(base, other, rounds=4000):
    """95% interval of the WER change, resampling whole sentences (clips of one sentence move together)."""
    random.seed(7)
    groups = {}
    for key in base:
        groups.setdefault(base[key]['prompt'], []).append(key)
    names = sorted(groups)
    changes = sorted(rate([other[k] for k in pick]) - rate([base[k] for k in pick])
                     for pick in ([k for g in random.choices(names, k=len(names)) for k in groups[g]] for _ in range(rounds)))
    return changes[int(.025 * rounds)], changes[int(.975 * rounds)]


print('| Language | Processing | Clips | Sentences | WER % | Change in WER, points [95% interval] | Civic words | Negation |')
print('|' + ' --- |' * 8)
for lang in ('en', 'hi', 'bn'):
    base = scores[('none', lang)]
    for variant in VARIANTS:
        rows = scores[(variant, lang)]
        s = score_lab.score.summarise(list(rows.values()))
        change = '-' if variant == 'none' else '{:+.1f} [{:+.1f}, {:+.1f}]'.format(rate(list(rows.values())) - rate(list(base.values())), *interval(base, rows))
        print(f"| {lang} | {variant} | {len(rows)} | {len({r['prompt'] for r in rows.values()})} | {rate(list(rows.values())):.1f} | {change} | {s['keywords']} | {s['negation']} |")
print('failed runs:', sum(r['failed'] for v in scores.values() for r in v.values()))
