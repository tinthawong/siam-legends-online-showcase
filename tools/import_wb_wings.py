"""นำเข้าปีกบอสโลก 3 แบบ จาก world_boss_ui_pack_v2 (ผู้ใช้ 2026-10-23) — ปีกดรอป 0.01% จากบอสโลก (shared/worldBoss.ts WB_WINGS)
    python tools/import_wb_wings.py <โฟลเดอร์ที่แตก world_boss_ui_pack_v2.zip>
ทำ:
  1. แถบปีกกระพือ 8 เฟรม 78×78 จากปีกซ้าย/ขวา (images/wings_cut) → client/public/sprites/wings/gacha/wb_<บอส>.png
     (รูปแบบเดียวกับปีกกาชา: ปีกหันหน้า · ตัววาดบนตัวละคร client/src/gachaWings.ts) · กระพือ = หมุนปีกแต่ละข้างรอบโคนปีก
  2. ไอคอนปีกในกระเป๋า/จดหมาย (images/wings/wg_<บอส>.png) → client/public/sprites/items/wing-wb_<บอส>-{16,32,64}.png
  3. กล่องลองสวม (images/tryon/*.png + atlas.json) → client/public/ui/worldboss/pack/tryon/
  4. ต้นฉบับ → art/worldboss/wings/
"""
import json, math, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
CUT = {"erw": "storm", "nag": "water", "tsk": "fire"}   # รหัสบอส → ชื่อไฟล์ปีกในแพ็ก
FW = FH = 78
FRAMES = 8
H = 56   # ความสูงปีกแต่ละข้างในเฟรม (ใกล้ปีกกาชา)

wing_dir = ROOT / "client/public/sprites/wings/gacha"
items_dir = ROOT / "client/public/sprites/items"
tryon_dir = ROOT / "client/public/ui/worldboss/pack/tryon"
art_dir = ROOT / "art/worldboss/wings"
for d in (wing_dir, items_dir, tryon_dir, art_dir):
    d.mkdir(parents=True, exist_ok=True)


def pix(im: Image.Image, h: int) -> Image.Image:
    """ย่อเป็น pixel art: LANCZOS แล้วลดสี 40 สี ตัดขอบโปร่ง (alpha > 110)"""
    w = round(im.width * h / im.height)
    im = im.resize((w, h), Image.LANCZOS)
    a = np.array(im)
    al = a[..., 3] > 110
    rgb = Image.fromarray(a[..., :3]).quantize(40, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    return Image.fromarray(np.dstack([np.array(rgb), (al * 255).astype(np.uint8)]))


def place(canvas: Image.Image, wing: Image.Image, pivot: tuple[float, float], at: tuple[float, float], ang: float):
    """วาง wing ให้จุด pivot อยู่ที่ at แล้วหมุน ang (เรเดียน · บวก = ตามเข็ม)"""
    c, s = math.cos(ang), math.sin(ang)
    px, py = pivot
    ax, ay = at
    # affine ผกผัน: จุดบน canvas (x,y) → จุดบนภาพปีก
    co = (c, s, px - (c * ax + s * ay), -s, c, py - (-s * ax + c * ay))
    canvas.alpha_composite(wing.transform(canvas.size, Image.AFFINE, co, resample=Image.NEAREST))


for boss, el in CUT.items():
    L = pix(Image.open(SRC / f"images/wings_cut/{el}_L.png").convert("RGBA"), H)
    R = pix(Image.open(SRC / f"images/wings_cut/{el}_R.png").convert("RGBA"), H)
    strip = Image.new("RGBA", (FW * FRAMES, FH), (0, 0, 0, 0))
    for i in range(FRAMES):
        f = math.sin(2 * math.pi * i / FRAMES)   # -1..1 กระพือ
        ang = 0.10 + 0.12 * f
        fr = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
        cy = FH * 0.52
        place(fr, L, (L.width - 1, H * 0.42), (FW / 2 - 2, cy - H * 0.08), ang)      # ปีกซ้าย: โคนด้านขวาของภาพ · ปลายยกขึ้น
        place(fr, R, (0, H * 0.42), (FW / 2 + 2, cy - H * 0.08), -ang)               # ปีกขวา: กลับด้าน
        strip.paste(fr, (i * FW, 0))
    strip.save(wing_dir / f"wb_{boss}.png")
    # ไอคอน: พอดี 60 px ในกรอบ 64 แล้วย่อลงตัวเป็น 32/16
    ic = Image.open(SRC / f"images/wings/wg_{boss}.png").convert("RGBA")
    ic.thumbnail((60, 60), Image.LANCZOS)
    c64 = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    c64.alpha_composite(ic, ((64 - ic.width) // 2, (64 - ic.height) // 2))
    c64.save(items_dir / f"wing-wb_{boss}-64.png")
    c64.resize((32, 32), Image.LANCZOS).save(items_dir / f"wing-wb_{boss}-32.png")
    c64.resize((16, 16), Image.LANCZOS).save(items_dir / f"wing-wb_{boss}-16.png")
    for f in (f"wings/wg_{boss}.png", f"wings_cut/{el}_L.png", f"wings_cut/{el}_R.png"):
        shutil.copy(SRC / "images" / f, art_dir / Path(f).name)
    print("ปีก", boss, el, "→", f"wb_{boss}.png", strip.size)

for f in (SRC / "images/tryon").glob("*.png"):
    shutil.copy(f, tryon_dir / f.name)
atlas = json.load(open(SRC / "images/tryon/atlas.json", encoding="utf-8"))
json.dump(atlas, open(tryon_dir / "atlas.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ลองสวม", len(atlas), "แถบ")
