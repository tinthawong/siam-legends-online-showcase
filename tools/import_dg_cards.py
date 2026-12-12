# นำเข้าภาพการ์ดบอสดันเจี้ยน 3 ใบใหม่ (แพ็ก card_book_1203 · dungeon_cards_3 + baked/) → ไฟล์เกม
#   python -I tools/import_dg_cards.py <โฟลเดอร์แพ็ก card_book_1203>
# ใช้ภาพ baked/ (ดาว 6 ดวงแถบบน + ชื่อป้ายแดงล่าง วาดลงภาพแล้ว แบบการ์ดเดิม · เกมไม่เขียนทับ):
#   client/public/sprites/cards/dg-<คีย์ดัน>.webp       = baked/card_dg_<คีย์ดัน>.webp (128 กว้าง · สมุด/ช่อง/หน้าต่างดันเจี้ยน) คัดลอกตรง
#   client/public/sprites/cards/full/dg-<คีย์ดัน>.webp  = baked/card_dg_<คีย์ดัน>.png (420 กว้าง · หน้าดูการ์ดหมุน 360 องศา) webp คุณภาพ 92 ขนาดเท่าต้นฉบับ (ไม่ย่อ)
#   client/public/sprites/items/card-dg-<คีย์ดัน>-64/32/16.png (ไอคอนกระเป๋า: พอดี 60 ในกรอบ 64 แล้วย่อลงตัว แบบ tools/import_heaven_cards.py)
# การ์ดเสือ/กระจก (dg-tiger / dg-mirror) ไม่แตะ
import os, shutil, sys
from PIL import Image

KEYS = ("chalawan", "puroi", "anodat")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS = os.path.join(ROOT, "client/public/sprites/cards")
ITEMS = os.path.join(ROOT, "client/public/sprites/items")

def main(pack: str) -> None:
    os.makedirs(os.path.join(CARDS, "full"), exist_ok=True)
    for k in KEYS:
        slug = f"dg-{k}"
        shutil.copyfile(os.path.join(pack, "baked", f"card_dg_{k}.webp"), os.path.join(CARDS, f"{slug}.webp"))
        im = Image.open(os.path.join(pack, "baked", f"card_dg_{k}.png")).convert("RGBA")
        assert im.width == 420, (k, im.size)
        im.save(os.path.join(CARDS, "full", f"{slug}.webp"), "WEBP", quality=92, method=6)
        bb = im.crop(im.getbbox())
        s = 60 / max(bb.size)
        ic = bb.resize((max(1, round(bb.width * s)), max(1, round(bb.height * s))), Image.LANCZOS)
        c64 = Image.new("RGBA", (64, 64), (0, 0, 0, 0)); c64.alpha_composite(ic, ((64 - ic.width) // 2, (64 - ic.height) // 2))
        c64.save(os.path.join(ITEMS, f"card-{slug}-64.png"))
        c64.resize((32, 32), Image.LANCZOS).save(os.path.join(ITEMS, f"card-{slug}-32.png"))
        c64.resize((16, 16), Image.LANCZOS).save(os.path.join(ITEMS, f"card-{slug}-16.png"))
    print("การ์ดบอสดันเจี้ยน", len(KEYS), "ใบ")

if __name__ == "__main__":
    main(sys.argv[1])
