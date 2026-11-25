"""Builds data/pyq/concepts.json (Pro, served by the edge gate) from the concept-note sources in this folder.
Chapter names must match SYLLABUS in app.js exactly. Run: python3 tools/concepts/build.py"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from physics_chemistry import PHYSICS, CHEMISTRY
from maths_biology import MATHEMATICS, BIOLOGY
app = open(os.path.join(ROOT, 'app.js'), encoding='utf8').read()
out, bad = {}, []
for subj, rows in (('physics', PHYSICS), ('chemistry', CHEMISTRY), ('mathematics', MATHEMATICS), ('biology', BIOLOGY)):
    m = re.search(r'\n  ' + subj + r':\s*\{[^}]*?chapters:\s*\[(.*?)\]', app[app.index('const SYLLABUS = {'):], re.S)
    syl = re.findall(r'"([^"]+)"', m.group(1))
    names = [r[0] for r in rows]
    missing = [c for c in syl if c not in names]; extra = [c for c in names if c not in syl]
    if missing or extra: bad.append((subj, missing, extra))
    out[subj] = [{'ch': ch, 'p': p, 't': t} for ch, p, t in rows]
if bad: sys.exit('chapter names do not match SYLLABUS: ' + repr(bad))
json.dump(out, open(os.path.join(ROOT, 'data/pyq/concepts.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('concepts.json:', {k: len(v) for k, v in out.items()}, sum(len(c['p']) + len(c['t']) for v in out.values() for c in v), 'notes')
