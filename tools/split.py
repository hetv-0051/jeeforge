#!/usr/bin/env python3
"""One-time split of the single-file app into cacheable parts, then (re)generate sw.js.
Usage:  python3 tools/split.py            # split index.html (only if it still has the inline app) + write sw.js
        python3 tools/split.py --sw-only  # just regenerate sw.js after editing app.js etc.
"""
import base64, hashlib, os, re, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = lambda *a: os.path.join(ROOT, *a)

def split():
    html = open(p('index.html'), encoding='utf8').read()
    if '<script src="/app.js"></script>' in html:
        print('already split'); return
    # 1. CSS
    s = html.index('<style>'); e = html.index('</style>', s)
    open(p('styles.css'), 'w', encoding='utf8').write(html[s + 7:e].strip() + '\n')
    html = html[:s] + '<link rel="stylesheet" href="/styles.css"/>' + html[e + 8:]
    # 2. JS → questions.js + app.js
    s = html.index('<script>\n'); e = html.index('</script>', s)
    js = html[s + 9:e]
    m = re.search(r'^const Q\s*=\s*\[', js, re.M)
    depth, i, in_str, q = 0, m.end() - 1, None, None
    while True:                       # find the matching ] of the Q array (string-aware)
        ch = js[i]
        if in_str:
            if ch == '\\': i += 2; continue
            if ch == in_str: in_str = None
        elif ch in '"\'`': in_str = ch
        elif ch == '[': depth += 1
        elif ch == ']':
            depth -= 1
            if depth == 0: break
        i += 1
    end = i + 1
    if js[end:end + 1] == ';': end += 1
    open(p('questions.js'), 'w', encoding='utf8').write('/* JEEForge question bank */\n' + js[m.start():end] + '\n')
    open(p('app.js'), 'w', encoding='utf8').write(js[:m.start()] + '/* Q is loaded from /questions.js */' + js[end:])
    html = html[:s] + '<script src="/questions.js"></script>\n<script src="/app.js"></script>' + html[e + 9:]
    # 3. base64 images → files
    os.makedirs(p('img'), exist_ok=True)
    def img(mo):
        data = base64.b64decode(mo.group(2)); name = hashlib.sha1(data).hexdigest()[:12] + '.' + mo.group(1)
        open(p('img', name), 'wb').write(data); return 'src="/img/' + name + '"'
    html = re.sub(r'src="data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)"', img, html)
    # 4. self-hosted vendors; Razorpay loads on demand
    html = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', html)
    html = re.sub(r'<link href="https://fonts\.googleapis\.com/css2[^"]*" rel="stylesheet"/>', '<link rel="stylesheet" href="/vendor/fonts/fonts.css"/>', html)
    html = html.replace('<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css" crossorigin="anonymous">', '<link rel="stylesheet" href="/vendor/katex/katex.min.css">')
    html = html.replace('<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js" crossorigin="anonymous"></script>', '<script defer src="/vendor/katex/katex.min.js"></script>')
    html = html.replace('https://www.gstatic.com/firebasejs/10.12.2/', '/vendor/firebase/')
    html = html.replace('<script src="https://checkout.razorpay.com/v1/checkout.js"></script>', '')
    csp = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', html).group(1)
    new = csp.replace(" https://cdn.jsdelivr.net https://www.gstatic.com", "") \
             .replace("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net", "style-src 'self' 'unsafe-inline'") \
             .replace("font-src https://fonts.gstatic.com https://cdn.jsdelivr.net", "font-src 'self' data:")
    html = html.replace(csp, new)
    open(p('index.html'), 'w', encoding='utf8').write(html)
    print('split done')

SHELL = ['/', '/index.html', '/styles.css', '/jf-actions.js', '/bank-loader.js', '/app.js', '/jf-syllabus.js', '/jf-class.js', '/jf-exam.js', '/jf-ui.js', '/jf-store.js', '/jf-access.js', '/jf-xp.js', '/jf-features.js', '/jf-lakshya.js', '/jf-docnotes.js', '/jf-notes-physics.js', '/jf-notes-chemistry.js', '/jf-notes-mathematics.js', '/jf-notes-biology.js', '/jf-start.js', '/jf-remind.js', '/jf-motion.js', '/jf-native.js', '/plans.json', '/questions.js', '/manifest.json', '/offline.html',
         '/vendor/fonts/fonts.css', '/vendor/katex/katex.min.css', '/vendor/katex/katex.min.js',
         '/vendor/firebase/firebase-app-compat.js', '/vendor/firebase/firebase-auth-compat.js',
         '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png']

def write_sw():
    files = [f for f in SHELL if f != '/']
    for d in ['img', 'vendor/fonts', 'vendor/katex/fonts']:
        for n in sorted(os.listdir(p(d))):
            if n.endswith(('.png', '.jpg', '.webp', '.woff2')): files.append('/' + d + '/' + n)
    h = hashlib.sha256()
    for f in files: h.update(open(p(f.lstrip('/')), 'rb').read())
    version = h.hexdigest()[:10]
    tpl = open(p('tools', 'sw.template.js'), encoding='utf8').read()
    sw = tpl.replace('__VERSION__', version).replace('__PRECACHE__', json.dumps(['/'] + files, indent=2))
    open(p('sw.js'), 'w', encoding='utf8').write(sw)
    print('sw.js version', version, len(files), 'files')

if __name__ == '__main__':
    if '--sw-only' not in sys.argv: split()
    write_sw()
