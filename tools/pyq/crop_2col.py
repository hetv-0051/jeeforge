"""Two-column Q&A booklets (e.g. Aakash NEET 2020): crop each question (stops above 'Answer') per column.
Usage: python3 crop_2col.py <pdf> <out_dir> <prefix> "1-90:biology,91-135:chemistry,136-180:physics" -> JSON"""
import json, re, sys, os, subprocess, html, tempfile
from PIL import Image
pdf, out_dir, prefix, ranges = sys.argv[1:5]
KEY = json.load(open(sys.argv[5])) if len(sys.argv) > 5 else None   # {qno: answer} for booklets without answer lines
R = [(int(a), int(b), s) for a, b, s in re.findall(r'(\d+)-(\d+):(\w+)', ranges)]
os.makedirs(out_dir, exist_ok=True); tmp = tempfile.mkdtemp(); bb = os.path.join(tmp, 'b.html')
subprocess.run(['pdftotext', '-bbox-layout', pdf, bb], stderr=subprocess.DEVNULL, check=True)
DPI = 150; subprocess.run(['pdftoppm', '-r', str(DPI), '-gray', '-png', pdf, os.path.join(tmp, 'p')], stderr=subprocess.DEVNULL, check=True)
imgs = sorted(f for f in os.listdir(tmp) if f.startswith('p-'))
pages = re.findall(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', open(bb, encoding='utf8').read(), re.S)
cols = []   # virtual pages: (real_pi, xL, xR, top, bot, lines)
for pi, (w, h, body) in enumerate(pages):
    W, H = float(w), float(h); ls = []
    for m in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>', body, re.S):
        t = html.unescape(' '.join(re.findall(r'>([^<]*)</word>', m.group(5)))).strip()
        ls.append((float(m.group(2)), float(m.group(1)), float(m.group(4)), float(m.group(3)), t))
    top = max([y1 for (y0, x0, y1, x1, t) in ls if (re.match(r'^NEET\s*\(UG\)', t) or re.match(r'^[A-Z]\d\s*$', t) or re.match(r'^\d{1,2}\s*$', t)) and y0 < 70] + [40]) + 2
    bot = min([y0 for (y0, x0, y1, x1, t) in ls if re.search(r'Corporate Office|Aakash Tower|Ph\.\s*\d|Aakash Educational', t) and y0 > H - 140] + [H - 30]) - 2
    mid = W / 2
    for (xl, xr, sel) in [(20, mid, lambda x: x < mid - 8), (mid - 4, W - 20, lambda x: x >= mid - 8)]:
        cols.append((pi, xl, xr, top, bot, sorted(l for l in ls if sel(l[1]) and top <= l[0] <= bot)))
ev = []
for ci, (pi, xl, xr, top, bot, ls) in enumerate(cols):
    for (y0, x0, y1, x1, t) in ls:
        m = re.match(r'^(\d{1,3})\s*\.(\s|$)', t)
        if m and x0 < xl + 40: ev.append((ci, y0, 'q', int(m.group(1)))); continue
        m = re.match(r'^Answer\s*\(\s*(.+?)\s*\)', t)
        if m and x0 < xl + 60: ev.append((ci, y0, 'ans', m.group(1))); continue
        if re.match(r'^S\s*o\s*l\s*\.', t) and x0 < xl + 60: ev.append((ci, y0, 'sol', None)); continue
        if re.match(r'^Section\s*[-–]\s*[AB]', t, re.I): ev.append((ci, y0 - 4, 'sol', None))
def crop(c0, y0, c1, y1, name):
    parts = []
    for ci in range(c0, c1 + 1):
        pi, xl, xr, top, bot, _ = cols[ci]
        a = y0 if ci == c0 else top; b = y1 if ci == c1 else bot
        if b - a < 6: continue
        k = DPI / 72.0; im = Image.open(os.path.join(tmp, imgs[pi])).convert('L')
        c = im.crop((int(xl * k), int(a * k), int(xr * k), int(b * k)))
        px = c.point(lambda v: 255 if v < 200 else 0).getbbox()
        if px: c = c.crop((max(0, px[0] - 6), max(0, px[1] - 6), min(c.width, px[2] + 6), min(c.height, px[3] + 6)))
        parts.append(c)
    if not parts: return None
    wm = max(p.width for p in parts); hs = sum(p.height for p in parts) + 6 * (len(parts) - 1)
    o = Image.new('L', (wm, hs), 255); yy = 0
    for p in parts: o.paste(p, (0, yy)); yy += p.height + 6
    o.save(os.path.join(out_dir, name + '.webp'), 'WEBP', quality=70, method=6); return name + '.webp'
def text(c0, y0, c1, y1):
    out = []
    for ci in range(c0, c1 + 1):
        for (a, x, b, x2, t) in cols[ci][5]:
            if (ci == c0 and a < y0) or (ci == c1 and a >= y1): continue
            out.append(t)
    return ' '.join(out)
qs = []; seen = set()
first_sec = next((k for k, e in enumerate(ev) if e[2] == 'sol' and e[3] is None and any(re.match(r'^Section', t, re.I) for (yy, xx, _, _, t) in cols[e[0]][5] if abs(yy - e[1] - 4) < 2)), None) if KEY is not None else None
for i, (ci, y, kind, data) in enumerate(ev):
    if first_sec is not None and i < first_sec: continue          # cover-page instructions are numbered too
    if kind != 'q' or data in seen: continue
    subj = next((s for a, b, s in R if a <= data <= b), None)
    nxt = next((e for e in ev[i + 1:] if e[2] in ('q', 'ans', 'sol')), None)
    if KEY is not None:
        if not nxt or str(data) not in KEY or nxt[0] - ci > 1: continue
        nxt = (nxt[0], nxt[1], 'ans', KEY[str(data)])
    if not subj or not nxt or nxt[2] != 'ans' or nxt[0] - ci > 1: continue
    body = text(ci, y, nxt[0], nxt[1])
    if re.search(r'(?:^|\s)%d\s?\.\s' % (data + 1), body[6:]): continue
    img = crop(ci, y - 6, nxt[0], nxt[1] - (2 if KEY is None else 6), f'{prefix}_{data}')
    if img: seen.add(data); qs.append({'qno': data, 'subject': 'biology' if subj in ('botany', 'zoology') else subj, 'part': subj, 'sec': 'B' if (data - 1) % 50 >= 35 and KEY is not None else 'A', 'type': 'mcq', 'img': img, 'ans': '(' + nxt[3] + ')', 'text': body[:1500]})
print(json.dumps({'questions': qs}, ensure_ascii=False))
