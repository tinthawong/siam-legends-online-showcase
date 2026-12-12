"""นำเข้ารูปยา (ผู้ใช้ 2026-10-19): ภาพพื้นชมพู (magenta) → ลบพื้น → ตัดขอบ → ย่อให้พอดี 60px ในกรอบ 64 → 32/16 แบบลงตัว
    python tools/import_potion_icons.py <ภาพ> <ชื่อไอคอน> [<ภาพ> <ชื่อไอคอน> ...]
ต้นฉบับคัดลอกไว้ที่ art/items/<ชื่อ>-source.png · ไฟล์เกมที่ client/public/sprites/items/<ชื่อ>-{16,32,64}.png
"""
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/sprites/items"
ART = ROOT / "art/items"


def key_out(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert("RGBA")).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # ชมพูพื้นหลัง: r และ b สูง g ต่ำ
    pink = (r > 170) & (b > 170) & (g < 110)
    # ขอบที่ปนชมพู: ม่วงอมชมพูจาง ๆ → ลบด้วย
    fringe = (r > 140) & (b > 140) & (g < 140) & (np.abs(r - b) < 70)
    a[..., 3] = np.where(pink | fringe, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def fit(im: Image.Image, box: int, inner: int) -> Image.Image:
    bb = im.getbbox()
    im = im.crop(bb)
    s = inner / max(im.size)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    c.paste(im, ((box - im.width) // 2, (box - im.height) // 2), im)
    return c


def main(args: list[str]) -> None:
    OUT.mkdir(parents=True, exist_ok=True); ART.mkdir(parents=True, exist_ok=True)
    for src, name in zip(args[0::2], args[1::2]):
        shutil.copyfile(src, ART / f"{name}-source.png")
        im = key_out(Image.open(src))
        big = fit(im, 64, 60)
        big.save(OUT / f"{name}-64.png")
        big.resize((32, 32), Image.LANCZOS).save(OUT / f"{name}-32.png")
        big.resize((16, 16), Image.LANCZOS).save(OUT / f"{name}-16.png")
        print("ok", name)


if __name__ == "__main__":
    main(sys.argv[1:])
