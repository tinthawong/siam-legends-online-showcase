"""นำเข้ารูปอาหารสัตว์เลี้ยง (ผู้ใช้ส่ง 2026-10-20): ภาพเดียวพื้นชมพู ตาราง 4×2
    python tools/import_pet_food_icons.py <ภาพ>
ลำดับในภาพ → id อาหาร (id เดิม · ชื่อเปลี่ยนตามรูป shared/petSystemConfig.ts):
  แถวบน: ฟ่อนข้าว(pf_paddy) มะม่วงสุก(pf_banana) มะพร้าวอ่อน(pf_cane) แตงโม(pf_honey)
  แถวล่าง: หมูปิ้ง(pf_bone) ไข่ต้ม(pf_fish) ข้าวเหนียวห่อใบตอง(pf_sticky) อาหารสูตรพิเศษ(pf_special)
ไฟล์เกม client/public/sprites/items/<id>-{16,32,64}.png · ต้นฉบับ art/items/pet-foods-source.png
"""
import shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
OUT, ART = ROOT / "client/public/sprites/items", ROOT / "art/items"
GRID = [["pf_paddy", "pf_banana", "pf_cane", "pf_honey"], ["pf_bone", "pf_fish", "pf_sticky", "pf_special"]]
def key_out(im):
    a = np.asarray(im.convert("RGBA")).astype(np.int32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = ((r + b) / 2 - g > 70) & (np.abs(r - b) < 80) & (b > 60)
    a[..., 3] = np.where(mag, 0, 255); return Image.fromarray(a.astype(np.uint8), "RGBA")
def fit(im, box, inner):
    im = im.crop(im.getbbox()); s = inner / max(im.size)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = Image.new("RGBA", (box, box), (0, 0, 0, 0)); c.paste(im, ((box - im.width) // 2, (box - im.height) // 2), im); return c
src = sys.argv[1]; shutil.copyfile(src, ART / "pet-foods-source.png")
im = key_out(Image.open(src)); cw, ch = im.width // 4, im.height // 2
for r, row in enumerate(GRID):
    for c, k in enumerate(row):
        big = fit(im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)), 64, 60)
        big.save(OUT / f"{k}-64.png"); big.resize((32, 32), Image.LANCZOS).save(OUT / f"{k}-32.png"); big.resize((16, 16), Image.LANCZOS).save(OUT / f"{k}-16.png")
        print("ok", k)
