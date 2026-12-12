"""ทำไอคอนทอง (ทองแท่งลายกนก) จากภาพต้นฉบับพื้นเขียว: ตัดพื้นเขียวเป็นโปร่งใส · ครอบพอดีตัว · วางกลางผืนสี่เหลี่ยม
ใช้: python tools/make_gold_icon.py <ภาพต้นฉบับ.png>   → client/public/assets/ui/currency/gold_bars_{32w,64w,96w}.png (กระเป๋า) + client/public/ui/gold/gold_{128,256,512}.png (หน้าเติมทอง)"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
src = Image.open(sys.argv[1]).convert("RGBA")
a = np.asarray(src).astype(np.int32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
# พื้นเขียวสด (≈ 0,255,40): เขียวเด่นกว่าแดงและน้ำเงินมาก · ทองไม่มีเขียวเด่นแบบนี้
green = (g > 180) & (g - r > 90) & (g - b > 150)
alpha = np.where(green, 0, 255).astype(np.uint8)
# ขอบกึ่งโปร่ง: พิกเซลเขียวปนที่ติดขอบ ลดสีเขียวส่วนเกิน (despill)
edge = (~green) & (g > r) & (g > b) & (g - np.maximum(r, b) > 20)
a[..., 1] = np.where(edge, np.maximum(r, b), g)
out = Image.fromarray(np.dstack([a[..., 0], a[..., 1], a[..., 2], alpha]).astype(np.uint8), "RGBA")
bbox = out.getbbox()
out = out.crop(bbox)
w, h = out.size

def square(img, size, pad=0.06):
    s = max(img.size); s2 = int(s * (1 + pad * 2))
    c = Image.new("RGBA", (s2, s2), (0, 0, 0, 0)); c.alpha_composite(img, ((s2 - img.width) // 2, (s2 - img.height) // 2))
    return c.resize((size, size), Image.LANCZOS)

cur = ROOT / "client/public/assets/ui/currency"
for wpx in (32, 64, 96):   # ไอคอนในกระเป๋า: ความกว้าง wpx · สัดส่วนตามตัวภาพ
    out.resize((wpx, max(1, round(h * wpx / w))), Image.LANCZOS).save(cur / f"gold_bars_{wpx}w.png")
dst = ROOT / "client/public/ui/gold"; dst.mkdir(parents=True, exist_ok=True)
for s in (128, 256, 512):
    square(out, s).save(dst / f"gold_{s}.png")
print("ตัดแล้ว ขนาดตัว", out.size)
