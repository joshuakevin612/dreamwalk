"""Turn the Blender chamber renders into the WebP plates the app loads.

Run from the repo root after scripts/chamber_render.py:
  python scripts/chamber_plates.py
Writes public/chamber/<pass>.webp (full plate, desktop), <pass>-m.webp (centre crop, mobile)
and tapestry.webp (trimmed cut-out). Prints the TAPESTRY bounds for src/components/chamber/plate.ts.
Keep F / bounds in sync with chamber_render.py and plate.ts.
"""
import os

from PIL import Image

F = 1600
X_MIN, Y_MIN = -0.95, -0.50
MOBILE = (-0.30, -0.32, 0.30, 0.58)  # x0, y0, x1, y1 in image-plane units
TAP_Z = 12.94

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "chamber_assets", "render")
DST = os.path.join(HERE, "..", "public", "chamber")
os.makedirs(DST, exist_ok=True)


def px(x, y):
    return round((x - X_MIN) * F), round((y - Y_MIN) * F)


total = 0
for name in ("base", "moon", "ring", "green", "runes"):
    im = Image.open(os.path.join(SRC, f"{name}.png")).convert("RGB")
    # light layers are mostly black: high quality keeps dark gradients clean without much cost
    q = 90 if name == "base" else 86
    full = os.path.join(DST, f"{name}.webp")
    im.save(full, "WEBP", quality=q, method=6)
    x0, y0 = px(MOBILE[0], MOBILE[1])
    x1, y1 = px(MOBILE[2], MOBILE[3])
    mob = os.path.join(DST, f"{name}-m.webp")
    im.crop((x0, y0, x1, y1)).save(mob, "WEBP", quality=q, method=6)
    for f in (full, mob):
        total += os.path.getsize(f)
        print(f"{os.path.basename(f):16s} {os.path.getsize(f) / 1024:7.0f} KB")

tap = Image.open(os.path.join(SRC, "tapestry.png")).convert("RGBA")
bbox = tap.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox()
cut = tap.crop(bbox)
out = os.path.join(DST, "tapestry.webp")
cut.save(out, "WEBP", quality=90, method=6)
total += os.path.getsize(out)
print(f"{'tapestry.webp':16s} {os.path.getsize(out) / 1024:7.0f} KB  ({cut.width}x{cut.height})")
l, t, r, b = bbox
print(f"TAPESTRY = {{ x0: {X_MIN + l / F:.4f}, y0: {Y_MIN + t / F:.4f}, x1: {X_MIN + r / F:.4f}, y1: {Y_MIN + b / F:.4f} }}")
print(f"total {total / 1024 / 1024:.2f} MB")
