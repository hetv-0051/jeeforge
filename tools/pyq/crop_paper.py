"""Crop every question of an official JEE Advanced paper into images and read its section layout.
Usage: python3 crop_paper.py <paper.pdf> <out_dir> <prefix>
Writes <out_dir>/<prefix>_<n>.webp (and _para<k>.webp) and prints JSON {sections, questions} to stdout.
Answers printed in the paper itself ("Answer: ...", JEE Adv 2025+) are read and the line is NOT included in the image."""
import json, re, sys, os, subprocess, html, tempfile
from PIL import Image

pdf, out_dir, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
ORDER = (sys.argv[4] if len(sys.argv) > 4 else 'mathematics,physics,chemistry').split(',')
os.makedirs(out_dir, exist_ok=True)
tmp = tempfile.mkdtemp()
bb = os.path.join(tmp, 'b.html')
subprocess.run(['pdftotext', '-bbox-layout', pdf, bb], stderr=subprocess.DEVNULL, check=True)
DPI = 150
subprocess.run(['pdftoppm', '-r', str(DPI), '-gray', '-png', pdf, os.path.join(tmp, 'p')], check=True)
imgs = sorted(f for f in os.listdir(tmp) if f.startswith('p-') and f.endswith('.png'))
s = open(bb, encoding='utf8').read()
pages = re.findall(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', s, re.S)
SUBJ = {'mathematics': 'mathematics', 'physics': 'physics', 'chemistry': 'chemistry'}
events = []   # (page, y, kind, data)
lines_by_page = []
masks = {}     # page -> [(x0,y0,x1,y1)] areas to paint white (printed answers)
for pi, (w, h, body) in enumerate(pages):
    W, H = float(w), float(h)
    ls = []
    for m in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>', body, re.S):
        words = re.findall(r'>([^<]*)</word>', m.group(5))
        t = html.unescape(' '.join(words)).strip()
        ls.append((float(m.group(2)), float(m.group(1)), float(m.group(4)), float(m.group(3)), t))
    ls.sort()
    lines_by_page.append((W, H, ls))
    # printed answers: 'Answer: X' anywhere in a line, possibly continuing on the next line
    wl = []
    for m in re.finditer(r'<line[^>]*>(.*?)</line>', body, re.S):
        wl.append([(float(a), float(b), float(c), float(d), html.unescape(t)) for a, b, c, d, t in
                   re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', m.group(1))])
    for li, words in enumerate(wl):
        for wi, wd in enumerate(words):
            if wd[4] == 'MARKS' and [x[4] for x in words[wi:wi + 3]] == ['MARKS', 'TO', 'ALL']:
                masks.setdefault(pi, []).extend((x[0] - 2, x[1] - 2, x[2] + 2, x[3] + 2) for x in words[wi:wi + 3])
                events.append((pi, wd[1], 'ans', 'BONUS')); break
            if re.match(r'^Answer\s*:?$', wd[4]) or wd[4].startswith('Answer:'):
                rest = words[wi:]
                txt = ' '.join(x[4] for x in rest)
                if txt.count('[') > txt.count(']') and li + 1 < len(wl):
                    rest = rest + wl[li + 1]; txt = ' '.join(x[4] for x in rest)
                masks.setdefault(pi, []).extend((x[0] - 2, x[1] - 2, x[2] + 2, x[3] + 2) for x in rest)
                a = re.sub(r'^Answer\s*:?\s*', '', txt).strip()
                events.append((pi, wd[1], 'ans', a))
                break
    for (y0, x0, y1, x1, t) in ls:
        tl = t.lower().strip()
        if y0 < 130 and x0 > 120 and re.sub(r'^part\s*[i1-3]+\s*[:\-]?\s*', '', tl) in SUBJ: events.append((pi, y0, 'subj', SUBJ[re.sub(r'^part\s*[i1-3]+\s*[:\-]?\s*', '', tl)])); continue
        if y0 < 50 or y0 > H - 48: continue
        m = re.match(r'^SECTION\s*[-–]?\s*(\d)', t)
        if m: events.append((pi, y0 - 6, 'sec', int(m.group(1)))); continue
        m = re.match(r'^Q\.?\s?(\d+)\b', t)
        if m and x0 < 90: events.append((pi, y0, 'q', int(m.group(1)))); continue
        if re.match(r'^(PARAGRAPH\b|Question Stem\b)', t, re.I) and x0 < 320: events.append((pi, y0, 'para', None)); continue
        if 'END OF THE QUESTION PAPER' in t.upper(): events.append((pi, y0, 'end', None))
events.sort(key=lambda e: (e[0], e[1]))

def text_between(p0, y0, p1, y1):
    out = []
    for pi in range(p0, p1 + 1):
        W, H, ls = lines_by_page[pi]
        for (a, x, b, x2, t) in ls:
            if a < 50 or a > H - 48: continue
            if (pi == p0 and a < y0) or (pi == p1 and a >= y1): continue
            out.append(t)
    return ' '.join(out)

def crop(p0, y0, p1, y1, name):
    parts = []
    for pi in range(p0, p1 + 1):
        W, H, ls = lines_by_page[pi]
        top = y0 if pi == p0 else 50
        bot = y1 if pi == p1 else H - 50
        if bot - top < 6: continue
        im = Image.open(os.path.join(tmp, imgs[pi])).convert('L')
        if masks.get(pi):
            from PIL import ImageDraw
            dr = ImageDraw.Draw(im); kk = DPI / 72.0
            for (a, b, c2, d) in masks[pi]: dr.rectangle((a * kk, b * kk, c2 * kk, d * kk), fill=255)
        k = DPI / 72.0
        c = im.crop((int(36 * k), int(top * k), int((W - 30) * k), int(bot * k)))
        # trim blank rows at the bottom/top
        px = c.point(lambda v: 255 if v < 200 else 0).getbbox()
        if px: c = c.crop((0, max(0, px[1] - 6), c.width, min(c.height, px[3] + 8)))
        parts.append(c)
    if not parts: return None
    wmax = max(p.width for p in parts); hsum = sum(p.height for p in parts) + 6 * (len(parts) - 1)
    o = Image.new('L', (wmax, hsum), 255); y = 0
    for p in parts: o.paste(p, (0, y)); y += p.height + 6
    if o.width > 900: o = o.resize((900, int(o.height * 900 / o.width)), Image.LANCZOS)
    o.convert('RGB').save(os.path.join(out_dir, name + '.webp'), 'WEBP', quality=72, method=6)
    return name + '.webp'

def parse_section(txt):
    T = txt.upper()
    if 'ONE OR MORE THAN ONE' in T: typ = 'multi'
    elif 'NUMERICAL VALUE' in T or 'NON-NEGATIVE INTEGER' in T or 'INTEGER' in T and 'ONLY ONE' not in T: typ = 'num'
    elif 'MATCHING' in T or 'LIST-I' in T or 'LIST–I' in T: typ = 'match'
    else: typ = 'mcq'
    m = re.search(r'\+\s?(\d)\s+(?:If|ONLY)', txt) or re.search(r'Full Marks\s*:\s*\+?\s*(\d+)', txt)
    full = int(m.group(1)) if m and int(m.group(1)) > 0 else (4 if typ in ('multi', 'num') else 3)
    m = re.search(r'Negative Marks\s*:?\s*[−\-–]?\s*(\d)', txt) or re.search(r'[−\-–]\s?(\d)\s+In all other cases', txt)
    neg = -int(m.group(1)) if m else 0
    mk = {'correct': full, 'wrong': neg}
    if typ == 'multi' and 'Partial Marks' in txt: mk['partial'] = True
    return typ, mk

subject = None; sections = []; questions = []; last_kind = None; seen_subj_header = False; order_i = -1
cur_sec = None; para_img = None; para_k = 0
for i, (pi, y, kind, data) in enumerate(events):
    if kind == 'subj': subject = data; seen_subj_header = True; continue
    nxt = None
    for e in events[i + 1:]:
        if e[2] in ('q', 'sec', 'para', 'end'): nxt = e; break
    if kind == 'sec':
        last_kind = 'sec'
        if data == 1 and not seen_subj_header:
            order_i += 1; subject = ORDER[order_i] if order_i < len(ORDER) else subject
        seen_subj_header = False if data == 1 else seen_subj_header
        first_q = next((e for e in events[i + 1:] if e[2] in ('q', 'para')), None)
        txt = text_between(pi, y, first_q[0], first_q[1]) if first_q else ''
        typ, mk = parse_section(txt)
        cur_sec = {'subject': subject, 'type': typ, 'marking': mk, 'q': []}
        sections.append(cur_sec); para_img = None
        continue
    if kind == 'para':
        if last_kind == 'para': continue
        last_kind = 'para'
        first_q = next((e for e in events[i + 1:] if e[2] == 'q'), None)
        if first_q:
            para_k += 1
            para_img = crop(pi, y - 3, first_q[0], first_q[1] - 3, f'{prefix}_para{para_k}')
        continue
    if kind == 'q':
        last_kind = 'q'
        end = nxt or (len(pages) - 1, lines_by_page[-1][1] - 50, 'eof', None)
        img = crop(pi, y - 4, end[0], end[1] - 3, f'{prefix}_{len(questions) + 1}')
        ans = None
        for e in events[i + 1:]:
            if e[2] == 'ans': ans = e[3]; break
            if e[2] in ('q', 'sec', 'end'): break
        q = {'qno': data, 'subject': subject, 'img': img, 'para': para_img, 'type': cur_sec['type'] if cur_sec else 'mcq',
             'marking': cur_sec['marking'] if cur_sec else None, 'text': text_between(pi, y, end[0], end[1])[:1500], 'ans': ans}
        questions.append(q)
        if cur_sec is not None: cur_sec['q'].append(len(questions))
print(json.dumps({'sections': sections, 'questions': questions}, ensure_ascii=False))
