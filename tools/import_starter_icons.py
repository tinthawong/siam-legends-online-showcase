"""นำเข้ารูปชุดมือใหม่ T0 (ผู้ใช้ส่ง 2026-10-19): ภาพพื้นเขียว (green screen)
    python tools/import_starter_icons.py <ภาพ 2×2 หมวก/เสื้อ/ผ้าขาวม้า/รองเท้า> <ภาพไม้กระบอง>
ลบพื้นเขียว → ตัดขอบ → ย่อให้พอดี 60px ในกรอบ 64 → 32/16 · ต้นฉบับ art/items/t0-*-source.png · ไฟล์เกม client/public/sprites/items/t0-<ชิ้น>-{16,32,64}.png
ผ้าขาวม้า (t0-scarf) ตัดเก็บไว้ — ชุดมือใหม่ยังไม่มีช่องผ้าคลุม
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/sprites/items"
ART = ROOT / "art/items"
GRID = [["t0-hat", "t0-shirt"], ["t0-scarf", "t0-shoes"]]


def key_out(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert("RGBA")).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g > 150) & (g > r + 70) & (g > b + 70)       # พื้นเขียว + ขอบที่ปนเขียว
    a[..., 3] = np.where(green, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def save_icon(im: Image.Image, name: str) -> None:
    im = im.crop(im.getbbox())
    s = 60 / max(im.size)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    big = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    big.paste(im, ((64 - im.width) // 2, (64 - im.height) // 2), im)
    big.save(OUT / f"{name}-64.png")
    big.resize((32, 32), Image.LANCZOS).save(OUT / f"{name}-32.png")
    big.resize((16, 16), Image.LANCZOS).save(OUT / f"{name}-16.png")
    print("ok", name)


def main(sheet: str, club: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True); ART.mkdir(parents=True, exist_ok=True)
    Image.open(sheet).save(ART / "t0-set-source.png"); Image.open(club).save(ART / "t0-club-source.png")
    im = key_out(Image.open(sheet))
    cw, ch = im.width // 2, im.height // 2
    for row, names in enumerate(GRID):
        for col, name in enumerate(names):
            save_icon(im.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch)), name)
    save_icon(key_out(Image.open(club)), "t0-club")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
