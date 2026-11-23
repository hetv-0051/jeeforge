"""Build JEE Main shift packs from crop_main.py output.
Usage: python3 build_main_papers.py <mj_dir> <crops_dir> <out_data_dir> <source_label>"""
import json, re, sys, os, glob
from PIL import Image
MJ, CROPS, OUT, SRC = sys.argv[1:5]
FORCE = '--force' in sys.argv
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'build_img_papers.py'), encoding='utf8').read()
ns = {'re': re}; exec(src[src.index('CH = {'):src.index('def parse_ans')], ns)
chapter = ns['chapter']
MON = {'Jan': 1, 'Feb': 2, 'Mar': 3, 'Apr': 4, 'May': 5, 'Jun': 6, 'Jul': 7, 'Aug': 8, 'Sep': 9}
MONF = {1: 'January', 2: 'February', 3: 'March', 4: 'April', 5: 'May', 6: 'June', 7: 'July', 8: 'August', 9: 'September'}
IMG = os.path.join(OUT, 'img', 'main'); os.makedirs(IMG, exist_ok=True)
os.makedirs(os.path.join(OUT, 'JEE_MAIN'), exist_ok=True)

def clean_image(src_path, dst_path):
    """Drop page rules and squeeze long blank runs (question crops that cross a page break)."""
    im = Image.open(src_path).convert('L').point(lambda v: 255 if v > 175 else v)   # strips the light-grey source watermark
    w, h = im.size; px = im.load()
    keep = []; blank = 0
    for y in range(h):
        dark = sum(1 for x in range(0, w, 3) if px[x, y] < 160)
        if dark > (w / 3) * 0.75: continue                      # a full-width rule line
        if dark == 0:
            blank += 1
            if blank > 18: continue
        else: blank = 0
        keep.append(y)
    if len(keep) < h:
        o = Image.new('L', (w, len(keep)), 255)
        for i, y in enumerate(keep): o.paste(im.crop((0, y, w, y + 1)), (0, i))
        im = o
    bb = im.point(lambda v: 255 if v < 200 else 0).getbbox()
    if bb: im = im.crop((0, max(0, bb[1] - 4), w, min(im.height, bb[3] + 6)))
    im.save(dst_path, 'WEBP', quality=70, method=6)

def parse(typ, a):
    a = (a or '').strip()
    if re.search(r'not match|no option|bonus|drop|none|cancel', a, re.I): return None
    a = a.rstrip('*').strip()
    if typ == 'mcq':
        m = re.fullmatch(r'\(?([1-4])\)?', a)
        if m: return int(m.group(1)) - 1
        m = re.fullmatch(r'\(?([A-D])\)?', a)
        return 'ABCD'.index(m.group(1)) if m else None
    m = re.fullmatch(r'-?\d+(?:\.\d+)?', a)
    if not m: return None
    v = float(a); return int(v) if v.is_integer() else v

index = json.load(open(os.path.join(OUT, 'index.json')))
have = {p['id'] for p in index['papers']}
added = held = 0
for f in sorted(glob.glob(os.path.join(MJ, '*.json'))):
    key = os.path.basename(f)[:-5]                      # 2024_Jan27_S1
    m = re.match(r'(\d{4})_([A-Z][a-z]{2})(\d{2})_S(\d)', key)
    if not m: continue
    y, mon, day, sh = int(m.group(1)), MON[m.group(2)], int(m.group(3)), int(m.group(4))
    pid = 'JEE_MAIN_%d_%s%02d_S%d' % (y, m.group(2), day, sh)
    if pid in have: continue
    d = json.load(open(f)); qs = d['questions']
    if len(qs) < 60: continue                           # too incomplete to be useful as a paper
    out = []; n = 0
    for q in qs:
        a = parse(q['type'], q['ans'])
        if a is None: held += 1; continue
        n += 1
        name = 'jm%d%02d%02d%d_%d.webp' % (y % 100, mon, day, sh, n)
        if FORCE or not os.path.exists(os.path.join(IMG, name)): clean_image(os.path.join(CROPS, key, q['img']), os.path.join(IMG, name))
        item = {'id': 200000000 + (y - 2000) * 1000000 + (mon * 100 + day) * 400 + (sh - 1) * 100 + n, 'n': n, 'qno': q['qno'],
                's': q['subject'], 'ch': chapter(q['subject'], q['text']), 'd': 'medium', 'type': q['type'], 'q': '',
                'fig': ['/data/pyq/img/main/' + name], 'a': a, 'img': 1, 'chAuto': 1}
        out.append(item)
    secs = []
    for subj in ['mathematics', 'physics', 'chemistry']:
        for typ in ['mcq', 'num']:
            ids = [x['n'] for x in out if x['s'] == subj and x['type'] == typ]
            if not ids: continue
            nm = {'mathematics': 'Maths', 'physics': 'Phy', 'chemistry': 'Chem'}[subj]
            sec = {'subject': subj, 'type': typ, 'marking': {'correct': 4, 'wrong': 0 if (typ == 'num' and y <= 2021) else -1}, 'q': ids,
                   'name': nm + (' · A' if typ == 'mcq' else ' · B'),
                   'label': {'mathematics': 'Mathematics', 'physics': 'Physics', 'chemistry': 'Chemistry'}[subj] + (' — Section A (MCQ)' if typ == 'mcq' else ' — Section B (Numerical)')}
            if typ == 'num' and len(ids) > 5 and y <= 2024: sec['attempt'] = 5; sec['label'] += ' · attempt any 5'
            secs.append(sec)
    held_here = len(qs) - len(out)
    full = len(out) >= 85 and all(len([x for x in out if x['s'] == s and x['type'] == 'mcq']) >= 19 for s in ('mathematics', 'physics', 'chemistry'))
    meta = {'id': pid, 'exam': 'JEE_MAIN', 'year': y, 'shift': sh, 'date': '%d %s %d' % (day, MONF[mon], y), 'time': 180,
            'label': 'JEE Main %d · %d %s · Shift %d' % (y, day, MONF[mon][:3], sh), 'short': '%d %s · Shift %d' % (day, MONF[mon][:3], sh),
            'file': 'JEE_MAIN/%s.json' % pid, 'source': SRC, 'answerKey': 'answer printed with each question in the source booklet',
            'image': True, 'count': len(out), 'heldBack': max(0, 90 - len(out)), 'complete': full, 'chapters': {}}
    for x in out: meta['chapters'][x['s'] + '|' + x['ch']] = meta['chapters'].get(x['s'] + '|' + x['ch'], 0) + 1
    paper = dict(meta); paper['sections'] = secs; paper['questions'] = out
    json.dump(paper, open(os.path.join(OUT, meta['file']), 'w'), ensure_ascii=False, separators=(',', ':'))
    index['papers'].append(meta); have.add(pid); added += len(out)
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, indent=1)
print('added questions', added, 'held', held, 'papers now', len(index['papers']))
