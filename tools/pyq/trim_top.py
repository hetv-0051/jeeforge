"""Remove a partial text line at the very top of a question image (left over from the previous question)."""
import sys, glob
from PIL import Image
def trim(path):
    im = Image.open(path).convert('L'); w, h = im.size
    lim = min(34, h // 4); px = im.load()
    ink = [sum(1 for x in range(0, w, 2) if px[x, y] < 150) for y in range(lim + 6)]
    if not any(ink[:6]): return False
    start = next((y for y, v in enumerate(ink) if v), None)
    if start is None or start > 6: return False
    end = start
    while end < len(ink) and ink[end]: end += 1          # first ink band
    if end - start > 8: return False                     # a full text line: keep it
    if end + 3 >= len(ink) or any(ink[end:end + 3]): return False
    im.crop((0, end + 2, w, h)).save(path, 'WEBP', quality=70, method=6); return True
n = sum(1 for f in glob.glob(sys.argv[1] + '/*.webp') if trim(f))
print('trimmed', n)
