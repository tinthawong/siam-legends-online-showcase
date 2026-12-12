"""ไอคอน PWA ชั่วคราว (วาดเอง: พื้นรักดำ + เจดีย์ทองเรียบ ๆ) — ได้ไอคอนจริงแล้วให้วางทับ client/public/icons/ ชื่อเดิม
ใช้: python tools/make_pwa_icons_placeholder.py"""
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), "..", "client", "public", "icons")
BG, GOLD, DEEP = (26, 13, 10), (233, 185, 73), (154, 106, 28)

def draw(size, safe):
    S = 512
    im = Image.new("RGBA", (S, S), BG + (255,))
    d = ImageDraw.Draw(im)
    k = safe / 1.0                      # safe = สัดส่วนที่ใช้วาดตรงกลาง (maskable ต้องอยู่ในวงกลม 80%)
    cx, cy = S / 2, S / 2
    def P(x, y): return (cx + (x - 0.5) * S * k, cy + (y - 0.5) * S * k)
    d.ellipse([P(.1, .1), P(.9, .9)], outline=DEEP, width=max(2, int(S * .02)))
    d.polygon([P(.5, .14), P(.525, .38), P(.475, .38)], fill=GOLD)            # ยอด
    d.pieslice([P(.34, .34), P(.66, .72)], 180, 360, fill=GOLD)               # ระฆัง
    d.rectangle([P(.30, .53), P(.70, .60)], fill=GOLD)
    d.rectangle([P(.24, .62), P(.76, .69)], fill=DEEP)
    d.rectangle([P(.18, .71), P(.82, .78)], fill=GOLD)
    return im.resize((size, size), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
for s in (192, 512):
    draw(s, 0.86).save(os.path.join(OUT, f"icon-{s}.png"))
    draw(s, 0.62).save(os.path.join(OUT, f"icon-maskable-{s}.png"))
draw(180, 0.86).save(os.path.join(OUT, "apple-touch-icon.png"))
print("ok")
