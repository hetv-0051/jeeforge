"""Builds /data/pyq/<EXAM>/<file>.json + index.json from subject modules.
Usage: python3 make_paper.py <out_data_dir>"""
import json, sys, os, re, importlib.util
OUT = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
def load(name):
    p = os.path.join(HERE, name + '.py')
    if not os.path.exists(p): return []
    spec = importlib.util.spec_from_file_location(name, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m.Q
EXAM_CODE = {'NEET': 1, 'JEE_MAIN': 2, 'JEE_ADV': 3}
SUBJ = {'mathematics': 'Maths', 'physics': 'Phy', 'chemistry': 'Chem', 'biology': 'Bio'}
SUBJ_FULL = {'mathematics': 'Mathematics', 'physics': 'Physics', 'chemistry': 'Chemistry', 'biology': 'Biology'}
ADV24 = [  # (type, local q range, marking, section title)
    ('mcq',   range(1, 5),   {'correct': 3, 'wrong': -1}, 'Section 1 · Single correct'),
    ('multi', range(5, 8),   {'correct': 4, 'wrong': -2, 'partial': True}, 'Section 2 · One or more correct'),
    ('num',   range(8, 14),  {'correct': 4, 'wrong': 0}, 'Section 3 · Non-negative integer'),
    ('match', range(14, 18), {'correct': 3, 'wrong': -1}, 'Section 4 · Matching list'),
]
def build_adv(meta, subjects):
    qs, secs = [], []
    off = 0
    for subj, mod in subjects:
        items = load(mod)
        if not items: continue
        for (t, rng, mk, title) in ADV24:
            ns = []
            for x in items:
                if x['n'] in rng:
                    assert x['type'] == t, (mod, x['n'], x['type'], t)
                    q = fix_nl(dict(x)); q['qno'] = x['n']; q['n'] = off + x['n']
                    q['id'] = EXAM_CODE[meta['exam']] * 100000000 + meta['year'] * 10000 + meta['paper'] * 100 + q['n']
                    q.setdefault('d', 'hard')
                    if t == 'multi': q['a'] = sorted(q['a'])
                    qs.append(q); ns.append(q['n'])
            if ns: secs.append({'subject': subj, 'type': t, 'marking': mk, 'name': SUBJ[subj] + ' · S' + str(ADV24.index((t, rng, mk, title)) + 1), 'label': SUBJ_FULL[subj] + ' — ' + title, 'q': ns})
        off += 17
    return qs, secs
NL = re.compile(r'\\n(?![a-z])')   # literal \n in raw strings = line break; keeps LaTeX \neq, \nu
def fix_nl(v):
    if isinstance(v, str): return NL.sub('\n', v)
    if isinstance(v, list): return [fix_nl(x) for x in v]
    if isinstance(v, dict): return {k: fix_nl(x) for k, x in v.items()}
    return v
def check(q):
    t = q['type']
    assert q.get('sol') and q.get('q'), q['n']
    if t in ('mcq', 'match'): assert isinstance(q['a'], int) and 0 <= q['a'] < len(q['o']) == 4, q['n']
    if t == 'multi': assert isinstance(q['a'], list) and q['a'] and len(q['o']) == 4, q['n']
    if t == 'num': assert isinstance(q['a'], (int, float)) or ('min' in q['a']), q['n']
    if t == 'match': assert q.get('fig') or (len(q['lists']['I']) >= 4 and len(q['lists']['II']) >= 4), q['n']
PAPERS = [
    dict(id='JEE_ADV_2024_P1', exam='JEE_ADV', year=2024, paper=1, date='26 May 2024', time=180,
         label='JEE Advanced 2024 · Paper 1', short='2024 · Paper 1', file='JEE_ADV/2024_P1.json',
         source='official paper, jeeadv.ac.in archive', answerKey='published answer key, cross-checked by solving',
         subjects=[('mathematics', 'adv2024p1_m'), ('physics', 'adv2024p1_p'), ('chemistry', 'adv2024p1_c')]),
]
index = {'updated': None, 'papers': []}
for P in PAPERS:
    qs, secs = build_adv(P, P['subjects'])
    for q in qs: check(q)
    meta = {k: v for k, v in P.items() if k != 'subjects'}
    meta['count'] = len(qs)
    meta['bySubject'] = {s: sum(1 for q in qs if q['s'] == s) for s, _ in P['subjects']}
    meta['complete'] = len(qs) == 17 * len(P['subjects'])
    ch = {}
    for q in qs: ch[q['s'] + '|' + q['ch']] = ch.get(q['s'] + '|' + q['ch'], 0) + 1
    meta['chapters'] = ch
    os.makedirs(os.path.join(OUT, os.path.dirname(P['file'])), exist_ok=True)
    paper = dict(meta); paper['sections'] = secs; paper['questions'] = qs
    with open(os.path.join(OUT, P['file']), 'w', encoding='utf8') as f: json.dump(paper, f, ensure_ascii=False, separators=(',', ':'))
    index['papers'].append(meta)
    print(P['id'], len(qs), 'questions', meta['bySubject'])
import datetime; index['updated'] = datetime.date.today().isoformat()
with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8') as f: json.dump(index, f, ensure_ascii=False, indent=1)
