"""ปุ่มเหรียญ Facebook ของเมนูเพิ่มเติม: เหรียญเปล่า (art/ui/btn-facebook-base-source.png พื้นแมเจนต้า) + โลโก้ Facebook ทางการ (art/ui/facebook-logo-source.jpg)
ตัดพื้นแมเจนต้า/พื้นโลโก้ออก → ตัดชิดขอบ → โลโก้ขนาด 55% ของเหรียญวางกึ่งกลาง (ไม่เปลี่ยนสี/บิดโลโก้) → client/public/ui/hud/coin-menu/facebook_{128,256,512}.png
รัน: python tools/make_facebook_button.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/ui/hud/coin-menu"

def coin() -> Image.Image:
    a = np.array(Image.open(ROOT / "art/ui/btn-facebook-base-source.png").convert("RGBA")).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = (r > 200) & (b > 200) & (g < 90)                       # พื้นแมเจนต้า
    near = (~mag) & (r > 150) & (b > 150) & (g < 140) & (np.abs(r - b) < 60)   # ขอบกลืนแมเจนต้า
    a[mag, 3] = 0
    # ขอบที่ผสมกับแมเจนต้า: ลดแดง/น้ำเงินส่วนเกินแล้วลดความทึบ
    a[near, 3] = 90
    a[near, 0] = np.minimum(a[near, 0], a[near, 1] + 120); a[near, 2] = np.minimum(a[near, 2], a[near, 1] + 20)
    im = Image.fromarray(a.astype("uint8"), "RGBA")
    # ตัดชิดขอบวงกลม (ใช้ช่องที่ทึบจริง)
    alpha = np.array(im)[..., 3]
    ys, xs = np.where(alpha > 200)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

def logo() -> Image.Image:
    src = Image.open(ROOT / "art/ui/facebook-logo-source.jpg").convert("RGB")
    a = np.array(src).astype(int)
    blue = (a[..., 2] > a[..., 0] + 60)
    ys, xs = np.where(blue)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    d = max(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    crop = src.crop((int(cx - d / 2), int(cy - d / 2), int(cx - d / 2) + d, int(cy - d / 2) + d)).convert("RGBA")
    S = 4   # วงกลมคมด้วย supersample
    mask = Image.new("L", (d * S, d * S), 0); ImageDraw.Draw(mask).ellipse((0, 0, d * S - 1, d * S - 1), fill=255)
    crop.putalpha(mask.resize((d, d), Image.LANCZOS))
    return crop

def main():
    c, lg = coin(), logo()
    for size in (512, 256, 128):
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        dia = round(size * 0.94)
        cc = c.resize((dia, round(dia * c.height / c.width)), Image.LANCZOS)
        ox, oy = (size - cc.width) // 2, (size - cc.height) // 2
        canvas.alpha_composite(cc, (ox, oy))
        ld = round(cc.width * 0.55)
        l2 = lg.resize((ld, ld), Image.LANCZOS)
        canvas.alpha_composite(l2, (ox + (cc.width - ld) // 2, oy + (cc.height - ld) // 2))
        canvas.save(OUT / f"facebook_{size}.png")
        print(size, cc.size, ld)

if __name__ == "__main__":
    main()
