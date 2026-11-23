"""Draws the JEEForge set-square logo as vector shapes at any size (no upscaling blur)."""
import sys, os
from PIL import Image, ImageDraw, ImageFilter
BLUE_TOP, BLUE_BOT = (58, 116, 240), (36, 88, 205)
YELLOW, YELLOW_DK = (253, 224, 95), (214, 176, 40)
SS = 4  # supersample

def gradient(size):
    g = Image.new('RGB', (size, size))
    d = ImageDraw.Draw(g)
    for y in range(size):
        t = y / (size - 1)
        d.line([(0, y), (size, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(BLUE_TOP, BLUE_BOT)))
    return g

def set_square(d, ox, oy, s):
    """Right triangle with inner cut-out and ruler ticks, in a box of side s at (ox,oy)."""
    A, B, C = (ox + 0.12*s, oy + 0.10*s), (ox + 0.12*s, oy + 0.90*s), (ox + 0.92*s, oy + 0.90*s)
    d.polygon([A, B, C], fill=YELLOW)
    # inner triangle hole
    ia, ib, ic = (ox + 0.32*s, oy + 0.50*s), (ox + 0.32*s, oy + 0.76*s), (ox + 0.58*s, oy + 0.76*s)
    return [ia, ib, ic], (A, C)

def draw(size, maskable=False, rounded=True):
    S = size * SS
    base = gradient(S).convert('RGBA')
    if not maskable and rounded:
        mask = Image.new('L', (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        base.putalpha(mask)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    s = S * (0.56 if maskable else 0.74)          # maskable: keep inside 80% safe zone
    ox = (S - s) / 2; oy = (S - s) / 2
    hole, (A, C) = set_square(d, ox, oy, s)
    # ruler ticks along hypotenuse
    n = 9
    for i in range(1, n):
        t = i / n
        px, py = A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t
        L = s * (0.07 if i % 2 else 0.11)
        # perpendicular inward (down-left)
        dx, dy = (C[1] - A[1]), -(C[0] - A[0]); nrm = (dx*dx + dy*dy) ** 0.5
        dx, dy = -dx / nrm, -dy / nrm
        d.line([(px, py), (px + dx * L, py + dy * L)], fill=YELLOW_DK, width=max(1, int(s * 0.018)))
    # shadow + composite
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sh = layer.split()[3].point(lambda a: int(a * 0.35))
    shadow.putalpha(sh); shadow = shadow.filter(ImageFilter.GaussianBlur(S * 0.015))
    out = base.copy()
    out.alpha_composite(shadow, (int(S*0.01), int(S*0.02)))
    out.alpha_composite(layer)
    # punch hole showing background
    hm = Image.new('L', (S, S), 0); ImageDraw.Draw(hm).polygon(hole, fill=255)
    out.paste(base, (0, 0), hm)
    return out.resize((size, size), Image.LANCZOS)

if __name__ == '__main__':
    od = sys.argv[1]
    for n in (48, 72, 96, 144, 192, 512): draw(n).save(os.path.join(od, f'icon-{n}.png'))
    for n in (192, 512): draw(n, maskable=True).save(os.path.join(od, f'maskable-{n}.png'))
    draw(180, rounded=False).convert('RGB').save(os.path.join(od, 'apple-touch-icon.png'))
    draw(32).save(os.path.join(od, 'favicon-32.png'))
    print('icons ok')
