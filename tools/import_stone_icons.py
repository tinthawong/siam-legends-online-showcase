"""ไอคอนหินหลอม (เขียว/ฟ้า/ม่วง/ส้ม) จากภาพของผู้ใช้ (พื้นชมพู) → client/public/sprites/items/gem-<สี>-{16,32,64}.png (ชื่อใหม่ กันแคช Cloudflare ของภาพชั่วคราว stone-<สี>)
    python tools/import_stone_icons.py   (ต้นฉบับ art/items/stones/stone-<สี>-source.png)
ลบพื้นชมพูเฉพาะส่วนที่ต่อกับขอบภาพ (หินม่วงมีสีใกล้พื้น) แล้วย่อให้พอดี 60 px ในกรอบ 64 · 32/16 ย่อจาก 64 แบบลงตัว
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "art/items/stones", ROOT / "client/public/sprites/items"

def cut(path: Path) -> Image.Image:
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bgish = (g < 90) & (r > 90) & (b > 90) & (np.abs(r - b) < 70) & (np.minimum(r, b) - g > 60)   # ชมพู/ม่วงของพื้น (รวมเงาเข้ม)
    H, W = bgish.shape
    bg = np.zeros_like(bgish)
    q = deque([(y, x) for y in (0, H - 1) for x in range(W)] + [(y, x) for x in (0, W - 1) for y in range(H)])
    while q:
        y, x = q.popleft()
        if bg[y, x] or not bgish[y, x]: continue
        bg[y, x] = True
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and not bg[ny, nx] and bgish[ny, nx]: q.append((ny, nx))
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    edge = (~bg) & np.pad(bg, 1)[2:, 1:-1] | (~bg) & np.pad(bg, 1)[:-2, 1:-1] | (~bg) & np.pad(bg, 1)[1:-1, 2:] | (~bg) & np.pad(bg, 1)[1:-1, :-2]
    out = a.copy()
    spill = edge & ((np.minimum(r, b) - g) > 40)   # ขอบที่ติดชมพู: ดึงแดง/น้ำเงินลง
    out[..., 0] = np.where(spill, np.minimum(r, g + 50), r); out[..., 2] = np.where(spill, np.minimum(b, g + 50), b)
    im = Image.fromarray(np.dstack([np.clip(out, 0, 255), alpha]).astype(np.uint8), "RGBA")
    return im.crop(im.getbbox())

for c in ("green", "blue", "purple", "orange"):
    im = cut(SRC / f"stone-{c}-source.png")
    k = 60 / max(im.size); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    c64 = Image.new("RGBA", (64, 64)); c64.alpha_composite(im, ((64 - im.width) // 2, (64 - im.height) // 2))
    c64.save(OUT / f"gem-{c}-64.png", optimize=True)
    c64.resize((32, 32), Image.LANCZOS).save(OUT / f"gem-{c}-32.png", optimize=True)
    c64.resize((16, 16), Image.LANCZOS).save(OUT / f"gem-{c}-16.png", optimize=True)
    print(c, im.size)
