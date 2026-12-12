"""ไอคอนหน้าวิกิ (ผู้ใช้ส่ง 2026-10-25 · แผ่น 4 คอลัมน์ พื้นชมพูบานเย็น) → client/public/ui/wiki-icons/<slug>.png (128 px · tools/build_wiki.ts ใช้แทนไอคอนเดิมเมื่อมีไฟล์)
    python tools/import_wiki_icons.py            ตัดตามตาราง MAP ด้านล่าง
    python tools/import_wiki_icons.py --sheet    ทำภาพรวมลำดับไอคอน (ดูหมายเลขก่อนจับคู่) → art/wiki/contact.png
ต้นฉบับ art/wiki/icons-sheet-a.png (3 แถว) · art/wiki/icons-sheet-b.png (4 แถว) · ลบพื้นที่ต่อกับขอบช่อง (ชมพู) + ลดสีชมพูที่ขอบ · ตัดขอบว่าง · จัตุรัส
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/ui/wiki-icons"
SHEETS = {"a": (ROOT / "art/wiki/icons-sheet-a.png", 4, 3), "b": (ROOT / "art/wiki/icons-sheet-b.png", 4, 4)}
# หน้าวิกิ → (แผ่น, ลำดับช่องอ่านซ้ายไปขวา บนลงล่าง เริ่ม 0) · หน้าที่ไม่อยู่ในนี้ใช้ไอคอนเดิม
MAP = {
    "start": ("a", 0), "worldboss": ("a", 1), "level": ("a", 2), "auto": ("a", 3),
    "items": ("a", 5), "maps": ("a", 6), "channels": ("a", 7),
    "storage": ("a", 8), "skills": ("a", 9), "controls": ("a", 11),
    "tower": ("b", 0), "daily": ("b", 1), "trade": ("b", 2),
    "party": ("b", 4), "shops": ("b", 5), "monsters": ("b", 7),
    "fashion": ("b", 8), "paths": ("b", 14), "dungeons": ("b", 15),
}


def cell(img: np.ndarray, cols: int, rows: int, i: int) -> np.ndarray:
    h, w = img.shape[:2]
    r, c = divmod(i, cols)
    return img[round(r * h / rows):round((r + 1) * h / rows), round(c * w / cols):round((c + 1) * w / cols)]


def key_out(a: np.ndarray) -> Image.Image:
    rgb = a[..., :3].astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    excess = np.minimum(r, b) - g
    lab, _ = ndimage.label(excess > 60)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    bg = ndimage.binary_dilation(bg, iterations=1) & (excess > 25)   # ขอบชมพูจาง
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    near = ndimage.binary_dilation(bg, iterations=2) & ~bg
    lim = g + excess * 0.15
    r2 = np.where(near, np.minimum(r, lim), r); b2 = np.where(near, np.minimum(b, lim), b)
    # ชิ้นที่แตะขอบช่อง (เศษไอคอนช่องข้าง ๆ จากการตัดตามตาราง) ทิ้ง ยกเว้นชิ้นใหญ่สุด = ตัวไอคอน · ประกายเล็กที่ไม่แตะขอบเก็บไว้
    lab2, n = ndimage.label(alpha > 0)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab2), lab2, range(1, n + 1))
        main = int(np.argmax(sizes)) + 1
        border = set(np.unique(np.concatenate([lab2[0], lab2[-1], lab2[:, 0], lab2[:, -1]]))) - {0, main}
        alpha[np.isin(lab2, list(border))] = 0
    out = np.dstack([r2, g, b2, alpha]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def square(im: Image.Image, size: int) -> Image.Image:
    s = size / max(im.size)
    t = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = Image.new("RGBA", (size, size)); c.paste(t, ((size - t.width) // 2, (size - t.height) // 2), t)
    return c


def main():
    arrs = {k: (np.asarray(Image.open(p).convert("RGB")), cols, rows) for k, (p, cols, rows) in SHEETS.items()}
    if "--sheet" in sys.argv:
        tiles = [(k, i, square(key_out(cell(a, c, r, i)), 96)) for k, (a, c, r) in arrs.items() for i in range(c * r)]
        W = 8; H = (len(tiles) + W - 1) // W
        sheet = Image.new("RGBA", (W * 110, H * 120), (40, 30, 40, 255)); d = ImageDraw.Draw(sheet)
        for n, (k, i, t) in enumerate(tiles):
            x, y = (n % W) * 110 + 7, (n // W) * 120
            sheet.paste(t, (x, y + 18), t); d.text((x, y + 2), f"{k}{i}", fill=(255, 230, 150))
        sheet.save(ROOT / "art/wiki/contact.png"); print("art/wiki/contact.png"); return
    OUT.mkdir(parents=True, exist_ok=True)
    for slug, (k, i) in MAP.items():
        a, c, r = arrs[k]
        square(key_out(cell(a, c, r, i)), 128).save(OUT / f"{slug}.png", optimize=True)
    print(f"{len(MAP)} ไอคอน → {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
