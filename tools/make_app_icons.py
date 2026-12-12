"""ไอคอนเกม (เว็บ/PWA/ตัวติดตั้ง exe) จากภาพผู้ใช้ art/ui/app_icon/source.png (พื้นเขียว)
    python tools/make_app_icons.py
ลบพื้นเขียว (ไล่จากขอบภาพ ไม่แตะสีในตัวไอคอน) + ลดสีเขียวที่ขอบ → client/public/icons/v2/ (192/512 โปร่งใส · maskable 192/512 · apple-touch 180)
+ client/public/favicon.ico + tools/winsetup/app.ico (16–256) · ชื่อโฟลเดอร์ใหม่ = Cloudflare ไม่ส่งไอคอนเก่าที่แคชไว้
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/ui/app_icon/source.png"
OUT = ROOT / "client/public/icons/v2"
BG = (26, 13, 10)   # #1a0d0a สีพื้นเกม (theme_color)


def cutout(img: Image.Image) -> Image.Image:
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = g - np.maximum(r, b)              # ความเขียว
    bgish = green > 40
    h, w = bgish.shape
    seen = np.zeros_like(bgish)
    q = deque((y, x) for y in range(h) for x in (0, w - 1) if bgish[y, x])
    q.extend((y, x) for x in range(w) for y in (0, h - 1) if bgish[y, x])
    for y, x in q: seen[y, x] = True
    while q:                                   # พื้นเขียวที่ต่อกับขอบภาพเท่านั้น
        y, x = q.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and bgish[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    # ขอบนุ่ม: ช่องติดพื้นที่ยังเขียวอ่อน ๆ = โปร่งบางส่วน
    near = np.zeros_like(seen)
    near[1:, :] |= seen[:-1, :]; near[:-1, :] |= seen[1:, :]; near[:, 1:] |= seen[:, :-1]; near[:, :-1] |= seen[:, 1:]
    alpha = np.full((h, w), 255, np.float32)
    alpha[seen] = 0
    edge = near & ~seen
    alpha[edge] = np.clip(255 - (green[edge] - 5) * 255 / 35, 0, 255)
    out = a.copy()
    spill = green > 0                          # ลดสีเขียวที่ติดขอบ
    out[..., 1] = np.where(spill & (alpha < 255) | (spill & edge), np.maximum(r, b), g)
    rgba = np.dstack([out.clip(0, 255).astype(np.uint8), alpha.astype(np.uint8)])
    im = Image.fromarray(rgba, "RGBA")
    return im.crop(im.getbbox())


def square(im: Image.Image, size: int, scale=1.0, bg=None) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (*bg, 255) if bg else (0, 0, 0, 0))
    s = round(size * scale)
    w, h = im.size
    k = s / max(w, h)
    small = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    canvas.alpha_composite(small, ((size - small.width) // 2, (size - small.height) // 2))
    return canvas


def main():
    icon = cutout(Image.open(SRC))
    OUT.mkdir(parents=True, exist_ok=True)
    for n in (192, 512):
        square(icon, n).save(OUT / f"icon-{n}.png", optimize=True)
        square(icon, n, 0.84, BG).save(OUT / f"icon-maskable-{n}.png", optimize=True)   # วงปลอดภัย maskable (80%) ไม่ตัดยอดเจดีย์/นาค
    square(icon, 180, 0.92, BG).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)   # iOS ไม่รองรับพื้นโปร่ง
    big = square(icon, 256)
    sizes = [(s, s) for s in (16, 24, 32, 48, 64, 128, 256)]
    big.save(ROOT / "tools/winsetup/app.ico", sizes=sizes)
    big.save(ROOT / "client/public/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    square(icon, 512).save(ROOT / "art/ui/app_icon/icon-transparent-512.png")
    print("ok", icon.size)


if __name__ == "__main__":
    main()
