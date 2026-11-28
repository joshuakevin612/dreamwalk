"""Paint the tattered hooded-figure tapestry used in the Blender chamber.

Original artwork, drawn procedurally: a cowled figure with a bowed head on dark wool,
an abstract geometric border, frayed bottom edge and moth holes (alpha).
Run from the repo root:  python scripts/chamber_tapestry.py
Writes scripts/chamber_assets/tapestry.png (RGBA, 512x880).
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 512, 880
rng = random.Random(1717)
out_dir = os.path.join(os.path.dirname(__file__), "chamber_assets")
os.makedirs(out_dir, exist_ok=True)

# wool base: near-black crimson with woven threads
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
weave = 0.5 + 0.25 * np.sin(xx * 1.9) * np.sin(yy * 1.7) + 0.25 * np.sin(yy * 0.9 + np.sin(xx * 0.05) * 3)
noise = np.array(Image.effect_noise((W, H), 60).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
base = np.stack([46 + 18 * weave + 20 * noise, 12 + 6 * weave + 8 * noise, 14 + 6 * weave + 8 * noise], -1)

img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB")
d = ImageDraw.Draw(img)

# border: double rule and a chain of abstract lozenges
dye = (120, 24, 28)
dim = (78, 16, 20)
for inset, col, wdt in ((14, dye, 5), (30, dim, 2)):
    d.rectangle([inset, inset, W - inset, H - 70 + inset], outline=col, width=wdt)
for i in range(13):
    y = 50 + i * 60
    for x in (22, W - 22):
        d.polygon([(x, y - 12), (x + 7, y), (x, y + 12), (x - 7, y)], outline=dye, width=2)

# the hooded figure: tall cowl, bowed head, robe widening to the hem
cx = W / 2
hood = [(cx, 140), (cx + 58, 180), (cx + 82, 260), (cx + 92, 330), (cx + 150, 520), (cx + 176, 720),
        (cx - 176, 720), (cx - 150, 520), (cx - 92, 330), (cx - 82, 260), (cx - 58, 180)]
d.polygon(hood, fill=(16, 6, 8))
d.line(hood + [hood[0]], fill=dye, width=4)
# face void inside the hood
d.ellipse([cx - 36, 214, cx + 36, 310], fill=(5, 2, 3))
# two faint eye glints (dull thread, not magic)
for ex in (-14, 14):
    d.ellipse([cx + ex - 4, 262, cx + ex + 4, 267], fill=(96, 70, 52))
# robe folds
for k in (-110, -60, -20, 20, 60, 110):
    d.line([(cx + k * 0.35, 330), (cx + k, 715)], fill=(60, 14, 18), width=3)
# clasped hands
d.ellipse([cx - 30, 420, cx + 30, 470], fill=(40, 12, 14), outline=dye, width=2)
# a ring of abstract marks above the head (invented glyph shapes)
for i in range(9):
    a = math.pi * (1.1 + 0.8 * i / 8)
    x, y = cx + math.cos(a) * 130, 200 + math.sin(a) * 110
    s = 9
    kind = i % 3
    if kind == 0:
        d.line([(x, y - s), (x, y + s)], fill=dye, width=3)
        d.line([(x - s * 0.6, y - s * 0.2), (x + s * 0.6, y + s * 0.4)], fill=dye, width=2)
    elif kind == 1:
        d.ellipse([x - s * 0.7, y - s * 0.7, x + s * 0.7, y + s * 0.7], outline=dye, width=2)
        d.line([(x, y + s * 0.7), (x, y + s * 1.4)], fill=dye, width=2)
    else:
        d.polygon([(x, y - s), (x + s * 0.8, y + s * 0.7), (x - s * 0.8, y + s * 0.7)], outline=dye, width=2)

img = img.filter(ImageFilter.GaussianBlur(0.6))
# fade and grime: darker toward the bottom, water stains
arr = np.array(img, np.float32)
stain = np.array(Image.effect_noise((W // 8, H // 8), 90).resize((W, H), Image.BICUBIC), np.float32) / 255
arr *= (0.75 + 0.35 * stain[..., None]) * (1.0 - 0.35 * (yy / H)[..., None])

# alpha: frayed bottom with long tatters, a ragged side tear and moth holes
alpha = np.full((H, W), 255, np.uint8)
a_img = Image.fromarray(alpha)
ad = ImageDraw.Draw(a_img)
x = 0
while x < W:
    wdt = rng.randint(6, 26)
    depth = rng.randint(0, 130) if rng.random() < 0.7 else rng.randint(120, 220)
    ad.polygon([(x, H), (x + wdt, H), (x + wdt * 0.6, H - depth)], fill=0)
    x += wdt
ad.rectangle([0, H - 30, W, H], fill=0)
for _ in range(28):
    hx, hy = rng.randint(30, W - 30), rng.randint(80, H - 120)
    r = rng.randint(2, 9)
    ad.ellipse([hx - r, hy - r * 0.8, hx + r, hy + r * 0.8], fill=0)
ad.polygon([(W, 380), (W - 40, 430), (W - 12, 470), (W - 50, 540), (W, 560)], fill=0)
a_img = a_img.filter(ImageFilter.GaussianBlur(0.8))

rgba = np.dstack([np.clip(arr, 0, 255).astype(np.uint8), np.array(a_img)])
Image.fromarray(rgba, "RGBA").save(os.path.join(out_dir, "tapestry.png"))
print("wrote tapestry.png")
