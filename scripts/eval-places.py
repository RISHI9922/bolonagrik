"""Measures place-name suggestions on real recogniser mistakes (computer voices, research engines),
comparing the 29 November Python experiment with shared/places.ts on the same clips.

    python3 -I scripts/eval-places.py dev|heldout [threshold]

Places are split by name: even-numbered names are for development, odd-numbered held out.
Reads the research folder; writes nothing there.
"""
import ast
import glob
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RESEARCH = os.path.expanduser("~/Projects/bolonagrik-speech-lab/offline-2026-11-29")
LAB = os.path.expanduser("~/Projects/bolonagrik-speech-lab")
split, threshold = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else None

# The earlier experiment's lists and functions, taken from its source without running it.
source = open(f"{RESEARCH}/scripts/aids.py", encoding="utf-8").read()
tree = ast.parse(source)
wanted = {"SPOKEN", "DECOYS", "key_of", "distance", "suggest"}
keep = [n for n in tree.body if (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in wanted) or (isinstance(n, ast.FunctionDef) and n.name in wanted)]
old = {}
exec("import unicodedata\n", old)
exec(compile(ast.Module(body=keep, type_ignores=[]), "aids", "exec"), old)
sys.dont_write_bytecode = True
sys.path.insert(0, f"{LAB}/harness")
import score_lab  # noqa: E402

norm = score_lab.canonical
LOAN = {"mg road": "एम जी रोड", "colony": "कॉलोनी", "road": "रोड", "maidan": "मैदान", "boring": "बोरिंग", "chowk": "चौक", "nagar": "नगर"}


def heard_exactly(text, name, lang):
    t = norm(text)
    if lang == "hi":
        for latin, native in LOAN.items():
            t = t.replace(latin, native)
    return norm(name).replace(" ", "") in t.replace(" ", "")


meta = json.load(open(f"{RESEARCH}/results/places-meta.json", encoding="utf-8"))
part = 0 if split == "dev" else 1
cases, seen = [], set()
for pattern in ("places-native-none*", "places-native-decoys*", "places-sherpa-none*", "places-sherpa-decoys*"):
    for path in sorted(glob.glob(f"{RESEARCH}/results/asr/{pattern}.jsonl")):
        for line in open(path, encoding="utf-8"):
            row = json.loads(line)
            m = meta.get(row["id"])
            if not m or int(row["id"].split("-")[2]) % 2 != part or (m["lang"], m["name"], row["text"]) in seen:
                continue
            seen.add((m["lang"], m["name"], row["text"]))
            cases.append({"lang": m["lang"], "name": m["name"], "text": row["text"], "kind": "place"})

# Sentences that name no listed place: any suggestion here is noise.
prompts, _ = score_lab.load()
manifest = {m["clip"][:-4]: m for m in json.load(open(f"{LAB}/audio/manifest.json", encoding="utf-8"))}
for path in sorted(glob.glob(f"{RESEARCH}/results/asr/shruti-*model-forced-clean.jsonl")):
    for line in open(path, encoding="utf-8"):
        row = json.loads(line)
        m = manifest.get(row["id"])
        if not m or m["group"].endswith("mixed") or int.from_bytes(m["prompt"].encode(), "big") % 2 != part:
            continue
        names = old["DECOYS"][m["lang"]] + old["SPOKEN"][m["lang"]]
        if any(norm(n) in norm(prompts[m["prompt"]]["text"]) for n in names) or ("no", row["text"]) in seen:
            continue
        seen.add(("no", row["text"]))
        cases.append({"lang": m["lang"], "name": None, "text": row["text"], "kind": "none"})

for case in cases:
    case["list"] = old["DECOYS"][case["lang"]] + old["SPOKEN"][case["lang"]]

NODE = """
import { suggestPlaces } from './shared/places.ts';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const { cases, threshold } = JSON.parse(input);
console.log(JSON.stringify(cases.map((c) => suggestPlaces(c.text, c.list.map((name) => ({ name })),
  threshold ? { threshold } : {}).map((s) => s.name))));
"""
run = subprocess.run(["node", "--disable-warning=ExperimentalWarning", "--input-type=module", "-e", NODE], cwd=os.path.dirname(HERE),
                     input=json.dumps({"cases": cases, "threshold": threshold}), capture_output=True, text=True, check=True)
new = json.loads(run.stdout)


def report(label, offers):
    print(f"\n{label} ({split}{'' if threshold is None else f', threshold {threshold}'})")
    print("| Language | Wrong names | Right name first | Right name in top 3 | Wrong first suggestion | Already right but offered another | No-place sentences with an offer |")
    print("|" + " --- |" * 7)
    for lang in ("en", "hi", "bn", "all"):
        wrong = first = top = misled = right = extra = none = noisy = 0
        for case, names in zip(cases, offers):
            if lang != "all" and case["lang"] != lang:
                continue
            if case["kind"] == "none":
                none += 1
                noisy += bool(names)
            elif heard_exactly(case["text"], case["name"], case["lang"]):
                right += 1
                extra += bool([n for n in names if n != case["name"]])
            else:
                wrong += 1
                first += names[:1] == [case["name"]]
                top += case["name"] in names[:3]
                misled += bool(names) and names[0] != case["name"]
        print(f"| {lang} | {wrong} | {first}/{wrong} | {top}/{wrong} | {misled}/{wrong} | {extra}/{right} | {noisy}/{none} |")


if threshold is None:
    report("Earlier experiment (threshold 0.75)", [old["suggest"](c["text"], c["list"], 0.75)[0][:3] for c in cases])
report("shared/places.ts", new)
