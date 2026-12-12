"""นำเข้าไอคอนดีบัฟ (ผู้ใช้ส่ง 2026-10-19): ภาพเดียวพื้นชมพู (magenta) ตาราง 4×2 วงกลม 8 ดวง
    python tools/import_debuff_icons.py <ภาพ>
ลำดับในภาพ: แถวบน มึน · ช้า · พิษ/แผลเลือด · เกราะแตก / แถวล่าง แช่แข็ง · ไหม้ · ลาวา · ออร่าธาตุ
ต้นฉบับคัดลอกไว้ที่ art/ui/status/debuff-icons-source.png · ไฟล์เกม client/public/ui/status/<ชนิด>-{32,64}.png (ชื่อชนิดตรงกับ server)
"""
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/ui/status"
ART = ROOT / "art/ui/status"
KINDS = [["stun", "slow", "poison", "armor_break"], ["frozen", "burn", "lava", "aura"]]


def key_out(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert("RGBA")).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    pink = (r > 170) & (b > 170) & (g < 110)
    fringe = (r > 140) & (b > 140) & (g < 140) & (np.abs(r - b) < 70)
    a[..., 3] = np.where(pink | fringe, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def main(src: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True); ART.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, ART / "debuff-icons-source.png")
    im = key_out(Image.open(src))
    cw, ch = im.width // 4, im.height // 2
    for row, names in enumerate(KINDS):
        for col, name in enumerate(names):
            cell = im.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
            cell = cell.crop(cell.getbbox())
            side = max(cell.size)   # วงกลม: ทำเป็นจัตุรัสก่อนย่อ ไม่ให้เบี้ยว
            sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
            sq.paste(cell, ((side - cell.width) // 2, (side - cell.height) // 2), cell)
            big = sq.resize((64, 64), Image.LANCZOS)
            big.save(OUT / f"{name}-64.png")
            big.resize((32, 32), Image.LANCZOS).save(OUT / f"{name}-32.png")
            print("ok", name, cell.size)


if __name__ == "__main__":
    main(sys.argv[1])
