"""นำเข้าภาพแพ็ก siam_update_20261117/01_tplus_smith (อุปกรณ์ T+ 125 ชิ้น + วัสดุ + ภาพหน้ายักษ์ช่างทอง)
รัน: python tools/import_tplus_assets.py <โฟลเดอร์ 01_tplus_smith>
→ client/public/sprites/items/eq/tp-<ชุด>-t<n>-<ช่อง>-48/96/144.png  (ไอคอนอุปกรณ์ · ระบบ eqIcon)
→ client/public/sprites/items/<วัสดุ>-16/32/64.png                  (แร่รุ้ง บาร์รุ้ง ใบย้าย)
→ client/public/ui/tplus/gear/<ชุด>_t<n>_<ช่อง>.webp (192 px) · ui/tplus/items/*.webp · ui/tplus/*.webp (ภาพหน้าช่าง ขนาดพอดีจอ)
ต้นฉบับ (png ใหญ่) เก็บที่ art/tplus_smith/ (ไม่ commit · ใหญ่)
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) / "assets"
EQ = ROOT / "client/public/sprites/items/eq"
IT = ROOT / "client/public/sprites/items"
UI = ROOT / "client/public/ui/tplus"
for d in (EQ, IT, UI / "gear", UI / "items"): d.mkdir(parents=True, exist_ok=True)


def square(im: Image.Image) -> Image.Image:
    a = im.getchannel("A").point(lambda v: 255 if v > 40 else 0)
    box = a.getbbox() or (0, 0, im.width, im.height)
    im = im.crop(box); s = round(max(im.size) * 1.04); c = Image.new("RGBA", (s, s)); c.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2)); return c


def icon(im: Image.Image, n: int) -> Image.Image:
    return im.resize((n, n), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.0 if n <= 64 else 1.4, percent=90, threshold=2))


n = 0
for f in sorted((SRC / "gear").glob("*.png")):
    cls, t, slot = f.stem.split("_")          # kotchasi_t1_weapon
    im = square(Image.open(f).convert("RGBA"))
    for s in (48, 96, 144): icon(im, s).save(EQ / f"tp-{cls}-{t}-{slot}-{s}.png", optimize=True)
    icon(im, 192).save(UI / "gear" / f"{f.stem}.webp", quality=90, method=6)
    n += 1
MAT = {"item_rainbow_ore": "rainbow-ore", "item_rainbow_bar": "rainbow-bar", "scroll_transfer": "scroll-transfer", "scroll_transfer_supreme": "scroll-transfer-supreme"}
for stem, slug in MAT.items():
    im = square(Image.open(SRC / "items" / f"{stem}.png").convert("RGBA"))
    for s in (16, 32, 64): icon(im, s).save(IT / f"{slug}-{s}.png", optimize=True)
    icon(im, 192).save(UI / "items" / f"{slug}.webp", quality=90, method=6)
# ภาพหน้าช่าง: ย่อด้านกว้างไม่เกิน 900 px (แท่น/ฉาก) · ป้ายเทียร์ 600 · แถบระดับ 720
LIM = {"enhance_altar_ring": 900, "smelt_forge_bg": 1100, "progress_bar_empty": 720, "progress_bar_fill": 720, "progress_bar_ornament": 720}
for f in sorted((SRC / "ui").glob("*.png")):
    im = Image.open(f).convert("RGBA"); w = LIM.get(f.stem, 600)
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(UI / f"{f.stem}.webp", quality=92, method=6)
print(f"gear {n} · materials {len(MAT)} · ui ok")
