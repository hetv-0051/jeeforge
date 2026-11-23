"""Crop JEE Main questions from a 'Solutions to JEE(Main)' booklet: question text + options only
(the crop stops above the 'Ans.' line, so no solution text is ever used). Answer read from 'Ans.'.
Usage: python3 crop_main.py <pdf> <out_dir> <prefix>   -> JSON on stdout"""
import json, re, sys, os, subprocess, html, tempfile
from PIL import Image, ImageDraw
pdf, out_dir, prefix = sys.argv[1:4]
os.makedirs(out_dir, exist_ok=True)
tmp = tempfile.mkdtemp(); bb = os.path.join(tmp, 'b.html')
subprocess.run(['pdftotext', '-bbox-layout', pdf, bb], stderr=subprocess.DEVNULL, check=True)
DPI = 150
subprocess.run(['pdftoppm', '-r', str(DPI), '-gray', '-png', pdf, os.path.join(tmp, 'p')], stderr=subprocess.DEVNULL, check=True)
imgs = sorted(f for f in os.listdir(tmp) if f.startswith('p-'))
s = open(bb, encoding='utf8').read()
pages = re.findall(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', s, re.S)
SUBJ = {'MATHEMATICS': 'mathematics', 'PHYSICS': 'physics', 'CHEMISTRY': 'chemistry'}
pl = []; ev = []
for pi, (w, h, body) in enumerate(pages):
    W, H = float(w), float(h); ls = []
    for m in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>', body, re.S):
        t = html.unescape(' '.join(re.findall(r'>([^<]*)</word>', m.group(5)))).strip()
        ls.append((float(m.group(2)), float(m.group(1)), float(m.group(4)), float(m.group(3)), t))
    ls.sort(); pl.append((W, H, ls))
    for (y0, x0, y1, x1, t) in ls:
        if re.search(r'FIITJEE Ltd|website: www\.fiitjee|^(IIT-?JEE|JEE\s*\(?ADVANCED\)?)[-\s]*\d{4}', t, re.I): ev.append((pi, y0, 'hdr', None)); continue
        m = re.match(r'^PART\s*[–\-]?\s*(?:I{1,3}|[1-3A-C])\s*[:\-–]?\s*\(?\s*(MATHEMATICS|PHYSICS|CHEMISTRY)', t, re.I) or (re.match(r'^(MATHEMATICS|PHYSICS|CHEMISTRY)\s*$', t, re.I) if x0 > 150 else None)
        if m: ev.append((pi, y0, 'part', SUBJ[m.group(1).upper()])); continue
        if re.match(r'^(Paragraph|Passage|Comprehension)\b', t, re.I) and x0 < 320: ev.append((pi, y0, 'para', None)); continue
        m = re.match(r'^SECTION\s*[–\-:]?\s*([IVX]+|\d)\b', t, re.I)
        if m: ev.append((pi, y0, 'sec', m.group(1).upper())); continue
        m = re.match(r'^\*?\s*(?:Q\s*\.?\s*)?(\d{1,2})\s*[\.\)](\s|$)', t)
        if m and x0 < 80: ev.append((pi, y0, 'q', int(m.group(1)))); continue
        m = re.match(r'^(?:Ans|Sol)\s*\.?\s*:?\s*(.*)$', t)
        if m and x0 < 80:
            a = m.group(1).strip()
            if not a:   # answer printed as a separate text block on the same baseline
                a = ' '.join(tt for (yy, xx, _, _, tt) in sorted(ls, key=lambda r: r[1]) if abs(yy - y0) < 4 and xx > x0 + 5 and tt != t)
            ev.append((pi, y0, 'ans', a.strip())); continue
ev.sort(key=lambda e: (e[0], e[1]))

def content_band(pi):
    W, H, ls = pl[pi]
    top, bot = 40.0, H - 40
    for (y0, x0, y1, x1, t) in ls:
        if re.search(r'^(IIT-?JEE|JEE\s*\(?ADVANCED\)?)', t, re.I) and y0 < 120: top = max(top, y1 + 2)
        if re.search(r'FIITJEE Ltd|website: www\.fiitjee', t, re.I) and y0 > H - 140: bot = min(bot, y0 - 2)
    return top, bot

def crop(p0, y0, p1, y1, name):
    parts = []
    for pi in range(p0, p1 + 1):
        W, H, _ = pl[pi]; top, bot = content_band(pi)
        a = y0 if pi == p0 else top; b = y1 if pi == p1 else bot
        a = max(a, top); b = min(b, bot)
        if b - a < 6: continue
        k = DPI / 72.0
        im = Image.open(os.path.join(tmp, imgs[pi])).convert('L')
        c = im.crop((int(20 * k), int(a * k), int((W - 20) * k), int(b * k)))
        px = c.point(lambda v: 255 if v < 200 else 0).getbbox()
        if px: c = c.crop((max(0, px[0] - 8), max(0, px[1] - 6), min(c.width, px[2] + 8), min(c.height, px[3] + 8)))
        parts.append(c)
    if not parts: return None
    wm = max(p.width for p in parts); hs = sum(p.height for p in parts) + 6 * (len(parts) - 1)
    o = Image.new('L', (wm, hs), 255); yy = 0
    for p in parts: o.paste(p, (0, yy)); yy += p.height + 6
    if o.width > 900: o = o.resize((900, int(o.height * 900 / o.width)), Image.LANCZOS)
    o.save(os.path.join(out_dir, name + '.webp'), 'WEBP', quality=70, method=6)
    return name + '.webp'

def text_between(p0, y0, p1, y1):
    out = []
    for pi in range(p0, p1 + 1):
        for (a, x, b, x2, t) in pl[pi][2]:
            if (pi == p0 and a < y0) or (pi == p1 and a >= y1): continue
            out.append(t)
    return ' '.join(out)

# key-table mode (answers listed after the questions, e.g. 2022 booklets)
table = {}
kev = next((e for e in ev if e[2] == 'keys'), None)
if kev and not any(e[2] == 'ans' for e in ev):
    subj_k = None; sec_k = None
    def rows(ls):
        out = []
        for (y0, x0, y1, x1, t) in sorted(ls):
            if out and abs(out[-1][0] - y0) < 3: out[-1][1].append((x0, t))
            else: out.append([y0, [(x0, t)]])
        return [(r[0], 0, 0, 0, ' '.join(t for _, t in sorted(r[1]))) for r in out]
    for pi in range(kev[0], len(pl)):
        for (y0, x0, y1, x1, t) in rows(pl[pi][2]):
            if pi == kev[0] and y0 <= kev[1]: continue
            if re.match(r'^(Solutions?\s+to|Sol\s*\d)', t, re.I): break
            m = re.match(r'^PART\s*[–\-]\s*[A-C]\s*\(?\s*(MATHEMATICS|PHYSICS|CHEMISTRY)', t, re.I)
            if m: subj_k = SUBJ[m.group(1).upper()]; continue
            m = re.match(r'^SECTION\s*[–\-]\s*([AB])\b', t, re.I)
            if m: sec_k = m.group(1).upper(); continue
            for n, a in re.findall(r'(\d{1,2})\.?\s+(\(?[A-D1-4]\)?(?![\d.])|-?\d+(?:\.\d+)?)(?=\s|$)', t):
                if subj_k and sec_k: table.setdefault((subj_k, sec_k, int(n)), a)
subject = None; sec = None; qs = []; secs = []; para_img = None; para_k = 0
for i, (pi, y, kind, data) in enumerate(ev):
    if kind == 'part': subject = data; continue
    if kind == 'sec':
        fq = next((e for e in ev[i + 1:] if e[2] in ('q', 'para')), None)
        desc = text_between(pi, y, fq[0], fq[1]).upper() if fq else ''
        typ = 'multi' if re.search(r'ONE OR MORE|MULTIPLE CORRECT|MORE THAN ONE', desc) else 'num' if re.search(r'INTEGER|NUMERICAL|NON-NEGATIVE', desc) else 'matrix' if re.search(r'MATRIX', desc) else 'mcq'
        sec = {'subject': subject, 'type': typ, 'desc': desc[:200], 'q': []}; secs.append(sec); para_img = None; continue
    if kind == 'part':
        para_img = None
    if kind == 'para':
        fq = next((e for e in ev[i + 1:] if e[2] == 'q'), None)
        if fq and fq[0] - pi <= 1:
            para_k += 1; para_img = crop(pi, y - 4, fq[0], fq[1] - 9, f'{prefix}_para{para_k}')
        continue
    if kind != 'q' or subject is None: continue
    if sec is None: sec = {'subject': subject, 'type': 'mcq', 'q': []}; secs.append(sec)
    if sec['type'] == 'matrix': continue
    nxt = next((e for e in ev[i + 1:] if e[2] in ('ans', 'q', 'sol', 'part', 'sec', 'keys')), None)
    if table:
        if not nxt: continue
        pos = data if (sec['type'] == 'mcq' or data <= 10) else data - 20
        a = table.get((subject, 'A' if sec['type'] == 'mcq' else 'B', pos))
        if a is None: continue
        nxt = (nxt[0], nxt[1], 'ans', a)
    elif not nxt or nxt[2] != 'ans': continue           # no answer line → skip (never guess)
    body = text_between(pi, y, nxt[0], nxt[1])
    if nxt[0] - pi > 1: continue                                   # spans 3+ pages → a marker was missed
    if re.search(r'(?:^|\s)\*?Q?\s?\.?\s?%d\s?\.\s' % (data + 1), body[8:]): continue   # swallowed the next question
    img = crop(pi, y - 9, nxt[0], nxt[1] - (2 if nxt[2] == 'ans' else 9), f'{prefix}_{len(qs) + 1}')
    if not img: continue
    qs.append({'qno': data, 'subject': subject, 'type': sec['type'], 'img': img, 'para': para_img, 'ans': nxt[3],
               'text': body[:1500]})
    sec['q'].append(len(qs))
hdr = ' '.join(t for (_, _, _, _, t) in pl[0][2][:40])
print(json.dumps({'header': hdr[:600], 'sections': secs, 'questions': qs}, ensure_ascii=False))
