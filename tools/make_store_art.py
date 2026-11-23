import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from make_icons import draw as draw_icon
F = '/usr/share/fonts/opentype/inter/'
def font(w, s): return ImageFont.truetype(F + {'b':'Inter-ExtraBold.otf','s':'Inter-SemiBold.otf','m':'Inter-Medium.otf'}[w], s)
TOP, BOT = (58,116,240), (24,64,170)
def grad(w, h):
    g = Image.new('RGB', (w, h)); d = ImageDraw.Draw(g)
    for y in range(h):
        t = y/(h-1); d.line([(0,y),(w,y)], fill=tuple(int(a+(b-a)*t) for a,b in zip(TOP,BOT)))
    return g
def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0,0,im.size[0]-1,im.size[1]-1], r, fill=255)
    out = im.convert('RGBA'); out.putalpha(m); return out
def centered(d, y, text, f, fill, W):
    w = d.textlength(text, font=f); d.text(((W-w)/2, y), text, font=f, fill=fill)
def frame(src, title, sub, out):
    W, H = 1080, 1920
    c = grad(W, H).convert('RGBA'); d = ImageDraw.Draw(c)
    centered(d, 120, title, font('b', 76), 'white', W)
    centered(d, 222, sub, font('m', 40), (220,230,255), W)
    shot = Image.open(src).convert('RGB')
    sw = 820; sh = int(shot.size[1]*sw/shot.size[0]); shot = shot.resize((sw, sh), Image.LANCZOS)
    top = 330; shot = shot.crop((0, 0, sw, min(sh, H - top + 60)))
    phone = rounded(shot, 48)
    shadow = Image.new('RGBA', c.size, (0,0,0,0))
    ImageDraw.Draw(shadow).rounded_rectangle([(W-sw)//2, top+20, (W+sw)//2, top+phone.size[1]+20], 48, fill=(0,0,0,110))
    c.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(28)))
    c.alpha_composite(phone, ((W-sw)//2, top))
    c.convert('RGB').save(out, quality=95)
def feature_graphic(out):
    W, H = 1024, 500
    c = grad(W, H).convert('RGBA'); d = ImageDraw.Draw(c)
    c.alpha_composite(draw_icon(220), (70, 140))
    d.text((330, 150), 'JEEForge', font=font('b', 84), fill='white')
    d.text((334, 262), 'JEE Main · JEE Advanced · NEET', font=font('s', 34), fill=(225,233,255))
    d.text((334, 316), '4300+ questions · Mock tests · Progress', font=font('m', 28), fill=(200,215,255))
    c.convert('RGB').save(out)
if __name__ == '__main__':
    S = 'screenshots/'; os.makedirs('play', exist_ok=True)
    items = [
      ('02b-question.png', '4300+ Practice Questions', 'Physics · Chemistry · Maths · Biology'),
      ('02c-answered.png', 'Learn From Every Mistake', 'Instant answers with full solutions'),
      ('02-practice.png',  'Practice Your Way',        'Adaptive, speed and marathon modes'),
      ('04-syllabus.png',  'Full 2026 Syllabus',       'Chapter-wise, with PYQ weightage'),
      ('03-progress.png',  'Track Your Growth',        'Accuracy, XP and weak chapters'),
      ('01-home.png',      'Build a Daily Habit',      'Streaks, goals and a study buddy'),
    ]
    for i, (f, t, s) in enumerate(items, 1): frame(S + f, t, s, f'play/phone-{i}.png')
    feature_graphic('play/feature-graphic.png')
    draw_icon(512).save('play/app-icon-512.png')
    print('store art ok')
