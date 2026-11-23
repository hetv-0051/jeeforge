"""JEE Advanced / IIT-JEE 2007–2022 from FIITJEE solution booklets (question image + printed answer only).
Usage: python3 build_advold_papers.py <advold_dir> <crops_dir> <out_data_dir>"""
import json, re, sys, os, glob
from PIL import Image
D, CROPS, OUT = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'build_img_papers.py'), encoding='utf8').read()
ns = {'re': re}; exec(src[src.index('CH = {'):src.index('def parse_ans')], ns); chapter = ns['chapter']
IMG = os.path.join(OUT, 'img', 'advold'); os.makedirs(IMG, exist_ok=True)
def ans(a, sectype):
    a = (a or '').strip()
    if re.search(r'\bor\b|bonus|consider|none|drop|no option|all', a, re.I): return None, None
    m = re.match(r'^\(?\s*([A-D](?:\s*[,&]\s*\(?\s*[A-D]\s*\)?)*)\s*\)?(?:\s|$)', a)
    if m:
        L = sorted(set(re.findall(r'[A-D]', m.group(1)))); idx = ['ABCD'.index(x) for x in L]
        if len(idx) > 1: return 'multi', idx
        if sectype == 'num': return None, None
        return ('multi', idx) if sectype == 'multi' else ('mcq', idx[0])
    m = re.match(r'^\(?\s*(-?\d+(?:\.\d+)?)\s*\)?(?:\s|$)', a)
    if m and sectype == 'num':
        v = float(m.group(1)); return 'num', (int(v) if v.is_integer() else v)
    return None, None
index = json.load(open(os.path.join(OUT, 'index.json')))
index['papers'] = [p for p in index['papers'] if not p.get('old')]
os.makedirs(os.path.join(OUT, 'JEE_ADV'), exist_ok=True)
tot = 0
for f in sorted(glob.glob(os.path.join(D, '*.json'))):
    key = os.path.basename(f)[:-5]; y, p = int(key[:4]), int(key[-1])
    try: d = json.load(open(f))
    except Exception: continue
    out = []; n = 0
    for q in d['questions']:
        if not q['subject']: continue
        t, a = ans(q['ans'], q['type'])
        if t is None: continue
        n += 1
        figs = []
        for src_img, nm in [(q.get('para'), 'a%d%d_para_%s' % (y % 100, p, (q.get('para') or '').split('_')[-1].split('.')[0])), (q['img'], 'a%d%d_%d' % (y % 100, p, n))]:
            if not src_img: continue
            dst = os.path.join(IMG, nm + '.webp')
            if not os.path.exists(dst):
                Image.open(os.path.join(CROPS, key, src_img)).convert('L').point(lambda v: 255 if v > 175 else v).save(dst, 'WEBP', quality=70, method=6)
            figs.append('/data/pyq/img/advold/' + nm + '.webp')
        out.append({'id': 300000000 + y * 10000 + p * 100 + n, 'n': n, 'qno': q['qno'], 's': q['subject'], 'ch': chapter(q['subject'], q.get('text', '')),
                    'd': 'hard', 'type': t, 'q': '', 'fig': figs, 'a': a, 'img': 1, 'chAuto': 1})
    if len(out) < 10: continue
    secs = []
    for subj in ['physics', 'chemistry', 'mathematics']:
        for t in ['mcq', 'multi', 'num']:
            ids = [x['n'] for x in out if x['s'] == subj and x['type'] == t]
            if ids: secs.append({'subject': subj, 'type': t, 'q': ids, 'marking': {'correct': 4 if t != 'mcq' else 3, 'wrong': -2 if t == 'multi' else (-1 if t == 'mcq' else 0), 'partial': t == 'multi'},
                                 'name': subj[:4].title() + ' · ' + t, 'label': subj.title() + ' — ' + {'mcq': 'Single correct', 'multi': 'One or more correct', 'num': 'Integer'}[t]})
    nm = ('IIT-JEE' if y <= 2012 else 'JEE Advanced')
    meta = {'id': 'JEE_ADV_%d_P%d' % (y, p), 'exam': 'JEE_ADV', 'year': y, 'paper': p, 'date': str(y), 'time': 180, 'old': True,
            'label': '%s %d · Paper %d' % (nm, y, p), 'short': '%d · Paper %d' % (y, p), 'file': 'JEE_ADV/%d_P%d_old.json' % (y, p),
            'source': 'FIITJEE solutions booklet — question text and printed answer only (original marking varies by year, so practice only)',
            'answerKey': 'answer printed with each question in the source booklet', 'image': True, 'count': len(out), 'heldBack': None, 'complete': False, 'chapters': {}}
    for x in out: meta['chapters'][x['s'] + '|' + x['ch']] = meta['chapters'].get(x['s'] + '|' + x['ch'], 0) + 1
    if any(pp['id'] == meta['id'] for pp in index['papers']): continue      # newer verified pack exists
    paper = dict(meta); paper['sections'] = secs; paper['questions'] = out
    json.dump(paper, open(os.path.join(OUT, meta['file']), 'w'), ensure_ascii=False, separators=(',', ':'))
    index['papers'].append(meta); tot += len(out); print(meta['id'], len(out))
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, indent=1)
print('old Advanced questions added', tot)
