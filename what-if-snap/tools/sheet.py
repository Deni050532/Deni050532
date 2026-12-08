#!/usr/bin/env python3
"""Contact sheet: python3 tools/sheet.py DIR OUT.jpg [cols]"""
import sys, glob, os
from PIL import Image, ImageDraw
files = sorted(glob.glob(os.path.join(sys.argv[1], '*.jpg')))
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
tw, th = 270, 480
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * (th + 22)), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((tw, th))
    x, y = (i % cols) * tw, (i // cols) * (th + 22)
    sheet.paste(im, (x, y + 22))
    n = int(os.path.basename(f)[1:5])
    d.text((x + 4, y + 4), f"f{n}  {n/30:.2f}s", fill=(255, 255, 0))
sheet.save(sys.argv[2], quality=88)
print(sheet.size)
