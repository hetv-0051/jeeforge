"""Find repeated question patterns across years (TF-IDF cosine on the question text) and tag every PYQ:
   rep = {"n": how many papers asked this pattern, "yrs": ["JEE Main 2021", ...], "sim": [ids of similar PYQs]}
Usage: python3 pyq_similarity.py <data_pyq_dir>"""
import json, os, re, sys, math, glob, collections
OUT = sys.argv[1]
B = '/home/user/pyqsrc'
here = os.path.dirname(os.path.abspath(__file__))
texts = {}   # id -> text

# JEE Main: replay build_main_papers numbering
src = open(os.path.join(here, 'build_main_papers.py')).read()
ns = {'re': re}; exec(src[src.index('def parse('):src.index('index = json.load')], ns); parse_main = ns['parse']
MON = {'Jan': 1, 'Feb': 2, 'Mar': 3, 'Apr': 4, 'May': 5, 'Jun': 6, 'Jul': 7, 'Aug': 8, 'Sep': 9}
for f in glob.glob(B + '/fj/mj2/*.json'):
    m = re.match(r'(\d{4})_([A-Z][a-z]{2})(\d{2})_S(\d)', os.path.basename(f))
    if not m: continue
    y, mon, day, sh = int(m.group(1)), MON[m.group(2)], int(m.group(3)), int(m.group(4))
    n = 0
    for q in json.load(open(f))['questions']:
        if parse_main(q['type'], q['ans']) is None: continue
        n += 1; texts[200000000 + (y - 2000) * 1000000 + (mon * 100 + day) * 400 + (sh - 1) * 100 + n] = q['text']
# NEET: id = 1e8 + year*1e4 + qno
for f in glob.glob(B + '/neet/20*.json'):
    y = int(os.path.basename(f)[:4])
    for q in json.load(open(f))['questions']: texts[100000000 + y * 10000 + q['qno']] = q['text']
# JEE Advanced official (2023–2025): id = 3e8 + y*1e4 + p*100 + index
for f in glob.glob(B + '/adv/20*_[12].json'):
    k = os.path.basename(f)[:-5]; y, p = int(k[:4]), int(k[-1])
    for i, q in enumerate(json.load(open(f))['questions']): texts.setdefault(300000000 + y * 10000 + p * 100 + i + 1, q['text'])
# JEE Advanced old (FIITJEE booklets): replay build_advold_papers numbering
src = open(os.path.join(here, 'build_advold_papers.py')).read()
ns = {'re': re}; exec(src[src.index('def ans('):src.index('index = json.load')], ns); parse_old = ns['ans']
for f in glob.glob(B + '/fj/advold/*.json'):
    k = os.path.basename(f)[:-5]; y, p = int(k[:4]), int(k[-1]); n = 0
    try: qs = json.load(open(f))['questions']
    except Exception: continue
    for q in qs:
        if not q['subject']: continue
        t, a = parse_old(q['ans'], q['type'])
        if t is None: continue
        n += 1; texts.setdefault(300000000 + y * 10000 + p * 100 + n, q.get('text', ''))

STOP = set('the of and to a in is for that with on as are be by at an this which from it its or if then than when what will find value given following correct statement statements options option choose answer above below let such each all into equal equals both two one three four only not can has have was were where there their these those same also between respectively'.split())
def toks(t):
    return [w for w in re.findall(r'[a-z]{3,}', (t or '').lower()) if w not in STOP]

idx = json.load(open(os.path.join(OUT, 'index.json')))
paper_of, meta_of, subj_of = {}, {}, {}
for p in idx['papers']:
    d = json.load(open(os.path.join(OUT, p['file'])))
    for q in d['questions']:
        paper_of[q['id']] = p['id']; subj_of[q['id']] = q['s']
        if q['id'] not in texts: texts[q['id']] = (q.get('q') or '') + ' ' + ' '.join(map(str, q.get('o') or []))
    meta_of[p['id']] = p
ids = [i for i in paper_of if len(toks(texts.get(i))) >= 4]
docs = {i: collections.Counter(toks(texts[i])) for i in ids}
df = collections.Counter(w for c in docs.values() for w in c)
N = len(docs)
vec = {}
for i, c in docs.items():
    v = {w: (1 + math.log(tf)) * math.log(N / df[w]) for w, tf in c.items() if df[w] < N * 0.2}
    nrm = math.sqrt(sum(x * x for x in v.values())) or 1
    vec[i] = {w: x / nrm for w, x in v.items()}
inv = collections.defaultdict(list)
for i, v in vec.items():
    for w, x in v.items(): inv[w].append((i, x))
TH = 0.6
rep = {}
for i, v in vec.items():
    acc = collections.Counter()
    for w, x in v.items():
        if len(inv[w]) > 400: continue              # very common word: skip for speed
        for j, y in inv[w]:
            if j != i and subj_of[j] == subj_of[i] and paper_of[j] != paper_of[i]: acc[j] += x * y
    sims = [j for j, s in acc.most_common(12) if s >= TH]
    if sims: rep[i] = sims
def label(pid):
    m = meta_of[pid]; return {'JEE_MAIN': 'JEE Main', 'JEE_ADV': 'JEE Adv', 'NEET': 'NEET'}[m['exam']] + ' ' + str(m['year'])
tagged = 0
for p in idx['papers']:
    path = os.path.join(OUT, p['file']); d = json.load(open(path))
    for q in d['questions']:
        q.pop('rep', None)
        s = rep.get(q['id'])
        if not s: continue
        papers = {paper_of[j] for j in s}
        yrs = sorted({label(paper_of[j]) for j in s} | {label(p['id'])}, key=lambda t: (t.split()[-1], t))
        q['rep'] = {'n': len(papers) + 1, 'yrs': yrs, 'sim': s[:8]}
        tagged += 1
    json.dump(d, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print('docs', N, 'tagged as repeated pattern', tagged)
c = collections.Counter(min(len(v) + 1, 6) for v in rep.values()); print('pattern sizes', sorted(c.items()))
